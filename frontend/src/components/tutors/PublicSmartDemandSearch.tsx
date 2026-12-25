"use client";

import { useState, type FormEvent } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PromptField } from "@/components/ui/prompt-field";
import { MatchedTutorsDialog } from "./MatchedTutorsDialog";
import {
  submitPublicTutorDemand,
  type SubmitTutorDemandResponse,
} from "@/lib/api/tutor-demands";
import { ApiError } from "@/lib/api/http";

export interface PublicSmartDemandSearchProps {
  onHireClick?: (tutorId: string) => void;
  /** Single-line prompt with no label or description (learner home). */
  compact?: boolean;
}

export function PublicSmartDemandSearch({
  onHireClick,
  compact = false,
}: PublicSmartDemandSearchProps = {}) {
  const [queryText, setQueryText] = useState("");
  const [lastSubmittedQuery, setLastSubmittedQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<SubmitTutorDemandResponse | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(queryText);
  }

  async function submit(text: string) {
    const trimmed = text.trim();
    if (trimmed.length < 10) {
      setErrorMessage("Vui lòng nhập mô tả nhu cầu ít nhất 10 ký tự.");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setLastSubmittedQuery(trimmed);

    try {
      const response = await submitPublicTutorDemand(trimmed);
      setResult(response);
      setIsDialogOpen(true);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.title);
      } else {
        setErrorMessage("Không thể xử lý yêu cầu lúc này. Vui lòng thử lại.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  const errorAlert = errorMessage && (
    <div
      role="alert"
      className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      {errorMessage}
    </div>
  );
  const dialog = (
    <MatchedTutorsDialog
      isOpen={isDialogOpen}
      onClose={() => setIsDialogOpen(false)}
      queryText={lastSubmittedQuery}
      result={result}
      onHireClick={onHireClick}
    />
  );

  if (compact)
    return (
      <section className="flex min-h-[70vh] flex-col items-center justify-center px-4">
        <div className="w-full max-w-3xl space-y-6">
          <h1 className="text-center text-3xl font-semibold tracking-tight text-content-primary">
            Bạn đang cần tìm gia sư như thế nào?
          </h1>
          <PromptField
            ariaLabel="Nhập nhu cầu tìm kiếm gia sư"
            placeholder="Nhập nhu cầu tìm kiếm gia sư"
            minRows={1}
            value={queryText}
            onChange={setQueryText}
            onSubmit={(text) => void submit(text)}
            isLoading={isLoading}
          />
          {result && (
            <div className="text-center">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setIsDialogOpen(true)}
              >
                {`Xem lại kết quả (${result.matchedTutors.length})`}
              </Button>
            </div>
          )}
          {errorAlert}
        </div>
        {dialog}
      </section>
    );

  return (
    <Card padding="medium" className="mb-6">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="public-demand-query"
            className="block text-xl font-semibold text-neutral-900 dark:text-gray-100"
          >
            Nhập nhu cầu tìm gia sư
          </label>
          <textarea
            id="public-demand-query"
            rows={3}
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Ví dụ: Cần tìm gia sư dạy Toán lớp 9 ôn thi vào 10 gần ĐH Bách Khoa, học phí 400k/buổi tuần 2 buổi..."
            className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-4 text-base text-neutral-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-base text-neutral-700 dark:text-gray-400">
            Hệ thống tự động bóc tách môn học, lớp, học phí, khu vực và mở hộp
            thoại danh sách gia sư khớp nối chi tiết.
          </p>
          <div className="flex items-center gap-2">
            {result && (
              <Button
                type="button"
                variant="secondary"
                size="large"
                onClick={() => setIsDialogOpen(true)}
              >
                {`Xem lại kết quả (${result.matchedTutors.length})`}
              </Button>
            )}
            <Button
              type="submit"
              variant="brand"
              isLoading={isLoading}
              size="medium"
            >
              Tìm & Khớp nối gia sư
            </Button>
          </div>
        </div>
      </form>

      {errorAlert}
      {dialog}
    </Card>
  );
}

export default PublicSmartDemandSearch;
