import { expect, it } from "vitest";
import { visibleRouteArrows } from "@/lib/route-arrows";

const EVERYWHERE = {
  min: { x: -Infinity, y: -Infinity },
  max: { x: Infinity, y: Infinity },
};

const tips = (arrows: ReturnType<typeof visibleRouteArrows>) => arrows.map(([, tip]) => tip);

// Catches restarting the spacing at each vertex, which bunches arrows on detailed routes.
it("spaces arrows evenly along the whole route across vertices", () => {
  const route = [
    { x: 0, y: 0 },
    { x: 150, y: 0 },
    { x: 150, y: 150 },
  ];

  expect(tips(visibleRouteArrows(route, { size: 8, frequency: 100, bounds: EVERYWHERE }))).toEqual([
    { x: 100, y: 0 },
    { x: 150, y: 50 },
    { x: 150, y: 150 },
  ]);
});

// Catches arrows drawn backwards: the wings must trail the tip in the direction of travel.
it("points arrows along the direction of travel", () => {
  const [[left, tip, right]] = visibleRouteArrows(
    [
      { x: 100, y: 0 },
      { x: 0, y: 0 },
    ],
    { size: 10, frequency: 100, bounds: EVERYWHERE },
  );

  expect(tip).toEqual({ x: 0, y: 0 });
  // A 50 degree yawn puts each 10px wing 25 degrees off the line.
  const back = 10 * Math.cos((25 * Math.PI) / 180);
  expect(left.x).toBeCloseTo(back);
  expect(right.x).toBeCloseTo(back);
  expect(left.y).toBeCloseTo(-right.y);
});

// Catches building offscreen arrows (the zoomed-in freeze) and arrows that slide when panning.
it("builds only the arrows in view, at the positions they have on the full route", () => {
  // Powers of two keep the expected positions exact: 524,288 is the 4,096th 128px step.
  const route = [
    { x: 0, y: 0 },
    { x: 1_048_576, y: 0 },
  ];

  const bounds = { min: { x: 524_200, y: -50 }, max: { x: 524_600, y: 50 } };

  expect(tips(visibleRouteArrows(route, { size: 8, frequency: 128, bounds }))).toEqual([
    { x: 524_288, y: 0 },
    { x: 524_416, y: 0 },
    { x: 524_544, y: 0 },
  ]);
});

it("omits arrows on a route shorter than the arrow spacing", () => {
  const route = [
    { x: 0, y: 0 },
    { x: 99, y: 0 },
  ];

  expect(visibleRouteArrows(route, { size: 8, frequency: 100, bounds: EVERYWHERE })).toEqual([]);
});
