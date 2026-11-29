"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, RenewalPrediction } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function SubscriptionRenewalChart() {
  const [data, setData] = useState<RenewalPrediction | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getRenewals();
      if (response.success && response.data) {
        setData(response.data);
      }
    } catch (error) {
      console.error("Error fetching renewal data:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading || !data) {
    return <div className="h-[400px] flex items-center justify-center bg-white rounded-[10px]">Predicting user expirations...</div>;
  }

  const upcomingSeries = [{
    name: "Expiring Users",
    data: [
        Number(data.upcoming?.expiring_7d || 0),
        Number(data.upcoming?.expiring_15d || 0),
        Number(data.upcoming?.expiring_30d || 0)
    ]
  }];

  const upcomingOptions: ApexOptions = {
    chart: { type: "bar", toolbar: { show: false } },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "40%" } },
    xaxis: {
      categories: ["Next 7 Days", "8-15 Days", "16-30 Days"],
      labels: {
        rotate: -20,
        style: { fontSize: '10px' }
      }
    },
    colors: ["#F97316"]
  };

  const planSeries = data.planWise.map(p => Number(p.count));
  const planOptions: ApexOptions = {
    chart: { type: "pie" },
    labels: data.planWise.map(p => p.plan_name),
    legend: { position: "bottom" }
  };

  const renewalRate = Math.round((Number(data.renewal?.renewed_users || 0) / (Number(data.renewal?.total_users_with_subs || 1))) * 100);

  return (
    <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
      <div className="mb-6 flex items-center justify-between">
        <h4 className="text-xl font-bold text-dark dark:text-white">
          💰 Subscription Renewal & Retention
        </h4>
        <div className="flex gap-4">
            <div className="text-center bg-green-50 px-4 py-2 rounded-lg dark:bg-green-950/20">
                <p className="text-[10px] text-green-600 uppercase font-bold">Renewal Rate</p>
                <p className="text-xl font-bold text-green-700 dark:text-green-400">{renewalRate}%</p>
            </div>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-8">
        {/* Upcoming Bars */}
        <div className="col-span-12 lg:col-span-7 xl:col-span-8">
           <h5 className="text-sm font-bold mb-6 text-dark-5">Upcoming Subscription Expirations</h5>
           <Chart
              options={upcomingOptions}
              series={upcomingSeries}
              type="bar"
              height={320}
           />
        </div>

        {/* Plan Pie */}
        <div className="col-span-12 lg:col-span-5 xl:col-span-4 flex flex-col items-center border-l border-stroke/30 dark:border-strokedark/30 px-4">
           <h5 className="text-sm font-bold mb-6 text-dark-5">Expiry by Plan Type</h5>
           <Chart
              options={planOptions}
              series={planSeries}
              type="pie"
              height={280}
           />
        </div>

        {/* Retention Note */}
        <div className="col-span-12 mt-4 bg-blue-50 p-6 rounded-xl border border-blue-100 dark:bg-blue-900/10 dark:border-blue-900/30">
            <div className="flex items-start gap-4">
                <span className="text-2xl">💡</span>
                <div>
                   <h5 className="font-bold text-blue-900 dark:text-blue-300">Retention Opportunity</h5>
                   <p className="text-sm text-blue-800 dark:text-blue-400 mt-1">
                      You have <b>{data.upcoming?.expiring_7d || 0} users</b> expiring in the next 7 days. 
                      Sending a personalized 10% discount coupon today can increase your renewal rate from {renewalRate}% to an estimated {Math.min(renewalRate + 5, 100)}%.
                   </p>
                   <button className="mt-3 bg-blue-600 text-white px-4 py-1.5 rounded-md text-xs font-medium hover:bg-blue-700 transition-colors">
                      Export Expiring Users List
                   </button>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
}
