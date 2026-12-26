"use client";

import Link from "next/link";
import { useInProgressHires } from "@/hooks/use-in-progress-hires";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function TeachingClassesClient() {
  const { list, items, details } = useInProgressHires();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-content-primary">
          Học sinh đang dạy
        </h1>
        <p className="mt-1 text-base text-content-secondary">
          Theo dõi buổi học và học phí của các lớp bạn đang đảm nhiệm.
        </p>
      </div>

      {list.isPending ? (
        <div role="status" aria-label="Đang tải danh sách học sinh">
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      ) : list.isError ? (
        <Card className="space-y-3">
          <p role="alert" className="text-status-error">
            Không thể tải danh sách học sinh.
          </p>
          <Button variant="secondary" onClick={() => void list.refetch()}>
            Thử lại
          </Button>
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <p className="text-content-secondary">
            Bạn chưa có học sinh nào. Khi bạn nhận một yêu cầu thuê, học sinh sẽ
            xuất hiện tại đây.
          </p>
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {items.map((item, index) => {
            const detail = details[index]?.data;
            const sessions = detail?.sessions ?? [];
            const toMark = sessions.filter((s) => s.canComplete).length;
            return (
              <li key={item.id}>
                <Card className="flex h-full flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <h2 className="text-lg font-semibold text-content-primary">
                      {item.learner.displayName}
                    </h2>
                    {details[index]?.isPending ? (
                      <Skeleton className="h-10 w-full rounded-lg" />
                    ) : !detail ? (
                      <p className="text-sm text-content-secondary">
                        Không tải được chi tiết lớp học.
                      </p>
                    ) : (
                      <>
                        <p className="text-sm text-content-secondary">
                          {detail.currentTerms.priceVnd.toLocaleString("vi-VN")}{" "}
                          đ/buổi
                          {(sessions.length > 0 || detail.paidSessions > 0) &&
                            ` · Đã học ${sessions.filter((s) => s.status === "CONFIRMED").length} buổi · Đã thanh toán ${detail.paidSessions} buổi`}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {detail.allowedActions.some(
                            (a) =>
                              a === "confirmTransfer" ||
                              (a === "confirmCash" && !detail.billsPerLesson)
                          ) && (
                            <Badge variant="warning">
                              Cần xác nhận đã nhận tiền
                            </Badge>
                          )}
                          {detail.unpaidLessons > 0 && (
                            <Badge variant="warning">
                              {`${detail.unpaidLessons} buổi chưa thanh toán`}
                            </Badge>
                          )}
                          {toMark > 0 && (
                            <Badge variant="warning">
                              {`${toMark} buổi cần xác nhận hoàn thành`}
                            </Badge>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                  <Button asChild variant="secondary" size="small">
                    <Link href={`/request/${item.id}`}>Xem chi tiết</Link>
                  </Button>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
