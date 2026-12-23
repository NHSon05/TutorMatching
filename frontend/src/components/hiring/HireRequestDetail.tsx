"use client";

import * as React from "react";
import Link from "next/link";
import type { HireTrackingAction } from "@/hooks/use-hire-requests";
import { HireSessionsCard } from "./HireSessionsCard";
import { HireRequestTimeline } from "./HireRequestTimeline";
import { hireStatuses as statusConfig } from "./hire-status";
import { NegotiationPanel } from "./NegotiationPanel";
import { formatVietnamDateTime } from "@/lib/date-time";
import type {
  HireDetail,
  HirePaymentDto,
  HireTermsDto,
} from "@/lib/api/hire-requests";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { TextArea } from "@/components/ui/text-area";
import { CloseRequestDialog } from "./CloseRequestDialog";
import { PaymentCheckoutDialog } from "./PaymentCheckoutDialog";
import { LeaveReviewDialog } from "./LeaveReviewDialog";
import { HireReviewCard } from "./HireReviewCard";

export interface HireRequestDetailProps {
  detail: HireDetail;
  onAccept?: () => void;
  onReject?: (reason: string) => void;
  onCancel?: (reason?: string) => void | Promise<void>;
  onComplete?: (reason?: string) => void | Promise<void>;
  onInitiatePayment?: () => Promise<HirePaymentDto | undefined>;
  onConfirmPayment?: (paymentId: string) => void | Promise<void>;
  onTrack?: (action: HireTrackingAction) => void;
  onConfirmCash?: () => void | Promise<void>;
  onSubmitReview?: (payload: {
    rating: number;
    comment?: string;
  }) => void | Promise<void>;
  onReplyReview?: (reply: string) => void | Promise<void>;
  onRefresh?: () => void | Promise<HireDetail | undefined>;
  isAccepting?: boolean;
  isRejecting?: boolean;
  isCancelling?: boolean;
  isCompleending?: boolean;
  isInitiatingPayment?: boolean;
  isConfirmingPayment?: boolean;
  isTracking?: boolean;
  isSubmittingReview?: boolean;
  isReplyingReview?: boolean;
  errorMessage?: string | null;
  isConflict?: boolean;
  reasonDraft?: string;
  onReasonDraftChange?: (reason: string) => void;
}

const dayNames: Record<number, string> = {
  1: "Thứ 2",
  2: "Thứ 3",
  3: "Thứ 4",
  4: "Thứ 5",
  5: "Thứ 6",
  6: "Thứ 7",
  7: "Chủ nhật",
};

const modeNames: Record<string, string> = {
  ONLINE: "Trực tuyến (Online)",
  OFFLINE: "Gặp trực tiếp (Offline)",
  HYBRID: "Kết hợp (Hybrid)",
};

const paymentStatuses: Record<
  string,
  { label: string; variant: BadgeVariant }
> = {
  UNPAID: { label: "Chưa thanh toán học phí", variant: "warning" },
  PENDING: { label: "Chưa thanh toán học phí", variant: "warning" },
  AWAITING_CONFIRMATION: {
    label: "Chờ gia sư xác nhận đã nhận tiền",
    variant: "warning",
  },
  PAID: { label: "Đã thanh toán học phí", variant: "success" },
  REFUND_PENDING: { label: "Chờ hoàn tiền", variant: "warning" },
  REFUNDED: { label: "Đã hoàn tiền", variant: "success" },
};

/** "2026-12-08" -> "08/12/2026", same format as the session list. */
const formatDate = (isoDate: string) => isoDate.split("-").reverse().join("/");

function formatVnd(amount: number) {
  return new Intl.NumberFormat("vi-VN").format(amount) + " đ";
}

