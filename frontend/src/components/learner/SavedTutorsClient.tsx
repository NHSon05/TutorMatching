"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueries } from "@tanstack/react-query";
import { TutorCard } from "@/components/tutors/TutorCard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuthenticatedAccount } from "@/hooks/use-authenticated-account";
import { useSavedTutors } from "@/hooks/use-saved-tutor";
import { ApiError } from "@/lib/api/http";
import { getTutorById } from "@/lib/api/tutors";

const pageSize = 12;

export function SavedTutorsClient() {
  const account = useAuthenticatedAccount();
  const saved = useSavedTutors(account.id);
  const [requestedPage, setPage] = useState(1);
  const items = saved.data ?? [];
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const profiles = useQueries({
    queries: items
      .slice((page - 1) * pageSize, page * pageSize)
      .map(({ tutorProfileId }) => ({
        queryKey: ["public-tutor-detail", tutorProfileId],
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          getTutorById(tutorProfileId, signal),
        meta: { public: true },
        retry: false,
      })),
  });
  const failed = profiles.filter(
    ({ isError, error }) =>
      isError && !(error instanceof ApiError && error.status === 404)
  );
  const isLoading =
    saved.isPending || profiles.some((profile) => profile.isPending);
  const visible = profiles.flatMap((profile) =>
    profile.isSuccess ? [profile.data] : []
  );

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold text-content-primary">
        Gia sư đã lưu
      </h1>
      {isLoading && <p role="status">Đang tải gia sư đã lưu…</p>}
      {(saved.isError || failed.length > 0) && (
        <Card className="space-y-3">
          <p role="alert" className="text-status-error">
            Không thể tải đầy đủ gia sư đã lưu.
          </p>
          <Button
            variant="secondary"
            onClick={() => {
              if (saved.isError) void saved.refetch();
              failed.forEach((profile) => void profile.refetch());
            }}
          >
            Thử lại
          </Button>
        </Card>
      )}
      {!isLoading &&
        !saved.isError &&
        failed.length === 0 &&
        visible.length === 0 && (
          <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 md:min-h-[70vh] text-center">
            <p>
              {items.length
                ? "Không có hồ sơ khả dụng trên trang này."
                : "Bạn chưa lưu gia sư nào."}
            </p>
            <Button asChild variant="tertiary">
              <Link href="/tutors">Tìm gia sư</Link>
            </Button>
          </div>
        )}
      {visible.length > 0 && (
        <ul aria-label="Gia sư đã lưu" className="space-y-4">
          {visible.map((tutor) => (
            <li key={tutor.id}>
              <TutorCard tutor={tutor} />
            </li>
          ))}
        </ul>
      )}
      {pageCount > 1 && (
        <nav
          aria-label="Phân trang gia sư đã lưu"
          className="flex flex-wrap items-center gap-3"
        >
          <Button
            variant="secondary"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            Trang trước
          </Button>
          <span aria-live="polite">
            Trang {page} / {pageCount}
          </span>
          <Button
            variant="secondary"
            disabled={page === pageCount}
            onClick={() => setPage(page + 1)}
          >
            Trang sau
          </Button>
        </nav>
      )}
    </section>
  );
}
