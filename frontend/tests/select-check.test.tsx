import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SelectCheck } from "@/components/ui/select-check";

const options = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    value: `${i + 1}`,
    label: `Lớp ${i + 1}`,
  }));

function open(props: Partial<React.ComponentProps<typeof SelectCheck>>) {
  const onChange = vi.fn();
  render(
    <SelectCheck
      label="Lớp"
      options={options(4)}
      values={[]}
      onChange={onChange}
      {...props}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: "Lớp" }));
  return onChange;
}

it("shows the search box only for long lists unless told otherwise", () => {
  open({});
  expect(screen.queryByLabelText("Tìm kiếm")).not.toBeInTheDocument();
  fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Lớp" })).toHaveFocus();
});

it("adds and removes options while the menu stays open", () => {
  const onChange = open({ values: ["1", "3"] });
  expect(screen.getByText("Lớp 1, Lớp 3")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("option", { name: "Lớp 2" }));
  expect(onChange).toHaveBeenLastCalledWith(["1", "3", "2"]);
  fireEvent.click(screen.getByRole("option", { name: "Lớp 1" }));
  expect(onChange).toHaveBeenLastCalledWith(["3"]);
  expect(screen.getByRole("listbox")).toBeInTheDocument();
});

it("filters long lists by search", () => {
  open({ options: options(12) });
  fireEvent.change(screen.getByLabelText("Tìm kiếm"), {
    target: { value: "Lớp 12" },
  });
  expect(screen.getAllByRole("option")).toHaveLength(1);
});
