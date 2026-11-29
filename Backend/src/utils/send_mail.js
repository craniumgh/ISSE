import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import nodemailer from 'nodemailer';
import 'dotenv/config';

const AWS_ACCESS_KEY_ID = process.env.AWS_ACCESS_KEY_ID || process.env.EMAIL_USER;
const AWS_SECRET_ACCESS_KEY = process.env.AWS_SECRET_ACCESS_KEY || process.env.EMAIL_PASS;
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';

const EMAIL_USER = process.env.KD_SMTP_USER || process.env.SMTP_USER || process.env.EMAIL_USER;
const EMAIL_PASS = process.env.KD_SMTP_PASS || process.env.SMTP_PASS || process.env.EMAIL_PASS;


const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let cachedTransporter = null;

const getTransporter = () => {
    if (cachedTransporter) return cachedTransporter;

    if (AWS_ACCESS_KEY_ID && AWS_SECRET_ACCESS_KEY) {
        const sesClient = new SESv2Client({
            region: AWS_REGION,
            credentials: {
                accessKeyId: AWS_ACCESS_KEY_ID,
                secretAccessKey: AWS_SECRET_ACCESS_KEY,
            },
        });
        cachedTransporter = nodemailer.createTransport({
            SES: { sesClient, SendEmailCommand },
        });
        console.log("InstaYaar Mailer: Transporter initialized with Amazon SES v2 Client.");
        return cachedTransporter;
    }

    if (EMAIL_USER && EMAIL_PASS) {
        const SMTP_HOST = process.env.KD_SMTP_HOST || process.env.SMTP_HOST || process.env.EMAIL_HOST;
        const SMTP_PORT = Number(process.env.KD_SMTP_PORT || process.env.SMTP_PORT || process.env.EMAIL_PORT || 587);
        const SMTP_SECURE = process.env.EMAIL_SECURE !== undefined
            ? String(process.env.EMAIL_SECURE).toLowerCase() === 'true'
            : (process.env.SMTP_SECURE !== undefined ? String(process.env.SMTP_SECURE).toLowerCase() === 'true' : SMTP_PORT === 465);

        const USE_GMAIL_SERVICE = !SMTP_HOST && Boolean(EMAIL_USER && EMAIL_PASS);

        if (USE_GMAIL_SERVICE) {
            cachedTransporter = nodemailer.createTransport({
                service: 'gmail',
                auth: {
                    user: EMAIL_USER,
                    pass: EMAIL_PASS
                }
            });
            console.log("InstaYaar Mailer: Transporter initialized with Gmail service.");
        } else {
            cachedTransporter = nodemailer.createTransport({
                host: SMTP_HOST,
                port: SMTP_PORT,
                secure: SMTP_SECURE,
                auth: {
                    user: EMAIL_USER,
                    pass: EMAIL_PASS
                },
                tls: {
                    rejectUnauthorized: false
                }
            });
            console.log(`InstaYaar Mailer: Transporter initialized with SMTP (${SMTP_HOST}:${SMTP_PORT}, secure: ${SMTP_SECURE}).`);
        }
        return cachedTransporter;
    }

    console.warn("InstaYaar Mailer Warning: Neither AWS SES nor SMTP credentials are configured.");
    return null;
};

export const sendEmail = async ({ to, subject, html, text, attachments, headers, replyTo, from }) => {
    const mailOptions = {
        from: from || process.env.EMAIL_FROM || '"InstaYaar" <noreply@instyaar.com>',
        replyTo: replyTo || process.env.EMAIL_REPLY_TO || 'noreply@instyaar.com',
        to,
        subject,
        html,
        text,
        attachments,
        headers
    };

    let lastError = null;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
        try {
            const transporter = getTransporter();
            if (!transporter) {
                console.log(`[EMAIL SIMULATION] Would send email to: ${to}, Subject: "${subject}"`);
                return { simulated: true };
            }
            const info = await transporter.sendMail(mailOptions);
            console.log(`Email successfully sent to ${to} (MessageId: ${info?.messageId || 'OK'})`);
            return info;
        } catch (error) {
            lastError = error;
            console.error('Error sending email:', {
                to,
                subject,
                attempt,
                message: error.message
            });
            if (attempt < 2) await sleep(750);
        }
    }

    throw new Error(lastError?.message || 'Error sending email');
};

