"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/text-field";
import { publicAvatarUrl, type PublicTutorDetail } from "@/lib/api/tutors";

/** Render only while open: it reads `window` and starts fresh each time. */
export function ShareTutorDialog({
  tutor,
  onClose,
}: {
  tutor: PublicTutorDetail;
  onClose: () => void;
}) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle"
  );
  const url = `${window.location.origin}/tutors/${tutor.id}`;
  const details = [
    [tutor.qualification, tutor.schoolName ?? tutor.specialization],
    [tutor.subjects.map((subject) => subject.name).join(", ")],
    [tutor.districtName, tutor.provinceName],
  ]
    .map((parts) => parts.filter(Boolean).join(" · "))
    .filter(Boolean);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopyState("copied");
    } catch {
      // The clipboard is unavailable on plain HTTP or when permission is denied.
      setCopyState("failed");
    }
  };

  return (
    <Dialog isOpen onClose={onClose} title="Chia sẻ hồ sơ gia sư">
      <div className="space-y-4">
        <div className="flex items-center gap-4 rounded-xl border border-border-default p-4">
          <Avatar
            size="xlarge"
            src={publicAvatarUrl(tutor.avatarUrl)}
            alt={tutor.displayName}
          />
          <div className="min-w-0 space-y-0.5 text-sm text-content-secondary">
            <p className="text-lg font-semibold text-content-primary">
              {tutor.displayName}
            </p>
            {details.map((line) => (
              <p key={line}>{line}</p>
            ))}
            <p className="font-semibold text-brand">
              {tutor.sessionRateVnd.toLocaleString("vi-VN")}đ / buổi học
            </p>
          </div>
        </div>
        <TextField
          label="Liên kết hồ sơ"
          value={url}
          readOnly
          onFocus={(event) => event.target.select()}
        />
        {copyState === "failed" && (
          <p role="alert" className="text-status-error">
            Không sao chép được. Hãy chọn liên kết ở trên và sao chép thủ công.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button
            variant="brand"
            className="flex-1"
            onClick={() => void handleCopy()}
          >
            <span aria-live="polite">
              {copyState === "copied" ? "Đã sao chép" : "Sao chép liên kết"}
            </span>
          </Button>
          {"share" in navigator && (
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() =>
                // Rejects when the user closes the system share sheet.
                void navigator
                  .share({ title: `Gia sư ${tutor.displayName}`, url })
                  .catch(() => {})
              }
            >
              Ứng dụng khác
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
