import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { ProfileForm } from "@/components/profile/ProfileForm";
import type { AccountResponse } from "@/lib/api/auth";
import { updateCurrentProfile } from "@/lib/api/profile";
import { createQueryClient } from "@/lib/query/client";

vi.mock("@/lib/api/profile", async (original) => ({
  ...(await original<typeof import("@/lib/api/profile")>()),
  updateCurrentProfile: vi.fn(),
}));

it("keeps the current photo when saving, without offering a photo URL field", async () => {
  const account: AccountResponse = {
    id: "u1",
    email: "a@example.com",
    fullName: "Tên cũ",
    role: "LEARNER",
    status: "ACTIVE",
    avatarUrl: "https://example.com/me.png",
  };
  vi.mocked(updateCurrentProfile).mockRejectedValue(new Error("offline"));
  render(
    <QueryClientProvider client={createQueryClient()}>
      <ProfileForm account={account} />
    </QueryClientProvider>
  );
  expect(screen.queryByLabelText(/ảnh đại diện/)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Họ và tên/), {
    target: { value: "Tên mới" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
  await waitFor(() =>
    expect(vi.mocked(updateCurrentProfile).mock.calls[0]?.[0]).toMatchObject({
      fullName: "Tên mới",
      avatarUrl: "https://example.com/me.png",
    })
  );
});
