import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BackButton } from "@/components/BackButton";

afterEach(() => vi.restoreAllMocks());

function click(historyLength: number, init?: MouseEventInit) {
  vi.spyOn(window.history, "length", "get").mockReturnValue(historyLength);
  const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
  render(<BackButton href="/tutors" />);
  const link = screen.getByRole("link", { name: "Quay lại" });
  expect(link).toHaveAttribute("href", "/tutors");
  fireEvent(link, createEvent.click(link, init));
  return back;
}

it("returns to the previous page when there is one", () => {
  expect(click(3)).toHaveBeenCalledOnce();
});

it("follows the link when the page was opened directly", () => {
  expect(click(1)).not.toHaveBeenCalled();
});

it("leaves open-in-new-tab clicks to the browser", () => {
  expect(click(3, { metaKey: true })).not.toHaveBeenCalled();
});
