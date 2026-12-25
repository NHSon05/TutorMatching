import * as React from "react";

export interface SelectCheckOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectCheckProps {
  options: SelectCheckOption[];
  values?: string[];
  defaultValues?: string[];
  onChange?: (values: string[]) => void;
  /** Lets the user add an entry that is not in `options`; the parent adds and selects it. */
  onCreateOption?: (label: string) => void;
  placeholder?: string;
  label?: React.ReactNode;
  helperText?: React.ReactNode;
  error?: string | boolean;
  /** Defaults to on for long lists and whenever the user can add an entry. */
  isSearchable?: boolean;
  isFullWidth?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
}

const SEARCH_THRESHOLD = 7;

export function SelectCheck({
  options,
  values: controlledValues,
  defaultValues = [],
  onChange,
  onCreateOption,
  placeholder = "Chọn các mục...",
  label,
  helperText,
  error,
  isSearchable,
  isFullWidth = true,
  disabled = false,
  className = "",
  id,
}: SelectCheckProps) {
  const isControlled = controlledValues !== undefined;
  const [uncontrolledValues, setUncontrolledValues] =
    React.useState<string[]>(defaultValues);
  const selectedValues = isControlled ? controlledValues : uncontrolledValues;

  const [isOpen, setIsOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");

  const showSearch =
    isSearchable ?? (!!onCreateOption || options.length > SEARCH_THRESHOLD);

  const containerRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const generatedId = React.useId();
  const selectId = id || generatedId;

  // Click outside listener
  React.useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setSearchQuery("");
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const updateValues = (next: string[]) => {
    if (!isControlled) setUncontrolledValues(next);
    onChange?.(next);
  };

  const handleToggle = (val: string, itemDisabled?: boolean) => {
    if (itemDisabled || disabled) return;
    updateValues(
      selectedValues.includes(val)
        ? selectedValues.filter((v) => v !== val)
        : [...selectedValues, val]
    );
  };

  const filteredOptions = React.useMemo(() => {
    if (!searchQuery.trim()) return options;
    const lower = searchQuery.toLowerCase();
    return options.filter((opt) => opt.label.toLowerCase().includes(lower));
  }, [options, searchQuery]);

  const newLabel = searchQuery.trim();
  const canCreate =
    !!onCreateOption &&
    newLabel !== "" &&
    !options.some((o) => o.label.toLowerCase() === newLabel.toLowerCase());
  const handleCreate = () => {
    onCreateOption?.(newLabel);
    setSearchQuery("");
  };

  const hasError = Boolean(error);
  const errorMessage = typeof error === "string" ? error : undefined;

  const selectedLabels = options
    .filter((o) => selectedValues.includes(o.value))
    .map((o) => o.label);

  return (
    <div
      ref={containerRef}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !isOpen) return;
        e.stopPropagation(); // keep a surrounding dialog open
        setIsOpen(false);
        setSearchQuery("");
        triggerRef.current?.focus();
      }}
      className={`relative ${isFullWidth ? "w-full" : "w-72 inline-block"} ${className}`}
    >
      {label && (
        <label
          htmlFor={selectId}
          className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5"
        >
          {label}
        </label>
      )}

      {/* Trigger Button */}
      <button
        ref={triggerRef}
        id={selectId}
        type="button"
        disabled={disabled}
        onClick={() => {
          setIsOpen(!isOpen);
          setSearchQuery("");
        }}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`flex items-center justify-between h-11 text-sm px-3.5 w-full rounded-xl bg-white dark:bg-gray-900 border transition-all duration-150 select-none cursor-pointer focus:outline-none focus:ring-2 ${
          hasError
            ? "border-status-error focus:ring-status-error/30"
            : isOpen
              ? "border-gray-900 dark:border-white focus:ring-gray-900/10"
              : "border-gray-300 dark:border-gray-700 hover:border-gray-400 focus:ring-gray-900/10 shadow-2xs"
        } ${disabled ? "opacity-50 cursor-not-allowed bg-gray-50 dark:bg-gray-800/50" : ""}`}
      >
        <span
          className={`truncate ${
            selectedLabels.length > 0
              ? "text-gray-900 dark:text-gray-100 font-medium"
              : "text-gray-400 dark:text-gray-500"
          }`}
        >
          {selectedLabels.join(", ") || placeholder}
        </span>

        <svg
          className={`w-4 h-4 text-gray-400 transition-transform duration-200 shrink-0 ml-2 ${
            isOpen ? "rotate-180" : ""
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {/* Popover Menu */}
      {isOpen && (
        <div className="absolute z-50 w-full mt-1.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg overflow-hidden animate-in fade-in-50 zoom-in-95 duration-100">
          {showSearch && (
            <div className="p-2 border-b border-gray-100 dark:border-gray-800">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                  e.preventDefault(); // never submit the surrounding form
                  if (canCreate) handleCreate();
                }}
                maxLength={100}
                aria-label={onCreateOption ? "Tìm hoặc ghi thêm" : "Tìm kiếm"}
                placeholder={
                  onCreateOption ? "Tìm hoặc ghi thêm..." : "Tìm kiếm..."
                }
                className="w-full px-3 py-1.5 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:border-gray-400"
              />
            </div>
          )}

          <ul
            role="listbox"
            aria-multiselectable="true"
            aria-label={typeof label === "string" ? label : placeholder}
            className="max-h-60 overflow-y-auto divide-y divide-gray-50 dark:divide-gray-800/50 py-1"
          >
            {filteredOptions.length === 0 ? (
              <li className="px-3.5 py-3 text-sm text-center text-gray-400 dark:text-gray-500">
                Không tìm thấy kết quả
              </li>
            ) : (
              filteredOptions.map((opt) => {
                const isChecked = selectedValues.includes(opt.value);
                return (
                  <li
                    key={opt.value}
                    role="option"
                    aria-selected={isChecked}
                    aria-disabled={opt.disabled || undefined}
                    tabIndex={opt.disabled ? -1 : 0}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        handleToggle(opt.value, opt.disabled);
                      }
                    }}
                    onClick={() => handleToggle(opt.value, opt.disabled)}
                    className={`flex items-center justify-between text-sm py-2 px-3.5 select-none cursor-pointer transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand ${
                      opt.disabled
                        ? "opacity-40 cursor-not-allowed"
                        : isChecked
                          ? "bg-brand/10 text-brand font-semibold"
                          : "text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isChecked && (
                      <svg
                        className="w-4 h-4 text-brand shrink-0 ml-2"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        aria-hidden="true"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </li>
                );
              })
            )}
          </ul>
          {canCreate && (
            <button
              type="button"
              onClick={handleCreate}
              className="w-full border-t border-gray-100 dark:border-gray-800 px-3.5 py-2 text-left text-sm font-semibold text-brand hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              + Thêm “{newLabel}”
            </button>
          )}
        </div>
      )}

      {errorMessage && (
        <p className="text-sm text-status-error font-medium mt-1">
          {errorMessage}
        </p>
      )}
      {helperText && !errorMessage && (
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          {helperText}
        </p>
      )}
    </div>
  );
}

export default SelectCheck;
