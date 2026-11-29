"use client";

import React from "react";
import ActivityHeatmap from "../ActivityHeatmap";
import RetentionChurnChart from "../RetentionChurnChart";
import SubscriptionRenewalChart from "../SubscriptionRenewalChart";

import GuruTip from "../GuruTip";

export default function RetentionAnalytics() {
  return (
    <div className="animate-fadeIn space-y-8">
      <GuruTip 
         type="warning"
         title="User Retention Guru Insight"
         content="Peak engagement occurs between 9 PM - 12 AM. Recommendation: Schedule personalized notifications to inactive users during this peak window."
      />
      <ActivityHeatmap />
      <RetentionChurnChart />
    </div>
  );
}
