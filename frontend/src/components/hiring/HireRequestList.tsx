"use client";
import Link from "next/link";
import { useSession } from "@/hooks/use-session";
import { useHireRequestList } from "@/hooks/use-hire-request-list";
import { formatVietnamDateTime } from "@/lib/date-time";
import { publicAvatarUrl } from "@/lib/api/tutors";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Tabs, type TabOption } from "@/components/ui/tabs";
import { useUIStore } from "@/stores/use-ui-store";
import { hireStatuses } from "./hire-status";

const viewIcon = (path: string) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={path} />
  </svg>
);

const viewOptions = [
  {
    value: "list",
    label: "Danh sách",
    iconOnly: true,
    icon: viewIcon("M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"),
  },
  {
    value: "grid",
    label: "Lưới",
    iconOnly: true,
    icon: viewIcon("M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"),
  },
];

const statusTabs: TabOption[] = [
  { id: "", label: "Tất cả trạng thái" },
  ...Object.entries(hireStatuses).map(([value, info]) => ({
    id: value,
    label: info.label,
  })),
];

export function HireRequestList({
  audience,
}: {
  audience: "learner" | "tutor";
}) {
  const { data: account, isPending, isError } = useSession();
  if (isPending) return <p role="status">Đang kiểm tra phiên đăng nhập…</p>;
  if (isError || !account)
    return (
      <p role="alert">
        Không thể kiểm tra phiên đăng nhập. Vui lòng đăng nhập lại.
      </p>
    );
  return (
    <RequestListContent key={`${account.id}:${audience}`} audience={audience} />
  );
}
function RequestListContent({ audience }: { audience: "learner" | "tutor" }) {
  const list = useHireRequestList();
  const view = useUIStore((state) => state.requestView);
  const setView = useUIStore((state) => state.setRequestView);
  const isGrid = view === "grid";
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-neutral-900">
          Yêu cầu thuê gia sư
        </h1>
        <SegmentedControl
          options={viewOptions}
          value={view}
          onChange={(value) => setView(value === "grid" ? "grid" : "list")}
        />
      </div>
      <Tabs
        tabs={statusTabs}
        activeTab={list.status}
        onChange={list.changeStatus}
        roleVariant="brand"
        variant="line"
        className="mb-4"
      />
      {list.isPending && <p role="status">Đang tải danh sách yêu cầu…</p>}
      {list.isError && (
        <Card className="p-5 space-y-3">
          <p role="alert" className="text-status-error">
            Không thể tải danh sách yêu cầu thuê.
          </p>
          <Button variant="secondary" onClick={() => void list.refetch()}>
            Thử lại
          </Button>
        </Card>
      )}
      {!list.isPending && !list.isError && list.data?.items.length === 0 && (
        <p role="status">Không có yêu cầu nào phù hợp.</p>
      )}
      {!list.isError && list.data && (
        <ul
          aria-label="Danh sách yêu cầu"
          className={
            isGrid
              ? "grid gap-3 min-[744px]:grid-cols-2 xl:grid-cols-4"
              : "space-y-3"
          }
        >
          {list.data.items.map((item) => {
            const status = hireStatuses[item.status] ?? {
              label: item.status,
              variant: "gray" as const,
            };
            const person = audience === "learner" ? item.tutor : item.learner;
            const href =
              audience === "tutor"
                ? `/request/${item.id}`
                : `/learner/requests/${item.id}`;
            const messageHref = `/messages?conversationId=${item.conversationId}`;
            const sentAt = `Gửi lúc: ${formatVietnamDateTime(item.createdAt)}`;
            return (
              <li key={item.id}>
                {isGrid ? (
                  <Card padding="none" className="p-4">
                    <div className="relative">
                      <Avatar
                        shape="rounded"
                        className="aspect-square flex! h-auto! w-full! [&_span]:text-4xl"
                        src={publicAvatarUrl(person.avatarUrl ?? null)}
                        alt={person.displayName}
                      />
                      <Badge
                        variant={status.variant}
                        size="small"
                        className="absolute top-1.5 right-1.5"
                      >
                        {status.label}
                      </Badge>
                    </div>
                    <div className="space-y-2 pt-2 pb-1">
                      <div>
                        <p
                          className="truncate text-lg font-semibold"
                          title={person.displayName}
                        >
                          {person.displayName}
                        </p>
                        <p className="text-sm text-content-secondary">
                          {sentAt}
                        </p>
                      </div>
                      <Button asChild variant="brand" size="medium" isFullWidth>
                        <Link href={href} className="px-1! whitespace-nowrap">
                          Xem chi tiết
                        </Link>
                      </Button>
                      <Button
                        asChild
                        variant="secondary"
                        size="medium"
                        isFullWidth
                      >
                        <Link href={messageHref}>Nhắn tin</Link>
                      </Button>
                    </div>
                  </Card>
                ) : (
                  <Card className="p-5 flex flex-wrap items-end gap-3">
                    <div className="space-y-2">
                      <p className="font-semibold">{person.displayName}</p>
                      <Badge variant={status.variant}>{status.label}</Badge>
                      <p className="text-sm text-content-secondary">{sentAt}</p>
                    </div>
                    <div className="ml-auto flex flex-wrap justify-end gap-2">
                      <Button asChild variant="brand" size="large">
                        <Link href={messageHref}>Nhắn tin</Link>
                      </Button>
                      <Button asChild variant="tertiary" size="large">
                        <Link href={href}>Xem chi tiết</Link>
                      </Button>
                    </div>
                  </Card>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {(list.page > 1 || list.data?.nextCursor) && (
        <nav
          aria-label="Phân trang yêu cầu"
          className="flex flex-wrap items-center justify-center gap-3"
        >
          <Button
            variant="secondary"
            disabled={list.page === 1 || list.isFetching}
            onClick={list.previous}
          >
            Trang trước
          </Button>
          <span aria-live="polite">Trang {list.page}</span>
          <Button
            variant="secondary"
            disabled={!list.data?.nextCursor || list.isFetching || list.isError}
            onClick={list.next}
          >
            Trang sau
          </Button>
          {list.page > 1 && (
            <Button
              variant="secondary"
              disabled={list.isFetching}
              onClick={list.first}
            >
              Về trang đầu
            </Button>
          )}
        </nav>
      )}
    </section>
  );
}
