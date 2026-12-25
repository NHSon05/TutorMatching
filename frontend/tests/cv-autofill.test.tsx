import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import { TutorOnboardingWizard } from "@/components/tutor/onboarding/TutorOnboardingWizard";
import { getPublicCatalog } from "@/lib/api/catalog";
import { ApiError } from "@/lib/api/http";
import {
  extractTutorCv,
  getTutorOnboarding,
  saveTutorOnboardingDraft,
  type CvSuggestions,
  type TutorOnboardingResponse,
} from "@/lib/api/tutor-onboarding";
import { createQueryClient } from "@/lib/query/client";

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/hooks/use-session", () => ({
  useSession: () => ({ data: null, isLoading: false }),
}));
vi.mock("@/lib/api/catalog", () => ({ getPublicCatalog: vi.fn() }));
vi.mock("@/lib/api/tutor-onboarding", () => ({
  extractTutorCv: vi.fn(),
  getTutorOnboarding: vi.fn(),
  saveTutorOnboardingDraft: vi.fn(),
  submitTutorOnboarding: vi.fn(),
  uploadTutorAvatar: vi.fn(),
  uploadTutorCertificate: vi.fn(),
}));

const router = { replace: vi.fn(), push: vi.fn() };
const profile: TutorOnboardingResponse = {
  version: "v1",
  cvAutofillEnabled: true,
  status: "DRAFT",
  currentStep: 1,
  about: { fullName: "Tên Tài Khoản", phoneNumber: "0100000999" },
  hasCertifications: false,
  certifications: [],
  // The API sends null, not undefined, for an empty year.
  education: {
    schoolName: "Trường đã nhập",
    yearOfStudy: null as unknown as undefined,
  },
  description: {},
  pricing: { isNegotiable: true },
  discovery: { subjects: [], teachingModes: ["ONLINE"] },
};
const cv: CvSuggestions = {
  fullName: "Tên Trong CV",
  dateOfBirth: "2003-03-12",
  phoneNumber: "0100000101",
  languages: ["Tiếng Anh"],
  subjects: [{ subjectId: "math", name: "Toán học" }],
  levelCodes: ["HIGH_SCHOOL"],
  educationType: "STUDYING",
  schoolName: "Trường trong CV",
  degree: "Cử nhân",
  specialization: null,
  yearOfStudy: 3,
  experienceYears: 2,
  certifications: [],
  bio: "Giới thiệu từ CV",
  teachingMethodology: null,
  achievementsAndResults: null,
};
const file = new File(["cv"], "cv.pdf", { type: "application/pdf" });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getTutorOnboarding).mockResolvedValue(profile);
  vi.mocked(saveTutorOnboardingDraft).mockResolvedValue({
    ...profile,
    version: "v2",
  });
  vi.mocked(extractTutorCv).mockResolvedValue(cv);
  vi.mocked(getPublicCatalog).mockImplementation(async (kind) =>
    kind === "subjects"
      ? [{ code: "math", name: "Toán học", isActive: true }]
      : kind === "teaching-levels"
        ? [{ code: "HIGH_SCHOOL", name: "THPT", isActive: true }]
        : []
  );
});

function view() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <TutorOnboardingWizard />
    </QueryClientProvider>
  );
}

