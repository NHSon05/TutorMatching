"use client";

import * as React from "react";
import type { HireSessionDto, HireTermsDto } from "@/lib/api/hire-requests";
import type { HireTrackingAction } from "@/hooks/use-hire-requests";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TextField } from "@/components/ui/text-field";

const sessionStatuses: Record<
  string,
  { label: string; variant: BadgeVariant }
> = {
  SCHEDULED: { label: "Chưa kết thúc", variant: "gray" },
  TAUGHT: { label: "Chờ học viên điểm danh", variant: "warning" },
  CONFIRMED: { label: "Đã học", variant: "success" },
};

export function HireSessionsCard({
  sessions,
  paidSessions,
  billsPerLesson,
  terms,
  acceptedAt,
  canAdd,
  onTrack,
  isTracking = false,
}: {
  sessions: HireSessionDto[];
  /** Lessons covered by every payment received so far. */
  paidSessions: number;
  /** No course: lessons are not limited by what was paid. */
  billsPerLesson: boolean;
  terms: HireTermsDto;
  acceptedAt?: string;
  canAdd: boolean;
  onTrack?: (action: HireTrackingAction) => void;
  isTracking?: boolean;
}) {
  if (sessions.length === 0 && paidSessions === 0 && !canAdd) return null;
  const settled = sessions.filter((s) => s.status === "CONFIRMED").length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-semibold">
          Các buổi học ({settled} đã học / {paidSessions} đã thanh toán)
        </CardTitle>
        <p className="text-sm text-content-secondary">
          Gia sư tạo buổi học và xác nhận khi buổi học kết thúc, sau đó học viên
          điểm danh. Quá 3 ngày không phản hồi, buổi học được tính là đã học.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {canAdd && (
          // A new lesson remounts the form, so it is cleared only after the server accepted it.
          <AddSessionForm
            key={sessions.length}
            terms={terms}
            acceptedAt={acceptedAt}
            remaining={billsPerLesson ? null : paidSessions - sessions.length}
            onTrack={onTrack}
            isTracking={isTracking}
          />
        )}
        {sessions.length === 0 ? (
          <p className="text-sm text-content-secondary">
            {canAdd
              ? "Chưa có buổi học nào. Hãy tạo buổi đầu tiên."
              : "Gia sư chưa tạo buổi học nào."}
          </p>
        ) : (
          <ol aria-label="Danh sách buổi học" className="space-y-2">
            {sessions.map((session) => {
              const status = sessionStatuses[session.status] ?? {
                label: session.status,
                variant: "gray" as const,
              };
              const name = `buổi ${session.sequence}`;
              return (
                <li
                  key={session.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-default p-3"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-semibold text-content-primary">
                      Buổi {session.sequence}
                    </span>
                    <span className="text-content-secondary">
                      {session.date.split("-").reverse().join("/")} ·{" "}
                      {session.startTime.slice(0, 5)}–
                      {session.endTime.slice(0, 5)}
                    </span>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {session.canMarkTaught && (
                      <Button
                        variant="brand"
                        size="small"
                        aria-label={`Xác nhận kết thúc ${name}`}
                        disabled={isTracking}
                        onClick={() =>
                          onTrack?.({
                            kind: "markTaught",
                            sessionId: session.id,
                          })
                        }
                      >
                        Xác nhận kết thúc
                      </Button>
                    )}
                    {session.canRemove && (
                      <Button
                        variant="secondary"
                        size="small"
                        aria-label={`Xóa ${name}`}
                        disabled={isTracking}
                        onClick={() =>
                          onTrack?.({
                            kind: "removeSession",
                            sessionId: session.id,
                          })
                        }
                      >
                        Xóa
                      </Button>
                    )}
                    {session.canConfirm && (
                      <>
                        <Button
                          variant="success"
                          size="small"
                          aria-label={`Điểm danh ${name}`}
                          disabled={isTracking}
                          onClick={() =>
                            onTrack?.({
                              kind: "confirmSession",
                              sessionId: session.id,
                              attended: true,
                            })
                          }
                        >
                          Điểm danh
                        </Button>
                        <Button
                          variant="secondary"
                          size="small"
                          aria-label={`Báo chưa học ${name}`}
                          disabled={isTracking}
                          onClick={() =>
                            onTrack?.({
                              kind: "confirmSession",
                              sessionId: session.id,
                              attended: false,
                            })
                          }
                        >
                          Chưa học
                        </Button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

function AddSessionForm({
  terms,
  acceptedAt,
  remaining,
  onTrack,
  isTracking,
}: {
  terms: HireTermsDto;
  acceptedAt?: string;
  /** Null when the number of lessons is open. */
  remaining: number | null;
  onTrack?: (action: HireTrackingAction) => void;
  isTracking: boolean;
}) {
  const [date, setDate] = React.useState("");
  const [startTime, setStartTime] = React.useState(
    terms.schedules[0]?.startTime.slice(0, 5) ?? ""
  );

  return (
    <form
      aria-label="Tạo buổi học"
      className="space-y-3 rounded-lg border border-border-default p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!isTracking) onTrack?.({ kind: "addSession", date, startTime });
      }}
    >
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <TextField
          label="Ngày học"
          type="date"
          required
          // The agreed start date is only a plan. "sv-SE" formats as yyyy-MM-dd.
          min={
            acceptedAt &&
            new Date(acceptedAt).toLocaleDateString("sv-SE", {
              timeZone: "Asia/Ho_Chi_Minh",
            })
          }
          value={date}
          onChange={(e) => setDate(e.target.value)}
          isFullWidth
        />
        <TextField
          label="Giờ bắt đầu"
          type="time"
          required
          value={startTime}
          onChange={(e) => setStartTime(e.target.value)}
          isFullWidth
        />
        <Button type="submit" variant="brand" disabled={isTracking}>
          Tạo buổi học
        </Button>
      </div>
      <p className="text-sm text-content-secondary">
        Mỗi buổi {terms.durationMinutes} phút theo thỏa thuận.
        {remaining !== null &&
          ` Còn ${remaining} buổi của khóa học có thể tạo.`}
      </p>
    </form>
  );
}
