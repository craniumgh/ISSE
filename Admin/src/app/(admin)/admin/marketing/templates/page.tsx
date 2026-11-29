"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { PermissionGate } from "@/components/Auth/PermissionGate";
import { useAuth } from "@/contexts/AuthContext";
import { MarketingCampaign, MarketingTemplatePayload, EmailBrandConfig, marketingService } from "@/services/api";
import { FiArrowLeft, FiCheckCircle, FiFileText, FiGlobe, FiRefreshCw, FiShield } from "react-icons/fi";
import { BaseModal } from "@/components/ui/BaseModal";

const defaultBrandConfig: EmailBrandConfig = {
  primary_color: "#E84C6F",
  logo_url: "https://app.dhol.ai:4000/dhol_logo.png",
  brand_name: "DHOL MATRIMONY",
  footer_text: "You are receiving this because you have a Dhol account and marketing consent is enabled.\nUnsubscribe link will be automatically appended.",
  button_text: "Open Dhol"
};

const getErrorMessage = (error: unknown) => {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "Marketing templates failed to load.";
};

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

const parseChannels = (value: MarketingCampaign["channels_json"]) => {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export default function MarketingTemplatesPage() {
  const { hasPermission } = useAuth();
  const canManageMarketing = hasPermission("manage_marketing");
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);
  const [templates, setTemplates] = useState<MarketingTemplatePayload[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewTargetTemplate, setReviewTargetTemplate] = useState<MarketingTemplatePayload | null>(null);
  const [reviewTargetStatus, setReviewTargetStatus] = useState<"approved" | "rejected" | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<MarketingTemplatePayload | null>(null);
  const [brandConfig, setBrandConfig] = useState<EmailBrandConfig>(defaultBrandConfig);

  const selectedCampaign = useMemo(
    () => campaigns.find((campaign) => campaign.campaign_id === selectedCampaignId) || null,
    [campaigns, selectedCampaignId]
  );

  const loadCampaigns = async () => {
    setIsLoading(true);
    try {
      const response = await marketingService.listCampaigns({ limit: 50, offset: 0 });
      const items = response.data?.campaigns || [];
      setCampaigns(items);
      setSelectedCampaignId((current) => current || items[0]?.campaign_id || null);
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCampaigns();
    const loadBrandConfig = async () => {
      try {
        const response = await marketingService.getBrandConfig();
        if (response.data) setBrandConfig(response.data);
      } catch (err) {
        console.error("Failed to load brand config", err);
      }
    };
    loadBrandConfig();
  }, []);

  useEffect(() => {
    if (!selectedCampaignId) {
      setTemplates([]);
      return;
    }

    let mounted = true;
    const loadTemplates = async () => {
      setIsLoading(true);
      try {
        const response = await marketingService.getCampaign(selectedCampaignId);
        if (mounted) {
          setTemplates(response.data?.templates || []);
          setError(null);
        }
      } catch (loadError) {
        if (mounted) setError(getErrorMessage(loadError));
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    loadTemplates();
    return () => {
      mounted = false;
    };
  }, [selectedCampaignId]);

  const selectedChannels = selectedCampaign ? parseChannels(selectedCampaign.channels_json) : [];
  const englishFallbackMissing = selectedChannels.filter(
    (channel) => !templates.some((template) => template.language === "en" && template.channel === channel)
  );
  const languageCount = new Set(templates.map((template) => template.language)).size;
  const pendingReviewCount = templates.filter((template) => template.language !== "en" && template.review_status !== "approved").length;

  const reviewTemplate = (template: MarketingTemplatePayload, reviewStatus: "approved" | "rejected") => {
    const campaignId = template.campaign_id || selectedCampaignId;
    if (!template.template_id || !campaignId || !canManageMarketing) return;

    setReviewTargetTemplate(template);
    setReviewTargetStatus(reviewStatus);
    setReviewNotes("");
    setShowReviewModal(true);
  };

  const submitReview = async () => {
    if (!reviewTargetTemplate || !reviewTargetStatus || !selectedCampaignId) return;
    const campaignId = reviewTargetTemplate.campaign_id || selectedCampaignId;
    if (!reviewTargetTemplate.template_id) return;

    if (reviewTargetStatus === "rejected" && reviewNotes.trim().length < 3) {
      setError("Reject reason must be at least 3 characters.");
      return;
    }

    setIsSaving(true);
    setError(null);
    setShowReviewModal(false);

    try {
      await marketingService.reviewTemplate(reviewTargetTemplate.template_id, {
        review_status: reviewTargetStatus,
        review_notes: reviewNotes.trim() || null,
      });
      const response = await marketingService.getCampaign(campaignId);
      setTemplates(response.data?.templates || []);
      setError(null);
      setReviewTargetTemplate(null);
      setReviewTargetStatus(null);
    } catch (reviewError) {
      setError(getErrorMessage(reviewError));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <PermissionGate permission="view_marketing">
      <div className="mx-auto max-w-7xl">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Breadcrumb pageName="Marketing Templates" />
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={loadCampaigns}
              className="inline-flex items-center gap-2 rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-gray-dark dark:text-white"
            >
              <FiRefreshCw /> Refresh
            </button>
            {canManageMarketing && (
              <Link
                href="/admin/marketing/templates/design"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-primary/20 transition hover:bg-opacity-90"
              >
                Customize Brand Layout
              </Link>
            )}
            <Link href="/admin/marketing" className="inline-flex items-center gap-2 rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-gray-dark dark:text-white">
              <FiArrowLeft /> Back to Marketing Panel
            </Link>
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-300">
            {error}
          </div>
        )}

        <section className="rounded-2xl border border-stroke bg-white p-6 shadow-sm dark:border-dark-3 dark:bg-gray-dark">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><FiFileText size={22} /></div>
              <div>
                <h1 className="text-2xl font-black text-dark dark:text-white">Language Template Library</h1>
                <p className="mt-2 text-sm leading-6 text-dark-5 dark:text-dark-6">
                  Inspect campaign templates by language and channel. English fallback must exist for every selected channel.
                </p>
              </div>
            </div>
            <select
              value={selectedCampaignId || ""}
              onChange={(event) => setSelectedCampaignId(Number(event.target.value) || null)}
              className="min-w-[280px] rounded-xl border border-stroke bg-white px-4 py-3 text-sm font-semibold outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            >
              {campaigns.map((campaign) => (
                <option key={campaign.campaign_id} value={campaign.campaign_id}>
                  #{campaign.campaign_id} - {campaign.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-stroke p-5 dark:border-dark-3">
              <FiGlobe className="text-primary" />
              <p className="mt-3 text-2xl font-black text-dark dark:text-white">{languageCount}</p>
              <p className="text-sm text-dark-5 dark:text-dark-6">Languages configured</p>
            </div>
            <div className="rounded-2xl border border-stroke p-5 dark:border-dark-3">
              <FiFileText className="text-primary" />
              <p className="mt-3 text-2xl font-black text-dark dark:text-white">{templates.length}</p>
              <p className="text-sm text-dark-5 dark:text-dark-6">Template variants</p>
            </div>
            <div className={`rounded-2xl border p-5 ${englishFallbackMissing.length === 0 ? "border-green-200 bg-green-50 text-green-700 dark:border-green-900/40 dark:bg-green-900/20 dark:text-green-300" : "border-red-200 bg-red-50 text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-300"}`}>
              <FiCheckCircle />
              <p className="mt-3 text-2xl font-black">{englishFallbackMissing.length === 0 ? "Ready" : "Missing"}</p>
              <p className="text-sm">English fallback status</p>
            </div>
            <div className={`rounded-2xl border p-5 md:col-span-3 ${pendingReviewCount === 0 ? "border-green-200 bg-green-50 text-green-700 dark:border-green-900/40 dark:bg-green-900/20 dark:text-green-300" : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/40 dark:bg-amber-900/20 dark:text-amber-300"}`}>
              <FiShield />
              <p className="mt-3 text-2xl font-black">{pendingReviewCount}</p>
              <p className="text-sm">Non-English template(s) pending language review</p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-stroke dark:border-dark-3">
            <table className="w-full min-w-[900px] table-auto text-left">
              <thead className="bg-gray-2 text-xs uppercase tracking-widest text-dark-5 dark:bg-dark-2 dark:text-dark-6">
                <tr>
                  <th className="px-5 py-4">Language</th>
                  <th className="px-5 py-4">Channel</th>
                  <th className="px-5 py-4">Title</th>
                  <th className="px-5 py-4">Body Preview</th>
                  <th className="px-5 py-4">Locked</th>
                  <th className="px-5 py-4">Review</th>
                  <th className="px-5 py-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {templates.map((template) => (
                  <tr key={`${template.language}-${template.channel}-${template.variant}`} className="border-t border-stroke dark:border-dark-3">
                    <td className="px-5 py-4 text-sm font-bold text-dark dark:text-white">{template.language}</td>
                    <td className="px-5 py-4 text-sm text-dark-5 dark:text-dark-6">{template.channel}</td>
                    <td className="px-5 py-4 text-sm font-semibold text-dark dark:text-white">{template.title}</td>
                    <td className="px-5 py-4 text-sm text-dark-5 dark:text-dark-6">{template.body.slice(0, 120)}</td>
                    <td className="px-5 py-4 text-sm text-dark-5 dark:text-dark-6">{template.locked_at ? "Yes" : "No"}</td>
                    <td className="px-5 py-4">
                      <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${template.language === "en" || template.review_status === "approved" ? "bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-300" : template.review_status === "rejected" ? "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300" : "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300"}`}>
                        {template.language === "en" ? "fallback" : template.review_status || "pending"}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-2 items-center">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewTarget(template);
                            setShowPreviewModal(true);
                          }}
                          className="rounded-lg border border-stroke bg-white px-3 py-2 text-xs font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                        >
                          Preview
                        </button>
                        {template.language === "en" ? (
                          <span className="text-xs font-semibold text-dark-5 dark:text-dark-6">Fallback</span>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={!canManageMarketing}
                              onClick={() => reviewTemplate(template, "approved")}
                              className="rounded-lg bg-green-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={!canManageMarketing}
                              onClick={() => reviewTemplate(template, "rejected")}
                              className="rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {!isLoading && templates.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-sm text-dark-5 dark:text-dark-6">
                      No templates found. Create a campaign draft first.
                    </td>
                  </tr>
                )}
                {isLoading && (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-sm text-dark-5 dark:text-dark-6">
                      Loading templates...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {englishFallbackMissing.length > 0 && (
            <div className="mt-6 rounded-2xl bg-red-50 p-5 text-red-700 dark:bg-red-900/20 dark:text-red-300">
              <div className="flex items-start gap-3">
                <FiShield className="mt-0.5 flex-shrink-0" />
                <p className="text-sm leading-6">
                  Missing English fallback for: {englishFallbackMissing.join(", ")}. Submission should remain blocked until fixed.
                </p>
              </div>
            </div>
          )}
        </section>
      </div>
      {showReviewModal && reviewTargetTemplate !== null && reviewTargetStatus !== null && (
        <BaseModal
          isOpen={showReviewModal}
          onClose={() => {
            setShowReviewModal(false);
            setReviewTargetTemplate(null);
            setReviewTargetStatus(null);
          }}
          title={reviewTargetStatus === "approved" ? "Approve Template" : "Reject Template"}
          containerClassName="max-w-md"
        >
          <p className="mb-4 text-sm text-dark-5 dark:text-dark-6 font-semibold">
            {reviewTargetStatus === "approved" 
              ? "Are you sure you want to approve this non-English template? You can optionally provide audit notes below."
              : "Are you sure you want to reject this non-English template? An audit reason is required."}
          </p>
          <label className="block mb-5">
            <span className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">
              {reviewTargetStatus === "approved" ? "Audit Notes (Optional)" : "Rejection Reason"}
            </span>
            <input
              type="text"
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder={reviewTargetStatus === "approved" ? "e.g. Translation looks accurate and verified" : "e.g. Spelling errors present in the Gujarati translation"}
              required={reviewTargetStatus === "rejected"}
              className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            />
          </label>
          <div className="flex justify-end gap-3 border-t border-stroke pt-4 dark:border-dark-3">
            <button
              type="button"
              onClick={() => {
                setShowReviewModal(false);
                setReviewTargetTemplate(null);
                setReviewTargetStatus(null);
              }}
              className="rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            >
              Close
            </button>
            <button
              type="button"
              onClick={submitReview}
              disabled={(reviewTargetStatus === "rejected" && reviewNotes.trim().length < 3) || isSaving}
              className={`rounded-xl px-5 py-2.5 text-sm font-bold text-white transition hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed ${reviewTargetStatus === "approved" ? "bg-green-600" : "bg-red-600"}`}
            >
              {isSaving ? "Submitting..." : reviewTargetStatus === "approved" ? "Confirm Approve" : "Confirm Reject"}
            </button>
          </div>
        </BaseModal>
      )}
      {showPreviewModal && previewTarget !== null && (() => {
        const context = {
          name: "Amit Kumar",
          campaign_name: selectedCampaign?.name || "Premium Campaign",
          cta_url: previewTarget.cta_url || "#",
          tracking_url: previewTarget.cta_url || "#",
          unsubscribe_url: "#",
        };
        const resolvedTitle = renderTemplate(previewTarget.title, context);
        const resolvedBody = renderTemplate(previewTarget.body, context);
        const previewTitle = htmlEscape(resolvedTitle);
        
        const isFullHtml = /<html/i.test(resolvedBody) || /<!DOCTYPE/i.test(resolvedBody);
        const hasTags = /<[a-z/][\s\S]*>/i.test(resolvedBody);
        const bodyHtml = hasTags ? resolvedBody : htmlEscape(resolvedBody);

        return (
          <BaseModal
            isOpen={showPreviewModal}
            onClose={() => {
              setShowPreviewModal(false);
              setPreviewTarget(null);
            }}
            title={`Template Live Preview: (${previewTarget.channel.toUpperCase()}) - ${previewTarget.language.toUpperCase()}`}
            containerClassName="max-w-2xl"
          >
            <div className="space-y-4">
              <div className="rounded-xl bg-gray-2 p-3 text-xs text-dark-5 dark:bg-dark-2 dark:text-dark-6">
                <span className="font-bold">Template Language:</span> {previewTarget.language.toUpperCase()} | <span className="font-bold">Channel:</span> {previewTarget.channel.toUpperCase()}
              </div>
              
              {previewTarget.channel === 'email' ? (
                <div className="rounded-xl border border-stroke overflow-hidden shadow-inner bg-gray-2 dark:bg-dark-2">
                  <iframe
                    title="Template Email Preview"
                    className="w-full h-[400px] border-0"
                    srcDoc={isFullHtml ? resolvedBody : `
                      <div style="background-color:#f3f4f6; padding: 20px; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; min-height: 100%;">
                        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06); border: 1px solid #e5e7eb;">
                          <!-- Header -->
                          <div style="background-color: ${brandConfig.primary_color}; padding: 24px; text-align: center;">
                            <img src="${brandConfig.logo_url || 'https://app.dhol.ai:4000/dhol_logo.png'}" alt="${htmlEscape(brandConfig.brand_name)} Logo" style="height: 40px; display: inline-block; vertical-align: middle; margin-right: 12px;" />
                            <span style="color: #ffffff; font-size: 22px; font-weight: 800; vertical-align: middle; letter-spacing: 0.05em; font-family: sans-serif;">${htmlEscape(brandConfig.brand_name)}</span>
                          </div>
                          <!-- Body Content -->
                          <div style="padding: 32px; color: #1f2937;">
                            <h2 style="font-size: 18px; font-weight: 800; color: #111827; margin-top: 0; margin-bottom: 16px; line-height: 1.4;">${previewTitle}</h2>
                            <div style="font-size: 14px; color: #4b5563; line-height: 1.6; margin-bottom: 24px; white-space: pre-line;">${bodyHtml}</div>
                            <div style="text-align: center; margin-bottom: 16px;">
                              <a href="#" style="display: inline-block; background-color: ${brandConfig.primary_color}; color: #ffffff; font-weight: 700; font-size: 14px; padding: 12px 24px; text-decoration: none; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
                                ${htmlEscape(previewTarget.cta_label || brandConfig.button_text)}
                              </a>
                            </div>
                          </div>
                          <!-- Footer -->
                          <div style="background-color: #f9fafb; padding: 20px; border-top: 1px solid #f3f4f6; text-align: center; font-size: 11px; color: #6b7280; line-height: 1.6;">
                            ${htmlEscape(brandConfig.footer_text).replace(/\n/g, '<br />')}
                            <br />
                            <a href="#" style="color: ${brandConfig.primary_color}; text-decoration: none; font-weight: 600;">Unsubscribe from this channel</a>
                            <p style="margin-top: 8px; margin-bottom: 0; font-size: 10px; color: #9ca3af;">&copy; 2026 ${htmlEscape(brandConfig.brand_name)}. All rights reserved.</p>
                          </div>
                        </div>
                      </div>
                    `}
                  />
                </div>
              ) : (
                /* Smartphone Simulated Lock-Screen card for Push Notifications */
                <div className="flex justify-center p-6 rounded-xl border border-stroke bg-gray-2 dark:bg-dark-2">
                  <div className="w-full max-w-sm rounded-[32px] border-[8px] border-dark bg-black p-3 shadow-xl">
                    <div className="relative h-[200px] w-full rounded-[24px] bg-[#1a1a1a] p-4 flex flex-col justify-between">
                      {/* Device Status Bar */}
                      <div className="flex justify-between px-1 text-[10px] font-bold text-white/90">
                        <span>11:48</span>
                        <div className="flex gap-1">
                          <span>5G</span>
                          <span>100%</span>
                        </div>
                      </div>
                      
                      {/* iOS Notification Card */}
                      <div className="w-full rounded-2xl bg-white/95 p-3.5 shadow-lg dark:bg-[#1c1c1e]/90 backdrop-blur-md">
                        <div className="mb-2 flex items-center justify-between text-xs text-dark-5 dark:text-dark-6">
                          <div className="flex items-center gap-1.5 font-bold text-dark dark:text-white">
                            <div className="flex h-5 w-5 items-center justify-center rounded-md bg-[#E84C6F] text-white font-extrabold text-[10px]">D</div>
                            <span>Dhol Matrimony</span>
                          </div>
                          <span className="text-[10px]">now</span>
                        </div>
                        <p className="text-sm font-bold text-dark dark:text-white">{resolvedTitle}</p>
                        <p className="mt-0.5 text-xs text-dark-5 dark:text-dark-6 line-clamp-3">{resolvedBody}</p>
                      </div>
  
                      {/* Simulated home swipe indicator bar */}
                      <div className="mx-auto w-24 h-1 bg-white/60 rounded-full" />
                    </div>
                  </div>
                </div>
              )}
              
              <div className="flex justify-end border-t border-stroke pt-4 dark:border-dark-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowPreviewModal(false);
                    setPreviewTarget(null);
                  }}
                  className="rounded-xl border border-stroke bg-white px-5 py-2.5 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                >
                  Close Preview
                </button>
              </div>
            </div>
          </BaseModal>
        );
      })()}
    </PermissionGate>
  );
}
