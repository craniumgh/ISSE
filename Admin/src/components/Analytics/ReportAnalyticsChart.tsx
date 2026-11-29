"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, ReportAnalytics } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function ReportAnalyticsChart() {
  const [data, setData] = useState<ReportAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getReports();
      if (response.success && response.data) {
        setData(response.data);
      }
    } catch (error) {
      console.error("Error fetching report analytics:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading || !data) {
    return <div className="h-[400px] flex items-center justify-center bg-white rounded-[10px]">Auditing security reports...</div>;
  }

  const typeOptions: ApexOptions = {
    chart: { type: "donut" },
    labels: data.types.map(t => t.type.replace('_', ' ')),
    colors: ["#FF4560", "#FEB019", "#008FFB", "#00E396", "#775DD0", "#546E7A"],
    legend: { position: "bottom" },
    title: { text: "Report Reasons", align: "center" }
  };

  const trendOptions: ApexOptions = {
    chart: { type: "area", toolbar: { show: false } },
    colors: ["#FF4560"],
    xaxis: {
      categories: data.trends.map(t => t.date),
      title: { text: "Date" }
    },
    title: { text: "Daily Report Volume (Last 30 Days)" }
  };

  const actionOptions: ApexOptions = {
    chart: { type: "bar", toolbar: { show: false } },
    plotOptions: { bar: { horizontal: true, borderRadius: 4 } },
    colors: ["#22C55E"],
    xaxis: {
      categories: data.actions.map(a => a.action_taken.replace('_', ' ')),
    },
    title: { text: "Admin Actions Taken" }
  };

  return (
    <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
      <div className="mb-6 flex items-center justify-between">
        <h4 className="text-xl font-bold text-dark dark:text-white">
          🛡️ Reported Users Analysis
        </h4>
        <span className="bg-red-100 text-red-600 px-3 py-1 rounded-full text-sm font-medium">
          Security Audit
        </span>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Trend Area */}
        <div className="col-span-12 lg:col-span-8">
           <Chart
              options={trendOptions}
              series={[{ name: "Reports", data: data.trends.map(t => t.count) }]}
              type="area"
              height={300}
           />
        </div>

        {/* Reasons Donut */}
        <div className="col-span-12 lg:col-span-4">
           <Chart
              options={typeOptions}
              series={data.types.map(t => t.count)}
              type="donut"
              height={300}
           />
        </div>

        {/* Actions Bar */}
        <div className="col-span-12">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6 border-t border-stroke pt-6 dark:border-strokedark">
                <div>
                   <Chart
                      options={actionOptions}
                      series={[{ name: "Count", data: data.actions.map(a => a.count) }]}
                      type="bar"
                      height={200}
                   />
                </div>
                <div className="flex flex-col justify-center bg-gray-50 p-6 rounded-xl dark:bg-dark-3">
                    <h5 className="font-bold mb-2">📊 Security Scorecard</h5>
                    <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                            <span>Pending Reports:</span>
                            <span className="font-bold text-orange-500">
                                {data.status.find(s => s.status === 'pending')?.count || 0}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span>Resolution Rate:</span>
                            <span className="font-bold text-green-500">
                                {Math.round(((data.status.find(s => s.status === 'resolved')?.count || 0) / 
                                (data.status.reduce((acc, s) => acc + s.count, 0) || 1)) * 100)}%
                            </span>
                        </div>
                        <p className="mt-4 text-xs text-dark-5">
                            💡 <b>Tip:</b> If "Fake Profile" reports increase, consider adding stricter onboarding verification steps.
                        </p>
                    </div>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
}
