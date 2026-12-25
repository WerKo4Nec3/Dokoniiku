"use client";

import { useCallback, useEffect, useRef } from "react";

export type Stage =
  | "landing"
  | "mode"
  | "direction"
  | "prefecture"
  | "shuffle"
  | "loading"
  | "result";

// What a history entry can stand for; the loading screen already belongs to
// the result it leads to.
export type StageStep = Exclude<Stage, "loading">;

const KEY = "tabiStages";
type Trail = { visit: string; steps: StageStep[] };

function readSteps(visit: string): StageStep[] | null {
  const trail = (window.history.state as { [KEY]?: Trail } | null)?.[KEY];
  return trail?.visit === visit && trail.steps.length ? trail.steps : null;
}

function writeSteps(how: "pushState" | "replaceState", trail: Trail) {
  // Next.js keeps its own router state in there; carry it along.
  window.history[how]({ ...window.history.state, [KEY]: trail }, "");
}

// Gives every step of the flow its own browser history entry, so the phone's
// back button returns to the previous step. `onBack` shows the asked step and
// says whether it could (its data may be gone).
//
// Returns a function to call right before entering the flow from another page
// (a quest, a saved trip): that step then replaces the start screen, and
// "back" leads to the page the traveller came from.
export function useStageHistory(stage: Stage, onBack: (step: StageStep) => boolean) {
  const step: StageStep = stage === "loading" ? "result" : stage;
  // Entries left by an earlier visit to the page have no data behind them.
  const visit = useRef("");
  const wanted = useRef(step);
  const replaceNext = useRef(false);
  // A history.go() of our own is under way.
  const travelling = useRef(false);
  const handler = useRef(onBack);

  const sync = useCallback(() => {
    if (travelling.current) return;
    const target = wanted.current;
    const steps = readSteps(visit.current) ?? ["landing" as const];
    const top = steps.length - 1;
    if (steps[top] === target) return;
    const trail = (next: StageStep[]): Trail => ({ visit: visit.current, steps: next });
    if (replaceNext.current) {
      replaceNext.current = false;
      writeSteps("replaceState", trail([target]));
      return;
    }
    const earlier = steps.lastIndexOf(target);
    if (earlier >= 0) {
      travelling.current = true;
      window.history.go(earlier - top);
    } else if (target === "landing") {
      writeSteps("replaceState", trail(["landing"]));
    } else {
      writeSteps("pushState", trail([...steps, target]));
    }
  }, []);

  useEffect(() => {
    handler.current = onBack;
  });

  useEffect(() => {
    visit.current = Math.random().toString(36).slice(2);
    writeSteps("replaceState", { visit: visit.current, steps: [wanted.current] });

    function onPopState() {
      // On the way to another page: not ours to handle.
      if (window.location.pathname !== "/") return;
      if (travelling.current) {
        travelling.current = false;
        sync();
        return;
      }
      const trail = (window.history.state as { [KEY]?: Trail } | null)?.[KEY];
      const steps = trail?.steps ?? ["landing" as const];
      const target = steps[steps.length - 1];
      const current = !trail || trail.visit === visit.current;
      if (current && handler.current(target)) return;
      // Nothing to show there any more: on to where that visit began.
      handler.current("landing");
      if (steps.length > 1) {
        travelling.current = true;
        window.history.go(1 - steps.length);
      }
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [sync]);

  useEffect(() => {
    wanted.current = step;
    sync();
  }, [step, sync]);

  return useCallback(() => {
    replaceNext.current = true;
  }, []);
}
