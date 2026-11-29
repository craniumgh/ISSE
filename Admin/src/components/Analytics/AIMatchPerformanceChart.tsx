"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, AIMatchPerformance } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function AIMatchPerformanceChart() {
  const [data, setData] = useState<AIMatchPerformance | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getAIAccuracy();
      if (response.success && response.data) {
        setData(response.data);
      }
    } catch (error) {
      console.error("Error fetching AI performance:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading || !data) {
    return <div className="h-[400px] flex items-center justify-center bg-white rounded-[10px]">Evaluating AI algorithm accuracy...</div>;
  }

  const ratioOptions: ApexOptions = {
    labels: data.ratio.map(r => r.action_type.toUpperCase()),
    colors: ["#10B981", "#FF4560"],
    legend: { position: "bottom" }
  };

  const accuracySeries = [
    {
      name: "Acceptance Rate (%)",
      data: data.accuracy.map(a => {
          const total = Number(a.accepts) + Number(a.rejects);
          return total > 0 ? parseFloat(((Number(a.accepts) / total) * 100).toFixed(1)) : 0;
      })
    }
  ];

  const accuracyOptions: ApexOptions = {
    chart: { type: "bar", toolbar: { show: false } },
    plotOptions: { bar: { columnWidth: "50%", borderRadius: 4 } },
    xaxis: { categories: data.accuracy.map(a => a.score_range) },
    colors: ["#3C50E0"],
    yaxis: {
        max: 100,
        title: { text: "Accuracy %" }
    }
  };

  return (
    <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
      <div className="mb-6 flex items-center justify-between border-b border-stroke pb-4 dark:border-strokedark">
        <h4 className="text-xl font-bold text-dark dark:text-white">
          🤖 AI Match Performance Audit
        </h4>
        <div className="text-right">
             <p className="text-xs text-dark-5">Overall Accuracy</p>
             <p className="text-xl font-bold text-green-500">
                {Math.round((Number(data.ratio.find(r => r.action_type === 'accept')?.count || 0) / (Number(data.ratio.reduce((acc, r) => acc + Number(r.count), 0)) || 1)) * 100)}%
             </p>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-8">
        {/* Ratio Donut */}
        <div className="col-span-12 xl:col-span-4 flex flex-col items-center border-r border-stroke/30 dark:border-strokedark/30 px-2 lg:px-4">
           <h5 className="text-sm font-bold mb-6 text-center text-dark-5">Accept vs Reject Ratio</h5>
           <Chart
              options={ratioOptions}
              series={data.ratio.map(r => Number(r.count))}
              type="donut"
              width="100%"
              height={320}
           />
        </div>

        {/* Accuracy Bar */}
        <div className="col-span-12 xl:col-span-8">
           <h5 className="text-sm font-bold mb-6 text-center lg:text-left text-dark-5">Success Rate by Match Score</h5>
           <Chart
              options={accuracyOptions}
              series={accuracySeries}
              type="bar"
              width="100%"
              height={320}
           />
        </div>

        {/* Reject Reasons */}
        <div className="col-span-12 mt-4">
            <h5 className="font-bold mb-4">Top Feedback on AI Matches (Common Reject Reasons)</h5>
            <div className="flex flex-wrap gap-3">
                {data.reasons.map((r, i) => (
                    <div key={i} className="flex flex-col items-center bg-red-50 p-4 rounded-xl min-w-[120px] dark:bg-red-950/20">
                        <p className="text-xs text-red-400 capitalize">{r.reject_reason || "Not specified"}</p>
                        <p className="text-xl font-bold text-red-600">{r.count}</p>
                    </div>
                ))}
                {data.reasons.length === 0 && <p className="text-sm text-dark-5 italic">No specific feedback recorded yet.</p>}
            </div>
        </div>
      </div>
    </div>
  );
}
