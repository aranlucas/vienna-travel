export type PixelPoint = { x: number; y: number };

export type PixelBounds = { min: PixelPoint; max: PixelPoint };

export type RouteArrow = [PixelPoint, PixelPoint, PixelPoint];

type RouteArrowOptions = {
  /** Wing length in pixels. */
  size: number;
  /** Approximate distance between arrows in pixels; rounded to space them evenly. */
  frequency: number;
  /** Only arrows whose tip is inside these bounds are built. */
  bounds: PixelBounds;
};

/** Angle between the two wings. */
const YAWN_RADIANS = (50 * Math.PI) / 180;

/**
 * Build the direction arrows visible in `bounds` for a projected route.
 *
 * Route length in pixels doubles with every zoom level, so the total number of arrows does too.
 * Walking the line once and skipping offscreen segments keeps the work proportional to the route's
 * vertices plus the visible arrows.
 */
export function visibleRouteArrows(
  points: PixelPoint[],
  { size, frequency, bounds }: RouteArrowOptions,
): RouteArrow[] {
  const lengths = points
    .slice(1)
    .map((point, index) => Math.hypot(point.x - points[index].x, point.y - points[index].y));

  const totalLength = lengths.reduce((sum, length) => sum + length, 0);
  const count = Math.floor(totalLength / frequency);

  if (count === 0) {
    return [];
  }

  const spacing = totalLength / count;
  const arrows: RouteArrow[] = [];
  let segmentStart = 0;
  let next = 1;

  for (const [index, length] of lengths.entries()) {
    const from = points[index];
    const to = points[index + 1];
    const segmentEnd = segmentStart + length;

    // Rounding can leave the final arrow a hair past the summed length.
    const last =
      index === lengths.length - 1 ? count : Math.min(count, Math.floor(segmentEnd / spacing));

    if (last >= next && segmentIntersects(from, to, bounds)) {
      const backward = Math.atan2(from.y - to.y, from.x - to.x);

      for (let arrow = next; arrow <= last; arrow++) {
        const ratio = length === 0 ? 1 : Math.min(1, (arrow * spacing - segmentStart) / length);

        const tip = {
          x: from.x + (to.x - from.x) * ratio,
          y: from.y + (to.y - from.y) * ratio,
        };

        if (contains(bounds, tip)) {
          arrows.push([
            wing(tip, backward - YAWN_RADIANS / 2, size),
            tip,
            wing(tip, backward + YAWN_RADIANS / 2, size),
          ]);
        }
      }
    }

    next = Math.max(next, last + 1);
    segmentStart = segmentEnd;
  }

  return arrows;
}

function wing(tip: PixelPoint, angle: number, size: number): PixelPoint {
  return { x: tip.x + Math.cos(angle) * size, y: tip.y + Math.sin(angle) * size };
}

function contains({ min, max }: PixelBounds, { x, y }: PixelPoint): boolean {
  return x >= min.x && x <= max.x && y >= min.y && y <= max.y;
}

/** Cheap bounding-box test; `contains` makes the exact decision per arrow. */
function segmentIntersects(from: PixelPoint, to: PixelPoint, { min, max }: PixelBounds): boolean {
  return (
    Math.max(from.x, to.x) >= min.x &&
    Math.min(from.x, to.x) <= max.x &&
    Math.max(from.y, to.y) >= min.y &&
    Math.min(from.y, to.y) <= max.y
  );
}
