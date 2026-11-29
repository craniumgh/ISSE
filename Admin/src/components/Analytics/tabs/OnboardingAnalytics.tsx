"use client";

import React from "react";
import ConversionFunnelChart from "../ConversionFunnelChart";
import OnboardingSpeedChart from "../OnboardingSpeedChart";

import GuruTip from "../GuruTip";

export default function OnboardingAnalytics() {
  return (
    <div className="animate-fadeIn space-y-8">
      <GuruTip 
         type="info"
         title="Onboarding Funnel Guru Insight"
         content="Funnel shows user drop-off at the 'Aadhaar/Selfie' step. Action: Add a 15-second 'Why Verification Matters' video to increase conversion rates."
      />
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 lg:col-span-8">
          <ConversionFunnelChart />
        </div>
        <div className="col-span-12 lg:col-span-4">
          <OnboardingSpeedChart />
        </div>
      </div>
    </div>
  );
}
