import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import PublicNavbar from "@/components/navigation/PublicNavbar";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("@/components/navigation/CourseMegaMenu", () => ({
  CourseMegaMenu: () => null,
  CourseMenuMobile: () => null,
}));

describe("PublicNavbar", () => {
  it.each([
    ["/", "Trang chủ"],
    ["/tutors", "Gia sư"],
    ["/tutors/abc", "Gia sư"],
    ["/mon-hoc/toan-hoc", null],
  ])("marks only the current page on %s", (path, label) => {
    pathname = path;
    render(<PublicNavbar />);
    const current = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page")
      .map((link) => link.textContent);
    expect(current).toEqual(label ? [label] : []);
  });
});
