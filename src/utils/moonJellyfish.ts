export type Point3 = readonly [number, number, number];
type Curve = {
  part: 'rim' | 'bell' | 'loop' | 'arm' | 'tentacle' | 'fold' | 'canal';
  kind: 'outline' | 'component' | 'detail';
  points: Point3[];
};

const tau = 2 * Math.PI;
const sectors = 16;
const steps = 12;

function sample(count: number, point: (t: number) => Point3) {
  return Array.from({ length: count + 1 }, (_, i) => point(i / count));
}

function polar(angle: number, radius: number, y: number): Point3 {
  return [radius * Math.cos(angle), y, radius * Math.sin(angle)];
}

const beat = 3000;
export const swimPeriodMs = beat * 4;
function ease(t: number) {
  return (1 - Math.cos(t * Math.PI)) / 2;
}

// A short power stroke followed by a longer glide. Down is positive in model space.
function ascent(ms: number) {
  const t = ((ms % beat) + beat) % beat;
  return 22 * ease(t < 1200 ? t / 1200 : (beat - t) / 1800);
}

export function createJellyfish(timeMs: number) {
  const ms = timeMs % beat;
  const pulse = ease(ms < 800 ? ms / 800 : Math.max(0, (2200 - ms) / 1400));
  const phase = (tau * ms) / beat;
  const drift = (tau * timeMs) / swimPeriodMs;
  const lift = ascent(ms);
  const curves: Curve[] = [];
  function bell(angle: number, t: number) {
    const arc = (t * Math.PI) / 2;
    const scallop = Math.cos(sectors * angle) * t ** 10;
    return polar(
      angle,
      (100 - 10 * pulse) * Math.sin(arc) -
        3 * t ** 10 -
        18 * pulse * t ** 4 +
        scallop,
      -(60 + 9 * pulse) * Math.cos(arc) + 9 * pulse * t ** 2 + 1.5 * scallop
    );
  }
  const rim = Array.from({ length: sectors * steps }, (_, i) =>
    bell((tau * i) / (sectors * steps), 1)
  );
  for (let i = 0; i < sectors; i++) {
    const points = rim.slice(i * steps, (i + 1) * steps);
    points.push(rim[((i + 1) * steps) % rim.length]);
    curves.push({ part: 'rim', kind: 'outline', points });
    const meridian = sample(32, (t) => bell((tau * i) / sectors, t));
    meridian[32] = points[0];
    curves.push({
      part: 'bell',
      kind: i % (sectors / 2) === 0 ? 'outline' : 'detail',
      points: meridian,
    });
    for (const sign of [-1, 1]) {
      const fork = sample(24, (t) =>
        bell(
          (tau / sectors) *
            (i +
              sign *
                (0.33 * Math.sin((Math.PI * t) / 2) + 0.045 * Math.sin(9 * t))),
          0.375 + 0.625 * t
        )
      );
      fork[0] = meridian[12];
      curves.push({ part: 'canal', kind: 'detail', points: fork });
    }
  }
  for (let i = 0; i < 4; i++) {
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

    const points = sample(48, (t) => {
      const r = 9 + 27 * t + 7 * Math.sin(9 * t + angle - phase);
      const lag = lift - ascent(ms - 460 * t);
      const [x, y, z] = polar(
        angle + 0.33 * Math.sin(7 * t + angle),
        r,
        -27 - 5 * pulse + t * [122, 133, 112, 125][i] + lag
      );
      return [
        x +
          t *
            (8 * Math.sin(13 * t + angle - phase) +
              10 * Math.sin(2 * drift - 3 * t)),
        y,
        z,
      ];
    });
    curves.push({ part: 'arm', kind: 'detail', points });
    for (const side of [-1, 1]) {
      const edge = points.map((p, j): Point3 => {
        if (j === 0 || j === points.length - 1) return p;
        const t = j / (points.length - 1);
        const wave = angle + 14 * t - phase;
        const width =
          side *
          (7 + 2 * Math.sin(52 * t + angle - phase)) *
          Math.sin(Math.PI * t) ** 0.65;
        return [
          p[0] + width * Math.cos(wave),
          p[1] + (2 * Math.sin(36 * t + angle - phase) * width) / 7,
          p[2] + width * Math.sin(wave),
        ];
      });
      curves.push({ part: 'fold', kind: 'component', points: edge });
    }
  }
  for (let i = 0; i < rim.length; i += 2) {
    const angle = (tau * i) / rim.length;
    const [x, y, z] = rim[i];
    const length = 16 + 5 * Math.sin(i * 3.1) + 3 * Math.cos(8 * angle);
    const points = sample(10, (t) => [
      x +
        t *
          ((3 + 7 * pulse) * Math.cos(angle) +
            3 * Math.sin(6 * t + angle - phase) +
            4 * Math.sin(drift - 2 * t)),
      y + length * t + lift - ascent(ms - 160 * t),
      z + 2 * t * Math.sin(angle),
    ]);
    points[0] = rim[i];
    curves.push({ part: 'tentacle', kind: 'component', points });
  }
  return { curves, lift, drift };
}
