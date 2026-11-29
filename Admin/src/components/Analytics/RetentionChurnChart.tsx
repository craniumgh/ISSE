"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, RetentionData } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function RetentionChurnChart() {
  const [data, setData] = useState<RetentionData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getRetention();
      if (response.success) {
        setData(response.data || null);
      }
    } catch (error) {
      console.error("Error fetching retention data:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const summaryChartOptions: ApexOptions = {
    chart: {
      type: "donut",
      fontFamily: "Satoshi, sans-serif",
    },
    colors: ["#219653", "#D34053"],
    labels: ["Active (Last 30d)", "Inactive/Churned"],
    legend: {
      show: true,
      position: "bottom",
    },
    plotOptions: {
      pie: {
        donut: {
          size: "65%",
          background: "transparent",
        },
      },
    },
    dataLabels: {
      enabled: true,
    },
  };

  const trendChartOptions: ApexOptions = {
    chart: {
      type: "line",
      height: 350,
      fontFamily: "Satoshi, sans-serif",
      toolbar: {
        show: false,
      },
    },
    colors: ["#5750F1", "#0ABEF9"],
    stroke: {
      width: [2, 4],
      curve: "smooth",
    },
    plotOptions: {
      bar: {
        columnWidth: "50%",
      },
    },
    fill: {
      opacity: [0.85, 1],
    },
    labels: data?.trend.map((t) => t.month) || [],
    markers: {
      size: 0,
    },
    xaxis: {
      type: "category",
    },
    yaxis: {
      title: {
        text: "Users",
      },
    },
    tooltip: {
      shared: true,
      intersect: false,
    },
  };

  const summarySeries = [
    data?.summary.active_users_30d || 0,
    data?.summary.inactive_users_30d || 0,
  ];

  const trendSeries = [
    {
      name: "New Signups",
      type: "column",
      data: data?.trend.map((t) => t.new_signups) || [],
    },
    {
      name: "Retained (Active)",
      type: "line",
      data: data?.trend.map((t) => t.retained_from_this_month) || [],
    },
  ];

  return (
    <div className="grid grid-cols-12 gap-8 mt-6">
      <div className="col-span-12 lg:col-span-12 xl:col-span-4 rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
        <h4 className="mb-8 text-xl font-bold text-dark dark:text-white flex items-center gap-2">
           <span className="p-2 bg-green-50 rounded-lg">🛡️</span> Global Retention
        </h4>
        {loading ? (
          <div className="flex h-[350px] items-center justify-center">
            <p className="animate-pulse">Loading...</p>
          </div>
        ) : (
          <div className="flex h-[350px] items-center justify-center py-4">
            <Chart
              options={summaryChartOptions}
              series={summarySeries}
              type="donut"
              width="100%"
            />
          </div>
        )}
      </div>

      <div className="col-span-12 lg:col-span-12 xl:col-span-8 rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
        <h4 className="mb-8 text-xl font-bold text-dark dark:text-white flex items-center gap-2">
           <span className="p-2 bg-blue-50 rounded-lg">📈</span> Retention Trend
        </h4>
        {loading ? (
          <div className="flex h-[350px] items-center justify-center">
            <p className="animate-pulse">Loading...</p>
          </div>
        ) : (
          <div className="flex h-[350px] items-center justify-center">
            <Chart
              options={trendChartOptions}
              series={trendSeries}
              type="line"
              height={350}
              width={"100%"}
            />
          </div>
        )}
      </div>
    </div>
  );
}
