"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { PermissionGate } from "@/components/Auth/PermissionGate";
import { EmailBrandConfig, marketingService } from "@/services/api";
import { FiArrowLeft, FiSave, FiRotateCcw, FiLayout } from "react-icons/fi";

const defaultTemplates = {
  free_users: {
    title: "Unlock Premium Power: Contact Matches Directly",
    body: "Hi {{ name }},\n\nUnlock unlimited direct contacts, priority chat, and direct profile compatibility scores. Your prospective matches are looking for someone like you!\n\nUpgrade your Dhol Matrimony membership today to start your conversations instantly.",
    cta_url: "dhol://subscription-plans",
  },
  incomplete_onboarding: {
    title: "Complete Your Profile to Get 5x More Matches!",
    body: "Hi {{ name }},\n\nWe noticed a few details or photos are missing in your profile. Profiles with complete partner preferences and photos get up to 500% higher interaction rates!\n\nTap here to complete your details now and match with the right people.",
    cta_url: "dhol://edit-profile",
  },
  inactive_7d: {
    title: "New Verified Profiles matching your criteria!",
    body: "Hi {{ name }},\n\nIt's been a week since you logged in, and new verified profiles matching your partner preferences have just joined Dhol Matrimony!\n\nOpen the app now to see your personalized picks.",
    cta_url: "dhol://matches",
  },
  inactive_30d: {
    title: "We miss you! Special discount inside",
    body: "Hi {{ name }},\n\nWe would love to help you find your perfect life partner. We have customized a special 30% discount on all premium plans just for you!\n\nUse code DHOL30 or click below to explore new matches today.",
    cta_url: "dhol://subscription-plans",
  },
  subscription_expiring: {
    title: "Don't lose contact: Renew your subscription",
    body: "Hi {{ name }},\n\nYour premium subscription is expiring soon. Renew today to keep chatting without interruption and retain your priority match placement!\n\nClick below to renew with exclusive pricing.",
    cta_url: "dhol://subscription-plans",
  },
  payment_abandoned: {
    title: "Complete your purchase and get priority matches",
    body: "Hi {{ name }},\n\nWe noticed you didn't complete your premium upgrade. If you had any issues, we are here to help. Complete your purchase now and we'll boost your profile views for the next 7 days!\n\nClick here to resume where you left off.",
    cta_url: "dhol://subscription-plans",
  },
  custom_users: {
    title: "Exclusive VIP Partner Recommendations",
    body: "Hi {{ name }},\n\nHere is a personalized preview of verified profiles matched precisely with your criteria. Our matchmaking team has selected these profiles for you.\n\nOpen Dhol to view their full details now.",
    cta_url: "dhol://matches",
  },
};

const defaultBrandConfig: EmailBrandConfig = {
  primary_color: "#E84C6F",
  logo_url: "https://app.dhol.ai:4000/dhol_logo.png",
  brand_name: "DHOL MATRIMONY",
  footer_text: "You are receiving this because you have a Dhol account and marketing consent is enabled.\nUnsubscribe link will be automatically appended.",
  button_text: "Open Dhol",
  templates: defaultTemplates,
};

const segmentOptions = [
  { value: "free_users", label: "Free users", help: "No active subscription" },
  { value: "incomplete_onboarding", label: "Incomplete onboarding", help: "Profile/preference/photo gaps" },
  { value: "inactive_7d", label: "Inactive 7 days", help: "Reactivation audience" },
  { value: "inactive_30d", label: "Inactive 30 days", help: "Deep reactivation audience" },
  { value: "subscription_expiring", label: "Subscription expiring", help: "Renewal intent audience" },
  { value: "payment_abandoned", label: "Payment abandoned", help: "Started but did not complete payment" },
  { value: "custom_users", label: "Custom / Test users", help: "Specific list of user IDs, emails, or phone numbers" },
];

const htmlEscape = (value: string) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const renderTemplate = (text: string, context: Record<string, string>) =>
  String(text || "").replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) =>
    context[key] !== undefined ? context[key] : match
  );

