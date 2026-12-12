export type Point3 = readonly [number, number, number];
type Curve = {
  part:
    | 'silhouette'
    | 'rim'
    | 'lip'
    | 'bell'
    | 'loop'
    | 'arm'
    | 'tentacle'
    | 'fold'
    | 'canal';
  kind: 'outline' | 'component' | 'detail';
  points: Point3[];
};

const tau = 2 * Math.PI;
const sectors = 16;
const steps = 12;
const armLengths = [132, 143, 122, 135];
const beat = 3000;
export const swimPeriodMs = beat * 4;

function sample(count: number, point: (t: number) => Point3) {
  const points: Point3[] = [];
  for (let i = 0; i <= count; i++) points.push(point(i / count));
  return points;
}

function polar(angle: number, radius: number, y: number): Point3 {
  return [radius * Math.cos(angle), y, radius * Math.sin(angle)];
}

function ease(t: number) {
  return (1 - Math.cos(t * Math.PI)) / 2;
}

// A short power stroke followed by a longer glide. Down is positive in model space.
function ascent(ms: number) {
  const t = ((ms % beat) + beat) % beat;
  return 22 * ease(t < 1200 ? t / 1200 : (beat - t) / 1800);
}

function swimPose(timeMs: number) {
  const ms = timeMs % beat;
  const pulse = ease(ms < 800 ? ms / 800 : Math.max(0, (2200 - ms) / 1400));
  const phase = (tau * ms) / beat;
  const drift = (tau * timeMs) / swimPeriodMs;
  const lift = ascent(ms);
  const pitch = 0.21 + 0.045 * Math.sin(drift);
  return { ms, pulse, phase, drift, lift, pitch };
}
type Pose = ReturnType<typeof swimPose>;

function addBell(curves: Curve[], { pitch, pulse }: Pose) {
  const radius = 100 - 10 * pulse;
  const height = 60 + 9 * pulse;
  function bell(angle: number, t: number) {
    const arc = (t * Math.PI) / 2;
    const scallop = Math.cos(sectors * angle) * t ** 10;
    return polar(
      angle,
      radius * Math.sin(arc) - 3 * t ** 10 - 18 * pulse * t ** 4 + scallop,
      -height * Math.cos(arc) + 9 * pulse * t ** 2 + 1.5 * scallop
    );
  }
  const rim = Array.from({ length: sectors * steps }, (_, i) =>
    bell((tau * i) / (sectors * steps), 1)
  );
  // The apparent horizon of the ellipsoid sits just behind the crown.
  // Follow that tilted section down to the scalloped edge on each side.
  const horizon = Math.atan((Math.tan(pitch) * radius) / height);
  const outline = sample(80, (t) => {
    const arc = t * Math.PI;
    const angle = Math.atan2(-Math.sin(arc) * Math.sin(horizon), Math.cos(arc));
    const latitude = Math.acos(Math.sin(arc) * Math.cos(horizon));
    return bell(angle, (latitude * 2) / Math.PI);
  });
  outline[0] = rim[0];
  outline[outline.length - 1] = rim[rim.length / 2];
  curves.push({ part: 'silhouette', kind: 'outline', points: outline });

  const lip = rim.map(([x, y, z]): Point3 => [x * 0.954, y - 4, z * 0.954]);
  function sector(ring: Point3[], i: number) {
    const points = ring.slice(i * steps, (i + 1) * steps);
    points.push(ring[((i + 1) * steps) % ring.length]);
    return points;
  }
  const apex = bell(0, 0);
  for (let i = 0; i < sectors; i++) {
    const points = sector(rim, i);
    curves.push({ part: 'rim', kind: 'outline', points });
    curves.push({ part: 'lip', kind: 'component', points: sector(lip, i) });
    const meridian = sample(32, (t) => bell((tau * i) / sectors, t));
    meridian[0] = apex;
    meridian[meridian.length - 1] = points[0];
    curves.push({
      part: 'bell',
      kind: i % 2 === 0 ? 'component' : 'detail',
      points: meridian,
    });
    for (const sign of [-1, 1]) {
      const split = 3 / 8;
      const fork = sample(24, (t) => {
        const offset =
          Math.sin((Math.PI * t) / 2) / 3 + 0.045 * Math.sin(3 * Math.PI * t);
        const angle = (tau * (i + sign * offset)) / sectors;
        return bell(angle, split + (1 - split) * t);
      });
      fork[0] = meridian[(meridian.length - 1) * split];
      fork[fork.length - 1] =
        rim[(i * steps + (sign * steps) / 3 + rim.length) % rim.length];
      curves.push({ part: 'canal', kind: 'detail', points: fork });
    }
  }
  return rim;
}

