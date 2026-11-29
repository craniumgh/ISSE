'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { matchService } from '@/services/api/match.service';
import { Toast } from '@/components/ui/Toast';
import { Pagination } from '@/components/ui/Pagination';
import Image from 'next/image';

interface CompatibilityRecord {
  user_a_id: number;
  user_a_name: string;
  user_a_gender: string;
  user_a_photo?: string | null;
  user_b_id: number;
  user_b_name: string;
  user_b_gender: string;
  user_b_photo?: string | null;
  combined_score: number;
  compatibility_score: number;
  personality_score: number;
  kundli_score: number;
  factors: {
    age_match: string;
    height_match: string;
    religion_match: string;
    education_match: string;
    profession_match: string;
    marital_status_match: string;
    diet_match: string;
    smoking_compatible: string;
    drinking_compatible: string;
    family_values_match: string;
  };
}

export default function CompatibilityReportPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [allRecords, setAllRecords] = useState<CompatibilityRecord[]>([]);
  const [records, setRecords] = useState<CompatibilityRecord[]>([]);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  // Filters & State
  const [searchQuery, setSearchQuery] = useState('');
  const [minScore, setMinScore] = useState(0);
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female' | 'other'>('all');
  const [sortBy, setSortBy] = useState<'combined_score' | 'compatibility_score' | 'personality_score' | 'kundli_score'>('combined_score');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [reportDownloading, setReportDownloading] = useState(false);

  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    type: 'info',
  });

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  const fetchReportData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await matchService.getCompatibilityReport();
      if (response.success && response.data) {
        setAllRecords(response.data);
      } else {
        setError(response.message || 'Failed to fetch compatibility data');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred while loading compatibility report');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  // Apply filters, search and sorting
  useEffect(() => {
    let filtered = [...allRecords];

    // Search filter (searches user A name or user B name)
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        rec =>
          rec.user_a_name.toLowerCase().includes(q) ||
          rec.user_b_name.toLowerCase().includes(q) ||
          rec.user_a_id.toString().includes(q) ||
          rec.user_b_id.toString().includes(q)
      );
    }

    // Score filter
    if (minScore > 0) {
      filtered = filtered.filter(rec => rec.combined_score >= minScore);
    }

    // Gender filter (Filter by User A gender)
    if (genderFilter !== 'all') {
      filtered = filtered.filter(rec => rec.user_a_gender.toLowerCase() === genderFilter);
    }

    // Sort
    filtered.sort((a, b) => {
      const fieldA = a[sortBy];
      const fieldB = b[sortBy];
      if (sortOrder === 'desc') {
        return fieldB - fieldA;
      } else {
        return fieldA - fieldB;
      }
    });

    setRecords(filtered);
    setCurrentPage(1); // Reset page on filter change
  }, [allRecords, searchQuery, minScore, genderFilter, sortBy, sortOrder]);

  const handleDownloadCSV = async () => {
    try {
      setReportDownloading(true);
      await matchService.downloadCompatibilityReport();
      setToast({
        open: true,
        message: 'CSV Compatibility Report downloaded successfully!',
        type: 'success',
      });
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'Failed to download report',
        type: 'error',
      });
    } finally {
      setReportDownloading(false);
    }
  };

  // Pagination slice
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return records.slice(start, start + itemsPerPage);
  }, [records, currentPage]);

  const totalPages = Math.ceil(records.length / itemsPerPage);

  // Statistics Summary
  const stats = useMemo(() => {
    if (allRecords.length === 0) return { total: 0, avg: 0, max: 0, highMatches: 0 };
    const scores = allRecords.map(r => r.combined_score);
    const sum = scores.reduce((a, b) => a + b, 0);
    const max = Math.max(...scores);
    const highMatches = allRecords.filter(r => r.combined_score >= 80).length;
    return {
      total: allRecords.length,
      avg: Math.round(sum / allRecords.length),
      max,
      highMatches,
    };
  }, [allRecords]);

  const toggleRow = (rowId: string) => {
    if (expandedRow === rowId) {
      setExpandedRow(null);
    } else {
      setExpandedRow(rowId);
    }
  };

  const getScoreBadgeClass = (score: number) => {
    if (score >= 80) return 'bg-green/10 text-green border-green/20';
    if (score >= 60) return 'bg-yellow/10 text-yellow-dark border-yellow/20';
    return 'bg-red-light-7 text-red border-red/20';
  };

  const getFactorIcon = (value: string) => {
    const isYes = value.toLowerCase() === 'yes';
    return (
      <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
        isYes ? 'bg-green/10 text-green' : 'bg-red-light-7 text-red'
      }`}>
        {isYes ? '✓' : '✗'} {value}
      </span>
    );
  };

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <Breadcrumb pageName="📊 Compatibility Matrix Report" />
        <button
          onClick={handleDownloadCSV}
          disabled={reportDownloading}
          className="flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-xs font-black uppercase tracking-wider text-white hover:bg-opacity-90 shadow-md hover:shadow-lg transition-all whitespace-nowrap disabled:opacity-75"
        >
          {reportDownloading ? (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2a4 4 0 00-4-4H5a2 2 0 00-2 2v6a2 2 0 002 2h14a2 2 0 002-2v-6a2 2 0 00-2-2h-.5a4 4 0 00-4 4v2" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v12m0 0l-3-3m3 3l3-3" />
              </svg>
              Download Full CSV
            </>
          )}
        </button>
      </div>

      {/* Summary Cards */}
      {!loading && !error && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4 mb-6">
          <div className="rounded-[10px] border border-stroke bg-white p-4.5 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
            <span className="text-sm font-medium text-dark-5 dark:text-dark-6">Total Pairings Calculated</span>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-dark dark:text-white">{stats.total}</span>
              <span className="text-xs font-medium text-green bg-green/10 px-2 py-0.5 rounded-full">Active List</span>
            </div>
          </div>
          <div className="rounded-[10px] border border-stroke bg-white p-4.5 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
            <span className="text-sm font-medium text-dark-5 dark:text-dark-6">Average Compatibility</span>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-dark dark:text-white">{stats.avg}%</span>
              <div className="h-2 w-20 bg-gray-2 dark:bg-dark-2 rounded-full overflow-hidden">
                <div className="h-full bg-primary" style={{ width: `${stats.avg}%` }}></div>
              </div>
            </div>
          </div>
          <div className="rounded-[10px] border border-stroke bg-white p-4.5 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
            <span className="text-sm font-medium text-dark-5 dark:text-dark-6">Highest Match Score</span>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-dark dark:text-white">{stats.max}%</span>
              <span className="text-xs font-medium text-green bg-green/10 px-2 py-0.5 rounded-full">Ideal Matches</span>
            </div>
          </div>
          <div className="rounded-[10px] border border-stroke bg-white p-4.5 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
            <span className="text-sm font-medium text-dark-5 dark:text-dark-6">Excellent Match Count (≥80%)</span>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-dark dark:text-white">{stats.highMatches}</span>
              <span className="text-xs font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">Highly Matchable</span>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark">
        {/* Filters and Controls */}
        <div className="p-4 sm:p-6 border-b border-stroke dark:border-dark-3">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            {/* Search Input */}
            <div className="md:col-span-2">
              <label className="mb-2 block text-xs font-black uppercase text-dark dark:text-white">Search Users</label>
              <input
                type="text"
                placeholder="Search by User Name or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-stroke bg-gray-50 px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white transition-all shadow-inner text-sm"
              />
            </div>

            {/* Score Slider */}
            <div>
              <label className="mb-2 block text-xs font-black uppercase text-dark dark:text-white">
                Min Combined Score: {minScore}%
              </label>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={minScore}
                onChange={(e) => setMinScore(Number(e.target.value))}
                className="w-full h-2 bg-gray-2 rounded-lg appearance-none cursor-pointer dark:bg-dark-2 accent-primary mt-3"
              />
            </div>

            {/* Gender Filter */}
            <div>
              <label className="mb-2 block text-xs font-black uppercase text-dark dark:text-white">User A Gender</label>
              <select
                value={genderFilter}
                onChange={(e) => setGenderFilter(e.target.value as any)}
                className="w-full rounded-xl border border-stroke bg-gray-50 px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white text-sm"
              >
                <option value="all">All Genders</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-4 items-center justify-between">
            {/* Sorting */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-dark-5 dark:text-dark-6">Sort By:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="rounded-lg border border-stroke bg-white px-3 py-1.5 text-xs outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              >
                <option value="combined_score">Combined Score</option>
                <option value="compatibility_score">Lifestyle Match</option>
                <option value="personality_score">Personality Match</option>
                <option value="kundli_score">Astrology Match</option>
              </select>
              <button
                onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                className="rounded-lg border border-stroke p-1.5 hover:bg-gray-100 dark:border-dark-3 dark:hover:bg-dark-2"
                title={sortOrder === 'desc' ? 'Descending' : 'Ascending'}
              >
                {sortOrder === 'desc' ? '↓' : '↑'}
              </button>
            </div>

            <div className="text-xs text-dark-5 dark:text-dark-6">
              Showing <span className="font-bold text-dark dark:text-white">{records.length}</span> records
            </div>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-t-transparent"></div>
              <p className="mt-4 text-dark-5">Processing compatibility algorithms. This may take up to 2 seconds...</p>
            </div>
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-light-7 text-red mb-3">⚠️</div>
            <p className="text-red-500 font-bold mb-2">{error}</p>
            <button
              onClick={fetchReportData}
              className="mt-2 text-xs font-bold text-primary hover:underline uppercase tracking-wider"
            >
              Retry
            </button>
          </div>
        )}

        {/* Main Data Table */}
        {!loading && !error && (
          <div className="p-4 sm:p-6">
            <div className="overflow-x-auto">
              <table className="w-full table-auto border-collapse">
                <thead>
                  <tr className="border-b border-stroke dark:border-dark-3 text-left">
                    <th className="px-4 py-3 text-xs font-black uppercase text-dark-5 dark:text-dark-6">User A (Target User)</th>
                    <th className="px-4 py-3 text-xs font-black uppercase text-dark-5 dark:text-dark-6">User B (Match Candidate)</th>
                    <th className="px-4 py-3 text-xs font-black uppercase text-dark-5 dark:text-dark-6 text-center">Combined Score</th>
                    <th className="px-4 py-3 text-xs font-black uppercase text-dark-5 dark:text-dark-6 text-center">Lifestyle (40%)</th>
                    <th className="px-4 py-3 text-xs font-black uppercase text-dark-5 dark:text-dark-6 text-center">Personality (30%)</th>
                    <th className="px-4 py-3 text-xs font-black uppercase text-dark-5 dark:text-dark-6 text-center">Astrology (30%)</th>
                    <th className="px-4 py-3 text-xs font-black uppercase text-dark-5 dark:text-dark-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRecords.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-sm text-dark-5 dark:text-dark-6">
                        No compatibility pairings match the active filters.
                      </td>
                    </tr>
                  ) : (
                    paginatedRecords.map((rec) => {
                      const rowId = `${rec.user_a_id}-${rec.user_b_id}`;
                      const isExpanded = expandedRow === rowId;
                      return (
                        <>
                          <tr
                            key={rowId}
                            className={`border-b border-stroke dark:border-dark-3 hover:bg-gray-50 dark:hover:bg-dark-2 transition-all ${
                              isExpanded ? 'bg-primary/5 dark:bg-primary/5' : ''
                            }`}
                          >
                            <td className="px-4 py-4">
                              <div className="flex items-center gap-3">
                                <div className={`relative h-10 w-10 shrink-0 rounded-xl overflow-hidden flex items-center justify-center font-bold text-sm ${
                                  rec.user_a_gender.toLowerCase() === 'male' ? 'bg-blue-light-7 text-blue' : 'bg-red-light-7 text-pink-600'
                                }`}>
                                  {rec.user_a_photo ? (
                                    <Image src={rec.user_a_photo} alt={rec.user_a_name} fill className="object-cover" unoptimized />
                                  ) : (
                                    rec.user_a_name?.charAt(0).toUpperCase() || 'U'
                                  )}
                                </div>
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <p className="text-sm font-bold text-dark dark:text-white">{rec.user_a_name}</p>
                                    <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md ${
                                      rec.user_a_gender.toLowerCase() === 'male' ? 'bg-blue-light-7 text-blue' : 'bg-red-light-7 text-pink-600'
                                    }`}>
                                      {rec.user_a_gender.toUpperCase()}
                                    </span>
                                  </div>
                                  <p className="text-xs text-dark-5 dark:text-dark-6">ID: #{rec.user_a_id}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-4">
                              <div className="flex items-center gap-3">
                                <div className={`relative h-10 w-10 shrink-0 rounded-xl overflow-hidden flex items-center justify-center font-bold text-sm ${
                                  rec.user_b_gender.toLowerCase() === 'male' ? 'bg-blue-light-7 text-blue' : 'bg-red-light-7 text-pink-600'
                                }`}>
                                  {rec.user_b_photo ? (
                                    <Image src={rec.user_b_photo} alt={rec.user_b_name} fill className="object-cover" unoptimized />
                                  ) : (
                                    rec.user_b_name?.charAt(0).toUpperCase() || 'U'
                                  )}
                                </div>
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <p className="text-sm font-bold text-dark dark:text-white">{rec.user_b_name}</p>
                                    <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md ${
                                      rec.user_b_gender.toLowerCase() === 'male' ? 'bg-blue-light-7 text-blue' : 'bg-red-light-7 text-pink-600'
                                    }`}>
                                      {rec.user_b_gender.toUpperCase()}
                                    </span>
                                  </div>
                                  <p className="text-xs text-dark-5 dark:text-dark-6">ID: #{rec.user_b_id}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-4 text-center">
                              <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-black ${getScoreBadgeClass(rec.combined_score)}`}>
                                {rec.combined_score}%
                              </span>
                            </td>
                            <td className="px-4 py-4 text-center text-sm font-medium text-dark dark:text-white">
                              {rec.compatibility_score}%
                            </td>
                            <td className="px-4 py-4 text-center text-sm font-medium text-dark dark:text-white">
                              {rec.personality_score}%
                            </td>
                            <td className="px-4 py-4 text-center text-sm font-medium text-dark dark:text-white">
                              {rec.kundli_score}%
                            </td>
                            <td className="px-4 py-4 text-right">
                              <button
                                onClick={() => toggleRow(rowId)}
                                className="text-xs font-black uppercase text-primary hover:underline"
                              >
                                {isExpanded ? 'Close' : 'Inspect Match'}
                              </button>
                            </td>
                          </tr>

                          {/* Expanded matching factors row */}
                          {isExpanded && (
                            <tr className="bg-primary/5 dark:bg-primary/5">
                              <td colSpan={7} className="px-6 py-4 border-b border-stroke dark:border-dark-3">
                                <div className="rounded-xl border border-primary/20 bg-white p-4 shadow-sm dark:bg-dark-3">
                                  <h4 className="mb-3 text-xs font-black uppercase tracking-wider text-dark dark:text-white border-b border-stroke pb-2">
                                    🧬 Matching Hard Filters Details
                                  </h4>
                                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
                                    <div>
                                      <p className="text-[10px] font-black uppercase text-dark-5 dark:text-dark-6">Age Match</p>
                                      <p className="mt-1">{getFactorIcon(rec.factors.age_match)}</p>
                                    </div>
                                    <div>
                                      <p className="text-[10px] font-black uppercase text-dark-5 dark:text-dark-6">Height Match</p>
                                      <p className="mt-1">{getFactorIcon(rec.factors.height_match)}</p>
                                    </div>
                                    <div>
                                      <p className="text-[10px] font-black uppercase text-dark-5 dark:text-dark-6">Religion Match</p>
                                      <p className="mt-1">{getFactorIcon(rec.factors.religion_match)}</p>
                                    </div>
                                    <div>
                                      <p className="text-[10px] font-black uppercase text-dark-5 dark:text-dark-6">Education Match</p>
                                      <p className="mt-1">{getFactorIcon(rec.factors.education_match)}</p>
                                    </div>
                                    <div>
                                      <p className="text-[10px] font-black uppercase text-dark-5 dark:text-dark-6">Profession Match</p>
                                      <p className="mt-1">{getFactorIcon(rec.factors.profession_match)}</p>
                                    </div>
                                    <div>
                                      <p className="text-[10px] font-black uppercase text-dark-5 dark:text-dark-6">Marital Status Match</p>
                                      <p className="mt-1">{getFactorIcon(rec.factors.marital_status_match)}</p>
                                    </div>
                                    <div>
                                      <p className="text-[10px] font-black uppercase text-dark-5 dark:text-dark-6">Diet Match</p>
                                      <p className="mt-1">{getFactorIcon(rec.factors.diet_match)}</p>
                                    </div>
                                    <div>
                                      <p className="text-[10px] font-black uppercase text-dark-5 dark:text-dark-6">Smoking Match</p>
                                      <p className="mt-1">{getFactorIcon(rec.factors.smoking_compatible)}</p>
                                    </div>
                                    <div>
                                      <p className="text-[10px] font-black uppercase text-dark-5 dark:text-dark-6">Drinking Match</p>
                                      <p className="mt-1">{getFactorIcon(rec.factors.drinking_compatible)}</p>
                                    </div>
                                    <div>
                                      <p className="text-[10px] font-black uppercase text-dark-5 dark:text-dark-6">Family Values Match</p>
                                      <p className="mt-1">{getFactorIcon(rec.factors.family_values_match)}</p>
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {records.length > 0 && (
              <div className="mt-6">
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={setCurrentPage}
                  totalItems={records.length}
                  itemsPerPage={itemsPerPage}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {toast.open && (
        <Toast
          open={toast.open}
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ ...toast, open: false })}
        />
      )}
    </>
  );
}
