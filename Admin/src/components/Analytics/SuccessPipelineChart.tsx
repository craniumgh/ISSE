"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, SuccessPipeline } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function SuccessPipelineChart() {
  const [data, setData] = useState<SuccessPipeline | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getSuccessPipeline();
      if (response.success && response.data) {
        setData(response.data);
      }
    } catch (error) {
      console.error("Error fetching success pipeline:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading || !data) {
    return <div className="h-[400px] flex items-center justify-center bg-white rounded-[10px]">Filtering success stories...</div>;
  }

  const funnelOptions: ApexOptions = {
    chart: { type: "bar", toolbar: { show: false } },
    plotOptions: {
      bar: {
        borderRadius: 0,
        horizontal: true,
        barHeight: "80%",
        isFunnel: true,
      },
    },
    dataLabels: {
      enabled: true,
      formatter: function (val, opt) {
        return opt.w.globals.labels[opt.dataPointIndex] + ":  " + val;
      },
      dropShadow: { enabled: true },
    },
    title: { text: "Matching to Success Conversion Funnel", align: "center" },
    xaxis: { categories: ["Mutual Matches", "Chat Started", "Contact Swapped"] },
    legend: { show: false },
    colors: ["#F87171", "#FB923C", "#34D399"]
  };

  const funnelSeries = [{
    name: "Users",
    data: [data.total_mutual, data.chat_started, data.contact_exchanged]
  }];

  return (
    <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
      <div className="mb-6 flex items-center justify-between">
        <h4 className="text-xl font-bold text-dark dark:text-white">
          💖 Success Story Pipeline
        </h4>
        <div className="text-right">
             <p className="text-xs text-dark-5">Avg. Engagement</p>
             <p className="text-xl font-bold text-dark dark:text-white">
                {parseFloat((Number(data.avg_messages) || 0).toFixed(1))} msgs/match
             </p>
        </div>
      </div>

      <div className="h-[350px]">
        <Chart
          options={funnelOptions}
          series={funnelSeries}
          type="bar"
          height={350}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-stroke p-4 rounded-xl dark:border-strokedark">
              <p className="text-sm text-dark-5 mb-1">Chat Adoption Rate</p>
              <div className="flex items-end gap-2">
                  <h3 className="text-2xl font-bold">
                    {Math.round((data.chat_started / (data.total_mutual || 1)) * 100)}%
                  </h3>
                  <span className="text-xs text-green-500 mb-1">Matches that talk</span>
              </div>
          </div>
          <div className="border border-stroke p-4 rounded-xl dark:border-strokedark">
              <p className="text-sm text-dark-5 mb-1">Final Success Rate</p>
              <div className="flex items-end gap-2">
                  <h3 className="text-2xl font-bold">
                    {Math.round((data.contact_exchanged / (data.total_mutual || 1)) * 100)}%
                  </h3>
                  <span className="text-xs text-blue-500 mb-1">Contact exchanged</span>
              </div>
          </div>
      </div>
    </div>
  );
}
