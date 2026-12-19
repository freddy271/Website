import Link from "next/link";
import type { Business } from "@/lib/types";

export function businessHref(b: Pick<Business, "id" | "client_status">) {
  return b.client_status ? `/clients/${b.id}` : `/leads/${b.id}`;
}

export function BusinessLink({ business, className }: { business: Business | undefined | null; className?: string }) {
  if (!business) return <span className="text-faint">—</span>;
  return (
    <Link href={businessHref(business)} onClick={(e) => e.stopPropagation()} className={className ?? "font-medium text-fg hover:text-[#a2a9ff]"}>
      {business.name}
    </Link>
  );
}
