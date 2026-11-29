import { sendEmail } from "./send_mail.js";

export const sendVerificationEmail = async (to, subject, html, attachments = []) => {
  console.log(`[EMAIL] Sending verification email to: ${to}, subject: "${subject}"`);
  try {
    await sendEmail({ to, subject, html, attachments });
    return true;
  } catch (error) {
    console.error("[EMAIL ERROR] Email sending failed:", error.message);
    return false;
  }
};
