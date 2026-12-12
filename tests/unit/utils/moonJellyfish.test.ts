import { describe, expect, it } from 'vitest';
import { createJellyfish } from '../../../src/utils/moonJellyfish';

describe('moon jellyfish', () => {
  it('has a shallow dome and a continuous scalloped rim in 3D', () => {
    const { curves } = createJellyfish(0);
    const rim = curves.filter((c) => c.part === 'rim');
    expect(rim.length).toBeGreaterThan(1);
    rim.forEach(({ points }, i) => {
      expect(points.at(-1)).toBe(rim[(i + 1) % rim.length].points[0]);
    });
    const dome = curves
      .filter((c) => c.part === 'bell')
      .flatMap((c) => c.points);
    const span = (points: typeof dome, axis: number) => {
      const values = points.map((p) => p[axis]);
      return Math.max(...values) - Math.min(...values);
    };
    expect(span(dome, 0)).toBeGreaterThan(span(dome, 1) * 2.5);
    const edge = rim.flatMap((c) => c.points);
    expect(span(edge, 2)).toBeCloseTo(span(edge, 0), 0);
    expect(span(edge, 1)).toBeGreaterThan(1);
  });

  it('places four loops inside the bell, four arms underneath and short tentacles on the rim', () => {
    const { curves } = createJellyfish(0);
    const rim = new Set(
      curves.filter((c) => c.part === 'rim').flatMap((c) => c.points)
    );
    const loops = curves.filter((c) => c.part === 'loop');
    expect(loops).toHaveLength(4);
    for (const { points } of loops) {
      expect(points[0]).toBe(points.at(-1));
      expect(points.every(([x, y, z]) => y < 0 && Math.hypot(x, z) < 55)).toBe(
        true
      );
    }
    const arms = curves.filter((c) => c.part === 'arm');
    expect(arms).toHaveLength(4);
    for (const { points } of arms) {
      expect(points[0][1]).toBeLessThan(0);
      expect(points.at(-1)![1]).toBeGreaterThan(65);
    }
    const tentacles = curves.filter((c) => c.part === 'tentacle');
    expect(tentacles.length).toBeGreaterThan(40);
    for (const { points } of tentacles) {
      expect(rim.has(points[0])).toBe(true);
      expect(points.at(-1)![1] - points[0][1]).toBeLessThan(28);
    }
  });

  it('branches fine canals from the dome and tapers each folded oral arm to a shared tip', () => {
    const { curves } = createJellyfish(0);
    const dome = new Set(
      curves.filter((c) => c.part === 'bell').flatMap((c) => c.points)
    );
    const canals = curves.filter((c) => c.part === 'canal');
    expect(canals.length).toBeGreaterThan(0);
    for (const { points } of canals) expect(dome.has(points[0])).toBe(true);
    const folds = curves.filter((c) => c.part === 'fold');
    for (const { points } of curves.filter((c) => c.part === 'arm')) {
      const sides = folds.filter(
        (c) => c.points[0] === points[0] && c.points.at(-1) === points.at(-1)
      );
      expect(sides.length).toBeGreaterThanOrEqual(2);
      expect(sides[0].points[16]).not.toEqual(sides[1].points[16]);
    }
  });

  it('contracts the rim more than the shoulders, then glides upward while reopening', () => {
    const pose = (ms: number) => {
      const { curves, lift } = createJellyfish(ms);
      const side = curves.find((c) => c.part === 'bell')!.points;
      return {
        lip: side.at(-1)![0],
        shoulder: side[16][0],
        height: side.at(-1)![1] - side[0][1],
        lift,
      };
    };
    const open = pose(0),
      closed = pose(800),
      gliding = pose(1200);
    expect(closed.lip).toBeLessThan(open.lip * 0.8);
    expect(closed.shoulder).toBeGreaterThan(open.shoulder * 0.85);
    expect(closed.height).toBeGreaterThan(open.height);
    expect(closed.lift).toBeGreaterThan(open.lift);
    expect(gliding.lift).toBeGreaterThan(closed.lift);
    expect(gliding.lip).toBeGreaterThan(closed.lip);
    expect(pose(2200).lip).toBeCloseTo(open.lip);
    expect(pose(3000).lift).toBeCloseTo(open.lift);
  });
  it('delays the arm tips and tentacle tips as the bell pushes forward', () => {
    for (const part of ['arm', 'tentacle']) {
      const reach = (ms: number) => {
        const { points } = createJellyfish(ms).curves.find(
          (c) => c.part === part
        )!;
        return points.at(-1)![1] - points[0][1];
      };
      expect(reach(800)).toBeGreaterThan(reach(0));
      expect(reach(1900)).toBeLessThan(reach(800));
    }
  });
});
