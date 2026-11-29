"use client";

import React, { useState, useEffect } from "react";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { apiClient } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import dayjs from "dayjs";

interface BroadcastHistory {
  id: number;
  title: string;
  message: string;
  image_url: string;
  target_segment: string;
  sent_count: number;
  admin_name: string;
  created_at: string;
}

const SEGMENTS = [
  { id: 'all', label: 'All Registered Users' },
  { id: 'male', label: 'Only Male Users' },
  { id: 'female', label: 'Only Female Users' },
  { id: 'free', label: 'Free Users (Upsell Campaign)' },
  { id: 'premium', label: 'Premium Users (Perk Alerts)' },
  { id: 'pending_photos', label: 'Missing Photos (Profile Comp.)' },
  { id: 'unverified', label: 'Unverified ID (Aadhaar/Selfie)' },
  { id: 'missing_mcq', label: 'Missing Personality Quiz' },
  { id: 'newly_joined', label: 'Newly Joined (Last 48h)' },
  { id: 'inactive_7d', label: 'Inactive for 7+ Days' },
  { id: 'inactive_30d', label: 'Inactive for 30+ Days' },
  { id: 'metro_users', label: 'Metro City Users (Campaign)' },
];

export default function PromotionsPage() {
  const { isAuthenticated } = useAuth();
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [history, setHistory] = useState<BroadcastHistory[]>([]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  
  const [formData, setFormData] = useState({
    title: "",
    message: "",
    segment: "all",
    image_url: "",
    link: ""
  });

  const fetchHistory = async () => {
    try {
      setHistoryLoading(true);
      const response = await apiClient.get("/admin/promotions/history");
      if (response.success && response.data) {
        setHistory(response.data.history || []);
      }
    } catch (error: any) {
      console.error("Error fetching history:", error);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) fetchHistory();
  }, [isAuthenticated]);

  const handleInitiateBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.message) return;
    setShowConfirmModal(true);
  };

  const handleFinalBroadcast = async () => {
    try {
      setShowConfirmModal(false);
      setLoading(true);
      const response = await apiClient.post("/admin/promotions/broadcast", formData);

      if (response.success) {
        setFormData({ title: "", message: "", segment: "all", image_url: "", link: "" });
        fetchHistory();
      }
    } catch (error: any) {
      console.error("Broadcast Error:", error);
    } finally {
      setLoading(false);
    }
  };

  const getSegmentLabel = (id: string) => {
    return SEGMENTS.find(s => s.id === id)?.label || id;
  };

  return (
    <div className="mx-auto max-w-7xl animate-fadeIn relative">
      <Breadcrumb pageName="Promotions & Push Notifications" />

      {/* Custom Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-fadeIn">
          <div className="w-full max-w-md scale-in-center bg-white dark:bg-gray-dark rounded-3xl shadow-2xl border border-stroke dark:border-dark-3 overflow-hidden">
             <div className="bg-primary/5 dark:bg-primary/10 p-8 text-center border-b border-stroke dark:border-dark-3">
                <div className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 text-primary mb-4 text-4xl animate-bounce-short">
                    🚀
                </div>
                <h3 className="text-2xl font-bold text-black dark:text-white">Ready for Launch?</h3>
                <p className="mt-2 text-sm text-dark-5 dark:text-dark-6 font-medium">You are about to send a mass notification.</p>
             </div>
             
             <div className="p-8 space-y-4">
                <div className="bg-gray-2 dark:bg-dark-2 p-4 rounded-2xl border border-stroke dark:border-dark-3">
                    <p className="text-[10px] uppercase tracking-widest text-dark-5 font-bold mb-1">Target Audience</p>
                    <p className="text-sm font-bold text-primary">{getSegmentLabel(formData.segment)}</p>
                </div>
                
                <div className="bg-gray-2 dark:bg-dark-2 p-4 rounded-2xl border border-stroke dark:border-dark-3">
                    <p className="text-[10px] uppercase tracking-widest text-dark-5 font-bold mb-1">Notification Preview</p>
                    <p className="text-sm font-bold text-black dark:text-white truncate">{formData.title}</p>
                    <p className="text-xs text-dark-5 dark:text-dark-6 line-clamp-2 mt-1">{formData.message}</p>
                </div>

                <div className="flex gap-4 pt-4">
                    <button 
                        onClick={() => setShowConfirmModal(false)}
                        className="flex-1 rounded-xl border border-stroke dark:border-dark-3 p-4 font-bold text-black dark:text-white transition hover:bg-gray-2 dark:hover:bg-dark-2"
                    >
                        Cancel
                    </button>
                    <button 
                        onClick={handleFinalBroadcast}
                        className="flex-1 rounded-xl bg-primary p-4 font-bold text-white shadow-lg shadow-primary/30 transition hover:scale-[1.02] active:scale-95"
                    >
                        Send Now
                    </button>
                </div>
                <p className="text-[10px] text-center text-red-500 font-medium italic mt-4">⚠️ Warning: This action broadcast to real users and cannot be undone.</p>
             </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-12 gap-8 mt-8">
        {/* Composer Form */}
        <div className="col-span-12 lg:col-span-5">
          <div className="rounded-2xl border border-stroke bg-white shadow-default dark:border-dark-3 dark:bg-gray-dark p-7">
            <h3 className="text-xl font-bold text-black dark:text-white mb-6 flex items-center gap-2">
              <span>📣</span> Create New Broadcast
            </h3>

            <form onSubmit={handleInitiateBroadcast} className="space-y-5">
              <div>
                <label className="mb-2.5 block font-medium text-black dark:text-white text-sm">
                  Target Segment
                </label>
                <select
                  value={formData.segment}
                  onChange={(e) => setFormData({ ...formData, segment: e.target.value })}
                  className="w-full rounded-lg border border-stroke bg-transparent py-3 px-5 outline-none transition focus:border-primary active:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white appearance-none text-sm font-medium"
                >
                  {SEGMENTS.map(s => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2.5 block font-medium text-black dark:text-white text-sm">
                  Notification Title
                </label>
                <input
                  type="text"
                  placeholder="e.g., Special Weekend Offer! 🎁"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full rounded-lg border border-stroke bg-transparent py-3 px-5 outline-none transition focus:border-primary active:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white text-sm"
                />
              </div>

              <div>
                <label className="mb-2.5 block font-medium text-black dark:text-white text-sm">
                  Message Body
                </label>
                <textarea
                  rows={4}
                  placeholder="Write your promotional message here..."
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  className="w-full rounded-lg border border-stroke bg-transparent py-3 px-5 outline-none transition focus:border-primary active:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white text-sm"
                ></textarea>
              </div>

              <div>
                <label className="mb-2.5 block font-medium text-black dark:text-white text-sm flex items-center justify-between">
                  Image URL (Optional)
                  <span className="text-[10px] text-gray-500 font-normal italic lowercase tracking-tight">Large media in Tray</span>
                </label>
                <input
                  type="text"
                  placeholder="https://example.com/promo.jpg"
                  value={formData.image_url}
                  onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                  className="w-full rounded-lg border border-stroke bg-transparent py-3 px-5 outline-none transition focus:border-primary active:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white text-sm"
                />
              </div>

              <div>
                <label className="mb-2.5 block font-medium text-black dark:text-white text-sm">
                  Deep Link / Screen (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., subscription_page"
                  value={formData.link}
                  onChange={(e) => setFormData({ ...formData, link: e.target.value })}
                  className="w-full rounded-lg border border-stroke bg-transparent py-3 px-5 outline-none transition focus:border-primary active:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className={`flex w-full justify-center rounded-xl bg-primary p-4 font-bold text-white transition hover:bg-opacity-90 mt-8 shadow-lg shadow-primary/20 ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {loading ? "Processing Launch..." : "🚀 Launch Multi-User Broadcast"}
              </button>
            </form>
          </div>
        </div>

        {/* History Table */}
        <div className="col-span-12 lg:col-span-7 space-y-8">
            <div className="rounded-2xl border border-stroke bg-white shadow-default dark:border-dark-3 dark:bg-gray-dark">
                <div className="py-6 px-7 border-b border-stroke dark:border-strokedark flex items-center justify-between">
                    <h3 className="font-bold text-black dark:text-white">Recent Broadcast History</h3>
                    <button onClick={fetchHistory} className="text-xs text-primary font-bold hover:underline">Refresh</button>
                </div>
                <div className="p-4">
                    <div className="max-w-full overflow-x-auto custom-scrollbar">
                        <table className="w-full table-auto">
                            <thead>
                                <tr className="bg-gray-1 text-left dark:bg-dark-2">
                                    <th className="py-4 px-4 font-medium text-black dark:text-white text-xs uppercase tracking-wider">Date & Time</th>
                                    <th className="py-4 px-4 font-medium text-black dark:text-white text-xs uppercase tracking-wider">Title</th>
                                    <th className="py-4 px-4 font-medium text-black dark:text-white text-xs uppercase tracking-wider">Segment</th>
                                    <th className="py-4 px-4 font-medium text-black dark:text-white text-xs uppercase tracking-wider text-center">Reach</th>
                                </tr>
                            </thead>
                            <tbody>
                                {historyLoading ? (
                                    <tr><td colSpan={4} className="py-10 text-center text-sm text-gray-400">Loading history...</td></tr>
                                ) : history.length === 0 ? (
                                    <tr><td colSpan={4} className="py-10 text-center text-sm text-gray-400">No broadcasts yet.</td></tr>
                                ) : history.map((item) => (
                                    <tr key={item.id} className="border-b border-stroke dark:border-dark-3 hover:bg-gray-50 dark:hover:bg-dark-2/50 transition-colors">
                                        <td className="py-4 px-4">
                                            <p className="text-black dark:text-white text-xs font-medium">
                                                {dayjs(item.created_at).format("MMM D, h:mm A")}
                                            </p>
                                        </td>
                                        <td className="py-4 px-4">
                                            <p className="text-black dark:text-white text-xs font-bold truncate max-w-[150px]">
                                                {item.title}
                                            </p>
                                            <p className="text-[10px] text-gray-500 truncate max-w-[150px]">{item.message}</p>
                                        </td>
                                        <td className="py-4 px-4">
                                            <span className="inline-flex rounded-full bg-blue-100 py-1 px-3 text-[10px] font-bold text-blue-600 dark:bg-blue-500/10 dark:text-blue-400 uppercase">
                                                {item.target_segment}
                                            </span>
                                        </td>
                                        <td className="py-4 px-4 text-center">
                                            <p className="text-black dark:text-white text-xs font-bold">
                                                {item.sent_count} 👥
                                            </p>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Smart Tips Context */}
            <div className="bg-gradient-to-br from-primary/5 to-purple-100 dark:from-primary/10 dark:to-dark-2 p-8 rounded-2xl border border-primary/10 dark:border-dark-3">
                <h4 className="font-bold text-primary mb-4 flex items-center gap-2 text-lg">💡 Strategic Tips for High CTR</h4>
                <ul className="space-y-4 text-sm text-dark-5 font-medium dark:text-dark-6">
                    <li className="flex items-start gap-3">
                        <span className="mt-1">✅</span>
                        <span><b>Weekend Boost:</b> Send notifications between 10 AM - 12 PM on Saturdays for highest payment conversion.</span>
                    </li>
                    <li className="flex items-start gap-3">
                        <span className="mt-1">✅</span>
                        <span><b>Retention Trick:</b> Target 'Inactive' users with a subject line like "A new match is waiting for you! ✨" to bring them back.</span>
                    </li>
                </ul>
            </div>
        </div>
      </div>
    </div>
  );
}
