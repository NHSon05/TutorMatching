export interface Size {
  width: number;
  height: number;
}
export interface Point {
  x: number;
  y: number;
}

export const MAX_ZOOM = 3;
const OUTPUT_SIZE = 800;

/** Zoom at which the whole photo fits in the frame; 1 means its short side fills the frame. */
export function minZoom({ width, height }: Size): number {
  // Whole percent, so the slider's 0.01 steps can land exactly on 1.
  return (
    Math.ceil((Math.min(width, height) / Math.max(width, height)) * 100) / 100
  );
}

/** Keeps the photo covering the frame, or centred along a side shorter than the frame. */
export function clampOffset(size: Size, zoom: number, offset: Point): Point {
  const short = Math.min(size.width, size.height);
  const clamp = (value: number, side: number) => {
    const limit = Math.max(0, ((side / short) * zoom - 1) / 2);
    return Math.min(limit, Math.max(-limit, value)) || 0;
  };
  return { x: clamp(offset.x, size.width), y: clamp(offset.y, size.height) };
}

/** Photo rectangle in fractions of the square frame, shared by the preview and the saved file. */
export function photoRect(size: Size, zoom: number, offset: Point) {
  const short = Math.min(size.width, size.height);
  const width = (size.width / short) * zoom;
  const height = (size.height / short) * zoom;
  return {
    left: 0.5 - width / 2 + offset.x,
    top: 0.5 - height / 2 + offset.y,
    width,
    height,
  };
}

export async function cropToFile(
  image: HTMLImageElement,
  rect: ReturnType<typeof photoRect>
): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = OUTPUT_SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable.");
  // JPEG has no transparency; uncovered areas would turn black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
  context.imageSmoothingQuality = "high";
  context.drawImage(
    image,
    rect.left * OUTPUT_SIZE,
    rect.top * OUTPUT_SIZE,
    rect.width * OUTPUT_SIZE,
    rect.height * OUTPUT_SIZE
  );
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.9)
  );
  if (!blob) throw new Error("Could not encode the photo.");
  return new File([blob], "avatar.jpg", { type: "image/jpeg" });
}
