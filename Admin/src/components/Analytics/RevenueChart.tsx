"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, RevenueStat } from "@/services/api";
import { useTheme } from "next-themes";
import flatpickr from "flatpickr";
import "flatpickr/dist/flatpickr.css";
import dayjs from "dayjs";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function RevenueChart() {
  const [interval, setInterval] = useState<"daily" | "weekly" | "monthly">("daily");
  const [data, setData] = useState<RevenueStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const { theme } = useTheme();

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getRevenue(interval, startDate, endDate);
      if (response.success) {
        setData(response.data || []);
      }
    } catch (error) {
      console.error("Error fetching revenue data:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [interval, startDate, endDate]);

  useEffect(() => {
    const calendar = flatpickr("#dateRange", {
      mode: "range",
      dateFormat: "Y-m-d",
      onChange: (selectedDates) => {
        if (selectedDates.length === 2) {
          const start = selectedDates[0].toISOString().split("T")[0];
          const end = selectedDates[1].toISOString().split("T")[0];
          setStartDate(start);
          setEndDate(end);
        }
      },
    });
    return () => {
      if (calendar) {
        if (Array.isArray(calendar)) {
          calendar.forEach(inst => inst.destroy());
        } else {
          calendar.destroy();
        }
      }
    };
  }, []);

  const chartOptions: ApexOptions = {
    legend: {
      show: true,
      position: "top",
      horizontalAlign: "left",
    },
    colors: ["#5750F1", "#0ABEF9"],
    chart: {
      fontFamily: "Satoshi, sans-serif",
      height: 335,
      type: "area",
      dropShadow: {
        enabled: true,
        color: "#6233102d",
        top: 10,
        blur: 4,
        left: 0,
        opacity: 0.1,
      },
      toolbar: {
        show: false,
      },
    },
    responsive: [
      {
        breakpoint: 1024,
        options: {
          chart: {
            height: 300,
          },
        },
      },
      {
        breakpoint: 1366,
        options: {
          chart: {
            height: 350,
          },
        },
      },
    ],
    stroke: {
      width: [2, 2],
      curve: "smooth",
    },
    grid: {
      xaxis: {
        lines: {
          show: true,
        },
      },
      yaxis: {
        lines: {
          show: true,
        },
      },
    },
    dataLabels: {
      enabled: false,
    },
    markers: {
      size: 4,
      colors: "#fff",
      strokeColors: ["#5750F1", "#0ABEF9"],
      strokeWidth: 3,
      strokeOpacity: 0.9,
      strokeDashArray: 0,
      fillOpacity: 1,
      discrete: [],
      hover: {
        size: undefined,
        sizeOffset: 5,
      },
    },
    xaxis: {
      type: "category",
      categories: data.map((item) => {
        if (interval === "daily") return dayjs(item.label).format("DD MMM");
        if (interval === "weekly") return "Wk of " + dayjs(item.label).format("DD MMM");
        if (interval === "monthly") return dayjs(item.label).format("MMM YYYY");
        return item.label;
      }),
      axisBorder: {
        show: false,
      },
      axisTicks: {
        show: false,
      },
      labels: {
        rotate: -45,
        rotateAlways: false,
        hideOverlappingLabels: true,
        style: {
          fontSize: "12px",
          fontWeight: 400,
        },
      },
    },
    yaxis: {
      title: {
        style: {
          fontSize: "0px",
        },
      },
      min: 0,
    },
    tooltip: {
      theme: theme === "dark" ? "dark" : "light",
      y: {
        formatter: (val, { seriesIndex }) => {
          if (seriesIndex === 0) return "₹" + val.toLocaleString();
          return val.toString();
        },
      },
    },
  };

  const series = [
    {
      name: "Revenue",
      data: data.map((item) => item.revenue),
    },
    {
      name: "Subscriptions",
      data: data.map((item) => item.subscription_count),
    },
  ];

  return (
    <div className="rounded-[10px] bg-white px-7.5 pb-6 pt-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
      <div className="mb-3.5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h4 className="text-xl font-bold text-dark dark:text-white">
            💰 Revenue Analysis
          </h4>
        </div>
        <div className="flex items-center gap-4">
          <input
            id="dateRange"
            type="text"
            placeholder="Select Date Range"
            className="rounded border border-stroke bg-transparent px-4 py-2 outline-none focus:border-primary dark:border-strokedark dark:bg-dark-2"
          />
          <div className="inline-flex items-center rounded-lg bg-gray-2 p-1.5 dark:bg-dark-2">
            <button
              onClick={() => setInterval("daily")}
              className={`rounded px-3 py-1 text-xs font-medium ${
                interval === "daily"
                  ? "bg-white text-primary shadow-2 dark:bg-dark-3 dark:text-white"
                  : "text-dark-4 hover:bg-white hover:text-primary hover:shadow-2 dark:text-dark-6 dark:hover:bg-dark-3"
              }`}
            >
              Daily
            </button>
            <button
              onClick={() => setInterval("weekly")}
              className={`rounded px-3 py-1 text-xs font-medium ${
                interval === "weekly"
                  ? "bg-white text-primary shadow-2 dark:bg-dark-3 dark:text-white"
                  : "text-dark-4 hover:bg-white hover:text-primary hover:shadow-2 dark:text-dark-6 dark:hover:bg-dark-3"
              }`}
            >
              Weekly
            </button>
            <button
              onClick={() => setInterval("monthly")}
              className={`rounded px-3 py-1 text-xs font-medium ${
                interval === "monthly"
                  ? "bg-white text-primary shadow-2 dark:bg-dark-3 dark:text-white"
                  : "text-dark-4 hover:bg-white hover:text-primary hover:shadow-2 dark:text-dark-6 dark:hover:bg-dark-3"
              }`}
            >
              Monthly
            </button>
          </div>
        </div>
      </div>

      <div>
        <div id="revenueChart" className="-ml-5">
          {loading ? (
            <div className="flex h-[350px] items-center justify-center">
              <p>Loading analytics...</p>
            </div>
          ) : data.length > 0 ? (
            <Chart
              options={chartOptions}
              series={series}
              type="area"
              height={350}
              width={"100%"}
            />
          ) : (
            <div className="flex h-[350px] items-center justify-center">
              <p className="text-dark-4 dark:text-dark-6">No data found for the selected period.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
