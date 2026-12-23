"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/hooks/use-session";
import LandingView from "@/components/landing/LandingView";
import { LearnerDashboardClient } from "@/components/learner/LearnerDashboardClient";
import { TutorDashboardClient } from "@/components/tutor/dashboard/TutorDashboardClient";

export function HomeClientView({
  initialRole,
}: {
  initialRole?: string | null;
}) {
  const router = useRouter();
  const { data: account, isLoading } = useSession();

  const role = account?.role ?? (isLoading ? initialRole : null);
  const tutorStatus = account?.tutorProfileStatus;

  // 1. ADMIN -> điều hướng sang /admin/dashboard
  useEffect(() => {
    if (!isLoading && role === "ADMIN") {
      router.replace("/admin/dashboard");
    }
  }, [isLoading, role, router]);

  // 2. TUTOR với trạng thái chưa duyệt -> điều hướng sang /onboarding
  useEffect(() => {
    if (!isLoading && role === "TUTOR") {
      if (tutorStatus !== "APPROVED") {
        router.replace("/onboarding");
      }
    }
  }, [isLoading, role, tutorStatus, router]);

  if (role === "ADMIN") {
    return null;
  }

  if (role === "TUTOR") {
    if (tutorStatus !== "APPROVED") {
      return null;
    }
    return <TutorDashboardClient />;
  }

  if (role === "LEARNER") {
    return <LearnerDashboardClient />;
  }

  return <LandingView />;
}
