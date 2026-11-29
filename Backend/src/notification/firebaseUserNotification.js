import admin from 'firebase-admin';
import serviceAccount from './firebase-config-user.json' with { type: 'json' };

let userApp;
let messaging;

try {
  userApp = admin.app('user');
  messaging = userApp.messaging();
} catch (error) {
  userApp = admin.initializeApp(
    {
      credential: admin.credential.cert(serviceAccount),
    },
    'user'
  );
  messaging = userApp.messaging();
}

export const sendNotificationToUser = async (
  token,
  title,
  body,
  data = {}
) => {
  try {
    if (!token || typeof token !== 'string' || token.length < 20) {
      console.error('Invalid FCM token:', token);
      return { success: false, error: 'Invalid token' };
    }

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
      android: {
        priority: 'high',
      },
      apns: {
        payload: {
          aps: {
            sound: 'default',
            badge: 1,
          },
        },
      },
    };

    const response = await messaging.send(message);
    console.log('Notification sent successfully to user:', response);
    return { success: true, response };
  } catch (error) {
    console.error('Error sending user notification:', error);

    // Handle invalid token errors
    if (error.code === 'messaging/invalid-registration-token' ||
      error.code === 'messaging/registration-token-not-registered') {
      return { success: false, error: 'Invalid token', shouldRemove: true };
    }

    throw error;
  }
};

export const sendNotificationToMultipleUsers = async (
  tokens,
  title,
  body,
  data = {}
) => {
  try {
    if (!tokens || tokens.length === 0) {
      console.log('No user tokens provided');
      return { successCount: 0, failureCount: 0 };
    }

    const validTokens = tokens.filter(token =>
      token && typeof token === 'string' && token.length >= 20
    );

    if (validTokens.length === 0) {
      console.log('No valid user tokens found');
      return { successCount: 0, failureCount: 0 };
    }

    // Convert all data values to strings (FCM requirement)
    const stringData = {};
    for (const [key, value] of Object.entries(data)) {
      stringData[key] = String(value);
    }

    const message = {
      tokens: validTokens,
      notification: { 
        title, 
        body, 
        ...(data.imageUrl ? { image: data.imageUrl } : {})
      },
      data: {
        ...stringData,
        click_action: 'FLUTTER_NOTIFICATION_CLICK'
      },
      android: {
        priority: 'high',
        notification: {
          ...(data.imageUrl ? { image: data.imageUrl } : {})
        }
      },
      apns: {
        payload: {
          aps: {
            sound: 'default',
            mutableContent: true
          },
        },
        fcmOptions: {
          ...(data.imageUrl ? { image: data.imageUrl } : {})
        }
      },
    };

    const response = await messaging.sendEachForMulticast(message);
    
    if (response.failureCount > 0) {
        console.log(`📢 Broadcast Results: ${response.successCount} sent, ${response.failureCount} failed.`);
    }

    // Return invalid tokens for cleanup and log errors concisely
    const invalidTokens = [];
    if (response.responses) {
      response.responses.forEach((resp, idx) => {
        if (!resp.success) {
          const errorCode = resp.error?.code || 'unknown';
          const errorMessage = resp.error?.message || 'No message';
          
          if (errorCode === 'messaging/registration-token-not-registered' || 
              errorCode === 'messaging/invalid-registration-token') {
             // Silently collect stale tokens for cleanup
             invalidTokens.push(validTokens[idx]);
          } else {
             // Only log unexpected errors
             console.error(`❌ Token at index ${idx} failed: [${errorCode}] ${errorMessage}`);
          }
        }
      });
    }

    return {
      successCount: response.successCount,
      failureCount: response.failureCount,
      invalidTokens
    };
  } catch (error) {
    console.error('Error sending notifications to multiple users:', error);
    throw error;
  }
};
