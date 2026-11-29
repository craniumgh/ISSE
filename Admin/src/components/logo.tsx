export function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 shadow-md border border-[#C5A059]/40 shrink-0">
        <span className="font-black text-sm tracking-tight text-white flex items-center">
          <span className="text-[#C5A059]">I</span>SSE
        </span>
      </div>
      <div className="flex flex-col text-left">
        <span className="text-lg font-black tracking-tight text-slate-900 dark:text-white leading-none">
          ISSE <span className="text-[#C5A059] font-serif italic">Global</span>
        </span>
        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mt-1">
          Admin Portal
        </span>
      </div>
    </div>
  );
}