function addOralArms(curves: Curve[], { pulse, phase, ms, drift, lift }: Pose) {
  for (let i = 0; i < armLengths.length; i++) {
    const angle = 0.47 + (i * tau) / 4;
    const loop = sample(48, (t) => {
      const theta = t * tau;
      const r = 27 + 14 * Math.cos(theta) + 4 * Math.cos(2 * theta);
      const tangent = 15 * Math.sin(theta);
      const [x, y, z] = polar(
        angle,
        r * (1 - 0.1 * pulse),
        -40 + 0.18 * r - 6 * pulse
      );
      return [x - tangent * Math.sin(angle), y, z + tangent * Math.cos(angle)];
    });
    loop[loop.length - 1] = loop[0];
    curves.push({ part: 'loop', kind: 'component', points: loop });

    const root = loop[(loop.length - 1) / 2];
    const rootRadius = Math.hypot(root[0], root[2]);
    const points = sample(96, (t) => {
      if (t === 0) return root;
      const r = rootRadius + 25 * t + 6 * t * Math.sin(9 * t + angle - phase);
      const lag = lift - ascent(ms - 460 * t);
      const [x, y, z] = polar(
        angle + 0.18 * Math.sin(6 * t + angle) * Math.sin(Math.PI * t),
        r,
        root[1] + t * armLengths[i] + lag
      );
      return [
        x +
          t *
            (6 * Math.sin(11 * t + angle - phase) +
              10 * Math.sin(2 * drift - 3 * t)),
        y,
        z,
      ];
    });
    curves.push({ part: 'arm', kind: 'detail', points });
    // A twisted ribbon with softer secondary folds along the inner surface.
    for (const side of [-1, -0.6, 0.6, 1]) {
      const edge = points.map((p, j): Point3 => {
        if (j === 0 || j === points.length - 1) return p;
        const t = j / (points.length - 1);
        const ruffle = angle + 49 * t - phase;
        const wave =
          angle +
          9 * t -
          0.8 * Math.sin(phase - 5 * t) +
          0.33 * Math.sin(ruffle) +
          side * 0.42;
        const width =
          side *
          (11 + 2.5 * Math.sin(ruffle + side)) *
          Math.sin(Math.PI * t) ** 0.65;
        return [
          p[0] + width * Math.cos(wave),
          p[1] + (1.4 * Math.cos(ruffle) * width) / 11,
          p[2] + width * Math.sin(wave),
        ];
      });
      curves.push({
        part: 'fold',
        kind: Math.abs(side) === 1 ? 'component' : 'detail',
        points: edge,
      });
    }
  }
}

function addTentacles(
  curves: Curve[],
  rim: Point3[],
  { pulse, phase, ms, drift, lift }: Pose
) {
  for (let i = 0; i < rim.length; i += 2) {
    const angle = (tau * i) / rim.length;
    const [x, y, z] = rim[i];
    const length = 16 + 5 * Math.sin(i * 2.3) + 3 * Math.cos(8 * angle);
    const offset = angle * 3 + 1.3 * Math.sin(i * 1.15);
    const points = sample(10, (t) => [
      x +
        t *
          ((3 + 7 * pulse) * Math.cos(angle) +
            2.7 * Math.sin(6 * t + offset - phase) +
            4 * Math.sin(drift - 2 * t)),
      y + length * t + lift - ascent(ms - 160 * t),
      z + t * (2 * Math.sin(angle) + 2 * Math.sin(4 * t + offset - phase)),
    ]);
    points[0] = rim[i];
    curves.push({ part: 'tentacle', kind: 'component', points });
  }
}

export function createJellyfish(timeMs: number) {
  const pose = swimPose(timeMs % swimPeriodMs);
  const curves: Curve[] = [];
  const rim = addBell(curves, pose);
  addOralArms(curves, pose);
  addTentacles(curves, rim, pose);
  return { curves, lift: pose.lift, drift: pose.drift, pitch: pose.pitch };
}
