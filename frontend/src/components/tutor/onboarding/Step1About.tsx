"use client";

import React from "react";
import type { OnboardingFormState } from "./types";

interface Step1AboutProps {
  data: OnboardingFormState["about"];
  onChange: (updated: Partial<OnboardingFormState["about"]>) => void;
  errors: Record<string, string>;
}

const POPULAR_LANGUAGES = [
  "Tiếng Việt",
  "Tiếng Anh",
  "Tiếng Nhật",
  "Tiếng Hàn",
  "Tiếng Trung",
  "Tiếng Pháp",
];

export function Step1About({ data, onChange, errors }: Step1AboutProps) {

  const toggleItem = (list: string[], item: string): string[] => {
    return list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
  };

  return (
    <div className="mt-6 space-y-6">
      {/* Ngôn ngữ giảng dạy */}
      <div className="space-y-2 pt-2 border-t border-gray-100">
        <label className="text-sm font-semibold text-gray-900 block">
          Ngôn ngữ giảng dạy <span className="text-red-500">*</span>
        </label>
        <div className="flex flex-wrap gap-2">
          {[...new Set([...POPULAR_LANGUAGES, ...data.languages])].map((lang) => {
            const isSelected = data.languages.includes(lang);
            return (
              <button
                key={lang}
                type="button"
                onClick={() => onChange({ languages: toggleItem(data.languages, lang) })}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  isSelected
                    ? "bg-brand-600 text-white shadow-xs"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {isSelected ? `✓ ${lang}` : `+ ${lang}`}
              </button>
            );
          })}
        </div>
        {errors.languages && <p className="text-xs text-red-600 font-medium">{errors.languages}</p>}
      </div>

    </div>
  );
}
