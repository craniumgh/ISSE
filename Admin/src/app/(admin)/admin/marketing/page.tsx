"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { PermissionGate } from "@/components/Auth/PermissionGate";
import { marketingService, MarketingDashboard } from "@/services/api";
import {
  FiActivity,
  FiAlertTriangle,
  FiArrowRight,
  FiBarChart2,
  FiBell,
  FiCheckCircle,
  FiClock,
  FiFileText,
  FiGlobe,
  FiLock,
  FiMail,
  FiShield,
  FiTarget,
  FiUsers,
} from "react-icons/fi";

const fallbackKpis = [
  { label: "Primary KPI", value: "Paid Conversion", note: "Backend payment verified", icon: FiTarget },
  { label: "Phase 1 Channels", value: "Push + Email", note: "SMS blocked until DLT", icon: FiBell },
  { label: "Languages", value: "14", note: "English fallback required", icon: FiGlobe },
  { label: "Current Build", value: "Phase 1", note: "Campaign APIs connected", icon: FiActivity },
];

const modules = [
  {
    title: "Campaign Studio",
    href: "/admin/marketing/campaigns",
    icon: FiTarget,
    description: "Create draft campaigns, choose segments, deep links, schedule window, and channel mix.",
    status: "Foundation Ready",
  },
  {
    title: "Language Templates",
    href: "/admin/marketing/templates",
    icon: FiFileText,
    description: "Manage English-first templates with Hindi, Gujarati, Marathi, and all supported language variants.",
    status: "Planned",
  },
  {
    title: "Approval Queue",
    href: "/admin/marketing/approvals",
    icon: FiCheckCircle,
    description: "Separate creator and approver. Rejection reason and audit trail are mandatory.",
    status: "Foundation Ready",
  },
  {
    title: "Analytics",
    href: "/admin/marketing/analytics",
    icon: FiBarChart2,
    description: "Track targeted, delivered, clicked, paid conversion, revenue, language, segment, and channel split.",
    status: "Planned",
  },
  {
    title: "Safety Center",
    href: "/admin/marketing/safety",
    icon: FiShield,
    description: "Consent, frequency caps, suppression list, failed deliveries, invalid tokens, and audit warnings.",
    status: "Planned",
  },
];

const phases = [
  { name: "Phase 0", scope: "Marketing Panel foundation", state: "Done", tone: "bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-300" },
  { name: "Phase 1", scope: "Push + Email campaign engine", state: "In Progress", tone: "bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300" },
  { name: "Phase 2", scope: "Flutter in-app banner", state: "Planned", tone: "bg-purple-50 text-purple-700 dark:bg-purple-900/20 dark:text-purple-300" },
  { name: "Phase 3", scope: "SMS after DLT compliance", state: "Blocked", tone: "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300" },
];

const safetyRules = [
  "Consent check before queue",
  "Creator cannot approve own campaign",
  "Campaign-user-channel idempotency",
  "Last-click 7-day attribution",
  "Backend payment is conversion source",
  "SMS blocked until DLT proof",
];

