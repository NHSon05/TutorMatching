import { fireEvent, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { render } from "../query-wrapper";
import { BankAccountForm } from "@/components/profile/BankAccountForm";
import { getTutorBankAccount, saveTutorBankAccount } from "@/lib/api/tutor-workspace";

vi.mock("@/lib/api/tutor-workspace", () => ({
  getTutorBankAccount: vi.fn(),
  saveTutorBankAccount: vi.fn(),
}));

it("saves the account without the spaces people type in the number", async () => {
  vi.mocked(getTutorBankAccount).mockResolvedValue({
    bankCode: "MB",
    accountNumber: "0001",
    accountName: "NGUYEN AN",
  });
  vi.mocked(saveTutorBankAccount).mockResolvedValue(undefined);
  render(<BankAccountForm accountId="tutor-1" />);

  fireEvent.change(await screen.findByLabelText(/Số tài khoản/), {
    target: { value: "0123 456 789" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Lưu tài khoản" }));

  expect(await screen.findByText("Đã lưu tài khoản nhận học phí.")).toBeInTheDocument();
  expect(vi.mocked(saveTutorBankAccount).mock.calls[0][0]).toEqual({
    bankCode: "MB",
    accountNumber: "0123456789",
    accountName: "NGUYEN AN",
  });
});
