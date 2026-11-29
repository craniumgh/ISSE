"use client";
import { EmailIcon, PasswordIcon } from "@/assets/icons";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import React, { useState, useEffect } from "react";
import InputGroup from "../FormElements/InputGroup";

export default function SigninWithPassword() {
  const [data, setData] = useState({
    email: process.env.NEXT_PUBLIC_DEMO_USER_MAIL || "",
    password: process.env.NEXT_PUBLIC_DEMO_USER_PASS || "",
  });

  const [errors, setErrors] = useState({
    email: "",
    password: "",
    general: "",
  });

  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const searchParams = useSearchParams();

  useEffect(() => {
    const errorParam = searchParams.get("error");
    const messageParam = searchParams.get("message");
    
    if (errorParam === "session_expired") {
      setErrors(prev => ({
        ...prev,
        general: messageParam || "Your session has expired because you logged in from another device."
      }));
    }
  }, [searchParams]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setData({
      ...data,
      [name]: value,
    });
    
    // Clear error for this field when user starts typing
    if (errors[name as keyof typeof errors]) {
      setErrors({
        ...errors,
        [name]: "",
        general: "",
      });
    }
  };

  const validateForm = () => {
    const newErrors = {
      email: "",
      password: "",
      general: "",
    };

    // Email validation
    if (!data.email.trim()) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      newErrors.email = "Please enter a valid email address";
    }

    // Password validation
    if (!data.password) {
      newErrors.password = "Password is required";
    } else if (data.password.length < 6) {
      newErrors.password = "Password must be at least 6 characters";
    }

    setErrors(newErrors);
    return !newErrors.email && !newErrors.password;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Validate form
    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setErrors({ email: "", password: "", general: "" });

    try {
      // Mock login - Frontend only
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: data.email,
          password: data.password,
        }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        // Store token and user data in localStorage and cookie
        if (typeof window !== 'undefined') {
          const token = result.token;
          const user = result.user;
          
          // Save token as both 'token' and 'admin_token' for compatibility
          localStorage.setItem('token', token);
          localStorage.setItem('admin_token', token);
          localStorage.setItem('user', JSON.stringify(user));
          localStorage.setItem('admin_data', JSON.stringify(user));
          
          // Set cookie for middleware (7 days)
          document.cookie = `token=${token}; path=/; max-age=${60 * 60 * 24 * 7}`;
          document.cookie = `admin_token=${token}; path=/; max-age=${60 * 60 * 24 * 7}`;
        }

        // Check for redirect parameter in URL
        const urlParams = new URLSearchParams(window.location.search);
        const redirectTo = urlParams.get('redirect');
        
        if (redirectTo) {
          window.location.href = redirectTo;
        } else {
          // Redirect to admin dashboard
          window.location.href = '/admin/dashboard';
        }
      } else {
        setErrors({
          ...errors,
          general: result.error || 'Invalid email or password. Please try again.',
        });
        setLoading(false);
      }
    } catch (error) {
      console.error('Login error:', error);
      setErrors({
        ...errors,
        general: 'Unable to connect to server. Please try again.',
      });
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errors.general && (
        <div className="rounded-2xl bg-rose-500/10 p-4 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center gap-2.5">
          <svg
            className="h-5 w-5 text-rose-500 flex-shrink-0"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
              clipRule="evenodd"
            />
          </svg>
          <p>{errors.general}</p>
        </div>
      )}

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
          Email Address <span className="text-[#C5A059]">*</span>
        </label>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
            <EmailIcon />
          </span>
          <input
            type="email"
            placeholder="admin@isseglobal.com"
            name="email"
            value={data.email}
            onChange={handleChange}
            required
            className="w-full rounded-xl border border-slate-700/80 bg-slate-800/60 py-3.5 pl-12 pr-4 text-sm text-white placeholder-slate-500 outline-none transition focus:border-[#C5A059] focus:ring-2 focus:ring-[#C5A059]/20"
          />
        </div>
        {errors.email && (
          <p className="mt-1 text-xs text-rose-400 font-semibold">{errors.email}</p>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
            Password <span className="text-[#C5A059]">*</span>
          </label>
        </div>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
            <PasswordIcon />
          </span>
          <input
            type={showPassword ? "text" : "password"}
            placeholder="••••••••"
            name="password"
            value={data.password}
            onChange={handleChange}
            required
            className="w-full rounded-xl border border-slate-700/80 bg-slate-800/60 py-3.5 pl-12 pr-12 text-sm text-white placeholder-slate-500 outline-none transition focus:border-[#C5A059] focus:ring-2 focus:ring-[#C5A059]/20"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#C5A059] transition cursor-pointer"
          >
            {showPassword ? (
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.542 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
              </svg>
            ) : (
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
            )}
          </button>
        </div>
        {errors.password && (
          <p className="mt-1 text-xs text-rose-400 font-semibold">{errors.password}</p>
        )}
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={loading}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C5A059] via-[#D4AF37] to-[#B38C44] hover:from-[#B38C44] hover:to-[#9E7A37] p-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-[#C5A059]/20 transition-all hover:shadow-[#C5A059]/30 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-solid border-slate-950 border-t-transparent" />
              Authenticating...
            </span>
          ) : (
            'Access Admin Portal →'
          )}
        </button>
      </div>
    </form>
  );
}
