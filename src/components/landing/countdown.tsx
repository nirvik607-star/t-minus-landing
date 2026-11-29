"use client";

import React, { useEffect, useState } from "react";
import { LAUNCH_DATE_LONG, LAUNCH_MS } from "@/lib/launch";

export interface ClockParts {
  /** False before the first client tick, so server and client markup match. */
  ready: boolean;
  /** True once the launch time has passed: the clock reads T-plus and counts up. */
  plus: boolean;
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
}

const pad = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, "0");

function partsAt(nowMs: number): ClockParts {
  const diff = LAUNCH_MS - nowMs;
  const plus = diff <= 0;
  const total = Math.floor(Math.abs(diff) / 1000);
  return {
    ready: true,
    plus,
    days: pad(Math.floor(total / 86400)),
    hours: pad(Math.floor((total % 86400) / 3600)),
    minutes: pad(Math.floor((total % 3600) / 60)),
    seconds: pad(total % 60),
  };
}

const BLANK: ClockParts = {
  ready: false,
  plus: false,
  days: "--",
  hours: "--",
  minutes: "--",
  seconds: "--",
};

/** One ticking clock shared by every readout, aligned to the second boundary. */
export function useLaunchClock(): ClockParts {
  const [parts, setParts] = useState<ClockParts>(BLANK);
  useEffect(() => {
    let timer = 0;
    let disposed = false;
    const tick = () => {
      if (disposed) return;
      const now = Date.now();
      setParts(partsAt(now));
      const untilNext = 1000 - (Math.abs(LAUNCH_MS - now) % 1000) + 6;
      timer = window.setTimeout(tick, Math.min(1000, Math.max(40, untilNext)));
    };
    tick();
    return () => {
      disposed = true;
      window.clearTimeout(timer);
    };
  }, []);
  return parts;
}

function spoken(p: ClockParts) {
  if (!p.ready) return "Countdown to launch";
  const lead = p.plus ? "Launched" : "Launches in";
  const tail = p.plus ? "ago" : "";
  return `${lead} ${Number(p.days)} days, ${Number(p.hours)} hours, ${Number(p.minutes)} minutes ${tail}`.trim();
}

interface UnitProps {
  value: string;
  unit: string;
  numeralClass: string;
  unitClass: string;
}

function Unit({ value, unit, numeralClass, unitClass }: UnitProps) {
  return (
    <span className="inline-flex items-start">
      <span className={`value font-sans font-semibold ${numeralClass}`}>{value}</span>
      <span className={`font-mono font-medium ${unitClass}`}>{unit}</span>
    </span>
  );
}

/**
 * The countdown inside the event horizon. One lockup on one baseline: the T
 * and its minus are set tight against the days, so it reads "T minus 33
 * days", and every pair after it keeps the same interval.
 */
export function HorizonClock({ parts, joined = false }: { parts: ClockParts; joined?: boolean }) {
  const pair = "inline-flex items-baseline";
  const num = "value font-sans font-semibold tracking-[-0.035em]";
  // Unit marks hang from the cap line of the numerals.
  const unit =
    "ml-[0.1em] inline-block -translate-y-[1.22em] font-mono text-[12px] font-medium leading-none text-[#A9ACF0] sm:-translate-y-[1.52em] sm:text-[0.3em]";
  return (
    <div
      role="timer"
      aria-label={spoken(parts)}
      className="flex select-none flex-col items-center whitespace-nowrap"
    >
      <div
        aria-hidden="true"
        className="flex items-baseline gap-[0.34em] text-[33px] leading-none text-ink sm:text-[56px]"
      >
        <span className={pair}>
          {/* The serif T is cut a little larger so its cap height matches the numerals. */}
          <span className="-mr-[0.01em] font-display text-[1.02em] font-semibold italic leading-none">T</span>
          <span className="ml-[0.03em] mr-[0.08em] inline-block -translate-y-[0.07em] font-sans font-semibold">{parts.plus ? "+" : "\u2212"}</span>
          <span className={num}>{parts.days}</span>
          <span className={unit}>d</span>
        </span>
        <span className={pair}>
          <span className={num}>{parts.hours}</span>
          <span className={unit}>h</span>
        </span>
        <span className={pair}>
          <span className={num}>{parts.minutes}</span>
          <span className={unit}>m</span>
        </span>
        {/* The seconds are the live value: the one ice-blue thing in the view. */}
        <span className={pair}>
          <span className={`${num} text-ice`}>{parts.seconds}</span>
          <span className={unit}>s</span>
        </span>
      </div>
      <p className="mt-3 font-sans text-[13px] leading-none text-mute sm:mt-4 sm:text-[14px]">
        {joined ? (
          <span className="text-ink">You&rsquo;re in. See you at zero.</span>
        ) : parts.plus ? (
          "Live on the App Store"
        ) : (
          `until launch. Midnight ET, ${LAUNCH_DATE_LONG}`
        )}
      </p>
    </div>
  );
}

