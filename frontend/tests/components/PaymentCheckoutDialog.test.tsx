import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PaymentCheckoutDialog } from "@/components/hiring/PaymentCheckoutDialog";
import { HireRequestDetail } from "@/components/hiring/HireRequestDetail";
import type { HireDetail, HirePaymentDto } from "@/lib/api/hire-requests";

const samplePayment: HirePaymentDto = {
  id: "pay-1",
  hireRequestId: "req-1",
  unitPriceVnd: 150000,
  billingSessions: 8,
  amountVnd: 1200000,
  providerCode: "VIETQR",
  transferReference: "TM 1234ABCD",
  qrPayload:
    "https://img.vietqr.io/image/MB-0000123456789-compact2.png?amount=1200000&addInfo=TM%201234ABCD",
  status: "PENDING",
  createdAt: "2026-11-08T10:00:00Z",
};

const acceptedUnpaidDetail: HireDetail = {
  id: "req-1",
  version: "ver-1",
  status: "ACCEPTED",
  learner: { id: "learner-1", displayName: "Học viên Minh" },
  tutor: { id: "tutor-1", displayName: "Gia sư Lan" },
  createdAt: "2026-11-08T09:00:00Z",
  initialTerms: {
    startDate: "2026-11-15",
    sessionsPerWeek: 2,
    durationMinutes: 90,
    teachingMode: "ONLINE",
    priceVnd: 150000,
    schedules: [{ dayOfWeek: 2, startTime: "18:00", endTime: "19:30" }],
  },
  currentTerms: {
    startDate: "2026-11-15",
    sessionsPerWeek: 2,
    durationMinutes: 90,
    teachingMode: "ONLINE",
    priceVnd: 150000,
    schedules: [{ dayOfWeek: 2, startTime: "18:00", endTime: "19:30" }],
  },
  proposals: [],
  history: [],
  conversationId: "conv-1",
  // Mirrors the backend: "complete" is withheld until the request is paid.
  allowedActions: ["pay", "cancel"],
  paymentStatus: "UNPAID",
  paidSessions: 0,
  billsPerLesson: false,
  unpaidLessons: 0,
  latestPayment: null,
};

