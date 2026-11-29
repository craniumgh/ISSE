import { Sidebar } from "@/components/Layouts/sidebar";
import { Header } from "@/components/Layouts/header";
import { Providers } from "@/app/providers";
import NextTopLoader from "nextjs-toploader";
import { PropsWithChildren, Suspense } from "react";

import { GlobalToast } from "@/components/ui/GlobalToast";

export default function AdminLayout({ children }: PropsWithChildren) {
  return (
    <Providers>
      <NextTopLoader color="#E84C6F" showSpinner={false} />
      <GlobalToast />
      <div className="flex min-h-screen">
        <Suspense fallback={null}>
          <Sidebar />
        </Suspense>
        <div className="relative flex flex-1 min-w-0 flex-col bg-gray-2 dark:bg-[#020d1a]">
          <Header />
          <main className="mx-auto w-full max-w-screen-2xl overflow-hidden p-4 md:p-6 2xl:p-10">
            {children}
          </main>
        </div>
      </div>
    </Providers>
  );
}

