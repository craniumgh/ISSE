"use client";

import React from "react";
import SummaryCards from "../SummaryCards";
import RevenueChart from "../RevenueChart";
import RevenueForecastChart from "../RevenueForecastChart";
import PlanPerformanceChart from "../PlanPerformanceChart";
import MarketingROIChart from "../MarketingROIChart";

import GuruTip from "../GuruTip";

export default function FinancialAnalytics() {
  return (
    <div className="animate-fadeIn space-y-8">
      <GuruTip 
         type="info"
         title="Revenue Strategy Guru Insight"
         content="Revenue peaks on weekends. Strategy: Launch limited 24hr flash sales on Saturdays to maximize conversion and surpass your monthly forecast."
      />
      <SummaryCards />
      <RevenueChart />
      <RevenueForecastChart />
    </div>
  );
}
