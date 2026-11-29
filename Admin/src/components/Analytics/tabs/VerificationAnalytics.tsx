"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { analyticsService, VerificationAnalytics as VerificationData, API_CONFIG } from "@/services/api";
import GuruTip from "../GuruTip";
import { FaFingerprint, FaFaceSmile, FaCircleCheck, FaWallet, FaArrowRight } from "react-icons/fa6";
import Image from "next/image";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function VerificationAnalytics() {
  const [data, setData] = useState<VerificationData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getVerificationExpenses();
      if (response.success) {
        setData(response.data || null);
      }
    } catch (error) {
      console.error("Error fetching verification analytics:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading) return <div className="h-[400px] flex items-center justify-center animate-pulse text-dark-4">Analyzing Verification Expenses...</div>;

  const stats = [
    {
      label: "Total Expense",
      value: `₹${data?.summary.total_expense || 0}`,
      icon: <FaWallet />,
      color: "bg-blue-600",
      detail: `${data?.summary.total_attempts || 0} Attempts`
    },
    {
      label: "Aadhaar Expense",
      value: `₹${data?.summary.aadhaar_expense || 0}`,
      icon: <FaFingerprint />,
      color: "bg-purple-600",
      detail: `${data?.summary.aadhaar_attempts || 0} Hits @ ₹2`
    },
    {
      label: "Selfie Expense",
      value: `₹${data?.summary.selfie_expense || 0}`,
      icon: <FaFaceSmile />,
      color: "bg-pink-600",
      detail: `${data?.summary.selfie_attempts || 0} Hits @ ₹3`
    },
    {
      label: "Success Rate",
      value: data?.summary.total_attempts ? `${Math.round((data.summary.success_count / data.summary.total_attempts) * 100)}%` : '0%',
      icon: <FaCircleCheck />,
      color: "bg-green-600",
      detail: `${data?.summary.success_count || 0} Passed`
    }
  ];

  const trendOptions: any = {
    chart: {
      type: 'area',
      height: 350,
      toolbar: { show: false },
      fontFamily: 'Satoshi, sans-serif',
    },
    colors: ['#3C50E0'],
    stroke: { curve: 'smooth', width: 3 },
    fill: {
      type: 'gradient',
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.45,
        opacityTo: 0.05,
        stops: [20, 100]
      }
    },
    xaxis: {
      categories: data?.trend.map(t => new Date(t.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })),
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: {
        title: { text: 'Expense Amount (INR)' }
    },
    tooltip: { x: { format: 'dd MMM' } },
    dataLabels: { enabled: false },
    grid: {
        borderColor: '#f1f1f1',
        strokeDashArray: 5,
    }
  };

  const trendSeries = [
    {
      name: 'Daily Expense',
      data: data?.trend.map(t => t.expense) || []
    }
  ];

  return (
    <div className="animate-fadeIn space-y-8">
      <GuruTip 
         type="warning"
         title="Verification Cost Optimization"
         content="Aadhaar verification costs ₹2/attempt and Selfie costs ₹3/attempt. High failure rates increase costs without user conversion. Current failure rate is substantial—consider adding pre-verification checks."
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat, idx) => (
          <div key={idx} className="rounded-2xl bg-white p-6 shadow-sm border border-stroke dark:bg-gray-dark dark:border-strokedark">
            <div className="flex items-center justify-between mb-4">
              <div className={`p-3 rounded-xl text-white ${stat.color} shadow-lg shadow-current/20`}>
                {stat.icon}
              </div>
              <span className="text-xs font-bold text-dark-5 bg-gray-100 dark:bg-dark-3 px-2 py-1 rounded-lg">
                {stat.detail}
              </span>
            </div>
            <div>
              <p className="text-sm font-medium text-dark-4 dark:text-dark-6">{stat.label}</p>
              <h3 className="text-2xl font-bold text-dark dark:text-white mt-1">{stat.value}</h3>
            </div>
          </div>
        ))}
      </div>

      {/* Full Width Trend Chart */}
      <div className="rounded-2xl bg-white p-8 shadow-sm border border-stroke dark:bg-gray-dark dark:border-strokedark">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-xl font-bold text-dark dark:text-white">Expense Trend</h3>
            <p className="text-sm text-dark-4 mt-1">Daily billing fluctuations for last 30 days</p>
          </div>
          <div className="flex items-center gap-2">
              <span className="flex h-3 w-3 rounded-full bg-blue-600"></span>
              <span className="text-sm font-medium text-dark-4 dark:text-dark-6">API Burn Rate</span>
          </div>
        </div>
        <Chart options={trendOptions} series={trendSeries} type="area" height={400} />
      </div>

      {/* User Ranking - Now Full Width and at Bottom */}
      <div className="rounded-2xl bg-white p-8 shadow-sm border border-stroke dark:bg-gray-dark dark:border-strokedark overflow-hidden">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className="text-xl font-bold text-dark dark:text-white">High Usage Efficiency Report</h3>
            <p className="text-sm text-dark-4 mt-1">Top users by verification attempt volume and associated costs</p>
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-stroke dark:border-strokedark pb-4">
                <th className="pb-4 font-bold text-dark-4 text-xs uppercase tracking-wider">User Profile</th>
                <th className="pb-4 font-bold text-dark-4 text-xs uppercase tracking-wider">Identity Details</th>
                <th className="pb-4 font-bold text-dark-4 text-xs uppercase tracking-wider">Attempts</th>
                <th className="pb-4 font-bold text-dark-4 text-xs uppercase tracking-wider">Total Expense</th>
                <th className="pb-4 font-bold text-dark-4 text-xs uppercase tracking-wider text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stroke dark:divide-strokedark">
              {data?.userRanking.map((user, idx) => (
                <tr key={idx} className="group hover:bg-gray-50/50 dark:hover:bg-dark-3/50 transition-colors">
                  <td className="py-4">
                    <div className="flex items-center gap-4">
                      <div className="relative h-12 w-12 rounded-full overflow-hidden border-2 border-primary/10 group-hover:border-primary transition-colors">
                        {user.primary_photo ? (
                          <img 
                            src={user.primary_photo.startsWith('http') ? user.primary_photo : `${API_CONFIG.BASE_URL}/${user.primary_photo}`} 
                            alt={user.full_name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-primary text-white font-bold text-lg capitalize">
                            {user.full_name?.charAt(0) || user.email?.charAt(0) || 'U'}
                          </div>
                        )}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-dark dark:text-white">{user.full_name || 'Anonymous User'}</h4>
                        <p className="text-xs text-dark-4 dark:text-dark-6">ID: #{user.user_id}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 text-sm text-dark-4 dark:text-dark-6">
                    {user.email}
                  </td>
                  <td className="py-4">
                    <span className="px-3 py-1 rounded-full bg-red-50 dark:bg-red-900/10 text-red-600 text-xs font-bold">
                      {user.attempts} Hits
                    </span>
                  </td>
                  <td className="py-4">
                    <span className="text-sm font-bold text-dark dark:text-white">₹{user.expense}</span>
                  </td>
                  <td className="py-4 text-right">
                    <Link 
                      href={`/admin/users/${user.user_id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                    >
                      View Profile <FaArrowRight />
                    </Link>
                  </td>
                </tr>
              ))}
              {(!data?.userRanking || data.userRanking.length === 0) && (
                <tr>
                  <td colSpan={5} className="py-20 text-center text-dark-4 italic">No high usage data available yet. Records appear upon verification requests.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Client Note Section */}
      <div className="rounded-2xl bg-indigo-50 dark:bg-indigo-900/20 p-8 border border-indigo-100 dark:border-indigo-800/30">
        <h3 className="flex items-center gap-2 text-indigo-900 dark:text-indigo-400 font-bold mb-4">
          <span className="text-xl">📝</span> Performance & Billing Note
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-sm leading-relaxed text-indigo-800/80 dark:text-indigo-400/80">
          <div>
            <p className="mb-4"><strong>API Costing Model:</strong></p>
            <ul className="list-disc pl-5 space-y-2">
              <li>Aadhaar OTP Verification: <span className="font-bold text-indigo-900 dark:text-indigo-300">₹2.00</span> per attempt.</li>
              <li>Selfie Liveness & Match: <span className="font-bold text-indigo-900 dark:text-indigo-300">₹3.00</span> per attempt.</li>
              <li>Face Matching (Aadhaar vs Selfie): <span className="font-bold text-indigo-900 dark:text-indigo-300">₹3.00</span> per attempt.</li>
            </ul>
          </div>
          <div>
            <p className="mb-4"><strong>Strategic Insight:</strong></p>
            <p>Verification attempts are billed by the provider (IDfy) upon target hit. Frequent failures by same users might indicate malicious bot activity or poor lighting conditions in the app. Consider implementing a local face-detection check before hitting the API to save costs.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
