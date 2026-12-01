import { ThroughDate } from "@/components/planning/through-date";
import { RouteOverview } from "@/components/planning/route-overview";
import { HeroSection } from "@/components/hero/hero-section";
import { FlyTonightCard } from "@/components/planning/fly-tonight-card";
import { PreDepartureChecklist } from "@/components/planning/pre-departure-checklist";
import { MobileQuickNav } from "@/components/ui/mobile-quick-nav";
import { TripChecksTimeline } from "@/components/planning/trip-checks-timeline";
import { PlanningShortlistSection } from "@/components/planning/planning-shortlist-section";
import { LiveWeatherPage } from "@/components/weather/live-weather-provider";
import { TripWeatherOutlook } from "@/components/weather/trip-weather-outlook";
import { TripWebMcp } from "@/components/webmcp/trip-web-mcp";
import { PhaseNav } from "@/components/phases/phase-nav";
import { PhasePanel } from "@/components/phases/phase-panel";
import { PHASES, TRIP_DATA, BOOKINGS, LIVE_CHECKS, PLANNING_SHORTLIST } from "@/lib/tripData";
import type { DayPlan } from "@/lib/tripData";
import type { LatLng } from "@/lib/routing-service";
import { readGpxTrackData } from "@/lib/gpx-server";
import { assertStaticRoutesCurrent, getStaticPhaseRoutes } from "@/lib/static-routes";
import { HOME_SECTION_IDS } from "@/lib/home-anchors";
import { TripProgressControl } from "@/components/planning/trip-progress";

