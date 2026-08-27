"use client";

import { useTranslations } from "next-intl";
import { SPEEDS, type Player, type Speed } from "@/lib/viz/usePlayer";

const Icon = {
  play: (
    <path d="M5 3.5v13l11-6.5-11-6.5Z" fill="currentColor" stroke="none" />
  ),
  pause: (
    <path
      d="M6.5 4v12M13.5 4v12"
      strokeWidth="2.4"
      strokeLinecap="round"
      fill="none"
    />
  ),
  prev: (
    <path
      d="M13 4.5 7 10l6 5.5M6 4.5v11"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  ),
  next: (
    <path
      d="M7 4.5 13 10l-6 5.5M14 4.5v11"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  ),
  restart: (
    <path
      d="M15.5 10a5.5 5.5 0 1 1-1.9-4.2M15.8 3v3.2h-3.2"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  ),
};

function Btn({
  label,
  onClick,
  children,
  primary = false,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={
        "grid place-items-center rounded-md transition-colors " +
        (primary
          ? "size-9 bg-[var(--accent)] text-void hover:brightness-110"
          : "size-8 border border-line text-ink-dim hover:border-line-bright hover:text-ink")
      }
    >
      <svg viewBox="0 0 20 20" className="size-4" stroke="currentColor">
        {children}
      </svg>
    </button>
  );
}

export function Transport({ player }: { player: Player }) {
  const t = useTranslations("viz.transport");

  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-line px-3 py-2.5">
      <div className="flex items-center gap-1.5">
        <Btn label={t("prev")} onClick={player.prev}>
          {Icon.prev}
        </Btn>
        <Btn label={player.playing ? t("pause") : t("play")} onClick={player.toggle} primary>
          {player.playing ? Icon.pause : Icon.play}
        </Btn>
        <Btn label={t("next")} onClick={player.next}>
          {Icon.next}
        </Btn>
        <Btn label={t("restart")} onClick={player.restart}>
          {Icon.restart}
        </Btn>
      </div>

      <div className="flex min-w-[9rem] flex-1 items-center gap-2.5">
        <input
          className="scrub w-full"
          type="range"
          min={0}
          max={Math.max(0, player.count - 1)}
          step={1}
          value={player.index}
          onChange={(e) => player.seek(Number(e.target.value))}
          aria-label={t("timeline")}
        />
        <span className="numeric shrink-0 text-[11px] whitespace-nowrap text-ink-faint">
          {t("step", { i: player.index + 1, n: player.count })}
        </span>
      </div>

      <div
        className="flex items-center overflow-hidden rounded-md border border-line"
        role="group"
        aria-label={t("speed")}
      >
        {SPEEDS.map((s: Speed) => (
          <button
            key={s}
            type="button"
            onClick={() => player.setSpeed(s)}
            aria-pressed={player.speed === s}
            className={
              "numeric px-2 py-1 text-[11px] transition-colors " +
              (player.speed === s
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : "text-ink-faint hover:text-ink-dim")
            }
          >
            {s}×
          </button>
        ))}
      </div>
    </div>
  );
}
