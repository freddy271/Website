"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { loadSampleData } from "@/lib/seed";
import type { Settings } from "@/lib/types";

let started = false;

/** On the very first sign-in (empty account), loads realistic sample data once. */
export function useSampleDataBootstrap(settings: Settings | undefined) {
  const [seeding, setSeeding] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    if (!settings || settings.sample_data_loaded || started) return;
    started = true;
    (async () => {
      const { count } = await supabase().from("businesses").select("id", { count: "exact", head: true });
      if (count) return; // account already has real data
      setSeeding(true);
      try {
        await loadSampleData();
        toast.success("Sample data loaded. You can remove it any time in Settings.");
      } catch (e) {
        toast.error(`Could not load sample data: ${e instanceof Error ? e.message : e}`);
      } finally {
        setSeeding(false);
        qc.invalidateQueries();
      }
    })();
  }, [settings, qc]);

  return seeding;
}
