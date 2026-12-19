"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Hexagon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { useAuth } from "@/components/auth";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

type Mode = "signin" | "signup" | "reset";

export default function LoginPage() {
  const router = useRouter();
  const { session } = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session) router.replace("/");
  }, [session, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address.");
    if (mode !== "reset" && password.length < 6) return setError("Password must be at least 6 characters.");
    setBusy(true);
    const auth = supabase().auth;
    try {
      if (mode === "signin") {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "signup") {
        const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        if (!data.session) setNotice("Account created. Check your email to confirm it, then sign in.");
      } else {
        const { error } = await auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/settings?tab=account` });
        if (error) throw error;
        setNotice("If that email has an account, a password reset link is on its way.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgb(110_121_255/0.15),transparent_60%)]" />
      <div className="relative w-full max-w-sm animate-slide-up">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand/15 ring-1 ring-brand/30">
            <Hexagon className="h-5 w-5 text-[#a2a9ff]" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">
            {mode === "signin" ? "Sign in to AgencyOS" : mode === "signup" ? "Create your account" : "Reset your password"}
          </h1>
          <p className="mt-1 text-[13px] text-muted">Your agency&apos;s CRM, projects, invoices and finances.</p>
        </div>

        {!isSupabaseConfigured ? (
          <div className="rounded-xl border border-warn/30 bg-warn/5 p-4 text-[13px] text-warn">
            Supabase is not configured yet. Create a <code>.env.local</code> file as described in the README, then restart the app.
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4 rounded-xl border border-line bg-surface p-5">
            <Field label="Email">
              <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
            </Field>
            {mode !== "reset" && (
              <Field label="Password">
                <Input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
            )}
            {error && <p className="text-xs text-expense">{error}</p>}
            {notice && <p className="text-xs text-revenue">{notice}</p>}
            <Button type="submit" variant="primary" className="w-full justify-center" loading={busy}>
              {mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
            </Button>
            <div className="flex justify-between text-xs text-muted">
              {mode === "signin" ? (
                <>
                  <button type="button" className="hover:text-fg" onClick={() => setMode("reset")}>Forgot password?</button>
                  <button type="button" className="hover:text-fg" onClick={() => setMode("signup")}>Create account</button>
                </>
              ) : (
                <button type="button" className="hover:text-fg" onClick={() => setMode("signin")}>Back to sign in</button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
