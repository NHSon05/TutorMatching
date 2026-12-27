"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Avatar } from "@/components/ui/avatar";
import { TextField } from "@/components/ui/text-field";
import { useDebounce } from "@/hooks/use-debounce";
import { resolveAvatarUrl } from "@/lib/api/profile";
import { getTutors } from "@/lib/api/tutors";

const SUGGEST_DEBOUNCE_MS = 300;
const MIN_LETTERS = 2;
const MAX_SUGGESTIONS = 6;

/** Name search box that suggests tutors while typing. */
export function TutorNameField({
  value,
  onChange,
  onChoose,
}: {
  value: string;
  onChange: (value: string) => void;
  onChoose: (tutorId: string) => void;
}) {
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const term = value.trim();
  const debouncedTerm = useDebounce(term, SUGGEST_DEBOUNCE_MS);
  const isSearchable = isOpen && term.length >= MIN_LETTERS;
  const { data } = useQuery({
    queryKey: ["tutor-name-suggestions", debouncedTerm],
    meta: { public: true },
    queryFn: ({ signal }) =>
      getTutors({ name: debouncedTerm, pageSize: MAX_SUGGESTIONS }, signal),
    enabled: isSearchable && debouncedTerm.length >= MIN_LETTERS,
    // Keeps the list steady between keystrokes.
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const tutors = isSearchable ? (data?.items ?? []) : [];
  const isListOpen = tutors.length > 0;
  const activeIndex = tutors.findIndex((tutor) => tutor.id === activeId);

  function close() {
    setIsOpen(false);
    setActiveId(null);
  }

  function change(next: string) {
    onChange(next);
    setActiveId(null);
    setIsOpen(true);
  }

  function choose(id: string) {
    close();
    onChoose(id);
  }

  function handleKeyDown(event: KeyboardEvent) {
    // Vietnamese input methods use these keys while composing a letter.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!isListOpen) return setIsOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      const from = activeIndex < 0 && step < 0 ? 0 : activeIndex;
      const next = tutors[(from + step + tutors.length) % tutors.length];
      setActiveId(next.id);
      document
        .getElementById(`${listId}-${next.id}`)
        ?.scrollIntoView?.({ block: "nearest" });
    } else if (event.key === "Enter") {
      // Without a highlighted tutor, Enter submits the search form as usual.
      if (activeIndex < 0) return close();
      event.preventDefault();
      choose(tutors[activeIndex].id);
    } else if (event.key === "Escape" && isListOpen) {
      event.preventDefault();
      close();
    }
  }

  return (
    <div className="relative">
      <TextField
        label="Tên gia sư"
        size="large"
        variant="filled"
        placeholder="Tìm theo tên gia sư..."
        value={value}
        maxLength={100}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isListOpen}
        aria-controls={isListOpen ? listId : undefined}
        aria-activedescendant={
          activeIndex < 0 ? undefined : `${listId}-${activeId}`
        }
        onChange={(e) => change(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={close}
        isClearable
        onClear={() => change("")}
      />
      {isListOpen && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Gợi ý gia sư"
          // Keeps focus in the input, so blur does not close the list before the click.
          onMouseDown={(e) => e.preventDefault()}
          className="absolute inset-x-0 top-full z-20 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-border-default bg-surface-card p-2 shadow-lg"
        >
          {tutors.map((tutor) => (
            <li
              key={tutor.id}
              id={`${listId}-${tutor.id}`}
              role="option"
              aria-selected={tutor.id === activeId}
              // Not onMouseEnter: that also fires when the list opens under a resting
              // pointer, and Enter would then open a tutor nobody picked.
              onMouseMove={() => setActiveId(tutor.id)}
              onClick={() => choose(tutor.id)}
              className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 ${
                tutor.id === activeId ? "bg-brand-50" : ""
              }`}
            >
              <Avatar
                src={resolveAvatarUrl(tutor.avatarUrl)}
                alt=""
                fallbackText={tutor.displayName}
                size="medium"
              />
              <span className="min-w-0">
                <span className="block truncate font-semibold text-content-primary">
                  {tutor.displayName}
                </span>
                <span className="block truncate text-sm text-content-secondary">
                  {[
                    tutor.subjects.map((subject) => subject.name).join(", "),
                    `${tutor.sessionRateVnd.toLocaleString("vi-VN")} đ/buổi`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