async function openAndRead() {
  view();
  fireEvent.click(await screen.findByRole("button", { name: "Tải CV lên" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.change(dialog.querySelector('input[type="file"]')!, {
    target: { files: [file] },
  });
  fireEvent.click(within(dialog).getByRole("checkbox"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Đọc CV" }));
}

it("does not send the CV until a file is chosen and consent is given", async () => {
  view();
  fireEvent.click(await screen.findByRole("button", { name: "Tải CV lên" }));
  const dialog = screen.getByRole("dialog");
  const read = within(dialog).getByRole("button", { name: "Đọc CV" });
  const consent = within(dialog).getByRole("checkbox");
  expect(consent).not.toBeChecked();
  fireEvent.change(dialog.querySelector('input[type="file"]')!, {
    target: { files: [file] },
  });
  expect(read).toBeDisabled();
  fireEvent.click(consent);
  expect(read).toBeEnabled();
  expect(extractTutorCv).not.toHaveBeenCalled();
});

it("fills the picked fields and saves them through the draft", async () => {
  await openAndRead();
  const school = await screen.findByRole("checkbox", { name: "Trường" });
  expect(school).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Họ và tên" })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Ngày sinh" })).toBeChecked();
  expect(await screen.findByText("Toán học — THPT")).toBeInTheDocument();
  expect(saveTutorOnboardingDraft).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: /^Điền \d+ mục/ }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Lưu nháp/ }));
  await waitFor(() =>
    expect(saveTutorOnboardingDraft).toHaveBeenCalledTimes(1)
  );
  const draft = vi.mocked(saveTutorOnboardingDraft).mock.calls[0][0];
  expect(draft).toMatchObject({
    expectedVersion: "v1",
    discovery: {
      subjects: [{ subjectId: "math", levelCodes: ["HIGH_SCHOOL"] }],
      teachingModes: ["ONLINE"],
    },
    education: {
      educationType: "STUDYING",
      yearOfStudy: 3,
      schoolName: "Trường đã nhập",
      degree: "Cử nhân",
    },
    description: { bio: "Giới thiệu từ CV", experienceYears: 2 },
  });
  expect(draft.about).toEqual({
    subjects: ["Toán học"],
    languages: ["Tiếng Việt", "Tiếng Anh"],
    dateOfBirth: "2003-03-12",
  });

  // Account details go out once; later saves must not overwrite the account page.
  await screen.findByText(/Đã lưu nháp/);
  fireEvent.click(screen.getByRole("button", { name: /Lưu nháp/ }));
  await waitFor(() =>
    expect(saveTutorOnboardingDraft).toHaveBeenCalledTimes(2)
  );
  expect(
    vi.mocked(saveTutorOnboardingDraft).mock.calls[1][0].about
  ).not.toHaveProperty("dateOfBirth");
});

it("drops a CV phone number that another account uses, so saving still works", async () => {
  vi.mocked(saveTutorOnboardingDraft).mockRejectedValueOnce(
    new ApiError(
      409,
      "Điện thoại đã được sử dụng",
      { phoneNumber: ["Số điện thoại này đã được sử dụng."] },
      null,
      ""
    )
  );
  await openAndRead();
  fireEvent.click(
    await screen.findByRole("checkbox", { name: "Số điện thoại" })
  );
  fireEvent.click(screen.getByRole("button", { name: /^Điền \d+ mục/ }));
  fireEvent.click(screen.getByRole("button", { name: /Lưu nháp/ }));
  expect(
    await screen.findByText(/Số điện thoại này đã được sử dụng/)
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Lưu nháp/ }));
  await waitFor(() =>
    expect(saveTutorOnboardingDraft).toHaveBeenCalledTimes(2)
  );
  const [first, second] = vi.mocked(saveTutorOnboardingDraft).mock.calls;
  expect(first[0].about).toHaveProperty("phoneNumber", "0100000101");
  expect(second[0].about).not.toHaveProperty("phoneNumber");
});

it("forgets the file and the result when the dialog closes", async () => {
  await openAndRead();
  await screen.findByRole("checkbox", { name: "Trường" });
  fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
  fireEvent.click(screen.getByRole("button", { name: "Tải CV lên" }));
  expect(screen.queryByText("cv.pdf")).not.toBeInTheDocument();
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(screen.getByRole("button", { name: "Đọc CV" })).toBeDisabled();
});

it("is hidden when the server has no AI key", async () => {
  vi.mocked(getTutorOnboarding).mockResolvedValue({
    ...profile,
    cvAutofillEnabled: false,
  });
  view();
  await screen.findByText("Hoàn thiện hồ sơ");
  expect(screen.queryByText("Điền nhanh từ CV")).not.toBeInTheDocument();
});

it("is hidden while the profile is under review", async () => {
  vi.mocked(getTutorOnboarding).mockResolvedValue({
    ...profile,
    status: "PENDING_REVIEW",
  });
  view();
  fireEvent.click(
    await screen.findByRole("button", { name: "Xem lại thông tin đã nộp" })
  );
  await screen.findByText("Hoàn thiện hồ sơ");
  expect(screen.queryByText("Điền nhanh từ CV")).not.toBeInTheDocument();
});
