"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/**
 * Playback over a precomputed frame list.
 *
 * Deliberately dumb: it owns an index, not the animation. Every visual thing on
 * screen is derived from `frames[i]`, so pausing, scrubbing backwards and
 * changing a parameter mid-run all go through the same path and cannot disagree.
 */

export const SPEEDS = [0.5, 1, 2, 4] as const;
export type Speed = (typeof SPEEDS)[number];

/** ms a single frame is held at 1× */
const BASE_MS = 620;

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export type Player = {
  index: number;
  count: number;
  playing: boolean;
  speed: Speed;
  atEnd: boolean;
  frameMs: number;
  seek: (i: number) => void;
  next: () => void;
  prev: () => void;
  toggle: () => void;
  restart: () => void;
  setSpeed: (s: Speed) => void;
  /** attach to the scroll container so off-screen sims stop burning frames */
  viewportRef: (node: HTMLElement | null) => void;
};

export type PlayerOpts = {
  /** start rolling the first time the figure scrolls into view */
  autoplay?: boolean;
};

export function usePlayer(
  count: number,
  resetKey: unknown,
  opts: PlayerOpts = {},
): Player {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [visible, setVisible] = useState(true);

  const frameMs = BASE_MS / speed;

  // A parameter changed, so the frame list is a different timeline entirely.
  // Rewind rather than land the old index in the middle of a new run.
  useEffect(() => {
    setIndex(0);
  }, [resetKey]);

  const atEnd = index >= count - 1;

  const seek = useCallback(
    (i: number) => setIndex(Math.max(0, Math.min(count - 1, i))),
    [count],
  );

  const next = useCallback(() => {
    setIndex((i) => Math.min(count - 1, i + 1));
  }, [count]);

  const prev = useCallback(() => {
    setPlaying(false);
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  const restart = useCallback(() => {
    setIndex(0);
    setPlaying(true);
  }, []);

  const toggle = useCallback(() => {
    setPlaying((p) => {
      if (p) return false;
      // pressing play at the end means "run it again"
      setIndex((i) => (i >= count - 1 ? 0 : i));
      return true;
    });
  }, [count]);

  /* ── the clock ─────────────────────────────────────────────────────────
     rAF with an accumulator rather than setInterval: a background tab or a
     slow paint can never queue up a burst of steps to replay at once. */
  const raf = useRef(0);
  const carry = useRef(0);
  const last = useRef(0);

  useEffect(() => {
    if (!playing || !visible) return;

    carry.current = 0;
    last.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(now - last.current, 250);
      last.current = now;
      carry.current += dt;

      if (carry.current >= frameMs) {
        const steps = Math.floor(carry.current / frameMs);
        carry.current -= steps * frameMs;
        setIndex((i) => {
          const nextI = i + steps;
          if (nextI >= count - 1) {
            setPlaying(false);
            return count - 1;
          }
          return nextI;
        });
      }
      raf.current = requestAnimationFrame(tick);
    };

    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing, visible, frameMs, count]);

  /* ── autoplay on first sight ───────────────────────────────────────────
     A page of frozen figures reads as broken, but a figure that restarts every
     time it re-enters the viewport is worse. So: once, on first sight, and
     never against an explicit reduced-motion preference. */
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !visible || !opts.autoplay) return;
    if (prefersReducedMotion()) return;
    started.current = true;
    setPlaying(true);
  }, [visible, opts.autoplay]);

  /* ── pause while off-screen ────────────────────────────────────────────── */
  const observer = useRef<IntersectionObserver | null>(null);
  const viewportRef = useCallback((node: HTMLElement | null) => {
    observer.current?.disconnect();
    if (!node || typeof IntersectionObserver === "undefined") return;
    observer.current = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { rootMargin: "80px" },
    );
    observer.current.observe(node);
  }, []);

  useEffect(() => () => observer.current?.disconnect(), []);

  return useMemo(
    () => ({
      index,
      count,
      playing,
      speed,
      atEnd,
      frameMs,
      seek,
      next,
      prev,
      toggle,
      restart,
      setSpeed,
      viewportRef,
    }),
    [
      index,
      count,
      playing,
      speed,
      atEnd,
      frameMs,
      seek,
      next,
      prev,
      toggle,
      restart,
      viewportRef,
    ],
  );
}
