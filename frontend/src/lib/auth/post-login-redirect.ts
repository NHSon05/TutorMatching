import type { useRouter } from "next/navigation";
import type { TutorProfileStatus, UserRole } from "@/types";
import { AUTH_IN_TYPES } from "@/lib/navigation/transition-types";

type ReplaceRouter = Pick<ReturnType<typeof useRouter>, "replace">;

/** Adds the page to return to after signing in, e.g. `/login?next=%2Ftutors%2F1`. */
export function withNext(path: string, next?: string): string {
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}

/** Accepts only paths on this site, so a crafted link cannot send users elsewhere after sign-in. */
export function safeNextPath(next?: string | null): string | null {
  if (!next?.startsWith("/")) return null;
  try {
    const url = new URL(next, "http://internal");
    if (url.origin !== "http://internal" || url.pathname.startsWith("//")) return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

/**
 * Destination after any successful sign-in (password or Google): admins go to the dashboard,
 * tutors without an approved profile go to onboarding, learners return to `next`, everyone else goes home.
 */
export function postSignInPath(
  role: UserRole,
  tutorProfileStatus?: TutorProfileStatus | null,
  next?: string | null,
): string {
  if (role === "ADMIN") return "/admin/dashboard";
  if (role === "TUTOR" && tutorProfileStatus !== "APPROVED") return "/onboarding";
  return (role === "LEARNER" && safeNextPath(next)) || "/";
}

export function redirectAfterSignIn(
  router: ReplaceRouter,
  role: UserRole,
  tutorProfileStatus?: TutorProfileStatus | null,
  next?: string | null,
): void {
  // Replace, not push: Back must skip the login page, which would bounce signed-in users forward again.
  router.replace(postSignInPath(role, tutorProfileStatus, next), { transitionTypes: AUTH_IN_TYPES });
}
