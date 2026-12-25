import type { Metadata } from "next";
import { AuthGuard } from "@/components/AuthGuard";
import { SavedTutorsClient } from "@/components/learner/SavedTutorsClient";

export const metadata: Metadata = { title: "Gia sư đã lưu" };

export default function SavedTutorsPage() {
  return (
    <AuthGuard role="LEARNER">
      <SavedTutorsClient />
    </AuthGuard>
  );
}
