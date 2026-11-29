import axios from "axios";

const DEFAULT_SMS_URL = "https://control.msg91.com/api/v5/flow";

const SMS_TEMPLATES = {
  otp: process.env.IY_SMS_OTP_TEMPLATE_ID || "6905c5150439507cdb5bed76",
  freelancerNewBooking: process.env.IY_SMS_NEW_BOOKING_TEMPLATE_ID || "69240f7829963b7dc41cd21b",
  freelancerApplyJobBooking: process.env.IY_SMS_JOB_APPLICATION_TEMPLATE_ID || "69240f49caf4a03db7270634",
  freelancerConfirmBooking: process.env.IY_SMS_CONFIRM_BOOKING_TEMPLATE_ID || "69240feea6072e3d9029a1b7",
  freelancerRejectBooking: process.env.IY_SMS_REJECT_BOOKING_TEMPLATE_ID || "6924101bcdf95205d1299374",
  paymentSuccessful: process.env.IY_SMS_PAYMENT_SUCCESS_TEMPLATE_ID || "69240f9cedfc407f3a5e76b3",
  freelancerProfileVerified: process.env.IY_SMS_PROFILE_VERIFIED_TEMPLATE_ID || "69240f0270bed870d155bfe5",
};

const getSmsConfig = () => ({
  url: process.env.IY_SMS_URL || DEFAULT_SMS_URL,
  authKey: process.env.IY_SMS_AUTH || process.env.MSG91_AUTH_KEY,
  liveSend: process.env.IY_SMS_LIVE_SEND || process.env.MSG91_LIVE_SEND,
});

const shouldSendLiveSms = (liveSend) => {
  const normalized = String(liveSend || "").trim().toLowerCase();
  if (normalized === "force-live") return true;
  if (process.env.NODE_ENV !== "production") return false;
  if (["true", "1", "yes", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "off"].includes(normalized)) return false;
  return true;
};

const maskPhone = (phoneNumber) => String(phoneNumber || "").replace(/\d(?=\d{4})/g, "*");

