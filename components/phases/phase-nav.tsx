"use client";

import { startTransition, useState, type KeyboardEvent } from "react";
import { TRIP_DATA } from "@/lib/tripData";
import { useTripProgress } from "@/components/planning/trip-progress-context";

interface PhaseNavProps {
  panels: React.ReactNode[];
}

export function PhaseNav({ panels }: PhaseNavProps) {
  const phases = TRIP_DATA.phases;
  const { today, showPast } = useTripProgress();

  const visiblePhases = phases
    .map((phase, index) => ({ phase, index }))
    .filter(({ phase }) => showPast || phase.days.some((day) => day.isoDate >= today));

  const currentIndex = phases.findIndex((phase) => phase.days.some((day) => day.isoDate === today));
  const [selection, setSelection] = useState<PhaseSelection | null>(null);
  const selectedIndex = selection?.date === today ? selection.index : null;

  const activeIndex =
    selectedIndex !== null && visiblePhases.some(({ index }) => index === selectedIndex)
      ? selectedIndex
      : currentIndex >= 0
        ? currentIndex
        : (visiblePhases[0]?.index ?? -1);

  const activePanel = panels[activeIndex] ?? null;

  function moveTab(event: KeyboardEvent<HTMLButtonElement>, position: number) {
    const count = visiblePhases.length;
    let destination: number;

    switch (event.key) {
      case "ArrowLeft":
        destination = (position + count - 1) % count;
        break;
      case "ArrowRight":
        destination = (position + 1) % count;
        break;
      case "Home":
        destination = 0;
        break;
      case "End":
        destination = count - 1;
        break;
      default:
        return;
    }

    const next = visiblePhases[destination];
    event.preventDefault();
    document.querySelector<HTMLButtonElement>(`#phase-tab-${next.phase.id}`)?.focus();
    startTransition(() => setSelection({ index: next.index, date: today }));
  }

  return (
    <div>
      {currentIndex >= 0 && activeIndex !== currentIndex && (
        <button
          type="button"
          onClick={() => setSelection(null)}
          className="mbe-3 min-h-touch rounded-lg border border-amber/40 px-4 text-sm text-amber"
        >
          Back to today · {phases[currentIndex].title}
        </button>
      )}
      {/* Tab bar */}
      <div
        role="tablist"
        aria-label="Trip phases"
        className="mbe-8 flex gap-1 overflow-x-auto border-be border-forest-green/30 pbe-1"
      >
        {visiblePhases.map(({ phase, index: i }, position) => {
          const isActive = i === activeIndex;

          return (
            <button
              type="button"
              key={phase.id}
              role="tab"
              id={`phase-tab-${phase.id}`}
              aria-selected={isActive}
              aria-controls="phase-panel"
              aria-label={`${phase.title} · ${phase.dates}`}
              tabIndex={isActive ? 0 : -1}
              onKeyDown={(event) => moveTab(event, position)}
              onClick={() => {
                if (i === activeIndex) {
                  return;
                }

                startTransition(() => setSelection({ index: i, date: today }));
              }}
              className={`-mbe-px flex min-h-touch items-center gap-2 rounded-t border-be-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors duration-200 ${
                isActive
                  ? "border-amber bg-amber/5 text-amber"
                  : "border-transparent text-cream-muted hover:border-forest-green/50 hover:text-cream"
              }`}
            >
              <span>{phase.emoji}</span>
              <span className="hidden sm:inline">{phase.title}</span>
              <span className="sm:hidden">{phase.title.split(" ")[0]}</span>
              <span
                className={`hidden text-sm md:inline ${isActive ? "text-amber/70" : "text-cream-muted/50"}`}
              >
                {phase.dates}
              </span>
            </button>
          );
        })}
      </div>

      {activePanel && (
        <div
          key={phases[activeIndex].id}
          id="phase-panel"
          role="tabpanel"
          aria-labelledby={`phase-tab-${phases[activeIndex].id}`}
          tabIndex={0}
        >
          {activePanel}
        </div>
      )}
      {!visiblePhases.length && (
        <p className="text-cream-muted">
          The trip is complete. Use “Show past days” to browse the itinerary.
        </p>
      )}
    </div>
  );
}

type PhaseSelection = { index: number; date: string };