export default function MarketingPanelPage() {
  const [dashboard, setDashboard] = useState<MarketingDashboard | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [setupWarning, setSetupWarning] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const loadDashboard = async () => {
      try {
        const response = await marketingService.getDashboard();
        if (isMounted && response.data) {
          setDashboard(response.data);
          setSetupWarning(null);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "Marketing dashboard API is not ready yet.";
        if (isMounted) setSetupWarning(message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, []);

  const kpis = dashboard
    ? [
        { label: "Campaigns", value: String(dashboard.summary.total_campaigns || 0), note: `${dashboard.summary.pending_approvals || 0} awaiting approval`, icon: FiTarget },
        { label: "Active", value: String(dashboard.summary.active_campaigns || 0), note: "Approved, scheduled, or running", icon: FiUsers },
        { label: "Sent 30d", value: String(dashboard.delivery.sent || 0), note: `${dashboard.delivery.processing || 0} processing, ${dashboard.delivery.failed || 0} failed`, icon: FiBell },
        { label: "Revenue 30d", value: `Rs ${Number(dashboard.delivery.revenue_inr || 0).toLocaleString("en-IN")}`, note: `${dashboard.delivery.conversions || 0} attributed conversion(s)`, icon: FiActivity },
      ]
    : fallbackKpis;

  return (
    <PermissionGate permission="view_marketing">
      <div className="mx-auto flex max-w-7xl flex-col gap-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Breadcrumb pageName="Marketing Panel" />
          <Link
            href="/admin/marketing/campaigns"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white shadow-lg shadow-primary/20 transition hover:bg-opacity-90"
          >
            Open Campaign Studio <FiArrowRight />
          </Link>
        </div>

        <section className="overflow-hidden rounded-2xl border border-stroke bg-white shadow-sm dark:border-dark-3 dark:bg-gray-dark">
          <div className="relative p-7 md:p-9">
            <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
            <div className="relative max-w-3xl">
              <span className="mb-4 inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-primary">
                Marketing Command Center
              </span>
              <h1 className="text-3xl font-black tracking-tight text-dark dark:text-white md:text-4xl">
                Paid conversion engine for Dhol users, leads, and language-based campaigns.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-dark-5 dark:text-dark-6">
                This panel keeps campaigns, templates, approvals, analytics, and safety checks in one place. Phase 1 stays focused on Push + Email; SMS remains blocked until compliance is complete.
              </p>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-2xl border border-stroke bg-white p-5 shadow-sm dark:border-dark-3 dark:bg-gray-dark">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon size={21} />
                </div>
                <p className="text-xs font-bold uppercase tracking-widest text-dark-5 dark:text-dark-6">{item.label}</p>
                <h3 className="mt-1 text-xl font-black text-dark dark:text-white">{item.value}</h3>
                <p className="mt-2 text-xs text-dark-5 dark:text-dark-6">{item.note}</p>
              </div>
            );
          })}
        </section>

        {setupWarning && (
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-800 dark:border-amber-900/40 dark:bg-amber-900/20 dark:text-amber-300">
            <div className="flex items-start gap-3">
              <FiAlertTriangle className="mt-0.5 flex-shrink-0" />
              <div>
                <h2 className="font-black">Backend setup pending</h2>
                <p className="mt-1 text-sm leading-6">
                  Marketing APIs are wired, but live metrics need the migration tables. Apply <span className="font-bold">create_marketing_campaign_tables.sql</span> before production testing.
                </p>
              </div>
            </div>
          </section>
        )}

        <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2 rounded-2xl border border-stroke bg-white p-6 shadow-sm dark:border-dark-3 dark:bg-gray-dark">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-black text-dark dark:text-white">Panel Modules</h2>
                <p className="mt-1 text-sm text-dark-5 dark:text-dark-6">
                  {isLoading ? "Loading live marketing state..." : "User-friendly areas for the marketing team."}
                </p>
              </div>
              <FiUsers className="text-primary" size={24} />
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {modules.map((module) => {
                const Icon = module.icon;
                return (
                  <Link
                    key={module.title}
                    href={module.href}
                    className="group rounded-2xl border border-stroke p-5 transition hover:-translate-y-0.5 hover:border-primary hover:shadow-md dark:border-dark-3"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-2 text-primary dark:bg-dark-2">
                        <Icon size={20} />
                      </div>
                      <span className="rounded-full bg-gray-2 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-dark-5 dark:bg-dark-2 dark:text-dark-6">
                        {module.status}
                      </span>
                    </div>
                    <h3 className="mt-5 text-base font-black text-dark group-hover:text-primary dark:text-white">{module.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-dark-5 dark:text-dark-6">{module.description}</p>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <div className="rounded-2xl border border-stroke bg-white p-6 shadow-sm dark:border-dark-3 dark:bg-gray-dark">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-900/20">
                  <FiAlertTriangle size={20} />
                </div>
                <div>
                  <h2 className="font-black text-dark dark:text-white">Safety Gates</h2>
                  <p className="text-xs text-dark-5 dark:text-dark-6">Must pass before any real send.</p>
                </div>
              </div>
              <div className="space-y-3">
                {safetyRules.map((rule) => (
                  <div key={rule} className="flex items-center gap-3 rounded-xl bg-gray-2 px-4 py-3 dark:bg-dark-2">
                    <FiLock className="text-primary" />
                    <span className="text-sm font-semibold text-dark dark:text-white">{rule}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-stroke bg-white p-6 shadow-sm dark:border-dark-3 dark:bg-gray-dark">
              <div className="mb-5 flex items-center gap-3">
                <FiClock className="text-primary" size={22} />
                <h2 className="font-black text-dark dark:text-white">Delivery Roadmap</h2>
              </div>
              <div className="space-y-3">
                {phases.map((phase) => (
                  <div key={phase.name} className="rounded-xl border border-stroke p-4 dark:border-dark-3">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <span className="font-black text-dark dark:text-white">{phase.name}</span>
                      <span className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase ${phase.tone}`}>{phase.state}</span>
                    </div>
                    <p className="text-sm text-dark-5 dark:text-dark-6">{phase.scope}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </PermissionGate>
  );
}
