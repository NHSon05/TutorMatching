import { test, expect } from "@playwright/test";

// Attendance, billing, completion and review need lessons in the past, so they are covered by
// HireSessionEndpointTests, HirePaymentEndpointTests and HireReviewEndpointTests (backend).
test("a per-lesson class needs no payment up front and can be cancelled without a refund", async ({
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
  await page.getByRole("link", { name: "Xem chi tiết" }).first().click();
  await page.getByRole("button", { name: "Chấp nhận", exact: true }).click();
  await expect(
    page.getByRole("status", { name: "Trạng thái yêu cầu" })
  ).toHaveText("Đã chấp nhận");


  // 3. The tutor creates a lesson without waiting for a payment; there is nothing to bill yet
  await page.getByLabel("Ngày học").fill(futureDate);
  await page.getByRole("button", { name: "Tạo buổi học" }).click();
  const lessons = page
    .getByRole("list", { name: "Danh sách buổi học" })
    .getByRole("listitem");
  await expect(lessons).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: /Tạo mã thanh toán/ })
  ).toHaveCount(0);

  // 4. The learner owes nothing, cannot complete before a lesson took place, and may cancel
  await login("learner@example.test");
  await page.goto("/learner/requests");
  await page.getByRole("link", { name: "Xem chi tiết" }).first().click();
  await expect(lessons).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Hoàn tất", exact: true })
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Thanh toán học phí" })
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Hủy", exact: true }).click();
  const closeDialog = page.getByRole("dialog");
  await closeDialog.getByLabel(/Lý do hủy/).fill("Đổi lịch học");
  await closeDialog.getByText(/Tôi xác nhận muốn hủy/).click();
  await closeDialog.getByRole("button", { name: "Xác nhận hủy" }).click();
  await expect(
    page.getByRole("status", { name: "Trạng thái yêu cầu" })
  ).toHaveText("Đã hủy");
  await expect(page.getByText(/Gia sư cần hoàn/)).toHaveCount(0);
});