describe("PaymentCheckoutDialog & HireRequestDetail payment gate", () => {
  it("renders VietQR details and reports the transfer", async () => {
    const onConfirmPayment = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <PaymentCheckoutDialog
        isOpen={true}
        onClose={onClose}
        payment={samplePayment}
        onConfirmPayment={onConfirmPayment}
      />
    );

    expect(screen.getByText("Thanh toán học phí VietQR")).toBeInTheDocument();
    expect(screen.getByTestId("payment-transfer-ref")).toHaveTextContent(
      "TM 1234ABCD"
    );
    expect(screen.getByTestId("payment-amount-vnd")).toHaveTextContent(
      "1.200.000 đ"
    );
    expect(screen.getByText("8 buổi")).toBeInTheDocument();

    const confirmBtn = screen.getByRole("button", {
      name: "Tôi đã chuyển khoản",
    });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(onConfirmPayment).toHaveBeenCalledWith("pay-1");
    });
  });

  it("disables complete button while paymentStatus is UNPAID and initiates payment when clicked", async () => {
    const onInitiatePayment = vi.fn().mockResolvedValue(samplePayment);
    const onConfirmPayment = vi.fn().mockResolvedValue(undefined);

    render(
      <HireRequestDetail
        detail={acceptedUnpaidDetail}
        onInitiatePayment={onInitiatePayment}
        onConfirmPayment={onConfirmPayment}
      />
    );

    const completeBtn = screen.getByRole("button", {
      name: "Hoàn tất",
    });
    expect(completeBtn).toBeDisabled();
    expect(
      screen.getByText(
        "Cần thanh toán học phí trước khi xác nhận hoàn tất việc học."
      )
    ).toBeInTheDocument();

    const payBtn = screen.getByRole("button", {
      name: "Thanh toán học phí",
    });
    fireEvent.click(payBtn);

    await waitFor(() => {
      expect(onInitiatePayment).toHaveBeenCalledTimes(1);
    });

    expect(
      await screen.findByText("Thanh toán học phí VietQR")
    ).toBeInTheDocument();
  });

  it("lets the tutor answer a reported transfer and hides the learner's button", () => {
    const reported = { ...samplePayment, status: "AWAITING_CONFIRMATION" };
    const onTrack = vi.fn();
    render(
      <HireRequestDetail
        detail={{
          ...acceptedUnpaidDetail,
          allowedActions: ["confirmTransfer"],
          paymentStatus: "AWAITING_CONFIRMATION",
          latestPayment: reported,
        }}
        onTrack={onTrack}
      />
    );
    expect(screen.getByText(/báo đã chuyển 1\.200\.000 đ/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hoàn tất" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Đã nhận được tiền" }));
    fireEvent.click(screen.getByRole("button", { name: "Chưa nhận được" }));
    expect(onTrack.mock.calls.map(([action]) => action)).toEqual([
      { kind: "resolveTransfer", paymentId: "pay-1", received: true },
      { kind: "resolveTransfer", paymentId: "pay-1", received: false },
    ]);

    render(
      <PaymentCheckoutDialog
        isOpen
        onClose={vi.fn()}
        payment={reported}
        onConfirmPayment={vi.fn()}
      />
    );
    expect(
      screen.queryByRole("button", { name: "Tôi đã chuyển khoản" })
    ).not.toBeInTheDocument();
  });

  it("tracks lessons, previews the refund and confirms it after cancelling", () => {
    const onTrack = vi.fn();
    const base = {
      date: "2026-11-17",
      startTime: "18:00",
      endTime: "19:30",
      canComplete: false,
      canConfirm: false,
      canRemove: false,
    };
    const paid: HireDetail = {
      ...acceptedUnpaidDetail,
      allowedActions: ["cancel", "addSession"],
      paymentStatus: "PAID",
      paidSessions: 5,
      finalAgreement: {
        terms: acceptedUnpaidDetail.initialTerms,
        acceptedAt: "2026-11-08T17:30:00Z",
        acceptedBy: "tutor-1",
      },
      latestPayment: { ...samplePayment, status: "PAID" },
      sessions: [
        { ...base, id: "s1", sequence: 1, status: "CONFIRMED" },
        {
          ...base,
          id: "s2",
          sequence: 2,
          status: "SCHEDULED",
          canConfirm: true,
        },
        {
          ...base,
          id: "s3",
          sequence: 3,
          status: "ATTENDED",
          canComplete: true,
        },
        {
          ...base,
          id: "s4",
          sequence: 4,
          status: "SCHEDULED",
          canRemove: true,
        },
      ],
    };
    const { rerender } = render(
      <HireRequestDetail detail={paid} onTrack={onTrack} />
    );
    expect(
      screen.getByText(/1 hoàn thành \/ 5 đã thanh toán/)
    ).toBeInTheDocument();
    expect(screen.getByText(/ít nhất một buổi đã học/)).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Điểm danh buổi 2" })
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Xác nhận hoàn thành buổi 3" })
    );
    fireEvent.click(screen.getByRole("button", { name: "Xóa buổi 4" }));
    // Accepted just after midnight in Vietnam: that day is allowed although the agreed start is later.
    expect(screen.getByLabelText("Ngày học")).toHaveAttribute(
      "min",
      "2026-11-09"
    );
    fireEvent.change(screen.getByLabelText("Ngày học"), {
      target: { value: "2026-12-01" },
    });
    expect(screen.getByLabelText("Giờ bắt đầu")).toHaveValue("18:00");
    fireEvent.submit(screen.getByRole("form", { name: "Tạo buổi học" }));
    expect(onTrack.mock.calls.map(([action]) => action)).toEqual([
      { kind: "confirmSession", sessionId: "s2" },
      { kind: "completeSession", sessionId: "s3" },
      { kind: "removeSession", sessionId: "s4" },
      { kind: "addSession", date: "2026-12-01", startTime: "18:00" },
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    expect(screen.getByText(/cần hoàn 450\.000 đ/)).toBeInTheDocument();

    rerender(
      <HireRequestDetail
        detail={{
          ...paid,
          status: "CANCELLED",
          allowedActions: ["confirmRefund"],
          paymentStatus: "REFUND_PENDING",
          refundAmountVnd: 450000,
        }}
        onTrack={onTrack}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Đã nhận tiền hoàn" }));
    expect(onTrack).toHaveBeenLastCalledWith({ kind: "confirmRefund" });
  });

  it("lets the tutor bill the lessons that added up, and only show the code", async () => {
    const perLesson: HireDetail = {
      ...acceptedUnpaidDetail,
      billsPerLesson: true,
      unpaidLessons: 3,
      allowedActions: ["cancel", "addSession", "issueBill"],
    };
    const onInitiatePayment = vi.fn().mockResolvedValue({
      ...samplePayment,
      billingSessions: 3,
      amountVnd: 450000,
    });
    const { rerender } = render(
      <HireRequestDetail
        detail={perLesson}
        onInitiatePayment={onInitiatePayment}
      />
    );
    expect(screen.getByText(/3 buổi chưa thanh toán/)).toBeInTheDocument();
    expect(
      screen.getByText(/Cần thanh toán 3 buổi · 450\.000 đ/)
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Tạo mã thanh toán (3 buổi · 450.000 đ)",
      })
    );
    expect(await screen.findByTestId("payment-amount-vnd")).toHaveTextContent(
      "450.000 đ"
    );
    expect(
      screen.queryByRole("button", { name: "Tôi đã chuyển khoản" })
    ).not.toBeInTheDocument();

    // Two of the three lessons are on an unanswered code: a new one adds the third.
    const open = { ...samplePayment, billingSessions: 2 };
    rerender(
      <HireRequestDetail
        detail={{ ...perLesson, paymentStatus: "PENDING", latestPayment: open }}
      />
    );
    expect(
      screen.getByRole("button", {
        name: "Tạo lại mã, cộng dồn (3 buổi · 450.000 đ)",
      })
    ).toBeInTheDocument();
    rerender(
      <HireRequestDetail
        detail={{
          ...perLesson,
          unpaidLessons: 2,
          paymentStatus: "PENDING",
          latestPayment: open,
        }}
      />
    );
    expect(
      screen.getByRole("button", { name: "Xem mã thanh toán" })
    ).toBeInTheDocument();

    // Nothing completed yet: nothing is owed, so no "unpaid" badge and no code to create.
    rerender(
      <HireRequestDetail
        detail={{
          ...perLesson,
          unpaidLessons: 0,
          allowedActions: ["cancel", "addSession"],
        }}
      />
    );
    expect(screen.queryByText(/hưa thanh toán/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /mã thanh toán/ })
    ).not.toBeInTheDocument();
  });
});
