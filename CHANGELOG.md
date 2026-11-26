# Changelog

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
