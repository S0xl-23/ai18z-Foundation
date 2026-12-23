import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Contrast, Copy } from "lucide-react";
import { toast } from "sonner";

import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { toggleTheme } from "@/lib/theme";

const CONTRACT_ADDRESS = "eKJLLykfh1ZMAA9NuqLAiyhYH2ki5npWLXro2tYd18z";

/** The header and footer shared by the public pages. */
export function SiteHeader() {
  return (
    <header className="relative z-40 border-b border-border bg-scrim backdrop-blur-md">
      <div className="shell flex h-[68px] items-center gap-3 sm:gap-6">
        <Link to="/" className="wordmark shrink-0" aria-label="ai18z home">
          <BrandLogo />
        </Link>
        <div className="ml-auto flex items-center gap-1 sm:gap-3">
          <Button asChild variant="ghost" className="max-sm:hidden">
            <Link to="/about">How it works</Link>
          </Button>
          <Button asChild variant="ghost" className="max-sm:px-2">
            <Link to="/community">Community</Link>
          </Button>
          <Button asChild variant="ghost" className="max-sm:px-2">
            <Link to="/wallet">Wallet</Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label="Switch between light and dark"
            title="Switch theme"
          >
            <Contrast size={16} />
          </Button>
          <Button asChild variant="outline" data-magnetic className="max-sm:hidden">
            <Link to="/chat">
              Open chat <ArrowUpRight />
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(CONTRACT_ADDRESS);
      toast.success("CA copied");
    } catch {
      toast.error("Couldn't copy the CA. Select the address and copy it manually.");
    }
  }

  return (
    <footer
      data-flow="exit"
      className="relative z-10 shell flex flex-wrap items-center justify-between gap-5 py-8"
    >
      <div className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border border-border bg-scrim p-5">
        <div className="min-w-0">
          <p className="mb-2 font-mono text-xs uppercase tracking-widest text-quiet">CA</p>
          <code className="block break-all text-sm text-foreground">{CONTRACT_ADDRESS}</code>
          <Link
            to="/wallet"
            className="mt-2 inline-block text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Burn it for credits that upgrade your agents
          </Link>
        </div>
        <Button variant="outline" size="icon" onClick={copyAddress} aria-label="Copy CA" title="Copy CA">
          <Copy size={16} />
        </Button>
      </div>
      <Link to="/" className="wordmark text-xl">
        <BrandLogo />
      </Link>
      <p className="text-xs text-quiet">AI can make mistakes. Check anything important.</p>
      <div className="flex flex-wrap items-center">
        <Button asChild variant="link">
          <Link to="/about">How it works</Link>
        </Button>
        <Button asChild variant="link">
          <Link to="/community">Community</Link>
        </Button>
        <Button asChild variant="link">
          <Link to="/deploy">Deploy</Link>
        </Button>
        <Button asChild variant="link">
          <Link to="/wallet">Wallet</Link>
        </Button>
        <Button asChild variant="link">
          <Link to="/chat">
            Chat <ArrowUpRight />
          </Link>
        </Button>
      </div>
    </footer>
  );
}
