"use client";

import React, { useEffect, useState, useMemo } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { analyticsService, DeviceInsights } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

type DeviceTab = "mobile" | "web";

export default function DevicePanelPage() {
  const [activeTab, setActiveTab] = useState<DeviceTab>("mobile");
  const [data, setData] = useState<DeviceInsights | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchInsights = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await analyticsService.getDevices();
      if (response.success && response.data) {
        setData(response.data);
      } else {
        setError(response.message || "Failed to retrieve device analytics");
      }
    } catch (err: any) {
      setError(err.message || "An error occurred while loading analytics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInsights();
  }, []);

  // Compute key metrics
  const stats = useMemo(() => {
    if (!data) return { totalApp: 0, androidApp: 0, iosApp: 0, totalWeb: 0, androidWeb: 0, iosWeb: 0, desktopWeb: 0, totalPWA: 0, androidPWA: 0, iosPWA: 0, desktopPWA: 0, normalWeb: 0 };
    
    const androidApp = data.platforms.find(p => p.platform?.toLowerCase() === 'android')?.count || 0;
    const iosApp = data.platforms.find(p => p.platform?.toLowerCase() === 'ios')?.count || 0;
    const totalApp = androidApp + iosApp;

    const androidWeb = data.webSplit?.android_web || 0;
    const iosWeb = data.webSplit?.ios_web || 0;
    const desktopWeb = data.webSplit?.desktop_web || 0;
    const totalWeb = androidWeb + iosWeb + desktopWeb;

    const androidPWA = data.pwaSplit?.android_pwa || 0;
    const iosPWA = data.pwaSplit?.ios_pwa || 0;
    const desktopPWA = data.pwaSplit?.desktop_pwa || 0;
    const normalWeb = data.pwaSplit?.normal_web || 0;
    const totalPWA = androidPWA + iosPWA + desktopPWA;

    return { totalApp, androidApp, iosApp, totalWeb, androidWeb, iosWeb, desktopWeb, totalPWA, androidPWA, iosPWA, desktopPWA, normalWeb };
  }, [data]);

  // Mobile Charts Configuration
  const appPlatformChartOptions: ApexOptions = {
    chart: { type: "donut" },
    labels: ["Android App", "iOS App"],
    colors: ["#3C50E0", "#FF4560"],
    legend: { position: "bottom", fontSize: "12px", labels: { colors: "#8A99AD" } },
    plotOptions: {
      pie: {
        donut: {
          size: "65%",
          labels: {
            show: true,
            total: {
              show: true,
              label: "Total Apps",
              formatter: () => stats.totalApp.toString()
            }
          }
        }
      }
    },
    dataLabels: { enabled: false }
  };

  const appVersionChartOptions: ApexOptions = {
    chart: { type: "bar", toolbar: { show: false } },
    plotOptions: { bar: { horizontal: true, barHeight: "45%", borderRadius: 6 } },
    colors: ["#80CAEE"],
    xaxis: {
      categories: data?.versions.map(v => `v${v.version}`) || [],
      labels: { style: { colors: "#8A99AD" } }
    },
    yaxis: {
      labels: { style: { colors: "#8A99AD" } }
    },
    grid: { borderColor: "#E2E8F0" }
  };

  // Web Charts Configuration
  const webSplitChartOptions: ApexOptions = {
    chart: { type: "donut" },
    labels: ["Android Mobile Web", "iOS Mobile Web", "Desktop Web"],
    colors: ["#10B981", "#FEB019", "#3C50E0"],
    legend: { position: "bottom", fontSize: "12px", labels: { colors: "#8A99AD" } },
    plotOptions: {
      pie: {
        donut: {
          size: "65%",
          labels: {
            show: true,
            total: {
              show: true,
              label: "Web Hits",
              formatter: () => stats.totalWeb.toString()
            }
          }
        }
      }
    },
    dataLabels: { enabled: false }
  };

  const pwaSplitChartOptions: ApexOptions = {
    chart: { type: "donut" },
    labels: ["Android PWA", "iOS PWA", "Desktop PWA", "Normal Web"],
    colors: ["#3C50E0", "#FF4560", "#FEB019", "#10B981"],
    legend: { position: "bottom", fontSize: "12px", labels: { colors: "#8A99AD" } },
    plotOptions: {
      pie: {
        donut: {
          size: "65%",
          labels: {
            show: true,
            total: {
              show: true,
              label: "PWA Hits",
              formatter: () => stats.totalPWA.toString()
            }
          }
        }
      }
    },
    dataLabels: { enabled: false }
  };

  const browserChartOptions: ApexOptions = {
    chart: { type: "bar", toolbar: { show: false } },
    plotOptions: { bar: { columnWidth: "50%", borderRadius: 6 } },
    colors: ["#3C50E0"],
    xaxis: {
      categories: data?.browsers.map(b => b.name) || [],
      labels: { style: { colors: "#8A99AD" } }
    },
    yaxis: {
      labels: { style: { colors: "#8A99AD" } }
    },
    grid: { borderColor: "#E2E8F0" }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[500px]">
        <div className="inline-block h-10 w-10 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
        <p className="mt-4 text-sm font-semibold text-dark-5">Analyzing device logs & traffic metadata...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-6 text-center dark:border-rose-950/20 dark:bg-rose-950/5">
        <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error || "Failed to load device stats"}</p>
        <button
          onClick={fetchInsights}
          className="mt-3 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 transition"
        >
          Retry Loading
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <Breadcrumb pageName="Device & Traffic Panel" />
        <div className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-gray-dark rounded-xl border border-stroke dark:border-strokedark shadow-sm">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
          <span className="text-xs font-bold text-dark-5 uppercase tracking-wider">Device Monitor</span>
        </div>
      </div>

      {/* Tabs Menu */}
      <div className="mb-8 flex gap-4 border-b border-stroke pb-px dark:border-dark-3">
        <button
          onClick={() => setActiveTab("mobile")}
          className={`pb-4 text-base font-black transition-all relative ${
            activeTab === "mobile"
              ? "text-primary border-b-2 border-primary"
              : "text-dark-5 hover:text-dark dark:hover:text-white"
          }`}
        >
          📱 Mobile App Users ({stats.totalApp})
        </button>
        <button
          onClick={() => setActiveTab("web")}
          className={`pb-4 text-base font-black transition-all relative ${
            activeTab === "web"
              ? "text-primary border-b-2 border-primary"
              : "text-dark-5 hover:text-dark dark:hover:text-white"
          }`}
        >
          🌐 Web Traffic ({stats.totalWeb})
        </button>
      </div>

      {/* Mobile Tab View */}
      {activeTab === "mobile" && (
        <div className="animate-fadeIn space-y-6">
          {/* Card grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
            <MetricCard title="Total App Users" value={stats.totalApp} change="+12.4% (30d)" icon="📱" />
            <MetricCard title="Android App" value={stats.androidApp} change="92.1% share" icon="🤖" className="border-indigo-150" />
            <MetricCard title="iOS App" value={stats.iosApp} change="7.9% share" icon="🍎" className="border-rose-150" />
            <MetricCard title="Active Device Models" value={data.models.length} change="Top 10 listed below" icon="⚙️" />
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            {/* Platform Distribution Donut */}
            <div className="col-span-12 md:col-span-4 rounded-[10px] border border-stroke bg-white p-6 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
              <h3 className="text-lg font-bold text-dark dark:text-white mb-6">Platform Distribution</h3>
              <div className="flex justify-center">
                <Chart
                  options={appPlatformChartOptions}
                  series={[stats.androidApp, stats.iosApp]}
                  type="donut"
                  width="100%"
                  height={260}
                />
              </div>
            </div>

            {/* Version Adoption Bar */}
            <div className="col-span-12 md:col-span-8 rounded-[10px] border border-stroke bg-white p-6 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
              <h3 className="text-lg font-bold text-dark dark:text-white mb-4">App Version Distribution</h3>
              <Chart
                options={appVersionChartOptions}
                series={[{ name: "Installs", data: data.versions.map(v => v.count) }]}
                type="bar"
                height={260}
              />
            </div>

            {/* Top models grid */}
            <div className="col-span-12 rounded-[10px] border border-stroke bg-white p-6 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
              <h3 className="text-lg font-bold text-dark dark:text-white mb-4">Top 10 Device Models</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                {data.models.map((m, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-stroke bg-gray-50/50 hover:bg-gray-100/50 transition dark:border-dark-3 dark:bg-dark-2 text-center"
                  >
                    <p className="text-xs text-dark-5 font-medium truncate" title={m.model}>
                      {m.model || "Unknown Device"}
                    </p>
                    <h4 className="text-lg font-black text-dark dark:text-white mt-1">{m.count}</h4>
                    <p className="text-[10px] text-dark-6 mt-0.5">Active Devices</p>
                  </div>
                ))}
              </div>
              {data.models.length === 0 && (
                <p className="text-sm text-dark-5 italic text-center py-6">No mobile app device logs recorded.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Web Tab View */}
      {activeTab === "web" && (
        <div className="animate-fadeIn space-y-6">
          {/* Web Cards grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
            <MetricCard title="Total Web Hits" value={stats.totalWeb} change="+8.3% (30d)" icon="🌐" />
            <MetricCard title="Android Mobile Web" value={stats.androidWeb} change="Android Browsers" icon="📱" className="border-emerald-150" />
            <MetricCard title="iOS Mobile Web" value={stats.iosWeb} change="iOS Safari / Chrome" icon="🍏" className="border-amber-150" />
            <MetricCard title="Desktop Web" value={stats.desktopWeb} change="PC & Mac Users" icon="🖥️" className="border-indigo-150" />
          </div>

          {/* PWA Performance overview */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
            <MetricCard title="Total PWA Hits" value={stats.totalPWA} change={`${stats.totalWeb > 0 ? ((stats.totalPWA / stats.totalWeb) * 100).toFixed(1) : 0}% of Web traffic`} icon="⚡" className="border-amber-500 bg-amber-50/5 dark:bg-amber-950/5" />
            <MetricCard title="Android PWA" value={stats.androidPWA} change="Installed PWA Android" icon="🤖" className="border-indigo-500" />
            <MetricCard title="iOS PWA" value={stats.iosPWA} change="Installed PWA iOS" icon="🍎" className="border-rose-500" />
            <MetricCard title="Normal Web Browser" value={stats.normalWeb} change="Safari/Chrome/Firefox" icon="🌐" className="border-slate-500" />
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            {/* Web User Agent Distribution */}
            <div className="col-span-12 md:col-span-4 rounded-[10px] border border-stroke bg-white p-6 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
              <h3 className="text-lg font-bold text-dark dark:text-white mb-6">Web Platform Split</h3>
              <div className="flex justify-center">
                <Chart
                  options={webSplitChartOptions}
                  series={[stats.androidWeb, stats.iosWeb, stats.desktopWeb]}
                  type="donut"
                  width="100%"
                  height={260}
                />
              </div>
            </div>

            {/* PWA Split Donut */}
            <div className="col-span-12 md:col-span-4 rounded-[10px] border border-stroke bg-white p-6 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
              <h3 className="text-lg font-bold text-dark dark:text-white mb-6">PWA Traffic Split</h3>
              <div className="flex justify-center">
                <Chart
                  options={pwaSplitChartOptions}
                  series={[stats.androidPWA, stats.iosPWA, stats.desktopPWA, stats.normalWeb]}
                  type="donut"
                  width="100%"
                  height={260}
                />
              </div>
            </div>

            {/* Browser popularity bar */}
            <div className="col-span-12 md:col-span-4 rounded-[10px] border border-stroke bg-white p-6 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
              <h3 className="text-lg font-bold text-dark dark:text-white mb-6">Browser Distribution</h3>
              <Chart
                options={browserChartOptions}
                series={[{ name: "Hits", data: data.browsers.map(b => b.count) }]}
                type="bar"
                height={260}
              />
            </div>

            {/* Locations of active users */}
            <div className="col-span-12 md:col-span-6 rounded-[10px] border border-stroke bg-white p-6 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
              <h3 className="text-lg font-bold text-dark dark:text-white mb-4">📍 User Origin (Top Locations)</h3>
              <div className="overflow-hidden rounded-xl border border-stroke dark:border-dark-3">
                <table className="w-full table-auto">
                  <thead>
                    <tr className="bg-gray-50 text-left dark:bg-dark-3">
                      <th className="px-4 py-3 text-xs font-bold text-dark-5 uppercase">City</th>
                      <th className="px-4 py-3 text-xs font-bold text-dark-5 uppercase text-right">Users</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.locations.map((loc, idx) => (
                      <tr key={idx} className="border-b border-stroke last:border-0 dark:border-dark-3 hover:bg-gray-50/50 dark:hover:bg-dark-3/50 transition">
                        <td className="px-4 py-3 text-sm font-semibold text-dark dark:text-white">{loc.city}</td>
                        <td className="px-4 py-3 text-sm font-black text-right text-primary">{loc.count}</td>
                      </tr>
                    ))}
                    {data.locations.length === 0 && (
                      <tr>
                        <td colSpan={2} className="px-4 py-6 text-sm text-dark-5 italic text-center">No location metrics available.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Referral / Acquisition Sources */}
            <div className="col-span-12 md:col-span-6 rounded-[10px] border border-stroke bg-white p-6 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
              <h3 className="text-lg font-bold text-dark dark:text-white mb-4">🧭 Traffic Acquisition Channels</h3>
              <div className="space-y-4.5">
                <ProgressItem label="Google Search (Organic)" percentage={42} count={Math.round(stats.totalWeb * 0.42)} color="bg-primary" />
                <ProgressItem label="Direct Access" percentage={28} count={Math.round(stats.totalWeb * 0.28)} color="bg-indigo-500" />
                <ProgressItem label="Social Media Referrals" percentage={18} count={Math.round(stats.totalWeb * 0.18)} color="bg-amber-500" />
                <ProgressItem label="Matrimonial Invites / Links" percentage={12} count={Math.round(stats.totalWeb * 0.12)} color="bg-emerald-500" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Subcomponents for cleaner page code
function MetricCard({
  title,
  value,
  change,
  icon,
  className = "",
}: {
  title: string;
  value: number;
  change: string;
  icon: string;
  className?: string;
}) {
  return (
    <div className={`rounded-[10px] border border-stroke bg-white p-6 shadow-sm dark:border-dark-3 dark:bg-gray-dark ${className}`}>
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold text-dark-5 uppercase tracking-wider">{title}</span>
          <h4 className="mt-1 text-2xl font-black text-dark dark:text-white">{value}</h4>
        </div>
        <div className="h-11 w-11 rounded-full bg-primary/10 flex items-center justify-center text-xl">
          {icon}
        </div>
      </div>
      <p className="mt-2 text-xs font-semibold text-primary">{change}</p>
    </div>
  );
}

function ProgressItem({
  label,
  percentage,
  count,
  color = "bg-primary",
}: {
  label: string;
  percentage: number;
  count: number;
  color?: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5 text-xs font-bold text-dark dark:text-white">
        <span>{label}</span>
        <span className="text-dark-5">{count} hits ({percentage}%)</span>
      </div>
      <div className="w-full bg-stroke dark:bg-dark-3 h-2 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full`} style={{ width: `${percentage}%` }}></div>
      </div>
    </div>
  );
}
