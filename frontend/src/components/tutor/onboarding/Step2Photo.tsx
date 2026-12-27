"use client";

import { useState } from "react";
import Image from "next/image";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { uploadTutorAvatar } from "@/lib/api/tutor-onboarding";
import { apiAssetUrl } from "@/lib/api/http";
import { useAvatarUpload } from "@/components/profile/use-avatar-upload";
import { MAX_ZOOM } from "./avatar-crop";

interface Step2PhotoProps {
  avatarUrl?: string;
  onUploaded: (url: string) => void | Promise<void>;
  onUploadingChange?: (uploading: boolean) => void;
  /** Its initials are the default photo. */
  name?: string;
}

export function Step2Photo({
  avatarUrl,
  onUploaded,
  name,
  onUploadingChange,
}: Step2PhotoProps) {
  const { choose, picker, error, isUploading } = useAvatarUpload({
    upload: async (file) => {
      const res = await uploadTutorAvatar(file);
      await onUploaded(res.fileUrl);
    },
    onUploadingChange,
  });
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewZoom, setPreviewZoom] = useState(1);
  const avatarSrc =
    avatarUrl && !avatarUrl.startsWith("http")
      ? apiAssetUrl(avatarUrl)
      : avatarUrl;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">
          2. Ảnh đại diện hồ sơ
        </h2>
        <p className="text-sm text-gray-500 mt-1">
          Hồ sơ có ảnh chân dung rõ nét, chuyên nghiệp nhận được nhiều hơn 85%
          lời mời dạy từ phụ huynh. Bạn có thể bỏ qua bước này, khi đó hồ sơ
          dùng ảnh mặc định là chữ cái tên bạn.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-8 p-6 bg-white rounded-2xl border border-gray-200">
        {/* Khung hiển thị ảnh đại diện */}
        <div className="flex flex-col items-center gap-3">
          <div className="relative w-36 h-36 rounded-full overflow-hidden border-4 border-brand-500/20 bg-gray-100 shadow-md flex items-center justify-center">
            {avatarSrc ? (
              <button
                type="button"
                aria-label="Phóng to ảnh đại diện"
                className="absolute inset-0 cursor-zoom-in rounded-full focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-brand"
                onClick={() => {
                  setPreviewZoom(1);
                  setIsPreviewOpen(true);
                }}
              >
                <Image
                  src={avatarSrc}
                  alt="Ảnh đại diện"
                  fill
                  sizes="144px"
                  className="object-cover"
                  unoptimized
                />
              </button>
            ) : (
              <Avatar
                alt="Ảnh mặc định"
                fallbackText={name}
                className="h-full! w-full! [&_span]:text-5xl"
              />
            )}
          </div>

          <Button
            type="button"
            variant="brand"
            size="small"
            disabled={isUploading}
            onClick={choose}
          >
            {isUploading
              ? "Đang tải ảnh lên..."
              : avatarUrl
                ? "Thay đổi ảnh"
                : "Chọn ảnh từ máy"}
          </Button>
        </div>

        {/* Hướng dẫn chụp ảnh thẻ chuẩn */}
        <div className="flex-1 space-y-3 text-sm text-gray-600">
          <ul className="space-y-2 list-disc list-inside text-gray-900">
            <li>
              Ảnh chân dung chụp rõ mặt, ánh sáng tốt và nền sáng sạch sẽ.
            </li>
            <li>
              Trang phục lịch sự (áo sơ mi, áo đồng phục hoặc trang phục chỉnh
              tề).
            </li>
            <li>
              Nét mặt tươi tắn, biểu cảm thân thiện tạo thiện cảm với phụ huynh
              & học sinh.
            </li>
            <li>
              Không dùng ảnh chụp từ xa, ảnh tập thể hoặc ảnh che mặt, đeo kính
              đen.
            </li>
            <li>Hỗ trợ định dạng JPG, PNG, WEBP dung lượng tối đa 5MB.</li>
          </ul>

          {error && (
            <p className="text-sm text-red-600 font-semibold pt-2">{error}</p>
          )}
        </div>
      </div>

      {picker}

      {avatarSrc && (
        <Dialog
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          title="Ảnh đại diện"
          maxWidth="lg"
        >
          <div className="h-[55vh] w-full overflow-auto">
            <div
              className="relative"
              style={{
                width: `${previewZoom * 100}%`,
                height: `${previewZoom * 100}%`,
              }}
            >
              <Image
                src={avatarSrc}
                alt="Ảnh đại diện phóng to"
                fill
                sizes="512px"
                className="object-contain"
                unoptimized
              />
            </div>
          </div>
          <Slider
            className="mt-4"
            label="Phóng to / thu nhỏ"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={previewZoom}
            formatValue={(value) => `${Math.round(value * 100)}%`}
            onChange={setPreviewZoom}
          />
        </Dialog>
      )}
    </div>
  );
}
