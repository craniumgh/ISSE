import fetch from "node-fetch";

const suggestionCache = new Map();
const placeDetailsCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

const getCachedSuggestion = (key) => {
  const cached = suggestionCache.get(key);
  if (!cached || cached.expiresAt < Date.now()) {
    suggestionCache.delete(key);
    return null;
  }
  return cached.value;
};

const setCachedSuggestion = (key, value) => {
  suggestionCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
};

const getCachedPlaceDetails = (key) => {
  const cached = placeDetailsCache.get(key);
  if (!cached || cached.expiresAt < Date.now()) {
    placeDetailsCache.delete(key);
    return null;
  }
  return cached.value;
};

const setCachedPlaceDetails = (key, value) => {
  placeDetailsCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
};

const readGoogleAddressComponent = (components, acceptedTypes) => {
  if (!Array.isArray(components)) return "";
  const match = components.find((component) =>
    acceptedTypes.some((type) => Array.isArray(component.types) && component.types.includes(type))
  );
  return match?.long_name || "";
};

const mapGooglePlaceDetails = (place) => {
  const location = place?.geometry?.location || {};
  const components = place?.address_components || [];
  return {
    place_id: place?.place_id || "",
    description: place?.formatted_address || place?.name || "",
    name: place?.name || (place?.formatted_address ? place.formatted_address.split(",")[0].trim() : ""),
    lat: Number(location.lat),
    lng: Number(location.lng),
    area:
      readGoogleAddressComponent(components, ["sublocality_level_1", "sublocality", "neighborhood", "route"]) || "",
    city:
      readGoogleAddressComponent(components, ["locality", "postal_town", "administrative_area_level_3"]) ||
      readGoogleAddressComponent(components, ["sublocality", "sublocality_level_1"]),
    state: readGoogleAddressComponent(components, ["administrative_area_level_1"]),
    pincode: readGoogleAddressComponent(components, ["postal_code"]),
  };
};

const mapNominatimPlace = (item) => {
  const address = item?.address || {};
  const placeName =
    address.amenity ||
    address.building ||
    address.shop ||
    address.leisure ||
    address.tourism ||
    (item.display_name ? item.display_name.split(",")[0].trim() : "");

  const area =
    address.suburb ||
    address.neighbourhood ||
    address.residential ||
    address.road ||
    address.county ||
    "";
  const city =
    address.city ||
    address.town ||
    address.village ||
    address.municipality ||
    address.state_district ||
    "";
  const state = address.state || "";
  const pincode = address.postcode || "";

  return {
    place_id: String(item.place_id || ""),
    description: item.display_name || "",
    name: placeName || area || city || item.display_name,
    main_text: placeName || item.display_name,
    secondary_text: [area, city, state, pincode].filter(Boolean).join(", "),
    lat: Number(item.lat),
    lng: Number(item.lon),
    area: area || city,
    city: city || area || "Local Area",
    state: state,
    pincode: pincode,
  };
};

