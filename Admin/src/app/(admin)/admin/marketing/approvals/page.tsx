"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { PermissionGate } from "@/components/Auth/PermissionGate";
import { MarketingCampaign, marketingService } from "@/services/api";
import { FiArrowLeft, FiCheckCircle, FiLock, FiRefreshCw, FiShield, FiXCircle } from "react-icons/fi";
import { BaseModal } from "@/components/ui/BaseModal";

const approvalRules = [
  "Campaign creator cannot approve the same campaign.",
  "Every rejection must include a reason.",
  "English fallback templates are required before submission.",
  "Audience snapshot must exist before approval.",
  "SMS cannot be approved until DLT compliance proof exists.",
];

const getErrorMessage = (error: unknown) => {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "Approval action failed. Please try again.";
};

const parseChannels = (value: MarketingCampaign["channels_json"]) => {
  if (Array.isArray(value)) return value.join(", ");
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.join(", ") : "-";
  } catch {
    return "-";
  }
};

export default function MarketingApprovalsPage() {
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectCampaignId, setRejectCampaignId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const loadCampaigns = async () => {
    setIsLoading(true);
    try {
      const response = await marketingService.listCampaigns({ status: "submitted", limit: 50, offset: 0 });
      setCampaigns(response.data?.campaigns || []);
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCampaigns();
  }, []);

  const approveCampaign = async (campaignId: number) => {
    setNotice(null);
    setError(null);
    try {
      await marketingService.approveCampaign(campaignId);
      setNotice("Campaign approved. It can now be scheduled by a marketing manager.");
      await loadCampaigns();
    } catch (approveError) {
      setError(getErrorMessage(approveError));
    }
  };

  const rejectCampaign = (campaignId: number) => {
    setRejectCampaignId(campaignId);
    setRejectReason("");
    setShowRejectModal(true);
  };

  const submitReject = async () => {
    if (rejectCampaignId === null) return;
    if (rejectReason.trim().length < 3) {
      setError("Reject reason must be at least 3 characters.");
      return;
    }
    setIsSaving(true);
    setNotice(null);
    setError(null);
    setShowRejectModal(false);

    try {
      await marketingService.rejectCampaign(rejectCampaignId, rejectReason.trim());
      setNotice("Campaign rejected with audit reason.");
      setRejectCampaignId(null);
      await loadCampaigns();
    } catch (rejectError) {
      setError(getErrorMessage(rejectError));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <PermissionGate permission="approve_marketing">
      <div className="mx-auto max-w-7xl">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Breadcrumb pageName="Marketing Approval Queue" />
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={loadCampaigns}
              className="inline-flex items-center gap-2 rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-gray-dark dark:text-white"
            >
              <FiRefreshCw /> Refresh
            </button>
            <Link href="/admin/marketing" className="inline-flex items-center gap-2 rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-gray-dark dark:text-white">
              <FiArrowLeft /> Back to Marketing Panel
            </Link>
          </div>
        </div>

        {(notice || error) && (
          <div className={`mb-6 rounded-2xl border p-4 text-sm font-semibold ${error ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-300" : "border-green-200 bg-green-50 text-green-700 dark:border-green-900/40 dark:bg-green-900/20 dark:text-green-300"}`}>
            {error || notice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section className="lg:col-span-2 rounded-2xl border border-stroke bg-white p-6 shadow-sm dark:border-dark-3 dark:bg-gray-dark">
            <div className="mb-6 flex items-start gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <FiShield size={22} />
              </div>
              <div>
                <h1 className="text-2xl font-black text-dark dark:text-white">Submitted Campaigns</h1>
                <p className="mt-2 text-sm leading-6 text-dark-5 dark:text-dark-6">
                  Approve only after checking audience count, channel mix, and language fallback. Backend blocks self-approval.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-stroke dark:border-dark-3">
              <table className="w-full min-w-[760px] table-auto text-left">
                <thead className="bg-gray-2 text-xs uppercase tracking-widest text-dark-5 dark:bg-dark-2 dark:text-dark-6">
                  <tr>
                    <th className="px-5 py-4">Campaign</th>
                    <th className="px-5 py-4">Channels</th>
                    <th className="px-5 py-4">Audience</th>
                    <th className="px-5 py-4">Creator</th>
                    <th className="px-5 py-4">Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map((campaign) => (
                    <tr key={campaign.campaign_id} className="border-t border-stroke dark:border-dark-3">
                      <td className="px-5 py-4">
                        <p className="text-sm font-bold text-dark dark:text-white">{campaign.name}</p>
                        <p className="text-xs text-dark-5 dark:text-dark-6">#{campaign.campaign_id} - {campaign.goal}</p>
                      </td>
                      <td className="px-5 py-4 text-sm text-dark-5 dark:text-dark-6">{parseChannels(campaign.channels_json)}</td>
                      <td className="px-5 py-4 text-sm font-bold text-dark dark:text-white">{campaign.audience_count || 0}</td>
                      <td className="px-5 py-4 text-sm text-dark-5 dark:text-dark-6">{campaign.creator_name || "-"}</td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => approveCampaign(campaign.campaign_id)}
                            className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-opacity-90"
                          >
                            <FiCheckCircle /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => rejectCampaign(campaign.campaign_id)}
                            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-opacity-90"
                          >
                            <FiXCircle /> Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!isLoading && campaigns.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-sm text-dark-5 dark:text-dark-6">
                        No submitted campaigns waiting for approval.
                      </td>
                    </tr>
                  )}
                  {isLoading && (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-sm text-dark-5 dark:text-dark-6">
                        Loading submitted campaigns...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <aside className="rounded-2xl border border-stroke bg-white p-6 shadow-sm dark:border-dark-3 dark:bg-gray-dark">
            <h2 className="mb-5 font-black text-dark dark:text-white">Approval Rules</h2>
            <div className="space-y-4">
              {approvalRules.map((rule, index) => (
                <div key={rule} className="flex gap-3">
                  <div className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-black text-primary">
                    {index + 1}
                  </div>
                  <p className="text-sm leading-6 text-dark-5 dark:text-dark-6">{rule}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 rounded-xl bg-amber-50 p-4 text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
              <FiLock />
              <p className="mt-2 text-sm font-semibold">Scheduling and real delivery are still separated from approval.</p>
            </div>
          </aside>
        </div>
      </div>
      {showRejectModal && rejectCampaignId !== null && (
        <BaseModal
          isOpen={showRejectModal}
          onClose={() => {
            setShowRejectModal(false);
            setRejectCampaignId(null);
          }}
          title="Reject Campaign"
          containerClassName="max-w-md"
        >
          <p className="mb-4 text-sm text-dark-5 dark:text-dark-6 font-semibold">
            Are you sure you want to reject this campaign? An audit reason is required.
          </p>
          <label className="block mb-5">
            <span className="mb-2 block text-xs font-bold uppercase text-dark-5 dark:text-dark-6">Rejection Reason</span>
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Target count is incorrect or templates contain spelling errors"
              required
              className="w-full rounded-xl border border-stroke bg-white px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            />
          </label>
          <div className="flex justify-end gap-3 border-t border-stroke pt-4 dark:border-dark-3">
            <button
              type="button"
              onClick={() => {
                setShowRejectModal(false);
                setRejectCampaignId(null);
              }}
              className="rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm font-bold text-dark transition hover:border-primary hover:text-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            >
              Close
            </button>
            <button
              type="button"
              onClick={submitReject}
              disabled={rejectReason.trim().length < 3 || isSaving}
              className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? "Rejecting..." : "Confirm Reject"}
            </button>
          </div>
        </BaseModal>
      )}
    </PermissionGate>
  );
}
