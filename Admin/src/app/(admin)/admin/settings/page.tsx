'use client';

import { useEffect, useState } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { isseService, SiteSettings } from '@/services/api/isse.service';
import { FiSave, FiRefreshCw, FiCheckCircle, FiGlobe, FiPhone, FiMail, FiMapPin, FiMessageSquare } from 'react-icons/fi';
import { FaLinkedin, FaTwitter, FaInstagram, FaFacebook, FaYoutube, FaWhatsapp } from 'react-icons/fa';

export default function SettingsPage() {
  const [settings, setSettings] = useState<SiteSettings>({
    whatsapp_number: '',
    whatsapp_default_message: '',
    contact_email: '',
    support_phone: '',
    headquarters_address: '',
    social_linkedin: '',
    social_twitter: '',
    social_instagram: '',
    social_facebook: '',
    social_youtube: '',
    admissions_open: 'true',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      setMsg(null);
      const res = await isseService.getSettings();
      if (res.success && res.data) {
        setSettings(prev => ({
          ...prev,
          ...res.data,
        }));
      }
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || 'Failed to load site settings' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleChange = (key: string, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setMsg(null);
      const res = await isseService.updateSettings(settings);
      if (res.success) {
        setMsg({ type: 'success', text: 'Site settings & social media links updated live!' });
      } else {
        setMsg({ type: 'error', text: res.message || 'Failed to save settings' });
      }
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || 'Error updating settings' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb pageName="Global Site & Social Media Configuration" />
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Update social media channels, WhatsApp floating assistant, contact information, and admissions statuses dynamically.
          </p>
        </div>
        <button
          onClick={fetchSettings}
          className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 text-sm font-semibold transition"
        >
          <FiRefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-primary' : ''}`} />
          Reload
        </button>
      </div>

      {/* Notification */}
      {msg && (
        <div className={`p-4 rounded-xl text-sm font-semibold flex items-center gap-2 ${msg.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
          {msg.type === 'success' ? <FiCheckCircle className="w-5 h-5 text-emerald-600" /> : '⚠️'}
          <span>{msg.text}</span>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-gray-400">
          <FiRefreshCw className="animate-spin text-primary w-8 h-8 mx-auto mb-2" />
          <p className="text-sm font-semibold">Loading live settings...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: WhatsApp Support & Direct Chat */}
          <div className="rounded-2xl bg-white dark:bg-gray-dark p-6 shadow-sm border border-gray-100 dark:border-gray-800">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2 mb-1">
              <FaWhatsapp className="text-emerald-500 text-lg" />
              WhatsApp Live Chat Widget
            </h3>
            <p className="text-xs text-gray-400 mb-5">
              Configures the floating WhatsApp action button displayed across the main ISSE website.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                  WhatsApp Phone Number (with Country Code)
                </label>
                <input
                  type="text"
                  placeholder="+919876543210"
                  value={settings.whatsapp_number || ''}
                  onChange={(e) => handleChange('whatsapp_number', e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:border-emerald-500 font-mono"
                />
                <span className="text-[11px] text-gray-400 mt-1 block">e.g. +919876543210 or 919876543210</span>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                  Default Pre-filled Chat Message
                </label>
                <input
                  type="text"
                  placeholder="Hello ISSE, I would like to inquire about cohort admissions."
                  value={settings.whatsapp_default_message || ''}
                  onChange={(e) => handleChange('whatsapp_default_message', e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
                <span className="text-[11px] text-gray-400 mt-1 block">Text preloaded in applicant's WhatsApp app when clicked.</span>
              </div>
            </div>
          </div>

          {/* Section 2: Contact Information & HQ */}
          <div className="rounded-2xl bg-white dark:bg-gray-dark p-6 shadow-sm border border-gray-100 dark:border-gray-800">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2 mb-1">
              <FiGlobe className="text-primary text-lg" />
              Institutional Contact Details
            </h3>
            <p className="text-xs text-gray-400 mb-5">
              These details appear across the website header, contact page, and footer.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5 flex items-center gap-1.5">
                  <FiMail className="text-primary" /> Admissions & General Email
                </label>
                <input
                  type="email"
                  placeholder="admissions@isseglobal.com"
                  value={settings.contact_email || ''}
                  onChange={(e) => handleChange('contact_email', e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5 flex items-center gap-1.5">
                  <FiPhone className="text-primary" /> Support / Office Phone
                </label>
                <input
                  type="text"
                  placeholder="+91 11 4567 8900"
                  value={settings.support_phone || ''}
                  onChange={(e) => handleChange('support_phone', e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:border-primary"
                />
              </div>

              <div className="col-span-1 md:col-span-2">
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5 flex items-center gap-1.5">
                  <FiMapPin className="text-primary" /> Global Headquarters / Campus Address
                </label>
                <textarea
                  rows={2}
                  placeholder="ISSE Global Secretariat & Campus, Knowledge Hub..."
                  value={settings.headquarters_address || ''}
                  onChange={(e) => handleChange('headquarters_address', e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:border-primary resize-none"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Dynamic Social Media Channels */}
          <div className="rounded-2xl bg-white dark:bg-gray-dark p-6 shadow-sm border border-gray-100 dark:border-gray-800">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2 mb-1">
              <span>🌐</span> Dynamic Social Media Links
            </h3>
            <p className="text-xs text-gray-400 mb-5">
              These URLs power the clickable social icons in the footer and contact sections across the whole website.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* LinkedIn */}
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5 flex items-center gap-1.5">
                  <FaLinkedin className="text-[#0A66C2] text-base" /> LinkedIn Page URL
                </label>
                <input
                  type="url"
                  placeholder="https://linkedin.com/company/isse-global"
                  value={settings.social_linkedin || ''}
                  onChange={(e) => handleChange('social_linkedin', e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:border-primary"
                />
              </div>

              {/* Twitter / X */}
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5 flex items-center gap-1.5">
                  <FaTwitter className="text-[#1DA1F2] text-base" /> Twitter / X Profile URL
                </label>
                <input
                  type="url"
                  placeholder="https://twitter.com/ISSE_Global"
                  value={settings.social_twitter || ''}
                  onChange={(e) => handleChange('social_twitter', e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:border-primary"
                />
              </div>

              {/* Instagram */}
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5 flex items-center gap-1.5">
                  <FaInstagram className="text-[#E4405F] text-base" /> Instagram Profile URL
                </label>
                <input
                  type="url"
                  placeholder="https://instagram.com/isse_global"
                  value={settings.social_instagram || ''}
                  onChange={(e) => handleChange('social_instagram', e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:border-primary"
                />
              </div>

              {/* Facebook */}
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5 flex items-center gap-1.5">
                  <FaFacebook className="text-[#1877F2] text-base" /> Facebook Page URL
                </label>
                <input
                  type="url"
                  placeholder="https://facebook.com/isseglobal"
                  value={settings.social_facebook || ''}
                  onChange={(e) => handleChange('social_facebook', e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:border-primary"
                />
              </div>

              {/* YouTube */}
              <div className="col-span-1 md:col-span-2">
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5 flex items-center gap-1.5">
                  <FaYoutube className="text-[#FF0000] text-base" /> YouTube Channel URL
                </label>
                <input
                  type="url"
                  placeholder="https://youtube.com/@isseglobal"
                  value={settings.social_youtube || ''}
                  onChange={(e) => handleChange('social_youtube', e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:border-primary"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Admissions Cohort Status */}
          <div className="rounded-2xl bg-white dark:bg-gray-dark p-6 shadow-sm border border-gray-100 dark:border-gray-800">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2 mb-1">
              <span>🎯</span> Admissions Status
            </h3>
            <p className="text-xs text-gray-400 mb-4">
              Toggle whether new candidate applications are actively accepted for upcoming cohorts.
            </p>

            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="admissions_open"
                  value="true"
                  checked={String(settings.admissions_open) === 'true'}
                  onChange={() => handleChange('admissions_open', 'true')}
                  className="text-primary focus:ring-primary h-4 w-4"
                />
                <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">Admissions Active & Open</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="admissions_open"
                  value="false"
                  checked={String(settings.admissions_open) === 'false'}
                  onChange={() => handleChange('admissions_open', 'false')}
                  className="text-primary focus:ring-primary h-4 w-4"
                />
                <span className="text-sm font-bold text-rose-600 dark:text-rose-400">Admissions Closed / Waitlist</span>
              </label>
            </div>
          </div>

          {/* Save Action */}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-white font-bold text-sm shadow-md hover:bg-opacity-90 transition disabled:opacity-50"
            >
              {saving ? <FiRefreshCw className="animate-spin w-4 h-4" /> : <FiSave className="w-4 h-4" />}
              Save All Settings
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
