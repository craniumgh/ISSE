"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, VerificationTAT } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function VerificationTATChart() {
  const [data, setData] = useState<VerificationTAT | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getTAT();
      if (response.success && response.data) {
        setData(response.data);
      }
    } catch (error) {
      console.error("Error fetching TAT data:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading || !data) {
    return <div className="h-[350px] flex items-center justify-center bg-white rounded-[10px]">Calculating Verification TAT...</div>;
  }

  const series = [{
    name: "Avg Hours",
    data: data.docs.map(d => {
      const val = Number(d.avg_hours) || 0;
      return parseFloat(val.toFixed(1));
    })
  }];

  const options: ApexOptions = {
    chart: { type: "bar", toolbar: { show: false } },
    plotOptions: { bar: { columnWidth: "50%", borderRadius: 6, distributed: true } },
    xaxis: {
      categories: data.docs.map(d => d.document_type.toUpperCase()),
      title: { text: "Document Type" }
    },
    yaxis: {
      title: { text: "Hours to Verify" }
    },
    title: { text: "Turnaround Time by Document Type", align: "left" },
    colors: ["#5750F1", "#00E396", "#FEB019", "#FF4560", "#775DD0"],
    legend: { show: false }
  };

  return (
    <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
      <div className="mb-6 flex items-center justify-between border-b border-stroke pb-4 dark:border-strokedark">
        <div>
          <h4 className="text-xl font-bold text-dark dark:text-white">
            ⏱️ Verification TAT Analysis
          </h4>
          <p className="text-sm text-dark-5">Granular performance by asset type</p>
        </div>
        <div className="text-right">
           <p className="text-xs text-dark-5">Profile Approval TAT</p>
           <p className="text-2xl font-bold text-dark dark:text-white">
              {parseFloat((Number(data.profile_avg) || 0).toFixed(1))}h
           </p>
        </div>
      </div>

      <div className="h-[300px]">
        <Chart
          options={options}
          series={series}
          type="bar"
          height={300}
        />
      </div>

      <div className="mt-6 flex items-center gap-4 bg-orange-50 p-4 rounded-lg dark:bg-orange-950/20">
         <span className="text-2xl">⚡</span>
         <div className="text-sm">
            <p className="font-bold text-orange-800 dark:text-orange-300">Observation:</p>
            <p className="text-orange-700 dark:text-orange-400">
               {data.docs.sort((a,b) => b.avg_hours - a.avg_hours)[0]?.document_type.toUpperCase()} takes the longest to verify. Consider automating this step or assigning more moderators here.
            </p>
         </div>
      </div>
    </div>
  );
}
