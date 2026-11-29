import { handleSuccess, handleError, joiErrorHandle } from "../../utils/responseHandler.js";
import settingsModel from "../../models/settings.js";
import Joi from "joi";

/**
 * Get all system settings
 */
export const getAllSettings = async (req, res) => {
    try {
        const settings = await settingsModel.fetch_all_settings();
        return handleSuccess(res, 200, "Settings fetched successfully", settings);
    } catch (error) {
        return handleError(res, 500, "Error fetching settings", error);
    }
};

/**
 * Update a specific setting
 */
export const updateSetting = async (req, res) => {
    try {
        const schema = Joi.object({
            key: Joi.string().required(),
            value: Joi.string().required().allow('')
        });

        const { error } = schema.validate(req.body);
        if (error) return joiErrorHandle(res, error);

        const { key, value } = req.body;
        if (key === "default_platform_commission_percent") {
            const rate = Number(value);
            if (!Number.isFinite(rate) || rate <= 0 || rate > 100) {
                return handleError(res, 400, "Global commission percentage must be greater than 0 and less than or equal to 100");
            }
        }
        if (key === "client_platform_fee") {
            const fee = Number(value);
            if (!Number.isFinite(fee) || fee < 0) {
                return handleError(res, 400, "Client platform fee must be a valid non-negative number");
            }
        }

        await settingsModel.update_setting(key, value);

        return handleSuccess(res, 200, `Setting '${key}' updated successfully`);
    } catch (error) {
        return handleError(res, 500, "Error updating setting", error);
    }
};

/**
 * Toggle manual search feature
 */
export const toggleManualSearch = async (req, res) => {
    try {
        const schema = Joi.object({
            enabled: Joi.boolean().required()
        });

        const { error } = schema.validate(req.body);
        if (error) return joiErrorHandle(res, error);

        const { enabled } = req.body;
        const value = enabled ? '1' : '0';

        await settingsModel.update_setting('is_manual_search_enabled', value);

        return handleSuccess(res, 200, `Manual search ${enabled ? 'enabled' : 'disabled'} successfully`);
    } catch (error) {
        return handleError(res, 500, "Error toggling manual search", error);
    }
};

/**
 * Get app version update history
 */
export const getVersionHistory = async (req, res) => {
    try {
        const history = await settingsModel.fetch_version_history();
        return handleSuccess(res, 200, "Version history fetched successfully", history);
    } catch (error) {
        return handleError(res, 500, "Error fetching version history", error);
    }
};

/**
 * Public system settings & config consumed by mobile & web clients (platform commission, version policy, etc.)
 */
export const getPublicSystemSettings = async (req, res) => {
    try {
        const keys = [
            'default_platform_commission_percent',
            'client_platform_fee',
            'is_manual_search_enabled',
            'android_latest_version',
            'android_min_version',
            'ios_latest_version',
            'ios_min_version',
            'play_store_url',
            'app_store_url',
            'is_force_update_enabled'
        ];
        const settings = await settingsModel.get_settings_by_keys(keys);
        const commissionRate = Number(settings.default_platform_commission_percent || 15.0);
        const parsedPlatformFee = Number(settings.client_platform_fee != null ? settings.client_platform_fee : 49.0);
        const clientFee = Number.isFinite(parsedPlatformFee) && parsedPlatformFee >= 0 ? parsedPlatformFee : 49.0;

        const config = {
            platformCommissionPercent: Number.isNaN(commissionRate) || commissionRate <= 0 ? 15.0 : commissionRate,
            clientPlatformFee: clientFee,
            client_platform_fee: clientFee,
            isManualSearchEnabled: settings.is_manual_search_enabled === '1',
            appVersion: {
                android: {
                    latestVersion: settings.android_latest_version || '',
                    minimumVersion: settings.android_min_version || '',
                    storeUrl: settings.play_store_url || ''
                },
                ios: {
                    latestVersion: settings.ios_latest_version || '',
                    minimumVersion: settings.ios_min_version || '',
                    storeUrl: settings.app_store_url || ''
                },
                forceUpdateEnabled: settings.is_force_update_enabled === '1'
            },
            app_version: {
                android: {
                    latest: settings.android_latest_version || '',
                    min: settings.android_min_version || '',
                    url: settings.play_store_url || ''
                },
                ios: {
                    latest: settings.ios_latest_version || '',
                    min: settings.ios_min_version || '',
                    url: settings.app_store_url || ''
                },
                is_force_update: settings.is_force_update_enabled === '1'
            }
        };

        return handleSuccess(res, 200, "System settings fetched successfully", config);
    } catch (error) {
        return handleError(res, 500, "Error fetching public settings", error);
    }
};

