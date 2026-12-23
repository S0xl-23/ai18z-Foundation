import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { FlowField } from "@/components/flow-field";
import { ProviderButtons } from "@/components/provider-buttons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { signInDestination, type SignInDestination } from "@/lib/sign-in-destination";

const DESCRIPTION =
  "Sign in to ai18z to chat with your own AI assistant and keep your conversations on every device.";

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Sign in — ai18z" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Sign in — ai18z" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "sign-in" | "sign-up" | "forgot";

const COPY: Record<Mode, { title: string; lede: string; action: string }> = {
  "sign-in": {
    title: "Welcome back",
    lede: "Sign in to pick up your conversations.",
    action: "Sign in",
  },
  "sign-up": {
    title: "Create your account",
    lede: "Your conversations are saved to it, on every device.",
    action: "Create account",
  },
  forgot: {
    title: "Reset your password",
    lede: "We'll email you a link to choose a new one.",
    action: "Send reset link",
  },
};

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Read once on arrival: a visitor sent here from the agent builder returns to it.
  const [destination, setDestination] = useState<SignInDestination>("/chat");
  const building = destination === "/builder";

  const openChat = () => navigate({ to: destination, replace: true });

  // Someone who is already signed in, or returns from Google, goes straight on.
  useEffect(() => {
    const next = signInDestination();
    setDestination(next);
    if (next === "/builder") setMode("sign-up");
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: next, replace: true });
    });
  }, [navigate]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "sign-in") {
        const { error: failure } = await supabase.auth.signInWithPassword({ email, password });
        if (failure) {
          setError(
            failure.message.toLowerCase().includes("confirm")
              ? "Confirm your email first, using the link we sent you."
              : "That email and password don't match an account.",
          );
          return;
        }
        await openChat();
      } else if (mode === "sign-up") {
        const { data, error: failure } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth` },
        });
        if (failure) {
          setError(failure.message);
          return;
        }
        if (data.session) await openChat();
        else setNotice("Your account is ready. Sign in to continue.");
      } else {
        const { error: failure } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (failure) {
          setError("The reset email couldn't be sent. Try again in a moment.");
          return;
        }
        setNotice("If that email has an account, a reset link is on its way.");
      }
    } finally {
      setBusy(false);
    }
  };

  const copy = COPY[mode];

  return (
    <div className="route-enter relative grid min-h-dvh place-items-center bg-background px-4 py-12 text-foreground">
      <FlowField />
      <main className="relative z-10 w-full max-w-sm">
        <Link to="/" className="wordmark" aria-label="ai18z home">
          <span className="inline-flex items-center gap-2.5"><img src="/favicon.png" alt="" width={32} height={32} className="size-8 rounded-lg" />ai18z</span>
        </Link>
        <div className="panel-shadow mt-6 rounded-xl border border-border bg-card p-6 sm:p-7">
          <h1 className="display text-heading-l">{copy.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {building && mode === "sign-up"
              ? "One quick step, then you\u2019ll name your agent and write its instructions."
              : building && mode === "sign-in"
                ? "Sign in and you\u2019ll go straight to the agent builder."
                : copy.lede}
          </p>

          {mode !== "forgot" ? (
            <>
              <div className="mt-6">
                <ProviderButtons onDone={openChat} onError={setError} />
              </div>
              <p className="eyebrow my-5 flex items-center gap-3">
                <span aria-hidden="true" className="h-px flex-1 bg-rule" />
                or with email
                <span aria-hidden="true" className="h-px flex-1 bg-rule" />
              </p>
            </>
          ) : (
            <div className="mt-6" />
          )}

          <form onSubmit={handleSubmit} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="auth-email">Email</Label>
              <Input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            {mode !== "forgot" ? (
              <div className="grid gap-1.5">
                <div className="flex items-baseline justify-between">
                  <Label htmlFor="auth-password">Password</Label>
                  {mode === "sign-in" ? (
                    <button
                      type="button"
                      onClick={() => switchMode("forgot")}
                      className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    >
                      Forgot password?
                    </button>
                  ) : null}
                </div>
                <Input
                  id="auth-password"
                  type="password"
                  autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            {notice ? (
              <p role="status" className="text-sm text-success">
                {notice}
              </p>
            ) : null}

            <Button type="submit" disabled={busy} className="h-10">
              {busy ? "One moment…" : copy.action}
            </Button>
          </form>

          <p className="mt-6 text-sm text-muted-foreground">
            {mode === "sign-in" ? "New to ai18z? " : "Already have an account? "}
            <button
              type="button"
              onClick={() => switchMode(mode === "sign-in" ? "sign-up" : "sign-in")}
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              {mode === "sign-in" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