const formatIndianMobile = (phoneNumber) => {
  const digits = String(phoneNumber || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  return `91${digits}`;
};

const getProviderMessage = (data) => {
  if (!data || typeof data !== "object") return "SMS provider rejected the request";
  return data.message || data.message_flow || data.msg || "SMS provider rejected the request";
};

const sendTemplateSms = async ({ phoneNumber, templateId, variables = {}, eventName }) => {
  const { url, authKey, liveSend } = getSmsConfig();
  const shouldSkipProvider = !shouldSendLiveSms(liveSend);

  if (shouldSkipProvider) {
    console.log(`[SMS ${eventName}] Provider send disabled for ${maskPhone(phoneNumber)}. Set IY_SMS_LIVE_SEND=true to send real SMS.`);
    return { success: true, skippedProvider: true };
  }

  if (!authKey) {
    console.error(`[SMS ${eventName}] IY_SMS_AUTH/MSG91_AUTH_KEY is missing.`);
    return { success: false, message: "SMS provider auth key is not configured" };
  }

  if (!templateId) {
    console.error(`[SMS ${eventName}] Template id is missing.`);
    return { success: false, message: "SMS provider template id is not configured" };
  }

  const payload = {
    template_id: templateId,
    short_url: "0",
    recipients: [
      {
        mobiles: formatIndianMobile(phoneNumber),
        ...variables,
      },
    ],
  };

  try {
    const response = await axios.request({
      method: "POST",
      maxBodyLength: Infinity,
      url,
      headers: {
        accept: "application/json",
        authkey: authKey,
        "content-type": "application/json",
      },
      data: payload,
      timeout: 10000,
    });

    if (response.data?.type === "success") {
      return { success: true, providerResponse: response.data };
    }

    console.error(`[SMS ${eventName}] Provider rejected request:`, response.data);
    return {
      success: false,
      message: getProviderMessage(response.data),
      providerResponse: response.data,
    };
  } catch (error) {
    console.error(`[SMS ${eventName}] Provider request failed:`, error.response?.data || error.message);
    return {
      success: false,
      message: error.response?.data?.message || error.message || "SMS provider request failed",
      providerResponse: error.response?.data,
    };
  }
};

const sendNotificationSms = async (phoneNumber, templateId, eventName) => {
  const result = await sendTemplateSms({ phoneNumber, templateId, eventName });
  return result.success;
};

export async function sendOtp(phoneNumber, otp) {
  console.log(`[SMS OTP] Sending OTP to ${maskPhone(phoneNumber)}`);

  const result = await sendTemplateSms({
    phoneNumber,
    templateId: SMS_TEMPLATES.otp,
    variables: {
      VAR1: otp.toString(),
      OTP: otp.toString(),
    },
    eventName: "OTP",
  });

  if (result.skippedProvider) {
    return { ...result, devOtp: otp.toString() };
  }

  return result;
}

export async function sendWhatsAppOtp(phoneNumber, otp) {
  console.log(`[WhatsApp OTP] Sending WhatsApp OTP to ${maskPhone(phoneNumber)}`);
  const { authKey, liveSend } = getSmsConfig();
  const formattedPhone = formatIndianMobile(phoneNumber);

  const shouldSkipProvider = !shouldSendLiveSms(liveSend);
  if (shouldSkipProvider) {
    console.log(`[WhatsApp OTP] Provider call disabled for ${maskPhone(phoneNumber)}. Set IY_SMS_LIVE_SEND=true to send real WhatsApp OTP.`);
    return { success: true, skippedProvider: true, devOtp: otp.toString() };
  }

  if (!authKey) {
    console.error(`[WhatsApp OTP] IY_SMS_AUTH/MSG91_AUTH_KEY is missing.`);
    return sendOtp(phoneNumber, otp);
  }

  const integratedNumber = process.env.MSG91_INTEGRATED_NUMBER || process.env.IY_WHATSAPP_NUMBER || "919073008080";
  const whatsappTemplateName = process.env.IY_WHATSAPP_OTP_TEMPLATE_NAME || process.env.MSG91_WHATSAPP_TEMPLATE_NAME || "instayaar_whatsapp_otp";

  // Method 1: MSG91 WhatsApp Outbound Bulk Template API
  try {
    const payload = {
      integrated_number: integratedNumber,
      content_type: "template",
      payload: {
        messaging_product: "whatsapp",
        type: "template",
        template: {
          name: whatsappTemplateName,
          language: {
            code: "en",
            policy: "deterministic"
          },
          namespace: null,
          to_and_components: [
            {
              to: [formattedPhone],
              components: {
                body_1: {
                  type: "text",
                  value: otp.toString()
                }
              }
            }
          ]
        }
      }
    };

    const response = await axios.post(
      "https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/",
      payload,
      {
        headers: {
          "Content-Type": "application/json",
          authkey: authKey
        },
        timeout: 10000
      }
    );

    if (response.data?.status === "success" || response.data?.type === "success" || response.data?.data) {
      console.log(`[WhatsApp OTP] MSG91 WhatsApp Outbound message sent successfully:`, response.data);
      return { success: true, providerResponse: response.data };
    }

    console.warn(`[WhatsApp OTP] MSG91 Outbound rejected (${response.data?.errors || response.data?.message}). Attempting channel=whatsapp API...`);
  } catch (error) {
    console.warn(`[WhatsApp OTP] MSG91 Outbound error (${error.response?.data?.errors || error.response?.data?.message || error.message}). Attempting channel=whatsapp API...`);
  }

  // Method 2: MSG91 V5 OTP API (Channel=whatsapp)
  try {
    const whatsappTemplateId = process.env.IY_WHATSAPP_OTP_TEMPLATE_ID || process.env.MSG91_WHATSAPP_TEMPLATE_ID || process.env.MSG91_TEMPLATE_ID || "68a81283db50757c94372205";
    const url = `https://control.msg91.com/api/v5/otp?template_id=${encodeURIComponent(whatsappTemplateId)}&mobile=${formattedPhone}&otp=${otp}&channel=whatsapp`;
    const response = await axios.get(url, {
      headers: {
        accept: "application/json",
        authkey: authKey,
      },
      timeout: 10000,
    });

    if (response.data?.type === "success" || response.data?.request_id) {
      console.log(`[WhatsApp OTP] MSG91 OTP channel=whatsapp initiated successfully. Request ID: ${response.data.request_id || response.data.message}`);
      return { success: true, providerResponse: response.data };
    }
  } catch (error) {
    console.warn(`[WhatsApp OTP] MSG91 OTP channel=whatsapp error (${error.response?.data?.message || error.message}). Falling back to SMS OTP...`);
  }

  // Method 3: Fallback to SMS OTP
  const smsFallback = await sendOtp(phoneNumber, otp);
  if (smsFallback.success) {
    return {
      ...smsFallback,
      fallbackSms: true,
      message: "WhatsApp OTP unavailable. Sent OTP via SMS instead.",
    };
  }

  return smsFallback;
}

export async function sendVoiceOtp(phoneNumber, otp) {
  console.log(`[Voice OTP] Sending Voice OTP to ${maskPhone(phoneNumber)}`);
  const { authKey, liveSend } = getSmsConfig();
  const formattedPhone = formatIndianMobile(phoneNumber);

  const shouldSkipProvider = !shouldSendLiveSms(liveSend);
  if (shouldSkipProvider) {
    console.log(`[Voice OTP] Provider call disabled for ${maskPhone(phoneNumber)}. Set IY_SMS_LIVE_SEND=true to place real voice call.`);
    return { success: true, skippedProvider: true, devOtp: otp.toString() };
  }

  if (!authKey) {
    console.error(`[Voice OTP] IY_SMS_AUTH/MSG91_AUTH_KEY is missing.`);
    return sendOtp(phoneNumber, otp);
  }

  const voiceTemplateId = process.env.IY_VOICE_OTP_TEMPLATE_ID || process.env.MSG91_VOICE_TEMPLATE_ID || "instayaar_voice_otp";

  try {
    const url = `https://control.msg91.com/api/v5/otp?template_id=${encodeURIComponent(voiceTemplateId)}&mobile=${formattedPhone}&otp=${otp}&channel=voice`;
    const response = await axios.get(url, {
      headers: {
        accept: "application/json",
        authkey: authKey,
      },
      timeout: 10000,
    });

    if (response.data?.type === "success" || response.data?.request_id) {
      console.log(`[Voice OTP] Voice OTP call initiated successfully. Request ID: ${response.data.request_id}`);
      return { success: true, providerResponse: response.data };
    }

    console.warn(`[Voice OTP] MSG91 Voice request rejected (${response.data?.message}). Falling back to SMS OTP...`);
  } catch (error) {
    console.warn(`[Voice OTP] MSG91 Voice request error (${error.response?.data?.message || error.message}). Falling back to SMS OTP...`);
  }

  const smsFallback = await sendOtp(phoneNumber, otp);
  if (smsFallback.success) {
    return {
      ...smsFallback,
      fallbackSms: true,
      message: "Voice call unavailable. Sent OTP via SMS instead.",
    };
  }

  return smsFallback;
}

export async function freelancerNewBooking(phoneNumber) {
  return sendNotificationSms(phoneNumber, SMS_TEMPLATES.freelancerNewBooking, "NEW_BOOKING");
}

export async function freelancerApplyJobBooking(phoneNumber) {
  return sendNotificationSms(phoneNumber, SMS_TEMPLATES.freelancerApplyJobBooking, "JOB_APPLICATION");
}

export async function freelancerConfirmBookingSMS(phoneNumber) {
  return sendNotificationSms(phoneNumber, SMS_TEMPLATES.freelancerConfirmBooking, "CONFIRM_BOOKING");
}

export async function freelancerRejectBookingSMS(phoneNumber) {
  return sendNotificationSms(phoneNumber, SMS_TEMPLATES.freelancerRejectBooking, "REJECT_BOOKING");
}

export async function paymentSuccessfulSMS(phoneNumber) {
  return sendNotificationSms(phoneNumber, SMS_TEMPLATES.paymentSuccessful, "PAYMENT_SUCCESS");
}

export async function freelancerProfileVerifiedSMS(phoneNumber) {
  return sendNotificationSms(phoneNumber, SMS_TEMPLATES.freelancerProfileVerified, "PROFILE_VERIFIED");
}
