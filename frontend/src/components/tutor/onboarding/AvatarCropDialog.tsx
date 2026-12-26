"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import {
  clampOffset,
  cropToFile,
  MAX_ZOOM,
  minZoom,
  photoRect,
  type Point,
  type Size,
} from "./avatar-crop";

const ARROWS: Record<string, Point> = {
  ArrowLeft: { x: -0.05, y: 0 },
  ArrowRight: { x: 0.05, y: 0 },
  ArrowUp: { x: 0, y: -0.05 },
  ArrowDown: { x: 0, y: 0.05 },
};

interface AvatarCropDialogProps {
  /** Object URL of the chosen file. */
  src: string;
  isUploading: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (file: File) => void;
}

/** Preview of a newly chosen photo: zoom and drag, then upload exactly what the circle shows. */
export function AvatarCropDialog({
  src,
  isUploading,
  error,
  onCancel,
  onConfirm,
}: AvatarCropDialogProps) {
  const imageRef = useRef<HTMLImageElement>(null);
  const dragFrom = useRef<Point | null>(null);
  const [size, setSize] = useState<Size | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const [photoError, setPhotoError] = useState<string | null>(null);

  const rect = size && photoRect(size, zoom, offset);
  const percent = (value: number) => `${value * 100}%`;

  const move = (delta: Point) => {
    if (!size || isUploading) return;
    setOffset((current) =>
      clampOffset(size, zoom, {
        x: current.x + delta.x,
        y: current.y + delta.y,
      })
    );
  };
  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragFrom.current) return;
    const frame = e.currentTarget.clientWidth;
    move({
      x: (e.clientX - dragFrom.current.x) / frame,
      y: (e.clientY - dragFrom.current.y) / frame,
    });
    dragFrom.current = { x: e.clientX, y: e.clientY };
  };
  const stopDrag = () => {
    dragFrom.current = null;
  };
  const handleKeyDown = (e: KeyboardEvent) => {
    const delta = ARROWS[e.key];
    if (!delta) return;
    e.preventDefault();
    move(delta);
  };
  const handleConfirm = async () => {
    if (!imageRef.current || !rect) return;
    setPhotoError(null);
    try {
      onConfirm(await cropToFile(imageRef.current, rect));
    } catch {
      setPhotoError("Không xử lý được ảnh này. Vui lòng chọn ảnh khác.");
    }
  };

  const message = photoError ?? error;
  return (
    <Dialog
      isOpen
      onClose={() => !isUploading && onCancel()}
      closeOnBackdropClick={false}
      title="Xem trước ảnh đại diện"
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={isUploading}
            onClick={onCancel}
          >
            Hủy
          </Button>
          <Button
            type="button"
            variant="brand"
            disabled={!size}
            isLoading={isUploading}
            onClick={() => void handleConfirm()}
          >
            Dùng ảnh này
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div
          role="group"
          tabIndex={0}
          aria-label="Vị trí ảnh, dùng phím mũi tên để di chuyển"
          className="relative mx-auto aspect-square w-full max-w-72 cursor-grab touch-none select-none overflow-hidden rounded-full border border-border-default bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:cursor-grabbing"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            dragFrom.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={handlePointerMove}
          onPointerUp={stopDrag}
          onPointerCancel={stopDrag}
          onKeyDown={handleKeyDown}
        >
          <img
            ref={imageRef}
            src={src}
            alt="Ảnh vừa chọn"
            draggable={false}
            className="absolute max-w-none"
            style={
              rect
                ? {
                    left: percent(rect.left),
                    top: percent(rect.top),
                    width: percent(rect.width),
                    height: percent(rect.height),
                  }
                : { visibility: "hidden" }
            }
            onLoad={(e) =>
              setSize({
                width: e.currentTarget.naturalWidth,
                height: e.currentTarget.naturalHeight,
              })
            }
            onError={() =>
              setPhotoError("Không đọc được ảnh này. Vui lòng chọn ảnh khác.")
            }
          />
        </div>
        <p className="text-center text-content-secondary">
          Kéo ảnh để chỉnh vị trí.
        </p>
        <Slider
          label="Phóng to / thu nhỏ"
          min={size ? minZoom(size) : 1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          disabled={!size || isUploading}
          formatValue={(value) => `${Math.round(value * 100)}%`}
          onChange={(value) => {
            if (!size) return;
            setZoom(value);
            setOffset((current) => clampOffset(size, value, current));
          }}
        />
        {message && (
          <p role="alert" className="font-medium text-status-error">
            {message}
          </p>
        )}
      </div>
    </Dialog>
  );
}