/**
 * The large readout in the void when the hole is seen from above.
 * Sized in em: the page sets the font size from the radius of the void, and
 * the small type keeps a 12px floor however small the void gets.
 */
export function DialClock({ parts }: { parts: ClockParts }) {
  const small = "text-[max(12px,0.82em)]";
  const unit = `ml-[0.12em] mt-[0.05em] font-mono font-medium leading-none text-[#A9ACF0] text-[max(12px,0.95em)]`;
  const numeral = "value font-sans text-[2.15em] font-semibold leading-[0.9] tracking-[-0.03em] text-ink";
  return (
    <div
      role="timer"
      aria-label={spoken(parts)}
      className="flex w-[18.75em] select-none flex-col items-center whitespace-nowrap"
    >
      {/* The same lockup as the horizon's: T and minus tight against the days, on one baseline. */}
      <div aria-hidden="true" className="flex items-baseline text-[6.3em] leading-[0.82] text-ink">
        <span className="-mr-[0.01em] font-display text-[1.02em] font-semibold italic leading-none">T</span>
        <span className="ml-[0.03em] mr-[0.07em] inline-block -translate-y-[0.07em] font-sans font-semibold">
          {parts.plus ? "+" : "\u2212"}
        </span>
        <span className="value font-sans font-semibold tracking-[-0.045em]">{parts.days}</span>
        <span className="ml-[0.07em] inline-block -translate-y-[1.75em] font-mono text-[max(15px,0.25em)] font-medium leading-none text-[#A9ACF0]">
          d
        </span>
      </div>
      <div aria-hidden="true" className="mt-[1.1em] flex items-start gap-[1em]">
        <span className="inline-flex items-start">
          <span className={numeral}>{parts.hours}</span>
          <span className={unit}>h</span>
        </span>
        <span className="inline-flex items-start">
          <span className={numeral}>{parts.minutes}</span>
          <span className={unit}>m</span>
        </span>
        <span className="inline-flex items-start">
          <span className={numeral.replace("text-ink", "text-ice")}>{parts.seconds}</span>
          <span className={unit}>s</span>
        </span>
      </div>
      <p className={`mt-[1em] font-sans leading-none text-mute ${small}`}>
        {parts.plus ? "Live on the App Store" : `Launches midnight ET, ${LAUNCH_DATE_LONG}`}
      </p>
    </div>
  );
}

/** One line for the header once the scene's own clocks have scrolled away. */
export function HeaderClock({ parts }: { parts: ClockParts }) {
  return (
    <span
      role="timer"
      aria-label={spoken(parts)}
      className="value inline-flex items-baseline gap-[0.45em] whitespace-nowrap font-mono text-[12px] font-medium text-soft sm:text-[13px]"
    >
      <span aria-hidden="true">
        {parts.plus ? "T+" : "T−"}
        {parts.days}
        <span className="text-mute">d</span>
      </span>
      <span aria-hidden="true">
        {parts.hours}
        <span className="text-mute">h</span>
      </span>
      <span aria-hidden="true">
        {parts.minutes}
        <span className="text-mute">m</span>
      </span>
      <span aria-hidden="true">
        {parts.seconds}
        <span className="text-mute">s</span>
      </span>
    </span>
  );
}
