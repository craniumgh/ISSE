"use client";

import React from "react";
import SuccessPipelineChart from "../SuccessPipelineChart";
import AIMatchPerformanceChart from "../AIMatchPerformanceChart";
import MatchEfficiencyChart from "../MatchEfficiencyChart";

import GuruTip from "../GuruTip";

export default function MatchingAnalytics() {
  return (
    <div className="animate-fadeIn space-y-8">
      <GuruTip 
         type="ai"
         title="AI Matching Accuracy Guru Insight"
         content="AI Matching accuracy is optimized above 80%. Recommendation: Review 'Top Reject Reasons' to further train the algorithm and reduce churn."
      />
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 lg:col-span-6">
          <SuccessPipelineChart />
        </div>
        <div className="col-span-12 lg:col-span-6">
          <AIMatchPerformanceChart />
        </div>
        <div className="col-span-12">
          <MatchEfficiencyChart />
        </div>
      </div>
    </div>
  );
}
