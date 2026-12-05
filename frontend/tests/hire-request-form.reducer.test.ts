import { describe, expect, it } from "vitest";
import {
  createHireFormState,
  hireFormReducer,
} from "@/hooks/hire-request-form.reducer";
import type { PublicTutorDetail } from "@/lib/api/tutors";

const offer = {
  subjects: [{ subjectId: "math" }],
  teachingModes: ["ONLINE"],
  courses: [],
  availability: [
    { id: "a", dayOfWeek: 1, startTime: "18:00", endTime: "20:00" },
    { id: "b", dayOfWeek: 2, startTime: "18:00", endTime: "20:00" },
  ],
} as unknown as PublicTutorDetail;

describe("hire form rules", () => {
  it("resets dependent course and district while preserving other input", () => {
    const initial = createHireFormState(offer);
    const state = {
      ...initial,
      values: {
        ...initial.values,
        course: "old-course",
        district: "old-district",
        note: "Keep",
      },
    };
    const changedSubject = hireFormReducer(state, {
      type: "subjectChanged",
      subjectId: "english",
    });
    expect(changedSubject.values).toMatchObject({
      subject: "english",
      course: "",
      district: "old-district",
      note: "Keep",
    });
    const changedProvince = hireFormReducer(changedSubject, {
      type: "provinceChanged",
      provinceCode: "02",
    });
    expect(changedProvince.values).toMatchObject({
      province: "02",
      district: "",
      note: "Keep",
    });
    expect(state.values.course).toBe("old-course");
  });

  it("caps picks at sessions per week and resets them when duration changes", () => {
    let state = hireFormReducer(createHireFormState(offer), {
      type: "fieldChanged",
      field: "frequency",
      value: "2",
    });
    for (const window of [
      { dayOfWeek: 1, startTime: "18:00", endTime: "19:00" },
      { dayOfWeek: 2, startTime: "18:00", endTime: "19:00" },
      { dayOfWeek: 2, startTime: "19:00", endTime: "20:00" },
    ])
      state = hireFormReducer(state, {
        type: "scheduleToggled",
        window,
        checked: true,
      });
    expect(Object.keys(state.values.windows)).toEqual(["1-18:00", "2-18:00"]);
    const fewer = hireFormReducer(state, {
      type: "fieldChanged",
      field: "frequency",
      value: "1",
    });
    expect(Object.keys(fewer.values.windows)).toEqual(["1-18:00"]);
    const longer = hireFormReducer(state, {
      type: "fieldChanged",
      field: "duration",
      value: "90",
    });
    expect(longer.values.windows).toEqual({});
  });

  it("requires reselection when a refreshed slot changes day or becomes too narrow", () => {
    let state = hireFormReducer(createHireFormState(offer), {
      type: "fieldChanged",
      field: "frequency",
      value: "2",
    });
    for (const window of [
      { dayOfWeek: 1, startTime: "18:00", endTime: "19:00" },
      { dayOfWeek: 2, startTime: "18:00", endTime: "19:00" },
    ])
      state = hireFormReducer(state, {
        type: "scheduleToggled",
        window,
        checked: true,
      });
    const changed = hireFormReducer(state, {
      type: "offerRefreshed",
      offer: {
        ...offer,
        availability: [
          { ...offer.availability[0], dayOfWeek: 3 },
          { ...offer.availability[1], startTime: "19:00" },
        ],
      },
    });
    expect(changed.values.windows).toEqual({});
    expect(changed.refreshMessage).toContain("bỏ chọn");
    expect(Object.keys(state.values.windows)).toHaveLength(2);
  });
});
