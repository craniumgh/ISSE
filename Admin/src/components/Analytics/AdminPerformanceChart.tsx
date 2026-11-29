"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, AdminPerformance } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function AdminPerformanceChart() {
  const [data, setData] = useState<AdminPerformance | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getAdminPerformance();
      if (response.success && response.data) {
        setData(response.data);
      }
    } catch (error) {
      console.error("Error fetching admin performance:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading || !data) {
    return <div className="h-[400px] flex items-center justify-center bg-white rounded-[10px]">Analyzing staff performance...</div>;
  }

  const approvalSeries = [{
    name: "Profiles Approved",
    data: data.approvals.map(a => a.approval_count)
  }];

  const approvalOptions: ApexOptions = {
    chart: { type: "bar", toolbar: { show: false } },
    plotOptions: { bar: { columnWidth: "45%", borderRadius: 4 } },
    xaxis: {
      categories: data.approvals.map(a => a.admin_name || "Unknown"),
      title: { text: "Admin Name" }
    },
    title: { text: "Approval Volume (Last 30 Days)" },
    colors: ["#5750F1"]
  };

  const tatSeries = [{
    name: "Avg TAT (Hours)",
    data: data.docTats.map(t => {
      const val = Number(t.avg_tat_hours) || 0;
      return parseFloat(val.toFixed(1));
    })
  }];

  const tatOptions: ApexOptions = {
    chart: { type: "bar", toolbar: { show: false } },
    plotOptions: { bar: { horizontal: true, borderRadius: 4 } },
    xaxis: {
      categories: data.docTats.map(t => t.admin_name || "Unknown"),
    },
    title: { text: "Verification TAT (Lower is Better)" },
    colors: ["#F97316"]
  };

  return (
    <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
      <div className="mb-6 flex items-center justify-between">
        <h4 className="text-xl font-bold text-dark dark:text-white">
          👨‍💼 Admin Performance Tracking
        </h4>
        <span className="text-sm text-dark-5">Efficiency Audit</span>
      </div>

      <div className="grid grid-cols-12 gap-8">
        {/* Approvals */}
        <div className="col-span-12 lg:col-span-6">
           <Chart
              options={approvalOptions}
              series={approvalSeries}
              type="bar"
              height={300}
           />
        </div>

        {/* TAT */}
        <div className="col-span-12 lg:col-span-6">
           <Chart
              options={tatOptions}
              series={tatSeries}
              type="bar"
              height={300}
           />
        </div>

        {/* Manual matches Table / Grid */}
        <div className="col-span-12 mt-6">
            <h5 className="font-bold mb-4">Manual Match Effectiveness</h5>
            <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr className="border-b border-stroke dark:border-strokedark">
                            <th className="py-3 px-4 font-semibold text-dark dark:text-white">Admin Name</th>
                            <th className="py-3 px-4 font-semibold text-dark dark:text-white">Matches Created</th>
                            <th className="py-3 px-4 font-semibold text-dark dark:text-white">Accepted</th>
                            <th className="py-3 px-4 font-semibold text-dark dark:text-white">Success Rate</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.manualMatches.map((m, idx) => (
                            <tr key={idx} className="border-b border-stroke dark:border-strokedark hover:bg-gray-50 dark:hover:bg-dark-3">
                                <td className="py-3 px-4">{m.admin_name || "System"}</td>
                                <td className="py-3 px-4 font-bold">{m.total_matches}</td>
                                <td className="py-3 px-4 text-green-500 font-bold">{m.accepted_matches}</td>
                                <td className="py-3 px-4">
                                    <span className={`px-2 py-1 rounded text-xs ${
                                        (m.accepted_matches / (m.total_matches || 1)) > 0.5 ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'
                                    }`}>
                                        {Math.round((m.accepted_matches / (m.total_matches || 1)) * 100)}%
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
      </div>
    </div>
  );
}
