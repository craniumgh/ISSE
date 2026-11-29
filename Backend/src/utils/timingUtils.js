
/**
 * Calculates the next visibility timestamp for matches based on the 
 * "Friday 4 PM" rule and a launch date.
 * 
 * @param {string} customLaunchDate - Optional YYYY-MM-DD string
 * @param {string|number} customVisibilityTime - Optional HH:mm string or integer hour
 * @returns {Date} The next visibility date/time
 */
export const getNextMatchVisibilityTime = (customLaunchDate = '2026-04-24', customVisibilityTime = 16) => {
  const now = new Date();
  
  // Parse hour and minute from string (HH:mm) or use as integer hour
  let visibilityHour = 16;
  let visibilityMinute = 0;

  if (typeof customVisibilityTime === 'string' && customVisibilityTime.includes(':')) {
    const [h, m] = customVisibilityTime.split(':').map(Number);
    visibilityHour = isNaN(h) ? 16 : h;
    visibilityMinute = isNaN(m) ? 0 : m;
  } else {
    visibilityHour = parseInt(customVisibilityTime) || 16;
  }

  // Platform launch date
  const launchDate = new Date(`${customLaunchDate}T${String(visibilityHour).padStart(2, '0')}:${String(visibilityMinute).padStart(2, '0')}:00`);
  if (isNaN(launchDate.getTime())) {
    // Fallback if invalid date
    return getNextMatchVisibilityTime('2026-04-24', customVisibilityTime);
  }
  
  launchDate.setHours(visibilityHour, visibilityMinute, 0, 0);
  
  // If we haven't reached the launch date yet, everything is held until launch date
  if (now < launchDate) {
    return launchDate;
  }
  
  // After launch date, matches are released every Friday at the configured hour:minute
  const nextFriday = new Date(now);
  const dayOfWeek = now.getDay(); // 0 (Sun) to 6 (Sat)
  
  // Calculate days until next Friday (Friday is day 5)
  let daysUntilFriday = (5 - dayOfWeek + 7) % 7;
  
  // If it's already Friday
  if (daysUntilFriday === 0) {
    // If it's before the visibility time, it's released today
    if (now.getHours() < visibilityHour || (now.getHours() === visibilityHour && now.getMinutes() < visibilityMinute)) {
      nextFriday.setHours(visibilityHour, visibilityMinute, 0, 0);
      return nextFriday;
    } else {
      // If it's after the visibility time, it's released NEXT Friday
      daysUntilFriday = 7;
    }
  }
  
  nextFriday.setDate(now.getDate() + daysUntilFriday);
  nextFriday.setHours(visibilityHour, visibilityMinute, 0, 0);
  
  return nextFriday;
};

/**
 * Formats a Date object to MySQL DATETIME string (YYYY-MM-DD HH:MM:SS)
 * @param {Date} date 
 * @returns {string}
 */
export const formatToMySQLDateTime = (date) => {
  if (!date) return null;
  const pad = (n) => n < 10 ? '0' + n : n;
  return date.getFullYear() + '-' +
    pad(date.getMonth() + 1) + '-' +
    pad(date.getDate()) + ' ' +
    pad(date.getHours()) + ':' +
    pad(date.getMinutes()) + ':' +
    pad(date.getSeconds());
};
