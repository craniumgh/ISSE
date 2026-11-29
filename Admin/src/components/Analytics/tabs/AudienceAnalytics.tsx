"use client";

import React from "react";
import DemographicsCharts from "../DemographicsCharts";
import DeviceInsightsChart from "../DeviceInsightsChart";
import InterestAnalyticsChart from "../InterestAnalyticsChart";

import GuruTip from "../GuruTip";

export default function AudienceAnalytics() {
  return (
    <div className="animate-fadeIn space-y-8">
      <GuruTip 
         type="info"
         title="User Segmentation Guru Insight"
         content="60% of users are from Metros with high interest in 'Business & Fitness'. Strategy: Launch localized campaigns in Delhi-NCR during morning hours (gym-time)."
      />
      <DemographicsCharts />
      <InterestAnalyticsChart />
    </div>
  );
}
