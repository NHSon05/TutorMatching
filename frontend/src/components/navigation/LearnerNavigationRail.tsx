"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavigationRail, NavItem } from "@/components/ui/navigation-rail";
import Logo from "@assets/logo/Logo";
import {
  CalendarIcon,
  DashboardIcon,
  MessagesIcon,
  RequestIcon,
  SettingsIcon,
  TutorsIcon,
} from "../icons";
import { useUIStore } from "@/stores/use-ui-store";
import { useMessengerBadge } from "@/hooks/use-messenger-badge";
import { AuthenticatedAccountContext } from "@/hooks/use-authenticated-account";
import { Avatar } from "@/components/ui/avatar";
import { toUserDisplay } from "@/lib/auth/user-display";

export function LearnerNavigationRail() {
  const pathname = usePathname();
  // Same account object the top bar receives from LearnerShell (session-backed).
  const account = React.useContext(AuthenticatedAccountContext);
  const user = toUserDisplay(account, "Học viên");
  const unreadMessages = useMessengerBadge();
  const mode = useUIStore((state) => state.mode);

  const isCollapsed = mode === "collapsed";

  return (
    <aside
      aria-label="Learner Side Navigation"
      className="hidden md:flex shrink-0 h-screen sticky top-0 z-30"
    >
      <NavigationRail
        mode={mode}
        expandedWidth={260}
        height="100%"
        className="h-full dark:border-gray-800 bg-white dark:bg-gray-900 shadow-2xs"
        header={
          <div className="w-full flex flex-col">
            <div className="w-full flex items-center justify-between pt-2 px-2">
              <Link href="/" className="flex items-center gap-2">
                <Logo size={32} />
                {!isCollapsed && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xl bg-linear-to-r from-brand to-sky-400 bg-clip-text text-transparent font-bold">
                      Edora
                    </span>
                  </div>
                )}
              </Link>
            </div>
          </div>
        }
        footer={
          <div className="w-full space-y-3">
            {!isCollapsed && (
              <div className="p-4 rounded-2xl bg-[#f0edff] dark:bg-indigo-950/40 text-center space-y-2.5 border border-indigo-100/80 dark:border-indigo-900/40">
                <p className="text-sm text-gray-700 dark:text-gray-300 font-medium leading-relaxed">
                  Nâng cấp lên pro để sử dụng nhiều tính năng
                </p>
                <button
                  type="button"
                  className="w-full py-2 px-4 rounded-xl bg-linear-to-r from-brand to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Nâng cấp</span>
                </button>
              </div>
            )}
            {isCollapsed ? (
              <Link
                href="/profile"
                title={`Học viên ${user.name}`}
                aria-label={`Hồ sơ của ${user.name}`}
                className="block w-fit mx-auto rounded-full"
              >
                <Avatar
                  src={user.avatarSrc}
                  alt={user.name}
                  fallbackText={user.initials}
                  data-testid="rail-avatar"
                />
              </Link>
            ) : (
              <Link
                href="/profile"
                aria-label={`Hồ sơ của ${user.name}`}
                className="flex items-center gap-3 p-1 rounded-lg bg-gray-50 dark:bg-gray-800/60 border border-gray-200/60 dark:border-gray-700/60 hover:border-brand/30 transition-colors"
              >
                <Avatar
                  src={user.avatarSrc}
                  alt={user.name}
                  fallbackText={user.initials}
                  data-testid="rail-avatar"
                />
                <div className="flex flex-col min-w-0 flex-1">
                  <span
                    className="text-base font-semibold text-neutral-900 dark:text-white truncate"
                    title={user.name}
                  >
                    {user.name}
                  </span>
                  <span className="text-xs text-content-secondary">
                    Học viên
                  </span>
                </div>
              </Link>
            )}
          </div>
        }
      >
        <NavItem
          id="dashboard"
          label="Trang chủ"
          href="/"
          icon={<DashboardIcon />}
          selected={pathname === "/"}
        />
        <NavItem
          id="tutors"
          label="Danh sách gia sư"
          href="/tutors"
          icon={<TutorsIcon />}
          selected={pathname.startsWith("/tutors")}
        />
        <NavItem
          id="hire-requests"
          label="Yêu cầu thuê"
          href="/learner/requests"
          icon={<RequestIcon />}
          selected={pathname.startsWith("/learner/requests")}
        />
        <NavItem
          id="my-tutors"
          label="Gia sư của tôi"
          href="/learner/my-tutors"
          icon={<TutorsIcon />}
          badgeColor="blue"
          badgeVariant="secondary"
          selected={pathname === "/learner/my-tutors"}
        />
        <NavItem
          id="schedule"
          label="Lịch học"
          href="/learner/schedule"
          icon={<CalendarIcon />}
          badgeColor="green"
          badgeVariant="secondary"
          selected={pathname === "/learner/schedule"}
        />
        <NavItem
          id="messages"
          label="Tin nhắn"
          href="/messages"
          icon={<MessagesIcon />}
          badge={unreadMessages > 0 ? unreadMessages : undefined}
          badgeColor="red"
          badgeVariant="primary"
          selected={pathname === "/messages"}
        />
        <NavItem
          id="settings"
          label="Cài đặt tài khoản"
          href="/settings"
          icon={<SettingsIcon />}
          selected={pathname === "/settings"}
        />
      </NavigationRail>
    </aside>
  );
}

export default LearnerNavigationRail;
