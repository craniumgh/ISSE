'use client';

import { useEffect, Suspense } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SigninWithPassword from "@/components/Auth/SigninWithPassword";
import { Logo } from "@/components/logo";
import { adminAuthService } from "@/services/api/admin.service";

export default function AdminLoginPage() {
  const router = useRouter();

  useEffect(() => {
    // Check if admin is already logged in
    const adminToken = typeof window !== 'undefined' ? localStorage.getItem('admin_token') : null;
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    const isAuthenticated = adminAuthService.isAuthenticated() || !!token || !!adminToken;
    
    if (isAuthenticated) {
      router.replace('/admin/dashboard');
    }
  }, [router]);

  return (
    <div className="min-h-screen relative flex flex-col items-center justify-center bg-gradient-to-br from-[#0B1120] via-[#0F172A] to-[#050811] p-4 sm:p-6 overflow-hidden">
      {/* Ambient Lighting Gradients */}
      <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[600px] h-[350px] bg-[#C5A059]/10 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute -bottom-40 right-10 w-[450px] h-[300px] bg-blue-600/10 blur-[140px] rounded-full pointer-events-none" />

      {/* Main Content Container */}
      <div className="relative z-10 w-full max-w-md">
        {/* Header Branding */}
        <div className="text-center mb-7">
          <Link href="/" className="inline-flex justify-center mb-4 transition-transform hover:scale-105">
            <div className="flex items-center gap-3 px-4 py-2 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md shadow-lg">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-black border border-[#C5A059]/40 shadow-inner">
                <span className="font-black text-sm tracking-tight text-white">
                  <span className="text-[#C5A059]">I</span>SSE
                </span>
              </div>
              <div className="flex flex-col text-left">
                <span className="text-lg font-black tracking-tight text-white leading-none">
                  ISSE <span className="text-[#C5A059] font-serif italic">Global</span>
                </span>
                <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-400 mt-0.5">
                  Executive Admin Portal
                </span>
              </div>
            </div>
          </Link>

          <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
            Admin Authentication
          </h1>
          <p className="text-xs text-slate-400 font-medium mt-1.5 max-w-xs mx-auto">
            Authorized personnel login for admissions, partnerships, and operations management.
          </p>
        </div>

        {/* Login Card */}
        <div className="rounded-3xl bg-slate-900/80 border border-slate-800/90 shadow-2xl backdrop-blur-xl p-6 sm:p-8">
          <Suspense fallback={
            <div className="py-12 text-center text-slate-400 text-sm flex items-center justify-center gap-2">
              <span className="animate-spin w-4 h-4 border-2 border-[#C5A059] border-t-transparent rounded-full" />
              <span>Loading secure portal...</span>
            </div>
          }>
            <SigninWithPassword />
          </Suspense>
        </div>

        {/* Footer info */}
        <div className="mt-6 text-center text-[11px] text-slate-500 font-medium">
          <p>&copy; {new Date().getFullYear()} ISSE Global Secretariat &bull; Institute of Soft Skills & Employability</p>
        </div>
      </div>
    </div>
  );
}