export function HireRequestDetail({
  detail,
  onAccept,
  onReject,
  onCancel,
  onComplete,
  onInitiatePayment,
  onConfirmPayment,
  onConfirmCash,
  onTrack,
  onSubmitReview,
  onReplyReview,
  onRefresh,
  isAccepting = false,
  isRejecting = false,
  isCancelling = false,
  isCompleending = false,
  isInitiatingPayment = false,
  isConfirmingPayment = false,
  isTracking = false,
  isSubmittingReview = false,
  isReplyingReview = false,
  errorMessage = null,
  isConflict = false,
  reasonDraft,
  onReasonDraftChange,
}: HireRequestDetailProps) {
  const [internalReason, setInternalReason] = React.useState("");
  const [reasonError, setReasonError] = React.useState<string | null>(null);
  const [showRejectForm, setShowRejectForm] = React.useState(false);
  const [closeDialogAction, setCloseDialogAction] = React.useState<
    "cancel" | "complete" | null
  >(null);
  const [activePayment, setActivePayment] =
    React.useState<HirePaymentDto | null>(detail.latestPayment ?? null);
  const [isPaymentOpen, setIsPaymentOpen] = React.useState(false);
  const [isReviewOpen, setIsReviewOpen] = React.useState(false);

  // Sync from props during render (avoids setState-in-effect cascades).
  const [prevLatestPayment, setPrevLatestPayment] = React.useState(
    detail.latestPayment
  );
  if (detail.latestPayment !== prevLatestPayment) {
    setPrevLatestPayment(detail.latestPayment);
    if (detail.latestPayment) {
      setActivePayment(detail.latestPayment);
    }
  }

  const reason = reasonDraft !== undefined ? reasonDraft : internalReason;
  const setReason = (val: string) => {
    if (onReasonDraftChange) onReasonDraftChange(val);
    else setInternalReason(val);
  };

  const statusInfo = statusConfig[detail.status] || {
    label: detail.status,
    variant: "gray" as BadgeVariant,
  };

  // Permissions come from the backend's allowedActions so the UI can never
  // drift from domain rules (legacy requests, session-loading state, hidden reviews).
  const canAccept = detail.allowedActions.includes("accept");
  const canReject = detail.allowedActions.includes("reject");
  const canCancel = detail.allowedActions.includes("cancel");
  const canComplete = detail.allowedActions.includes("complete");
  const canPay = detail.allowedActions.includes("pay");
  const canReview = detail.allowedActions.includes("review");
  const canReplyReview = Boolean(
    detail.review && detail.allowedActions.includes("replyReview")
  );
  const isCash = detail.paymentMethod === "CASH";
  const canConfirmCash = detail.allowedActions.includes("confirmCash");
  const canConfirmTransfer =
    detail.allowedActions.includes("confirmTransfer") && detail.latestPayment;
  const canConfirmRefund = detail.allowedActions.includes("confirmRefund");
  const canIssueBill = detail.allowedActions.includes("issueBill");
  const hasPaid = detail.paidSessions > 0;
  const { billsPerLesson, unpaidLessons } = detail;
  const unpaidVnd =
    unpaidLessons *
    (detail.finalAgreement?.terms ?? detail.currentTerms).priceVnd;
  // Lessons completed after an unanswered code was created can be added to a new one.
  const showsOpenBill =
    detail.paymentStatus === "PENDING" &&
    (detail.latestPayment?.billingSessions ?? 0) >= unpaidLessons;
  const unpaidText = `${unpaidLessons} buổi · ${formatVnd(unpaidVnd)}`;
  // Per lesson, "unpaid" and "paid" only mean something once lessons were completed.
  const paymentStatus =
    billsPerLesson &&
    unpaidLessons > 0 &&
    detail.paymentStatus !== "AWAITING_CONFIRMATION"
      ? {
          label: `${unpaidLessons} buổi chưa thanh toán`,
          variant: "warning" as const,
        }
      : (billsPerLesson && detail.paymentStatus === "UNPAID") ||
          !detail.paymentStatus
        ? undefined
        : paymentStatuses[detail.paymentStatus];
  const hasRefund =
    detail.paymentStatus === "REFUND_PENDING" ||
    detail.paymentStatus === "REFUNDED";
  const sessions = detail.sessions ?? [];
  // The backend withholds "complete" until tuition is paid, a lesson took place and none is open.
  const completeBlockedReason =
    detail.status !== "ACCEPTED" || canComplete || !detail.paymentStatus
      ? null
      : detail.paymentStatus === "AWAITING_CONFIRMATION"
        ? canConfirmTransfer
          ? `Học viên báo đã chuyển ${formatVnd(canConfirmTransfer.amountVnd)} với nội dung ${canConfirmTransfer.transferReference}. Kiểm tra tài khoản trước khi xác nhận.`
          : "Đã báo chuyển khoản. Đang chờ gia sư xác nhận đã nhận tiền."
        : unpaidLessons > 0
          ? `Cần thanh toán ${unpaidText} đã học trước khi hoàn tất.`
          : hasPaid || billsPerLesson
            ? "Chỉ hoàn tất được khi có ít nhất một buổi đã học và mọi buổi học đều đã hoàn thành."
            : isCash
              ? canConfirmCash
                ? "Xác nhận đã nhận tiền mặt từ học viên trước khi hoàn tất."
                : "Thanh toán tiền mặt trực tiếp cho gia sư; gia sư sẽ xác nhận đã nhận."
              : "Cần thanh toán học phí trước khi xác nhận hoàn tất việc học.";
  // Preview only; the backend calculates the recorded amount.
  const refundPreviewVnd =
    hasPaid && detail.latestPayment
      ? Math.max(
          0,
          detail.paidSessions -
            sessions.filter((s) => s.status !== "SCHEDULED").length
        ) * detail.latestPayment.unitPriceVnd
      : 0;

  const handleOpenPayment = async () => {
    // Also for an open payment: the backend returns the same one with a QR for
    // the tutor's current bank account.
    if (onInitiatePayment) {
      const created = await onInitiatePayment();
      if (created) {
        setActivePayment(created);
        setIsPaymentOpen(true);
      }
    }
  };

  const handleRejectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed) {
      setReasonError(
        "Nhập lý do từ 1 đến 1000 ký tự, không chỉ chứa khoảng trắng."
      );
      return;
    }
    if (trimmed.length > 1000) {
      setReasonError("Lý do không được vượt quá 1000 ký tự.");
      return;
    }
    setReasonError(null);
    onReject?.(trimmed);
  };

  const renderTerms = (terms: HireTermsDto, title: string) => (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-lg font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-base">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <span className="text-content-secondary">Ngày bắt đầu: </span>
            <span className="font-medium text-content-primary">
              {formatDate(terms.startDate)}
            </span>
          </div>
          <div>
            <span className="text-content-secondary">Học phí: </span>
            <span className="font-semibold text-base">
              {formatVnd(terms.priceVnd)} / buổi
            </span>
          </div>
          <div>
            <span className="text-content-secondary">
              Tần suất & Thời lượng:{" "}
            </span>
            <span className="font-medium text-content-primary">
              {terms.sessionsPerWeek} buổi/tuần • {terms.durationMinutes}{" "}
              phút/buổi
            </span>
          </div>
          <div>
            <span className="text-content-secondary">Hình thức học: </span>
            <span className="font-medium text-content-primary">
              {modeNames[terms.teachingMode] || terms.teachingMode}
            </span>
          </div>
          {(terms.locationDetail ||
            terms.provinceCode ||
            terms.districtCode) && (
            <div className="sm:col-span-2">
              <span className="text-content-secondary">Địa điểm học: </span>
              <span className="font-medium text-content-primary">
                {[terms.locationDetail, terms.districtCode, terms.provinceCode]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </div>
          )}
        </div>

        <div>
          <span className="text-content-secondary block mb-1 font-medium">
            Lịch học trong tuần:
          </span>
          <div className="flex flex-wrap gap-2">
            {terms.schedules.map((s, idx) => (
              <span
                key={idx}
                className="inline-flex items-center px-2.5 py-1 rounded-lg text-base font-medium bg-gray-100 text-gray-800 border border-gray-200"
              >
                {dayNames[s.dayOfWeek] || `Thứ ${s.dayOfWeek}`}: {s.startTime} -{" "}
                {s.endTime}
              </span>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <Card>
        <div className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-default pb-4 mb-4">
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-bold text-content-primary">
                  Chi tiết yêu cầu thuê gia sư
                </h1>
                <Badge
                  role="status"
                  aria-label="Trạng thái yêu cầu"
                  variant={statusInfo.variant}
                  appearance="solid"
                  shape="pill"
                >
                  {statusInfo.label}
                </Badge>
                {(detail.status === "ACCEPTED" ||
                  detail.status === "COMPLETED" ||
                  hasRefund ||
                  unpaidLessons > 0) &&
                  paymentStatus && (
                    <Badge variant={paymentStatus.variant} shape="pill">
                      {isCash ? "Tiền mặt · " : "Chuyển khoản · "}
                      {paymentStatus.label}
                    </Badge>
                  )}
              </div>
            </div>
            <Link
              href="/messages"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors"
            >
              Nhắn tin
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-3 bg-surface-card rounded-xl border border-border-default">
              <span className="text-content-secondary block text-sm">
                Học viên
              </span>
              <span className="font-semibold text-content-primary text-base">
                {detail.learner.displayName}
              </span>
            </div>
            <div className="p-3 bg-surface-card rounded-xl border border-border-default">
              <span className="text-content-secondary block text-sm">
                Gia sư
              </span>
              <span className="font-semibold text-content-primary text-base">
                {detail.tutor.displayName}
              </span>
            </div>
          </div>

          {/* Action buttons (pay/review/cancel/complete) when permitted */}
          {(canPay ||
            canIssueBill ||
            canConfirmCash ||
            canConfirmTransfer ||
            canReview ||
            canCancel ||
            canComplete ||
            completeBlockedReason) && (
            <div className="space-y-2 mt-4">
              <div className="flex flex-wrap justify-end gap-2">
                {canIssueBill && (
                  <Button
                    variant="brand"
                    size="medium"
                    onClick={() => void handleOpenPayment()}
                    isLoading={isInitiatingPayment}
                    disabled={isInitiatingPayment}
                  >
                    {showsOpenBill
                      ? "Xem mã thanh toán"
                      : `${detail.paymentStatus === "PENDING" ? "Tạo lại mã, cộng dồn" : "Tạo mã thanh toán"} (${unpaidText})`}
                  </Button>
                )}
                {canPay && (
                  <Button
                    variant="brand"
                    size="medium"
                    onClick={() => void handleOpenPayment()}
                    isLoading={isInitiatingPayment}
                    disabled={isInitiatingPayment || isConfirmingPayment}
                  >
                    Thanh toán học phí
                  </Button>
                )}
                {canConfirmCash && (
                  <Button
                    variant="brand"
                    size="medium"
                    onClick={() => void onConfirmCash?.()}
                    isLoading={isConfirmingPayment}
                    disabled={isConfirmingPayment}
                  >
                    {billsPerLesson
                      ? `Đã nhận tiền mặt (${unpaidText})`
                      : "Xác nhận đã nhận tiền mặt"}
                  </Button>
                )}
                {canConfirmTransfer && (
                  <>
                    <Button
                      variant="brand"
                      size="medium"
                      disabled={isTracking}
                      onClick={() =>
                        onTrack?.({
                          kind: "resolveTransfer",
                          paymentId: canConfirmTransfer.id,
                          received: true,
                        })
                      }
                    >
                      Đã nhận được tiền
                    </Button>
                    <Button
                      variant="secondary"
                      size="medium"
                      disabled={isTracking}
                      onClick={() =>
                        onTrack?.({
                          kind: "resolveTransfer",
                          paymentId: canConfirmTransfer.id,
                          received: false,
                        })
                      }
                    >
                      Chưa nhận được
                    </Button>
                  </>
                )}
                {canReview && (
                  <Button
                    variant="brand"
                    size="medium"
                    onClick={() => setIsReviewOpen(true)}
                    isLoading={isSubmittingReview}
                    disabled={isSubmittingReview}
                  >
                    Đánh giá
                  </Button>
                )}
                {(canComplete || completeBlockedReason) && (
                  <Button
                    variant="success"
                    size="medium"
                    onClick={() => setCloseDialogAction("complete")}
                    isLoading={isCompleending}
                    disabled={
                      isAccepting ||
                      isRejecting ||
                      isCancelling ||
                      isCompleending ||
                      completeBlockedReason !== null
                    }
                  >
                    Hoàn tất
                  </Button>
                )}
                {canCancel && (
                  <Button
                    variant="secondary"
                    size="medium"
                    onClick={() => setCloseDialogAction("cancel")}
                    isLoading={isCancelling}
                    disabled={
                      isAccepting ||
                      isRejecting ||
                      isCancelling ||
                      isCompleending
                    }
                  >
                    Hủy
                  </Button>
                )}
              </div>
              {(canIssueBill && !showsOpenBill) ||
              (canConfirmCash && billsPerLesson) ? (
                <p className="text-sm text-content-secondary text-end">
                  Thu ngay sau buổi học, hoặc để cộng dồn rồi thu một lần cho
                  mọi buổi chưa trả.
                </p>
              ) : null}
              {completeBlockedReason && (
                <p className="text-sm text-status-warning font-medium text-end">
                  {completeBlockedReason}
                </p>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Conflict / Error Banner */}
      {isConflict && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-base flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
        >
          <div>
            <p className="font-semibold">
              Dữ liệu yêu cầu đã được cập nhật bởi thao tác khác.
            </p>
            <p className="text-amber-800 text-xs mt-0.5">
              Nội dung bạn đang nhập đã được giữ lại. Vui lòng làm mới dữ liệu
              để kiểm tra trạng thái mới nhất trước khi gửi lại.
            </p>
          </div>
          {onRefresh && (
            <Button
              variant="brand"
              size="small"
              onClick={onRefresh}
              className="shrink-0"
            >
              Làm mới ngay
            </Button>
          )}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-base"
        >
          {errorMessage}
        </div>
      )}

      {hasRefund && detail.refundAmountVnd != null && (
        <Card
          role="region"
          aria-label="Hoàn học phí"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <div>
            <p className="font-semibold text-content-primary">
              {detail.paymentStatus === "REFUNDED"
                ? `Gia sư đã hoàn ${formatVnd(detail.refundAmountVnd)} cho học viên.`
                : `Gia sư cần hoàn ${formatVnd(detail.refundAmountVnd)} cho học viên.`}
            </p>
            <p className="text-sm text-content-secondary">
              Tính theo số buổi chưa học. Hai bên tự chuyển khoản, hệ thống chỉ
              ghi nhận.
            </p>
          </div>
          {canConfirmRefund && (
            <Button
              variant="brand"
              disabled={isTracking}
              onClick={() => onTrack?.({ kind: "confirmRefund" })}
            >
              Đã nhận tiền hoàn
            </Button>
          )}
        </Card>
      )}

      <HireSessionsCard
        sessions={sessions}
        paidSessions={detail.paidSessions}
        billsPerLesson={billsPerLesson}
        terms={detail.finalAgreement?.terms ?? detail.currentTerms}
        acceptedAt={detail.finalAgreement?.acceptedAt}
        canAdd={detail.allowedActions.includes("addSession")}
        onTrack={onTrack}
        isTracking={isTracking}
      />

      {/* Final Agreement (if accepted) */}
      {detail.finalAgreement && (
        <Card className="border-status-success bg-emerald-50/40">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-bold text-neutral-900">
                Thỏa thuận đã thống nhất
              </CardTitle>
              <Badge variant="success" appearance="solid">
                Đã chốt
              </Badge>
            </div>
            <p className="text-sm text-status-success">
              Được chấp nhận lúc{" "}
              {formatVietnamDateTime(detail.finalAgreement.acceptedAt)}
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            <p>
              Ngày bắt đầu: {formatDate(detail.finalAgreement.terms.startDate)}
            </p>
            <p>
              {detail.finalAgreement.terms.sessionsPerWeek} buổi/tuần •{" "}
              {detail.finalAgreement.terms.durationMinutes} phút/buổi
            </p>
            <p>
              Hình thức học:{" "}
              {modeNames[detail.finalAgreement.terms.teachingMode] ||
                detail.finalAgreement.terms.teachingMode}
            </p>
            {(detail.finalAgreement.terms.locationDetail ||
              detail.finalAgreement.terms.provinceCode ||
              detail.finalAgreement.terms.districtCode) && (
              <p>
                Địa điểm học:{" "}
                {[
                  detail.finalAgreement.terms.locationDetail,
                  detail.finalAgreement.terms.districtCode,
                  detail.finalAgreement.terms.provinceCode,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            )}
            <div>
              <span className="font-medium">Học phí thống nhất: </span>
              <span className="font-bold text-base">
                {formatVnd(detail.finalAgreement.terms.priceVnd)} / buổi
              </span>
            </div>
            <div>
              <span className="font-medium">Lịch học chốt: </span>
              <div className="flex flex-wrap gap-2 mt-1">
                {detail.finalAgreement.terms.schedules.map((s, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center px-2 py-0.5 rounded text-base font-medium bg-status-info-bg text-status-info border border-status-info"
                  >
                    {dayNames[s.dayOfWeek] || `Thứ ${s.dayOfWeek}`}:{" "}
                    {s.startTime} - {s.endTime}
                  </span>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Initial & Current Terms */}
      {renderTerms(detail.currentTerms, "Điều khoản hiện tại")}

      {detail.proposals.length > 0 &&
        renderTerms(detail.initialTerms, "Điều khoản ban đầu")}

      {onRefresh &&
        (detail.allowedActions.includes("propose") ||
          detail.proposals.length > 0) && (
          <NegotiationPanel
            key={detail.id}
            detail={detail}
            onRefresh={async () => (await onRefresh()) || undefined}
            disabled={isAccepting || isRejecting}
          />
        )}

      {/* Response Actions for participants */}
      {(canAccept || canReject) && (
        <Card className="border-brand/40">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-content-primary">
              Phản hồi yêu cầu
            </CardTitle>
            <p className="text-xs text-content-secondary">
              Kiểm tra điều khoản hiện tại trước khi phản hồi. Chỉ bên nhận được
              chấp nhận đề xuất mới nhất.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3">
              {canAccept && (
                <Button
                  variant="success"
                  onClick={onAccept}
                  isLoading={isAccepting}
                  disabled={isAccepting || isRejecting}
                >
                  {detail.proposals.length
                    ? "Chấp nhận đề xuất mới nhất"
                    : "Chấp nhận yêu cầu"}
                </Button>
              )}
              {canReject && !showRejectForm && (
                <Button
                  variant="danger"
                  onClick={() => setShowRejectForm(true)}
                  disabled={isAccepting || isRejecting}
                >
                  Từ chối yêu cầu...
                </Button>
              )}
            </div>

            {/* Rejection Form */}
            {canReject && showRejectForm && (
              <form
                onSubmit={handleRejectSubmit}
                className="mt-4 p-4 rounded-xl border border-rose-200 bg-rose-50/50 space-y-3"
              >
                <TextArea
                  label="Lý do từ chối (bắt buộc)"
                  placeholder="Nhập lý do từ chối để học viên nắm thông tin (1–1000 ký tự)..."
                  rows={4}
                  maxLength={1000}
                  showCount
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    if (reasonError) setReasonError(null);
                  }}
                  error={reasonError || undefined}
                  helperText="Lý do không được chỉ chứa khoảng trắng, tối đa 1000 ký tự."
                />
                <div className="flex items-center gap-2 pt-2">
                  <Button
                    type="submit"
                    variant="danger"
                    size="small"
                    isLoading={isRejecting}
                    disabled={isAccepting || isRejecting}
                  >
                    Xác nhận từ chối
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="small"
                    onClick={() => setShowRejectForm(false)}
                    disabled={isRejecting}
                  >
                    Hủy
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {detail.review && (
        <HireReviewCard
          review={detail.review}
          canReply={canReplyReview}
          isReplying={isReplyingReview}
          onReplySubmit={async (reply) => {
            await onReplyReview?.(reply);
          }}
        />
      )}

      <HireRequestTimeline detail={detail} />

      <CloseRequestDialog
        isOpen={closeDialogAction !== null}
        onClose={() => setCloseDialogAction(null)}
        action={closeDialogAction}
        isAccepted={detail.status === "ACCEPTED"}
        refundVnd={refundPreviewVnd}
        unpaidVnd={unpaidVnd}
        isLoading={isCancelling || isCompleending}
        onConfirm={async ({ reason }) => {
          if (closeDialogAction === "cancel") {
            await onCancel?.(reason);
          } else if (closeDialogAction === "complete") {
            await onComplete?.(reason);
          }
          setCloseDialogAction(null);
        }}
      />

      <PaymentCheckoutDialog
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        payment={activePayment}
        isConfirming={isConfirmingPayment}
        onConfirmPayment={
          canIssueBill
            ? undefined // The tutor only shows the code; the learner reports the transfer.
            : async (paymentId) => {
                await onConfirmPayment?.(paymentId);
                setIsPaymentOpen(false);
              }
        }
      />

      <LeaveReviewDialog
        isOpen={isReviewOpen}
        onClose={() => setIsReviewOpen(false)}
        tutorName={detail.tutor.displayName}
        isLoading={isSubmittingReview}
        onSubmit={async (payload) => {
          await onSubmitReview?.(payload);
          setIsReviewOpen(false);
        }}
      />
    </div>
  );
}
export default HireRequestDetail;
