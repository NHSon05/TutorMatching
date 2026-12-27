import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { ProfilePageClient } from "@/components/profile/ProfilePageClient";
import { updateCurrentProfile, uploadCurrentAvatar } from "@/lib/api/profile";
import { createQueryClient, sessionKey } from "@/lib/query/client";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/lib/api/profile", async (original) => ({
  ...(await original<typeof import("@/lib/api/profile")>()),
  uploadCurrentAvatar: vi.fn(),
  updateCurrentProfile: vi.fn(),
}));
vi.mock("@/components/profile/TutorProfessionalForm", () => ({
  TutorProfessionalForm: () => null,
}));
vi.mock("@/components/profile/BankAccountForm", () => ({
  BankAccountForm: () => null,
}));
// The crop itself needs a real canvas; tests/step2-photo.test.tsx covers it.
vi.mock("@/components/tutor/onboarding/AvatarCropDialog", () => ({
  AvatarCropDialog: ({ onConfirm }: { onConfirm: (file: File) => void }) => (
    <button onClick={() => onConfirm(new File(["x"], "avatar.jpg"))}>
      Xác nhận ảnh
    </button>
  ),
}));

const learner = {
  id: "learner",
  email: "learner@example.com",
  fullName: "Nguyễn Văn Minh",
  role: "LEARNER",
  status: "ACTIVE",
  phoneNumber: null,
  dateOfBirth: null,
  avatarUrl: null,
};

function view(account: object) {
  const client = createQueryClient();
  client.setQueryData(sessionKey, account);
  render(
    <QueryClientProvider client={client}>
      <ProfilePageClient />
    </QueryClientProvider>
  );
  return client;
}

it("lets a learner change the photo and keeps it when the form is saved", async () => {
  URL.createObjectURL = vi.fn(() => "blob:photo");
  URL.revokeObjectURL = vi.fn();
  const updated = { ...learner, avatarUrl: "/uploads/avatars/new.jpg" };
  vi.mocked(uploadCurrentAvatar).mockResolvedValue(updated as never);
  vi.mocked(updateCurrentProfile).mockResolvedValue(updated as never);
  const client = view(learner);

  const input = screen.getByLabelText("Chọn tệp ảnh đại diện");
  fireEvent.change(input, {
    target: { files: [new File(["x"], "cv.pdf", { type: "application/pdf" })] },
  });
  expect(screen.getByRole("alert")).toHaveTextContent("định dạng ảnh");
  fireEvent.change(input, {
    target: { files: [new File(["x"], "me.png", { type: "image/png" })] },
  });
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận ảnh" }));

  expect(
    await screen.findByRole("button", { name: "Đổi ảnh đại diện" })
  ).toBeInTheDocument();
  expect(client.getQueryData(sessionKey)).toEqual(updated);
  expect(screen.getByAltText(learner.fullName)).toHaveAttribute(
    "src",
    expect.stringContaining("/uploads/avatars/new.jpg")
  );

  fireEvent.change(screen.getByLabelText(/Họ và tên/), {
    target: { value: "Nguyễn Minh" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
  await waitFor(() =>
    expect(updateCurrentProfile).toHaveBeenCalledWith(
      expect.objectContaining({ avatarUrl: "/uploads/avatars/new.jpg" }),
      expect.anything()
    )
  );
});

it("does not offer the learner photo button to tutors", () => {
  view({ ...learner, role: "TUTOR" });
  expect(screen.queryByRole("button", { name: /ảnh đại diện/ })).toBeNull();
});
