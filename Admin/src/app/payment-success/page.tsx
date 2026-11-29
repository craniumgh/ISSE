"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function PaymentSuccessPage() {
    const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
    const [errorMessage, setErrorMessage] = useState("");

    useEffect(() => {
        const urlParams = new URLSearchParams(window.location.search);
        const payload = {
            razorpay_payment_id: urlParams.get("razorpay_payment_id"),
            razorpay_payment_link_id: urlParams.get("razorpay_payment_link_id"),
            razorpay_payment_link_reference_id: urlParams.get("razorpay_payment_link_reference_id"),
            razorpay_payment_link_status: urlParams.get("razorpay_payment_link_status"),
            razorpay_signature: urlParams.get("razorpay_signature"),
        };

        const paymentStatus = payload.razorpay_payment_link_status;

        if (paymentStatus === "paid") {
            verifyPayment(payload);
        } else {
            setStatus("error");
            setErrorMessage(`Payment status: ${paymentStatus || "Cancelled or Failed"}`);
        }
    }, []);

    async function verifyPayment(payload: any) {
        try {
            const response = await fetch("/api/subscription/process-payment", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (data.success) {
                setStatus("success");
            } else {
                setStatus("error");
                setErrorMessage(data.message || "Something went wrong while verifying your payment.");
            }
        } catch (error) {
            console.error("Verification error:", error);
            setStatus("error");
            setErrorMessage("Network error. Please check your connection.");
        }
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 dark:bg-gray-900 sm:px-6 lg:px-8">
            <div className="w-full max-w-md space-y-8 rounded-2xl bg-white p-10 shadow-xl dark:bg-gray-800">
                <div className="text-center">
                    <div className="flex justify-center mb-8">
                        <img
                            src="/images/logo/logo.png"
                            alt="Roy's Tea Logo"
                            className="h-14 w-auto object-contain"
                        />
                    </div>

                    {status === "loading" && (
                        <div className="space-y-4">
                            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                            <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                                Verifying Payment...
                            </h2>
                            <p className="text-gray-600 dark:text-gray-400">
                                Please wait while we confirm your transaction with Razorpay.
                            </p>
                        </div>
                    )}

                    {status === "success" && (
                        <div className="space-y-4">
                            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
                                <svg
                                    className="h-10 w-10 text-green-600 dark:text-green-400"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M5 13l4 4L19 7"
                                    />
                                </svg>
                             </div>
                            <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                                Payment Successful!
                            </h2>
                            <p className="text-gray-600 dark:text-gray-400">
                                Congratulations! Your subscription is now active. You can now access all premium features of Roy's Tea.
                            </p>
                            <div className="pt-6">
                                <Link
                                    href="/"
                                    className="inline-flex items-center rounded-xl bg-primary px-8 py-3 text-base font-semibold text-white shadow-sm transition-all hover:bg-primary-dark focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                                >
                                    Go to Dashboard
                                </Link>
                            </div>
                        </div>
                    )}

                    {status === "error" && (
                        <div className="space-y-4">
                            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30">
                                <svg
                                    className="h-10 w-10 text-red-600 dark:text-red-400"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M6 18L18 6M6 6l12 12"
                                    />
                                </svg>
                            </div>
                            <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                                Verification Failed
                            </h2>
                            <p className="text-gray-600 dark:text-gray-400">{errorMessage}</p>
                            <div className="pt-6">
                                <Link
                                    href="/pricing"
                                    className="inline-flex items-center rounded-xl bg-primary px-8 py-3 text-base font-semibold text-white shadow-sm transition-all hover:bg-primary-dark focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                                >
                                    Try Again
                                </Link>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
