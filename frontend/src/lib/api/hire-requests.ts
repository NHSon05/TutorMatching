import { http } from "./http";

export interface HireSchedule {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface HireTermsDto {
  startDate: string;
  sessionsPerWeek: number;
  durationMinutes: number;
  teachingMode: "ONLINE" | "OFFLINE" | "HYBRID" | string;
  provinceCode?: string;
  districtCode?: string;
  locationDetail?: string;
  priceVnd: number;
  schedules: HireSchedule[];
}

export interface HireIdentity {
  id: string;
  displayName: string;
  avatarUrl?: string;
}

export interface HireProposal {
  sequence: number;
  senderId: string;
  terms: HireTermsDto;
  note?: string;
  createdAt: string;
}

export interface HireAgreement {
  terms: HireTermsDto;
  acceptedBy: string;
  acceptedAt: string;
  proposalSequence?: number | null;
  provinceName?: string;
  districtName?: string;
}

export interface HireEvent {
  sequence: number;
  actorId?: string | null;
  fromStatus?: string | null;
  toStatus: string;
  reason?: string | null;
  createdAt: string;
}

export interface HireSummary {
  id: string;
  version: string;
  status:
    | "PENDING"
    | "NEGOTIATING"
    | "ACCEPTED"
    | "REJECTED"
    | "CANCELLED"
    | "COMPLETED"
    | string;
  learner: HireIdentity;
  tutor: HireIdentity;
  createdAt: string;
  conversationId: string;
}

export interface HirePaymentDto {
  id: string;
  hireRequestId: string;
  unitPriceVnd: number;
  billingSessions: number;
  amountVnd: number;
  providerCode: string;
  transferReference: string;
  qrPayload: string;
  status: "PENDING" | "AWAITING_CONFIRMATION" | "PAID" | "CANCELLED" | string;
  paidAt?: string | null;
  createdAt: string;
  requestVersion?: string | null;
}

export type HirePaymentStatus =
  | "UNPAID"
  | "PENDING"
  | "AWAITING_CONFIRMATION"
  | "PAID"
  | "REFUND_PENDING"
  | "REFUNDED"
  | string;

export interface HireSessionDto {
  id: string;
  sequence: number;
  date: string;
  startTime: string;
  endTime: string;
  status: "SCHEDULED" | "ATTENDED" | "CONFIRMED" | string;
  canComplete: boolean;
  canConfirm: boolean;
  canRemove: boolean;
}

export interface HirePaymentsResponse {
  hireRequestId: string;
  paymentStatus: HirePaymentStatus;
  paidAt?: string | null;
  unitPriceVnd: number;
  billingSessions: number;
  amountVnd: number;
  items: HirePaymentDto[];
}

export interface HireReviewDto {
  id: string;
  hireRequestId: string;
  tutorProfileId: string;
  reviewerName: string;
  subjectName?: string | null;
  rating: number;
  comment?: string | null;
  tutorReply?: string | null;
  tutorRepliedAt?: string | null;
  createdAt: string;
}

export interface SubmitHireReviewCommand {
  rating: number;
  comment?: string;
}

export interface ReplyHireReviewCommand {
  reply: string;
}

export interface HireDetail {
  id: string;
  version: string;
  status:
    | "PENDING"
    | "NEGOTIATING"
    | "ACCEPTED"
    | "REJECTED"
    | "CANCELLED"
    | "COMPLETED"
    | string;
  learner: HireIdentity;
  tutor: HireIdentity;
  createdAt: string;
  initialTerms: HireTermsDto;
  currentTerms: HireTermsDto;
  finalAgreement?: HireAgreement | null;
  proposals: HireProposal[];
  history: HireEvent[];
  conversationId: string;
  allowedActions: Array<
    | "accept"
    | "reject"
    | "propose"
    | "cancel"
    | "complete"
    | "pay"
    | "confirmCash"
    | "issueBill"
    | "confirmTransfer"
    | "confirmRefund"
    | "addSession"
    | "review"
    | "replyReview"
    | string
  >;
  paymentStatus?: HirePaymentStatus;
  paymentMethod?: PaymentMethod;
  paidAt?: string | null;
  latestPayment?: HirePaymentDto | null;
  sessions?: HireSessionDto[];
  /** Lessons covered by every payment received so far. */
  paidSessions: number;
  /** Taught first and billed by the tutor, instead of paying for a whole course up front. */
  billsPerLesson: boolean;
  /** Completed lessons not paid yet (per-lesson classes only), including those on an open bill. */
  unpaidLessons: number;
  refundAmountVnd?: number | null;
  review?: HireReviewDto | null;
}

/** Nothing is owed right now: the course is paid, or every completed lesson is. */
export const isTuitionPaid = (detail: HireDetail) =>
  detail.billsPerLesson
    ? detail.unpaidLessons === 0
    : detail.paymentStatus === "PAID";

export interface HirePage {
  items: HireSummary[];
  nextCursor?: string | null;
}

export interface HireResult {
  id: string;
  version: string;
  status: string;
}

export interface CreateHireRequest {
  tutorProfileId: string;
  subjectId: string;
  courseId?: string;
  expectedListedPriceVnd: number;
  priceVnd: number;
  startDate: string;
  sessionsPerWeek: number;
  durationMinutes: number;
  teachingMode: string;
  provinceCode?: string;
  districtCode?: string;
  locationDetail?: string;
  schedules: HireSchedule[];
  note?: string;
  paymentMethod?: PaymentMethod;
}

export type PaymentMethod = "BANK_TRANSFER" | "CASH";

export interface HireCreated {
  id: string;
  version: string;
  status: "PENDING" | "NEGOTIATING";
  conversationId: string;
}

export interface AcceptHireRequest {
  expectedVersion: string;
  proposalSequence: number | null;
}

export interface RejectHireRequest {
  expectedVersion: string;
  reason: string;
}

export async function createHireRequest(
  body: CreateHireRequest,
  key: string
): Promise<HireCreated> {
  return (
    await http.post<HireCreated>("/hire-requests", body, {
      headers: { "Idempotency-Key": key },
    })
  ).data;
}

export async function listHireRequests(
  params?: { status?: string; cursor?: string; pageSize?: number },
  signal?: AbortSignal
): Promise<HirePage> {
  return (
    await http.get<HirePage>("/hire-requests", {
      params,
      signal,
    })
  ).data;
}

export async function getHireRequest(
  id: string,
  signal?: AbortSignal
): Promise<HireDetail> {
  return (
    await http.get<HireDetail>(`/hire-requests/${id}`, {
      signal,
    })
  ).data;
}

export async function acceptHireRequest(
  id: string,
  body: AcceptHireRequest
): Promise<HireResult> {
  return (await http.post<HireResult>(`/hire-requests/${id}/accept`, body))
    .data;
}

export async function rejectHireRequest(
  id: string,
  body: RejectHireRequest
): Promise<HireResult> {
  return (await http.post<HireResult>(`/hire-requests/${id}/reject`, body))
    .data;
}

export interface ProposeHireRequest {
  expectedVersion: string;
  priceVnd?: number;
  schedules?: HireSchedule[];
  note?: string;
}

export async function proposeHireRequest(
  id: string,
  body: ProposeHireRequest
): Promise<HireResult> {
  return (await http.post<HireResult>(`/hire-requests/${id}/proposals`, body))
    .data;
}

export interface CloseHireRequest {
  expectedVersion: string;
  confirmed: true;
  reason?: string;
}

export async function cancelHireRequest(
  id: string,
  body: CloseHireRequest
): Promise<HireResult> {
  return (await http.post<HireResult>(`/hire-requests/${id}/cancel`, body))
    .data;
}

export async function completeHireRequest(
  id: string,
  body: CloseHireRequest
): Promise<HireResult> {
  return (await http.post<HireResult>(`/hire-requests/${id}/complete`, body))
    .data;
}

export async function getHireRequestPayments(
  id: string,
  signal?: AbortSignal
): Promise<HirePaymentsResponse> {
  return (
    await http.get<HirePaymentsResponse>(`/hire-requests/${id}/payments`, {
      signal,
    })
  ).data;
}

export async function initiateHirePayment(
  id: string,
  idempotencyKey: string
): Promise<HirePaymentDto> {
  return (
    await http.post<HirePaymentDto>(
      `/hire-requests/${id}/payments`,
      {},
      {
        headers: { "Idempotency-Key": idempotencyKey },
      }
    )
  ).data;
}

/** Learner reports the transfer; only the tutor can turn it into PAID. */
export async function confirmHirePayment(
  id: string,
  paymentId: string
): Promise<HirePaymentDto> {
  return (
    await http.post<HirePaymentDto>(
      `/hire-requests/${id}/payments/${paymentId}/confirm`,
      {}
    )
  ).data;
}

/** Tutor answers a reported transfer: received, or not in the account yet. */
export async function resolveHireTransfer(
  id: string,
  paymentId: string,
  received: boolean
): Promise<void> {
  await http.post(`/hire-requests/${id}/payments/${paymentId}/receipt`, {
    received,
  });
}

/** The end time follows from the agreed lesson length. */
export async function addHireSession(
  id: string,
  date: string,
  startTime: string
): Promise<void> {
  await http.post(`/hire-requests/${id}/sessions`, { date, startTime });
}

export async function removeHireSession(
  id: string,
  sessionId: string
): Promise<void> {
  await http.delete(`/hire-requests/${id}/sessions/${sessionId}`);
}

export async function completeHireSession(
  id: string,
  sessionId: string
): Promise<void> {
  await http.post(`/hire-requests/${id}/sessions/${sessionId}/completion`);
}

export async function confirmHireSession(
  id: string,
  sessionId: string
): Promise<void> {
  await http.post(`/hire-requests/${id}/sessions/${sessionId}/confirmation`);
}

export async function confirmHireRefund(id: string): Promise<void> {
  await http.post(`/hire-requests/${id}/refund-confirmation`);
}

/** Tutor confirms the learner paid the package in cash. */
export async function confirmHireCashPayment(
  id: string
): Promise<HirePaymentDto> {
  return (
    await http.post<HirePaymentDto>(
      `/hire-requests/${id}/payments/cash-confirmation`,
      {}
    )
  ).data;
}

export async function submitHireReview(
  id: string,
  body: SubmitHireReviewCommand
): Promise<HireReviewDto> {
  return (await http.post<HireReviewDto>(`/hire-requests/${id}/review`, body))
    .data;
}

export async function replyHireReview(
  id: string,
  body: ReplyHireReviewCommand
): Promise<HireReviewDto> {
  return (
    await http.post<HireReviewDto>(`/hire-requests/${id}/review/reply`, body)
  ).data;
}
