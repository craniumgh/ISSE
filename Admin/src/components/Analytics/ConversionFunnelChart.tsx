"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, FunnelStep } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function ConversionFunnelChart() {
  const [data, setData] = useState<FunnelStep[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getFunnel();
      if (response.success) {
        setData(response.data || []);
      }
    } catch (error) {
      console.error("Error fetching funnel data:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const chartOptions: ApexOptions = {
    chart: {
      type: "bar",
      height: 350,
      fontFamily: "Satoshi, sans-serif",
      toolbar: {
        show: false,
      },
    },
    plotOptions: {
      bar: {
        borderRadius: 4,
        horizontal: true,
        barHeight: "80%",
        isFunnel: true,
      },
    },
    dataLabels: {
      enabled: true,
      formatter: function (val, opt) {
        return opt.w.globals.labels[opt.dataPointIndex] + ": " + val;
      },
      dropShadow: {
        enabled: true,
      },
    },
    title: {
      text: "User Journey Funnel",
      align: "center",
      style: {
        fontSize: "16px",
        fontWeight: "bold",
      },
    },
    xaxis: {
      categories: data.map((d) => d.step),
    },
    legend: {
      show: false,
    },
    colors: ["#5750F1"],
  };

  const series = [
    {
      name: "Users",
      data: data.map((d) => d.count),
    },
  ];

  return (
    <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card h-full">
      <div className="flex items-center justify-between mb-6">
        <h4 className="text-xl font-bold text-dark dark:text-white">
          🌪️ Conversion Funnel
        </h4>
      </div>

      {loading ? (
        <div className="flex h-[400px] items-center justify-center">
          <p>Loading funnel analytics...</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="h-[400px]">
            <Chart
              options={chartOptions}
              series={series}
              type="bar"
              height={400}
              width={"100%"}
            />
          </div>

          {/* Table representation for drop-off rates */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full table-auto">
              <thead>
                <tr className="bg-gray-2 text-left dark:bg-dark-2">
                  <th className="px-4 py-2 font-medium text-dark dark:text-white">Stage</th>
                  <th className="px-4 py-2 font-medium text-dark dark:text-white text-center">Count</th>
                  <th className="px-4 py-2 font-medium text-dark dark:text-white text-right">Conversion %</th>
                </tr>
              </thead>
              <tbody>
                {data.map((item, index) => {
                  const prevCount = index > 0 ? data[index - 1].count : item.count;
                  const conversion = ((item.count / prevCount) * 100).toFixed(1);
                  const totalConversion = ((item.count / (data[0]?.count || 1)) * 100).toFixed(1);

                  return (
                    <tr key={index} className="border-b border-stroke dark:border-strokedark">
                      <td className="px-4 py-2 text-sm">{item.step}</td>
                      <td className="px-4 py-2 text-center text-sm">{item.count.toLocaleString()}</td>
                      <td className="px-4 py-2 text-right text-sm">
                        <span className="font-semibold text-primary">{conversion}%</span>
                        <span className="ml-2 text-xs text-dark-5">({totalConversion}% of total)</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
