import { screen } from "@testing-library/react";
import { render } from "../query-wrapper";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { TutorDashboardClient } from "@/components/tutor/dashboard/TutorDashboardClient";
import { getTutorOverview } from "@/lib/api/tutor-workspace";
import { useSession } from "@/hooks/use-session";

vi.mock("@/hooks/use-session", () => ({
  useSession: vi.fn(),
}));

vi.mock("@/lib/api/tutor-workspace", () => ({ getTutorOverview: vi.fn() }));
vi.mock("@/components/tutor/TutorLiveMatchedPostsFeed", () => ({
  TutorLiveMatchedPostsFeed: () => null,
}));

describe("TutorDashboardClient - Conditional UI Rendering", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("renders ONLY Wireframe 1 (IncompleteProfileDashboard) when tutor profile is not completed", () => {
    vi.mocked(useSession, { partial: true }).mockReturnValue({
      data: {
        id: "tutor-draft",
        fullName: "Nguyễn Văn Minh",
        email: "minh@example.com",
        role: "TUTOR",
        status: "ACTIVE",
        tutorProfileStatus: "DRAFT",
      },
      isLoading: false,
      error: null,
    });

    render(<TutorDashboardClient />);

    // Header & Greeting của Wireframe 1
    expect(screen.getByRole("heading", { name: "Tổng quan" })).toBeInTheDocument();
    expect(screen.getByText("Chào Minh, bắt đầu hành trình dạy học của bạn.")).toBeInTheDocument();

    // 4 Metrics của Wireframe 1 (0, 0, —, 0)
    expect(screen.getByText("học sinh đang dạy")).toBeInTheDocument();
    expect(screen.getByText("buổi học hôm nay")).toBeInTheDocument();
    expect(screen.getByText("cơ hội mới phù hợp")).toBeInTheDocument();
    expect(screen.getByText("liên hệ cần theo dõi")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Hoàn thiện hồ sơ" }).length).toBe(2);

    // Cột trái: Trạng thái chưa có lịch dạy & chưa có học sinh
    expect(screen.getByText("Chưa có lịch dạy")).toBeInTheDocument();
    expect(screen.getByText("Chưa có học sinh")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Thêm học sinh" })).toBeInTheDocument();

    // Cột phải: Khung nhắc nhở hoàn thiện hồ sơ với 3 Checklist
    expect(
      screen.getByRole("heading", { name: "Hoàn thiện hồ sơ để nhận cơ hội phù hợp" })
    ).toBeInTheDocument();
    expect(screen.getByText("Môn dạy và khối lớp")).toBeInTheDocument();
    expect(screen.getByText("Khu vực nhận dạy")).toBeInTheDocument();
    expect(screen.getByText("Khung giờ có thể dạy")).toBeInTheDocument();

    // Bảng theo dõi trống
    expect(screen.getByText("Chưa có liên hệ nào")).toBeInTheDocument();

    // TUYỆT ĐỐI KHÔNG CÓ nội dung của Wireframe 2
    expect(screen.queryByText("Chào Minh, hôm nay bạn có 2 buổi học")).not.toBeInTheDocument();
    expect(screen.queryByText("17:00–18:30")).not.toBeInTheDocument();
    expect(screen.queryByText("Hoàng Nam")).not.toBeInTheDocument();
    expect(screen.queryByText("Minh Anh")).not.toBeInTheDocument();
    expect(screen.queryByText("Toán 8 · Cầu Giấy")).not.toBeInTheDocument();
  });

  it("shows real numbers, today's lessons and pending work for an APPROVED tutor", async () => {
    vi.mocked(useSession, { partial: true }).mockReturnValue({
      data: {
        id: "tutor-approved",
        fullName: "Nguyễn Văn Minh",
        email: "minh@example.com",
        role: "TUTOR",
        status: "ACTIVE",
        tutorProfileStatus: "APPROVED",
      },
      isLoading: false,
      error: null,
    });
    vi.mocked(getTutorOverview).mockResolvedValue({
      activeLearners: 7,
      pendingRequests: 0,
      newOpportunities: 5,
      paymentsToConfirm: 2,
      sessionsToComplete: 0,
      hasBankAccount: false,
      todaySessions: [
        {
          sessionId: "s1",
          hireRequestId: "hire-1",
          learnerName: "Bảo Ngọc",
          subjectName: "Toán",
          teachingMode: "ONLINE",
          startTime: "18:00",
          endTime: "19:30",
          status: "SCHEDULED",
        },
      ],
    });

    render(<TutorDashboardClient />);

    expect(
      await screen.findByText("Chào Minh, hôm nay bạn có 1 buổi học")
    ).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("18:00–19:30")).toBeInTheDocument();
    expect(screen.getByText("Toán · Trực tuyến")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem buổi học" })).toHaveAttribute(
      "href",
      "/request/hire-1"
    );
    expect(
      screen.getByRole("link", { name: /Khai báo tài khoản ngân hàng/ })
    ).toHaveAttribute("href", "/profile#bank-account");
    expect(
      screen.getByRole("link", { name: /cho 2 khoản học phí/ })
    ).toBeInTheDocument();
    expect(screen.queryByText(/Xác nhận hoàn thành/)).not.toBeInTheDocument();
    expect(screen.queryByText("Hoàng Nam")).not.toBeInTheDocument();
  });
});
