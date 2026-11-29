"use client";

import { useEffect, useMemo, useState } from "react";
import { analyticsService, ProkeralaAnalytics as ProkeralaData } from "@/services/api";

const MetricCard = ({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail?: string;
}) => (
  <div className="rounded-lg border border-stroke bg-white p-5 shadow-sm dark:border-dark-3 dark:bg-gray-dark">
    <p className="text-xs font-bold uppercase tracking-wide text-dark-5">{label}</p>
    <p className="mt-3 text-3xl font-black text-dark dark:text-white">{value}</p>
    {detail && <p className="mt-2 text-sm text-dark-5">{detail}</p>}
  </div>
);

const toNumber = (value: unknown) => Number(value || 0);

export default function ProkeralaAnalytics() {
  const [data, setData] = useState<ProkeralaData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const response = await analyticsService.getProkeralaAnalytics();
        setData(response.data || null);
        setError("");
      } catch (err: any) {
        setError(err.message || "Failed to fetch Prokerala analytics");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const summary = data?.summary;
  const failureRate = useMemo(() => {
    const requests = toNumber(summary?.provider_requests);
    const failures = toNumber(summary?.failed_events);
    return requests > 0 ? ((failures / requests) * 100).toFixed(1) : "0.0";
  }, [summary]);

  if (loading) {
    return (
      <div className="flex h-[360px] items-center justify-center rounded-lg border border-stroke bg-white dark:border-dark-3 dark:bg-gray-dark">
        <p className="text-dark-5">Loading Prokerala analytics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-red-700">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Provider Requests"
          value={toNumber(summary?.provider_requests).toLocaleString()}
          detail={`${failureRate}% failure rate`}
        />
        <MetricCard
          label="Estimated Credits"
          value={toNumber(summary?.credits_estimated).toLocaleString()}
          detail="Based on configured endpoint pricing"
        />
        <MetricCard
          label="Cache Hits"
          value={toNumber(summary?.cache_hits).toLocaleString()}
          detail="Saved paid provider calls"
        />
        <MetricCard
          label="Avg Latency"
          value={`${toNumber(summary?.avg_latency_ms).toLocaleString()} ms`}
          detail="Provider request latency"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <MetricCard
          label="Generated Advice"
          value={toNumber(data?.conversion.generated_advices).toLocaleString()}
        />
        <MetricCard
          label="Premium Report Intents"
          value={toNumber(data?.conversion.premium_report_intents).toLocaleString()}
        />
        <MetricCard
          label="Premium Conversion"
          value={`${toNumber(data?.conversion.premium_report_conversion_rate)}%`}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-lg border border-stroke bg-white p-6 shadow-sm dark:border-dark-3 dark:bg-gray-dark">
          <h3 className="mb-4 text-lg font-bold text-dark dark:text-white">Daily Usage</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-stroke text-xs uppercase text-dark-5 dark:border-dark-3">
                  <th className="py-3">Date</th>
                  <th className="py-3">Requests</th>
                  <th className="py-3">Failures</th>
                  <th className="py-3">Credits</th>
                  <th className="py-3">Premium</th>
                </tr>
              </thead>
              <tbody>
                {(data?.daily || []).map((row) => (
                  <tr key={row.date} className="border-b border-stroke last:border-0 dark:border-dark-3">
                    <td className="py-3 font-medium text-dark dark:text-white">{row.date}</td>
                    <td className="py-3">{row.provider_requests}</td>
                    <td className="py-3 text-red-500">{row.failures}</td>
                    <td className="py-3">{row.credits_estimated}</td>
                    <td className="py-3">{row.premium_report_intents}</td>
                  </tr>
                ))}
                {(data?.daily || []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-dark-5">
                      No Prokerala events yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg border border-stroke bg-white p-6 shadow-sm dark:border-dark-3 dark:bg-gray-dark">
          <h3 className="mb-4 text-lg font-bold text-dark dark:text-white">Endpoint Health</h3>
          <div className="space-y-3">
            {(data?.endpoints || []).map((endpoint) => (
              <div
                key={endpoint.endpoint}
                className="rounded-lg border border-stroke p-4 dark:border-dark-3"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-bold text-dark dark:text-white">{endpoint.endpoint}</p>
                    <p className="mt-1 text-sm text-dark-5">
                      {endpoint.events} events, {endpoint.credits_estimated} credits
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-red-500">{endpoint.failures} failures</p>
                    <p className="text-sm text-dark-5">{endpoint.avg_latency_ms || 0} ms avg</p>
                  </div>
                </div>
              </div>
            ))}
            {(data?.endpoints || []).length === 0 && (
              <p className="py-8 text-center text-dark-5">No endpoint activity yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

