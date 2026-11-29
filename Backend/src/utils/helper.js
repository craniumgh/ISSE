import axios from 'axios';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import ejs from 'ejs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { addEmailToQueue } from '../queues/emailProducer.js';
import { sendEmail } from './send_mail.js';
import { normalizeLocale } from './localization.js';
import { sendVerificationEmail } from './emailService.js';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
const JWT_SECRET_USER = process.env.JWT_SECRET_USER;
const JWT_SECRET_ADMIN = process.env.JWT_SECRET_ADMIN;
const emailTranslations = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../data/emailTranslations.json'), 'utf8')
);

const EMAIL_LOGO_CID = 'instayaar-logo@instayaar';
const emailLogoCandidates = [
    path.join(__dirname, '../../public/instayaar-logo.png'),
    path.join(__dirname, '../../public/logo.png'),
    path.join(__dirname, '../../public/bg logo.png')
];

const getPublicBaseUrl = () => {
    return process.env.BASE_URL || process.env.FRONTEND_URL || process.env.DOMAIN || 'http://localhost:3000';
};

const getEmailLogo = () => {
    // Use a direct hosted logo URL so emails reference the CDN image.
    // You can override by setting `INSTAYAAR_LOGO_URL` in the environment.
    const directLogoUrl = process.env.INSTAYAAR_LOGO_URL || 'https://app.instayaar.com/logo.png';
    return {
        logoUrl: directLogoUrl,
        attachments: []
    };
};


export const generateVerificationLink = (token, baseUrl) => {
    return `${baseUrl}/api/verify-email?token=${token}`;
}

export const generateUserAccessToken = async (user) => {
    const accessToken = jwt.sign({
        user_id: user.user_id,
        email: user.email,
        full_name: user.full_name,
        role: 'user',
    }, JWT_SECRET_USER, { expiresIn: '300d' });
    return accessToken;
}

export const generateAdminAccessToken = async (admin) => {
    const accessToken = jwt.sign({
        admin_id: admin.admin_id,
        email: admin.email,
        full_name: admin.full_name,
        role: 'admin',
    }, JWT_SECRET_ADMIN, { expiresIn: '300d' });
    return accessToken;
}

export const getLatLongFromAddress = async (address) => {
    try {
        const response = await axios.get('https://maps.googleapis.com/maps/api/geocode/json', {
            params: {
                address: address,
                key: GOOGLE_API_KEY
            }
        });

        if (
            response.data &&
            response.data.status === 'OK' &&
            response.data.results.length > 0
        ) {
            const location = response.data.results[0].geometry.location;
            return {
                latitude: location.lat,
                longitude: location.lng,
            };
        } else {
            throw new Error('Geocoding failed: ' + response.data.status);
        }
    } catch (error) {
        console.error('Error fetching coordinates:', error.message);
        return null;
    }
}

export const generateOTP = (length = 8) => {
    const chars = "0123456789";
    let OTP = "";
    for (let i = 0; i < length; i++) {
        const randomIndex = crypto.randomInt(0, chars.length);
        OTP += chars.charAt(randomIndex);
    }
    return OTP;
}

export const generateToken = () => {
    var length = 6,
        charset =
            "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&",
        retVal = "";
    for (var i = 0, n = charset.length; i < length; ++i) {
        retVal += charset.charAt(Math.floor(Math.random() * n));
    }
    return retVal;
}

export const generateOTPForRide = (length = 4) => {
    const chars = "0123456789";
    let OTP = "";
    for (let i = 0; i < length; i++) {
        const randomIndex = crypto.randomInt(0, chars.length);
        OTP += chars.charAt(randomIndex);
    }
    return OTP;
}

const getEmailCopy = (templateKey, language = 'en', params = {}) => {
    const lang = normalizeLocale(language);
    const fallback = emailTranslations.translations.en[templateKey] || {};
    const localized = emailTranslations.translations.lang?.[templateKey] || fallback;
    const copy = { ...fallback, ...localized, dir: lang === 'ur' ? 'rtl' : 'ltr', lang };

    for (const [key, value] of Object.entries(copy)) {
        if (typeof value === 'string') {
            copy[key] = value.replace(/\{\{(\w+)\}\}/g, (_, paramKey) => {
                return params[paramKey] !== undefined ? String(params[paramKey]) : '';
            });
        }
    }

    return copy;
};

export const getDistanceAndDuration = async (origin, destination, mode = 'driving', units = 'metric') => {
    try {
        if (!origin || !destination) {
            throw new Error('Origin and destination coordinates are required');
        }

        if (!origin.latitude || !origin.longitude || !destination.latitude || !destination.longitude) {
            throw new Error('Invalid coordinates format. Expected {latitude, longitude}');
        }

        const validModes = ['driving', 'walking', 'bicycling', 'transit'];
        if (!validModes.includes(mode)) {
            throw new Error(`Invalid mode. Must be one of: ${validModes.join(', ')}`);
        }

        const validUnits = ['metric', 'imperial'];
        if (!validUnits.includes(units)) {
            throw new Error(`Invalid units. Must be one of: ${validUnits.join(', ')}`);
        }

        const originStr = `${origin.latitude},${origin.longitude}`;
        const destinationStr = `${destination.latitude},${destination.longitude}`;

        const response = await axios.get('https://maps.googleapis.com/maps/api/distancematrix/json', {
            params: {
                origins: originStr,
                destinations: destinationStr,
                mode: mode,
                units: units,
                key: GOOGLE_API_KEY
            }
        });

        if (response.data.status !== 'OK') {
            throw new Error(`Distance Matrix API error: ${response.data.status}`);
        }

        const element = response.data.rows[0]?.elements[0];

        if (!element) {
            throw new Error('No route found between the specified coordinates');
        }

        if (element.status !== 'OK') {
            throw new Error(`Route calculation failed: ${element.status}`);
        }

        const distance = {
            text: element.distance.text,
            value: element.distance.value
        };

        const duration = {
            text: element.duration.text,
            value: element.duration.value
        };

        const durationInMinutes = Math.ceil(element.duration.value / 60);

        return {
            distance,
            duration,
            durationInMinutes,
            status: 'OK',
            mode,
            units
        };

    } catch (error) {
        console.error('Error calculating distance and duration:', error.message);
        return {
            distance: null,
            duration: null,
            durationInMinutes: null,
            status: 'ERROR',
            error: error.message
        };
    }
};


