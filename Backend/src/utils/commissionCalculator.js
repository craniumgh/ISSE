import db from '../config/db.js';

export const PLATFORM_COMMISSION_PERCENT = 20.0;
export const DEFAULT_CLIENT_PLATFORM_FEE = 49.0;

/**
 * Calculates canonical platform commission and Yaar earning based on InstaYaar 2.0 dual-fee financial model:
 * 1. Client pays Total Amount = Base Service Charge + Client Platform Fee (e.g., ₹1 + ₹49 = ₹50).
 * 2. Yaar's Gross Service Charge = ₹1.
 * 3. Yaar Platform Commission (e.g., 20%) is deducted ONLY from Yaar's Service Charge = ₹0.20.
 * 4. Yaar's Net Earning (wallet credit upon completion) = ₹1 - ₹0.20 = ₹0.80.
 * 5. Platform Total Revenue = Client Platform Fee (₹49) + Yaar Commission (₹0.20) = ₹49.20.
 * 
 * @param {number} amount - Total amount paid by client (or service amount)
 * @param {string} freelancerId - Unique ID of the Yaar
 * @param {string} [categoryId=null] - Optional category ID
 * @param {number} [customServicePrice=null] - Explicit base service price from request
 * @param {number} [customPlatformFee=null] - Explicit client platform fee from request
 * @returns {Promise<{rate: number, commission: number, freelancerAmount: number, servicePrice: number, clientPlatformFee: number, totalAmount: number}>}
 */
export const calculateTransactionCommission = async (
  amount,
  freelancerId,
  categoryId = null,
  customServicePrice = null,
  customPlatformFee = null
) => {
  let rate = null;
  const numTotalAmount = Math.max(0, Number(amount || 0));

  // 1. Resolve Client Platform Fee setting
  let clientPlatformFee = DEFAULT_CLIENT_PLATFORM_FEE;
  if (customPlatformFee !== null && customPlatformFee !== undefined && !Number.isNaN(Number(customPlatformFee))) {
    clientPlatformFee = Math.max(0, Number(customPlatformFee));
  } else {
    try {
      const feeRow = await db.query(
        "SELECT setting_value FROM tbl_system_settings WHERE setting_key = 'client_platform_fee' OR setting_key = 'default_platform_fee' LIMIT 1"
      );
      if (feeRow?.[0]?.setting_value !== undefined && feeRow?.[0]?.setting_value !== null) {
        const parsedFee = Number(feeRow[0].setting_value);
        if (!Number.isNaN(parsedFee) && parsedFee >= 0) {
          clientPlatformFee = parsedFee;
        }
      }
    } catch (_) {}
  }

  // 2. Resolve Base Service Charge
  let servicePrice = 0;
  if (customServicePrice !== null && customServicePrice !== undefined && Number(customServicePrice) > 0) {
    servicePrice = Number(customServicePrice);
  } else if (numTotalAmount > clientPlatformFee) {
    servicePrice = Math.round((numTotalAmount - clientPlatformFee) * 100) / 100;
  } else {
    // If total amount is small (e.g. ₹1 test) and no separate fee was added, the amount itself is the service price
    servicePrice = numTotalAmount;
    clientPlatformFee = 0;
  }

  // 3. Resolve Yaar Commission Rate (Priority: custom Yaar rate -> global setting -> fallback 20%)
  try {
    if (freelancerId) {
      const freelancerResult = await db.query(
        "SELECT adminComission FROM tbl_yaars WHERE _id = ?",
        [freelancerId]
      );
      if (freelancerResult?.[0]?.adminComission !== null && freelancerResult?.[0]?.adminComission !== undefined) {
        const customRate = Number(freelancerResult[0].adminComission);
        if (!Number.isNaN(customRate) && customRate > 0) {
          rate = customRate;
        }
      }
    }

    if (rate === null) {
      const globalResult = await db.query(
        "SELECT setting_value FROM tbl_system_settings WHERE setting_key = 'default_platform_commission_percent' LIMIT 1"
      );
      if (globalResult?.[0]?.setting_value !== undefined && globalResult?.[0]?.setting_value !== null) {
        rate = Number(globalResult[0].setting_value);
      } else {
        const legacyGlobalResult = await db.query(
          "SELECT setting_value FROM tbl_settings WHERE setting_key = 'default_platform_commission_percent' LIMIT 1"
        );
        rate = Number(legacyGlobalResult?.[0]?.setting_value || PLATFORM_COMMISSION_PERCENT);
      }
      if (Number.isNaN(rate) || rate < 0) {
        rate = PLATFORM_COMMISSION_PERCENT;
      }
    }
  } catch (error) {
    console.error("Error calculating commission rate, using canonical fallback:", error);
    rate = PLATFORM_COMMISSION_PERCENT;
  }

  // 4. Calculate Yaar Commission and Yaar Net Amount
  const commission = Math.round((servicePrice * (rate / 100)) * 100) / 100;
  const freelancerAmount = Math.max(0, Math.round((servicePrice - commission) * 100) / 100);

  return {
    rate,
    commission,
    freelancerAmount,
    servicePrice,
    clientPlatformFee,
    totalAmount: numTotalAmount,
  };
};
