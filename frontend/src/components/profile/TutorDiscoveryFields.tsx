"use client";
import { useQuery } from "@tanstack/react-query";
import { getPublicCatalog, type CatalogKind } from "@/lib/api/catalog";
import type { TutorDiscoveryData } from "@/lib/api/tutor-onboarding";
import { Dropdown } from "@/components/ui/dropdown";
import { SelectCheck } from "@/components/ui/select-check";
import { Button } from "@/components/ui/button";
const TEACHING_MODES = [
  { value: "ONLINE", label: "Trực tuyến" },
  { value: "OFFLINE", label: "Trực tiếp" },
  { value: "HYBRID", label: "Kết hợp" },
];
const CUSTOM = "custom:";

export function useDiscoveryCatalogs() {
  return useQuery({
    queryKey: ["discovery-catalogs"],
    meta: { public: true },
    queryFn: async ({ signal }) => {
      const kinds: CatalogKind[] = [
        "subjects",
        "teaching-levels",
        "provinces",
        "districts",
      ];
      const rows = await Promise.all(
        kinds.map((kind) => getPublicCatalog(kind, signal))
      );
      return {
        subjects: rows[0],
        levels: rows[1],
        provinces: rows[2],
        districts: rows[3],
      };
    },
  });
}

/** `subjectNames` holds every subject name; names outside the catalog are the tutor's own entries. */
export function TutorDiscoveryFields({
  value,
  subjectNames,
  onChange,
}: {
  value: TutorDiscoveryData;
  subjectNames: string[];
  onChange: (next: TutorDiscoveryData, subjectNames: string[]) => void;
}) {
  const query = useDiscoveryCatalogs();
  if (query.isPending) return <p role="status">Đang tải môn và khu vực…</p>;
  if (query.isError)
    return (
      <div role="alert">
        Không tải được danh mục.{" "}
        <Button type="button" onClick={() => query.refetch()}>
          Tải lại danh mục
        </Button>
      </div>
    );
  const selected = value.subjects ?? [];
  const catalog = query.data.subjects;
  const custom = subjectNames.filter(
    (name) => !catalog.some((row) => row.name === name)
  );
  const setSubjects = (
    subjects: NonNullable<TutorDiscoveryData["subjects"]>,
    customNames = custom
  ) =>
    onChange({ ...value, subjects }, [
      ...catalog
        .filter((row) => subjects.some((s) => s.subjectId === row.code))
        .map((row) => row.name),
      ...customNames,
    ]);
  const setLevels = (subjectId: string, levelCodes: string[]) =>
    setSubjects(
      selected.map((s) =>
        s.subjectId === subjectId ? { ...s, levelCodes } : s
      )
    );
  const missing = selected.filter(
    (s) => !catalog.some((row) => row.code === s.subjectId)
  );
  return (
    <div className="grid gap-5 sm:col-span-2 sm:grid-cols-2">
      {missing.length > 0 && (
        <div className="space-y-2 sm:col-span-2">
          <p className="text-status-warning">
            Có môn đã ngừng sử dụng. Chọn lại môn trước khi gửi duyệt.
          </p>
          {missing.map((subject, index) => (
            <Button
              key={subject.subjectId}
              type="button"
              variant="secondary"
              onClick={() =>
                setSubjects(
                  selected.filter((s) => s.subjectId !== subject.subjectId)
                )
              }
            >
              Bỏ môn không còn sử dụng {index + 1}
            </Button>
          ))}
        </div>
      )}
      <SelectCheck
        label="Môn học nhận dạy"
        placeholder="Chọn môn học..."
        helperText="Không thấy môn của bạn? Gõ tên môn vào ô tìm kiếm rồi bấm Thêm."
        options={[
          ...catalog.map((row) => ({ value: row.code, label: row.name })),
          ...custom.map((name) => ({ value: CUSTOM + name, label: name })),
        ]}
        values={[
          ...selected.map((s) => s.subjectId),
          ...custom.map((name) => CUSTOM + name),
        ]}
        onChange={(values) =>
          setSubjects(
            values
              .filter((v) => !v.startsWith(CUSTOM))
              .map(
                (id) =>
                  selected.find((s) => s.subjectId === id) ?? {
                    subjectId: id,
                    levelCodes: [],
                  }
              ),
            values
              .filter((v) => v.startsWith(CUSTOM))
              .map((v) => v.slice(CUSTOM.length))
          )
        }
        onCreateOption={(name) => setSubjects(selected, [...custom, name])}
      />
      <SelectCheck
        label="Hình thức dạy"
        placeholder="Chọn hình thức dạy..."
        isSearchable={false}
        options={TEACHING_MODES}
        values={value.teachingModes ?? []}
        onChange={(teachingModes) =>
          onChange({ ...value, teachingModes }, subjectNames)
        }
      />
      {catalog.map((subject) => {
        const chosen = selected.find((s) => s.subjectId === subject.code);
        if (!chosen) return null;
        const retired = chosen.levelCodes.filter(
          (code) => !query.data.levels.some((l) => l.code === code)
        );
        return (
          <div key={subject.code} className="space-y-2">
            <SelectCheck
              label={`Lớp nhận dạy — ${subject.name}`}
              placeholder="Chọn lớp..."
              options={query.data.levels.map((l) => ({
                value: l.code,
                label: l.name,
              }))}
              values={chosen.levelCodes}
              onChange={(codes) => setLevels(subject.code, codes)}
            />
            {retired.map((code) => (
              <Button
                key={code}
                type="button"
                variant="secondary"
                onClick={() =>
                  setLevels(
                    subject.code,
                    chosen.levelCodes.filter((c) => c !== code)
                  )
                }
              >
                Bỏ lớp không còn sử dụng
              </Button>
            ))}
          </div>
        );
      })}
      <Dropdown
        label="Tỉnh/thành"
        options={[
          { value: "", label: "Không chọn" },
          ...query.data.provinces.map((p) => ({
            value: p.code,
            label: p.name,
          })),
        ]}
        value={value.provinceCode ?? ""}
        onChange={(code) =>
          onChange(
            { ...value, provinceCode: code, districtCode: null },
            subjectNames
          )
        }
      />
      <Dropdown
        label="Quận/huyện"
        options={[
          { value: "", label: "Không chọn" },
          ...query.data.districts
            .filter((d) => d.provinceCode === value.provinceCode)
            .map((d) => ({ value: d.code, label: d.name })),
        ]}
        value={value.districtCode ?? ""}
        onChange={(code) =>
          onChange({ ...value, districtCode: code }, subjectNames)
        }
      />
    </div>
  );
}
