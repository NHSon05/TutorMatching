"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/hooks/use-session";
import {
  listHireRequests,
  proposeHireRequest,
  type ProposeHireRequest,
  getHireRequest,
  acceptHireRequest,
  rejectHireRequest,
  cancelHireRequest,
  completeHireRequest,
  getHireRequestPayments,
  initiateHirePayment,
  confirmHirePayment,
  confirmHireCashPayment,
  submitHireReview,
  replyHireReview,
  resolveHireTransfer,
  addHireSession,
  removeHireSession,
  markHireSessionTaught,
  confirmHireSession,
  confirmHireRefund,
  type AcceptHireRequest,
  type RejectHireRequest,
  type CloseHireRequest,
  type SubmitHireReviewCommand,
  type ReplyHireReviewCommand,
} from "@/lib/api/hire-requests";

export function useHireRequests(params?: {
  status?: string;
  cursor?: string;
  pageSize?: number;
}) {
  const { data: account } = useSession();
  const accountId = account?.id;

  return useQuery({
    queryKey: ["hire-requests", accountId, params],
    queryFn: ({ signal }) => listHireRequests(params, signal),
    enabled: !!accountId,
  });
}
export function useHireRequestDetail(id: string) {
  const { data: account } = useSession();
  const accountId = account?.id;

  return useQuery({
    queryKey: ["hire-request-detail", accountId, id],
    queryFn: ({ signal }) => getHireRequest(id, signal),
    enabled: !!accountId && !!id,
  });
}
export function useAcceptHireRequest(id: string) {
  const queryClient = useQueryClient();
  const { data: account } = useSession();
  const accountId = account?.id;

  return useMutation({
    mutationFn: (body: AcceptHireRequest) => acceptHireRequest(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["hire-request-detail", accountId, id],
      });
      queryClient.invalidateQueries({
        queryKey: ["hire-requests", accountId],
      });
    },
  });
}
export function useRejectHireRequest(id: string) {
  const queryClient = useQueryClient();
  const { data: account } = useSession();
  const accountId = account?.id;

  return useMutation({
    mutationFn: (body: RejectHireRequest) => rejectHireRequest(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["hire-request-detail", accountId, id],
      });
      queryClient.invalidateQueries({
        queryKey: ["hire-requests", accountId],
      });
    },
  });
}
export function useProposeHireRequest(id: string) {
  const queryClient = useQueryClient();
  const { data: account } = useSession();
  const accountId = account?.id;
  return useMutation({
    mutationFn: (body: ProposeHireRequest) => proposeHireRequest(id, body),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["hire-request-detail", accountId, id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hire-requests", accountId],
        }),
      ]);
    },
  });
}
export function useCancelHireRequest(id: string) {
  const queryClient = useQueryClient();
  const { data: account } = useSession();
  const accountId = account?.id;
  return useMutation({
    mutationFn: (body: CloseHireRequest) => cancelHireRequest(id, body),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["hire-request-detail", accountId, id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hire-requests", accountId],
        }),
      ]);
    },
  });
}
export function useCompleteHireRequest(id: string) {
  const queryClient = useQueryClient();
  const { data: account } = useSession();
  const accountId = account?.id;
  return useMutation({
    mutationFn: (body: CloseHireRequest) => completeHireRequest(id, body),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["hire-request-detail", accountId, id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hire-requests", accountId],
        }),
      ]);
    },
  });
}

export function useHireRequestPayments(id: string, enabled = true) {
  const { data: account } = useSession();
  const accountId = account?.id;

  return useQuery({
    queryKey: ["hire-request-payments", accountId, id],
    queryFn: ({ signal }) => getHireRequestPayments(id, signal),
    enabled: !!accountId && !!id && enabled,
  });
}

export function useInitiateHirePayment(id: string) {
  const queryClient = useQueryClient();
  const { data: account } = useSession();
  const accountId = account?.id;

  return useMutation({
    mutationFn: (idempotencyKey: string) =>
      initiateHirePayment(id, idempotencyKey),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["hire-request-detail", accountId, id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hire-request-payments", accountId, id],
        }),
      ]);
    },
  });
}

export function useConfirmHirePayment(id: string) {
  const queryClient = useQueryClient();
  const { data: account } = useSession();
  const accountId = account?.id;

  return useMutation({
    // null = tutor confirming a cash payment received in person.
    mutationFn: (paymentId: string | null) =>
      paymentId
        ? confirmHirePayment(id, paymentId)
        : confirmHireCashPayment(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["hire-request-detail", accountId, id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hire-request-payments", accountId, id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hire-requests", accountId],
        }),
      ]);
    },
  });
}

export function useSubmitHireReview(id: string) {
  const queryClient = useQueryClient();
  const { data: account } = useSession();
  const accountId = account?.id;

  return useMutation({
    mutationFn: (body: SubmitHireReviewCommand) => submitHireReview(id, body),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["hire-request-detail", accountId, id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hire-requests", accountId],
        }),
      ]);
    },
  });
}

export function useReplyHireReview(id: string) {
  const queryClient = useQueryClient();
  const { data: account } = useSession();
  const accountId = account?.id;

  return useMutation({
    mutationFn: (body: ReplyHireReviewCommand) => replyHireReview(id, body),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["hire-request-detail", accountId, id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hire-requests", accountId],
        }),
      ]);
    },
  });
}

export type HireTrackingAction =
  | { kind: "resolveTransfer"; paymentId: string; received: boolean }
  | { kind: "addSession"; date: string; startTime: string }
  | { kind: "removeSession"; sessionId: string }
  | { kind: "markTaught"; sessionId: string }
  | { kind: "confirmSession"; sessionId: string; attended: boolean }
  | { kind: "confirmRefund" };

/** Steps after the agreement: transfer receipt, lesson attendance and refund. */
export function useTrackHireRequest(id: string) {
  const queryClient = useQueryClient();
  const { data: account } = useSession();
  const accountId = account?.id;

  return useMutation({
    mutationFn: (action: HireTrackingAction) => {
      switch (action.kind) {
        case "resolveTransfer":
          return resolveHireTransfer(id, action.paymentId, action.received);
        case "addSession":
          return addHireSession(id, action.date, action.startTime);
        case "removeSession":
          return removeHireSession(id, action.sessionId);
        case "markTaught":
          return markHireSessionTaught(id, action.sessionId);
        case "confirmSession":
          return confirmHireSession(id, action.sessionId, action.attended);
        case "confirmRefund":
          return confirmHireRefund(id);
      }
    },
    // Also after a failure: a refused step usually means the other side acted first.
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["hire-request-detail", accountId, id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hire-request-payments", accountId, id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hire-requests", accountId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["tutor-overview", accountId],
        }),
      ]);
    },
  });
}
