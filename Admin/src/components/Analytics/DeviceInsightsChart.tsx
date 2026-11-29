"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, DeviceInsights } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function DeviceInsightsChart() {
  const [data, setData] = useState<DeviceInsights | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getDevices();
      if (response.success && response.data) {
        setData(response.data);
      }
    } catch (error) {
      console.error("Error fetching device insights:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading || !data) {
    return <div className="h-[350px] flex items-center justify-center bg-white rounded-[10px]">Gathering platform meta-data...</div>;
  }

  const platformOptions: ApexOptions = {
    chart: { type: "donut" },
    labels: data.platforms.map(p => p.platform.toUpperCase()),
    colors: ["#3C50E0", "#FF4560", "#FEB019"],
    legend: { position: "bottom" }
  };

  const activityOptions: ApexOptions = {
    chart: { type: "bar", toolbar: { show: false } },
    plotOptions: { bar: { columnWidth: "50%", borderRadius: 4 } },
    xaxis: {
      categories: data.activity.map(a => a.platform.toUpperCase()),
    },
    colors: ["#10B981"]
  };

  const versionOptions: ApexOptions = {
    chart: { type: "bar", toolbar: { show: false } },
    plotOptions: { bar: { columnWidth: "50%", borderRadius: 4, horizontal: true } },
    xaxis: {
      categories: data.versions.map(v => v.version),
    },
    colors: ["#3C50E0"],
    title: { text: "App Version Distribution", align: "center", style: { fontSize: "14px" } }
  };

  return (
    <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
      <div className="mb-6">
        <h4 className="text-xl font-bold text-dark dark:text-white">
          📱 Device & Platform Insights
        </h4>
      </div>

      <div className="grid grid-cols-12 gap-8 items-start">
        {/* Activity Bar */}
        <div className="col-span-12 xl:col-span-8">
            <h5 className="font-bold mb-3 text-sm text-center">Activity by Platform</h5>
            <Chart
              options={activityOptions}
              series={[{ name: "Activity Logs", data: data.activity.map(a => a.activity_count) }]}
              type="bar"
              height={320}
            />
        </div>

        {/* Platform Donut */}
        <div className="col-span-12 xl:col-span-4 flex flex-col items-center justify-center border-l border-stroke/30 dark:border-strokedark/30 pl-4 self-center">
            <h5 className="font-bold mb-3 text-sm">Platform Distribution</h5>
            <Chart
              options={platformOptions}
              series={data.platforms.map(p => p.count)}
              type="donut"
              height={300}
            />
        </div>

        {/* NEW: App Version Distribution */}
        <div className="col-span-12 border-t border-stroke/30 pt-6 dark:border-strokedark/30">
            <Chart
              options={versionOptions}
              series={[{ name: "Users", data: data.versions.map(v => v.count) }]}
              type="bar"
              height={300}
            />
        </div>

        {/* Models Table */}
        <div className="col-span-12 mt-4">
            <h5 className="font-bold mb-3">Top 10 Device Models</h5>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                {data.models.map((m, idx) => (
                    <div key={idx} className="bg-gray-50 p-3 rounded-lg border border-stroke text-center dark:bg-dark-3 dark:border-strokedark">
                        <p className="text-xs text-dark-5 truncate" title={m.model}>{m.model}</p>
                        <p className="text-sm font-bold">{m.count}</p>
                    </div>
                ))}
            </div>
            {data.models.length === 0 && <p className="text-sm text-dark-5 italic">No mobile device data available.</p>}
        </div>
      </div>
    </div>
  );
}
