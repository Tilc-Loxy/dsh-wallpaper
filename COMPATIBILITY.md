# Compatibility

This plugin deliberately declares **no `engines.dsh` gate**. DSH ships prereleases
(nightly channel), and semver only accepts a prerelease version when a range
comparator carries a prerelease on the same `major.minor.patch`. Any range broad
enough to accept today's `0.2.2-rc.5` still refuses a later `0.2.3-rc.1`, and an
auto-updating Desktop would then disable the plugin until a new plugin release
ships a wider range. For a purely visual plugin, degrading is better than
disappearing, so the contract is checked at runtime instead.

Tested combinations:

| Plugin | DSH | Platform | Status |
|---|---|---|---|
| 0.1.0 | 0.2.2-rc.2 | Desktop, Windows | tested: library, streaming, boot sequence, tokens, sidebar opacity |
| 0.1.0 | 0.2.2-rc.5 | Desktop, Windows | loaded and ran after the automatic update; same behaviour |
| 0.1.0 | 0.2.2-rc.x | Web | untested: Wallpaper Engine scanning is Windows-only; gradients and the boot sequence should work |

## Runtime self-checks instead of a version gate

- The client plugin logs one line on activation: `[wallpaper] v<plugin> on <platform>`.
- The Host route `GET /dsh-wallpaper/status` returns the latest browser report, so
  a user can prove what rendered without a browser console.
- Every optional integration (`ctx.theme.overrideTokens`, the `plugins.bundle.config`
  slot, the boot overlay, audio) is wrapped so a missing or changed API degrades
  one capability instead of failing the plugin.

## What can break on a DSH update

| Dependency | Failure mode | Fallback in this plugin |
|---|---|---|
| Client module ABI (`__ModuleLoader__.load`) | plugin does not load | needs a plugin release; no other guard possible |
| `dsh.client` manifest fields | composition error at boot | none |
| `plugins.bundle.config` slot | settings page disappears | registration is wrapped in try/catch |
| `ctx.theme.overrideTokens` | token overrides stop applying | called inside `render()`'s try/catch; the layer still paints |
| theme token names | silent visual regression (panels turn opaque) | not yet detected at runtime — planned token probe |
| `ctx.webServer.register` | video/cover routes return 404 | plugin stays inactive instead of failing |
| `#root` mount point | app UI is not hidden during the boot sequence | missing root is skipped |

## Packaging status

Verified locally:

- every file a git install needs is tracked at HEAD (`package.json`, `index.js`,
  `client.js`, `cordis.patch.yml`, `locale/*`, `icon.svg`, `index.json`);
- `package.json` declares `dsh.bundle.patch` and `dsh.client`, and every export
  the loader resolves exists;
- `index.json` passes DSH's own `parseMarketIndex` and yields
  `git+https://github.com/Tilc-Loxy/dsh-wallpaper.git#<commit>`.

Not verified here: the git transport itself (`git clone` needs a named pipe the
authoring sandbox denies) and a second DSH profile (only `desktop` exists and no
`dsh` CLI is on PATH). Those two are the first things to check after the first
push — see the smoke-test commands in the release section of `README.md`.

## Before you tag a release

1. Install the plugin into a **separate profile** and run it against the DSH version you target.
2. Check the boot sequence, a video wallpaper, and the three opacity sliders.
3. Update this table and `CHANGELOG.md`, bump `version`, and only then tag.
