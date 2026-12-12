import { createJellyfish, swimPeriodMs, type Point3 } from './moonJellyfish';

const styles = {
  outline: { width: 1.1, back: 0.58, front: 0.88 },
  component: { width: 0.8, back: 0.3, front: 0.56 },
  detail: { width: 0.5, back: 0.14, front: 0.28 },
};
const maxStroke = styles.outline.width;
const frame = 232;

export function projectDevice(timeMs: number, width: number, height: number) {
  const { curves, lift, drift } = createJellyfish(timeMs % swimPeriodMs);
  // A fixed side view with just enough elevation to see both edges of the bell.
  const pitch = 0.21 + 0.045 * Math.sin(drift);
  const tilt = -0.14 - 0.1 * Math.cos(drift);
  const sinPitch = Math.sin(pitch),
    cosPitch = Math.cos(pitch);
  const sinTilt = Math.sin(tilt),
    cosTilt = Math.cos(tilt);
  const scale = Math.max(0, Math.min(width, height) - maxStroke) / frame;
  const centerX = width / 2 + scale * 6 * Math.sin(drift);
  const centerY = height / 2 - scale * (10 + lift);

  const cache = new Map<Point3, { x: number; y: number; depth: number }>();
  function project(point: Point3) {
    const previous = cache.get(point);
    if (previous) return previous;
    const [x, y, z] = point;
    const vertical = y * cosPitch + z * sinPitch;
    const result = {
      x: centerX + scale * (x * cosTilt - vertical * sinTilt),
      y: centerY + scale * (x * sinTilt + vertical * cosTilt),
      depth: z * cosPitch - y * sinPitch,
    };
    cache.set(point, result);
    return result;
  }
  return curves.map((curve) => {
    const points = curve.points.map(project);
    const { width, back, front } = styles[curve.kind];
    const depth = points.reduce((sum, p) => sum + p.depth, 0) / points.length;
    const weight = Math.min(1, Math.max(0, (depth + 100) / 200));
    return { points, width, opacity: back + (front - back) * weight };
  });
}

export const deviceDescription = 'ミズクラゲの3D線画';

export function createDeviceSvgProjection() {
  const inset = maxStroke / 2;
  return {
    viewBox: { x: inset, y: inset, width: frame, height: frame },
    inset,
    paths: projectDevice(0, frame + maxStroke, frame + maxStroke),
  };
}
