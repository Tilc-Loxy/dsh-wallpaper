# Changelog

## 0.2.1

- Renamed the plugin to **Tily壁纸 / Tily Wallpaper** (was 壁纸 / Wallpaper) and
  refreshed the description to mention custom local files.

## 0.2.0

- **Cat dropdown trigger**: a pixel-art sprite button in the top-right corner,
  pulled downwards to open the panel. The sprite is pulled 1:1 with the pointer
  and a curved rope is drawn from its anchor; releasing past 26 px opens the
  panel, a shorter pull springs back, and a plain click bobs the sprite with a
  hint. A synthesized "meow" plays on open/close (follows the sound toggle).
- **Quick access panel**: presets, custom files, a title search field, and the
  local library in a collapsible list (6 by default, `展开全部（N）` to expand).
  Covers load lazily.
- **Custom wallpapers**: pick or drop local videos/images. Blobs are stored in
  IndexedDB (`dsh-wallpaper`), so they survive restarts without touching the
  Wallpaper Engine library; thumbnails are captured from the first frame.
- **Colour controls**: saturation and brightness now apply to the wallpaper
  layer (`saturate`/`brightness`), alongside dimming and panel opacity.
- **Fixed**: clicking any control overflowed the stack — `render()` wrote theme
  tokens, `theme/change` fired, and the listener rendered again. A re-entrancy
  guard now breaks the loop, so sliders and toggles update instantly.

## 0.1.0

- Local Wallpaper Engine library (read-only): scans Steam `workshop/content/431960`,
  `projects/myprojects` and `projects/defaultprojects`; lists Video-type items only.
- Streams the selected video over a loopback route with byte-range support, so
  `<video>` seeking works.
- Gradient presets as a fallback that needs no local files.
- Theme-token overrides for transparent base, translucent panels and an
  independently adjustable sidebar opacity.
- Three-phase monochrome boot sequence: black brand lockup → white ring check →
  `WELCOME TO` screen, with a synthesized sci-fi sound palette (riser, sub
  impact, data ticks, bell, sonar), stereo width and a convolution reverb.
- Boot sequence hides the application UI while it plays and restores it on exit,
  skip, error, and after a 9 s safety timeout.
- Diagnostics: the browser half posts a report the Host exposes at
  `GET /dsh-wallpaper/status` (used to verify rendering without browser control).
