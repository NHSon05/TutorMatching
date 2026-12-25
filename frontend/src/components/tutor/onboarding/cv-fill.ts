import type {
  CvSuggestions,
  TutorDiscoveryData,
} from "@/lib/api/tutor-onboarding";
import type { OnboardingFormState } from "./types";

export interface CvTarget {
  form: OnboardingFormState;
  discovery: TutorDiscoveryData;
}

export interface CvRow {
  key: string;
  label: string;
  /** What the form holds now; empty when nothing was entered. */
  current: string;
  suggested: string;
  /** The form only holds nothing or its own default, so the CV value is preselected. */
  isUnfilled: boolean;
  /** List fields gain entries; every other field is replaced. */
  adds?: boolean;
  apply: (target: CvTarget) => CvTarget;
}

const EDUCATION_LABELS = {
  STUDYING: "Đang là sinh viên",
  GRADUATED: "Đã tốt nghiệp",
  NO_DEGREE: "Chưa có bằng cấp",
};

const same = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

const formatDate = (iso: string) => iso.split("-").reverse().join("/");

/** One row for each CV value that would change the form. The form itself is not touched. */
export function buildCvRows(
  target: CvTarget,
  cv: CvSuggestions,
  levelNames: Record<string, string> = {}
): CvRow[] {
  const { form, discovery } = target;
  const rows: CvRow[] = [];

  function text<
    S extends "about" | "education" | "description",
    K extends keyof OnboardingFormState[S] & string,
  >(
    section: S,
    key: K,
    label: string,
    value: string | null,
    format: (value: string) => string = (raw) => raw
  ) {
    const current = String(form[section][key] ?? "").trim();
    if (!value || current === value) return;
    rows.push({
      key,
      label,
      current: current && format(current),
      suggested: format(value),
      isUnfilled: !current,
      apply: (t) => ({
        ...t,
        form: { ...t.form, [section]: { ...t.form[section], [key]: value } },
      }),
    });
  }

  text("about", "fullName", "Họ và tên", cv.fullName);
  text("about", "dateOfBirth", "Ngày sinh", cv.dateOfBirth, formatDate);
  text("about", "phoneNumber", "Số điện thoại", cv.phoneNumber);

  const selected = discovery.subjects ?? [];
  const newSubjects = cv.subjects.filter(
    (subject) => !selected.some((s) => s.subjectId === subject.subjectId)
  );
  const fillsLevels =
    cv.levelCodes.length > 0 && selected.some((s) => !s.levelCodes.length);
  if (newSubjects.length > 0 || fillsLevels) {
    rows.push({
      key: "subjects",
      label: "Môn học và cấp học",
      current: form.about.subjects.join(", "),
      suggested: [
        cv.subjects.map((subject) => subject.name).join(", "),
        cv.levelCodes.map((code) => levelNames[code] ?? code).join(", "),
      ]
        .filter(Boolean)
        .join(" — "),
      isUnfilled: form.about.subjects.length === 0 && selected.length === 0,
      adds: true,
      apply: (t) => ({
        discovery: {
          ...t.discovery,
          subjects: [
            ...selected,
            ...newSubjects.map(({ subjectId }) => ({
              subjectId,
              levelCodes: [] as string[],
            })),
          ].map((s) =>
            s.levelCodes.length ? s : { ...s, levelCodes: [...cv.levelCodes] }
          ),
        },
        form: {
          ...t.form,
          about: {
            ...t.form.about,
            subjects: [
              ...t.form.about.subjects.filter(
                (name) => !cv.subjects.some((s) => same(s.name, name))
              ),
              ...cv.subjects.map((s) => s.name),
            ],
          },
        },
      }),
    });
  }

  const newLanguages = cv.languages.filter(
    (language) => !form.about.languages.some((l) => same(l, language))
  );
  if (newLanguages.length > 0) {
    rows.push({
      key: "languages",
      label: "Ngôn ngữ giảng dạy",
      current: form.about.languages.join(", "),
      suggested: newLanguages.join(", "),
      isUnfilled: form.about.languages.every((l) => l === "Tiếng Việt"),
      adds: true,
      apply: (t) => ({
        ...t,
        form: {
          ...t.form,
          about: {
            ...t.form.about,
            languages: [...t.form.about.languages, ...newLanguages],
          },
        },
      }),
    });
  }

  const newCertifications = cv.certifications.filter(
    (certificate) =>
      !form.certifications.some((c) => same(c.name, certificate.name))
  );
  if (newCertifications.length > 0) {
    rows.push({
      key: "certifications",
      label: "Chứng chỉ",
      current: form.certifications.map((c) => c.name).join(", "),
      suggested: newCertifications
        .map((c) => [c.name, c.issuer, c.issueYear].filter(Boolean).join(", "))
        .join("\n"),
      isUnfilled: form.certifications.length === 0,
      adds: true,
      apply: (t) => ({
        ...t,
        form: {
          ...t.form,
          hasCertifications: true,
          certifications: [
            ...t.form.certifications,
            ...newCertifications.map((c) => ({
              name: c.name,
              issuer: c.issuer ?? "",
              issueYear: c.issueYear ?? undefined,
              fileUrl: "",
            })),
          ],
        },
      }),
    });
  }

  const { educationType } = form.education;
  // The API sends null for an empty year.
  const yearOfStudy = form.education.yearOfStudy ?? undefined;
  if (cv.educationType) {
    const type = cv.educationType;
    // For graduates the form uses this field as the graduation year, which a CV year of study is not.
    const year =
      (type === "STUDYING" ? cv.yearOfStudy : null) ??
      (type === educationType ? yearOfStudy : undefined);
    const describe = (t: typeof type, y?: number) =>
      EDUCATION_LABELS[t] +
      (y === undefined ? "" : t === "STUDYING" ? `, năm ${y}` : `, ${y}`);
    if (type !== educationType || year !== yearOfStudy) {
      rows.push({
        key: "educationType",
        label: "Trạng thái học vấn",
        current: describe(educationType, yearOfStudy),
        suggested: describe(type, year),
        isUnfilled: educationType === "STUDYING" && yearOfStudy === undefined,
        apply: (t) => ({
          ...t,
          form: {
            ...t.form,
            education: {
              ...t.form.education,
              educationType: type,
              yearOfStudy: year,
            },
          },
        }),
      });
    }
  }
  text("education", "schoolName", "Trường", cv.schoolName);
  text("education", "degree", "Bằng cấp / Trình độ", cv.degree);
  text("education", "specialization", "Chuyên ngành", cv.specialization);

  const { experienceYears } = form.description;
  if (cv.experienceYears !== null && cv.experienceYears !== experienceYears) {
    const years = cv.experienceYears;
    rows.push({
      key: "experienceYears",
      label: "Số năm kinh nghiệm",
      current: experienceYears === undefined ? "" : `${experienceYears} năm`,
      suggested: `${years} năm`,
      // Older drafts were saved with a prefilled 1.
      isUnfilled: experienceYears === undefined || experienceYears === 1,
      apply: (t) => ({
        ...t,
        form: {
          ...t.form,
          description: { ...t.form.description, experienceYears: years },
        },
      }),
    });
  }
  text("description", "bio", "Giới thiệu bản thân", cv.bio);
  text(
    "description",
    "teachingMethodology",
    "Phương pháp giảng dạy",
    cv.teachingMethodology
  );
  text(
    "description",
    "achievementsAndResults",
    "Thành tích",
    cv.achievementsAndResults
  );

  return rows;
}
