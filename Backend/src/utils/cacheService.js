import NodeCache from 'node-cache';

const cache = new NodeCache({ stdTTL: 3000 });

export const setCacheValue = (key, value, ttlSeconds = 300) => {
  cache.set(key, value, ttlSeconds);
};

export const getCacheValue = (key) => {
  return cache.get(key) || null;
};

export const deleteCacheValue = (key) => {
  cache.del(key);
};

export const deleteCacheByPrefix = (prefix) => {
  const keys = cache.keys().filter((key) => key.startsWith(prefix));
  if (keys.length > 0) {
    cache.del(keys);
  }
};

// SMS OTP cache functions
export const cacheOtp = (phoneNumber, otp, ttlSeconds = 600) => {
  cache.set(phoneNumber, otp, ttlSeconds);
};

export const getCachedOtp = (phoneNumber) => {
  return cache.get(phoneNumber) || null;
};

export const deleteCachedOtp = (phoneNumber) => {
  cache.del(phoneNumber);
};

// Socket cache functions
export const cacheSocketId = (userId, socketId) => {
  cache.set(`socket:${userId}`, socketId);
  cache.set(`socketid:${socketId}`, userId);
};

export const getCachedSocketId = (userId) => {
  return cache.get(`socket:${userId}`) || null;
};

export const getUserIdFromSocket = (socketId) => {
  return cache.get(`socketid:${socketId}`) || null;
};

export const deleteCachedSocketId = (userId, socketId) => {
  cache.del(`socket:${userId}`);
  cache.del(`socketid:${socketId}`);
};

// Email OTP cache functions
export const cacheEmailOtp = (email, otp, ttlSeconds = 600) => {
  cache.set(`email:${email}`, otp, ttlSeconds);
};

export const getCachedEmailOtp = (email) => {
  return cache.get(`email:${email}`) || null;
};

export const deleteEmailCachedOtp = (email) => {
  cache.del(`email:${email}`);
};
