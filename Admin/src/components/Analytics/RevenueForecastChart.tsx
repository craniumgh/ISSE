"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, RevenueForecast } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function RevenueForecastChart() {
  const [data, setData] = useState<RevenueForecast | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getForecast();
      if (response.success && response.data) {
        setData(response.data);
      }
    } catch (error) {
      console.error("Error fetching forecast data:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading || !data) {
    return <div className="h-[400px] flex items-center justify-center bg-white rounded-[10px]">Preparing financial forecast...</div>;
  }

  // Combine history and forecast for the chart
  const combinedMonths = [
    ...data.history.map(h => h.month),
    ...data.forecast.map(f => f.month)
  ];

  const series = [
    {
      name: "Actual Revenue",
      data: [
        ...data.history.map(h => h.revenue),
        ...new Array(data.forecast.length).fill(null)
      ]
    },
    {
      name: "Forecasted Revenue",
      data: [
        ...new Array(data.history.length - 1).fill(null),
        data.history[data.history.length - 1].revenue, // Connect with last actual
        ...data.forecast.map(f => parseFloat(f.revenue))
      ]
    }
  ];

  const chartOptions: ApexOptions = {
    chart: {
      type: "line",
      height: 350,
      zoom: { enabled: false },
      toolbar: { show: false }
    },
    stroke: {
      curve: "smooth",
      width: 3,
      dashArray: [0, 5] // Solid for actual, dashed for forecast
    },
    colors: ["#5750F1", "#00E396"],
    xaxis: {
      categories: combinedMonths,
      title: { text: "Month" }
    },
    yaxis: {
      title: { text: "Amount (₹)" },
      labels: {
        formatter: (val) => `₹${val.toLocaleString()}`
      }
    },
    tooltip: {
      y: {
        formatter: (val) => `₹${val.toLocaleString()}`
      }
    },
    markers: {
      size: 4
    },
    title: {
      text: "Revenue Trend & 3-Month Projection",
      align: "left"
    },
    legend: { position: "top" }
  };

  return (
    <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
      <div className="mb-6 flex items-center justify-between">
        <h4 className="text-xl font-bold text-dark dark:text-white">
          💰 Revenue Forecast
        </h4>
        <div className="flex gap-4">
           <div className="text-right">
              <p className="text-xs text-dark-5">Growth Rate</p>
              <p className={`text-sm font-bold ${parseFloat(data.metrics.growth_rate) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                {data.metrics.growth_rate} {parseFloat(data.metrics.growth_rate) >= 0 ? '↑' : '↓'}
              </p>
           </div>
           <div className="text-right">
              <p className="text-xs text-dark-5">Avg. Monthly</p>
              <p className="text-sm font-bold text-dark dark:text-white">₹{parseFloat(data.metrics.avg_monthly).toLocaleString()}</p>
           </div>
        </div>
      </div>

      <div className="h-[350px]">
        <Chart
          options={chartOptions}
          series={series}
          type="line"
          height={350}
        />
      </div>

      <div className="mt-4 p-4 bg-blue-50 border-l-4 border-blue-500 text-sm text-blue-800 dark:bg-blue-900/20 dark:text-blue-300">
        <p className="font-semibold mb-1">📈 Forecast Strategy:</p>
        <p>Based on your current <b>{data.metrics.growth_rate}</b> month-on-month growth, you are projected to reach <b>₹{parseFloat(data.forecast[2]?.revenue || '0').toLocaleString()}</b> in monthly revenue by <b>{data.forecast[2]?.month}</b>. Tip: Introduce festive offers to exceed this baseline!</p>
      </div>
    </div>
  );
}
