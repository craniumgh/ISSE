"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSidebarContext } from "../sidebar/sidebar-context";
import { MenuIcon } from "./icons";
import { ThemeToggleSwitch } from "./theme-toggle";
import { UserInfo } from "./user-info";
import { Notification } from "./notification";

export function Header() {
  const pathname = usePathname();
  const { toggleSidebar, isMobile } = useSidebarContext();

  const getPageTitle = () => {
    if (pathname.startsWith('/super-admin')) {
      if (pathname === '/super-admin/dashboard') return 'Super Admin Dashboard';
      if (pathname.includes('/admins')) return 'Admin Management';
      if (pathname.includes('/roles')) return 'Role Management';
      if (pathname.includes('/activity-logs')) return 'Activity Logs';
      if (pathname.includes('/system')) return 'System Settings';
      return 'Super Admin';
    } else if (pathname.startsWith('/admin')) {
      if (pathname === '/admin/dashboard') return 'Dashboard';
      if (pathname.includes('/high-class-profiles')) return 'High-Class Profiles';
      if (pathname.includes('/notifications')) return 'Notifications';
      if (pathname.includes('/users')) return 'User Management';
      if (pathname.includes('/plans')) return 'Subscription Plans';
      if (pathname.includes('/promo-codes')) return 'Promo Code Management';
      if (pathname.includes('/reports')) return 'Reports Management';
      if (pathname.includes('/documents')) return 'Document Verification';
      if (pathname.includes('/analytics')) return 'Analytics & Statistics';
      if (pathname.includes('/admins')) return 'Admin Management';
      if (pathname.includes('/profile')) return 'Profile';
      if (pathname.includes('/settings')) return 'Settings';
      return "ISSE Global Admin";
    }
    return "ISSE Global";
  };

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stroke bg-white px-4 py-5 shadow-1 dark:border-stroke-dark dark:bg-gray-dark md:px-5 2xl:px-10">
      <button
        onClick={toggleSidebar}
        className="rounded-lg border px-1.5 py-1 dark:border-stroke-dark dark:bg-[#020D1A] hover:dark:bg-[#FFFFFF1A] lg:hidden"
      >
        <MenuIcon />
        <span className="sr-only">Toggle Sidebar</span>
      </button>

      {isMobile && (
        <Link href={"/admin/dashboard"} className="ml-2 max-[430px]:hidden min-[375px]:ml-4 flex items-center gap-2">
          <img
            src="/ISSE-removebg-preview.png"
            alt="ISSE Global Logo"
            className="h-9 w-auto object-contain dark:brightness-0 dark:invert"
          />
        </Link>
      )}

      <div className="max-xl:hidden">
        <h1 className="mb-0.5 text-heading-5 font-bold text-dark dark:text-white">
          {getPageTitle()}
        </h1>
        <p className="font-semibold text-xs text-primary dark:text-[#C5A059]">ISSE Global Admissions & Control Center</p>
      </div>

      <div className="flex flex-1 items-center justify-end gap-2 min-[375px]:gap-4">
        <ThemeToggleSwitch />

        <Notification />

        <div className="shrink-0">
          <UserInfo />
        </div>
      </div>
    </header>
  );
}
