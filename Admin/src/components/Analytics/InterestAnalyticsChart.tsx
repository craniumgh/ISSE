"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, InterestData } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function InterestAnalyticsChart() {
  const [data, setData] = useState<InterestData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getInterests();
      if (response.success && response.data) {
        setData(response.data);
      }
    } catch (error) {
      console.error("Error fetching interest data:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const trendOptions: ApexOptions = {
    chart: {
      type: "area",
      height: 350,
      fontFamily: "Satoshi, sans-serif",
      toolbar: { show: false },
    },
    stroke: { curve: "smooth", width: 2 },
    fill: {
      type: "gradient",
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.7,
        opacityTo: 0.2,
      },
    },
    dataLabels: { enabled: false },
    xaxis: {
      categories: data?.trends.map((t) => t.date) || [],
      labels: {
        rotate: -45,
        hideOverlappingLabels: true,
      },
    },
    title: {
      text: "Daily Interests Sent (Last 30 Days)",
      align: "left",
    },
    colors: ["#5750F1"],
  };

  const cityOptions: ApexOptions = {
    chart: {
      type: "bar",
      height: 350,
    },
    plotOptions: {
      bar: {
        borderRadius: 4,
        horizontal: true,
      },
    },
    xaxis: {
      categories: data?.top_cities.map((c) => c.city) || [],
    },
    title: {
      text: "Top 5 Cities Receiving Interests",
    },
    colors: ["#00E396"],
  };

  const sourceOptions: ApexOptions = {
    chart: {
      type: "donut",
    },
    labels: data?.sources.map((s) => s.source) || [],
    title: {
      text: "Interest Source Distribution",
    },
    colors: ["#5750F1", "#00E396", "#FEB019"],
    legend: { position: "bottom" },
  };

  return (
    <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
      <div className="flex items-center justify-between mb-6">
        <h4 className="text-xl font-bold text-dark dark:text-white">
          🔍 Search & Interest Analytics
        </h4>
      </div>

      {loading || !data ? (
        <div className="flex h-[400px] items-center justify-center">
          <p>Loading interest analytics...</p>
        </div>
      ) : (
        <div className="grid grid-cols-12 gap-8">
          {/* Main Trend */}
          <div className="col-span-12 xl:col-span-8">
            <Chart
              options={trendOptions}
              series={[{ name: "Interests", data: data.trends.map((t) => t.interest_count) }]}
              type="area"
              height={350}
            />
          </div>

          {/* Source Breakdown */}
          <div className="col-span-12 xl:col-span-4">
            <Chart
              options={sourceOptions}
              series={data.sources.map((s) => s.count)}
              type="donut"
              height={350}
            />
          </div>

          {/* Top Cities */}
          <div className="col-span-12">
            <div className="border-t border-stroke py-6 mt-4 dark:border-strokedark">
              <Chart
                options={cityOptions}
                series={[{ name: "Interests", data: data.top_cities.map((c) => c.count) }]}
                type="bar"
                height={300}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
