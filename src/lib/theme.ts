import type { MouseEvent } from "react";

/** Flips light and dark; where the browser supports it, the new theme opens as a circle from the button. */
export function toggleTheme(event: MouseEvent<HTMLElement>) {
  const root = document.documentElement;
  const flip = () => {
    root.classList.toggle("dark");
  };
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || typeof document.startViewTransition !== "function") {
    flip();
    return;
  }
  const box = event.currentTarget.getBoundingClientRect();
  root.style.setProperty("--vt-x", `${box.left + box.width / 2}px`);
  root.style.setProperty("--vt-y", `${box.top + box.height / 2}px`);
  // Marks this as a theme change so the page-to-page warp does not play instead.
  root.dataset["vt"] = "theme";
  const done = () => {
    delete root.dataset["vt"];
  };
  document.startViewTransition(flip).finished.then(done, done);
}
