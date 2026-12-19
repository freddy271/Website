"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Opens a form when the page is visited with ?new=<value> (used by the "New" quick-add menu), then clears the param. */
export function useNewParam(onOpen: (value: string) => void) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const value = params.get("new");
  useEffect(() => {
    if (!value) return;
    onOpen(value);
    router.replace(pathname, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
}
