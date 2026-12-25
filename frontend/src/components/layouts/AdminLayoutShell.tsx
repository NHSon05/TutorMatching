"use client";

import * as React from "react";
import Logo from "@assets/logo/Logo";
import AdminSidebar from "@/components/navigation/AdminSidebar";
import { CloseIcon, MenuIcon } from "../icons";
import { Avatar } from "@/components/ui/avatar";
import { useSession } from "@/hooks/use-session";
import { toUserDisplay } from "@/lib/auth/user-display";

export function AdminLayoutShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const { data: account } = useSession();
  const user = toUserDisplay(account, "Quản trị viên");

  return (
    <div className="min-h-screen flex bg-surface-base text-content-primary">
      {/* Desktop Sidebar */}
      <div className="hidden md:flex h-screen sticky top-0 shrink-0">
        <AdminSidebar />
      </div>

      {/* Mobile Drawer Backdrop & Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-64 max-w-xs bg-surface-base h-full shadow-2xl z-10 flex flex-col">
            <div className="absolute top-4 right-4 z-20">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1 rounded-lg text-content-secondary hover:text-content-primary hover:bg-gray-100 dark:hover:bg-gray-800"
                aria-label="Đóng thanh điều hướng"
              >
                <CloseIcon className="w-6 h-6" />
              </button>
            </div>
            <AdminSidebar onCloseMobile={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="bg-gray-50 flex-1 flex flex-col min-w-0">
        {/* Desktop Top Header Bar */}
        <header className="h-16 border-b border-border-default px-6 flex items-center justify-between bg-surface-base sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 rounded-xl border border-border-default text-content-secondary hover:text-content-primary hover:bg-gray-50 dark:hover:bg-gray-800"
              aria-label="Mở menu điều hướng"
            >
              <MenuIcon className="w-5 h-5" />
            </button>
            <div className="md:hidden flex items-center gap-2">
              <Logo size={28} />
              <span className="font-bold text-base text-content-primary">
                Edora Admin
              </span>
            </div>
            <span className="hidden md:inline text-sm font-semibold text-content-secondary">
              Quản trị Edora
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* User Pill (same session data as the sidebar card) */}
            <div className="flex items-center gap-2">
              <Avatar
                src={user.avatarSrc}
                alt={user.name}
                fallbackText={user.initials}
                size="small"
                data-testid="admin-header-avatar"
              />
              <span
                className="hidden sm:inline max-w-40 truncate text-sm font-semibold text-gray-800 dark:text-gray-200"
                title={user.name}
              >
                {user.name}
              </span>
            </div>
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 w-full max-w-7xl mx-auto p-6 sm:p-8 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

export default AdminLayoutShell;
