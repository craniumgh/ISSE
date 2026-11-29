"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { analyticsService, MatchEfficiency } from "@/services/api";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function MatchEfficiencyChart() {
  const [data, setData] = useState<MatchEfficiency | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await analyticsService.getEfficiency();
      if (response.success && response.data) {
        setData(response.data);
      }
    } catch (error) {
      console.error("Error fetching efficiency data:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const radialOptions: ApexOptions = {
    chart: {
      type: "radialBar",
      height: 350,
    },
    plotOptions: {
      radialBar: {
        dataLabels: {
          name: { fontSize: "22px" },
          value: { fontSize: "16px" },
          total: {
            show: true,
            label: "Mutual Rate",
            formatter: () => `${data?.aggregate.mutual_rate}%`,
          },
        },
      },
    },
    labels: ["Sent Ratio", "Success Ratio"],
    colors: ["#5750F1", "#00E396"],
  };

  const scoreOptions: ApexOptions = {
    chart: {
      type: "bar",
      height: 300,
      fontFamily: "Satoshi, sans-serif",
      toolbar: { show: false },
    },
    plotOptions: {
      bar: {
        horizontal: false,
        columnWidth: "55%",
        borderRadius: 4,
      },
    },
    dataLabels: { enabled: false },
    xaxis: {
      categories: data?.score_stats.map((s) => s.bracket) || [],
      title: { text: "Matching Score Bracket" }
    },
    yaxis: {
      title: { text: "Success Rate (%)" }
    },
    title: {
      text: "Acceptance Rate by AI Score",
      align: "left",
    },
    colors: ["#5750F1"],
  };

  if (loading || !data) {
    return <div className="h-[400px] flex items-center justify-center bg-white rounded-[10px]">Loading efficiency data...</div>;
  }

  // Calculate success rates per bracket
  const scoreSeries = [{
    name: "Success Rate (%)",
    data: data.score_stats.map(s => s.total > 0 ? parseFloat(((s.accepted / s.total) * 100).toFixed(1)) : 0)
  }];

  return (
    <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
      <div className="mb-6 flex items-center justify-between">
        <h4 className="text-xl font-bold text-dark dark:text-white">
          🎯 Matchmaking Efficiency
        </h4>
        <div className="text-right">
          <p className="text-sm font-medium text-dark-5">Avg. Match Quality</p>
          <p className="text-2xl font-bold text-dark dark:text-white">High</p>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-8">
        {/* Key Metrics */}
        <div className="col-span-12 xl:col-span-4">
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-stroke p-4 dark:border-strokedark">
              <p className="text-sm text-dark-5">Matches vs. Interests</p>
              <h3 className="text-2xl font-bold">{data.aggregate.sent_rate}%</h3>
              <p className="text-xs text-green-500">Users interact with {data.aggregate.sent_rate}% of matches</p>
            </div>
            <div className="rounded-xl border border-stroke p-4 dark:border-strokedark">
              <p className="text-sm text-dark-5">Interest Success Rate</p>
              <h3 className="text-2xl font-bold text-green-500">{data.aggregate.mutual_rate}%</h3>
              <p className="text-xs text-dark-6">{data.aggregate.mutual_rate}% of interests become mutual</p>
            </div>
            <div className="mt-4">
              <Chart
                options={radialOptions}
                series={[parseFloat(data.aggregate.sent_rate), parseFloat(data.aggregate.mutual_rate)]}
                type="radialBar"
                height={280}
              />
            </div>
          </div>
        </div>

        {/* Score Efficiency */}
        <div className="col-span-12 xl:col-span-8">
          <Chart
            options={scoreOptions}
            series={scoreSeries}
            type="bar"
            height={350}
          />
          <div className="mt-4 p-4 bg-gray-50 rounded-lg text-sm dark:bg-dark-3">
             <p className="font-semibold mb-1">💡 AI Insight:</p>
             <p>Profiles with <b>AI Scores &gt; 80</b> have a <b>{(scoreSeries[0].data[0] || 0) > (scoreSeries[0].data[scoreSeries[0].data.length-1] || 0) ? 'higher' : 'lower'}</b> chance of being accepted. Current data suggests your matchmaking algorithm is <b>performing well</b>.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
