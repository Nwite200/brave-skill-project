"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/brand/Logo";

/**
 * Cinematic logo intro, played on every internal navigation.
 *
 * The overlay is deliberately mounted in the root layout so it survives route
 * changes: `usePathname()` bumps `run`, which remounts the overlay and restarts
 * the CSS animations. The next page is fetched and rendered underneath, so the
 * intro costs no extra load time beyond its own duration.
 *
 * `prefers-reduced-motion` skips the overlay entirely — an animation that
 * repeats on every click is exactly what that setting exists to suppress.
 */

const HOLD_MS = 2400;
const FADE_MS = 500;
const DISMISS_FADE_MS = 320;

export function LogoIntro() {
  const pathname = usePathname();
  const [run, setRun] = useState(0);
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [reduced, setReduced] = useState(false);
  const timers = useRef<number[]>([]);
  const lastStart = useRef(0);

  const clearTimers = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);

  const start = useCallback(() => {
    clearTimers();
    lastStart.current = Date.now();
    setLeaving(false);
    setVisible(true);
    setRun((value) => value + 1);
    timers.current.push(window.setTimeout(() => setLeaving(true), HOLD_MS));
    timers.current.push(window.setTimeout(() => setVisible(false), HOLD_MS + FADE_MS));
  }, [clearTimers]);

  const dismiss = useCallback(() => {
    clearTimers();
    setLeaving(true);
    timers.current.push(window.setTimeout(() => setVisible(false), DISMISS_FADE_MS));
  }, [clearTimers]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  // Play immediately on an internal link click, so the overlay covers the page
  // before the new route arrives instead of flashing the new content first.
  useEffect(() => {
    if (reduced) return;

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const anchor = (event.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      // A link to the very same URL with a hash only scrolls; skip those.
      if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;

      start();
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [reduced, start]);

  // Every completed navigation also plays the intro. This covers router.push()
  // calls (forms, redirects, dashboard actions) that are not link clicks. A
  // click-driven run in the last second wins, so the animation is not restarted
  // and its timers are left untouched.
  useEffect(() => {
    if (reduced) {
      clearTimers();
      setVisible(false);
      return;
    }
    if (Date.now() - lastStart.current < 1000) return;
    start();
  }, [pathname, reduced, start, clearTimers]);

  // Only clear on unmount; clearing on every pathname change would cancel the
  // hide timers of a run that a click just started.
  useEffect(() => () => clearTimers(), [clearTimers]);

  // Escape dismisses, matching every other modal on the site.
  useEffect(() => {
    if (!visible) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, dismiss]);

  // Keep the page underneath from scrolling while the overlay is up.
  useEffect(() => {
    if (!visible) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      key={run}
      aria-hidden="true"
      data-testid="logo-intro"
      onClick={dismiss}
      className={`fixed inset-0 z-[200] flex cursor-pointer items-center justify-center bg-[#050509] transition-opacity duration-500 ${
        leaving ? "opacity-0" : "opacity-100"
      }`}
      style={{ animation: "fadeIn .3s ease both" }}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#873BFF]/20 blur-[110px]" />
        <div className="absolute left-1/2 top-1/2 h-[260px] w-[260px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#20D9E8]/10 blur-[80px]" />
      </div>

      <div className="relative flex flex-col items-center">
        <div className="relative flex h-[168px] w-[168px] items-center justify-center">
          {/* outer neon ring */}
          <span
            className="absolute inset-0 rounded-full border border-[#873BFF]/50"
            style={{
              boxShadow: "0 0 40px rgba(135,59,255,.45), inset 0 0 40px rgba(135,59,255,.18)",
              animation: "introRing .8s cubic-bezier(.2,.9,.2,1) both",
            }}
          />
          {/* rotating segments */}
          <svg
            viewBox="0 0 200 200"
            className="absolute inset-0 h-full w-full"
            style={{ animation: "spinSlow 3.6s linear infinite" }}
          >
            <defs>
              <linearGradient id="introSegA" x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="#20D9E8" />
                <stop offset="1" stopColor="#1677FF" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="introSegB" x1="1" y1="0" x2="0" y2="1">
                <stop stopColor="#A855F7" />
                <stop offset="1" stopColor="#873BFF" stopOpacity="0" />
              </linearGradient>
            </defs>
            <circle cx="100" cy="100" r="86" stroke="url(#introSegA)" strokeWidth="2" fill="none" strokeDasharray="150 390" strokeLinecap="round" />
            <circle cx="100" cy="100" r="86" stroke="url(#introSegB)" strokeWidth="2" fill="none" strokeDasharray="90 450" strokeDashoffset="-260" strokeLinecap="round" />
            <circle cx="100" cy="100" r="74" stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="1" fill="none" />
            <circle cx="100" cy="14" r="3" fill="#20D9E8" />
          </svg>

          <div
            className="relative"
            style={{ animation: "introRise .9s cubic-bezier(.2,.9,.2,1) .35s both" }}
          >
            <BrandMark size={84} />
          </div>

          <span
            className="absolute inset-0 overflow-hidden rounded-full"
            style={{ maskImage: "radial-gradient(circle, transparent 55%, #000 56%)" }}
          >
            <span
              className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/20 to-transparent"
              style={{ animation: "introSweep 1.6s ease-in-out .9s both" }}
            />
          </span>
        </div>

        <div className="mt-9 overflow-hidden text-center">
          <h1
            className="text-[28px] font-bold tracking-[0.28em] text-white sm:text-[34px]"
            style={{ animation: "introRise .7s cubic-bezier(.2,.9,.2,1) .95s both" }}
          >
            BRAVE <span className="text-gradient-cyan">SKILL</span>
          </h1>
          <p
            className="mt-3 text-[9px] tracking-[0.5em] text-[#94A3B8] sm:text-[10px]"
            style={{ animation: "introRise .7s ease 1.25s both" }}
          >
            SKILL ACQUISITION ACADEMY
          </p>
          <p
            className="mt-6 text-[10px] font-medium tracking-[0.38em] text-[#C9C2FF]"
            style={{ animation: "introRise .6s ease 1.55s both" }}
          >
            LEARN. <span className="text-[#20D9E8]">PRACTICE.</span> <span className="text-[#10C99A]">BUILD.</span>
          </p>
        </div>

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            dismiss();
          }}
          className="absolute -bottom-24 rounded-full border border-white/10 px-4 py-1.5 text-[10px] tracking-[0.2em] text-white/40 transition hover:border-white/25 hover:text-white/70"
        >
          SKIP
        </button>
      </div>
    </div>
  );
}
