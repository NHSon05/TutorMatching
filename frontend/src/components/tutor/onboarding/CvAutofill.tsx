"use client";

import { useEffect, useRef, useState } from "react";
import { useDiscoveryCatalogs } from "@/components/profile/TutorDiscoveryFields";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { FileUpload } from "@/components/ui/file-upload";
import { ApiError } from "@/lib/api/http";
import { extractTutorCv, type CvSuggestions } from "@/lib/api/tutor-onboarding";
import { buildCvRows, type CvRow, type CvTarget } from "./cv-fill";

interface CvAutofillProps {
  target: CvTarget;
  onApply: (next: CvTarget) => void;
}

export function CvAutofill({ target, onApply }: CvAutofillProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filledCount, setFilledCount] = useState(0);

  return (
    <Card>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Điền nhanh từ CV
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Tải CV lên, chọn thông tin muốn dùng rồi sửa lại nếu cần.
          </p>
        </div>
        <Button
          variant="brand"
          className="shrink-0"
          onClick={() => {
            setFilledCount(0);
            setIsOpen(true);
          }}
        >
          Tải CV lên
        </Button>
      </div>
      {filledCount > 0 && (
        <p role="status" className="mt-3 text-sm font-medium text-green-700">
          Đã điền {filledCount} mục từ CV. Hãy kiểm tra từng bước rồi lưu nháp.
        </p>
      )}
      {/* Mounted only while open, so closing drops the file and the extracted data. */}
      {isOpen && (
        <CvAutofillDialog
          target={target}
          onClose={() => setIsOpen(false)}
          onApply={(rows) => {
            onApply(rows.reduce((next, row) => row.apply(next), target));
            setFilledCount(rows.length);
            setIsOpen(false);
          }}
        />
      )}
    </Card>
  );
}

function CvAutofillDialog({
  target,
  onClose,
  onApply,
}: {
  target: CvTarget;
  onClose: () => void;
  onApply: (rows: CvRow[]) => void;
}) {
  const catalogs = useDiscoveryCatalogs();
  const [file, setFile] = useState<File | null>(null);
  const [hasConsent, setHasConsent] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(true);
  const [cv, setCv] = useState<CvSuggestions | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const levelNames = Object.fromEntries(
    (catalogs.data?.levels ?? []).map((level) => [level.code, level.name])
  );
  const rows = cv ? buildCvRows(target, cv, levelNames) : [];

  async function readCv() {
    if (!file || !hasConsent) return;
    const controller = new AbortController();
    request.current = controller;
    setIsReading(true);
    setError(null);
    try {
      const result = await extractTutorCv(file, controller.signal);
      if (controller.signal.aborted) return;
      setSelected(
        buildCvRows(target, result)
          .filter((row) => row.isUnfilled)
          .map((row) => row.key)
      );
      setCv(result);
    } catch (err) {
      if (controller.signal.aborted) return;
      const code = err instanceof ApiError ? err.code : undefined;
      // The same file, or another try today, would only fail again.
      setCanRetry(code !== "daily_limit_reached" && !code?.startsWith("file_"));
      setError(
        err instanceof ApiError
          ? err.title
          : "Chưa gửi được CV. Vui lòng kiểm tra kết nối mạng hoặc chọn lại file."
      );
    } finally {
      if (!controller.signal.aborted) setIsReading(false);
    }
  }

  if (!cv) {
    return (
      <Dialog
        isOpen
        onClose={onClose}
        closeOnBackdropClick={false}
        maxWidth="lg"
        title="Điền nhanh từ CV"
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              Hủy
            </Button>
            <Button
              variant="brand"
              disabled={!file || !hasConsent || !canRetry}
              isLoading={isReading}
              onClick={readCv}
            >
              {isReading ? "Đang đọc CV..." : "Đọc CV"}
            </Button>
          </>
        }
      >
        <div className="space-y-4 max-h-[60vh] overflow-y-auto">
          <FileUpload
            accept=".pdf,.docx,.jpg,.jpeg,.png,.webp"
            maxSizeMB={10}
            disabled={isReading}
            onFilesChange={(files) => {
              setFile(files[0] ?? null);
              setError(null);
              setCanRetry(true);
            }}
            helperText="PDF tối đa 5 trang. Mỗi ngày đọc được 5 lần, tính cả lần AI báo bận."
          />
          <Checkbox
            variant="brand"
            checked={hasConsent}
            disabled={isReading}
            onChange={setHasConsent}
            label="Tôi đồng ý gửi CV này tới dịch vụ AI Google Gemini để đọc thông tin."
            helperText="Edora không lưu file CV. Thông tin chỉ được lưu khi bạn chọn và lưu hồ sơ."
          />
          {error && (
            <p role="alert" className="text-sm font-medium text-status-error">
              {error}
            </p>
          )}
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      isOpen
      onClose={onClose}
      closeOnBackdropClick={false}
      maxWidth="big_size"
      className="sm:max-w-3xl"
      title="Chọn thông tin muốn dùng"
      description={
        rows.length > 0
          ? "AI có thể đọc sai, hãy kiểm tra trước khi điền. Mục bạn đã nhập không được chọn sẵn."
          : undefined
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {rows.length > 0 ? "Hủy" : "Đóng"}
          </Button>
          {rows.length > 0 && (
            <Button
              variant="brand"
              disabled={selected.length === 0}
              onClick={() =>
                onApply(rows.filter((row) => selected.includes(row.key)))
              }
            >
              Điền {selected.length} mục đã chọn
            </Button>
          )}
        </>
      }
    >
      {rows.length === 0 ? (
        <p>Không tìm thấy thông tin mới trong CV này.</p>
      ) : (
        <ul className="max-h-[55vh] overflow-y-auto divide-y divide-gray-100">
          {rows.map((row) => (
            <li key={row.key} className="py-3">
              <Checkbox
                variant="brand"
                checked={selected.includes(row.key)}
                onChange={(checked) =>
                  setSelected((keys) =>
                    checked
                      ? [...keys, row.key]
                      : keys.filter((key) => key !== row.key)
                  )
                }
                label={row.label}
                helperText={
                  row.adds && row.current
                    ? "Thêm vào, giữ nguyên phần đang có"
                    : undefined
                }
              />
              <dl className="mt-2 pl-7 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                <div className="min-w-0">
                  <dt className="text-sm text-gray-500">Đang có</dt>
                  <dd className="whitespace-pre-line break-words">
                    {row.current || "Chưa nhập"}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-sm text-gray-500">Từ CV</dt>
                  <dd className="whitespace-pre-line break-words font-medium text-gray-900">
                    {row.suggested}
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