export const getDistanceAndDurationMultiMode = async (origin, destination, modes = ['driving', 'walking'], units = 'metric') => {
    try {
        const results = {};

        for (const mode of modes) {
            const result = await getDistanceAndDuration(origin, destination, mode, units);
            results[mode] = result;
        }

        return {
            status: 'OK',
            results,
            origin,
            destination
        };

    } catch (error) {
        console.error('Error calculating multi-mode distance and duration:', error.message);
        return {
            status: 'ERROR',
            error: error.message,
            results: {}
        };
    }
};

export const calculateStraightLineDistance = (origin, destination, units = 'km') => {
    try {
        const R = units === 'km' ? 6371 : 3959;

        const lat1 = origin.latitude * Math.PI / 180;
        const lat2 = destination.latitude * Math.PI / 180;
        const deltaLat = (destination.latitude - origin.latitude) * Math.PI / 180;
        const deltaLon = (destination.longitude - origin.longitude) * Math.PI / 180;

        const a = Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
            Math.cos(lat1) * Math.cos(lat2) *
            Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);

        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const distance = R * c;

        return {
            distance: distance.toFixed(2),
            distanceInKm: units === 'km' ? distance.toFixed(2) : (distance * 1.60934).toFixed(2),
            distanceInMiles: units === 'miles' ? distance.toFixed(2) : (distance / 1.60934).toFixed(2),
            units
        };

    } catch (error) {
        console.error('Error calculating straight-line distance:', error.message);
        return {
            distance: null,
            distanceInKm: null,
            distanceInMiles: null,
            error: error.message
        };
    }
};

export const parseWalkingResult = (data) => {
    if (!data || !data.results || !data.results.walking) return null;

    const walking = data.results.walking;

    if (typeof walking === 'string') {
        try {
            return JSON.parse(walking);
        } catch {
            return null;
        }
    }

    if (typeof walking === 'object' && walking !== null) {
        return walking;
    }

    return null;
};

export const parseDrivingResult = (data) => {
    if (!data || !data.results || !data.results.driving) return null;

    const driving = data.results.driving;

    if (typeof driving === 'string') {
        try {
            return JSON.parse(driving);
        } catch {
            return null;
        }
    }

    if (typeof driving === 'object' && driving !== null) {
        return driving;
    }

    return null;
};

export const sendLoginOTPEmail = async (email, otp, expiryMinutes = 10, language = 'en') => {
    try {
        const templatePath = path.join(__dirname, '../views/login_otp/en.ejs');
        const { logoUrl, attachments } = getEmailLogo();
        const copy = getEmailCopy('loginOtp', language, { expiryMinutes });

        const html = await ejs.renderFile(templatePath, {
            otp: otp,
            expiryMinutes: expiryMinutes,
            logoUrl: logoUrl,
            copy
        });

        await sendEmail({
            to: email,
            subject: copy.subject,
            html: html,
            attachments
        });

        console.log(`Login OTP email queued for ${email}`);
        return true;
    } catch (error) {
        console.error('Error sending login OTP email:', error);
        throw error;
    }
};

export const sendSignupLinkEmail = async (email, language = 'en') => {
    try {
        const baseUrl ='https://InstaYaar.ai';
        const fullSignupUrl = baseUrl.includes('pricing') ? baseUrl : `${baseUrl.replace(/\/$/, '')}/pricing`;
        const templatePath = path.join(__dirname, '../views/signup_link/en.ejs');
        const copy = getEmailCopy('signupLink', language);

        const html = await ejs.renderFile(templatePath, {
            signupUrl: fullSignupUrl,
            copy
        });

        await sendEmail({
            to: email,
            subject: copy.subject,
            html: html
        });

        console.log(`Signup link email queued for ${email}`);
        return true;
    } catch (error) {
        console.error('Error sending signup link email:', error);
        throw error;
    }
};

export const sendVerificationOTPEmail = async (email, otp, expiryMinutes = 10, language = 'en') => {
    try {
        const templatePath = path.join(__dirname, '../views/email_verification/en.ejs');
        const { logoUrl, attachments } = getEmailLogo();
        const copy = getEmailCopy('emailVerification', language, { expiryMinutes });

        const html = await ejs.renderFile(templatePath, {
            otp: otp,
            expiryMinutes: expiryMinutes,
            logoUrl: logoUrl,
            copy
        });

        await sendVerificationEmail(email, copy.subject, html, attachments);

        console.log(`Verification OTP email sent to ${email}`);
        return true;
    } catch (error) {
        console.error('Error sending verification OTP email:', error);
        throw error;
    }
};

