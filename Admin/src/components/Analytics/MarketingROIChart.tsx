"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, MarketingROI } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function MarketingROIChart() {
  const [data, setData] = useState<MarketingROI | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getMarketingROI();
      if (response.success && response.data) {
        setData(response.data);
      }
    } catch (error) {
      console.error("Error fetching marketing roi:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading || !data) {
    return <div className="h-[400px] flex items-center justify-center bg-white rounded-[10px]">Calculating marketing effectiveness...</div>;
  }

  const revenueSeries = data.channelSplit.map(c => Number(c.revenue));
  const revenueOptions: ApexOptions = {
    chart: { type: "pie" },
    labels: data.channelSplit.map(c => c.channel),
    colors: ["#3C50E0", "#10B981", "#FF4560"],
    title: { text: "Revenue by Channel", align: "center" },
    legend: { position: "bottom" },
    tooltip: {
        y: { formatter: (val) => `₹${val.toLocaleString()}` }
    }
  };

  const promoSeries = [{
    name: "Revenue",
    data: data.promos.map(p => Number(p.total_revenue))
  }];

  const promoOptions: ApexOptions = {
    chart: { type: "bar", toolbar: { show: false } },
    plotOptions: { bar: { horizontal: true, borderRadius: 4 } },
    xaxis: { categories: data.promos.map(p => p.promo_code) },
    title: { text: "Top Performing Promo Codes" },
    colors: ["#5750F1"]
  };

  return (
    <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
      <div className="mb-6 flex items-center justify-between border-b border-stroke pb-4 dark:border-strokedark">
        <h4 className="text-xl font-bold text-dark dark:text-white">
          📣 Marketing ROI & Channel Efficiency
        </h4>
        <div className="flex gap-3">
             <div className="bg-orange-50 p-2 rounded-lg dark:bg-orange-950/20 text-center">
                 <p className="text-[10px] uppercase font-bold text-orange-600">Referrals</p>
                 <p className="text-lg font-bold text-orange-700 dark:text-orange-400">{data.referrals.total_referred_users}</p>
             </div>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-8">
        {/* Revenue Pie */}
        <div className="col-span-12 lg:col-span-5">
           <Chart
              options={revenueOptions}
              series={revenueSeries}
              type="pie"
              height={300}
           />
        </div>

        {/* Promo Bar */}
        <div className="col-span-12 lg:col-span-7">
           <Chart
              options={promoOptions}
              series={promoSeries}
              type="bar"
              height={300}
           />
        </div>

        {/* Stats Grid */}
        <div className="col-span-12 mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm border-t border-stroke dark:border-strokedark">
                <thead>
                    <tr className="bg-gray-50 dark:bg-dark-3">
                        <th className="py-3 px-4 font-semibold">Promo Code</th>
                        <th className="py-3 px-4 font-semibold text-center">Usage</th>
                        <th className="py-3 px-4 font-semibold text-right">Net Revenue</th>
                        <th className="py-3 px-4 font-semibold text-right text-red-500">Discounts Given</th>
                    </tr>
                </thead>
                <tbody>
                    {data.promos.map((p, i) => (
                        <tr key={i} className="border-b border-stroke dark:border-strokedark">
                            <td className="py-3 px-4 font-bold">{p.promo_code}</td>
                            <td className="py-3 px-4 text-center">{p.usage_count}</td>
                            <td className="py-3 px-4 text-right font-bold text-green-600">₹{parseFloat(String(p.total_revenue)).toLocaleString()}</td>
                            <td className="py-3 px-4 text-right text-red-400">₹{parseFloat(String(p.total_discount)).toLocaleString()}</td>
                        </tr>
                    ))}
                    {data.promos.length === 0 && (
                        <tr>
                            <td colSpan={4} className="py-4 text-center text-dark-5">No active promo code data yet.</td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
      </div>
    </div>
  );
}
