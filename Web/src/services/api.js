// ISSE API Client Service
const API_BASE_URL = (import.meta.env.VITE_REACT_APP_BASE_URL || 'http://localhost:4004').trim();

/**
 * Universal fetch wrapper for ISSE API endpoints
 */
async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  try {
    const response = await fetch(url, {
      ...options,
      headers,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || `Request failed with status ${response.status}`);
    }

    return data;
  } catch (error) {
    console.error(`API Error [${endpoint}]:`, error);
    throw error;
  }
}

export const isseApi = {
  // 1. Submit Cohort Application
  async submitApplication(applicationData) {
    return request('/api/v1/isse/apply', {
      method: 'POST',
      body: JSON.stringify(applicationData),
    });
  },

  // 2. Submit Institutional Partnership Proposal
  async submitPartnership(partnershipData) {
    return request('/api/v1/isse/partnerships', {
      method: 'POST',
      body: JSON.stringify(partnershipData),
    });
  },

  // 3. Submit Contact Inquiry
  async submitContact(contactData) {
    return request('/api/v1/isse/contacts', {
      method: 'POST',
      body: JSON.stringify(contactData),
    });
  },

  // 4. Subscribe to Newsletter
  async subscribeNewsletter(email, source = 'website_footer') {
    return request('/api/v1/isse/newsletters', {
      method: 'POST',
      body: JSON.stringify({ email, source }),
    });
  },

  // 5. Get Public Site Settings & Social Media Links
  async getSettings() {
    return request('/api/v1/isse/settings', {
      method: 'GET',
    });
  },

  async verifyCertificate(certificateNo) {
    return request(`/api/v1/isse/certificates/${encodeURIComponent(certificateNo)}/verify`, {
      method: 'GET',
    });
  },
};

export default isseApi;
