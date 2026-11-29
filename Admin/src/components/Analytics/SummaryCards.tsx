"use client";

import React, { useEffect, useState } from "react";
import { analyticsService, DashboardSummary } from "@/services/api";
import { FaUsers, FaArrowTrendUp, FaMoneyBillTrendUp, FaBolt } from "react-icons/fa6";

export default function SummaryCards() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getSummary();
      if (response.success) {
        setData(response.data || null);
      }
    } catch (error) {
      console.error("Error fetching summary data:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const stats = [
    {
      label: "Total Users",
      value: data?.total_users || 0,
      icon: <FaUsers className="text-xl" />,
      color: "bg-[#5750F1]",
    },
    {
      label: "Approved & Active",
      value: data?.active_users || 0,
      icon: <FaBolt className="text-xl" />,
      color: "bg-[#0ABEF9]",
    },
    {
      label: "Total Revenue",
      value: "₹" + (data?.total_revenue?.toLocaleString() || 0),
      icon: <FaMoneyBillTrendUp className="text-xl" />,
      color: "bg-[#F0950C]",
    },
    {
      label: "Recent Subscriptions (24h)",
      value: data?.subscriptions_last_24h || 0,
      icon: <FaArrowTrendUp className="text-xl" />,
      color: "bg-[#219653]",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6 xl:grid-cols-4 2xl:gap-7.5 mb-6">
      {stats.map((item, key) => (
        <div
          key={key}
          className="rounded-[10px] bg-white p-6 shadow-1 dark:bg-gray-dark dark:shadow-card"
        >
          <div className="flex items-center justify-between">
            <div>
              <span className="mb-2 block text-sm font-medium text-dark-4 dark:text-dark-6">
                {item.label}
              </span>
              <h3 className="text-2xl font-bold text-dark dark:text-white">
                {item.value}
              </h3>
            </div>
            <div className={`flex h-12 w-12 items-center justify-center rounded-full text-white ${item.color}`}>
              {item.icon}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
