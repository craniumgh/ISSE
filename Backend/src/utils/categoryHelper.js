import db from '../config/db.js';

let categoryCache = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 60 * 1000; // 1 minute cache

// Static fallback map of canonical IDs & slugs to Human-readable names
const CANONICAL_FALLBACK_MAP = {
  // Main categories
  'a0fb42bb046b1fbf5d0f75d9': 'Explore',
  'explore': 'Explore',
  '67df3616596bf5cab1c7a36e': 'Shopping',
  '67df3610596bf5cab1c7a36e': 'Shopping',
  'shopping': 'Shopping',
  '67df3610580bf5cab1c7a36e': 'Shopping',
  'da19857848c3208176123401': 'Coffee & Conversation',
  'coffee-conversation': 'Coffee & Conversation',
  'coffee': 'Coffee & Conversation',
  '537ca94229880ce05faded93': 'Coffee & Conversation',
  'da882ce2d3f02e854bd787d4': 'Movies',
  'movies': 'Movies',
  '69cb6812cfd5d2fd4658eb0a': 'Food & Dinner',
  'food-dinner': 'Food & Dinner',
  'dinner': 'Food & Dinner',
  '76df3553fac8af561f3bdca1': 'Food & Dinner',
  '724cec52ee3499c9ec542153': 'Gaming & Play',
  'gaming-play': 'Gaming & Play',
  'gaming': 'Gaming & Play',
  '2117a5735218148ee862112c': 'Gaming & Play',
  '52e4776941e0826bbac73767': 'Sports',
  'sports': 'Sports',
  '3ea750865dec0c8d985d568e': 'Events',
  'events': 'Events',

  // Subcategories
  '1eba829294976c0390e22e4e': 'City Tour',
  '7fb2d3a293d12cac78a81953': 'City Walk',
  '8ce277089bc17e3caf541a37': 'Museums',
  '70c7cee9a7282d96130dbc0d': 'Heritage',
  'b9f60f6dd8b4b157e6fac907': 'Hidden Gems',
  'c1cec2889a388175b446c5bd': 'Photo Walks',
  'f97bc737dd1bfccf8115a3ad': 'Local Places',
  'b340dd6cfdbf23865283383c': 'Mall Shopping',
  'a07df4f5ce93b9c4c679327e': 'Local Markets',
  '61e1a990d4925ced6b46c12b': 'Thrift & Flea Markets',
  '93e36fd6b90e27160d4c810b': 'Fashion & Styling',
  '22dae5e6e700684bd268a72e': 'Shopping Assistance',
  'c0b4383ac459447bab43157a': 'Coffee Meet',
  '7e37f98f6e4fb805d6370c56': 'Casual Conversation',
  '8ff7b0cf0c3c9533bea5711d': 'Workspace Work & Chat',
  'ac407029ac13db6a04ccd642': 'Book Reading & Discussion',
  '9895aeb8d1e845f52ce7698d': 'Catch-up',
  '324415ada561a6eb93faf09e': 'Cinema & Theater',
  '2f9b8ac1e31e7a9b632932fa': 'Movie Companion',
  'd1b03308a7c91763c0170866': 'Film Plans',
  '1d4f00f86b1df4d1da78e66b': 'Film Festivals',
  'a942aa265c5e9e411d3cdd12': 'Dining Out',
  'c1bfd4aa4b3f71b8e8f061d6': 'Food Walk',
  'c417cedc17f81d23c6ebcd2b': 'Café/Hangout',
  'd9ff89ec57e331a9dd01702b': 'Street Food',
  '747e397c42c7744c6902ef06': 'Fine Dining',
  'e80d671802ad4629aa393021': 'Brunch',
  '06c50cfd1d1ec2c9be68a436': 'Arcade & VR',
  'fc25c508c4aaf4cbad8e1d7d': 'Board Games',
  'e58f29ce5f691947002eb4c8': 'Bowling',
  '338705ac79d7372158bc22c6': 'Pool & Snooker',
  '6a7fb071bf27173f25eddec4': 'Gaming & Esports',
  'a52c067d740077d602f4c357': 'Cricket',
  '33921de08b6b13747ca832c7': 'Badminton',
  'cc5feb8fe3b191a769aee95f': 'Football',
  'd799728087e2a4f12463a018': 'Tennis',
  '116e73eda2833a014c20e936': 'Cycling',
  '4f27c2cc13a44a9ee1646119': 'Running',
  '459052b9151a5be9fcee0e07': 'Fitness & Gym',
  '4a9fd6ea8319cdfbe4c33f12': 'Local Events',
  '46471ae01b0d0c4ebf44a1d6': 'Concerts & Live Music',
  '6e67fda87c90369070399bd3': 'Exhibitions & Art',
  '3987820714c9b389c9a15044': 'Festivals & Fairs',
  '4bf9118b8258690896ee0bc6': 'Parties & Socials',
};

