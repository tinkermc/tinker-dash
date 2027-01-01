# Themes

Tinker themes are plain JSON files. The default theme lives in `default.json` and
lists every supported token.

## Theme format

```json
{
  "id": "midnight",
  "name": "Midnight",
  "author": "Your name",
  "description": "A short description shown in the theme picker.",
  "version": "1.0.0",
  "colors": {
    "--bg-app": "#0a0a0a",
    "--bg-panel": "#111111",
    "--stroke-subtle": "#1f1f1f"
  }
}
```

- `id` is lowercase letters, numbers and dashes. Imported themes cannot reuse a
  built-in theme's id.
- `colors` maps CSS variable names to CSS colors. Missing keys fall back to the
  default theme, so a theme only needs to override the tokens it wants to change.
  Extra color keys are accepted and preserved rather than rejected.
- See `default.json` for the full list of background and stroke tokens used by
  the app, and `theme.template.json` for the documented token reference.

## Bundling a theme with the app

Drop a `.json` file into `src/themes/`. Vite picks up every JSON file in this
folder automatically and shows it in **Account menu → Theme**.

## Trying a theme locally

Open **Account menu → Theme**, choose **Import JSON**, and pick a `.json` file.
Imported themes are stored locally on your computer. Use **Export active** to
download the current theme as a template.

## Generate a theme from a screenshot

`theme.template.json` is the documented token reference. Each token has a short
inline comment describing only where it is used, and all color values are
`"<color>"` placeholders. It is excluded from Vite's `src/themes/*.json`
bundling glob in `src/lib/theme.ts`, so it is never listed as a selectable theme.

In **Account menu → Theme → Generate**, pick an image of an app you like. The
client resizes it (long edge ≤ 1568px), encodes it as WebP/JPEG at quality ~0.8,
and posts it to the task-routed AI API at `https://ai.tinkermc.com`
(override with `VITE_AI_URL`):

```json
{
  "task": "theme",
  "message": "<short prompt, max 2000 characters>",
  "image": {
    "mime_type": "image/webp",
    "data": "<raw base64, no data: prefix>"
  }
}
```

The server owns the theme template and returns a complete theme in
`result` (`{ id, name, colors, ... }`). The client treats `result.colors` as an
opaque map of CSS colors, validates it with `parseTheme`, saves it as an
imported theme, and applies it immediately. `src/lib/ai.ts` handles error
responses and retries once on `429` (after `Retry-After`) or server errors.

## Token groups

- `--bg-*` — backgrounds, panels, cards, hovers, brand/status tints and grays.
- `--stroke-*` — borders, dividers, rings and semantic accent strokes.
- `src/theme.css` has the same tokens as fallback values and wires them into
  Tailwind (`bg-*`, `border-*`, `ring-*`); `src/App.css` bridges the shadcn
  variables (`--background`, `--card`, `--border`, …) to these tokens.
