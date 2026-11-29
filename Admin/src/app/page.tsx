'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { adminAuthService } from '@/services/api/admin.service';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    // Check if admin is authenticated
    // Check both admin_token (from adminAuthService) and token (from generic auth)
    const adminToken = typeof window !== 'undefined' ? localStorage.getItem('admin_token') : null;
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    const isAuthenticated = adminAuthService.isAuthenticated() || !!token || !!adminToken;
    
    if (isAuthenticated) {
      // If logged in, redirect to dashboard
      router.replace('/admin/dashboard');
    } else {
      // If not logged in, redirect to login
      router.replace('/auth/admin/login');
    }
  }, [router]);

  // Show loading state while redirecting
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-dhol-500 border-r-transparent"></div>
        <p className="mt-4 text-dark-5">Loading...</p>
      </div>
    </div>
  );
}

