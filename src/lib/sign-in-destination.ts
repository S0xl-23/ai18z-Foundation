// Where someone lands after signing in. A visitor who was sent to sign-in from the agent
// builder, the wallet page or the Community gallery goes back to it; everyone else opens their chat. Kept in sessionStorage (not the
// URL) so it survives the full-page trip to Google and back.
const KEY = "ai18z:after-sign-in";

export type SignInDestination = "/builder" | "/wallet" | "/community" | "/chat";

export function destinationFor(pathname: string): SignInDestination {
  if (pathname === "/wallet") return "/wallet";
  if (pathname === "/community" || pathname.startsWith("/community/")) return "/community";
  return pathname === "/builder" || pathname.startsWith("/builder/") ? "/builder" : "/chat";
}

/** Called by the sign-in gate with the page a signed-out visitor tried to open. */
export function rememberDestination(pathname: string): void {
  const destination = destinationFor(pathname);
  if (destination !== "/chat") window.sessionStorage.setItem(KEY, destination);
  else window.sessionStorage.removeItem(KEY);
}

export function forgetDestination(): void {
  window.sessionStorage.removeItem(KEY);
}

export function signInDestination(): SignInDestination {
  return destinationFor(window.sessionStorage.getItem(KEY) ?? "");
}
