# Vendored: anatomy

The isometric figure kit by Ryan, MIT licence (`LICENSE` in this folder).

| | |
| --- | --- |
| Source | https://github.com/wheresryan22/anatomy |
| Commit | `1482e8469b0a9e0d8cc18ea2740a01423d29ae80` (installed as a skill on 2026-12-21 UTC, copied 2026-12-20 local time) |
| Taken from | `~/.agents/skills/anatomy` (the installed skill, same tree as the commit) |

## Files

Copied byte for byte. None is modified; update by copying the same files from a newer commit and
re-running the gallery (`node kit/figures/gallery/build.mjs --audit --lines`).

| File | Use here | SHA-256 |
| --- | --- | --- |
| `kit/iso-kit.mjs` | camera, solids, lines, SVG strings, card | `6d3ecc725d30c3b0346da309cf61dfa5a65017c23620bbd4093009d4fb104018` |
| `kit/lathe.mjs` | turned parts on any axis, fillets | `a4e7e974b1a37e603ad2b76363b6f9815cc101dfff0ad277a5d4e8f1dc56fccb` |
| `kit/tube.mjs` | wires and cables | `bcb3cc360f6d83e6a5753f4c464b4587ab7965028b05a5d58e285abce58667c9` |
| `kit/audit.mjs` | geometry audit and painter's order from true depth | `74e605b5d549c1f31c8a1104db7560057105cf86809bf6ced00e4ac79194c8e2` |
| `kit/gl.mjs` | the WebGL layer (not used by the Olivaw parts yet; kept for shader figures) | `17a477411e0b9fcb8e84e718094eaefa6be2c0b7d6ce15ee03fe8e252944130a` |
| `kit/iso.css` | `ISO_CSS` written out (reference; the pages inline it from `iso-kit.mjs`) | `ef19bac5a42ba9be42b56b2c1cf7fc7e21d332a8060765e9ca1d987b8ab23924` |
| `scripts/capture.mjs` | screenshots and 4x close-ups | `12e901efe79df75073eeeaf5462ac989a8e2892279253d27f8ee114c54be43d3` |
| `scripts/drive.mjs` | scripted sessions, contact sheets, the `lines` action | `49c22499827a2a5effb802513976bcb8b6dfced139bb4d677ff6e9edd2700eec` |
| `scripts/lines.mjs` | the line-end check | `b0ca73ab3a0d1cd4a28fda933496cbd7384ef315d821b5d2fffae1c704ce79cc` |
| `scripts/line-ends.mjs` | the check itself, run in the page | `da79cc624c5bda0cb8af8f864dbe53026e44ca2377dab3665076ad570d804f42` |
| `scripts/chrome-port.mjs` | reads the DevTools port of a headless Chrome | `6775d3d389d26f37a52be8358aa88d1dc0aded63cb24ae20a936505a192e5d9d` |
| `scripts/inline-kit.mjs` | `kitScript()` and `glScript()` for hand-written pages | `01e08df7c2556ce52a7e8ed9009a332036b209ab7e42389874af2a65fda6e9db` |

`inline-kit.mjs` also names `turn.mjs`, `turn-fixed.mjs`, `canvas-painter.mjs` and `gl-shared.mjs`
(the 3D mode), which are not vendored: calling `turnScript()`, `fixedScript()` or `glSharedScript()`
fails. Nothing in the Olivaw kit calls them. Vendor the 3D files with them if a figure ever needs to turn.

Not vendored: the examples, the references, the React components, the 3D mode, the print and
publish scripts. Read them in the skill (`~/.claude/skills/anatomy`).

Nothing is fetched at render time: Chrome comes from the machine (`CHROME_PATH`, or the usual
install locations), as in the anatomy scripts.
