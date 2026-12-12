import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import WireframeDevice from '../../../src/components/WireframeDevice.astro';
import {
  createDeviceSvgProjection,
  projectDevice,
} from '../../../src/utils/wireframeDevice';

describe('wireframe device server rendering', () => {
  it.each([
    [267, 258],
    [223, 258],
    [348, 238],
    [278, 238],
  ])(
    'matches the Canvas fixed framing in a %i × %i SVG viewport',
    (width, height) => {
      const svg = createDeviceSvgProjection();
      const scale = Math.min(
        (width - svg.inset * 2) / svg.viewBox.width,
        (height - svg.inset * 2) / svg.viewBox.height
      );
      const left = (width - svg.viewBox.width * scale) / 2;
      const top = (height - svg.viewBox.height * scale) / 2;
      const canvas = projectDevice(0, width, height);
      svg.paths.forEach((line, i) => {
        expect(line.points.length).toBe(canvas[i].points.length);
        for (const [end, p] of line.points.entries()) {
          expect(left + (p.x - svg.viewBox.x) * scale).toBeCloseTo(
            canvas[i].points[end].x,
            8
          );
          expect(top + (p.y - svg.viewBox.y) * scale).toBeCloseTo(
            canvas[i].points[end].y,
            8
          );
        }
        expect(line.width).toBe(canvas[i].width);
        expect(line.opacity).toBe(canvas[i].opacity);
      });
    }
  );

  it('provides a disabled full-stage control with a named static drawing until Canvas is ready', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(WireframeDevice);
    expect(html).toMatch(/<button[^>]*data-device-stage[^>]*disabled/);
    expect(html.match(/<button\b/g)).toHaveLength(1);
    expect(html).toMatch(/<button[^>]*>[\s\S]*<canvas[\s\S]*<\/button>/);
    expect(html).toContain('aria-label="ミズクラゲの3D線画"');
    expect(html.match(/<polyline\b/g)!.length).toBeGreaterThan(100);
    expect(html).toContain('fill="none"');
    expect(html).not.toContain('device-toggle');
    expect(html).not.toContain('<iframe');
  });

  it('serializes the shared initial projection at bounded precision without changing its line hierarchy', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(WireframeDevice);
    const tags = html.match(/<polyline\b[^>]*>/g)!;
    const { paths: projected, viewBox } = createDeviceSvgProjection();
    expect(html).toContain(
      `viewBox="${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}"`
    );
    expect(tags).toHaveLength(projected.length);
    tags.forEach((tag, i) => {
      const attributes = Object.fromEntries(
        [...tag.matchAll(/([\w-]+)="([^"]+)"/g)].map((match) => [
          match[1],
          match[2],
        ])
      );
      const actual = [
        ...attributes.points.split(/[ ,]/),
        attributes['stroke-opacity'],
      ];
      const expected = [
        ...projected[i].points.flatMap(({ x, y }) => [x, y]),
        projected[i].opacity,
      ];
      expect(actual).toHaveLength(expected.length);
      actual.forEach((value, j) => {
        expect(value).toMatch(/^-?\d+(\.\d{1,3})?$/);
        expect(Math.abs(Number(value) - expected[j])).toBeLessThanOrEqual(
          0.000501
        );
      });
      expect(Number(attributes['stroke-width'])).toBe(projected[i].width);
      expect(attributes['vector-effect']).toBe('non-scaling-stroke');
      expect(attributes.stroke).toBe('#5B5A60');
    });
  });
});
