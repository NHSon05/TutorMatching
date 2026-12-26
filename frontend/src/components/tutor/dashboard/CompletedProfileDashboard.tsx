"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { TutorLiveMatchedPostsFeed } from "@/components/tutor/TutorLiveMatchedPostsFeed";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { AccountResponse } from "@/lib/api/auth";
import {
  getTutorOverview,
  type TutorOverview,
} from "@/lib/api/tutor-workspace";

const modeNames: Record<string, string> = {
  ONLINE: "Trực tuyến",
  OFFLINE: "Trực tiếp",
  HYBRID: "Kết hợp",
};
const sessionStatuses: Record<
  string,
  { label: string; variant: BadgeVariant }
> = {
  SCHEDULED: { label: "Chờ học viên điểm danh", variant: "gray" },
  ATTENDED: { label: "Chờ gia sư hoàn thành", variant: "warning" },
  CONFIRMED: { label: "Hoàn thành", variant: "success" },
};
const linkClass =
  "text-sm font-medium text-brand underline transition-colors hover:text-brand-hover";

export interface CompletedProfileDashboardProps {
  account?: AccountResponse | null;
}

export function CompletedProfileDashboard({
  account,
}: CompletedProfileDashboardProps) {
  const query = useQuery({
    queryKey: ["tutor-overview", account?.id],
    queryFn: ({ signal }) => getTutorOverview(signal),
    enabled: !!account?.id,
    // Money and attendance to-dos must not come from an old cache entry.
    staleTime: 0,
  });
  const firstName = account?.fullName?.trim().split(/\s+/).at(-1) ?? "bạn";

  return (
    <div className="space-y-6 pb-12">
      <header>
        <h1 className="text-2xl font-semibold text-content-primary">
          Tổng quan
        </h1>
        <p className="mt-1 text-base text-content-secondary">
          {query.data
            ? query.data.todaySessions.length > 0
              ? `Chào ${firstName}, hôm nay bạn có ${query.data.todaySessions.length} buổi học`
              : `Chào ${firstName}, hôm nay bạn không có buổi học nào`
            : `Chào ${firstName}`}
        </p>
      </header>

      {query.isPending ? (
        <div role="status" aria-label="Đang tải tổng quan">
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      ) : query.isError ? (
        <Card className="space-y-3">
          <p role="alert" className="text-status-error">
            Không thể tải số liệu tổng quan.
          </p>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Thử lại
          </Button>
        </Card>
      ) : (
        <Overview data={query.data} />
      )}

      <TutorLiveMatchedPostsFeed />
    </div>
  );
}

function Overview({ data }: { data: TutorOverview }) {
  const metrics = [
    {
      value: data.activeLearners,
      label: "học sinh đang dạy",
      href: "/teaching-classes",
    },
    {
      value: data.todaySessions.length,
      label: "buổi học hôm nay",
      href: "/offers",
    },
    {
      value: data.newOpportunities,
      label: "cơ hội mới phù hợp",
      href: "/tutor",
    },
    {
      value: data.pendingRequests,
      label: "yêu cầu thuê chờ bạn phản hồi",
      href: "/request",
    },
  ];
  const todos = [
    !data.hasBankAccount && {
      text: "Khai báo tài khoản ngân hàng để học viên chuyển học phí",
      href: "/profile#bank-account",
    },
    data.paymentsToConfirm > 0 && {
      text: `Xác nhận đã nhận tiền cho ${data.paymentsToConfirm} khoản học phí`,
      href: "/teaching-classes",
    },
    data.sessionsToComplete > 0 && {
      text: `Xác nhận hoàn thành ${data.sessionsToComplete} buổi đã dạy`,
      href: "/teaching-classes",
    },
  ].filter((todo) => todo !== false);

  return (
    <>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <Card key={metric.label} className="flex flex-col justify-between">
            <div className="flex flex-col-reverse">
              <dt className="mt-2 text-base text-content-secondary">
                {metric.label}
              </dt>
              <dd className="text-3xl font-bold text-brand">{metric.value}</dd>
            </div>
            <Link
              href={metric.href}
              aria-label={`Xem chi tiết ${metric.label}`}
              className={`${linkClass} mt-4 inline-block`}
            >
              Xem chi tiết
            </Link>
          </Card>
        ))}
      </dl>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <section aria-labelledby="today-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2
              id="today-heading"
              className="text-lg font-semibold text-content-primary"
            >
              Lịch dạy hôm nay
            </h2>
            <Link href="/offers" className={linkClass}>
              Xem lịch
            </Link>
          </div>
          {data.todaySessions.length === 0 ? (
            <Card>
              <p className="text-content-secondary">
                Hôm nay bạn không có buổi học nào.
              </p>
            </Card>
          ) : (
            data.todaySessions.map((session) => {
              const status = sessionStatuses[session.status] ?? {
                label: session.status,
                variant: "gray" as const,
              };
              return (
                <Card key={session.sessionId} className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-content-primary">
                      {session.startTime.slice(0, 5)}–
                      {session.endTime.slice(0, 5)}
                    </span>
                    <Badge variant={status.variant} size="small">
                      {status.label}
                    </Badge>
                  </div>
                  <h3 className="font-bold text-content-primary">
                    {session.learnerName}
                  </h3>
                  <p className="text-sm text-content-secondary">
                    {[
                      session.subjectName,
                      modeNames[session.teachingMode] ?? session.teachingMode,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <Link
                    href={`/request/${session.hireRequestId}`}
                    className={linkClass}
                  >
                    Xem buổi học
                  </Link>
                </Card>
              );
            })
          )}
        </section>

        <section aria-labelledby="todo-heading" className="space-y-4">
          <h2
            id="todo-heading"
            className="text-lg font-semibold text-content-primary"
          >
            Việc cần làm
          </h2>
          <Card>
            {todos.length === 0 ? (
              <p className="text-content-secondary">
                Bạn không có việc nào đang chờ.
              </p>
            ) : (
              <ul className="space-y-3">
                {todos.map((todo) => (
                  <li key={todo.text}>
                    <Link
                      href={todo.href}
                      className="font-semibold text-content-primary hover:text-brand"
                    >
                      {todo.text} →
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      </div>
    </>
  );
}

export default CompletedProfileDashboard;
