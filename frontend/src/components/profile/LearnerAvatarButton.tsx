"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useAvatarUpload } from "@/components/profile/use-avatar-upload";
import type { AccountResponse } from "@/lib/api/auth";
import { uploadCurrentAvatar } from "@/lib/api/profile";
import { sessionKey } from "@/lib/query/client";
import { useAuthStore } from "@/stores/use-auth-store";

export function LearnerAvatarButton({ account }: { account: AccountResponse }) {
  const client = useQueryClient();
  const { choose, picker, error, isUploading } = useAvatarUpload({
    upload: async (file) => {
      const result = await uploadCurrentAvatar(file);
      await client.cancelQueries({ queryKey: sessionKey, exact: true });
      // A response from an old session must never restore private account state.
      if (
        client.getQueryData<AccountResponse | null>(sessionKey)?.id !==
        result.id
      )
        return;
      client.setQueryData(sessionKey, result);
      useAuthStore.getState().setAuth({ user: result });
    },
  });

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        size="small"
        disabled={isUploading}
        onClick={choose}
      >
        {account.avatarUrl ? "Đổi ảnh đại diện" : "Thêm ảnh đại diện"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-status-error">
          {error}
        </p>
      )}
      {picker}
    </div>
  );
}
