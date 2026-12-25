import type { Metadata } from "next";
import LoginCard from "@/components/auth/LoginCard";
import { GuestGuard } from "@/components/GuestGuard";

export const metadata: Metadata = {
  title: "Đăng nhập | Edora",
  description: "Đăng nhập vào hệ thống Edora.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next: rawNext } = await searchParams;
  const next = typeof rawNext === "string" ? rawNext : undefined;
  return (
    <GuestGuard>
      <LoginCard next={next} />
    </GuestGuard>
  );
}
