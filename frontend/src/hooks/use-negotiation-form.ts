"use client";

import { useReducer, useRef } from "react";
import type { HireDetail, HireSchedule } from "@/lib/api/hire-requests";
import { ApiError } from "@/lib/api/http";
import { sortWeeklySchedules } from "@/lib/date-time";
import { useProposeHireRequest } from "@/hooks/use-hire-requests";

type Draft = {
  version: string;
  price: string;
  note: string;
  schedules: HireSchedule[];
  editSchedules: boolean;
  error: string;
  conflict: boolean;
  success: boolean;
  refreshing: boolean;
};
type Action =
  { type: "edit"; patch: Partial<Draft> } | { type: "sent"; version: string };
function reducer(state: Draft, action: Action): Draft {
  if (action.type === "sent")
    return {
      ...state,
      version: action.version,
      price: "",
      note: "",
      editSchedules: false,
      error: "",
      conflict: false,
      success: true,
    };
  return { ...state, ...action.patch };
}

export function useNegotiationForm(
  detail: HireDetail,
  refresh: () => Promise<HireDetail | undefined>
) {
  const mutation = useProposeHireRequest(detail.id);
  const [draft, dispatch] = useReducer(reducer, {
    version: detail.version,
    price: "",
    note: "",
    schedules: detail.currentTerms.schedules.map((s) => ({ ...s })),
    editSchedules: false,
    error: "",
    conflict: false,
    success: false,
    refreshing: false,
  });
  const lock = useRef(false);
  const edit = (patch: Partial<Draft>) => dispatch({ type: "edit", patch });
  const busy = mutation.isPending || draft.refreshing;
  async function submit() {
    if (lock.current) return;
    if (draft.conflict || draft.version !== detail.version) {
      await refreshDraft("Điều khoản đã thay đổi. Hãy kiểm tra trước khi gửi lại.");
      return;
    }
    const price = draft.price.trim() ? Number(draft.price) : undefined;
    const schedules = draft.editSchedules
      ? sortWeeklySchedules(draft.schedules)
      : undefined;
    if (
      (price !== undefined &&
        (!Number.isInteger(price) || price < 1 || price > 2147483647)) ||
      (schedules &&
        (!schedules.length ||
          schedules.some(
            (s) => !s.startTime || !s.endTime || s.startTime >= s.endTime
          )))
    ) {
      edit({
        error:
          "Nhập giá nguyên dương và khung giờ có giờ kết thúc sau giờ bắt đầu.",
      });
      return;
    }
    if (
      (price === undefined || price === detail.currentTerms.priceVnd) &&
      (!schedules ||
        JSON.stringify(schedules) ===
          JSON.stringify(sortWeeklySchedules(detail.currentTerms.schedules)))
    ) {
      edit({ error: "Cần thay đổi ít nhất giá hoặc lịch học." });
      return;
    }
    lock.current = true;
    edit({ error: "", success: false });
    let refreshMessage = "";
    try {
      const result = await mutation.mutateAsync({
        expectedVersion: draft.version,
        ...(price !== undefined ? { priceVnd: price } : {}),
        ...(schedules ? { schedules } : {}),
        ...(draft.note.trim() ? { note: draft.note.trim() } : {}),
      });
      dispatch({ type: "sent", version: result.version });
    } catch (error) {
      if (error instanceof ApiError && error.status !== 409) {
        edit({
          error: Object.values(error.errors ?? {}).flat().join(" ") || error.title,
        });
      } else {
        refreshMessage =
          error instanceof ApiError
            ? "Yêu cầu đã thay đổi. Hãy kiểm tra điều khoản trước khi gửi lại."
            : "Chưa nhận được xác nhận. Hãy kiểm tra lịch sử đề xuất trước khi gửi lại.";
      }
    } finally {
      lock.current = false;
    }
    if (refreshMessage) await refreshDraft(refreshMessage);
  }
  async function refreshDraft(message: string) {
    lock.current = true;
    edit({ refreshing: true, conflict: true, error: message, success: false });
    const refreshError =
      "Không thể làm mới. Nội dung đề xuất đã được giữ lại. Bấm Gửi đề xuất để thử làm mới lại.";
    try {
      const latest = await refresh();
      if (latest)
        edit({
          version: latest.version,
          conflict: false,
          ...(!draft.editSchedules
            ? {
                schedules: latest.currentTerms.schedules.map((s) => ({ ...s })),
              }
            : {}),
        });
      else
        edit({ error: refreshError });
    } catch {
      edit({ error: refreshError });
    } finally {
      edit({ refreshing: false });
      lock.current = false;
    }
  }
  return { draft, edit, busy, submit };
}
