import axios from "axios";
import "dotenv/config";
import { createRequire } from "module";
import { readFileSync, existsSync } from "fs";
import { fileURLToPath } from "url";
import path from "path";

const require = createRequire(import.meta.url);
const { createLogger } = require("./logger.cjs");

const smsLogger = createLogger("SMS");
const verificationLogger = createLogger("VERIFICATION");

const formatMobileForMSG91 = (mobile) => {
    const cleaned = mobile.replace(/\D/g, '');
    // If it's a standard 10 digit number, assume India (91)
    if (cleaned.length === 10) return `91${cleaned}`;
    // If it's > 10, it likely already has a country code, so use it as is
    return cleaned;
};

export const sendMSG91OTP = async (mobile, otp) => {
    try {
        const formattedMobile = formatMobileForMSG91(mobile);
        smsLogger.info("Sending OTP via MSG91", {
            mobile_country_code: formattedMobile.slice(0, formattedMobile.length - 10),
            mobile_last4: formattedMobile.slice(-4),
        });

        const response = await axios.post(
            "https://control.msg91.com/api/v5/flow",
            {
                template_id: process.env.MSG91_TEMPLATE_ID,
                sender: process.env.MSG91_SENDER_ID || "KMDHAM",
                short_url: "0",
                mobiles: formattedMobile,
                OTP: otp,
            },
            {
                headers: {
                    authkey: process.env.MSG91_AUTH_KEY,
                    "Content-Type": "application/json"
                }
            }
        );

        smsLogger.info("MSG91 OTP response received", {
            status: response.status,
        });
        return response.data;
    } catch (error) {
        smsLogger.error("MSG91 OTP error", {
            status: error.response?.status,
            message: error.response?.data?.message || error.message,
        });
        throw error;
    }
};

export const sendMSG91NoAccountSMS = async (mobile) => {
    try {
        const templateId = process.env.MSG91_NO_ACCOUNT_TEMPLATE_ID;
        if (!templateId) {
            smsLogger.error(
                "MSG91_NO_ACCOUNT_TEMPLATE_ID is not set in environment variables.",
            );
            return null;
        }

        const formattedMobile = formatMobileForMSG91(mobile);
        smsLogger.info("Sending no-account SMS via MSG91", {
            mobile_country_code: formattedMobile.slice(
                0,
                formattedMobile.length - 10,
            ),
            mobile_last4: formattedMobile.slice(-4),
        });

        const response = await axios.post(
            "https://control.msg91.com/api/v5/flow",
            {
                template_id: templateId,
                sender: process.env.MSG91_SENDER_ID || "KMDHAM",
                short_url: "0",
                mobiles: formattedMobile,
                // Some templates require a VAR1 or similar even if empty, adding placeholder logic
                MESSAGE: `Welcome to InstaYaar !
Complete your account setup by visiting the link below:
https://www.InstaYaar.ai/pricing

- InstaYaar`
            },
            {
                headers: {
                    authkey: process.env.MSG91_AUTH_KEY,
                    "Content-Type": "application/json"
                }
            }
        );

        smsLogger.info("MSG91 no-account SMS response received", {
            status: response.status,
        });
        return response.data;
    } catch (error) {
        smsLogger.error("MSG91 no-account SMS error", {
            status: error.response?.status,
            message: error.response?.data?.message || error.message,
        });
        return null;
    }
};

