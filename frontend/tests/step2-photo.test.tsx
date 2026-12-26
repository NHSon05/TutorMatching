import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Step2Photo } from "@/components/tutor/onboarding/Step2Photo";
import {
  clampOffset,
  minZoom,
  photoRect,
} from "@/components/tutor/onboarding/avatar-crop";
import { uploadTutorAvatar } from "@/lib/api/tutor-onboarding";

vi.mock("@/lib/api/tutor-onboarding", () => ({ uploadTutorAvatar: vi.fn() }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(uploadTutorAvatar).mockReset();
});

function choosePhoto(onUploaded = vi.fn()) {
  URL.createObjectURL = vi.fn(() => "blob:photo");
  URL.revokeObjectURL = vi.fn();
  const { container } = render(<Step2Photo onUploaded={onUploaded} />);
  fireEvent.change(container.querySelector("input[type=file]")!, {
    target: { files: [new File(["x"], "me.png", { type: "image/png" })] },
  });
  const photo = screen.getByAltText("Ảnh vừa chọn");
  Object.defineProperties(photo, {
    naturalWidth: { value: 2000 },
    naturalHeight: { value: 1000 },
  });
  return photo;
}

it("previews a chosen photo with zoom and uploads only after confirming", async () => {
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    fillRect: vi.fn(),
    drawImage,
  } as unknown as null);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) =>
    done(new Blob(["x"], { type: "image/jpeg" }))
  );
  vi.mocked(uploadTutorAvatar)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({ fileUrl: "/uploads/a.jpg" } as never);
  const onUploaded = vi.fn();
  const photo = choosePhoto(onUploaded);
  const confirm = screen.getByRole("button", { name: "Dùng ảnh này" });
  expect(confirm).toBeDisabled();

  fireEvent.load(photo);
  fireEvent.change(screen.getByRole("slider"), { target: { value: "2" } });
  expect(photo).toHaveStyle({ width: "400%", height: "200%" });
  expect(uploadTutorAvatar).not.toHaveBeenCalled();

  fireEvent.click(confirm);
  expect(await screen.findByRole("alert")).toHaveTextContent("thất bại");
  fireEvent.click(screen.getByRole("button", { name: "Dùng ảnh này" }));
  await waitFor(() =>
    expect(onUploaded).toHaveBeenCalledWith("/uploads/a.jpg")
  );
  expect(drawImage).toHaveBeenLastCalledWith(photo, -1200, -400, 3200, 1600);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("cancels without uploading and reports an unreadable photo", () => {
  fireEvent.error(choosePhoto());
  expect(screen.getByRole("alert")).toHaveTextContent("Không đọc được ảnh");
  fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(uploadTutorAvatar).not.toHaveBeenCalled();
});

it("keeps the photo covering the frame and centres it when zoomed out", () => {
  const size = { width: 2000, height: 1000 };
  expect(clampOffset(size, 1, { x: 9, y: 9 })).toEqual({ x: 0.5, y: 0 });
  expect(minZoom(size)).toBe(0.5);
  expect(minZoom({ width: 1200, height: 800 })).toBe(0.67);
  expect(photoRect(size, 0.5, { x: 0, y: 0 })).toEqual({
    left: 0,
    top: 0.25,
    width: 1,
    height: 0.5,
  });
});

it("opens and closes the large photo by clicking the photo", () => {
  render(
    <Step2Photo avatarUrl="https://example.com/a.png" onUploaded={vi.fn()} />
  );

  fireEvent.click(
    screen.getByRole("button", { name: "Phóng to ảnh đại diện" })
  );
  expect(screen.getByAltText("Ảnh đại diện phóng to")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Đóng hộp thoại" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("offers no preview before a photo is uploaded", () => {
  render(<Step2Photo onUploaded={vi.fn()} />);
  expect(
    screen.queryByRole("button", { name: "Phóng to ảnh đại diện" })
  ).toBeNull();
});
