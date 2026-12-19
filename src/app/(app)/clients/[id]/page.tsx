"use client";

import { useParams } from "next/navigation";
import { BusinessProfile } from "@/components/business/business-profile";

export default function ClientPage() {
  const { id } = useParams<{ id: string }>();
  return <BusinessProfile id={id} />;
}