export const initiateDigiLockerVerification = async (user_id, unique_ref_id) => {
    try {
        const baseUrl = process.env.IDFY_BASE_URL || 'https://eve.idfy.com';

        const accountId = process.env.IDFY_ACCOUNT_ID;
        const apiKey = process.env.IDFY_API_KEY;

        if (!accountId || !apiKey) {
            verificationLogger.error("Missing IDfy credentials", {
                hasAccountId: !!accountId,
                hasApiKey: !!apiKey,
            });
            throw new Error("IDfy Account ID or API Key is missing in environment variables.");
        }

        const headers = {
            "account-id": accountId,
            "api-key": apiKey,
            "Content-Type": "application/json",
        };

        // Log headers presence (masked)
        verificationLogger.info("IDfy headers configured", {
            hasAccountId: !!accountId,
            hasApiKey: !!apiKey,
        });

        const ispKeyId = process.env.IDFY_ISP_KEY_ID;
        const ispOuId = process.env.IDFY_ISP_OU_ID;
        const ispSecret = process.env.IDFY_ISP_SECRET;

        const callbackUrl = process.env.IDFY_CALLBACK_URL;

        const step1Url = `${baseUrl}/v3/tasks/async/verify_with_source/ind_digilocker_fetch_documents`;

        const payloadStep1 = {
            task_id: unique_ref_id,
            group_id: unique_ref_id,
            data: {
                reference_id: unique_ref_id,
                key_id: ispKeyId,
                ou_id: ispOuId,
                secret: ispSecret,
                callback_url: callbackUrl,
                doc_type: "ADHAR",
                file_format: "xml",
                extra_fields: {}
            }
        };

        verificationLogger.info("IDfy step 1 (create task) request", {
            url: step1Url,
            task_id: unique_ref_id,
        });

        const response1 = await axios.post(step1Url, payloadStep1, { headers });

        verificationLogger.info("IDfy step 1 (create task) response received", {
            status: response1.status,
        });

        const requestId = response1.data.request_id;
        if (!requestId) {
            throw new Error("Failed to get request_id from IDfy Step 1");
        }

        // Step 2: Fetch Result with Polling
        const step2Url = `${baseUrl}/v3/tasks?request_id=${requestId}`;
        verificationLogger.info("IDfy step 2 (fetch result) URL prepared", {
            url: step2Url,
        });

        let attempts = 0;
        const maxAttempts = 5;
        const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

        while (attempts < maxAttempts) {
            attempts++;
            verificationLogger.debug("Polling IDfy result", {
                attempt: attempts,
                maxAttempts,
            });

            const response = await axios.get(step2Url, { headers });
            let taskResult = response.data;

            // Handle various response structures (V3 can return {tasks:[]} or just [])
            if (Array.isArray(taskResult)) {
                taskResult = taskResult[0];
            } else if (taskResult && Array.isArray(taskResult.tasks)) {
                taskResult = taskResult.tasks[0];
            }

            // Check if we have the redirect_url in result.source_output
            const redirectUrl = taskResult.result?.source_output?.redirect_url;

            if (redirectUrl) {
                verificationLogger.info("IDfy redirect URL generated");
                return {
                    request_id: requestId,
                    ...taskResult,
                    redirect_url: redirectUrl // Ensure top-level access for controller
                };
            }

            if (taskResult.status === "failed") {
                const errorMsg = taskResult.result?.message || taskResult.error?.message || "Aadhaar verification failed. Please try again.";
                throw new Error(`Aadhaar verification failed: ${errorMsg}`);
            }

            if (attempts < maxAttempts) {
                await delay(2000); // Wait 2 seconds before retry
            }
        }

        throw new Error("IDfy Task Timeout: Redirect URL not generated in time.");

    } catch (error) {
        verificationLogger.error("Error initiating IDfy verification", {
            status: error.response?.status,
            message:
                error.response?.data?.message ||
                error.response?.data?.error?.message ||
                error.message,
        });
        const errorMsg =
            error.response?.data?.message ||
            error.response?.data?.error?.message ||
            "Failed to initiate verification with IDfy";
        throw new Error(errorMsg);
    }
};

/**
 * Python-based Face Comparison API (Synchronous)
 * POST /api/v1/face-compare  → returns [result]
 *
 * @param {number} user_id         - User's ID (for logging)
 * @param {string} selfie_path     - Absolute local file path, URL, or Base64
 * @param {string} target_path     - Absolute local file path, URL, or Base64
 * @param {string} unique_ref_id   - Unique task/group reference ID
*/


