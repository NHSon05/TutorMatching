"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { AvatarCropDialog } from "@/components/tutor/onboarding/AvatarCropDialog";

interface UseAvatarUploadOptions {
  /** Sends the cropped photo and finishes once the page shows it. */
  upload: (file: File) => Promise<void>;
  onUploadingChange?: (uploading: boolean) => void;
}

/** Choose a photo, preview and crop it, then upload. Render `picker` once; `choose` opens the file dialog. */
export function useAvatarUpload({
  upload,
  onUploadingChange,
}: UseAvatarUploadOptions) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chosenSrc, setChosenSrc] = useState<string | null>(null);
  useEffect(() => {
    if (chosenSrc) return () => URL.revokeObjectURL(chosenSrc);
  }, [chosenSrc]);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Lets the same file be chosen again after cancelling.
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Vui lòng chọn tệp định dạng ảnh (JPG, PNG, WEBP).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Kích thước ảnh không được vượt quá 5MB.");
      return;
    }

    setError(null);
    setChosenSrc(URL.createObjectURL(file));
  };

  const handleConfirm = async (file: File) => {
    setError(null);
    setIsUploading(true);
    onUploadingChange?.(true);

    try {
      await upload(file);
      setChosenSrc(null);
    } catch {
      setError("Tải ảnh lên thất bại. Vui lòng kiểm tra kết nối và thử lại.");
    } finally {
      setIsUploading(false);
      onUploadingChange?.(false);
    }
  };

  return {
    isUploading,
    /** Null while the preview is open: the dialog shows the error itself. */
    error: chosenSrc ? null : error,
    choose: () => inputRef.current?.click(),
    picker: (
      <>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-label="Chọn tệp ảnh đại diện"
          className="hidden"
          onChange={handleFileChange}
        />
        {chosenSrc && (
          <AvatarCropDialog
            src={chosenSrc}
            isUploading={isUploading}
            error={error}
            onCancel={() => {
              setError(null);
              setChosenSrc(null);
            }}
            onConfirm={(file) => void handleConfirm(file)}
          />
        )}
      </>
    ),
  };
}
