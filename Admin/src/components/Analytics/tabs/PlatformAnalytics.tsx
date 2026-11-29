"use client";

import React from "react";
import DeviceInsightsChart from "../DeviceInsightsChart";

import GuruTip from "../GuruTip";

export default function PlatformAnalytics() {
  return (
    <div className="animate-fadeIn space-y-8">
      <GuruTip 
         type="info"
         title="Mobile Core Guru Insight"
         content="92% market dominance is via Android. Focus: Prioritize Android UI smoothness and app size to sustain growth in Tier-2/3 cities."
      />
      <DeviceInsightsChart />
    </div>
  );
}
