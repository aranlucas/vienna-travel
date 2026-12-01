import { ThroughDate } from "@/components/planning/through-date";
import { HeroMap } from "@/components/map/map-loader";
import { CopyAddressButton } from "@/components/ui/copy-address-button";
import { TripCountdown } from "@/components/planning/trip-countdown";
import { CONFIRMED_STAYS } from "@/lib/confirmedStays";
import { buildGoogleMapsUrl } from "@/lib/map-links";
import { getOutboundToVie } from "@/lib/data/transport";
import { VIENNA_AIRPORT } from "@/lib/data/trip";
import { STATIC_ROUTES } from "@/lib/static-routes";
import { TRIP_DATA } from "@/lib/tripData";

const outbound = getOutboundToVie();

export function RouteOverview() {
  return (
    <section className="mx-auto max-w-6xl px-6 pbe-12">
      <div className="mbe-4 flex items-center gap-3">
        <div className="h-px w-8 bg-amber/60" />
        <span className="text-sm font-medium tracking-hero text-amber uppercase">
          Full Route Overview
        </span>
      </div>
      <div className="h-map-mobile w-full overflow-hidden rounded-xl border border-forest-green/30 shadow-2xl shadow-black/40 md:h-map-desktop">
        <HeroMap
          driveCoords={STATIC_ROUTES.heroDriveCoords}
          trainRoutes={STATIC_ROUTES.heroTrainRoutes}
        />
      </div>
      <p className="mbs-2 text-center text-sm text-cream-muted/50">
        {TRIP_DATA.phases.length} phases · {TRIP_DATA.totalDays} days
      </p>
      <ThroughDate date="2026-09-04">
        <div className="mx-auto mbs-4 max-w-xl">
          <TripCountdown
            label="Until flight departure from SEA (Sept 4, 2026 · 6:50 PM PT — inside SEA by 3:50 PM PT)"
            targetIso="2026-09-04T18:50:00-07:00"
          />
        </div>
      </ThroughDate>
      <div className="mbs-6 grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-4">
        <ThroughDate date="2026-09-05">
          <div className="scroll-mbs-20 rounded-lg border border-slate-blue/25 bg-dark-card px-4 py-3 text-sm">
            <div className="text-caption-small font-medium tracking-eyebrow-wide text-amber/80 uppercase">
              Flight · {outbound.first.flightNumber}
            </div>
            <div className="mbs-1 font-medium text-cream">
              {outbound.first.from} → {outbound.last.to}
            </div>
            <div className="mbs-1 leading-relaxed text-cream-muted/70">{outbound.via}</div>
            <div className="mbs-2 grid gap-y-1 text-cream-muted/80">
              <div>Out: {outbound.departureStamp}</div>
              <div>In: {outbound.arrivalStamp}</div>
            </div>
            <div className="mbs-3 grid grid-cols-1 gap-2">
              <a
                href="https://www.lufthansa.com/us/en/check-in"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-touch-roomy items-center justify-center rounded-lg bg-amber px-4 py-2 text-sm font-semibold text-dark-surface transition-colors hover:bg-cream"
              >
                Check in with Lufthansa
              </a>
              <a
                href="https://www.flysea.com/travelers/security-line-waits"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-touch items-center justify-center rounded-lg border border-amber/35 px-4 py-2 text-sm font-medium text-amber transition-colors hover:text-cream"
              >
                SEA checkpoint waits
              </a>
            </div>
            <a
              href={buildGoogleMapsUrl("Vienna Airport", VIENNA_AIRPORT)}
              target="_blank"
              rel="noreferrer"
              className="mbs-2 inline-flex min-h-touch items-center text-amber transition-colors hover:text-cream"
            >
              Open Vienna Airport in Google Maps
            </a>
          </div>
        </ThroughDate>
        {CONFIRMED_STAYS.map((stay) => (
          <ThroughDate key={stay.id} date={stay.checkOut.isoDate}>
            <details
              key={stay.id}
              className="min-w-0 rounded-lg border border-forest-green/25 bg-dark-card px-4 py-3 text-sm"
            >
              <summary className="flex min-h-touch cursor-pointer list-none items-center gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-caption-small font-medium tracking-eyebrow-wide text-amber/80 uppercase">
                    {stay.phaseLabel}
                  </div>
                  <div className="mbs-0.5 leading-snug font-medium wrap-break-word text-cream">
                    {stay.propertyName} · {stay.nights}n
                  </div>
                </div>
                <a
                  href={buildGoogleMapsUrl(stay.propertyName, stay.coordinates)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-touch shrink-0 items-center rounded-lg border border-forest-green/40 px-3 text-amber transition-colors hover:text-cream"
                >
                  Maps
                </a>
              </summary>
              <div className="mbs-2 border-bs border-forest-green/20 pbs-2">
                <div className="leading-relaxed wrap-break-word text-cream-muted/70">
                  {stay.address}
                </div>
                <div className="mbs-1 text-cream-muted/80">
                  {stay.room} · {stay.guests}
                </div>
                <div className="mbs-2 grid gap-y-1 text-cream-muted/80">
                  <div>
                    In: {stay.checkIn.label} · {stay.checkIn.window}
                  </div>
                  <div>
                    Out: {stay.checkOut.label} · {stay.checkOut.window}
                  </div>
                </div>
                <div className="mbs-1">
                  <CopyAddressButton address={`${stay.propertyName}, ${stay.address}`} />
                </div>
              </div>
            </details>
          </ThroughDate>
        ))}
      </div>
    </section>
  );
}
