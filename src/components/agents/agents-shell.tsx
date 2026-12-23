import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Contrast } from "lucide-react";
import type { ReactNode } from "react";

import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { toggleTheme } from "@/lib/theme";

/** The frame shared by the signed-in agent pages: dashboard, history and settings. */
export function AgentsShell({ children }: { children: ReactNode }) {
  return (
    <div className="workspace-frame min-h-dvh bg-background text-foreground">
      <header className="workspace-topbar border-b border-border">
        <div className="shell flex h-[68px] items-center gap-2 sm:gap-3">
          <Link to="/" className="wordmark shrink-0" aria-label="ai18z home">
            <BrandLogo />
          </Link>
          <nav aria-label="Your account" className="ml-auto flex items-center gap-0 sm:gap-2">
            <Button asChild variant="ghost" className="max-sm:px-1.5 max-sm:text-[0.8125rem]">
              <Link
                to="/agents"
                activeOptions={{ exact: true }}
                activeProps={{ "aria-current": "page" }}
              >
                Agents
              </Link>
            </Button>
            <Button asChild variant="ghost" className="max-sm:px-1.5 max-sm:text-[0.8125rem]">
              <Link to="/community">Community</Link>
            </Button>
            <Button asChild variant="ghost" className="max-sm:px-1.5 max-sm:text-[0.8125rem]">
              <Link to="/credits" activeProps={{ "aria-current": "page" }}>
                Credits
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="max-sm:hidden"
              onClick={toggleTheme}
              aria-label="Switch between light and dark"
              title="Switch theme"
            >
              <Contrast size={16} />
            </Button>
            <Button asChild variant="outline" className="max-sm:px-3">
              <Link to="/chat">
                <span className="max-sm:hidden">Open chat</span>
                <span className="sm:hidden">Chat</span>
                <ArrowUpRight className="max-sm:hidden" />
              </Link>
            </Button>
          </nav>
        </div>
      </header>
      <main className="shell py-10 lg:py-14">{children}</main>
    </div>
  );
}

export function AgentsMessage({ text }: { text: string }) {
  return (
    <AgentsShell>
      <p className="text-muted-foreground">{text}</p>
      <Button asChild variant="outline" className="mt-6">
        <Link to="/agents">Back to your agents</Link>
      </Button>
    </AgentsShell>
  );
}

export const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
