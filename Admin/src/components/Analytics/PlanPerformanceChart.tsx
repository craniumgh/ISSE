"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, PlanPerformance } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function PlanPerformanceChart() {
  const [data, setData] = useState<PlanPerformance[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getPlans();
      if (response.success) {
        setData(response.data || []);
      }
    } catch (error) {
      console.error("Error fetching plan data:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const chartOptions: ApexOptions = {
    chart: {
      fontFamily: "Satoshi, sans-serif",
      type: "bar",
      height: 335,
      toolbar: {
        show: false,
      },
    },
    plotOptions: {
      bar: {
        horizontal: true,
        borderRadius: 4,
        barHeight: "45%",
        distributed: true,
      },
    },
    colors: ["#5750F1", "#0ABEF9", "#F0950C", "#219653", "#EB5757"],
    dataLabels: {
      enabled: true,
      textAnchor: "start",
      style: {
        colors: ["#fff"],
      },
      formatter: function (val, opt) {
        return opt.w.globals.labels[opt.dataPointIndex] + ": ₹" + val;
      },
      offsetX: 0,
      dropShadow: {
        enabled: true,
      },
    },
    xaxis: {
      categories: data.map((item) => item.plan_name),
    },
    yaxis: {
      labels: {
        show: false,
      },
    },
    title: {
      text: "Revenue by Plan",
      align: "center",
      style: {
        fontSize: "14px",
      },
    },
    grid: {
      xaxis: {
        lines: {
          show: true,
        },
      },
    },
    legend: {
      show: false,
    },
  };

  const series = [
    {
      name: "Total Revenue",
      data: data.map((item) => item.total_revenue),
    },
  ];

  return (
    <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card h-full">
      <h4 className="mb-6 text-xl font-bold text-dark dark:text-white">
        💎 Plan Performance
      </h4>

      {loading ? (
        <div className="flex h-[350px] items-center justify-center">
          <p>Loading plans analytics...</p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div id="planPerformanceChart">
            <Chart
              options={chartOptions}
              series={series}
              type="bar"
              height={350}
            />
          </div>

          <div className="mt-4">
            <div className="max-w-full overflow-x-auto rounded-lg border border-stroke dark:border-strokedark">
              <table className="w-full table-auto">
                <thead>
                  <tr className="bg-gray-2 text-left dark:bg-dark-2">
                    <th className="px-4 py-2 font-medium text-dark dark:text-white">Plan</th>
                    <th className="px-4 py-2 font-medium text-dark dark:text-white text-center">Subs</th>
                    <th className="px-4 py-2 font-medium text-dark dark:text-white text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((item, key) => (
                    <tr key={key} className={key === data.length - 1 ? "" : "border-b border-stroke dark:border-strokedark"}>
                      <td className="px-4 py-2 text-sm">{item.plan_name}</td>
                      <td className="px-4 py-2 text-center text-sm">{item.total_subscriptions}</td>
                      <td className="px-4 py-2 text-right text-sm font-semibold">₹{item.total_revenue?.toLocaleString() || 0}</td>
                    </tr>
                  ))}
                  {data.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-4 py-4 text-center text-sm text-dark-5">No subscription data found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
