import Razorpay from "razorpay";
import 'dotenv/config';

export const getRazorpayKeyId = () =>
  process.env.RAZORPAY_KEY_ID || process.env.KD_RAZORPAY_KEY_ID || "";

export const getRazorpayKeySecret = () =>
  process.env.RAZORPAY_KEY_SECRET || process.env.KD_RAZORPAY_KEY_SECRET || "";

const getRazorpayInstance = () => {
  const keyId = getRazorpayKeyId();
  const keySecret = getRazorpayKeySecret();

  if (!keyId || !keySecret) {
    return {
      orders: {
        create: async () => ({ id: "order_mock_disabled", amount: 0, currency: "INR" }),
        fetch: async () => ({ id: "order_mock_disabled", status: "paid" }),
      },
      payments: {
        fetch: async () => ({ id: "pay_mock_disabled", status: "captured" }),
      }
    };
  }

  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
};

export const razorpay = getRazorpayInstance();
