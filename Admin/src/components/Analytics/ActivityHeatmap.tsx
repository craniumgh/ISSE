"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, HeatmapSeries } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function ActivityHeatmap() {
  const [data, setData] = useState<HeatmapSeries[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getHeatmap();
      if (response.success && response.data) {
        setData(response.data);
      }
    } catch (error) {
      console.error("Error fetching heatmap data:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const chartOptions: ApexOptions = {
    chart: {
      height: 350,
      type: "heatmap",
      fontFamily: "Satoshi, sans-serif",
      toolbar: { show: false },
    },
    dataLabels: { enabled: false },
    colors: ["#5750F1"],
    title: {
      text: "User Activity Intensity (Hour of Day vs Day of Week)",
    },
    plotOptions: {
      heatmap: {
        shadeIntensity: 0.5,
        radius: 0,
        useFillColorAsStroke: true,
        colorScale: {
          ranges: [
            { from: 0, to: 0, name: "No Activity", color: "#F3F4F6" },
            { from: 1, to: 10, name: "Low", color: "#D1D5DB" },
            { from: 11, to: 50, name: "Medium", color: "#818CF8" },
            { from: 51, to: 200, name: "High", color: "#4F46E5" },
            { from: 201, to: 10000, name: "Peak", color: "#312E81" },
          ],
        },
      },
    },
    xaxis: {
      type: "category",
      title: { text: "Hour (24h format)" },
    },
    yaxis: {
      title: { text: "Day" },
    },
  };

  return (
    <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
      <div className="flex items-center justify-between mb-6">
        <h4 className="text-xl font-bold text-dark dark:text-white">
          🕒 Activity Heatmap
        </h4>
        <span className="text-sm text-dark-5">Last 30 Days Activity</span>
      </div>

      {loading ? (
        <div className="flex h-[350px] items-center justify-center">
          <p>Analyzing activity logs...</p>
        </div>
      ) : (
        <div className="h-[350px]">
          <Chart
            options={chartOptions}
            series={data}
            type="heatmap"
            height={350}
          />
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-dark-5 border-t border-stroke pt-4 dark:border-strokedark">
        <p>💡 <b>Pro Tip:</b> Schedule your bulk notifications during "Peak" hours (darkest blue) for maximum engagement.</p>
      </div>
    </div>
  );
}
