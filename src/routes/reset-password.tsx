import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { FlowField } from "@/components/flow-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

const DESCRIPTION = "Choose a new password for your ai18z account.";

export const Route = createFileRoute("/reset-password")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Choose a new password — ai18z" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Choose a new password — ai18z" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<"checking" | "yes" | "no">("checking");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The emailed link signs the person in for recovery; without it there is nothing to reset.
  useEffect(() => {
    const fromLink = window.location.hash.includes("type=recovery");
    void supabase.auth.getSession().then(({ data }) => {
      setReady(fromLink || data.session ? "yes" : "no");
    });
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const { error: failure } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (failure) {
      setError(failure.message);
      return;
    }
    await navigate({ to: "/chat", replace: true });
  };

  return (
    <div className="route-enter relative grid min-h-dvh place-items-center bg-background px-4 py-12 text-foreground">
      <FlowField />
      <main className="relative z-10 w-full max-w-sm">
        <Link to="/" className="wordmark" aria-label="ai18z home">
          <span className="inline-flex items-center gap-2.5"><img src="/favicon.png" alt="" width={32} height={32} className="size-8 rounded-lg" />ai18z</span>
        </Link>
        <div className="panel-shadow mt-6 rounded-xl border border-border bg-card p-6 sm:p-7">
          <h1 className="display text-heading-l">Choose a new password</h1>
          {ready === "no" ? (
            <>
              <p className="mt-3 text-sm text-muted-foreground">
                This reset link is no longer valid. Ask for a new one from the sign-in page.
              </p>
              <Link to="/auth" className="link-rule mt-6">
                Back to sign in
              </Link>
            </>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 grid gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="new-password">New password</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
              {error ? (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              ) : null}
              <Button type="submit" disabled={busy || ready !== "yes"} className="h-10">
                {busy ? "Saving…" : "Save password"}
              </Button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
