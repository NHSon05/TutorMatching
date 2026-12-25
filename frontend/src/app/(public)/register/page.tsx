import type { Metadata } from "next";
import RegisterCard from "@/components/auth/RegisterCard";
import { GuestGuard } from "@/components/GuestGuard";

export const metadata: Metadata = {
  title: "Đăng ký",
  description: "Bắt đầu tạo tài khoản.",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next: rawNext } = await searchParams;
  const next = typeof rawNext === "string" ? rawNext : undefined;
  return (
    <GuestGuard>
      <RegisterCard next={next} />
    </GuestGuard>
  );
}
