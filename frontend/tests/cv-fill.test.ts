import { expect, it } from "vitest";
import {
  buildCvRows,
  type CvTarget,
} from "@/components/tutor/onboarding/cv-fill";
import { INITIAL_FORM_STATE } from "@/components/tutor/onboarding/types";
import type { CvSuggestions } from "@/lib/api/tutor-onboarding";

const empty: CvSuggestions = {
  fullName: null,
  dateOfBirth: null,
  phoneNumber: null,
  languages: [],
  subjects: [],
  levelCodes: [],
  educationType: null,
  schoolName: null,
  degree: null,
  specialization: null,
  yearOfStudy: null,
  experienceYears: null,
  certifications: [],
  bio: null,
  teachingMethodology: null,
  achievementsAndResults: null,
};
const blank: CvTarget = {
  form: INITIAL_FORM_STATE,
  discovery: { subjects: [], teachingModes: ["ONLINE"], provinceCode: "48" },
};
const form = INITIAL_FORM_STATE;

function fill(target: CvTarget, cv: Partial<CvSuggestions>, keys?: string[]) {
  return buildCvRows(target, { ...empty, ...cv })
    .filter((row) => (keys ? keys.includes(row.key) : row.isUnfilled))
    .reduce((next, row) => row.apply(next), target);
}

it("offers nothing when the CV says nothing", () => {
  expect(buildCvRows(blank, empty)).toEqual([]);
});

it("preselects only fields the tutor has not filled in", () => {
  const target = {
    ...blank,
    form: {
      ...form,
      about: { ...form.about, fullName: "Tên đã nhập" },
      education: { ...form.education, schoolName: "Trường đã nhập" },
      description: { ...form.description, experienceYears: 6 },
    },
  };
  const next = fill(target, {
    fullName: "Tên CV",
    schoolName: "Trường CV",
    degree: "Cử nhân",
    experienceYears: 3,
    bio: "Giới thiệu CV",
  });
  expect(next.form.about.fullName).toBe("Tên đã nhập");
  expect(next.form.education.schoolName).toBe("Trường đã nhập");
  expect(next.form.description.experienceYears).toBe(6);
  expect(next.form.education.degree).toBe("Cử nhân");
  expect(next.form.description.bio).toBe("Giới thiệu CV");
  expect(next.discovery).toEqual(target.discovery);
});

it("treats the form's own defaults as unfilled", () => {
  const next = fill(blank, {
    educationType: "GRADUATED",
    yearOfStudy: 4,
    experienceYears: 0,
    languages: ["tiếng việt", "Tiếng Đức"],
  });
  expect(next.form.education.educationType).toBe("GRADUATED");
  // Graduates see this field as a graduation year.
  expect(next.form.education.yearOfStudy).toBeUndefined();
  expect(next.form.description.experienceYears).toBe(0);
  expect(next.form.about.languages).toEqual(["Tiếng Việt", "Tiếng Đức"]);
});

it("replaces an entered value only when it is picked", () => {
  const target = {
    ...blank,
    form: { ...form, education: { ...form.education, degree: "Thạc sĩ" } },
  };
  const next = fill(target, { degree: "Cử nhân", bio: "CV" }, ["degree"]);
  expect(next.form.education.degree).toBe("Cử nhân");
  expect(next.form.description.bio).toBe("");
});

it("adds subjects and keeps chosen levels, other discovery data and custom subjects", () => {
  const target: CvTarget = {
    form: {
      ...form,
      about: { ...form.about, subjects: ["Toán học", "Cờ vua", "vật lý"] },
    },
    discovery: {
      ...blank.discovery,
      subjects: [{ subjectId: "math", levelCodes: ["PRIMARY"] }],
    },
  };
  const next = fill(
    target,
    {
      subjects: [
        { subjectId: "math", name: "Toán học" },
        { subjectId: "physics", name: "Vật lý" },
      ],
      levelCodes: ["HIGH_SCHOOL"],
    },
    ["subjects"]
  );
  expect(next.discovery).toEqual({
    subjects: [
      { subjectId: "math", levelCodes: ["PRIMARY"] },
      { subjectId: "physics", levelCodes: ["HIGH_SCHOOL"] },
    ],
    teachingModes: ["ONLINE"],
    provinceCode: "48",
  });
  expect(next.form.about.subjects).toEqual(["Cờ vua", "Toán học", "Vật lý"]);
});

it("adds only new certifications and leaves the file to the tutor", () => {
  const existing = { name: "IELTS 7.0", issuer: "IDP", fileUrl: "/a.pdf" };
  const target = {
    ...blank,
    form: { ...form, hasCertifications: true, certifications: [existing] },
  };
  const next = fill(
    target,
    {
      certifications: [
        { name: "ielts 7.0", issuer: null, issueYear: null },
        { name: "MOS", issuer: null, issueYear: 2024 },
      ],
    },
    ["certifications"]
  );
  expect(next.form.certifications).toEqual([
    existing,
    { name: "MOS", issuer: "", issueYear: 2024, fileUrl: "" },
  ]);
});
