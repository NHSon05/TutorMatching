"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getTutorBankAccount,
  saveTutorBankAccount,
  type TutorBankAccount,
} from "@/lib/api/tutor-workspace";
import { ApiError } from "@/lib/api/http";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dropdown } from "@/components/ui/dropdown";
import { TextField } from "@/components/ui/text-field";

// VietQR bank codes (api.vietqr.io/v2/banks).
const BANKS = [
  ["VCB", "Vietcombank"],
  ["ICB", "VietinBank"],
  ["BIDV", "BIDV"],
  ["VBA", "Agribank"],
  ["MB", "MBBank"],
  ["TCB", "Techcombank"],
  ["ACB", "ACB"],
  ["VPB", "VPBank"],
  ["TPB", "TPBank"],
  ["STB", "Sacombank"],
  ["HDB", "HDBank"],
  ["VIB", "VIB"],
  ["SHB", "SHB"],
  ["OCB", "OCB"],
  ["MSB", "MSB"],
  ["EIB", "Eximbank"],
  ["SEAB", "SeABank"],
  ["LPB", "LPBank"],
  ["NAB", "NamABank"],
  ["CAKE", "CAKE"],
  ["TIMO", "Timo"],
].map(([value, label]) => ({ value, label }));

const queryKey = (accountId: string) => ["tutor-bank-account", accountId];

export function BankAccountForm({ accountId }: { accountId: string }) {
  const query = useQuery({
    queryKey: queryKey(accountId),
    queryFn: ({ signal }) => getTutorBankAccount(signal),
  });
  if (query.isPending)
    return (
      <Card>
        <p role="status">Đang tải tài khoản nhận học phí...</p>
      </Card>
    );
  if (query.isError)
    return (
      <Card>
        <p role="alert" className="mb-3 text-status-error">
          Không thể tải tài khoản nhận học phí.
        </p>
        <Button variant="secondary" onClick={() => void query.refetch()}>
          Tải lại tài khoản
        </Button>
      </Card>
    );
  return <Editor accountId={accountId} initial={query.data} />;
}

function Editor({
  accountId,
  initial,
}: {
  accountId: string;
  initial: TutorBankAccount | null;
}) {
  const client = useQueryClient();
  const [draft, setDraft] = useState<TutorBankAccount>(
    initial ?? { bankCode: "", accountNumber: "", accountName: "" }
  );
  const save = useMutation({
    mutationFn: saveTutorBankAccount,
    onSuccess: (_, saved) => {
      client.setQueryData(queryKey(accountId), saved);
      return client.invalidateQueries({
        queryKey: ["tutor-overview", accountId],
      });
    },
  });
  const change = (next: Partial<TutorBankAccount>) => {
    setDraft((prev) => ({ ...prev, ...next }));
    save.reset();
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (save.isPending) return;
    save.mutate({
      bankCode: draft.bankCode,
      accountNumber: draft.accountNumber.replace(/\s/g, ""),
      accountName: draft.accountName.trim(),
    });
  }

  return (
    <Card id="bank-account">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <h2 className="text-lg font-bold">Tài khoản nhận học phí</h2>
          <p className="text-base text-content-secondary">
            Dùng để tạo mã VietQR cho học viên đã được bạn nhận dạy. Kiểm tra kỹ
            vì tiền được chuyển thẳng vào tài khoản này.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Dropdown
            label="Ngân hàng"
            placeholder="Chọn ngân hàng"
            options={BANKS}
            value={draft.bankCode}
            onChange={(bankCode) => change({ bankCode })}
            isSearchable
            isFullWidth
          />
          <TextField
            label="Số tài khoản"
            required
            minLength={4}
            maxLength={30}
            autoComplete="off"
            value={draft.accountNumber}
            onChange={(e) => change({ accountNumber: e.target.value })}
            isFullWidth
          />
          <TextField
            label="Tên chủ tài khoản"
            required
            minLength={2}
            maxLength={100}
            autoComplete="off"
            value={draft.accountName}
            onChange={(e) => change({ accountName: e.target.value })}
            isFullWidth
          />
        </div>
        {save.isError && (
          <p role="alert" className="text-status-error">
            {save.error instanceof ApiError
              ? save.error.errors
                ? Object.values(save.error.errors).flat().join(" ")
                : save.error.title
              : "Chưa thể lưu tài khoản. Vui lòng thử lại."}
          </p>
        )}
        {save.isSuccess && (
          <p role="status" className="text-status-success">
            Đã lưu tài khoản nhận học phí.
          </p>
        )}
        <Button
          type="submit"
          variant="brand"
          isLoading={save.isPending}
          disabled={save.isPending || !draft.bankCode}
        >
          Lưu tài khoản
        </Button>
      </form>
    </Card>
  );
}
