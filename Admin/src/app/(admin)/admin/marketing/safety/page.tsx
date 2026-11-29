"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { PermissionGate } from "@/components/Auth/PermissionGate";
import { MarketingSafetyStatus, marketingService } from "@/services/api";
import { FiAlertTriangle, FiArrowLeft, FiCheckCircle, FiRefreshCw, FiShield, FiSlash } from "react-icons/fi";

const getErrorMessage = (error: unknown) => {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "Marketing safety status failed to load.";
};

const gateTone = (passed: boolean) =>
  passed
    ? "border-green-200 bg-green-50 text-green-700 dark:border-green-900/40 dark:bg-green-900/20 dark:text-green-300"
    : "border-red-200 bg-red-50 text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-300";

export default function MarketingSafetyPage() {
  const [status, setStatus] = useState<MarketingSafetyStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = async () => {
    setIsLoading(true);
    try {
      const response = await marketingService.getSafetyStatus();
      setStatus(response.data || null);
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  return (
    <PermissionGate permission="view_marketing">
      <div className="mx-auto max-w-7xl">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Breadcrumb pageName="Marketing Safety Center" />
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={loadStatus}
              className="inline-flex items-center gap-2 rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-gray-dark dark:text-white"
            >
              <FiRefreshCw /> Refresh
            </button>
            <Link href="/admin/marketing" className="inline-flex items-center gap-2 rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-gray-dark dark:text-white">
              <FiArrowLeft /> Back to Marketing Panel
            </Link>
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-300">
            {error}
          </div>
        )}

        <section className="rounded-2xl border border-stroke bg-white p-6 shadow-sm dark:border-dark-3 dark:bg-gray-dark">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><FiShield size={22} /></div>
              <div>
                <h1 className="text-2xl font-black text-dark dark:text-white">Live Safety Readiness</h1>
                <p className="mt-2 text-sm leading-6 text-dark-5 dark:text-dark-6">
                  Real marketing send should stay blocked until every critical and high gate passes.
                </p>
              </div>
            </div>
            <div className={`rounded-2xl border px-5 py-4 ${status?.ready_for_live_send ? gateTone(true) : gateTone(false)}`}>
              <div className="flex items-center gap-3">
                {status?.ready_for_live_send ? <FiCheckCircle /> : <FiSlash />}
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest">Live Send Status</p>
                  <p className="text-lg font-black">
                    {isLoading ? "Checking..." : status?.ready_for_live_send ? "Ready" : "Blocked"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="rounded-2xl border border-stroke p-5 dark:border-dark-3">
              <p className="text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Critical Fails</p>
              <p className="mt-2 text-2xl font-black text-dark dark:text-white">{status?.failed_critical ?? "-"}</p>
            </div>
            <div className="rounded-2xl border border-stroke p-5 dark:border-dark-3">
              <p className="text-xs font-bold uppercase text-dark-5 dark:text-dark-6">High Fails</p>
              <p className="mt-2 text-2xl font-black text-dark dark:text-white">{status?.failed_high ?? "-"}</p>
            </div>
            <div className="rounded-2xl border border-stroke p-5 dark:border-dark-3">
              <p className="text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Queue</p>
              <p className="mt-2 text-2xl font-black text-dark dark:text-white">{status?.config.queue_enabled ? "On" : "Off"}</p>
            </div>
            <div className="rounded-2xl border border-stroke p-5 dark:border-dark-3">
              <p className="text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Delivery</p>
              <p className="mt-2 text-2xl font-black text-dark dark:text-white">{status?.config.delivery_enabled ? "On" : "Off"}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(status?.gates || []).map((gate) => (
              <div key={gate.key} className={`rounded-2xl border p-5 ${gateTone(gate.passed)}`}>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {gate.passed ? <FiCheckCircle /> : <FiAlertTriangle />}
                    <h3 className="font-black">{gate.label}</h3>
                  </div>
                  <span className="rounded-full bg-white/70 px-3 py-1 text-[10px] font-bold uppercase text-current dark:bg-black/10">
                    {gate.severity}
                  </span>
                </div>
                <p className="text-sm leading-6">{gate.detail}</p>
              </div>
            ))}
            {!isLoading && !status?.gates?.length && (
              <div className="rounded-2xl border border-stroke p-8 text-center text-sm text-dark-5 dark:border-dark-3 dark:text-dark-6 md:col-span-2">
                No readiness gates returned.
              </div>
            )}
          </div>

          <div className="mt-6 rounded-2xl bg-amber-50 p-5 text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
            <div className="flex items-start gap-3">
              <FiAlertTriangle className="mt-0.5 flex-shrink-0" />
              <p className="text-sm leading-6">
                Strict rule: do not enable live delivery before migration, Redis, SMTP, tracking URL, attribution window, and internal smoke test are all confirmed.
              </p>
            </div>
          </div>
        </section>
      </div>
    </PermissionGate>
  );
}
