import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import { TutorNameField } from "@/components/tutors/TutorNameField";
import { getTutors } from "@/lib/api/tutors";
import { createQueryClient } from "@/lib/query/client";

const choose = vi.fn();
vi.mock("@/lib/api/tutors", () => ({ getTutors: vi.fn() }));

const tutor = (id: string, displayName: string) => ({
  id,
  displayName,
  avatarUrl: null,
  sessionRateVnd: 200000,
  subjects: [{ subjectId: "math", name: "Toán" }],
});
const submit = vi.fn((e: React.FormEvent) => e.preventDefault());

function Form() {
  const [name, setName] = useState("");
  return (
    <form onSubmit={submit}>
      <TutorNameField value={name} onChange={setName} onChoose={choose} />
    </form>
  );
}

function setup() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <Form />
    </QueryClientProvider>
  );
  return screen.getByRole("combobox", { name: "Tên gia sư" });
}
const type = (input: HTMLElement, value: string) =>
  fireEvent.change(input, { target: { value } });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getTutors).mockResolvedValue({
    items: [tutor("a", "Huỳnh Gia Bảo"), tutor("b", "Huỳnh Đức Thanh")],
    totalCount: 2,
    page: 1,
    pageSize: 6,
  } as never);
});

it("asks once per pause and only from two letters", async () => {
  const input = setup();
  type(input, "h");
  await new Promise((resolve) => setTimeout(resolve, 400));
  expect(getTutors).not.toHaveBeenCalled();
  type(input, "hu");
  type(input, "huynh ");
  expect(await screen.findAllByRole("option")).toHaveLength(2);
  expect(getTutors).toHaveBeenCalledTimes(1);
  expect(getTutors).toHaveBeenCalledWith(
    { name: "huynh", pageSize: 6 },
    expect.anything()
  );
  expect(screen.getAllByRole("option")[0]).toHaveTextContent(
    "Toán · 200.000 đ/buổi"
  );
});

it("reports the tutor chosen by keyboard or mouse", async () => {
  const input = setup();
  type(input, "huynh");
  await screen.findByRole("listbox");
  // The list opening under a resting pointer selects nobody; moving it does.
  const first = screen.getAllByRole("option")[0];
  fireEvent.mouseEnter(first);
  expect(first).toHaveAttribute("aria-selected", "false");
  fireEvent.mouseMove(first);
  expect(first).toHaveAttribute("aria-selected", "true");
  fireEvent.keyDown(input, { key: "ArrowUp" });
  const last = screen.getByRole("option", { name: /Đức Thanh/ });
  expect(last).toHaveAttribute("aria-selected", "true");
  expect(input).toHaveAttribute("aria-activedescendant", last.id);
  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(choose).toHaveBeenLastCalledWith("a");
  expect(screen.queryByRole("listbox")).toBeNull();

  type(input, "huynh d");
  fireEvent.click(await screen.findByRole("option", { name: /Đức Thanh/ }));
  expect(choose).toHaveBeenLastCalledWith("b");
});

it("closes on Escape, blur, clearing and a plain Enter", async () => {
  const input = setup();
  const open = async (value: string) => {
    type(input, value);
    await screen.findByRole("listbox");
  };
  const closed = () => expect(screen.queryByRole("listbox")).toBeNull();
  await open("huynh");
  fireEvent.keyDown(input, { key: "Escape" });
  closed();
  await open("huynh g");
  fireEvent.blur(input);
  closed();
  await open("huynh gi");
  fireEvent.click(screen.getByRole("button", { name: "Xóa nội dung" }));
  closed();
  await open("huynh gia");
  // Enter belongs to the input method while a letter is being composed.
  fireEvent.keyDown(input, { key: "Enter", isComposing: true });
  expect(screen.getByRole("listbox")).toBeInTheDocument();
  fireEvent.keyDown(input, { key: "Enter" });
  await waitFor(closed);
  expect(choose).not.toHaveBeenCalled();
});
