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
    expect(pose(3000).lip).toBeCloseTo(open.lip);
    expect(pose(3000).lift).toBeCloseTo(open.lift);
  });

  it('keeps opening through the last frames of a beat, then immediately contracts', () => {
    const radius = (ms: number) =>
      createJellyfish(ms).curves.find((curve) => curve.part === 'rim')!
        .points[0][0];
    const fps = 30;
    const closedFrame = 0.8 * fps;
    const openFrame = 3 * fps;
    const radiusAtFrame = (frame: number) => radius((frame * 1000) / fps);
    let previous = radiusAtFrame(closedFrame);
    for (let frame = closedFrame + 1; frame <= openFrame; frame++) {
      const current = radiusAtFrame(frame);
      expect(current, `rim radius at frame ${frame}`).toBeGreaterThan(previous);
      previous = current;
    }
    expect(radiusAtFrame(openFrame + 1)).toBeLessThan(previous);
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

  it('keeps the fine fringe irregular even when adjacent roots move together', () => {
    const tips = (ms: number) =>
      createJellyfish(ms)
        .curves.filter((c) => c.part === 'tentacle')
        .map(({ points }) => points.at(-1)![0] - points[0][0]);
    const start = tips(0);
    const velocities = tips(500).map((x, i) => x - start[i]);
    const differences = velocities
      .slice(1)
      .map((v, i) => Math.abs(v - velocities[i]));
    expect(differences.filter((d) => d > 0.6).length).toBeGreaterThan(
      differences.length / 3
    );
  });
  it('keeps the arms broad and folded, without separating the ridges from their roots', () => {
    const { curves } = createJellyfish(800);
    for (const { points } of curves.filter((c) => c.part === 'arm')) {
      const folds = curves.filter(
        (c) => c.part === 'fold' && c.points[0] === points[0]
      );
      expect(folds.length).toBeGreaterThan(2);
      const spread = folds.flatMap((f) =>
        f.points.map(([x, , z], i) =>
          Math.hypot(x - points[i][0], z - points[i][2])
        )
      );
      expect(Math.max(...spread)).toBeGreaterThan(10);
    }
  });

  it('joins the branching canals to the rim and traces a second continuous line just inside it', () => {
    const { curves } = createJellyfish(0);
    const rim = new Set(
      curves.filter((c) => c.part === 'rim').flatMap((c) => c.points)
    );
    for (const { points } of curves.filter((c) => c.part === 'canal')) {
      expect(rim.has(points.at(-1)!)).toBe(true);
    }
    const lip = curves.filter((c) => c.part === 'lip');
    expect(lip.length).toBeGreaterThan(0);
    for (const [i, { points }] of lip.entries()) {
      expect(points.at(-1)).toBe(lip[(i + 1) % lip.length].points[0]);
    }
  });
  it('connects every arm to the bell interior and keeps its base still relative to the bell between beats', () => {
    const armRoots = (ms: number) => {
      const { curves } = createJellyfish(ms);
      const loops = new Set(
        curves.filter((c) => c.part === 'loop').flatMap((c) => c.points)
      );
      return curves
        .filter((c) => c.part === 'arm')
        .map(({ points }) => {
          expect(loops.has(points[0])).toBe(true);
          return points[0];
        });
    };
    expect(armRoots(0)).toEqual(armRoots(3000));
  });

  it.each([0, 800])(
    'branches each radial canal again towards distinct rim points at %i ms',
    (ms) => {
      const { curves } = createJellyfish(ms);
      const canals = curves.filter((c) => c.part === 'canal');
      const branches = curves.filter((c) => c.part === 'branch');
      const rim = new Set(
        curves.filter((c) => c.part === 'rim').flatMap((c) => c.points)
      );
      expect(branches.length).toBe(2 * canals.length);
      for (const canal of canals) {
        const forks = branches.filter((c) =>
          canal.points.includes(c.points[0])
        );
        expect(forks).toHaveLength(2);
        expect(
          forks.every((c) => c.kind === 'detail' && rim.has(c.points.at(-1)!))
        ).toBe(true);
      }
      const ends = [...canals, ...branches].map((c) => c.points.at(-1));
      expect(new Set(ends).size).toBe(ends.length);
    }
  );

  it('alternates the longer fringe with finer, shorter tentacles around the entire rim', () => {
    const { curves } = createJellyfish(0);
    const roots = curves
      .filter((c) => c.part === 'rim')
      .flatMap((c) => c.points.slice(0, -1));
    const fringe = curves.filter((c) => c.part === 'tentacle');
    expect(fringe).toHaveLength(roots.length);
    for (const [index, { points, kind }] of fringe.entries()) {
      expect(points[0]).toBe(roots[index]);
      expect(kind).toBe(index % 2 === 0 ? 'component' : 'detail');
      if (index % 2 === 1)
        expect(points.at(-1)![1] - points[0][1]).toBeLessThan(16);
    }
  });

  it('layers fine pleats between the two edges of each twisting arm', () => {
    const { curves } = createJellyfish(1200);
    for (const { points } of curves.filter((c) => c.part === 'arm')) {
      const folds = curves.filter(
        (c) => c.part === 'fold' && c.points[0] === points[0]
      );
      expect(folds.filter((c) => c.kind === 'component')).toHaveLength(2);
      const pleats = folds.filter((c) => c.kind === 'detail');
      expect(pleats.length).toBeGreaterThanOrEqual(6);
      const midpoints = pleats.map((c) =>
        c.points[(points.length - 1) / 2].join(',')
      );
      expect(new Set(midpoints).size).toBe(pleats.length);
      for (const pleat of pleats)
        expect(pleat.points.at(-1)).toBe(points.at(-1));
    }
  });

  it.each([0, 800])(
    'traces light contours around the bell at different heights at %i ms',
    (ms) => {
      const { curves } = createJellyfish(ms);
      const meridians = curves.filter((c) => c.part === 'bell');
      const contours = curves.filter((c) => c.part === 'contour');
      const starts = contours.filter((c) =>
        meridians[0].points.includes(c.points[0])
      );
      expect(starts.length).toBeGreaterThanOrEqual(2);
      for (const start of starts) {
        let point = start.points[0];
        for (const meridian of meridians) {
          expect(meridian.points).toContain(point);
          const arc = contours.find((c) => c.points[0] === point)!;
          expect(arc.kind).toBe('detail');
          point = arc.points.at(-1)!;
        }
        expect(point).toBe(start.points[0]);
      }
    }
  );

  it('gives each of the four loops a lighter closed inner trace', () => {
    const { curves } = createJellyfish(800);
    const loops = curves.filter((c) => c.part === 'loop');
    const insets = curves.filter((c) => c.part === 'inset');
    expect(insets).toHaveLength(loops.length);
    for (const [i, inner] of insets.entries()) {
      expect(inner.points[0]).toBe(inner.points.at(-1));
      expect(inner.kind).toBe('detail');
      const span = (points: typeof inner.points) =>
        Math.hypot(
          ...points[0].map((v, k) => v - points[(points.length - 1) / 2][k])
        );
      expect(span(inner.points)).toBeLessThan(span(loops[i].points));
    }
  });
});
