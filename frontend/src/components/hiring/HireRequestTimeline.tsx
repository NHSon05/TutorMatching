import { useState } from "react";
import type { HireDetail } from "@/lib/api/hire-requests";
import { formatVietnamDateTime } from "@/lib/date-time";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { hireStatuses } from "./hire-status";

const days = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];
export function HireRequestTimeline({ detail }: { detail: HireDetail }) {
  const [isOpen, setIsOpen] = useState(false);
  const actorName = (id?: string | null) =>
    id === detail.learner.id
      ? detail.learner.displayName
      : id === detail.tutor.id
        ? detail.tutor.displayName
        : "Không có thông tin người thực hiện";
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="small"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      >
        Lịch sử yêu cầu
      </Button>
      <Dialog
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Lịch sử yêu cầu"
        maxWidth="xl"
      >
        <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-2">
          <section aria-label="Lịch sử trạng thái">
            <ol className="space-y-3">
              {[...detail.history]
                .sort((a, b) => a.sequence - b.sequence)
                .map((event) => {
                  const status = hireStatuses[event.toStatus] ?? {
                    label: event.toStatus,
                    variant: "gray" as const,
                  };
                  return (
                    <li
                      key={event.sequence}
                      className="p-3 border border-border-default rounded-lg space-y-2"
                    >
                      <p className="text-base font-bold">
                        <span>{event.sequence}</span> —{" "}
                        {event.fromStatus
                          ? (hireStatuses[event.fromStatus]?.label ??
                            event.fromStatus)
                          : "Tạo yêu cầu"}{" "}
                        → <Badge variant={status.variant}>{status.label}</Badge>
                      </p>
                      <p className="text-base text-content">
                        Người thực hiện:
                        <span className="font-semibold">
                          {" "}
                          {actorName(event.actorId)}
                        </span>
                      </p>
                      <time
                        dateTime={event.createdAt}
                        className="text-base text-content"
                      >
                        Vào lúc: {formatVietnamDateTime(event.createdAt)}
                      </time>
                      {event.reason && (
                        <p className="whitespace-pre-wrap">
                          Lý do: {event.reason}
                        </p>
                      )}
                    </li>
                  );
                })}
            </ol>
          </section>
          {detail.proposals.length > 0 && (
            <section>
              <h3 className="font-semibold mb-3">Lịch sử đề xuất</h3>
              <ol aria-label="Lịch sử đề xuất" className="space-y-3">
                {[...detail.proposals]
                  .sort((a, b) => a.sequence - b.sequence)
                  .map((proposal) => (
                    <li
                      key={proposal.sequence}
                      className="p-3 border border-border-default rounded-lg space-y-1"
                    >
                      <p className="font-semibold">
                        Đề xuất #{proposal.sequence} —{" "}
                        {actorName(proposal.senderId)}
                      </p>
                      <p>
                        {proposal.terms.priceVnd.toLocaleString("vi-VN")} đ/buổi
                      </p>
                      {proposal.terms.schedules.map((slot, i) => (
                        <p key={i}>
                          {days[slot.dayOfWeek - 1]}: {slot.startTime} –{" "}
                          {slot.endTime}
                        </p>
                      ))}
                      {proposal.note && (
                        <p className="whitespace-pre-wrap">{proposal.note}</p>
                      )}
                      <time
                        dateTime={proposal.createdAt}
                        className="text-sm text-content-secondary"
                      >
                        {formatVietnamDateTime(proposal.createdAt)}
                      </time>
                    </li>
                  ))}
              </ol>
            </section>
          )}
        </div>
      </Dialog>
    </>
  );
}
