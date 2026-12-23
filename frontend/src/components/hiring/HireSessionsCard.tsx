import type { HireSessionDto } from "@/lib/api/hire-requests";
import type { HireTrackingAction } from "@/hooks/use-hire-requests";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const sessionStatuses: Record<string, { label: string; variant: BadgeVariant }> =
  {
    SCHEDULED: { label: "Chưa học", variant: "gray" },
    TAUGHT: { label: "Chờ học viên xác nhận", variant: "warning" },
    CONFIRMED: { label: "Đã học", variant: "success" },
  };

export function HireSessionsCard({
  sessions,
  onTrack,
  isTracking = false,
}: {
  sessions: HireSessionDto[];
  onTrack?: (action: HireTrackingAction) => void;
  isTracking?: boolean;
}) {
  if (sessions.length === 0) return null;
  const settled = sessions.filter((s) => s.status === "CONFIRMED").length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-semibold">
          Các buổi học ({settled}/{sessions.length} đã xác nhận)
        </CardTitle>
        <p className="text-sm text-content-secondary">
          Gia sư điểm danh sau khi buổi học kết thúc, học viên xác nhận. Quá 3
          ngày không phản hồi, buổi học được tính là đã học.
        </p>
      </CardHeader>
      <CardContent>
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
                {session.canMarkTaught && (
                  <Button
                    variant="brand"
                    size="small"
                    aria-label={`Điểm danh ${name}`}
                    disabled={isTracking}
                    onClick={() =>
                      onTrack?.({ kind: "markTaught", sessionId: session.id })
                    }
                  >
                    Điểm danh đã dạy
                  </Button>
                )}
                {session.canConfirm && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="success"
                      size="small"
                      aria-label={`Xác nhận đã học ${name}`}
                      disabled={isTracking}
                      onClick={() =>
                        onTrack?.({
                          kind: "confirmSession",
                          sessionId: session.id,
                          attended: true,
                        })
                      }
                    >
                      Đã học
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
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
