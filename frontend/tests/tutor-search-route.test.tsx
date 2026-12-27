import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import TutorsListClient from "@/components/tutors/TutorsListClient";
import { getPublicCatalog } from "@/lib/api/catalog";
import { getTutors } from "@/lib/api/tutors";

// Like the real router, the URL changes some time after replace() is called.
const url = vi.hoisted(() => ({
  search: "",
  listeners: new Set<() => void>(),
  push: vi.fn(),
  replace: vi.fn(),
}));
function setUrl(search: string) {
  act(() => {
    url.search = search;
    url.listeners.forEach((listener) => listener());
  });
}
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: url.push, replace: url.replace }),
  usePathname: () => "/tutors",
  useSearchParams: () =>
    new URLSearchParams(
      useSyncExternalStore(
        (listener) => {
          url.listeners.add(listener);
          return () => url.listeners.delete(listener);
        },
        () => url.search
      )
    ),
}));
vi.mock("@/lib/api/tutors", () => ({
  getTutors: vi.fn(),
  publicAvatarUrl: vi.fn(),
}));
vi.mock("@/lib/api/catalog", () => ({ getPublicCatalog: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  url.search = "";
  vi.mocked(getTutors).mockResolvedValue({
    items: [],
    totalCount: 0,
    page: 1,
    pageSize: 20,
  });
  vi.mocked(getPublicCatalog).mockImplementation(async (kind) =>
    kind === "teaching-levels"
      ? ["THCS", "THPT"].map((name) => ({ code: name, name, isActive: true }))
      : []
  );
});

it("keeps the multi-select open while filters apply, and follows the back button", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TutorsListClient />
    </QueryClientProvider>
  );
  const levels = await screen.findByLabelText("Cấp học có thể dạy");
  fireEvent.click(levels);
  fireEvent.click(screen.getByRole("option", { name: "THCS" }));
  await waitFor(() => expect(url.replace).toHaveBeenCalled(), {
    timeout: 1500,
  });
  setUrl(url.replace.mock.calls[0][0].split("?")[1]);

  fireEvent.click(screen.getByRole("option", { name: "THPT" }));
  expect(levels).toHaveTextContent("THCS, THPT");

  setUrl("");
  expect(await screen.findByLabelText("Cấp học có thể dạy")).toHaveTextContent(
    "Tất cả cấp học"
  );
});

it("does not let the pending auto-search cancel opening a suggested tutor", async () => {
  vi.mocked(getTutors).mockResolvedValue({
    items: [
      {
        id: "a",
        displayName: "Huỳnh Gia Bảo",
        subjects: [],
        sessionRateVnd: 1,
        teachingModes: [],
      },
    ],
    totalCount: 1,
    page: 1,
    pageSize: 6,
  } as never);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TutorsListClient />
    </QueryClientProvider>
  );
  fireEvent.change(screen.getByRole("combobox", { name: "Tên gia sư" }), {
    target: { value: "huynh" },
  });
  fireEvent.click(await screen.findByRole("option", { name: /Gia Bảo/ }));
  expect(url.push).toHaveBeenCalledWith("/tutors/a");
  await act(() => new Promise((resolve) => setTimeout(resolve, 700)));
  expect(url.replace).not.toHaveBeenCalled();
});
