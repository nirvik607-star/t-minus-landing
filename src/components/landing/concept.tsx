"use client";

import React, { useEffect, useLayoutEffect, useRef } from "react";
import { isWideStage } from "@/lib/scene/director";
import { sceneStage, setSceneEnergy } from "@/lib/scene/energy";

/**
 * How a drop works, in three statements read through the hole. No app
 * screens: the app's interface is still being finished, so the page shows
 * the idea and lets the ring act it out (it burns hardest at zero).
 */
const STATEMENTS: Array<{ id: string; line: React.ReactNode; body: string; energy: number }> = [
  {
    id: "countdown",
    line: "Every drop gets a countdown.",
    body: "Limited pieces from independent brands, each release on its own clock. You always know when.",
    energy: 0.12,
  },
  {
    id: "zero",
    line: (
      <>
        At <span className="text-ice">zero,</span> it opens.
      </>
    ),
    body: "The clock runs out and the drop is live. Then it counts up, so you can see how long it has been open.",
    energy: 1,
  },
  {
    id: "hold",
    line: "Your piece is held while you pay.",
    body: "Checkout puts it on a timer you can see, so it cannot sell out from under you.",
    energy: 0.35,
  },
];

interface ConceptProps {
  /** The section element, so the page can read scroll progress through it. */
  outerRef?: React.RefObject<HTMLElement | null>;
  /** False when the page is laid out statically, without the black hole. */
  scene: boolean;
  /** Called as each statement takes the middle of the screen. */
  onPart?: () => void;
}

export function Concept({ outerRef, scene, onPart }: ConceptProps) {
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);
  const onPartRef = useRef(onPart);
  onPartRef.current = onPart;

  // Wide screens: a full ring in the middle of the screen holds each
  // statement. At the ending it moves aside for the signup.
  useLayoutEffect(() => {
    if (!scene) return;
    const update = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (!isWideStage(w, h)) {
        sceneStage.on = false;
        return;
      }
      sceneStage.on = true;
      sceneStage.cx = w / 2;
      // A little below centre, so the ring clears the header.
      sceneStage.cy = h / 2 + 14;
      sceneStage.r = Math.min(h / 2 - 66, 0.3 * w, 470);
      sceneStage.endCx = 0;
      sceneStage.guardX = 0;
    };
    update();
    window.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("resize", update);
      sceneStage.on = false;
    };
  }, [scene]);

  // The ring answers whichever statement is in the middle of the screen.
  useEffect(() => {
    let raf = 0;
    let current = -1;
    const pick = () => {
      raf = 0;
      const mid = window.innerHeight / 2;
      let best = -1;
      let bestDist = window.innerHeight * 0.45;
      itemRefs.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const d = Math.abs((r.top + r.bottom) / 2 - mid);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });
      if (best !== current) {
        current = best;
        setSceneEnergy(best >= 0 ? STATEMENTS[best].energy : 0);
        if (best >= 0) onPartRef.current?.();
      }
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(pick);
    };
    pick();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      setSceneEnergy(0);
    };
  }, []);

  return (
    <section
      ref={(el) => {
        if (outerRef) outerRef.current = el;
      }}
      data-section="concept"
      aria-label="How a drop works"
      // With the scene on, the section starts under the end of the runway: it
      // is hidden there, and rises into the hole as the hole opens.
      className={`relative z-[1] mx-auto w-full max-w-[1360px] px-6 sm:px-10 ${
        scene ? "-mt-[25dvh]" : "py-10"
      }`}
    >
      <ol>
        {STATEMENTS.map((s, i) => (
          <li
            key={s.id}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            data-statement={s.id}
            className={`flex flex-col items-center justify-center text-center ${
              scene ? "min-h-[88dvh] lg:pt-[28px]" : "py-14"
            }`}
          >
            <h2 className="headline max-w-[11ch] text-[clamp(2.75rem,6vw,5.75rem)] leading-[0.96] text-ink">
              {s.line}
            </h2>
            <p className="mt-7 max-w-[28ch] text-[18px] leading-[1.5] text-soft lg:mt-8 lg:text-[21px]">
              {s.body}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
