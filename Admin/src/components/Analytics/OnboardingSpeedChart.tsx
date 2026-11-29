"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, OnboardingSpeed } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function OnboardingSpeedChart() {
  const [data, setData] = useState<OnboardingSpeed | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getOnboardingSpeed();
      if (response.success && response.data) {
        setData(response.data);
      }
    } catch (error) {
      console.error("Error fetching onboarding speed:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading || !data) {
    return <div className="h-[350px] flex items-center justify-center bg-white rounded-[10px]">Analyzing onboarding journey velocity...</div>;
  }

  // Sort milestones correctly
  const order = ['profile_updated', 'photos_uploaded', 'document_uploaded'];
  const sortedMilestones = [...data.milestones].sort((a,b) => order.indexOf(a.activity_type) - order.indexOf(b.activity_type));

  const series = [{
    name: "Avg Hours from Registration",
    data: sortedMilestones.map(m => parseFloat((Number(m.avg_hours_from_reg) || 0).toFixed(1)))
  }];

  const options: ApexOptions = {
    chart: { type: "line", toolbar: { show: false } },
    stroke: { curve: "stepline", width: 4 },
    markers: { size: 6 },
    xaxis: {
      categories: sortedMilestones.map(m => m.activity_type.replace('_', ' ').toUpperCase()),
      title: { text: "Milestone" }
    },
    yaxis: {
      title: { text: "Hours" }
    },
    title: { text: "Onboarding Milestone Velocity", align: "left" },
    colors: ["#5750F1"],
    grid: { borderColor: "#f1f1f1" }
  };

  return (
    <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
      <div className="mb-6 flex items-center justify-between border-b border-stroke pb-4 dark:border-strokedark">
        <div>
          <h4 className="text-xl font-bold text-dark dark:text-white">
            🚀 Onboarding Speed Control
          </h4>
          <p className="text-sm text-dark-5">Time to Journey Completion</p>
        </div>
        <div className="text-right">
           <p className="text-xs text-dark-5">Total Avg. Approval TAT</p>
           <p className="text-2xl font-bold text-primary">
              {parseFloat((Number(data.avg_total_hours) || 0).toFixed(1))}h
           </p>
        </div>
      </div>

      <div className="h-[300px]">
        <Chart
          options={options}
          series={series}
          type="line"
          height={300}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gray-50 p-4 rounded-lg dark:bg-dark-3">
              <p className="text-xs text-dark-5">Quickest Step</p>
              <p className="font-bold text-green-500">
                {sortedMilestones[0]?.activity_type.replace('_', ' ')}
              </p>
          </div>
          <div className="bg-gray-50 p-4 rounded-lg dark:bg-dark-3">
              <p className="text-xs text-dark-5">Biggest Bottleneck</p>
              <p className="font-bold text-red-500">
                {sortedMilestones.length > 1 ? 'Photos to Documents' : 'Wait Time'}
              </p>
          </div>
          <div className="bg-gray-50 p-4 rounded-lg dark:bg-dark-3">
              <p className="text-xs text-dark-5">Ideal Target</p>
              <p className="font-bold text-blue-500">{"< 24 Hours"}</p>
          </div>
      </div>
    </div>
  );
}
