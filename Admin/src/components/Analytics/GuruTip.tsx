"use client";

import React from "react";

interface GuruTipProps {
  title: string;
  content: string;
  type?: 'info' | 'success' | 'warning' | 'ai';
  actionLabel?: string;
  onAction?: () => void;
}

export default function GuruTip({ title, content, type = 'info', actionLabel, onAction }: GuruTipProps) {
  const styles = {
    info: "bg-blue-50 border-blue-100 text-blue-900 dark:bg-blue-900/10 dark:border-blue-800/30",
    success: "bg-green-50 border-green-100 text-green-900 dark:bg-green-900/10 dark:border-green-800/30",
    warning: "bg-amber-50 border-amber-100 text-amber-900 dark:bg-amber-900/10 dark:border-amber-800/30",
    ai: "bg-purple-50 border-purple-100 text-purple-900 dark:bg-purple-900/10 dark:border-purple-800/30",
  };

  const icons = {
    info: "💡",
    success: "🚀",
    warning: "⚠️",
    ai: "🤖",
  };

  return (
    <div className={`p-6 rounded-2xl border ${styles[type]} transition-all duration-300 hover:shadow-md mb-8`}>
      <div className="flex items-start gap-4">
        <span className="text-3xl">{icons[type]}</span>
        <div className="flex-1">
          <h5 className="font-bold text-lg mb-1">{title}</h5>
          <p className="text-sm opacity-90 leading-relaxed font-medium">
            {content}
          </p>
          {actionLabel && (
             <button 
                onClick={onAction}
                className="mt-4 px-4 py-1.5 bg-white/50 dark:bg-black/20 border border-current/20 rounded-lg text-xs font-bold hover:bg-white/80 dark:hover:bg-black/40 transition-colors"
             >
                {actionLabel}
             </button>
          )}
        </div>
      </div>
    </div>
  );
}
