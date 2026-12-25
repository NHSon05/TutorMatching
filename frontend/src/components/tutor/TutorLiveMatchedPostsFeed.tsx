"use client";

import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { usePostMatchStream } from "@/hooks/usePostMatchStream";
import { useSession } from "@/hooks/use-session";
import { getTutorMatchedPosts } from "@/lib/api/tutor-demands";

export function TutorLiveMatchedPostsFeed() {
  const { status, liveItems } = usePostMatchStream({ enabled: true });
  const { data: account } = useSession();
  // shortcut: newest 20 posts only, add paging when tutors match more than that at once.
  const history = useQuery({
    queryKey: ["matched-posts", account?.id],
    queryFn: () => getTutorMatchedPosts(1, 20),
    enabled: !!account?.id,
    staleTime: 0,
  });
  const saved = history.data?.items ?? [];
  const savedIds = new Set(saved.map((item) => item.notificationId));
  const items = [
    ...liveItems.filter((item) => !savedIds.has(item.notificationId)),
    ...saved,
  ];

  const statusBadge =
    status === "connected" ? (
      <Badge variant="success" dot size="small">
        Đang nhận thông báo trực tuyến
      </Badge>
    ) : status === "reconnecting" ? (
      <Badge variant="warning" dot size="small">
        Đang kết nối lại...
      </Badge>
    ) : (
      <Badge variant="gray" size="small">
        Chưa kết nối
      </Badge>
    );

  return (
    <Card padding="medium" className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            Yêu cầu tìm gia sư phù hợp theo thời gian thực
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Tự động cập nhật khi học viên đăng nhu cầu khớp hồ sơ của bạn.
          </p>
        </div>
        {statusBadge}
      </div>

      {history.isError && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-status-error">
            Không thể tải các yêu cầu trước đó.
          </p>
          <Button
            variant="secondary"
            size="small"
            onClick={() => void history.refetch()}
          >
            Thử lại
          </Button>
        </div>
      )}
      {items.length === 0 ? (
        <p className="py-4 text-sm text-content-secondary">
          {history.isLoading
            ? "Đang tải yêu cầu phù hợp..."
            : "Chưa có yêu cầu nào phù hợp với hồ sơ của bạn."}
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card
              key={item.notificationId}
              padding="small"
              className="space-y-2"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-bold text-sm text-gray-900 dark:text-gray-100">
                  {`${item.subjectName} • Lớp ${item.gradeLevel}`}
                </span>
                <div className="flex items-center gap-2">
                  <Badge variant="brand" size="small">
                    {`${item.tuitionFeeVnd.toLocaleString("vi-VN")}đ/buổi`}
                  </Badge>
                  <Badge variant="success" size="small">
                    {`Khớp ${Math.round(item.matchScore * 100)}%`}
                  </Badge>
                </div>
              </div>

              <p className="text-sm text-gray-700 dark:text-gray-300">
                {item.rawContent}
              </p>

              <div className="flex items-center gap-2 flex-wrap text-sm text-gray-500">
                <span>
                  {item.districtName
                    ? `${item.districtName}, ${item.provinceName}`
                    : item.provinceName}
                </span>
                {item.isLocationAmbiguous && (
                  <Badge variant="warning" size="small">
                    Địa chỉ chưa rõ Quận/Huyện
                  </Badge>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </Card>
  );
}

export default TutorLiveMatchedPostsFeed;
