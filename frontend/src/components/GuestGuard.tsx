"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/hooks/use-session";
import { useAuthStore } from "@/stores/use-auth-store";
import type { TutorProfileStatus, UserRole } from "@/types/user";
import { AUTH_IN_TYPES } from "@/lib/navigation/transition-types";
import { safeNextPath } from "@/lib/auth/post-login-redirect";

export function getHomeRouteForRole(
  role?: UserRole | "ADMIN" | "LEARNER" | "TUTOR" | string | null,
  tutorProfileStatus?: TutorProfileStatus | string | null,
  next?: string | null
): string {
  if (role === "ADMIN") return "/admin/dashboard";
  if (role === "TUTOR") {
    if (
      tutorProfileStatus === "DRAFT" ||
      tutorProfileStatus === "PENDING_REVIEW" ||
      tutorProfileStatus === "REJECTED"
    ) {
      return "/onboarding";
    }
    return "/";
  }
  return (role === "LEARNER" && safeNextPath(next)) || "/";
}

export interface GuestGuardProps {
  children: ReactNode;
  initialRole?: string | null;
}

/**
 * GuestGuard: Chặn người dùng đã xác thực (đã đăng nhập) truy cập vào các trang chỉ dành cho khách
 * như /login, /register, /select-role.
 *
 * Nếu người dùng đã đăng nhập:
 * - Điều hướng tự động về trang tương ứng theo vai trò (ADMIN -> /admin/dashboard, TUTOR -> /onboarding hoặc /, LEARNER -> `next` hoặc /).
 * - Không render nội dung form (tránh chớp UI form đăng nhập).
 */
export function GuestGuard({ children, initialRole }: GuestGuardProps) {
  const router = useRouter();
  const { data: sessionAccount, isLoading } = useSession();
  const storeUser = useAuthStore((state) => state.user);

  // initialRole is an SSR hint from the layout; layouts are not re-rendered on
  // client navigation, so it goes stale after logout. Trust it only while the
  // session query is still resolving.
  const pendingRole = isLoading ? initialRole : null;
  const activeRole = sessionAccount?.role ?? storeUser?.role ?? pendingRole;
  const activeTutorStatus =
    sessionAccount?.tutorProfileStatus ?? storeUser?.tutorProfileStatus;
  const isAuthenticated = Boolean(sessionAccount || storeUser || pendingRole);

  useEffect(() => {
    if (isAuthenticated) {
      // Read from the URL so nested guards (layout and page) agree on the destination.
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(getHomeRouteForRole(activeRole, activeTutorStatus, next), {
        transitionTypes: AUTH_IN_TYPES,
      });
    }
  }, [
    activeRole,
    activeTutorStatus,
    isAuthenticated,
    isLoading,
    initialRole,
    router,
    storeUser,
  ]);

  // Khi đã xác thực, không hiển thị form khách
  if (isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
