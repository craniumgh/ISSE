"use client";

import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState, useMemo } from "react";
import { NAV_DATA } from "./data";
import { ADMIN_NAV_DATA } from "./data/admin-nav";
import { SUPER_ADMIN_NAV_DATA } from "./data/super-admin-nav";
import { ArrowLeftIcon, ChevronUp } from "./icons";
import { MenuItem } from "./menu-item";
import { useSidebarContext } from "./sidebar-context";
import { useAuth } from "@/contexts/AuthContext";
import { apiClient } from "@/services/api/client";
import { isPrimaryEliteAdmin } from "@/services/api/high-class-profile.service";


export function Sidebar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { setIsOpen, isOpen, isMobile, toggleSidebar } = useSidebarContext();
  const [expandedItems, setExpandedItems] = useState<string[]>([]);
  const { admin, hasPermission } = useAuth();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const [chatUnreadCount, setChatUnreadCount] = useState(0);

  const currentFullUrl = useMemo(() => {
    const query = searchParams.toString();
    return pathname + (query ? `?${query}` : "");
  }, [pathname, searchParams]);

  // Determine which navigation to use based on pathname
  const baseNavData = useMemo(() => {
    if (pathname.startsWith('/super-admin')) {
      return SUPER_ADMIN_NAV_DATA;
    } else if (pathname.startsWith('/admin')) {
      return ADMIN_NAV_DATA;
    }
    return NAV_DATA; // Default navigation
  }, [pathname]);

  // Filter navigation based on permissions
  const currentNavData = useMemo(() => {
    return baseNavData.map((section: any) => ({
      ...section,
      items: section.items.filter((item: any) => {
        const hasMainPermission = item.permission ? hasPermission(item.permission) : true;
        if (!hasMainPermission) return false;
        if (item.primaryAdminOnly && !isPrimaryEliteAdmin(admin?.email)) return false;

        if (item.items && item.items.length > 0) {
          const permittedSubItems = item.items.filter((subItem: any) =>
            (subItem.permission ? hasPermission(subItem.permission) : true) &&
            (!subItem.primaryAdminOnly || isPrimaryEliteAdmin(admin?.email))
          );
          return permittedSubItems.length > 0;
        }

        return true;
      }).map((item: any) => {
        if (item.items && item.items.length > 0) {
          return {
            ...item,
            items: item.items.filter((subItem: any) =>
              (subItem.permission ? hasPermission(subItem.permission) : true) &&
              (!subItem.primaryAdminOnly || isPrimaryEliteAdmin(admin?.email))
            )
          };
        }

        if (item.url === '/admin/chat-support') {
          return {
            ...item,
            unreadCount: chatUnreadCount,
          };
        }

        return item;
      })
    })).filter((section: any) => section.items.length > 0);
  }, [baseNavData, hasPermission, chatUnreadCount, admin?.email]);

  const toggleExpanded = (title: string) => {
    setExpandedItems((prev) => (prev.includes(title) ? [] : [title]));
  };

  useEffect(() => {
    // Keep collapsible open, when it's subpage is active
    currentNavData.some((section: any) => {
      return section.items.some((item: any) => {
        return item.items.some((subItem: any) => {
          if (subItem.url === pathname) {
            if (!expandedItems.includes(item.title)) {
              setExpandedItems((prev) => [...prev, item.title]);
            }
            return true;
          }
          return false;
        });
      });
    });
  }, [pathname, currentNavData, expandedItems]);

  if (!mounted) return null;

  return (
    <>
      {/* Mobile Overlay */}
      {isMobile && isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 transition-opacity duration-300"
          onClick={() => setIsOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          "h-screen overflow-hidden border-r border-stroke bg-white transition-all duration-300 ease-in-out dark:border-stroke-dark dark:bg-gray-dark",
          isMobile ? "fixed left-0 top-0 z-50 shadow-lg" : "sticky top-0 shrink-0",
          isOpen ? "w-[290px]" : "w-0",
        )}
        aria-label="Main navigation"
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div className="flex h-full flex-col overflow-hidden">
          {/* Logo Section */}
          <div className="flex items-center justify-between px-6 py-8">
            <Link
              href={pathname.startsWith('/super-admin') ? '/super-admin/dashboard' : pathname.startsWith('/admin') ? '/admin/dashboard' : '/'}
              onClick={() => isMobile && toggleSidebar()}
              className="block"
            >
              <Logo />
            </Link>

            {isMobile && (
              <button
                onClick={toggleSidebar}
                className="text-dark-4 dark:text-dark-6 hover:text-primary transition-colors"
              >
                <span className="sr-only">Close Menu</span>
                <ArrowLeftIcon className="size-7" />
              </button>
            )}
          </div>

          {/* Navigation Items (Scrollable Area) */}
          <div className="custom-scrollbar flex-1 overflow-y-auto px-4 pb-10">
            {currentNavData.map((section) => (
              <div key={section.label} className="mb-6 last:mb-0">
                <h2 className="mb-4 px-2 text-xs font-semibold uppercase tracking-wider text-dark-5 dark:text-dark-6 opacity-60">
                  {section.label}
                </h2>

                <nav role="navigation" aria-label={section.label}>
                  <ul className="space-y-1">
                    {section.items.map((item: any) => (
                      <li key={item.title}>
                        {item.items.length ? (
                          <div className="space-y-1">
                            <MenuItem
                              isActive={item.items.some(
                                ({ url }: { url: string }) => url === currentFullUrl || url === pathname,
                              )}
                              onClick={() => toggleExpanded(item.title)}
                            >
                              <item.icon
                                className="size-5 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="flex-1 text-sm">{item.title}</span>
                              <ChevronUp
                                className={cn(
                                  "size-4 shrink-0 transition-transform duration-200",
                                  expandedItems.includes(item.title) ? "rotate-0" : "rotate-180",
                                )}
                                aria-hidden="true"
                              />
                            </MenuItem>

                            {expandedItems.includes(item.title) && (
                              <ul
                                className="ml-5 mt-1 space-y-1 border-l border-stroke pl-4 dark:border-stroke-dark"
                                role="menu"
                              >
                                {item.items.map((subItem: any) => (
                                  <li key={subItem.title} role="none">
                                    <MenuItem
                                      as="link"
                                      href={subItem.url}
                                      isActive={currentFullUrl === subItem.url || pathname === subItem.url}
                                      className="text-xs"
                                    >
                                      {subItem.title}
                                    </MenuItem>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ) : (
                          (() => {
                            const href =
                              "url" in item
                                ? item.url + ""
                                : "/" +
                                item.title.toLowerCase().split(" ").join("-");

                            return (
                              <MenuItem
                                as="link"
                                href={href}
                                isActive={currentFullUrl === href || pathname === href}
                              >
                                <item.icon
                                  className="size-5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="flex-1 text-sm">{item.title}</span>
                                {item.unreadCount > 0 && (
                                  <span className="ml-auto inline-flex min-w-[24px] items-center justify-center rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-white">
                                    {item.unreadCount > 99 ? '99+' : item.unreadCount}
                                  </span>
                                )}
                              </MenuItem>
                            );
                          })()
                        )}
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </>
  );
}
