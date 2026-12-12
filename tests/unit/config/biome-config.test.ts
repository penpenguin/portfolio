import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Biome configuration', () => {
  it('rejects lint warnings and reserves file writes for formatting', () => {
    const { scripts } = JSON.parse(
      readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')
    );
    expect(scripts.lint).toBe('biome lint --error-on-warnings .');
    expect(scripts.format).toBe('biome format --write .');
  });

  it('includes Astro templates and embedded scripts and styles in formatting', () => {
    const { html } = JSON.parse(
      readFileSync(new URL('../../../biome.json', import.meta.url), 'utf8')
    );
    expect(html.experimentalFullSupportEnabled).toBe(true);
    expect(html.formatter.enabled).toBe(true);
  });
});