/**
 * Public app version policy consumed by mobile clients.
 */
export const getPublicAppVersionPolicy = async (req, res) => {
    try {
        const keys = [
            'default_platform_commission_percent',
            'client_platform_fee',
            'android_latest_version',
            'android_min_version',
            'ios_latest_version',
            'ios_min_version',
            'play_store_url',
            'app_store_url',
            'is_force_update_enabled'
        ];
        const settings = await settingsModel.get_settings_by_keys(keys);
        const commissionRate = Number(settings.default_platform_commission_percent || 15.0);
        const parsedPlatformFee = Number(settings.client_platform_fee != null ? settings.client_platform_fee : 49.0);
        const clientFee = Number.isFinite(parsedPlatformFee) && parsedPlatformFee >= 0 ? parsedPlatformFee : 49.0;

        const policy = {
            platformCommissionPercent: Number.isNaN(commissionRate) || commissionRate <= 0 ? 15.0 : commissionRate,
            clientPlatformFee: clientFee,
            client_platform_fee: clientFee,
            android: {
                latestVersion: settings.android_latest_version || '',
                minimumVersion: settings.android_min_version || '',
                storeUrl: settings.play_store_url || ''
            },
            ios: {
                latestVersion: settings.ios_latest_version || '',
                minimumVersion: settings.ios_min_version || '',
                storeUrl: settings.app_store_url || ''
            },
            forceUpdateEnabled: settings.is_force_update_enabled === '1'
        };

        return handleSuccess(res, 200, "App version policy fetched successfully", policy);
    } catch (error) {
        return handleError(res, 500, "Error fetching app version policy", error);
    }
};

/**
 * Update all app version settings at once and save to history
 */
export const updateAppVersions = async (req, res) => {
    try {
        const schema = Joi.object({
            android_latest_version: Joi.string().required(),
            android_min_version: Joi.string().required(),
            ios_latest_version: Joi.string().required(),
            ios_min_version: Joi.string().required(),
            play_store_url: Joi.string().allow(''),
            app_store_url: Joi.string().allow(''),
            is_force_update_enabled: Joi.boolean().required()
        });

        const { error } = schema.validate(req.body);
        if (error) return joiErrorHandle(res, error);

        const data = req.body;

        // Update all individual settings in tbl_system_settings
        const updates = [
            settingsModel.update_setting('android_latest_version', data.android_latest_version),
            settingsModel.update_setting('android_min_version', data.android_min_version),
            settingsModel.update_setting('ios_latest_version', data.ios_latest_version),
            settingsModel.update_setting('ios_min_version', data.ios_min_version),
            settingsModel.update_setting('play_store_url', data.play_store_url),
            settingsModel.update_setting('app_store_url', data.app_store_url),
            settingsModel.update_setting('is_force_update_enabled', data.is_force_update_enabled ? '1' : '0')
        ];

        await Promise.all(updates);

        // Save to History Table
        await settingsModel.create_version_history(data);

        return handleSuccess(res, 200, "App versions updated and history recorded successfully");
    } catch (error) {
        return handleError(res, 500, "Error updating app versions", error);
    }
};
