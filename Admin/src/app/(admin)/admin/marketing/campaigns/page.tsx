"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { PermissionGate } from "@/components/Auth/PermissionGate";
import { useAuth } from "@/contexts/AuthContext";
import { BaseModal } from "@/components/ui/BaseModal";
import {
  MarketingAudiencePreview,
  MarketingCampaign,
  MarketingChannel,
  MarketingSegmentType,
  MarketingTemplatePayload,
  EmailBrandConfig,
  marketingService,
  userService,
} from "@/services/api";
import {
  FiAlertTriangle,
  FiArrowLeft,
  FiClock,
  FiMail,
  FiRefreshCw,
  FiSend,
  FiShield,
  FiTarget,
  FiUsers,
  FiEye,
} from "react-icons/fi";

const defaultBrandConfig: EmailBrandConfig = {
  primary_color: "#E84C6F",
  logo_url: "https://app.dhol.ai:4000/dhol_logo.png",
  brand_name: "DHOL MATRIMONY",
  footer_text: "You are receiving this because you have a Dhol account and marketing consent is enabled.\nUnsubscribe link will be automatically appended.",
  button_text: "Open Dhol"
};

const prebuiltTemplates: Partial<Record<MarketingSegmentType, { name: string; title: string; body: string; ctaUrl: string }>> = {
  free_users: {
    name: "Premium Matchmaking Access Campaign",
    title: "Unlock Premium Power: Contact Matches Directly",
    body: "Hi {{ name }},\n\nUnlock unlimited direct contacts, priority chat, and direct profile compatibility scores. Your prospective matches are looking for someone like you!\n\nUpgrade your Dhol Matrimony membership today to start your conversations instantly.",
    ctaUrl: "dhol://subscription-plans",
  },
  incomplete_onboarding: {
    name: "Complete Your Profile Gaps",
    title: "Complete Your Profile to Get 5x More Matches!",
    body: "Hi {{ name }},\n\nWe noticed a few details or photos are missing in your profile. Profiles with complete partner preferences and photos get up to 500% higher interaction rates!\n\nTap here to complete your details now and match with the right people.",
    ctaUrl: "dhol://edit-profile",
  },
  inactive_7d: {
    name: "7-Day Reactivation Special Matches",
    title: "New Verified Profiles matching your criteria!",
    body: "Hi {{ name }},\n\nIt's been a week since you logged in, and new verified profiles matching your partner preferences have just joined Dhol Matrimony!\n\nOpen the app now to see your personalized picks.",
    ctaUrl: "dhol://matches",
  },
  inactive_30d: {
    name: "30-Day Deep Reactivation Offer",
    title: "We miss you! Special discount inside",
    body: "Hi {{ name }},\n\nWe would love to help you find your perfect life partner. We have customized a special 30% discount on all premium plans just for you!\n\nUse code DHOL30 or click below to explore new matches today.",
    ctaUrl: "dhol://subscription-plans",
  },
  subscription_expiring: {
    name: "Subscription Renewal Notification",
    title: "Don't lose contact: Renew your subscription",
    body: "Hi {{ name }},\n\nYour premium subscription is expiring soon. Renew today to keep chatting without interruption and retain your priority match placement!\n\nClick below to renew with exclusive pricing.",
    ctaUrl: "dhol://subscription-plans",
  },
  payment_abandoned: {
    name: "Abandoned Cart Special Discount",
    title: "Complete your purchase and get priority matches",
    body: "Hi {{ name }},\n\nWe noticed you didn't complete your premium upgrade. If you had any issues, we are here to help. Complete your purchase now and we'll boost your profile views for the next 7 days!\n\nClick here to resume where you left off.",
    ctaUrl: "dhol://subscription-plans",
  },
  custom_users: {
    name: "Direct Test Outreach Campaign",
    title: "Exclusive VIP Partner Recommendations",
    body: "Hi {{ name }},\n\nHere is a personalized preview of verified profiles matched precisely with your criteria. Our matchmaking team has selected these profiles for you.\n\nOpen Dhol to view their full details now.",
    ctaUrl: "dhol://matches",
  },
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

const segmentOptions: Array<{ value: MarketingSegmentType; label: string; help: string }> = [
  { value: "free_users", label: "Free users", help: "No active subscription" },
  { value: "incomplete_onboarding", label: "Incomplete onboarding", help: "Profile/preference/photo gaps" },
  { value: "inactive_7d", label: "Inactive 7 days", help: "Reactivation audience" },
  { value: "inactive_30d", label: "Inactive 30 days", help: "Deep reactivation audience" },
  { value: "subscription_expiring", label: "Subscription expiring", help: "Renewal intent audience" },
  { value: "payment_abandoned", label: "Payment abandoned", help: "Started but did not complete payment" },
  { value: "custom_users", label: "Custom / Test users", help: "Specific list of user IDs, emails, or phone numbers" },
];

const channelOptions: Array<{ value: MarketingChannel; label: string }> = [
  { value: "push", label: "Push" },
  { value: "email", label: "Email" },
  { value: "in_app", label: "In-app" },
];

const languageOptions = [
  { value: "hi", label: "Hindi" },
  { value: "gu", label: "Gujarati" },
  { value: "mr", label: "Marathi" },
  { value: "ur", label: "Urdu" },
  { value: "ta", label: "Tamil" },
  { value: "te", label: "Telugu" },
  { value: "kn", label: "Kannada" },
  { value: "bn", label: "Bengali" },
  { value: "pa", label: "Punjabi" },
  { value: "ml", label: "Malayalam" },
  { value: "or", label: "Odia" },
  { value: "as", label: "Assamese" },
  { value: "ne", label: "Nepali" },
];

type LanguageVariant = {
  id: string;
  language: string;
  channel: MarketingChannel;
  title: string;
  body: string;
};

const workflowCards = [
  { icon: FiTarget, title: "Goal", text: "Paid conversion first. Engagement is secondary." },
  { icon: FiUsers, title: "Audience Preview", text: "Must show target count, language split, suppressed count, and channel reach." },
  { icon: FiMail, title: "Channels", text: "Phase 1 supports Push, Email, and in-app tracking. SMS remains blocked." },
  { icon: FiShield, title: "Safety", text: "Consent, idempotency, RBAC, and audit trail are enforced by backend APIs." },
  { icon: FiClock, title: "Attribution", text: "Backend payment state remains the final conversion source." },
  { icon: FiSend, title: "Launch", text: "No direct launch. Draft must be submitted and approved first." },
];

const getErrorMessage = (error: unknown) => {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "Marketing action failed. Please try again.";
};

const parseChannels = (value: MarketingCampaign["channels_json"]) => {
  if (Array.isArray(value)) return value.join(", ");
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.join(", ") : "-";
  } catch {
    return "-";
  }
};

