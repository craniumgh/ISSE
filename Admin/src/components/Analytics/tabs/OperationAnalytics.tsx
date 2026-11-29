"use client";

import React from "react";
import ConversionFunnelChart from "../ConversionFunnelChart";
import OnboardingSpeedChart from "../OnboardingSpeedChart";
import VerificationTATChart from "../VerificationTATChart";
import AdminPerformanceChart from "../AdminPerformanceChart";
import ReportAnalyticsChart from "../ReportAnalyticsChart";

import GuruTip from "../GuruTip";

export default function OperationAnalytics() {
  return (
    <div className="animate-fadeIn space-y-8">
      <GuruTip 
         type="warning"
         title="Trust & Security Guru Insight"
         content="Verification TAT (Turn-Around Time) should be under 24 hours to maintain high user trust and prevent platform abandonment."
      />
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 lg:col-span-6">
          <VerificationTATChart />
        </div>
        <div className="col-span-12 lg:col-span-6">
          <AdminPerformanceChart />
        </div>
        <div className="col-span-12">
          <ReportAnalyticsChart />
        </div>
      </div>
    </div>
  );
}
