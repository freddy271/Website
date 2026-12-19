"use client";

import { useEffect, useRef, useState } from "react";
import { ImageUp, Link2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AutofillRequest, AutofillResult } from "@/lib/autofill";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type Status = "loading" | "ready" | "not_configured";

/** Shrinks big screenshots before upload so requests stay small and fast. */
async function imageToPayload(file: File): Promise<AutofillRequest> {
  const bitmap = await createImageBitmap(file);
  const max = 1600;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return { kind: "image", mediaType: "image/jpeg", data: dataUrl.slice(dataUrl.indexOf(",") + 1) };
}

/**
 * "Auto-fill from a link or screenshot" box shown at the top of the Add lead form.
 * Calls /api/autofill and hands the extracted details to onResult; the user reviews before saving.
 */
export function AutofillPanel({ onResult }: { onResult: (r: AutofillResult) => void }) {
  const [status, setStatus] = useState<Status>("loading");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState<null | "url" | "image">(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/autofill")
      .then((r) => r.json())
      .then((d) => alive && setStatus(d.provider ? "ready" : "not_configured"))
      .catch(() => alive && setStatus("not_configured"));
    return () => {
      alive = false;
    };
  }, []);

  const run = async (kind: "url" | "image", build: () => Promise<AutofillRequest>) => {
    if (busy) return;
    setBusy(kind);
    try {
      const payload = await build();
      const { data } = await supabase().auth.getSession();
      const res = await fetch("/api/autofill", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.result) throw new Error(body.error || `Auto-fill failed (${res.status})`);
      onResult(body.result as AutofillResult);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Auto-fill failed");
    } finally {
      setBusy(null);
    }
  };

  const fromUrl = () => {
    if (!url.trim()) return toast.error("Paste a website or listing link first.");
    run("url", async () => ({ kind: "url", url: url.trim() }));
  };

  const fromFile = (file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("That file isn't an image. Use a PNG or JPG screenshot.");
    run("image", () => imageToPayload(file));
  };

  // Ctrl+V a screenshot anywhere in the form.
  useEffect(() => {
    if (status !== "ready") return;
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith("image/"))?.getAsFile();
      if (file) {
        e.preventDefault();
        fromFile(file);
      }
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, busy]);

  if (status === "loading") return null;

  if (status === "not_configured") {
    return (
      <div className="rounded-lg border border-line bg-surface-2 p-3 text-xs text-muted">
        <div className="mb-1 flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5" />
          <span className="font-medium text-fg">Auto-fill from a link or screenshot</span>
          <Badge tone="amber">Needs API key</Badge>
        </div>
        Add a free Google Gemini API key as <code className="text-fg">GEMINI_API_KEY</code> in <code className="text-fg">.env.local</code>, then restart the app. Steps are in the README under “Auto-fill leads”.
      </div>
    );
  }

  return (
    <div
      ref={boxRef}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!boxRef.current?.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        fromFile(e.dataTransfer.files?.[0]);
      }}
      className={cn("rounded-lg border border-dashed border-line-strong bg-surface-2/60 p-3 transition-colors", dragging && "border-brand bg-brand/10")}
    >
      <div className="mb-2 flex items-center gap-2 text-xs">
        <Sparkles className="h-3.5 w-3.5 text-brand" />
        <span className="font-medium text-fg">Auto-fill</span>
        <span className="text-faint">Paste their website or Google/Yelp/Facebook link, or drop / paste (Ctrl+V) a screenshot.</span>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                fromUrl();
              }
            }}
            placeholder="https://their-business.com"
            className="pl-8"
          />
        </div>
        <Button onClick={fromUrl} loading={busy === "url"} disabled={!!busy && busy !== "url"}>
          Fill from link
        </Button>
        <Button onClick={() => fileInput.current?.click()} loading={busy === "image"} disabled={!!busy && busy !== "image"}>
          <ImageUp className="h-3.5 w-3.5" /> Upload screenshot
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            fromFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
