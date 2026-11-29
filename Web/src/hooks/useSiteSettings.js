import { useState, useEffect } from 'react';
import isseApi from '../services/api';

const DEFAULT_SETTINGS = {
  whatsapp_number: '+919876543210',
  whatsapp_default_message: 'Hello ISSE, I would like to inquire about cohort admissions and programs.',
  contact_email: 'contact@isseglobal.com',
  support_phone: '+91 11 4567 8900',
  headquarters_address: 'ISSE Global Center for Skills, Innovation & Sustainability, Sector 62, Knowledge Corridor, New Delhi NCR, India',
  social_linkedin: 'https://linkedin.com/company/isse-global',
  social_twitter: 'https://twitter.com/ISSE_Global',
  social_instagram: 'https://instagram.com/isse_global',
  social_facebook: 'https://facebook.com/isseglobal',
  social_youtube: 'https://youtube.com/@isseglobal',
  admissions_open: 'true',
};

export function useSiteSettings() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadSettings() {
      try {
        const res = await isseApi.getSettings();
        if (isMounted && res.success && res.data) {
          setSettings(prev => ({
            ...prev,
            ...res.data,
          }));
        }
      } catch (err) {
        // Graceful fallback to default constants
        console.warn('Could not fetch live settings from backend, using default configurations.');
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadSettings();

    return () => {
      isMounted = false;
    };
  }, []);

  return { settings, loading };
}

export default useSiteSettings;
