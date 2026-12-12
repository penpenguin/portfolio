import { describe, expect, it } from 'vitest';
import {
  createJellyfish,
  swimPeriodMs,
} from '../../../src/utils/moonJellyfish';
import { projectDevice } from '../../../src/utils/wireframeDevice';

describe('moon jellyfish projection', () => {
  it('draws smooth connected curves with fixed line weights and a stronger near rim', () => {
    const { curves } = createJellyfish(0);
    const paths = projectDevice(0, 267, 258);
    expect(paths).toHaveLength(curves.length);
    expect(new Set(paths.map((p) => p.width))).toEqual(
      new Set([1.1, 0.8, 0.5])
    );
    const rim = paths.filter((_, i) => curves[i].part === 'rim');
    expect(rim[0].points.at(-1)).toBe(rim[1].points[0]);
    const front = rim[3],
      rear = rim[rim.length - 4];
    expect(front.opacity).toBeGreaterThan(rear.opacity);
    expect(front.points[0].y).toBeGreaterThan(rear.points.at(-1)!.y);
    for (const [i, { points }] of paths.entries()) {
      expect(points).toHaveLength(curves[i].points.length);
    }
  });

  it('loops after four different strokes and never refits while the bell closes', () => {
    const open = projectDevice(0, 267, 258);
    expect(projectDevice(swimPeriodMs, 267, 258)).toEqual(open);
    expect(projectDevice(3000, 267, 258)).not.toEqual(open);
    const span = (paths: typeof open) => {
      const xs = paths.flatMap((p) => p.points.map((q) => q.x));
      return Math.max(...xs) - Math.min(...xs);
    };
    expect(span(open)).toBeGreaterThan(0.77 * 258);
    expect(span(projectDevice(800, 267, 258))).toBeLessThan(0.92 * span(open));
  });

  it.each([
    [267, 258],
    [223, 258],
    [914, 238],
    [726, 238],
    [348, 238],
    [278, 238],
  ])(
    'keeps every stroke inside a %i × %i stage throughout the swim',
    (width, height) => {
      for (let ms = 0; ms < swimPeriodMs; ms += 50) {
        const paths = projectDevice(ms, width, height);
        expect(
          paths.every(
            (p) =>
              p.opacity > 0 &&
              p.opacity <= 1 &&
              p.points.every(
                ({ x, y }) =>
                  Math.min(x, width - x, y, height - y) >= p.width / 2
              )
          ),
          `at ${ms}ms`
        ).toBe(true);
      }
    }
  );

  it('keeps fine radial lines inside the upper silhouette even at the steepest viewing angle', () => {
    for (const ms of [0, 800, 3000, 3800, 9000]) {
      const { curves } = createJellyfish(ms);
      const paths = projectDevice(ms, 267, 258);
      const top = (kind: 'outline' | 'detail') =>
        Math.min(
          ...paths.flatMap(({ points }, i) =>
            curves[i].kind === kind ? points.map((p) => p.y) : []
          )
        );
      expect(top('outline')).toBeLessThanOrEqual(top('detail') + 0.35);
    }
  });

  it('moves continuously across the pulse and drift boundaries, including trailing tips', () => {
    for (const ms of [800, 1200, 2200, 3000, swimPeriodMs]) {
      const last = projectDevice(ms - 1, 267, 258);
      const next = projectDevice(ms, 267, 258);
      expect(
        last.every(
          ({ points, opacity }, i) =>
            Math.abs(opacity - next[i].opacity) < 0.001 &&
            points.every(
              ({ x, y }, j) =>
                Math.hypot(x - next[i].points[j].x, y - next[i].points[j].y) <
                0.25
            )
        )
      ).toBe(true);
    }
  });
});
