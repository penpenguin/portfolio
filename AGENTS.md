# Repository Guidelines

## Project Structure & Module Organization

- `src/pages/` contains the Astro route files that compile directly to pages.
- `src/layouts/` centralizes shared chrome, metadata, and wrapper logic for pages.
- `src/components/` holds reusable UI pieces; colocate component-specific assets beside the component.
- `src/content/` manages Markdown collections—update the schema before adding new frontmatter fields.
- Design tokens live in `src/styles/`, while raw assets (favicons, OG images) sit under `public/`.

## Build, Test, and Development Commands

- `npm run dev` serves the site locally with hot reload on `http://localhost:4321/`.
- `npm run build` outputs the static production bundle into `dist/`.
- `npm run preview` smoke-tests the built bundle; use it before merging deployment work.
- `npm run check` runs `astro check` for types, content collections, and integration warnings.
- `npm run lint` runs Biome without writing files and fails on warnings or errors.
- `npm run format` formats the supported project files in place with Biome.

## Coding Style & Naming Conventions

- Biome controls formatting (two spaces, single quotes in JavaScript, ES5 trailing commas). Use `npm run format` instead of manual tweaks.
- Name Astro components with `PascalCase.astro`, utility modules with `camelCase.ts`, and exported helpers with action-oriented verbs.
- Group imports by origin: Astro core, third-party packages, then local modules.

## Design Direction

- Read `DESIGN.md` before making visual changes.
- The visual baseline is a quietly edited collection: light gray surfaces, large serif headings, monospaced metadata, hairline borders, 2px card corners, and no decorative shadows. Only Home About uses a black title surface.
- Preserve the existing BentoUI grid composition, section structure, and content order; design polish must not reorganize cards, sections, routes, or page hierarchy.
- Limit UI polish to card padding, border, surface, typography, hover, CTA, and screenshot presentation unless the user explicitly asks for a layout change.
- Avoid loud gradients, decorative spotlight effects, heavy shadows, and large layout changes.

## Testing Guidelines

- Follow Takuto Wada’s TDD loop: write the smallest failing Vitest spec, get it green, then refactor.
- Use Vitest with the default Node environment. Mark DOM tests with `// @vitest-environment happy-dom`. Place specs under `tests/unit/`, mirroring the source area they cover.
- Keep fixtures lightweight; extract shared ones to `tests/fixtures/` only when duplication appears.
- Include `npm run check` inside the red-green cycle to surface schema drift early.

## Commit & Pull Request Guidelines

- Use Conventional Commits (`feat:`, `fix:`, `docs:`) in the imperative mood, mirroring the existing history.
- PRs must state intent, flag UI or content changes, and link issues; attach before/after screenshots for visual edits.
- Run `npm run lint`, `npm run check`, and the relevant Vitest suites before requesting review.

## Content & Deployment Notes

- Keep `src/content` entry slugs stable; run a build after schema edits to refresh generated types.
- Update `astro.config.mjs` alongside any routing or base-path change so GitHub Pages stays aligned.
- Assets under `public/` bypass Astro transforms—compress images manually and reference them with absolute `/` URLs.
