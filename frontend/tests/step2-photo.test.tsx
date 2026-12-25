import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Step2Photo } from "@/components/tutor/onboarding/Step2Photo";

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
