import { sendEmail } from '../utils/send_mail.js';

export const addEmailToQueue = async (emailData) => {
    try {
        await sendEmail(emailData);
        return true;
    } catch (error) {
        console.error('Error sending email:', error);
        // We don't throw here to avoid breaking the flow, but log the error
        // Or you might want to throw depending on requirements
        return false;
    }
};

export const addBulkEmailToQueue = async (emails) => {
    let sentCount = 0;
    for (const emailData of emails) {
        try {
            await sendEmail(emailData);
            sentCount++;
        } catch (error) {
            console.error(`Error sending bulk email to ${emailData.to}:`, error);
        }
    }
    return { added: sentCount };
};

export const addNewsletterToQueue = async (subject, html, recipients) => {
    let sentCount = 0;
    for (const email of recipients) {
        try {
            await sendEmail({
                to: email,
                subject,
                html
            });
            sentCount++;
        } catch (error) {
            console.error(`Error sending newsletter to ${email}:`, error);
        }
    }
    return { added: sentCount };
};