/* BACKUP: IDfy Face Comparison API (Commented out as per user request)
export const initiateSelfieVerification = async (user_id, selfie_path, target_path, unique_ref_id) => {
    try {
        const baseUrl = process.env.IDFY_BASE_URL || 'https://eve.idfy.com';
        const accountId = process.env.IDFY_ACCOUNT_ID;
        const apiKey = process.env.IDFY_API_KEY;

        if (!accountId || !apiKey) {
            throw new Error("IDfy Account ID or API Key is missing in environment variables.");
        }

        const headers = {
            "account-id": accountId,
            "api-key": apiKey,
            "Content-Type": "application/json",
        };

        // Helper to convert any image source (Path, URL, or Base64) to raw Base64
        const getImageBase64 = async (src) => {
            if (!src) throw new Error("Image source is missing");
            // 1. Check if it's a URL
            if (src.startsWith('http')) {
                const response = await axios.get(src, { responseType: 'arraybuffer' });
                return Buffer.from(response.data, 'binary').toString('base64');
            }
            // 2. Check if it's already a Data URI
            if (src.startsWith('data:')) {
                return src.split(',').pop();
            }
            // 3. Heuristic: Check if it's already a long Base64 string (no path separator, long length)
            if (src.length > 500 && !src.includes('/') && !src.includes('\\')) {
                return src;
            }
            // 4. Default: Treat as a local file path
            return readFileSync(src).toString('base64');
        };

        verificationLogger.info("IDfy face compare: processing image sources", {
            selfie_src: typeof selfie_path === 'string' ? (selfie_path.startsWith('http') ? 'URL' : 'Path') : 'Unknown',
            target_src: typeof target_path === 'string' ? (target_path.startsWith('http') ? 'URL' : 'Path') : 'Unknown',
        });

        const selfieBase64 = await getImageBase64(selfie_path);
        const targetBase64 = await getImageBase64(target_path);

        // Step 1: Submit the async face compare task
        const taskUrl = `${baseUrl}/v3/tasks/async/compare/face`;
        const payload = {
            task_id: unique_ref_id,
            group_id: unique_ref_id,
            data: {
                document1: selfieBase64,   // selfie (source) — base64 encoded
                document2: targetBase64    // primary profile photo (target) — base64 encoded
            }
        };

        verificationLogger.info("IDfy face compare task submitted", {
            url: taskUrl,
            task_id: unique_ref_id,
        });

        const taskResponse = await axios.post(taskUrl, payload, { headers });
        const request_id = taskResponse.data?.request_id;

        if (!request_id) {
            throw new Error("No request_id returned from IDfy face compare API.");
        }

        verificationLogger.info("IDfy face compare task accepted", { request_id });

        // Step 2: Poll GET /v3/tasks?request_id=... until completed
        const resultUrl = `${baseUrl}/v3/tasks?request_id=${request_id}`;
        const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
        const maxAttempts = 8;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            await delay(2000); // wait 2s between each poll

            const resultResponse = await axios.get(resultUrl, { headers });
            let taskResult = resultResponse.data;
            if (Array.isArray(taskResult)) {
                taskResult = taskResult[0];
            } else if (taskResult && Array.isArray(taskResult.tasks)) {
                taskResult = taskResult.tasks[0];
            }

            verificationLogger.debug("IDfy face compare poll", {
                attempt,
                status: taskResult?.status,
            });

            if (taskResult?.status === 'completed') {
                verificationLogger.info("IDfy face compare completed", {
                    is_a_match: taskResult.result?.is_a_match,
                    match_score: taskResult.result?.match_score,
                    review_recommended: taskResult.result?.review_recommended,
                });
                return { ...taskResult, request_id };
            }

            if (taskResult?.status === 'failed') {
                const idfyResult = taskResult?.result || taskResult;
                const idfyMessage = idfyResult?.message || idfyResult?.error?.message || "Image is non compliant to request/quality standard";
                throw new Error(`Face verification failed: ${idfyMessage}`);
            }
        }

        throw new Error("IDfy face compare task timed out after polling.");

    } catch (error) {
        verificationLogger.error("Error in IDfy face comparison", {
            status: error.response?.status,
            data: error.response?.data,
            message: error.response?.data?.message || error.message,
        });
        throw error;
    }
};
*/