const statusTone = (status: MarketingCampaign["status"]) => {
  if (status === "draft") return "bg-gray-2 text-dark-5 dark:bg-dark-2 dark:text-dark-6";
  if (status === "submitted") return "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300";
  if (status === "approved" || status === "scheduled") return "bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300";
  if (status === "completed") return "bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-300";
  return "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300";
};

export default function MarketingCampaignsPage() {
  const { hasPermission } = useAuth();
  const canManageMarketing = hasPermission("manage_marketing");
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);
  const [preview, setPreview] = useState<MarketingAudiencePreview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [segment, setSegment] = useState<MarketingSegmentType>("free_users");
  const [channels, setChannels] = useState<MarketingChannel[]>(["push", "email"]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [ctaUrl, setCtaUrl] = useState("dhol://subscription-plans");
  const [languageVariants, setLanguageVariants] = useState<LanguageVariant[]>([]);
  const [customUserIds, setCustomUserIds] = useState("");
  const [customEmails, setCustomEmails] = useState("");
  const [customPhones, setCustomPhones] = useState("");
  const [dbUsers, setDbUsers] = useState<any[]>([]);
  const [dbSearch, setDbSearch] = useState("");
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);
  const [scheduleMode, setScheduleMode] = useState<"now" | "later">("now");
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("");
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelCampaignId, setCancelCampaignId] = useState<number | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const [brandConfig, setBrandConfig] = useState<EmailBrandConfig>(defaultBrandConfig);
  const [previewChannel, setPreviewChannel] = useState<MarketingChannel>("push");

  const loadPrebuiltTemplate = (targetSegment?: MarketingSegmentType) => {
    const activeSegment = targetSegment || segment;
    const dbTemplates = brandConfig.templates || {};
    const dbTemplate = dbTemplates[activeSegment];
    const staticTemplate = prebuiltTemplates[activeSegment];
    
    if (dbTemplate) {
      setName(staticTemplate?.name || activeSegment.toUpperCase());
      setTitle(dbTemplate.title);
      setBody(dbTemplate.body);
      setCtaUrl(dbTemplate.cta_url || "");
    } else if (staticTemplate) {
      setName(staticTemplate.name);
      setTitle(staticTemplate.title);
      setBody(staticTemplate.body);
      setCtaUrl(staticTemplate.ctaUrl);
    }
  };

  const handleSegmentChange = (newSegment: MarketingSegmentType) => {
    setSegment(newSegment);
    // Auto load template if fields are empty
    const isNameEmpty = !name || name.trim() === "";
    const isTitleEmpty = !title || title.trim() === "";
    const isBodyEmpty = !body || body.trim() === "";
    if (isNameEmpty && isTitleEmpty && isBodyEmpty) {
      const dbTemplates = brandConfig.templates || {};
      const dbTemplate = dbTemplates[newSegment];
      const staticTemplate = prebuiltTemplates[newSegment];

      if (dbTemplate) {
        setName(staticTemplate?.name || newSegment.toUpperCase());
        setTitle(dbTemplate.title);
        setBody(dbTemplate.body);
        setCtaUrl(dbTemplate.cta_url || "");
      } else if (staticTemplate) {
        setName(staticTemplate.name);
        setTitle(staticTemplate.title);
        setBody(staticTemplate.body);
        setCtaUrl(staticTemplate.ctaUrl);
      }
    }
  };

  useEffect(() => {
    if (channels.length > 0 && !channels.includes(previewChannel)) {
      setPreviewChannel(channels[0]);
    }
  }, [channels, previewChannel]);

  useEffect(() => {
    // Load prebuilt template on initial render for the default segment
    loadPrebuiltTemplate("free_users");
  }, []);

  const loadCampaigns = async () => {
    setIsLoading(true);
    try {
      const response = await marketingService.listCampaigns({ limit: 50, offset: 0 });
      setCampaigns(response.data?.campaigns || []);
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
        if (response.data) {
          setBrandConfig(response.data);
          // Pre-fill active segment on initial fetch if title/body is empty
          const activeSegment = "free_users";
          const dbTemplates = response.data.templates || {};
          const dbTemplate = dbTemplates[activeSegment];
          if (dbTemplate && (!title || title.trim() === "")) {
            setName(prebuiltTemplates[activeSegment]?.name || activeSegment.toUpperCase());
            setTitle(dbTemplate.title);
            setBody(dbTemplate.body);
            setCtaUrl(dbTemplate.cta_url || "");
          }
        }
      } catch (err) {
        console.error("Failed to load brand config", err);
      }
    };
    loadBrandConfig();
  }, []);

  const toggleChannel = (channel: MarketingChannel) => {
    setChannels((current) => {
      if (current.includes(channel)) {
        return current.length === 1 ? current : current.filter((item) => item !== channel);
      }
      return [...current, channel];
    });
  };

  const addLanguageVariant = () => {
    setLanguageVariants((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        language: "hi",
        channel: channels[0] || "push",
        title: "",
        body: "",
      },
    ]);
  };

  const updateLanguageVariant = (id: string, updates: Partial<LanguageVariant>) => {
    setLanguageVariants((current) =>
      current.map((variant) => (variant.id === id ? { ...variant, ...updates } : variant))
    );
  };

  const removeLanguageVariant = (id: string) => {
    setLanguageVariants((current) => current.filter((variant) => variant.id !== id));
  };

  useEffect(() => {
    if (segment === "custom_users" && dbUsers.length === 0) {
      setIsSearchingUsers(true);
      userService
        .getUsers({ limit: 10 })
        .then((response) => {
          setDbUsers(response.data || []);
        })
        .catch(() => {})
        .finally(() => {
          setIsSearchingUsers(false);
        });
    }
  }, [segment]);

  const handleSearchUsers = async () => {
    setIsSearchingUsers(true);
    setError(null);
    try {
      const response = await userService.getUsers({ search: dbSearch, limit: 50 });
      setDbUsers(response.data || []);
    } catch (err) {
      setError("Failed to fetch users list.");
    } finally {
      setIsSearchingUsers(false);
    }
  };

  const handleSelectUser = (u: any) => {
    const currentIds = customUserIds.split(",").map((s) => s.trim()).filter(Boolean);
    const currentEmails = customEmails.split(",").map((s) => s.trim()).filter(Boolean);
    const currentPhones = customPhones.split(",").map((s) => s.trim()).filter(Boolean);

    const targetIdStr = String(u.user_id);
    const targetEmail = u.email ? String(u.email) : "";
    const targetPhone = u.mobile_number || u.mobile ? String(u.mobile_number || u.mobile) : "";

    if (currentIds.includes(targetIdStr)) {
      setCustomUserIds(currentIds.filter((id) => id !== targetIdStr).join(", "));
      if (targetEmail) setCustomEmails(currentEmails.filter((em) => em !== targetEmail).join(", "));
      if (targetPhone) setCustomPhones(currentPhones.filter((ph) => ph !== targetPhone).join(", "));
    } else {
      setCustomUserIds([...currentIds, targetIdStr].join(", "));
      if (targetEmail && !currentEmails.includes(targetEmail)) {
        setCustomEmails([...currentEmails, targetEmail].join(", "));
      }
      if (targetPhone && !currentPhones.includes(targetPhone)) {
        setCustomPhones([...currentPhones, targetPhone].join(", "));
      }
    }
  };

  const parseCustomFilters = () => {
    const filters: Record<string, any> = {};
    if (segment === "custom_users") {
      const userIds = customUserIds
        .split(",")
        .map((s) => s.trim())
        .filter((s) => /^\d+$/.test(s))
        .map((s) => Number(s));
      const emails = customEmails
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && s.includes("@"));
      const phones = customPhones
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

      if (userIds.length > 0) filters.user_ids = userIds;
      if (emails.length > 0) filters.emails = emails;
      if (phones.length > 0) filters.phones = phones;
    }
    return filters;
  };

  const handlePreview = async () => {
    try {
      const response = await marketingService.previewCampaign({
        segment: { type: segment, filters: parseCustomFilters() },
        channels,
      });
      setPreview(response.data || null);
      setError(null);
    } catch (previewError) {
      setError(getErrorMessage(previewError));
      setPreview(null);
    }
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canManageMarketing) {
      setError("You need manage_marketing permission to create campaigns.");
      return;
    }

    setIsSaving(true);
    setNotice(null);
    setError(null);

    try {
      const englishTemplates: MarketingTemplatePayload[] = channels.map((channel) => ({
        language: "en",
        variant: "A",
        channel,
        title,
        body,
        cta_label: "Open Dhol",
        cta_url: ctaUrl || null,
      }));
      const additionalTemplates: MarketingTemplatePayload[] = languageVariants
        .filter((variant) => channels.includes(variant.channel))
        .filter((variant) => variant.title.trim() && variant.body.trim())
        .map((variant) => ({
          language: variant.language,
          variant: "A",
          channel: variant.channel,
          title: variant.title.trim(),
          body: variant.body.trim(),
          cta_label: "Open Dhol",
          cta_url: ctaUrl || null,
        }));

      await marketingService.createCampaign({
        name,
        goal: "paid_conversion",
        channels,
        segment: { type: segment, filters: parseCustomFilters() },
        deep_link: ctaUrl || null,
        fallback_url: ctaUrl || null,
        scheduled_at: null,
        budget_inr: 0,
        templates: [...englishTemplates, ...additionalTemplates],
      });
      setNotice("Campaign draft created. Submit it after preview check.");
      setName("");
      setTitle("");
      setBody("");
      setLanguageVariants([]);
      setCustomUserIds("");
      setCustomEmails("");
      setCustomPhones("");
      setPreview(null);
      await loadCampaigns();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitCampaign = async (campaignId: number) => {
    if (!canManageMarketing) return;
    setNotice(null);
    setError(null);
    try {
      const response = await marketingService.submitCampaign(campaignId);
      setNotice(`Campaign submitted. Audience snapshot: ${response.data?.audience_count || 0} users.`);
      await loadCampaigns();
    } catch (submitError) {
      setError(getErrorMessage(submitError));
    }
  };

  const handleScheduleCampaign = (campaignId: number) => {
    if (!canManageMarketing) return;
    setSelectedCampaignId(campaignId);
    setScheduleMode("now");

    // Get current time in Asia/Kolkata timezone (IST) for pre-filling
    try {
      const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      const parts = formatter.formatToParts(new Date());
      const map: Record<string, string> = {};
      parts.forEach((p) => {
        map[p.type] = p.value;
      });

      const yyyy = map.year || "2026";
      const mm = map.month || "06";
      const dd = map.day || "15";
      let hh = map.hour || "12";
      if (hh === "24") hh = "00";
      const min = map.minute || "00";

      setScheduleDate(`${yyyy}-${mm}-${dd}`);
      setScheduleTime(`${hh.padStart(2, "0")}:${min.padStart(2, "0")}`);
    } catch (err) {
      // Fallback if Intl is not fully supported or errors
      const today = new Date();
      const yyyy = today.getFullYear();
      const mm = String(today.getMonth() + 1).padStart(2, "0");
      const dd = String(today.getDate()).padStart(2, "0");
      setScheduleDate(`${yyyy}-${mm}-${dd}`);

      const hh = String(today.getHours()).padStart(2, "0");
      const min = String(today.getMinutes()).padStart(2, "0");
      setScheduleTime(`${hh}:${min}`);
    }

    setShowScheduleModal(true);
  };

  const submitSchedule = async () => {
    if (selectedCampaignId === null) return;
    setIsSaving(true);
    setNotice(null);
    setError(null);
    setShowScheduleModal(false);

    try {
      let scheduledAt = "";
      if (scheduleMode === "now") {
        scheduledAt = new Date().toISOString();
      } else {
        if (!scheduleDate || !scheduleTime) {
          setError("Date and Time are required for scheduling.");
          setIsSaving(false);
          return;
        }
        // Extract HH:MM if browser returns seconds or extra format
        const timePart = scheduleTime.slice(0, 5);
        scheduledAt = `${scheduleDate}T${timePart}:00+05:30`;
      }

      await marketingService.scheduleCampaign(selectedCampaignId, scheduledAt);
      setNotice(
        scheduleMode === "now"
          ? "Campaign scheduled to send immediately. Click 'Dispatch Due' to start execution."
          : `Campaign scheduled for ${scheduleDate} ${scheduleTime} (IST).`
      );
      setSelectedCampaignId(null);
      await loadCampaigns();
    } catch (scheduleError) {
      setError(getErrorMessage(scheduleError));
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelCampaign = (campaignId: number) => {
    if (!canManageMarketing) return;
    setCancelCampaignId(campaignId);
    setCancelReason("");
    setShowCancelModal(true);
  };

  const submitCancel = async () => {
    if (cancelCampaignId === null) return;
    if (cancelReason.trim().length < 3) {
      setError("Cancel reason must be at least 3 characters.");
      return;
    }
    setIsSaving(true);
    setNotice(null);
    setError(null);
    setShowCancelModal(false);

    try {
      await marketingService.cancelCampaign(cancelCampaignId, cancelReason.trim());
      setNotice("Campaign cancelled with audit reason.");
      setCancelCampaignId(null);
      await loadCampaigns();
    } catch (cancelError) {
      setError(getErrorMessage(cancelError));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDispatchDue = async () => {
    if (!canManageMarketing) return;
    setNotice(null);
    setError(null);
    try {
      const response = await marketingService.dispatchDueCampaigns();
      const count = response.data?.results.length || 0;
      setNotice(`${count} due campaign(s) checked for queue dispatch.`);
      await loadCampaigns();
    } catch (dispatchError) {
      setError(getErrorMessage(dispatchError));
    }
  };

  return (
    <PermissionGate permission="view_marketing">
      <div className="mx-auto max-w-7xl">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Breadcrumb pageName="Campaign Studio" />
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={loadCampaigns}
              className="inline-flex items-center gap-2 rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-gray-dark dark:text-white"
            >
              <FiRefreshCw /> Refresh
            </button>
            <button
              type="button"
              disabled={!canManageMarketing}
              onClick={handleDispatchDue}
              className="inline-flex items-center gap-2 rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm font-bold text-dark transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50 dark:border-dark-3 dark:bg-gray-dark dark:text-white"
            >
              <FiSend /> Dispatch Due
            </button>
            <Link href="/admin/marketing" className="inline-flex items-center gap-2 rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-gray-dark dark:text-white">
              <FiArrowLeft /> Back to Marketing Panel
            </Link>
          </div>
        </div>

        {(notice || error) && (
          <div className={`mb-6 rounded-2xl border p-4 text-sm font-semibold ${error ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-300" : "border-green-200 bg-green-50 text-green-700 dark:border-green-900/40 dark:bg-green-900/20 dark:text-green-300"}`}>
            {error || notice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <section className="xl:col-span-2 rounded-2xl border border-stroke bg-white p-6 shadow-sm dark:border-dark-3 dark:bg-gray-dark">
            <div className="mb-6">
              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-primary">Phase 1 Live Drafts</span>
              <h1 className="mt-4 text-2xl font-black text-dark dark:text-white">Campaign Studio</h1>
              <p className="mt-2 text-sm leading-6 text-dark-5 dark:text-dark-6">
                Create safe English fallback drafts, preview audience reach, then submit to approval. Real send workers are still locked for the delivery phase.
              </p>
            </div>

            <form onSubmit={handleCreate} className="mb-7 rounded-2xl border border-stroke p-5 dark:border-dark-3">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-bold text-dark dark:text-white">Campaign name</span>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                    minLength={3}
                    maxLength={160}
                    placeholder="Free user paid conversion push"
                    className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-bold text-dark dark:text-white">Segment</span>
                  <select
                    value={segment}
                    onChange={(event) => handleSegmentChange(event.target.value as MarketingSegmentType)}
                    className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                  >
                    {segmentOptions.map((option) => (
                      <option key={option.value} value={option.value}>{option.label} - {option.help}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => loadPrebuiltTemplate()}
                    className="mt-2 text-xs font-bold text-primary hover:underline flex items-center gap-1"
                  >
                    ⚡ Load Prebuilt Template Draft
                  </button>
                </label>
              </div>

              {segment === "custom_users" && (
                <div className="space-y-4">
                  {/* Select Users List */}
                  <div className="mt-4 rounded-2xl border border-stroke p-5 dark:border-dark-3">
                    <h3 className="mb-3 font-black text-dark dark:text-white">Search & Select Users</h3>
                    <p className="mb-4 text-xs text-dark-5 dark:text-dark-6">
                      Select users from the database. Their user ID, email, and phone will automatically populate below.
                    </p>
                    <div className="mb-4 flex gap-3">
                      <input
                        type="text"
                        value={dbSearch}
                        onChange={(e) => setDbSearch(e.target.value)}
                        placeholder="Search by name, email, or mobile..."
                        className="flex-1 rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleSearchUsers();
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleSearchUsers}
                        disabled={isSearchingUsers}
                        className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white transition hover:bg-opacity-90 disabled:opacity-50"
                      >
                        {isSearchingUsers ? "Searching..." : "Search"}
                      </button>
                    </div>

                    {dbUsers.length > 0 ? (
                      <div className="max-h-60 overflow-y-auto rounded-xl border border-stroke dark:border-dark-3">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-gray-2 text-xs uppercase text-dark-5 dark:bg-dark-2 dark:text-dark-6 sticky top-0">
                            <tr>
                              <th className="px-4 py-2.5">User ID</th>
                              <th className="px-4 py-2.5">Name</th>
                              <th className="px-4 py-2.5">Email</th>
                              <th className="px-4 py-2.5">Mobile</th>
                              <th className="px-4 py-2.5">Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {dbUsers.map((u) => {
                              const isAdded = customUserIds
                                .split(",")
                                .map((s) => s.trim())
                                .includes(String(u.user_id));
                              return (
                                <tr
                                  key={u.user_id}
                                  className="border-t border-stroke dark:border-dark-3 hover:bg-gray-2 dark:hover:bg-dark-2"
                                >
                                  <td className="px-4 py-2.5 font-bold text-dark dark:text-white">#{u.user_id}</td>
                                  <td className="px-4 py-2.5 text-dark dark:text-white">{u.full_name || u.nickname || "N/A"}</td>
                                  <td className="px-4 py-2.5 text-dark-5 dark:text-dark-6">{u.email || "N/A"}</td>
                                  <td className="px-4 py-2.5 text-dark-5 dark:text-dark-6">{u.mobile_number || u.mobile || "N/A"}</td>
                                  <td className="px-4 py-2.5">
                                    <button
                                      type="button"
                                      onClick={() => handleSelectUser(u)}
                                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                                        isAdded
                                          ? "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300"
                                          : "bg-primary text-white hover:bg-opacity-90"
                                      }`}
                                    >
                                      {isAdded ? "Remove" : "Add Target"}
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      dbSearch && !isSearchingUsers && (
                        <p className="text-center text-sm text-dark-5 dark:text-dark-6 py-4">
                          No users found matching "{dbSearch}".
                        </p>
                      )
                    )}
                    {isSearchingUsers && (
                      <p className="text-center text-sm text-dark-5 dark:text-dark-6 py-4">Loading users...</p>
                    )}
                  </div>

                  {/* Manual Comma-separated Targets Display */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3 rounded-2xl border border-stroke p-4 dark:border-dark-3">
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">User IDs (comma separated)</span>
                      <input
                        value={customUserIds}
                        onChange={(event) => setCustomUserIds(event.target.value)}
                        placeholder="e.g. 1, 2, 471"
                        className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Emails (comma separated)</span>
                      <input
                        value={customEmails}
                        onChange={(event) => setCustomEmails(event.target.value)}
                        placeholder="e.g. test@dhol.ai, my@dhol.ai"
                        className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Phone numbers (comma separated)</span>
                      <input
                        value={customPhones}
                        onChange={(event) => setCustomPhones(event.target.value)}
                        placeholder="e.g. +919999999999, 9876543210"
                        className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                      />
                    </label>
                  </div>
                </div>
              )}

              <div className="mt-4">
                <span className="mb-2 block text-sm font-bold text-dark dark:text-white">Channels</span>
                <div className="flex flex-wrap gap-3">
                  {channelOptions.map((option) => (
                    <button
                      type="button"
                      key={option.value}
                      onClick={() => toggleChannel(option.value)}
                      className={`rounded-xl border px-4 py-2 text-sm font-bold transition ${channels.includes(option.value) ? "border-primary bg-primary text-white" : "border-stroke bg-white text-dark hover:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"}`}
                    >
                      {option.label}
                    </button>
                  ))}
                  <span className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-bold text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-300">
                    SMS blocked
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-bold text-dark dark:text-white">English title</span>
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    required
                    minLength={2}
                    maxLength={180}
                    placeholder="Your best matches are waiting"
                    className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-bold text-dark dark:text-white">CTA / deep link</span>
                  <input
                    value={ctaUrl}
                    onChange={(event) => setCtaUrl(event.target.value)}
                    maxLength={500}
                    placeholder="dhol://matches or approved https URL"
                    className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                  />
                  <span className="mt-2 block text-xs leading-5 text-dark-5 dark:text-dark-6">
                    HTTPS links must match the backend marketing redirect allowlist.
                  </span>
                </label>
              </div>

              <label className="mt-4 block">
                <span className="mb-2 block text-sm font-bold text-dark dark:text-white">English body</span>
                <textarea
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  required
                  minLength={2}
                  maxLength={5000}
                  rows={4}
                  placeholder="Upgrade now to unlock full contact access and premium matchmaking."
                  className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                />
              </label>

              <div className="mt-5 rounded-2xl border border-dashed border-stroke p-4 dark:border-dark-3">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-black text-dark dark:text-white">Language variants</h3>
                    <p className="mt-1 text-sm text-dark-5 dark:text-dark-6">
                      English is mandatory fallback. Add only languages you can review confidently.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addLanguageVariant}
                    className="rounded-xl border border-stroke bg-white px-4 py-2 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                  >
                    Add Variant
                  </button>
                </div>

                <div className="space-y-4">
                  {languageVariants.map((variant) => (
                    <div key={variant.id} className="rounded-2xl border border-stroke p-4 dark:border-dark-3">
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <label className="block">
                          <span className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Language</span>
                          <select
                            value={variant.language}
                            onChange={(event) => updateLanguageVariant(variant.id, { language: event.target.value })}
                            className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                          >
                            {languageOptions.map((language) => (
                              <option key={language.value} value={language.value}>{language.label}</option>
                            ))}
                          </select>
                        </label>
                        <label className="block">
                          <span className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Channel</span>
                          <select
                            value={variant.channel}
                            onChange={(event) => updateLanguageVariant(variant.id, { channel: event.target.value as MarketingChannel })}
                            className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                          >
                            {channels.map((channel) => (
                              <option key={channel} value={channel}>{channel}</option>
                            ))}
                          </select>
                        </label>
                        <div className="flex items-end">
                          <button
                            type="button"
                            onClick={() => removeLanguageVariant(variant.id)}
                            className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 transition hover:border-red-400 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-300"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                      <label className="mt-4 block">
                        <span className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Variant title</span>
                        <input
                          value={variant.title}
                          onChange={(event) => updateLanguageVariant(variant.id, { title: event.target.value })}
                          maxLength={180}
                          className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                        />
                      </label>
                      <label className="mt-4 block">
                        <span className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Variant body</span>
                        <textarea
                          value={variant.body}
                          onChange={(event) => updateLanguageVariant(variant.id, { body: event.target.value })}
                          rows={3}
                          maxLength={5000}
                          className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                        />
                      </label>
                    </div>
                  ))}
                  {languageVariants.length === 0 && (
                    <div className="rounded-xl bg-gray-2 px-4 py-3 text-sm text-dark-5 dark:bg-dark-2 dark:text-dark-6">
                      No extra language variants yet. Campaign will still send using English fallback.
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handlePreview}
                  className="inline-flex items-center gap-2 rounded-xl border border-stroke bg-white px-5 py-3 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                >
                  <FiUsers /> Preview Audience
                </button>
                <button
                  type="submit"
                  disabled={!canManageMarketing || isSaving}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <FiSend /> {isSaving ? "Creating..." : "Create Draft"}
                </button>
                {!canManageMarketing && (
                  <span className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                    manage_marketing permission required for draft creation.
                  </span>
                )}
              </div>

              {preview && (
                <div className="mt-5 grid grid-cols-1 gap-3 rounded-2xl bg-gray-2 p-4 dark:bg-dark-2 md:grid-cols-4">
                  <div>
                    <p className="text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Targetable</p>
                    <p className="text-xl font-black text-dark dark:text-white">{preview.total_targetable}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Eligible</p>
                    <p className="text-xl font-black text-dark dark:text-white">{preview.eligible_count}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Suppressed</p>
                    <p className="text-xl font-black text-dark dark:text-white">{preview.suppressed_count}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Languages</p>
                    <p className="text-xl font-black text-dark dark:text-white">{preview.language_split.length}</p>
                  </div>
                </div>
              )}
            </form>

            <div className="overflow-x-auto rounded-2xl border border-stroke dark:border-dark-3">
              <table className="w-full min-w-[860px] table-auto text-left">
                <thead className="bg-gray-2 text-xs uppercase tracking-widest text-dark-5 dark:bg-dark-2 dark:text-dark-6">
                  <tr>
                    <th className="px-5 py-4">Campaign</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Channels</th>
                    <th className="px-5 py-4">Audience</th>
                    <th className="px-5 py-4">Creator</th>
                    <th className="px-5 py-4">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map((campaign) => (
                    <tr key={campaign.campaign_id} className="border-t border-stroke dark:border-dark-3">
                      <td className="px-5 py-4">
                        <p className="text-sm font-bold text-dark dark:text-white">{campaign.name}</p>
                        <p className="text-xs text-dark-5 dark:text-dark-6">#{campaign.campaign_id} - {campaign.goal}</p>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${statusTone(campaign.status)}`}>
                          {campaign.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-sm text-dark-5 dark:text-dark-6">{parseChannels(campaign.channels_json)}</td>
                      <td className="px-5 py-4 text-sm font-bold text-dark dark:text-white">{campaign.audience_count || 0}</td>
                      <td className="px-5 py-4 text-sm text-dark-5 dark:text-dark-6">{campaign.creator_name || "-"}</td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-2">
                          {["draft", "rejected"].includes(campaign.status) && (
                            <button
                              type="button"
                              disabled={!canManageMarketing}
                              onClick={() => handleSubmitCampaign(campaign.campaign_id)}
                              className="rounded-lg bg-primary px-3 py-2 text-xs font-bold text-white transition hover:bg-opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Submit
                            </button>
                          )}
                          {(campaign.status === "approved" || campaign.status === "scheduled") && (
                            <button
                              type="button"
                              disabled={!canManageMarketing}
                              onClick={() => handleScheduleCampaign(campaign.campaign_id)}
                              className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {campaign.status === "scheduled" ? "Reschedule" : "Schedule"}
                            </button>
                          )}
                          {!["completed", "cancelled"].includes(campaign.status) && (
                            <button
                              type="button"
                              disabled={!canManageMarketing}
                              onClick={() => handleCancelCampaign(campaign.campaign_id)}
                              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 transition hover:border-red-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-300"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!isLoading && campaigns.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-5 py-10 text-center text-sm text-dark-5 dark:text-dark-6">
                        No campaigns yet. Create the first draft after migration is applied.
                      </td>
                    </tr>
                  )}
                  {isLoading && (
                    <tr>
                      <td colSpan={6} className="px-5 py-10 text-center text-sm text-dark-5 dark:text-dark-6">
                        Loading campaigns...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <aside className="space-y-6">
            {/* Live Campaign Preview Panel */}
            <div className="rounded-2xl border border-stroke bg-white p-5 shadow-sm dark:border-dark-3 dark:bg-gray-dark flex flex-col">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stroke pb-3 dark:border-dark-3">
                <h3 className="font-black text-dark dark:text-white flex items-center gap-2">
                  <FiEye className="text-primary" /> Live Template Preview
                </h3>
                {/* Channel Toggle Tabs */}
                <div className="flex gap-1 bg-gray-2 dark:bg-dark-2 p-1 rounded-xl">
                  {channels.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setPreviewChannel(ch)}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition capitalize ${
                        previewChannel === ch
                          ? "bg-primary text-white"
                          : "text-dark-5 hover:text-dark dark:text-dark-6 dark:hover:text-white"
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-stroke bg-gray-2 p-3 text-xs text-dark-5 dark:bg-dark-2 dark:text-dark-6 mb-4">
                <span className="font-bold">Segment:</span> {segmentOptions.find(o => o.value === segment)?.label || segment}
              </div>

              <div className="flex-grow overflow-hidden bg-gray-2 dark:bg-dark-2 rounded-2xl border border-stroke min-h-[320px] flex flex-col justify-center">
                {(() => {
                  const context = {
                    name: "Amit Kumar",
                    campaign_name: name || "Premium Outreach",
                    cta_url: ctaUrl || "#",
                    tracking_url: ctaUrl || "#",
                    unsubscribe_url: "#",
                  };
                  const resolvedTitle = renderTemplate(title, context);
                  const resolvedBody = renderTemplate(body, context);

                  if (previewChannel === "email") {
                    const previewHtml = `
                      <div style="background-color:#f3f4f6; padding: 12px; font-family: 'Segoe UI', Tahoma, sans-serif; min-height: 100%; box-sizing: border-box;">
                        <div style="max-width: 100%; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb;">
                          <!-- Header -->
                          <div style="background-color: ${brandConfig.primary_color}; padding: 16px; text-align: center;">
                            <img src="${brandConfig.logo_url || 'https://app.dhol.ai:4000/dhol_logo.png'}" alt="Logo" style="height: 30px; display: inline-block; vertical-align: middle; margin-right: 8px;" />
                            <span style="color: #ffffff; font-size: 15px; font-weight: 800; vertical-align: middle; letter-spacing: 0.05em;">${brandConfig.brand_name}</span>
                          </div>
                          <!-- Body Content -->
                          <div style="padding: 20px; color: #1f2937; font-size: 12px;">
                            <h2 style="font-size: 14px; font-weight: 800; color: #111827; margin-top: 0; margin-bottom: 12px; line-height: 1.4;">${htmlEscape(resolvedTitle || 'No Title')}</h2>
                            <p style="color: #4b5563; line-height: 1.5; margin-bottom: 18px; white-space: pre-line; font-size: 11px;">${htmlEscape(resolvedBody || 'No Body')}</p>
                            <div style="text-align: center; margin-bottom: 10px;">
                              <a href="#" style="display: inline-block; background-color: ${brandConfig.primary_color}; color: #ffffff; font-weight: 700; font-size: 11px; padding: 10px 20px; text-decoration: none; border-radius: 6px;">
                                ${htmlEscape(brandConfig.button_text)}
                              </a>
                            </div>
                          </div>
                          <!-- Footer -->
                          <div style="background-color: #f9fafb; padding: 12px; text-align: center; font-size: 9px; color: #6b7280; border-top: 1px solid #f3f4f6; line-height: 1.4;">
                            ${htmlEscape(brandConfig.footer_text).replace(/\n/g, '<br />')}
                          </div>
                        </div>
                      </div>
                    `;
                    return (
                      <iframe
                        title="Email Layout Live Preview"
                        srcDoc={previewHtml}
                        className="w-full h-[360px] border-0"
                      />
                    );
                  }

                  if (previewChannel === "push") {
                    return (
                      <div className="flex justify-center p-4">
                        <div className="w-full max-w-xs rounded-[24px] border-[5px] border-dark bg-black p-2 shadow-lg">
                          <div className="relative h-[150px] w-full rounded-[18px] bg-[#1a1a1a] p-3 flex flex-col justify-between overflow-hidden">
                            <div className="flex justify-between px-1 text-[8px] font-bold text-white/90">
                              <span>12:09</span>
                              <div className="flex gap-1">
                                <span>5G</span>
                                <span>100%</span>
                              </div>
                            </div>
                            <div className="w-full rounded-xl bg-white/95 p-3 shadow dark:bg-[#1c1c1e]/90 backdrop-blur-md">
                              <div className="mb-1 flex items-center justify-between text-[9px] text-dark-5 dark:text-dark-6">
                                <div className="flex items-center gap-1 font-bold text-dark dark:text-white">
                                  <div className="flex h-4 w-4 items-center justify-center rounded bg-[#E84C6F] text-white font-extrabold text-[8px]">D</div>
                                  <span>Dhol Matrimony</span>
                                </div>
                                <span>now</span>
                              </div>
                              <p className="text-[11px] font-bold text-dark dark:text-white line-clamp-1">{resolvedTitle || 'No Title'}</p>
                              <p className="mt-0.5 text-[10px] text-dark-5 dark:text-dark-6 line-clamp-2">{resolvedBody || 'No Body'}</p>
                            </div>
                            <div className="mx-auto w-16 h-0.5 bg-white/50 rounded-full" />
                          </div>
                        </div>
                      </div>
                    );
                  }

                  if (previewChannel === "in_app") {
                    return (
                      <div className="flex justify-center p-4">
                        <div className="w-full max-w-xs rounded-[24px] border-[5px] border-dark bg-black p-2 shadow-lg">
                          <div className="relative h-[180px] w-full rounded-[18px] bg-[rgba(255,255,255,0.05)] p-3 flex flex-col justify-center items-center overflow-hidden">
                            <div className="absolute inset-0 bg-black/60 z-0" />
                            <div className="relative z-10 w-[90%] rounded-xl bg-white p-3 shadow-xl dark:bg-[#1c1c1e] text-center">
                              <div className="mx-auto mb-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary">
                                <FiTarget size={14} />
                              </div>
                              <h4 className="text-[11px] font-black text-dark dark:text-white line-clamp-1">{resolvedTitle || 'No Title'}</h4>
                              <p className="mt-1 text-[9px] text-dark-5 dark:text-dark-6 leading-relaxed line-clamp-3">{resolvedBody || 'No Body'}</p>
                              <button
                                type="button"
                                className="mt-2 w-full rounded-md bg-primary py-1 text-[9px] font-bold text-white"
                              >
                                {brandConfig.button_text}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return null;
                })()}
              </div>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-800 dark:border-amber-900/40 dark:bg-amber-900/20 dark:text-amber-300">
              <div className="mb-3 flex items-center gap-3">
                <FiAlertTriangle />
                <h3 className="font-black">Hard gate</h3>
              </div>
              <p className="text-sm leading-6">
                Draft creation is live, but no real delivery starts from this page. Delivery workers, retry policy, and final frequency caps are the next phase.
              </p>
            </div>
          </aside>
        </div>
      </div>

      <BaseModal
        isOpen={showScheduleModal && selectedCampaignId !== null}
        onClose={() => {
          setShowScheduleModal(false);
          setSelectedCampaignId(null);
        }}
        title="Schedule Campaign"
        containerClassName="max-w-md"
      >
        <p className="mb-5 text-sm text-dark-5 dark:text-dark-6">
          Choose when this campaign should start sending.
        </p>

        <div className="mb-5 flex gap-4">
          <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-xl border border-stroke p-3 dark:border-dark-3 hover:border-primary">
            <input
              type="radio"
              name="scheduleMode"
              checked={scheduleMode === "now"}
              onChange={() => setScheduleMode("now")}
              className="accent-primary"
            />
            <div>
              <p className="text-sm font-bold text-dark dark:text-white">Send Now</p>
              <p className="text-xs text-dark-5 dark:text-dark-6">Execute immediately</p>
            </div>
          </label>
          <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-xl border border-stroke p-3 dark:border-dark-3 hover:border-primary">
            <input
              type="radio"
              name="scheduleMode"
              checked={scheduleMode === "later"}
              onChange={() => setScheduleMode("later")}
              className="accent-primary"
            />
            <div>
              <p className="text-sm font-bold text-dark dark:text-white">Schedule Later</p>
              <p className="text-xs text-dark-5 dark:text-dark-6">Pick specific date & time</p>
            </div>
          </label>
        </div>

        {scheduleMode === "later" && (
          <div className="mb-6 grid grid-cols-2 gap-4">
            <label className="block">
              <span className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Date</span>
              <input
                type="date"
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
                required={scheduleMode === "later"}
                className="w-full rounded-xl border border-stroke bg-white px-3 py-2.5 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Time (IST)</span>
              <input
                type="time"
                value={scheduleTime}
                onChange={(e) => setScheduleTime(e.target.value)}
                required={scheduleMode === "later"}
                className="w-full rounded-xl border border-stroke bg-white px-3 py-2.5 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </label>
          </div>
        )}

        <div className="flex justify-end gap-3 border-t border-stroke pt-4 dark:border-dark-3">
          <button
            type="button"
            onClick={() => {
              setShowScheduleModal(false);
              setSelectedCampaignId(null);
            }}
            className="rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submitSchedule}
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white transition hover:bg-opacity-90"
          >
            Confirm
          </button>
        </div>
      </BaseModal>

      {showCancelModal && cancelCampaignId !== null && (
        <BaseModal
          isOpen={showCancelModal}
          onClose={() => {
            setShowCancelModal(false);
            setCancelCampaignId(null);
          }}
          title="Cancel Campaign"
          containerClassName="max-w-md"
        >
          <p className="mb-4 text-sm text-dark-5 dark:text-dark-6 font-semibold">
            Are you sure you want to cancel this campaign? A reason is required for the audit trail.
          </p>
          <label className="block mb-5">
            <span className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Cancellation Reason</span>
            <input
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g. Schedule plan adjusted or incorrect segment target"
              required
              className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            />
          </label>
          <div className="flex justify-end gap-3 border-t border-stroke pt-4 dark:border-dark-3">
            <button
              type="button"
              onClick={() => {
                setShowCancelModal(false);
                setCancelCampaignId(null);
              }}
              className="rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            >
              Close
            </button>
            <button
              type="button"
              onClick={submitCancel}
              disabled={cancelReason.trim().length < 3 || isSaving}
              className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? "Cancelling..." : "Confirm Cancel"}
            </button>
          </div>
        </BaseModal>
      )}
    </PermissionGate>
  );
}