export default function EmailBrandCustomizerPage() {
  const [config, setConfig] = useState<EmailBrandConfig>(defaultBrandConfig);
  const [selectedSegment, setSelectedSegment] = useState<string>("free_users");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchConfig = async () => {
    setIsLoading(true);
    try {
      const response = await marketingService.getBrandConfig();
      if (response.data) {
        setConfig({
          ...defaultBrandConfig,
          ...response.data,
          templates: {
            ...defaultTemplates,
            ...(response.data.templates || {}),
          },
        });
      }
    } catch (err) {
      console.error("Failed to load brand config", err);
      setMessage({ type: "error", text: "Failed to load brand configuration settings." });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchConfig();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setMessage(null);
    try {
      await marketingService.updateBrandConfig(config);
      setMessage({ type: "success", text: "Email brand and template configurations updated successfully." });
    } catch (err) {
      console.error("Failed to save brand config", err);
      setMessage({ type: "error", text: "Failed to save configurations." });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    if (window.confirm("Are you sure you want to reset to default brand and template styling?")) {
      setConfig(defaultBrandConfig);
      setMessage({ type: "success", text: "Reset to default guidelines. Save to persist changes." });
    }
  };

  const activeTemplate = config.templates?.[selectedSegment] || defaultTemplates[selectedSegment as keyof typeof defaultTemplates];
  const context = {
    name: "Amit Kumar",
    campaign_name: selectedSegment.toUpperCase(),
    cta_url: activeTemplate?.cta_url || "#",
    tracking_url: activeTemplate?.cta_url || "#",
    unsubscribe_url: "#",
  };
  const resolvedTitle = renderTemplate(activeTemplate?.title || "", context);
  const resolvedBody = renderTemplate(activeTemplate?.body || "", context);

  const isFullHtml = /<html/i.test(resolvedBody) || /<!DOCTYPE/i.test(resolvedBody);
  const hasTags = /<[a-z/][\s\S]*>/i.test(resolvedBody);
  const bodyHtml = hasTags ? resolvedBody : htmlEscape(resolvedBody);

  const previewHtml = isFullHtml ? resolvedBody : `
    <div style="background-color:#f3f4f6; padding: 20px; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; min-height: 100%; box-sizing: border-box;">
      <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06); border: 1px solid #e5e7eb;">
        <!-- Header -->
        <div style="background-color: ${htmlEscape(config.primary_color)}; padding: 24px; text-align: center;">
          <img src="${htmlEscape(config.logo_url || 'https://app.dhol.ai:4000/dhol_logo.png')}" alt="Logo" style="height: 40px; display: inline-block; vertical-align: middle; margin-right: 12px;" />
          <span style="color: #ffffff; font-size: 22px; font-weight: 800; vertical-align: middle; letter-spacing: 0.05em; font-family: sans-serif;">${htmlEscape(config.brand_name || 'DHOL MATRIMONY')}</span>
        </div>
        <!-- Body Content -->
        <div style="padding: 32px; color: #1f2937;">
          <h2 style="font-size: 18px; font-weight: 800; color: #111827; margin-top: 0; margin-bottom: 16px; line-height: 1.4;">${htmlEscape(resolvedTitle || 'No Title')}</h2>
          <div style="font-size: 14px; color: #4b5563; line-height: 1.6; margin-bottom: 24px; white-space: pre-line;">${bodyHtml}</div>
          <div style="text-align: center; margin-bottom: 16px;">
            <a href="#" style="display: inline-block; background-color: ${htmlEscape(config.primary_color)}; color: #ffffff; font-weight: 700; font-size: 14px; padding: 12px 24px; text-decoration: none; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
              ${htmlEscape(config.button_text || 'Open Dhol')}
            </a>
          </div>
        </div>
        <!-- Footer -->
        <div style="background-color: #f9fafb; padding: 20px; border-top: 1px solid #f3f4f6; text-align: center; font-size: 11px; color: #6b7280; line-height: 1.6;">
          ${htmlEscape(config.footer_text || '').replace(/\n/g, '<br />')}
          <br />
          <a href="#" style="color: ${htmlEscape(config.primary_color)}; text-decoration: none; font-weight: 600;">Unsubscribe from this channel</a>
          <p style="margin-top: 8px; margin-bottom: 0; font-size: 10px; color: #9ca3af;">&copy; 2026 ${htmlEscape(config.brand_name || 'DHOL MATRIMONY')}. All rights reserved.</p>
        </div>
      </div>
    </div>
  `;

  return (
    <PermissionGate permission="manage_marketing">
      <div className="mx-auto max-w-7xl">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Breadcrumb pageName="Email Brand Customizer" />
          <Link
            href="/admin/marketing/templates"
            className="inline-flex items-center gap-2 rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-gray-dark dark:text-white"
          >
            <FiArrowLeft /> Back to Templates
          </Link>
        </div>

        {message && (
          <div
            className={`mb-6 rounded-2xl border p-4 text-sm font-semibold ${
              message.type === "success"
                ? "border-green-200 bg-green-50 text-green-700 dark:border-green-900/40 dark:bg-green-900/20 dark:text-green-300"
                : "border-red-200 bg-red-50 text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-300"
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Settings Form */}
          <section className="rounded-2xl border border-stroke bg-white p-6 shadow-sm dark:border-dark-3 dark:bg-gray-dark">
            <h2 className="mb-6 text-xl font-black text-dark dark:text-white flex items-center gap-2">
              <FiLayout className="text-primary" /> Brand & Template Assets
            </h2>
            
            {isLoading ? (
              <p className="text-sm text-dark-5 dark:text-dark-6 font-semibold">Loading configurations...</p>
            ) : (
              <form onSubmit={handleSave} className="space-y-5">
                {/* Brand Styles Section */}
                <div className="border-b border-stroke pb-5 dark:border-dark-3 space-y-4">
                  <h3 className="text-sm font-black text-dark dark:text-white uppercase tracking-wider">Brand Style Customization</h3>
                  
                  <div>
                    <label className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">
                      Brand Name / Header Title
                    </label>
                    <input
                      type="text"
                      value={config.brand_name}
                      onChange={(e) => setConfig({ ...config, brand_name: e.target.value })}
                      required
                      maxLength={100}
                      className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">
                      Brand Logo URL
                    </label>
                    <input
                      type="url"
                      value={config.logo_url}
                      onChange={(e) => setConfig({ ...config, logo_url: e.target.value })}
                      required
                      maxLength={500}
                      className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">
                        Primary Theme Color
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="color"
                          value={config.primary_color}
                          onChange={(e) => setConfig({ ...config, primary_color: e.target.value })}
                          className="h-11 w-14 cursor-pointer rounded-xl border border-stroke bg-transparent p-1 dark:border-dark-3"
                        />
                        <input
                          type="text"
                          value={config.primary_color}
                          onChange={(e) => setConfig({ ...config, primary_color: e.target.value })}
                          required
                          pattern="^#[0-9A-Fa-f]{6}$"
                          className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">
                        CTA Button Text
                      </label>
                      <input
                        type="text"
                        value={config.button_text}
                        onChange={(e) => setConfig({ ...config, button_text: e.target.value })}
                        required
                        maxLength={40}
                        className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">
                      Branded Footer Disclaimer
                    </label>
                    <textarea
                      rows={3}
                      value={config.footer_text}
                      onChange={(e) => setConfig({ ...config, footer_text: e.target.value })}
                      required
                      maxLength={1000}
                      className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                    />
                  </div>
                </div>

                {/* Templates Section */}
                <div className="space-y-4 pt-1">
                  <h3 className="text-sm font-black text-dark dark:text-white uppercase tracking-wider">Prebuilt Copy Templates</h3>
                  
                  <div>
                    <label className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">
                      Select Segment Copy To Edit
                    </label>
                    <select
                      value={selectedSegment}
                      onChange={(e) => setSelectedSegment(e.target.value)}
                      className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white font-semibold"
                    >
                      {segmentOptions.map((s) => (
                        <option key={s.value} value={s.value}>{s.label} ({s.help})</option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-xl border border-stroke p-4 dark:border-dark-3 space-y-4 bg-gray-2/20 dark:bg-dark-2/10">
                    <div>
                      <label className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Title</label>
                      <input
                        type="text"
                        value={activeTemplate?.title || ""}
                        onChange={(e) => {
                          const updated = { ...config.templates };
                          updated[selectedSegment] = {
                            title: e.target.value,
                            body: activeTemplate?.body || "",
                            cta_url: activeTemplate?.cta_url || "",
                          };
                          setConfig({ ...config, templates: updated });
                        }}
                        required
                        maxLength={180}
                        className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white font-semibold"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Body Message</label>
                      <textarea
                        rows={4}
                        value={activeTemplate?.body || ""}
                        onChange={(e) => {
                          const updated = { ...config.templates };
                          updated[selectedSegment] = {
                            title: activeTemplate?.title || "",
                            body: e.target.value,
                            cta_url: activeTemplate?.cta_url || "",
                          };
                          setConfig({ ...config, templates: updated });
                        }}
                        required
                        maxLength={5000}
                        className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">CTA Link / Deep Link</label>
                      <input
                        type="text"
                        value={activeTemplate?.cta_url || ""}
                        onChange={(e) => {
                          const updated = { ...config.templates };
                          updated[selectedSegment] = {
                            title: activeTemplate?.title || "",
                            body: activeTemplate?.body || "",
                            cta_url: e.target.value,
                          };
                          setConfig({ ...config, templates: updated });
                        }}
                        required
                        maxLength={500}
                        className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 border-t border-stroke pt-5 dark:border-dark-3">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-2 rounded-xl border border-stroke bg-white px-5 py-3 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                  >
                    <FiRotateCcw /> Reset Defaults
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-white shadow-lg shadow-primary/20 transition hover:bg-opacity-90 disabled:opacity-50"
                  >
                    <FiSave /> {isSaving ? "Saving Config..." : "Save Brand Settings"}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Real-time Preview Panel */}
          <section className="rounded-2xl border border-stroke bg-white p-6 shadow-sm dark:border-dark-3 dark:bg-gray-dark flex flex-col">
            <h2 className="mb-6 text-xl font-black text-dark dark:text-white">Live Email Preview</h2>
            <div className="flex-grow rounded-2xl border border-stroke overflow-hidden shadow-inner bg-gray-2 dark:bg-dark-2 min-h-[460px]">
              <iframe
                key={selectedSegment}
                title="Live Brand Layout Preview"
                srcDoc={previewHtml}
                className="w-full h-full min-h-[460px] border-0"
              />
            </div>
          </section>
        </div>
      </div>
    </PermissionGate>
  );
}