/**
 * Load or refresh category lookup map from database
 */
export const getCategoryMap = async () => {
  const now = Date.now();
  if (categoryCache && now - lastCacheTime < CACHE_TTL_MS) {
    return categoryCache;
  }

  try {
    const rows = await db.query("SELECT _id, name, slug FROM tbl_categories WHERE status <> 'deleted'");
    const map = { ...CANONICAL_FALLBACK_MAP };
    for (const row of rows) {
      if (row._id && row.name) {
        map[row._id] = row.name;
        map[row._id.toLowerCase()] = row.name;
      }
      if (row.slug && row.name) {
        map[row.slug] = row.name;
        map[row.slug.toLowerCase()] = row.name;
      }
    }
    categoryCache = map;
    lastCacheTime = now;
    return map;
  } catch (err) {
    console.error('Error fetching categories map in categoryHelper:', err);
    return CANONICAL_FALLBACK_MAP;
  }
};

/**
 * Check if a string looks like a raw Mongo/hex ObjectId
 */
const isHexId = (str) => /^[0-9a-fA-F]{24}$/.test(str);

/**
 * Resolve a single interest / category ID, slug, or name into its human-readable name
 */
export const resolveCategoryName = async (val) => {
  if (!val || typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';

  const catMap = await getCategoryMap();
  if (catMap[trimmed]) return catMap[trimmed];
  if (catMap[trimmed.toLowerCase()]) return catMap[trimmed.toLowerCase()];

  // If it's a raw 24-character hex ID that couldn't be resolved, try to see if fallback map has it
  if (isHexId(trimmed)) {
    return CANONICAL_FALLBACK_MAP[trimmed.toLowerCase()] || '';
  }

  // Format clean title casing for normal text
  return trimmed
    .replace(/[_-]/g, ' ')
    .split(' ')
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ')
    .trim();
};

/**
 * Resolve an array (or JSON string) of interests/activities to human-readable names
 */
export const resolveInterestsList = async (rawInterests) => {
  if (!rawInterests) return [];
  let list = [];

  if (Array.isArray(rawInterests)) {
    list = rawInterests;
  } else if (typeof rawInterests === 'string') {
    const trimmed = rawInterests.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        list = JSON.parse(trimmed);
      } catch {
        list = trimmed.split(',');
      }
    } else {
      list = trimmed.split(',');
    }
  }

  const catMap = await getCategoryMap();
  const resolved = [];

  for (const item of list) {
    if (!item) continue;
    const str = String(item).trim();
    if (!str) continue;

    let name = catMap[str] || catMap[str.toLowerCase()];
    if (!name) {
      if (isHexId(str)) {
        name = CANONICAL_FALLBACK_MAP[str.toLowerCase()] || '';
      } else {
        name = str
          .replace(/[_-]/g, ' ')
          .split(' ')
          .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : ''))
          .join(' ')
          .trim();
      }
    }

    if (name && !resolved.includes(name)) {
      resolved.push(name);
    }
  }

  return resolved;
};