export const suggestLocationController = async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    if (q.length < 2) {
      return res.status(400).json({ message: "Search query must be at least 2 characters." });
    }

    const cacheKey = q.toLowerCase();
    const cached = getCachedSuggestion(cacheKey);
    if (cached) {
      return res.status(200).json({ result: cached });
    }

    const key = process.env.GOOGLE_API_KEY || process.env.KD_GOOGLE_MAP_KEY;
    let suggestions = [];

    if (key) {
      const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(q)}&components=country:in&key=${key}`;
      const response = await fetch(url, { timeout: 8000 });
      const data = await response.json();
      if (data.status === "OK" && Array.isArray(data.predictions)) {
        suggestions = data.predictions.slice(0, 10).map((item) => {
          const secondary = item.structured_formatting?.secondary_text || "";
          const secondaryParts = secondary.split(",").map((s) => s.trim()).filter(Boolean);

          let area = "";
          let city = "";
          let state = "";
          let pincode = "";

          // Extract pincode if exists (6 digits)
          const pinMatch = item.description.match(/\b\d{6}\b/);
          if (pinMatch) {
            pincode = pinMatch[0];
          }

          if (secondaryParts.length >= 3) {
            area = secondaryParts[0];
            city = secondaryParts[1];
            state = secondaryParts[2].replace(/\b\d{6}\b/, "").trim();
          } else if (secondaryParts.length === 2) {
            area = secondaryParts[0];
            city = secondaryParts[1].replace(/\b\d{6}\b/, "").trim();
          } else if (secondaryParts.length === 1) {
            city = secondaryParts[0].replace(/\b\d{6}\b/, "").trim();
          }

          return {
            place_id: item.place_id,
            description: item.description,
            name: item.structured_formatting?.main_text || item.description.split(",")[0].trim(),
            main_text: item.structured_formatting?.main_text || item.description,
            secondary_text: secondary,
            area: area || (secondaryParts.length > 0 ? secondaryParts[0] : ""),
            city: city || (secondaryParts.length > 0 ? secondaryParts[0] : ""),
            state: state,
            pincode: pincode,
          };
        });
      }
    }

    if (suggestions.length === 0) {
      const fallbackUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=10&countrycodes=in&addressdetails=1&q=${encodeURIComponent(q)}`;
      const response = await fetch(fallbackUrl, {
        headers: { "User-Agent": "InstaYaar/1.0 location-suggestions" },
        timeout: 8000,
      });
      const data = await response.json();
      suggestions = Array.isArray(data)
        ? data.map(mapNominatimPlace)
        : [];
    }

    setCachedSuggestion(cacheKey, suggestions);
    return res.status(200).json({ result: suggestions });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const placeDetailsController = async (req, res) => {
  try {
    const placeId = String(req.query.place_id || "").trim();
    const description = String(req.query.description || "").trim();
    if (!placeId && description.length < 3) {
      return res.status(400).json({ message: "Place id or a searchable location description is required." });
    }

    const cacheKey = placeId || description.toLowerCase();
    const cached = getCachedPlaceDetails(cacheKey);
    if (cached) {
      return res.status(200).json({ result: cached });
    }

    const key = process.env.GOOGLE_API_KEY || process.env.KD_GOOGLE_MAP_KEY;
    if (placeId && key) {
      const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(
        placeId
      )}&fields=place_id,formatted_address,geometry,address_component,name&key=${key}`;
      const response = await fetch(url, { timeout: 8000 });
      const data = await response.json();
      if (data.status === "OK" && data.result) {
        const result = mapGooglePlaceDetails(data.result);
        setCachedPlaceDetails(cacheKey, result);
        return res.status(200).json({ result });
      }
    }

    const fallbackQuery = description || placeId;
    const fallbackUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&addressdetails=1&q=${encodeURIComponent(
      fallbackQuery
    )}`;
    const response = await fetch(fallbackUrl, {
      headers: { "User-Agent": "InstaYaar/1.0 location-details" },
      timeout: 8000,
    });
    const data = await response.json();
    const firstResult = Array.isArray(data) ? data[0] : null;
    if (!firstResult) {
      return res.status(404).json({ message: "No location details found." });
    }

    const result = mapNominatimPlace(firstResult);
    setCachedPlaceDetails(cacheKey, result);
    return res.status(200).json({ result });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const convertLatLonToCityController = async (req, res) => {
  try {
    const { lat, lon } = req.query;
    if (!lat || !lon) {
      return res.status(400).json({ message: "Latitude (lat) and longitude (lon) are required." });
    }

    const latlng = `${lat},${lon}`;
    const key = process.env.GOOGLE_API_KEY || process.env.KD_GOOGLE_MAP_KEY;
    if (!key) {
      return res.status(500).json({ message: "Google Maps API key is not configured in backend environment." });
    }

    const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(
      latlng
    )}&key=${key}`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.status !== "OK") {
      return res.status(400).json({ message: "Failed to geocode latitude/longitude coordinates." });
    }

    const firstResult = data.results[0];
    if (!firstResult) {
      return res.status(404).json({ message: "No address results found for coordinates." });
    }

    // Try to get long_name for city/state components or fallback to format
    const component0 = firstResult.address_components[0]?.long_name || "";
    const component4 = firstResult.address_components[4]?.long_name || "";

    return res.status(200).json({ result: `${component0},${component4}` });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
  const p = Math.PI / 180;
  const dLat = (lat2 - lat1) * p;
  const dLon = (lon2 - lon1) * p;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * p) * Math.cos(lat2 * p) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return 6371 * c; // in kilometers
};

export const nearbyPlacesController = async (req, res) => {
  try {
    let lat = Number(req.query.lat);
    let lng = Number(req.query.lng || req.query.lon);
    const city = String(req.query.city || "").trim();
    const area = String(req.query.area || "").trim();
    const activity = String(req.query.activity || req.query.category || "").trim();
    const radiusMeters = Number(req.query.radius) || 15000;
    const maxRadiusKm = radiusMeters / 1000;

    const key = process.env.GOOGLE_API_KEY || process.env.KD_GOOGLE_MAP_KEY;

    // 0. If lat/lng are missing or default, geocode the Yaar's area / city first
    if ((isNaN(lat) || isNaN(lng) || (lat === 0 && lng === 0)) && (area || city)) {
      try {
        const geoQuery = `${area ? `${area}, ` : ""}${city}, India`.trim();
        if (key) {
          const geoUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(geoQuery)}&key=${key}`;
          const geoRes = await fetch(geoUrl, { timeout: 6000 });
          const geoData = await geoRes.json();
          if (geoData.status === "OK" && geoData.results?.[0]?.geometry?.location) {
            lat = Number(geoData.results[0].geometry.location.lat);
            lng = Number(geoData.results[0].geometry.location.lng);
          }
        }

        if (isNaN(lat) || isNaN(lng) || (lat === 0 && lng === 0)) {
          const osmGeoUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(geoQuery)}`;
          const osmRes = await fetch(osmGeoUrl, {
            headers: { "User-Agent": "InstaYaar/1.0 geocode" },
            timeout: 6000,
          });
          const osmData = await osmRes.json();
          if (Array.isArray(osmData) && osmData[0]) {
            lat = Number(osmData[0].lat);
            lng = Number(osmData[0].lon);
          }
        }
      } catch (geoErr) {
        console.error("Geocoding Yaar area failed:", geoErr.message);
      }
    }

    const cacheKey = `nearby_${isNaN(lat) ? "0" : lat.toFixed(3)}_${isNaN(lng) ? "0" : lng.toFixed(3)}_${city}_${area}_${activity}_${radiusMeters}`;
    const cached = getCachedSuggestion(cacheKey);
    if (cached) {
      return res.status(200).json({ success: true, result: cached, data: cached });
    }

    let venues = [];

    // Map activity to search keywords and categories
    let keyword = "cafe OR coffee OR park OR restaurant OR mall OR market";
    let type = "establishment";
    const actLower = activity.toLowerCase();
    if (actLower.includes("coffee") || actLower.includes("cafe") || actLower.includes("tea")) {
      keyword = "cafe OR coffee shop OR tea";
      type = "cafe";
    } else if (actLower.includes("movie") || actLower.includes("cinema")) {
      keyword = "movie theater OR cinema OR cineplex";
      type = "movie_theater";
    } else if (actLower.includes("shop") || actLower.includes("mall")) {
      keyword = "shopping mall OR shopping center OR market";
      type = "shopping_mall";
    } else if (actLower.includes("walk") || actLower.includes("park") || actLower.includes("garden")) {
      keyword = "park OR garden OR promenade";
      type = "park";
    } else if (actLower.includes("food") || actLower.includes("dinner") || actLower.includes("lunch")) {
      keyword = "restaurant OR food court OR dining";
      type = "restaurant";
    }

    // 1. Try Google Places Nearby Search around Yaar's exact coordinates within Yaar's service radius
    if (key && !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
      try {
        const url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lng}&radius=${radiusMeters}&keyword=${encodeURIComponent(
          keyword
        )}&key=${key}`;
        const response = await fetch(url, { timeout: 8000 });
        const data = await response.json();

        if (data.status === "OK" && Array.isArray(data.results)) {
          venues = data.results.map((place) => {
            const pLoc = place.geometry?.location || {};
            const pLat = Number(pLoc.lat) || lat;
            const pLng = Number(pLoc.lng) || lng;
            const distFromYaar = calculateDistanceKm(lat, lng, pLat, pLng);

            let cat = "landmark";
            const types = place.types || [];
            if (types.includes("cafe")) cat = "cafe";
            else if (types.includes("shopping_mall") || types.includes("department_store")) cat = "mall";
            else if (types.includes("park")) cat = "park";
            else if (types.includes("movie_theater")) cat = "cinema";
            else if (types.includes("restaurant") || types.includes("food")) cat = "restaurant";

            return {
              id: place.place_id,
              name: place.name,
              address: place.vicinity || place.name,
              area: place.vicinity ? place.vicinity.split(",")[0].trim() : (area || city || "Nearby"),
              city: city || area || "Local Area",
              category: cat,
              latitude: pLat,
              longitude: pLng,
              distanceFromYaarKm: Number(distFromYaar.toFixed(1)),
              rating: place.rating || 0,
              user_ratings_total: place.user_ratings_total || 0,
              isPopular: (place.rating && place.rating >= 4.0) || (place.user_ratings_total && place.user_ratings_total > 30) || false,
            };
          });
        }
      } catch (err) {
        console.error("Google Nearby Places Search error:", err.message);
      }
    }

    // 2. If Nearby gave no results, try Text Search restricted strictly to area & city
    if (venues.length === 0 && key && (area || city)) {
      try {
        const textQuery = `${keyword} in ${area || city}, India`;
        const textUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(
          textQuery
        )}&key=${key}`;
        const response = await fetch(textUrl, { timeout: 8000 });
        const data = await response.json();

        if (data.status === "OK" && Array.isArray(data.results)) {
          venues = data.results.map((place) => {
            const pLoc = place.geometry?.location || {};
            const pLat = Number(pLoc.lat) || lat;
            const pLng = Number(pLoc.lng) || lng;
            const distFromYaar = (!isNaN(lat) && lat !== 0) ? calculateDistanceKm(lat, lng, pLat, pLng) : 1.0;

            let cat = "landmark";
            const types = place.types || [];
            if (types.includes("cafe")) cat = "cafe";
            else if (types.includes("shopping_mall")) cat = "mall";
            else if (types.includes("park")) cat = "park";
            else if (types.includes("movie_theater")) cat = "cinema";
            else if (types.includes("restaurant") || types.includes("food")) cat = "restaurant";

            return {
              id: place.place_id,
              name: place.name,
              address: place.formatted_address || place.name,
              area: area || city || "Nearby",
              city: city || "Local Area",
              category: cat,
              latitude: pLat,
              longitude: pLng,
              distanceFromYaarKm: Number(distFromYaar.toFixed(1)),
              rating: place.rating || 0,
              user_ratings_total: place.user_ratings_total || 0,
              isPopular: true,
            };
          });
        }
      } catch (err) {
        console.error("Google Text Search error:", err.message);
      }
    }

    // 3. Fallback to OpenStreetMap within area
    if (venues.length === 0 && (city || area || (!isNaN(lat) && lat !== 0))) {
      try {
        const q = `${activity || "cafe park"} ${area || city}`.trim();
        const fallbackUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=10&countrycodes=in&addressdetails=1&q=${encodeURIComponent(
          q
        )}`;
        const response = await fetch(fallbackUrl, {
          headers: { "User-Agent": "InstaYaar/1.0 nearby-places" },
          timeout: 8000,
        });
        const data = await response.json();
        if (Array.isArray(data)) {
          venues = data.map((item, idx) => {
            const address = item.address || {};
            const placeName =
              address.amenity ||
              address.building ||
              address.shop ||
              address.leisure ||
              item.display_name.split(",")[0].trim();
            const pLat = Number(item.lat) || lat;
            const pLng = Number(item.lon) || lng;
            const distFromYaar = (!isNaN(lat) && lat !== 0) ? calculateDistanceKm(lat, lng, pLat, pLng) : (idx + 1) * 0.8;

            return {
              id: `osm_${item.place_id || idx}`,
              name: placeName,
              address: item.display_name,
              area: address.suburb || address.neighbourhood || area || city || "Nearby",
              city: address.city || address.town || city || "Local Area",
              category: "landmark",
              latitude: pLat,
              longitude: pLng,
              distanceFromYaarKm: Number(distFromYaar.toFixed(1)),
              isPopular: idx < 3,
            };
          });
        }
      } catch (err) {
        console.error("Nominatim fallback error:", err.message);
      }
    }

    // STRICT RADIUS FILTER: Filter out any venue that is beyond Yaar's service radius
    if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
      venues = venues.filter((v) => {
        if (v.latitude && v.longitude) {
          const dist = calculateDistanceKm(lat, lng, v.latitude, v.longitude);
          return dist <= maxRadiusKm + 1.0; // Allow strictly within Yaar's radius
        }
        return false;
      });
    }

    setCachedSuggestion(cacheKey, venues);
    return res.status(200).json({ success: true, result: venues, data: venues });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
