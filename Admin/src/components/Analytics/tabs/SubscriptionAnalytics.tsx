"use client";

import React from "react";
import MarketingROIChart from "../MarketingROIChart";
import PlanPerformanceChart from "../PlanPerformanceChart";
import SubscriptionRenewalChart from "../SubscriptionRenewalChart";

import GuruTip from "../GuruTip";

export default function SubscriptionAnalytics() {
  return (
    <div className="animate-fadeIn space-y-8">
      <GuruTip 
         type="success"
         title="Subscription Growth Guru Insight"
         content="'Gold' plans have high volume, but 'Diamond' has 3x higher retention. Update: Re-allocate marketing budget to 'Diamond' for better overall platform health."
      />
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12">
           <PlanPerformanceChart />
        </div>
        <div className="col-span-12 lg:col-span-6">
           <MarketingROIChart />
        </div>
        <div className="col-span-12 lg:col-span-6">
           <SubscriptionRenewalChart />
        </div>
      </div>
    </div>
  );
}
