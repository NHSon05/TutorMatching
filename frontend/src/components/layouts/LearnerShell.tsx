"use client";

import * as React from "react";
import Link from "next/link";
import { LearnerNavigationRail } from "@/components/navigation/LearnerNavigationRail";
import { DashboardTopBar } from "@/components/learner/DashboardTopBar";
import type { AccountResponse } from "@/lib/api/auth";
import { AuthenticatedAccountContext } from "@/hooks/use-authenticated-account";

export function LearnerShell({
  account,
  children,
}: {
  account: AccountResponse;
  children: React.ReactNode;
}) {
  // Top bar and sidebar both read the same session account, so name/avatar never diverge.
  const user = {
    name: account.fullName || "Học viên",
    avatar: account.avatarUrl ?? null,
    role: "Học viên",
  };

  return (
    <AuthenticatedAccountContext.Provider value={account}>
      <div className="min-h-screen flex bg-gray-50 dark:bg-gray-950">
        {/* Sidebar bên trái */}
        <LearnerNavigationRail />
        {/* Vùng giao diện chính bên phải */}
        <div className="flex-1 min-w-0 flex flex-col w-full">
          <main className="min-w-0 mx-auto w-full px-4 sm:px-6 lg:px-8 py-4">
            <DashboardTopBar user={user} />
            <Link
              href="/learner/saved-tutors"
              className="mb-4 inline-block font-semibold text-brand md:hidden"
            >
              Đã lưu
            </Link>
            {children}
          </main>
        </div>
      </div>
    </AuthenticatedAccountContext.Provider>
  );
}
