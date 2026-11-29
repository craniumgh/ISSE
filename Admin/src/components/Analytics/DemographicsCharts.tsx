"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, Demographics } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function DemographicsCharts() {
  const [data, setData] = useState<Demographics | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getDemographics();
      if (response.success) {
        setData(response.data || null);
      }
    } catch (error) {
      console.error("Error fetching demographics data:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const genderChartOptions: ApexOptions = {
    chart: {
      type: "donut",
      fontFamily: "Satoshi, sans-serif",
    },
    colors: ["#5750F1", "#0ABEF9", "#F0950C"],
    labels: data?.gender.map((g) => g.gender) || [],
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
    responsive: [
      {
        breakpoint: 2600,
        options: {
          chart: {
            width: 380,
          },
        },
      },
      {
        breakpoint: 640,
        options: {
          chart: {
            width: "100%",
          },
        },
      },
    ],
  };

  const cityChartOptions: ApexOptions = {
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
        horizontal: false,
        columnWidth: "55%",
        borderRadius: 4,
      },
    },
    dataLabels: {
      enabled: false,
    },
    stroke: {
      show: true,
      width: 2,
      colors: ["transparent"],
    },
    xaxis: {
      categories: data?.cities.map((c) => c.city) || [],
    },
    fill: {
      opacity: 1,
      colors: ["#5750F1"],
    },
    tooltip: {
      y: {
        formatter: function (val) {
          return val + " users";
        },
      },
    },
  };

  const genderSeries = data?.gender.map((g) => g.count) || [];
  const citySeries = [
    {
      name: "Users",
      data: data?.cities.map((c) => c.count) || [],
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {/* Gender Chart */}
      <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
        <h4 className="mb-6 text-xl font-bold text-dark dark:text-white">
          👫 Gender Distribution
        </h4>
        {loading ? (
          <div className="flex h-[350px] items-center justify-center">
            <p>Loading gender data...</p>
          </div>
        ) : (
          <div className="flex h-[350px] items-center justify-center">
            <Chart
              options={genderChartOptions}
              series={genderSeries}
              type="donut"
              width={380}
            />
          </div>
        )}
      </div>

      {/* City Chart */}
      <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
        <h4 className="mb-6 text-xl font-bold text-dark dark:text-white">
          🏙️ Top Cities (By Interest)
        </h4>
        {loading ? (
          <div className="flex h-[350px] items-center justify-center">
            <p>Loading city data...</p>
          </div>
        ) : (
          <div className="flex h-[350px] items-center justify-center">
            <Chart
              options={cityChartOptions}
              series={citySeries}
              type="bar"
              height={350}
              width={"100%"}
            />
          </div>
        )}
      </div>
    </div>
  );
}