export const initiateSelfieVerification = async (user_id, selfie_path, target_path, unique_ref_id) => {
    try {
        const baseUrl = process.env.IDFY_BASE_URL || 'https://eve.idfy.com';
        const accountId = process.env.IDFY_ACCOUNT_ID;
        const apiKey = process.env.IDFY_API_KEY;

        if (!accountId || !apiKey) {
            throw new Error("IDfy Account ID or API Key is missing in environment variables.");
        }

        const headers = {
            "account-id": accountId,
            "api-key": apiKey,
            "Content-Type": "application/json",
        };

        const getImageBase64 = async (src) => {
            if (!src) throw new Error("Image source is missing");
            if (src.startsWith('http')) {
                const response = await axios.get(src, { responseType: 'arraybuffer' });
                return Buffer.from(response.data, 'binary').toString('base64');
            }
            if (src.startsWith('data:')) {
                return src.split(',').pop();
            }
            if (src.length > 500 && !src.includes('/') && !src.includes('\\')) {
                return src;
            }
            return readFileSync(src).toString('base64');
        };

        verificationLogger.info("IDfy face compare: processing image sources", {
            user_id,
            selfie_src: typeof selfie_path === 'string' ? (selfie_path.startsWith('http') ? 'URL' : 'Path') : 'Unknown',
            target_src: typeof target_path === 'string' ? (target_path.startsWith('http') ? 'URL' : 'Path') : 'Unknown',
            task_id: unique_ref_id,
        });

        const taskUrl = `${baseUrl}/v3/tasks/async/compare/face`;
        const payload = {
            task_id: unique_ref_id,
            group_id: unique_ref_id,
            data: {
                document1: await getImageBase64(selfie_path),
                document2: await getImageBase64(target_path),
            },
        };

        const taskResponse = await axios.post(taskUrl, payload, { headers });
        const request_id = taskResponse.data?.request_id;
        if (!request_id) {
            throw new Error("No request_id returned from IDfy face compare API.");
        }

        const resultUrl = `${baseUrl}/v3/tasks?request_id=${request_id}`;
        const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
        const maxAttempts = Number(process.env.IDFY_FACE_COMPARE_POLL_ATTEMPTS || 8);
        const pollDelayMs = Number(process.env.IDFY_FACE_COMPARE_POLL_DELAY_MS || 2000);

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            await delay(pollDelayMs);
            const resultResponse = await axios.get(resultUrl, { headers });
            let taskResult = resultResponse.data;
            if (Array.isArray(taskResult)) {
                taskResult = taskResult[0];
            } else if (taskResult && Array.isArray(taskResult.tasks)) {
                taskResult = taskResult.tasks[0];
            }

            verificationLogger.debug("IDfy face compare poll", {
                attempt,
                status: taskResult?.status,
                task_id: unique_ref_id,
            });

            if (taskResult?.status === 'completed') {
                verificationLogger.info("IDfy face compare completed", {
                    request_id,
                    is_a_match: taskResult.result?.is_a_match,
                    match_score: taskResult.result?.match_score,
                });
                return { ...taskResult, request_id };
            }

            if (taskResult?.status === 'failed') {
                const idfyResult = taskResult?.result || taskResult;
                const idfyMessage = idfyResult?.message || idfyResult?.error?.message || "Image is non compliant to request/quality standard";
                throw new Error(`Face verification failed: ${idfyMessage}`);
            }
        }

        throw new Error("IDfy face compare task timed out after polling.");
    } catch (error) {
        verificationLogger.error("Error in IDfy face comparison", {
            status: error.response?.status,
            message: error.response?.data?.message || error.message,
        });
        throw error;
    }
};


export const getIDfyTask = async (request_id) => {
    try {
        const baseUrl = process.env.IDFY_BASE_URL || 'https://eve.idfy.com';
        const headers = {
            "account-id": process.env.IDFY_ACCOUNT_ID,
            "api-key": process.env.IDFY_API_KEY,
            "Content-Type": "application/json",
        };

        const url = `${baseUrl}/v3/tasks?request_id=${request_id}`;
        verificationLogger.info("Fetching IDfy task", {
            request_id,
        });

        const response = await axios.get(url, { headers });
        let taskResult = response.data;
        
        // Handle various response structures:
        // 1. Array of tasks (common for GET /v3/tasks?request_id=...)
        // 2. Object with "tasks" array (common for some IDfy versions)
        // 3. Single task object
        if (Array.isArray(taskResult)) {
            taskResult = taskResult[0];
        } else if (taskResult && Array.isArray(taskResult.tasks)) {
            taskResult = taskResult.tasks[0];
        }

        return taskResult;
    } catch (error) {
        verificationLogger.error("Error fetching IDfy task", {
            message: error.message,
        });
        return null;
    }
};

// Aliasing for backward compatibility
export const getDigiLockerTask = getIDfyTask;
