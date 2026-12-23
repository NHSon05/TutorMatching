import { test, expect } from "@playwright/test";

// Attendance, completion and review need lessons in the past, so they are covered by
// HireSessionEndpointTests and HireReviewEndpointTests (backend) with a controlled clock.
test("tutor confirms the transfer, completion waits for lessons, and cancelling records the refund", async ({
  page,
  context,
}) => {
  const api = process.env.PLAYWRIGHT_API_BASE_URL;
  const password = process.env.DISCOVERY_FIXTURE_PASSWORD;
  if (!api || !password) {
    throw new Error("Requires PLAYWRIGHT_API_BASE_URL and DISCOVERY_FIXTURE_PASSWORD.");
  }
  test.setTimeout(180_000);

  await context.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = request.url().replace("http://localhost:5014/api/v1", api);
    await route.continue({ url });
  });

  async function login(email: string) {
    await context.clearCookies();
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(password!);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page).not.toHaveURL(/\/login/);
  }

  // 1. Learner logs in and creates a hire request
  await login("learner@example.test");

  await page.goto("/tutors");
  await page
    .getByRole("link", {
      name: "Xem hồ sơ Discovery Browser Tutor",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: /Thuê gia sư|Đăng ký học|Gửi yêu cầu/ })
    .first()
    .click();

  const hireDialog = page.getByRole("dialog");
  const futureDate = new Date(Date.now() + 7 * 86400000)
    .toISOString()
    .slice(0, 10);
  await hireDialog.getByLabel("Ngày bắt đầu").fill(futureDate);
  await hireDialog.getByText(/Thứ 2: 18:00/).click();
  await hireDialog
    .getByRole("button", { name: "Gửi yêu cầu" })
    .click();
  await expect(
    hireDialog.getByText("Đã gửi yêu cầu thuê gia sư!")
  ).toBeVisible();
  await hireDialog.getByRole("button", { name: "Đóng", exact: true }).click();

  // 2. Tutor declares the receiving bank account, then accepts the request
  await login("tutor@example.test");
  await page.goto("/profile");
  await page.getByRole("button", { name: "Ngân hàng" }).click();
  await page.getByRole("option", { name: "MBBank" }).click();
  await page.getByLabel("Số tài khoản").fill("0123456789");
  await page.getByLabel("Tên chủ tài khoản").fill("DISCOVERY TUTOR");
  await page.getByRole("button", { name: "Lưu tài khoản" }).click();
  await expect(page.getByText("Đã lưu tài khoản nhận học phí.")).toBeVisible();

  await page.goto("/request");
  await page.getByRole("link", { name: "Xem chi tiết →" }).first().click();
  await page.getByRole("button", { name: "Chấp nhận yêu cầu" }).click();
  await expect(
    page.getByRole("status", { name: "Trạng thái yêu cầu" })
  ).toHaveText("Đã chấp nhận");
  const lessons = page
    .getByRole("list", { name: "Danh sách buổi học" })
    .getByRole("listitem");
  await expect(lessons.first()).toBeVisible();

  // 3. Learner reports the transfer; that alone must not count as paid
  await login("learner@example.test");
  await page.goto("/learner/requests");
  await page.getByRole("link", { name: "Xem chi tiết →" }).first().click();
  const completeBtn = page.getByRole("button", { name: "Hoàn tất", exact: true });
  await expect(completeBtn).toBeDisabled();
  await page.getByRole("button", { name: "Thanh toán học phí" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Tôi đã chuyển khoản" })
    .click();
  await expect(
    page.getByText("Đã báo chuyển khoản. Đang chờ gia sư xác nhận đã nhận tiền.")
  ).toBeVisible();

  // 4. Tutor confirms the money arrived; completion still waits for the lessons
  await login("tutor@example.test");
  await page.goto("/request");
  await page.getByRole("link", { name: "Xem chi tiết →" }).first().click();
  await page.getByRole("button", { name: "Đã nhận được tiền" }).click();
  await expect(page.getByText(/Đã thanh toán học phí/)).toBeVisible();
  await expect(completeBtn).toBeDisabled();

  // 5. Learner cancels: every lesson is untaught, so the whole package is owed back
  await login("learner@example.test");
  await page.goto("/learner/requests");
  await page.getByRole("link", { name: "Xem chi tiết →" }).first().click();
  await page.getByRole("button", { name: "Hủy", exact: true }).click();
  const closeDialog = page.getByRole("dialog");
  await closeDialog.getByLabel(/Lý do hủy/).fill("Đổi lịch học");
  await closeDialog.getByText(/Tôi xác nhận muốn hủy/).click();
  await closeDialog.getByRole("button", { name: "Xác nhận hủy" }).click();
  await expect(page.getByText(/Gia sư cần hoàn/)).toBeVisible();
  await page.getByRole("button", { name: "Đã nhận tiền hoàn" }).click();
  await expect(page.getByText(/Gia sư đã hoàn/)).toBeVisible();
});
