"use client";
import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { SelectCheck } from "@/components/ui/select-check";
import { Accordion } from "@/components/ui/accordion";
import { Checkbox } from "@/components/ui/checkbox";
import { Dropdown } from "@/components/ui/dropdown";
import { getTutors } from "@/lib/api/tutors";
import { getPublicCatalog } from "@/lib/api/catalog";
import { ApiError } from "@/lib/api/http";
import { TutorCard } from "./TutorCard";
import { TutorNameField } from "./TutorNameField";
import { HireTutorDialog } from "./HireTutorDialog";
import {
  LoginRequiredDialog,
  useIsViewerAuthenticated,
} from "./LoginRequiredDialog";
import { useDebounce } from "@/hooks/use-debounce";
export type * from "./types";
export default function TutorsListClient() {
  return (
    <Suspense fallback={<p role="status">Đang tải tìm kiếm...</p>}>
      <SearchRoute />
    </Suspense>
  );
}
function SearchRoute() {
  const params = useSearchParams();
  const queryString = params.toString();
  // Remount the form only for URL changes it did not make itself (back/forward,
  // external links). Self-made changes keep the form mounted so the input being
  // typed into keeps focus while debounced filters are applied.
  // The router updates the URL some time after onNavigate, so expected URLs wait here.
  const [seenQueryString, setSeenQueryString] = useState(queryString);
  const [ownQueryStrings, setOwnQueryStrings] = useState<string[]>([]);
  const [formKey, setFormKey] = useState(0);
  if (queryString !== seenQueryString) {
    setSeenQueryString(queryString);
    const own = ownQueryStrings.indexOf(queryString);
    setOwnQueryStrings(own < 0 ? [] : ownQueryStrings.slice(own + 1));
    if (own < 0) setFormKey(formKey + 1);
  }
  return (
    <TutorSearchView
      key={formKey}
      queryString={queryString}
      onNavigate={(next) => setOwnQueryStrings((own) => [...own, next])}
    />
  );
}
interface WindowInput {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}
const days = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];
const modeNames: Record<string, string> = {
  ONLINE: "Trực tuyến",
  OFFLINE: "Trực tiếp",
  HYBRID: "Kết hợp",
};
const SEARCH_DEBOUNCE_MS = 500;
const DEFAULT_WINDOW: WindowInput = {
  dayOfWeek: 1,
  startTime: "18:00",
  endTime: "20:00",
};
interface SearchFilters {
  name: string;
  qualification: string;
  subjects: string[];
  levels: string[];
  modes: string[];
  province: string;
  district: string;
  min: string;
  max: string;
  scheduled: boolean;
  frequency: string;
  duration: string;
  windows: WindowInput[];
  sort: string;
}
/** Validates filters and serializes them; returns a stable string key. */
function buildSearch(f: SearchFilters): { error: string; query: string } {
  if (
    (f.min && Number(f.min) <= 0) ||
    (f.max && Number(f.max) <= 0) ||
    (f.min && f.max && Number(f.min) > Number(f.max))
  )
    return { error: "Khoảng giá theo buổi không hợp lệ.", query: "" };
  if (f.modes.some((m) => m !== "ONLINE") && (!f.province || !f.district))
    return {
      error:
        "Chọn tỉnh/thành và quận/huyện khi tìm gia sư trực tiếp hoặc kết hợp.",
      query: "",
    };
  if (
    f.scheduled &&
    (!f.windows.length ||
      f.windows.some((w) => w.startTime >= w.endTime) ||
      Number(f.frequency) < 1 ||
      Number(f.frequency) > 21 ||
      Number(f.duration) < 30 ||
      Number(f.duration) > 240)
  )
    return {
      error: "Kiểm tra số buổi, thời lượng và giờ bắt đầu/kết thúc.",
      query: "",
    };
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries({
    name: f.name.trim(),
    qualification: f.qualification.trim(),
    provinceCode: f.province,
    districtCode: f.district,
    minPrice: f.min,
    maxPrice: f.max,
    sort: f.sort,
  }))
    if (value) next.set(key, value);
  f.subjects.forEach((value) => next.append("subjectId", value));
  f.levels.forEach((value) => next.append("levelCode", value));
  f.modes.forEach((value) => next.append("mode", value));
  if (f.scheduled) {
    next.set("sessionsPerWeek", f.frequency);
    next.set("durationMinutes", f.duration);
    next.set("weeklyWindows", JSON.stringify(f.windows));
  }
  return { error: "", query: next.toString() };
}
const searchKey = (f: SearchFilters) => JSON.stringify(buildSearch(f));
export function TutorSearchView({
  queryString,
  onNavigate,
}: {
  queryString: string;
  onNavigate?: (queryString: string) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = new URLSearchParams(queryString);
  const [selectedHireTutorId, setSelectedHireTutorId] = useState<string | null>(
    null
  );
  const [isHireOpen, setIsHireOpen] = useState(false);
  const [isLoginAlertOpen, setIsLoginAlertOpen] = useState(false);
  const isAuthenticated = useIsViewerAuthenticated();
  const handleHireTutorClick = (tutorId: string) => {
    setSelectedHireTutorId(tutorId);
    if (!isAuthenticated) {
      setIsLoginAlertOpen(true);
      return;
    }
    setIsHireOpen(true);
  };
  const [name, setName] = useState(params.get("name") ?? "");
  const [qualification, setQualification] = useState(
    params.get("qualification") ?? ""
  );
  const [subjects, setSubjects] = useState(params.getAll("subjectId"));
  const [levels, setLevels] = useState(params.getAll("levelCode"));
  const [modes, setModes] = useState(params.getAll("mode"));
  const [province, setProvince] = useState(params.get("provinceCode") ?? "");
  const [district, setDistrict] = useState(params.get("districtCode") ?? "");
  const [min, setMin] = useState(params.get("minPrice") ?? "");
  const [max, setMax] = useState(params.get("maxPrice") ?? "");
  const [scheduled, setScheduled] = useState(
    ["sessionsPerWeek", "durationMinutes", "weeklyWindows"].some((key) =>
      params.has(key)
    )
  );
  const [frequency, setFrequency] = useState(
    params.get("sessionsPerWeek") ?? "2"
  );
  const [duration, setDuration] = useState(
    params.get("durationMinutes") ?? "60"
  );
  const [windows, setWindows] = useState<WindowInput[]>(() => {
    try {
      const value: unknown = JSON.parse(params.get("weeklyWindows") ?? "null");
      if (
        Array.isArray(value) &&
        value.length > 0 &&
        value.length <= 50 &&
        value.every(
          (w) =>
            w &&
            Number.isInteger(w.dayOfWeek) &&
            typeof w.startTime === "string" &&
            typeof w.endTime === "string"
        )
      )
        return value;
    } catch {
      /* Invalid URL criteria are reported by the API. */
    }
    return [DEFAULT_WINDOW];
  });
  const [sort, setSort] = useState(params.get("sort") ?? "newest");
  const filters: SearchFilters = {
    name,
    qualification,
    subjects,
    levels,
    modes,
    province,
    district,
    min,
    max,
    scheduled,
    frequency,
    duration,
    windows,
    sort,
  };
  const draft = buildSearch(filters);
  const draftKey = JSON.stringify(draft);
  // Debounce the serialized criteria (a primitive) so typing and filter
  // toggles trigger one search after the user pauses.
  const debouncedKey = useDebounce(draftKey, SEARCH_DEBOUNCE_MS);
  const lastAppliedKey = useRef(draftKey);
  const [forcedKey, setForcedKey] = useState("");
  // Show validation only once input settles (or on explicit submit).
  const validation =
    debouncedKey === draftKey || forcedKey === draftKey ? draft.error : "";
  const catalog = useQuery({
    queryKey: ["public-search-catalogs"],
    meta: { public: true },
    queryFn: async ({ signal }) => {
      const [subjects, levels, provinces, districts] = await Promise.all([
        getPublicCatalog("subjects", signal),
        getPublicCatalog("teaching-levels", signal),
        getPublicCatalog("provinces", signal),
        getPublicCatalog("districts", signal),
      ]);
      return { subjects, levels, provinces, districts };
    },
  });
  const query = useQuery({
    queryKey: ["public-tutor-search", queryString],
    meta: { public: true },
    queryFn: ({ signal }) =>
      getTutors(new URLSearchParams(queryString), signal),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  function navigate(next: URLSearchParams, mode: "push" | "replace" = "push") {
    const nextQuery = next.toString();
    onNavigate?.(nextQuery);
    const href = nextQuery ? `${pathname}?${nextQuery}` : pathname;
    if (mode === "replace") router.replace(href);
    else router.push(href);
  }
  // Auto-apply debounced criteria; replace history so each pause while typing
  // does not add a back-button entry.
  const navigateRef = useRef(navigate);
  useEffect(() => {
    navigateRef.current = navigate;
  });
  useEffect(() => {
    if (debouncedKey === lastAppliedKey.current) return;
    lastAppliedKey.current = debouncedKey;
    const { error, query } = JSON.parse(debouncedKey) as {
      error: string;
      query: string;
    };
    if (!error) navigateRef.current(new URLSearchParams(query), "replace");
  }, [debouncedKey]);
  function applyNow(next: SearchFilters) {
    const key = searchKey(next);
    setForcedKey(key);
    const result = buildSearch(next);
    if (result.error) return;
    lastAppliedKey.current = key;
    navigate(new URLSearchParams(result.query));
  }
  function apply(event: FormEvent) {
    event.preventDefault();
    applyNow(filters);
  }
  function openTutor(id: string) {
    // Drops the pending auto-search: its URL change would cancel opening the profile.
    lastAppliedKey.current = draftKey;
    router.push(`/tutors/${id}`);
  }
  function page(number: number) {
    const next = new URLSearchParams(queryString);
    next.set("page", String(number));
    navigate(next);
  }
  return (
    <div className="min-h-screen text-content-primary">
      <div className="mx-auto w-full space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Danh sách gia sư
          </h1>
          <p className="text-sm text-content-secondary">
            Tìm kiếm và kết nối với gia sư phù hợp với nhu cầu học tập của bạn.
          </p>
        </header>
        <Card
          padding="large"
          className="relative z-10 rounded-3xl border-border-default shadow-sm"
        >
          <form onSubmit={apply} className="space-y-4">
            <TutorNameField
              value={name}
              onChange={setName}
              onChoose={openTutor}
            />
            {catalog.isPending ? (
              <p role="status">Đang tải danh mục bộ lọc...</p>
            ) : catalog.isError ? (
              <div>
                <p role="alert">Không tải được danh mục.</p>
                <Button type="button" onClick={() => void catalog.refetch()}>
                  Thử lại danh mục
                </Button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <SelectCheck
                  label="Môn học"
                  placeholder="Tất cả môn học"
                  options={catalog.data.subjects.map((s) => ({
                    value: s.code,
                    label: s.name,
                  }))}
                  values={subjects}
                  onChange={setSubjects}
                />
                <Dropdown
                  label="Tỉnh / thành phố"
                  value={province}
                  options={[
                    { value: "", label: "Tất cả tỉnh/thành" },
                    ...catalog.data.provinces.map((p) => ({
                      value: p.code,
                      label: p.name,
                    })),
                  ]}
                  onChange={(value) => {
                    setProvince(value);
                    setDistrict("");
                  }}
                />
                <SelectCheck
                  label="Cấp học có thể dạy"
                  placeholder="Tất cả cấp học"
                  options={catalog.data.levels.map((l) => ({
                    value: l.code,
                    label: l.name,
                  }))}
                  values={levels}
                  onChange={setLevels}
                />
                <SelectCheck
                  label="Hình thức dạy"
                  placeholder="Tất cả hình thức"
                  options={Object.entries(modeNames).map(([value, label]) => ({
                    value,
                    label,
                  }))}
                  values={modes}
                  onChange={setModes}
                  isSearchable={false}
                />
              </div>
            )}
            <Accordion
              defaultOpenIds={
                scheduled || qualification || min || max || district
                  ? ["advanced"]
                  : []
              }
              className="border-0!"
              items={[
                {
                  id: "advanced",
                  title: "Bộ lọc nâng cao: học phí, chuyên môn và lịch học",
                  children: (
                    <div className="space-y-4 pt-1">
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <TextField
                          label="Bằng cấp / chuyên môn"
                          value={qualification}
                          maxLength={200}
                          onChange={(e) => setQualification(e.target.value)}
                        />
                        <TextField
                          label="Giá thấp nhất / buổi (VNĐ)"
                          type="number"
                          min={1}
                          step={1}
                          value={min}
                          onChange={(e) => setMin(e.target.value)}
                        />
                        <TextField
                          label="Giá cao nhất / buổi (VNĐ)"
                          type="number"
                          min={1}
                          step={1}
                          value={max}
                          onChange={(e) => setMax(e.target.value)}
                        />
                        <Dropdown
                          label="Quận / huyện"
                          value={district}
                          options={[
                            { value: "", label: "Tất cả quận/huyện" },
                            ...(catalog.data?.districts ?? [])
                              .filter((d) => d.provinceCode === province)
                              .map((d) => ({ value: d.code, label: d.name })),
                          ]}
                          onChange={setDistrict}
                        />
                      </div>
                      <Checkbox
                        label="Lọc theo lịch và số buổi mỗi tuần"
                        checked={scheduled}
                        onChange={setScheduled}
                      />
                      {scheduled && (
                        <fieldset className="space-y-3">
                          <legend className="font-semibold">
                            Lịch mong muốn (Asia/Ho_Chi_Minh)
                          </legend>
                          <div className="grid gap-3 sm:grid-cols-2">
                            <TextField
                              label="Số buổi / tuần"
                              type="number"
                              min={1}
                              max={21}
                              step={1}
                              value={frequency}
                              onChange={(e) => setFrequency(e.target.value)}
                            />
                            <TextField
                              label="Thời lượng mỗi buổi (phút)"
                              type="number"
                              min={30}
                              max={240}
                              step={1}
                              value={duration}
                              onChange={(e) => setDuration(e.target.value)}
                            />
                          </div>
                          {windows.map((w, i) => (
                            <div
                              key={i}
                              className="grid items-end gap-3 sm:grid-cols-4"
                            >
                              <Dropdown
                                label={`Ngày ${i + 1}`}
                                value={String(w.dayOfWeek)}
                                options={days.map((label, index) => ({
                                  value: String(index + 1),
                                  label,
                                }))}
                                onChange={(value) =>
                                  setWindows(
                                    windows.map((old, index) =>
                                      index === i
                                        ? { ...old, dayOfWeek: Number(value) }
                                        : old
                                    )
                                  )
                                }
                              />
                              <TextField
                                label={`Bắt đầu ${i + 1}`}
                                type="time"
                                value={w.startTime}
                                onChange={(e) =>
                                  setWindows(
                                    windows.map((old, index) =>
                                      index === i
                                        ? { ...old, startTime: e.target.value }
                                        : old
                                    )
                                  )
                                }
                              />
                              <TextField
                                label={`Kết thúc ${i + 1}`}
                                type="time"
                                value={w.endTime}
                                onChange={(e) =>
                                  setWindows(
                                    windows.map((old, index) =>
                                      index === i
                                        ? { ...old, endTime: e.target.value }
                                        : old
                                    )
                                  )
                                }
                              />
                              <Button
                                type="button"
                                variant="secondary"
                                disabled={windows.length <= 1}
                                onClick={() =>
                                  setWindows(
                                    windows.filter((_, index) => index !== i)
                                  )
                                }
                              >
                                Xóa khung {i + 1}
                              </Button>
                            </div>
                          ))}
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={windows.length >= 50}
                            onClick={() =>
                              setWindows([
                                ...windows,
                                {
                                  dayOfWeek: 1,
                                  startTime: "18:00",
                                  endTime: "20:00",
                                },
                              ])
                            }
                          >
                            Thêm khung giờ
                          </Button>
                          <p className="text-sm text-content-secondary">
                            Khả năng đáp ứng dựa trên lịch đã khai báo, chưa trừ
                            lịch học đã chốt.
                          </p>
                        </fieldset>
                      )}
                    </div>
                  ),
                },
              ]}
            />
            {validation && (
              <p role="alert" className="text-status-error">
                {validation}
              </p>
            )}
          </form>
        </Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p
            aria-live="polite"
            className="text-sm font-semibold text-content-secondary"
          >
            {query.data && !query.isError && !query.isFetching
              ? `${query.data.totalCount} gia sư phù hợp`
              : "Danh sách gia sư"}
          </p>
          <div className="w-full sm:w-64">
            {" "}
            <Dropdown
              label="Sắp xếp"
              value={sort}
              options={[
                { value: "newest", label: "Mới duyệt nhất" },
                { value: "priceAsc", label: "Giá theo buổi tăng dần" },
                { value: "priceDesc", label: "Giá theo buổi giảm dần" },
              ]}
              onChange={(value) => {
                setSort(value);
                applyNow({ ...filters, sort: value });
              }}
            />
          </div>
        </div>
        {query.isFetching ? (
          <p role="status">Đang tải gia sư...</p>
        ) : query.isError ? (
          <Card>
            <p role="alert">
              {query.error instanceof ApiError && query.error.status === 400
                ? "Bộ lọc trên URL không hợp lệ. Hãy điều chỉnh hoặc xóa bộ lọc."
                : "Không thể tải danh sách gia sư."}
            </p>
            <Button variant="secondary" onClick={() => void query.refetch()}>
              Thử lại tìm kiếm
            </Button>
          </Card>
        ) : query.data ? (
          <>
            {query.data.items.length === 0 ? (
              <Card>
                <h2 className="font-semibold">Không tìm thấy gia sư phù hợp</h2>
                <p>Hãy bỏ bớt điều kiện hoặc xóa tất cả bộ lọc.</p>
              </Card>
            ) : (
              <div className="flex flex-col gap-6">
                {query.data.items.map((t) => (
                  <TutorCard
                    key={t.id}
                    tutor={t}
                    onBookTrial={handleHireTutorClick}
                  />
                ))}
              </div>
            )}
            <nav
              aria-label="Phân trang gia sư"
              className="flex items-center gap-3"
            >
              <Button
                variant="secondary"
                disabled={query.data.page <= 1}
                onClick={() => page(query.data.page - 1)}
              >
                Trang trước
              </Button>
              <span>Trang {query.data.page}</span>
              <Button
                variant="secondary"
                disabled={
                  query.data.page * query.data.pageSize >= query.data.totalCount
                }
                onClick={() => page(query.data.page + 1)}
              >
                Trang sau
              </Button>
            </nav>
          </>
        ) : null}

        <HireTutorDialog
          isOpen={isHireOpen}
          onClose={() => {
            setIsHireOpen(false);
            setSelectedHireTutorId(null);
          }}
          tutorId={selectedHireTutorId}
        />
        <LoginRequiredDialog
          isOpen={isLoginAlertOpen}
          tutorId={selectedHireTutorId}
          onClose={() => setIsLoginAlertOpen(false)}
        />
      </div>
    </div>
  );
}
