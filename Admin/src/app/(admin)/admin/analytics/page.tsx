"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";

// 8 Granular Tab Modules
const FinancialAnalytics = dynamic(() => import("@/components/Analytics/tabs/FinancialAnalytics"), {
  loading: () => <div className="h-[400px] flex items-center justify-center animate-pulse">Loading Revenue...</div>
});
const SubscriptionAnalytics = dynamic(() => import("@/components/Analytics/tabs/SubscriptionAnalytics"), {
  loading: () => <div className="h-[400px] flex items-center justify-center animate-pulse">Loading Plans...</div>
});
const AudienceAnalytics = dynamic(() => import("@/components/Analytics/tabs/AudienceAnalytics"), {
  loading: () => <div className="h-[400px] flex items-center justify-center animate-pulse">Loading Audience...</div>
});
const PlatformAnalytics = dynamic(() => import("@/components/Analytics/tabs/PlatformAnalytics"), {
  loading: () => <div className="h-[400px] flex items-center justify-center animate-pulse">Loading Platform Stats...</div>
});
const RetentionAnalytics = dynamic(() => import("@/components/Analytics/tabs/RetentionAnalytics"), {
  loading: () => <div className="h-[400px] flex items-center justify-center animate-pulse">Loading Engagement...</div>
});
const MatchingAnalytics = dynamic(() => import("@/components/Analytics/tabs/MatchingAnalytics"), {
  loading: () => <div className="h-[400px] flex items-center justify-center animate-pulse">Loading AI Stats...</div>
});
const OnboardingAnalytics = dynamic(() => import("@/components/Analytics/tabs/OnboardingAnalytics"), {
  loading: () => <div className="h-[400px] flex items-center justify-center animate-pulse">Loading Onboarding Journey...</div>
});
const OperationAnalytics = dynamic(() => import("@/components/Analytics/tabs/OperationAnalytics"), {
  loading: () => <div className="h-[400px] flex items-center justify-center animate-pulse">Loading Operations Audit...</div>
});
const VerificationAnalytics = dynamic(() => import("@/components/Analytics/tabs/VerificationAnalytics"), {
  loading: () => <div className="h-[400px] flex items-center justify-center animate-pulse text-dark-4">Analyzing Verification Expenses...</div>
});
const ProkeralaAnalytics = dynamic(() => import("@/components/Analytics/tabs/ProkeralaAnalytics"), {
  loading: () => <div className="h-[400px] flex items-center justify-center animate-pulse text-dark-4">Loading Prokerala Usage...</div>
});

type AnalyticsTab = 'finance' | 'subs' | 'audience' | 'platform' | 'retention' | 'ai' | 'onboarding' | 'ops' | 'verification' | 'prokerala';

export default function AnalyticsPage() {
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('finance');

  const tabs = [
    { id: 'finance' as const, label: 'Revenue', icon: '💰' },
    { id: 'subs' as const, label: 'Plans & ROI', icon: '💎' },
    { id: 'verification' as const, label: 'Verification ROI', icon: '💸' },
    { id: 'prokerala' as const, label: 'Prokerala', icon: 'PK' },
    { id: 'audience' as const, label: 'Audience', icon: '👥' },
    { id: 'platform' as const, label: 'Devices', icon: '📱' },
    { id: 'retention' as const, label: 'Engagement', icon: '🔄' },
    { id: 'ai' as const, label: 'AI Success', icon: '🤖' },
    { id: 'onboarding' as const, label: 'Onboarding', icon: '🛣️' },
    { id: 'ops' as const, label: 'Audit', icon: '🛡️' },
  ];

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
         <Breadcrumb pageName="Advanced Analytics" />
         <div className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-gray-dark rounded-xl border border-stroke dark:border-strokedark shadow-sm">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
            <span className="text-xs font-bold text-dark-5 uppercase tracking-wider">Live Audit</span>
         </div>
      </div>

      {/* Ultra-Clean Tab Navigation - Multi-Row for 9 Tabs */}
      <div className="mb-10 flex flex-wrap gap-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2.5 whitespace-nowrap rounded-xl px-5 py-3.5 text-sm font-bold transition-all duration-300 border-2 ${
              activeTab === tab.id
                ? "bg-primary border-primary text-white shadow-lg shadow-primary/20 scale-105"
                : "bg-white border-transparent text-dark-4 hover:border-stroke dark:bg-gray-dark dark:text-dark-6 dark:hover:bg-dark-3 hover:scale-105"
            }`}
          >
            <span className="text-xl">{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      <div className="min-h-[500px]">
        {activeTab === 'finance' && <FinancialAnalytics />}
        {activeTab === 'subs' && <SubscriptionAnalytics />}
        {activeTab === 'verification' && <VerificationAnalytics />}
        {activeTab === 'prokerala' && <ProkeralaAnalytics />}
        {activeTab === 'audience' && <AudienceAnalytics />}
        {activeTab === 'platform' && <PlatformAnalytics />}
        {activeTab === 'retention' && <RetentionAnalytics />}
        {activeTab === 'ai' && <MatchingAnalytics />}
        {activeTab === 'onboarding' && <OnboardingAnalytics />}
        {activeTab === 'ops' && <OperationAnalytics />}
      </div>

      <style jsx global>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.4s ease-out forwards;
        }
        .no-scrollbar::-webkit-scrollbar {
          height: 0px;
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
}
