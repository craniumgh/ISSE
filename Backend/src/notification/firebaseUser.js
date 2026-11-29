import admin from 'firebase-admin';
import serviceAccount from './firebase-config-user.json' with { type: 'json' };

const byoeDriverApp = admin.initializeApp(
    {
        credential: admin.credential.cert(serviceAccount),
    },
    'driver'
);

const messaging = byoeDriverApp.messaging();

export const sendNotificationDriver = async (
    token,
    title,
    body,
    data = {}
) => {
    try {
        if (!token || typeof token !== 'string' || token.length < 100) {
            console.error('Invalid FCM token:', token);
            return;
        }

        // Convert all data values to strings (FCM requirement)
        const stringData = {};
        for (const [key, value] of Object.entries(data)) {
            stringData[key] = String(value);
        }

        const message = {
            token,
            notification: { title, body },
            data: {
                ...stringData,
                click_action: 'FLUTTER_NOTIFICATION_CLICK'
            },
        };

        const response = await messaging.send(message);
        console.log('Notification sent successfully Driver:', response);
        return response;
    } catch (error) {
        console.error('Error sending driver notification:', error);
        throw error;
    }
};

export const sendNotificationToMultipleDrivers = async (
    tokens,
    title,
    body,
    data = {}
) => {
    try {
        if (!tokens || tokens.length === 0) {
            console.log('No driver tokens provided');
            return;
        }

        const validTokens = tokens.filter(token => 
            token && typeof token === 'string' && token.length >= 100
        );

        if (validTokens.length === 0) {
            console.log('No valid driver tokens found');
            return;
        }

        // Convert all data values to strings (FCM requirement)
        const stringData = {};
        for (const [key, value] of Object.entries(data)) {
            stringData[key] = String(value);
        }

        const message = {
            tokens: validTokens,
            notification: { title, body },
            data: {
                ...stringData,
                click_action: 'FLUTTER_NOTIFICATION_CLICK'
            },
        };

        const response = await messaging.sendEachForMulticast(message);
        console.log(`Notification sent to ${response.successCount} drivers`);
        return response;
    } catch (error) {
        console.error('Error sending notifications to multiple drivers:', error);
        throw error;
    }
};
