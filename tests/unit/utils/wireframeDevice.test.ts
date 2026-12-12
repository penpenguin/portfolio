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
    paths.forEach(({ points }, i) =>
      expect(points.length).toBe(curves[i].points.length)
    );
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
          'at ' + ms + 'ms'
        ).toBe(true);
      }
    }
  );
});
