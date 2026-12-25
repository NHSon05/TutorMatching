import { fireEvent, screen, waitFor } from "@testing-library/react";
import { render } from "../query-wrapper";
import { beforeEach, expect, it, vi } from "vitest";
import LoginCard from "@/components/auth/LoginCard";
import { login } from "@/lib/auth/session";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/lib/auth/session", () => ({ login: vi.fn() }));
beforeEach(() => { vi.clearAllMocks(); });
function submit(next?: string) {
  render(<LoginCard next={next} />);
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "learner@example.com" } });
  fireEvent.change(screen.getByLabelText("Mật khẩu"), { target: { value: "password" } });
  fireEvent.click(screen.getByRole("button", { name: /^Đăng nhập$/ }));
}
it("disables submit while awaiting the server", () => {
  vi.mocked(login).mockReturnValue(new Promise(() => {}));
  submit();
  expect(screen.getByRole("button", { name: "Đang đăng nhập..." })).toBeDisabled();
});
it.each([401, 403, 429])("uses a neutral error for denial %s", async status => {
  vi.mocked(login).mockRejectedValue({ status });
  submit();
  expect(await screen.findByText("Không thể đăng nhập. Kiểm tra thông tin hoặc thử lại sau.")).toBeInTheDocument();
  expect(replace).not.toHaveBeenCalled();
});
it("routes using the server role", async () => {
  vi.mocked(login).mockResolvedValue({
    id: "id",
    email: "learner@example.com",
    fullName: "Tutor",
    role: "TUTOR",
    status: "ACTIVE",
    tutorProfileStatus: "APPROVED",
  });
  submit();
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/", { transitionTypes: ["auth-in"] }));
  expect(document.cookie).not.toContain("demo_token");
});

it("routes unverified tutor to /onboarding upon login", async () => {
  vi.mocked(login).mockResolvedValue({
    id: "id",
    email: "learner@example.com",
    fullName: "Tutor",
    role: "TUTOR",
    status: "ACTIVE",
    tutorProfileStatus: "PENDING_REVIEW",
  });
  submit();
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding", { transitionTypes: ["auth-in"] }));
});

it("routes learner to / upon login", async () => {
  vi.mocked(login).mockResolvedValue({ id: "id", email: "learner@example.com", fullName: "Learner", role: "LEARNER", status: "ACTIVE" });
  submit();
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/", { transitionTypes: ["auth-in"] }));
});

it.each([
  ["/tutors/t1?hire=1", "/tutors/t1?hire=1"],
  ["//evil.example", "/"],
  ["/\\evil.example", "/"],
  ["/.//evil.example", "/"],
  ["https://evil.example", "/"],
  ["javascript:alert(1)", "/"],
])("returns a learner to %s only when it is a page on this site", async (next, target) => {
  vi.mocked(login).mockResolvedValue({ id: "id", email: "learner@example.com", fullName: "Learner", role: "LEARNER", status: "ACTIVE" });
  submit(next);
  await waitFor(() => expect(replace).toHaveBeenCalledWith(target, { transitionTypes: ["auth-in"] }));
});
