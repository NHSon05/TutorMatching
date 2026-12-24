import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PromptField } from "@/components/ui/prompt-field";

describe("PromptField", () => {
  afterEach(() => vi.restoreAllMocks());

  it("grows with long text and shrinks back when cleared", () => {
    vi.spyOn(
      HTMLTextAreaElement.prototype,
      "scrollHeight",
      "get"
    ).mockImplementation(function (this: HTMLTextAreaElement) {
      return this.value.length > 50 ? 120 : 28;
    });
    render(<PromptField ariaLabel="Nhu cầu" />);
    const field = screen.getByLabelText("Nhu cầu");

    fireEvent.change(field, { target: { value: "a".repeat(100) } });
    expect(field).toHaveStyle({ height: "120px" });

    fireEvent.change(field, { target: { value: "" } });
    expect(field).toHaveStyle({ height: "28px" });
  });
});
