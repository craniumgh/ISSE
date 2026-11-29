import "@/css/satoshi.css";
import "@/css/style.css";

import { Sidebar } from "@/components/Layouts/sidebar";

import "flatpickr/dist/flatpickr.min.css";
import "jsvectormap/dist/jsvectormap.css";

import { Header } from "@/components/Layouts/header";
import type { Metadata } from "next";
import NextTopLoader from "nextjs-toploader";
import type { PropsWithChildren } from "react";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: {
    template: "%s | ISSE Global Admin",
    default: "ISSE Global - Admissions & Institutional Admin Command Center",
  },
  description:
    "ISSE Global Management Portal - Manage cohort applications, candidate admissions, institutional partnerships, and platform settings.",
  icons: {
    icon: "/ISSE-removebg-preview.png",
    shortcut: "/ISSE-removebg-preview.png",
    apple: "/ISSE-removebg-preview.png",
  },
};

export default function RootLayout({ children }: PropsWithChildren) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>
          <NextTopLoader color="#C5A059" showSpinner={false} />
          {children}
        </Providers>
      </body>
    </html>
  );
}
