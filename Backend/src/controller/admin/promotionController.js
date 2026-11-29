import 'dotenv/config';
import Joi from "joi";
import { handleError, handleSuccess } from "../../utils/responseHandler.js";
import promotionModel from "../../models/promotion.js";
import { sendNotificationToMultipleUsers } from "../../notification/firebaseUserNotification.js";
import auditLogger from "../../utils/auditLogger.js";
import { UserNotificationService } from "../../utils/notificationService.js";

//======================= PROMOTION BROADCAST =======================

/**
 * Broadcast promotion to multiple users
 */
export const broadcast_notification = async (req, res) => {
    try {
        const schema = Joi.object({
            title: Joi.string().trim().min(2).max(120).required(),
            body: Joi.string().trim().min(2).max(500).optional(),
            message: Joi.string().trim().min(2).max(500).optional(),
            targetType: Joi.string().valid("all", "employers", "experts").optional(),
            segment: Joi.string().valid("all", "employers", "experts").optional(),
            image_url: Joi.string().uri().allow("", null).optional(),
            imageUrl: Joi.string().uri().allow("", null).optional(),
            link: Joi.string().uri().allow("", null).optional(),
            linkUrl: Joi.string().uri().allow("", null).optional(),
        }).or("body", "message");

        const { error, value } = schema.validate(req.body, { abortEarly: false });
        if (error) {
            return handleError(res, 400, error.details[0]?.message || "Invalid broadcast payload");
        }

        const title = value.title;
        const message = value.body || value.message;
        const targetType = value.targetType || value.segment || "all";
        const imageUrl = value.imageUrl || value.image_url || "";
        const linkUrl = value.linkUrl || value.link || "";
        const admin_id = req.admin.admin_id;

        const tokens = await promotionModel.fetch_target_tokens(targetType);
        const targetUsers = await promotionModel.fetch_target_users(targetType);
        let inboxSavedCount = 0;

        for (let i = 0; i < targetUsers.length; i += 500) {
            const batch = targetUsers.slice(i, i + 500);
            const results = await Promise.all(
                batch.map((user) =>
                    UserNotificationService.sendToUser(user._id, user.userType, {
                        title,
                        body: message,
                        data: {
                            type: "broadcast",
                            targetType,
                            broadcast: "true",
                            imageUrl,
                            link: linkUrl,
                        },
                    })
                )
            );
            inboxSavedCount += results.filter(Boolean).length;
        }

        if (tokens.length === 0) {
            await promotionModel.create_broadcast({
                title,
                body: message,
                image_url: imageUrl || null,
                link_url: linkUrl || null,
                target_type: targetType,
                target_count: targetUsers.length,
                sent_count: 0,
                failure_count: 0,
                sent_by: admin_id
            });

            return handleSuccess(res, 200, "No active FCM tokens found for selected audience", {
               result: {
                  targetType,
                  targetCount: targetUsers.length,
                  successCount: 0,
                  failureCount: 0,
                  inboxSavedCount
               }
            });
        }

        let successTotal = 0;
        let failureTotal = 0;
        const batchSize = 500;

        for (let i = 0; i < tokens.length; i += batchSize) {
            const batchTokens = tokens.slice(i, i + batchSize);
            const sendResult = await sendNotificationToMultipleUsers(batchTokens, title, message, {
                imageUrl,
                link: linkUrl,
                targetType,
                broadcast: "true"
            });
            successTotal += sendResult.successCount;
            failureTotal += sendResult.failureCount;

            // Cleanup invalid tokens if any
            if (sendResult.invalidTokens && sendResult.invalidTokens.length > 0) {
                for (const token of sendResult.invalidTokens) {
                    await promotionModel.unregister_token(token);
                }
            }
        }

        await promotionModel.create_broadcast({
            title,
            body: message,
            image_url: imageUrl || null,
            link_url: linkUrl || null,
            target_type: targetType,
            target_count: targetUsers.length,
            sent_count: successTotal,
            failure_count: failureTotal,
            sent_by: admin_id
        });

        auditLogger.log({
            actor: auditLogger.actorFromAdmin(req),
            category: "system",
            actionType: "BROADCAST_PUSH_SENT",
            targetEntity: "push_broadcast",
            targetName: title,
            description: `Broadcast push sent to ${targetType}`,
            newValue: {
                targetType,
                targetCount: targetUsers.length,
                successCount: successTotal,
                failureCount: failureTotal,
                inboxSavedCount
            },
            req
        });

        return handleSuccess(res, 200, `Broadcast sent successfully: ${successTotal} successful, ${failureTotal} failed`, {
           result: {
              targetType,
              targetCount: targetUsers.length,
              successCount: successTotal,
              failureCount: failureTotal,
              inboxSavedCount
           }
        });

    } catch (error) {
        console.error("Broadcast Error:", error);
        return handleError(res, 500, error.message);
    }
};

/**
 * Fetch broadcast history
 */
export const get_broadcast_history = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);
        const offset = req.query.offset !== undefined
            ? Math.max(parseInt(req.query.offset) || 0, 0)
            : (page - 1) * limit;
        const history = await promotionModel.fetch_broadcasts(limit, offset);
        const result = history.map(({ adminName, adminEmail, ...item }) => ({
            ...item,
            sentBy: {
                name: adminName || "System Admin",
                email: adminEmail || ""
            }
        }));

        return handleSuccess(res, 200, "Broadcast history fetched", {
            total: result.length,
            result,
            history: result
        });
    } catch (error) {
        return handleError(res, 500, error.message);
    }
};

/**
 * Send notification to a single specific user (Yaar or Client)
 */
export const send_user_notification = async (req, res) => {
    try {
        const schema = Joi.object({
            userId: Joi.string().trim().required(),
            userType: Joi.string().valid("Yaar", "Employer", "Client", "User", "expert", "employer", "client").default("Yaar"),
            title: Joi.string().trim().min(2).max(120).required(),
            body: Joi.string().trim().min(2).max(500).optional(),
            message: Joi.string().trim().min(2).max(500).optional(),
            imageUrl: Joi.string().uri().allow("", null).optional(),
            linkUrl: Joi.string().uri().allow("", null).optional(),
        }).or("body", "message");

        const { error, value } = schema.validate(req.body, { abortEarly: false });
        if (error) {
            return handleError(res, 400, error.details[0]?.message || "Invalid notification payload");
        }

        const { userId, title } = value;
        const message = value.body || value.message;
        const normalizedType = ["expert", "yaar"].includes(String(value.userType || "").toLowerCase()) ? "Yaar" : "Employer";

        const delivered = await UserNotificationService.sendToUser(userId, normalizedType, {
            title,
            body: message,
            data: {
                type: "admin_direct_message",
                imageUrl: value.imageUrl || "",
                link: value.linkUrl || ""
            }
        });

        auditLogger.log({
            actor: auditLogger.actorFromAdmin(req),
            category: "system",
            actionType: "DIRECT_PUSH_SENT",
            targetEntity: normalizedType === "Yaar" ? "yaar" : "client",
            targetId: userId,
            targetName: title,
            description: `Admin sent direct notification to ${normalizedType} (${userId})`,
            newValue: {
                title,
                message,
                delivered
            },
            req
        });

        return handleSuccess(res, 200, "Notification dispatched successfully to user.", {
            result: {
                userId,
                userType: normalizedType,
                delivered
            }
        });
    } catch (error) {
        console.error("Direct User Notification Error:", error);
        return handleError(res, 500, error.message);
    }
};
