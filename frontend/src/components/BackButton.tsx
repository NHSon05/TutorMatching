"use client";

import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

/** Goes to the previous page so its filters survive; opens `href` when there is none. */
export function BackButton({ href }: { href: string }) {
  return (
    <Button
      asChild
      variant="tertiary"
      leadingIcon={<ArrowRightIcon className="h-4 w-4 rotate-180" />}
    >
      <Link
        href={href}
        onClick={(event) => {
          const opensElsewhere =
            event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
          if (opensElsewhere || window.history.length <= 1) return;
          event.preventDefault();
          window.history.back();
        }}
      >
        Quay lại
      </Link>
    </Button>
  );
}