export default async function Home() {
  assertStaticRoutesCurrent();

  const phaseRoutes = await Promise.all(
    PHASES.map(async (phase) => {
      const staticPhase = getStaticPhaseRoutes(phase.id);

      if (!staticPhase) {
        throw new Error(`Missing static route group for phase: ${phase.id}`);
      }

      const drivingRoutes = staticPhase.drivingRoutes;

      const hikeResults = await Promise.all(
        phase.hikes.map(async (hike) => {
          if (hike.gpxStatus === "reference") {
            return { hike, coords: [] satisfies LatLng[] };
          }

          const filename = hike.gpxFile.replace("/gpx/", "");
          const track = await readGpxTrackData(filename);

          return {
            hike: {
              ...hike,
              distanceKm: track.distanceKm || hike.distanceKm,
              elevationGainM: track.elevationGainM || hike.elevationGainM,
              elevationProfile: track.elevationProfile.length
                ? track.elevationProfile
                : hike.elevationProfile,
            },
            coords: track.coords,
          };
        }),
      );

      const hikingRoutes = Object.fromEntries(
        hikeResults.map(({ hike, coords }) => [hike.id, coords] satisfies HikingRouteEntry),
      );

      const hikes = hikeResults.map(({ hike }) => hike);

      return { phase: { ...phase, hikes }, drivingRoutes, hikingRoutes };
    }),
  );

  const panels = phaseRoutes.map(({ phase, drivingRoutes, hikingRoutes }) => (
    <PhasePanel
      key={phase.id}
      phase={phase}
      drivingRoutes={drivingRoutes}
      hikingRoutes={hikingRoutes}
    />
  ));

  // Chronological across all phases — phases are defined in trip order
  const allDays: DayPlan[] = phaseRoutes.flatMap(({ phase }) => phase.days);

  return (
    <LiveWeatherPage staticDays={allDays}>
      <TripWebMcp
        trip={{
          title: TRIP_DATA.title,
          subtitle: TRIP_DATA.subtitle,
          dates: TRIP_DATA.dates,
          totalDays: TRIP_DATA.totalDays,
          travelers: TRIP_DATA.travelers,
        }}
        phases={PHASES.map(({ id, title, dates, subtitle }) => ({ id, title, dates, subtitle }))}
        days={allDays}
        bookings={BOOKINGS}
        liveChecks={LIVE_CHECKS}
      />

      <HeroSection />
      <div className="mx-auto max-w-6xl px-6">
        <TripProgressControl />
      </div>

      {/* Departure-eve action card — above the map so fly-tonight info is reachable */}
      <FlyTonightCard />

      <RouteOverview />

      <TripWeatherOutlook />

      <section
        id={HOME_SECTION_IDS.itinerary}
        className="mx-auto max-w-6xl scroll-mbs-20 px-6 pbe-20"
      >
        <div className="mbe-8 flex items-center gap-3">
          <div className="h-px w-8 bg-amber/60" />
          <span className="text-sm font-medium tracking-hero text-amber uppercase">
            The Itinerary
          </span>
        </div>
        <PhaseNav panels={panels} />
      </section>

      {/* Booking status — unbooked items first so the Sep 7 train can't be missed */}
      <section
        id={HOME_SECTION_IDS.bookingStatus}
        className="mx-auto max-w-6xl scroll-mbs-20 px-6 pbe-16"
      >
        <div className="mbe-6 flex items-center gap-3">
          <div className="h-px w-8 bg-amber/60" />
          <span className="text-sm font-medium tracking-hero text-amber uppercase">
            Booking Status
          </span>
        </div>
        <div className="grid max-w-2xl gap-y-2">
          {BOOKINGS.filter((b) => !b.booked).map((b) => (
            <ThroughDate key={b.item} date={b.endDate ?? "9999-12-31"}>
              <div
                key={b.item}
                className="flex items-start gap-3 rounded-lg border border-s-4 border-amber/40 border-s-amber bg-amber/5 p-3 text-base"
              >
                <span className="mbs-0.5 shrink-0 text-base text-amber/60">○</span>
                <div className="min-w-0 flex-1">
                  <div className="leading-snug text-cream">{b.item}</div>
                  {(Boolean(b.note) || Boolean(b.deadline)) && (
                    <div className="mbs-1 flex flex-wrap gap-3">
                      {b.deadline && (
                        <span className="text-sm font-medium text-amber/80">⏰ {b.deadline}</span>
                      )}
                      {b.note && <span className="text-sm text-cream-muted/50">{b.note}</span>}
                    </div>
                  )}
                  {b.actionUrl && b.actionLabel && (
                    <a
                      href={b.actionUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mbs-2 inline-flex min-h-touch-roomy items-center justify-center rounded-lg bg-amber px-4 py-2 text-sm font-semibold text-dark-surface transition-colors hover:bg-cream"
                    >
                      {b.actionLabel}
                    </a>
                  )}
                </div>
              </div>
            </ThroughDate>
          ))}
          <details className="rounded-lg border border-forest-green/25 bg-dark-card px-4 py-3">
            <summary className="flex min-h-touch cursor-pointer list-none items-center text-base text-cream-muted">
              {BOOKINGS.filter((b) => b.booked).length} of {BOOKINGS.length} booked ✓ — show all
            </summary>
            <div className="mbs-2 grid gap-y-2 border-bs border-forest-green/20 pbs-3">
              {BOOKINGS.filter((b) => b.booked).map((b) => (
                <div key={b.item} className="flex items-start gap-3 text-base">
                  <span className="mbs-0.5 shrink-0 text-base text-emerald-500">✓</span>
                  <div className="min-w-0 flex-1">
                    <div className="leading-snug text-cream-muted">{b.item}</div>
                    {(Boolean(b.note) || Boolean(b.deadline)) && (
                      <div className="mbs-1 flex flex-wrap gap-3">
                        {b.deadline && (
                          <span className="text-sm font-medium text-amber/80">⏰ {b.deadline}</span>
                        )}
                        {b.note && <span className="text-sm text-cream-muted/50">{b.note}</span>}
                      </div>
                    )}
                    {b.actionUrl && b.actionLabel && (
                      <a
                        href={b.actionUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mbs-2 inline-flex min-h-touch items-center text-sm text-amber underline decoration-amber/40 underline-offset-4 transition-colors hover:text-cream"
                      >
                        {b.actionLabel}
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </details>
        </div>
      </section>

      <section
        id={HOME_SECTION_IDS.liveChecks}
        className="mx-auto max-w-6xl scroll-mbs-20 px-6 pbe-16"
      >
        <div className="mbe-6 flex items-center gap-3">
          <div className="h-px w-8 bg-amber/60" />
          <span className="text-sm font-medium tracking-hero text-amber uppercase">
            Deadlines & Live Checks
          </span>
        </div>
        <p className="mbe-6 max-w-3xl text-base leading-relaxed text-cream-muted">
          Check the remaining access, transport and departure details here. Past checks follow the
          “Show past days” control, so today’s decisions stay easy to find.
        </p>
        <TripChecksTimeline items={LIVE_CHECKS} />
      </section>

      <PlanningShortlistSection items={PLANNING_SHORTLIST} />

      {/* Pre-departure checklist — interactive with tonight-only filter */}
      <ThroughDate date="2026-09-04">
        <section
          id={HOME_SECTION_IDS.checklist}
          className="mx-auto max-w-6xl scroll-mbs-20 px-6 pbe-20"
        >
          <div className="mbe-6 flex items-center gap-3">
            <div className="h-px w-8 bg-amber/60" />
            <span className="text-sm font-medium tracking-hero text-amber uppercase">
              Pre-Departure Checklist
            </span>
          </div>
          <div className="max-w-3xl">
            <PreDepartureChecklist items={TRIP_DATA.checklist} />
          </div>
        </section>
      </ThroughDate>

      <footer className="border-bs border-forest-green/20 px-6 py-8 pbe-24 text-center text-xs text-cream-muted/40 md:pbe-8">
        Austria Expedition 2026 · Updated Sept 12, 2026 · Emergency in Austria: 112 (general) / 140
        (mountain rescue)
      </footer>
      <MobileQuickNav />
    </LiveWeatherPage>
  );
}

type HikingRouteEntry = [string, LatLng[]];
