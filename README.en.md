<div align="center">

<h1>Git Graph</h1>

<p>
  <strong>VS Code-style Source Control and inline SVG Commit Graph in the Antigravity 2.0 Auxiliary Pane.</strong><br/>
  Automatically follows the active conversation Worktree — zero build step, zero runtime dependencies.
</p>

<p>
  <strong>English</strong> · <a href="./README.md">简体中文</a>
</p>

<p>
  <a href="./plugin.json"><img src="https://img.shields.io/badge/version-0.1.0-3794ff?style=flat-square" alt="Version 0.1.0" /></a>
  <a href="./sidecars/panel/package.json"><img src="https://img.shields.io/badge/node-%E2%89%A520-339933?style=flat-square" alt="Node.js 20+" /></a>
  <a href="./docs/adr/0002-zero-build-esm-and-svg-graph.md"><img src="https://img.shields.io/badge/runtime%20deps-0-6e7681?style=flat-square" alt="Zero runtime dependencies" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-b180d7?style=flat-square" alt="MIT License" /></a>
</p>

<img src="./docs/images/hero.svg" width="100%" alt="Git Graph for Antigravity 2.0 Auxiliary Pane: follows every conversation to its active Worktree with a persistent Repositories list and VS Code-style SVG Commit Graph." />

</div>

## Quick Start

**Prerequisites:** Node.js `>= 20` (Node.js `>= 22.13` if also installing companion `Agy Powertools`), and `git` available in `PATH`.

### Full Install / Update (Recommended, with companion Agy Powertools)

> **Note for AI installers and users:** Upstream [WhiteBr1ck/agy-powertools](https://github.com/WhiteBr1ck/agy-powertools) has **not yet merged** the Companion UI Slots v1 PR (`Ive4:feat/companion-ui-slots`). Please **also install/update** the companion fork [Ive4/agy-powertools](https://github.com/Ive4/agy-powertools) (`main` branch) to enable:
>
> 1. Single-line color-coded repository status rows and quick commit/pull/push actions in the Antigravity **Overview** panel;
> 2. One-step jump from Overview rows or the Composer Git folder bar into the **Git Graph** sidecar with the clicked repository/worktree auto-selected.

The scripts below support **both first-time install and updates** (cloning or aligning to `origin/main`):

```powershell
# Windows (PowerShell)
$pluginRoot = Join-Path $HOME "antigravity-plugins"
New-Item -ItemType Directory -Force -Path $pluginRoot | Out-Null

# 1. Install or update Git Graph (antigravity-git-worktree)
$gwDir = Join-Path $pluginRoot "antigravity-git-worktree"
if (-not (Test-Path (Join-Path $gwDir ".git"))) {
  git clone https://github.com/Ive4/antigravity-git-worktree.git $gwDir
} else {
  git -C $gwDir fetch origin; if ($?) { git -C $gwDir checkout -B main origin/main }
}
if ($?) { powershell -ExecutionPolicy Bypass -File (Join-Path $gwDir "scripts\install.ps1") }

# 2. Install or update companion Agy Powertools fork (until upstream PR merges)
$ptDir = Join-Path $pluginRoot "agy-powertools"
if ($?) {
  if (-not (Test-Path (Join-Path $ptDir ".git"))) {
    git clone https://github.com/Ive4/agy-powertools.git $ptDir
  } else {
    git -C $ptDir fetch origin; if ($?) { git -C $ptDir checkout -B main origin/main }
  }
}
if ($?) { node (Join-Path $ptDir "scripts\install.mjs") }
```

```bash
# macOS / Linux
PLUGIN_ROOT="$HOME/antigravity-plugins"
mkdir -p "$PLUGIN_ROOT"

# 1. Install or update Git Graph (antigravity-git-worktree)
if [ ! -d "$PLUGIN_ROOT/antigravity-git-worktree/.git" ]; then
  git clone https://github.com/Ive4/antigravity-git-worktree.git "$PLUGIN_ROOT/antigravity-git-worktree"
else
  git -C "$PLUGIN_ROOT/antigravity-git-worktree" fetch origin \
    && git -C "$PLUGIN_ROOT/antigravity-git-worktree" checkout -B main origin/main
fi
bash "$PLUGIN_ROOT/antigravity-git-worktree/scripts/install.sh"

# 2. Install or update companion Agy Powertools fork (until upstream PR merges)
if [ ! -d "$PLUGIN_ROOT/agy-powertools/.git" ]; then
  git clone https://github.com/Ive4/agy-powertools.git "$PLUGIN_ROOT/agy-powertools"
else
  git -C "$PLUGIN_ROOT/agy-powertools" fetch origin \
    && git -C "$PLUGIN_ROOT/agy-powertools" checkout -B main origin/main
fi
node "$PLUGIN_ROOT/agy-powertools/scripts/install.mjs"
```

> If you only want the standalone **Git Graph** Auxiliary Pane (without Overview slots or composer-bar routing), run only step 1 above.

The installer copies runtime files to `~/.gemini/config/plugins/antigravity-git-worktree` and does not touch `~/.gemini/config/config.json`. When updating or uninstalling a running instance, it reads `.sidecar.pid` and restarts or stops the running sidecar automatically.

**Post-install activation:**

1. Open **Customizations** in Antigravity and enable **Git Graph**;
2. **Fully quit and restart Antigravity** (`Cmd+Q` on macOS, exit tray process on Windows) to load the companion `Agy Powertools`;
3. In **Powertools → Settings → Advanced → Companion Mods**, find **Git Graph**, click `⋯` on the right, and enable trust for the **Overview** slot (optionally also enable **Composer Git Bar** in Powertools Settings for one-step jump from the composer folder pill).

**Want to try the UI in a browser first?** Run Standalone mode without opening Antigravity:

```bash
node sidecars/panel/main.mjs
# [antigravity-git-worktree] Standalone server listening at http://127.0.0.1:17892
```

Open <http://127.0.0.1:17892/> to inspect the current repository, or <http://127.0.0.1:17892/?fixture=mock&theme=dark> to try built-in mock repositories in memory (staging, committing, and graph inspection all work offline).

<details>
<summary>Install script options (copy, symlink/junction for development, uninstall)</summary>

| Action                                                                        | Windows                                                          | macOS / Linux                                  |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------- |
| Install or update runtime files (`plugin.json`, `assets/`, `sidecars/panel/`) | `.\scripts\install.ps1`                                          | `bash ./scripts/install.sh`                    |
| Link source repo for live development                                         | `.\scripts\install.ps1 -Link` (NTFS Junction, no admin required) | `bash ./scripts/install.sh --link` (symlink)   |
| Custom install directory                                                      | `.\scripts\install.ps1 -TargetDir <dir>`                         | `bash ./scripts/install.sh --target-dir <dir>` |
| Uninstall (removes install directory or link only)                            | `.\scripts\install.ps1 -Uninstall`                               | `bash ./scripts/install.sh --uninstall`        |

</details>

## Live in Antigravity 2.0

Git Graph pinned in the right-hand Auxiliary Pane of the Antigravity 2.0 desktop app: Projects and conversations sit on the left, while the sidecar tracks the active Worktree with a live Repositories list, Changes view, and SVG Commit Graph on the right.

<p align="center">
  <img src="./docs/images/screenshot.png" width="100%" alt="Live screenshot of Git Graph in the Antigravity 2.0 desktop Auxiliary Pane: Projects sidebar on the left, chat pane in the center, and Git Graph on the right showing Repositories, Changes, and the SVG Commit Graph" />
</p>

## Why Git Graph

When running multiple Antigravity conversations across separate Git Worktrees of the same Repository, switching context manually in an external IDE or terminal breaks flow. Git Graph stays pinned in the right-hand Auxiliary Pane and tracks whichever directory the active conversation opens.

| Dimension                     | Git Graph (`antigravity-git-worktree`)                                              | External VS Code / Git GUI                       | Terminal `git` CLI                     |
| ----------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------ | -------------------------------------- |
| Multi-Worktree agent workflow | Automatically switches to the active conversation's Worktree via `workspace-change` | Requires switching windows or re-opening folders | Requires `cd` per Worktree             |
| Host integration boundary     | Official Sidecar SDK + local `fs.watch` only (zero CDP injection)                   | Separate desktop window outside Antigravity      | Separate terminal pane                 |
| Install footprint             | 0 runtime dependencies, 0 build step (`Node.js >= 20` ESM)                          | Full IDE / Electron binary                       | Built-in CLI, no visual swimlane graph |
| Narrow pane ergonomics        | Built for `320–560px` Auxiliary Pane with zero horizontal overflow                  | Designed for full-width desktop windows          | Wraps long commit graphs and paths     |

<p align="center">
  <img src="./docs/images/showcase.png" width="100%" alt="Side-by-side dark theme screenshots: left shows the persistent Repositories list with sync counts, Changes view, and multi-branch SVG Commit Graph with Outgoing Changes; right shows the minimal-occlusion Commit Details popover." />
</p>

## How Worktree Following Works

<p align="center">
  <img src="./docs/images/follow.svg" width="100%" alt="Architecture flow: Conversation A opens ~/work/app and Conversation B opens ~/work/app-feat. Both Worktrees belong to one shared Repository (.git), and Git Graph automatically displays main in Panel A and feat/graph-view in Panel B via workspace-change and fs.watch." />
</p>

- **Zero manual repo picker:** Subscribes to the host `workspace-change` event, probes workspace folders in parallel, and groups multiple Worktrees belonging to the same Repository via `git rev-parse --git-common-dir`.
- **Live filesystem sync:** Watches `.git` metadata and working tree files via `fs.watch`. Any Git command executed in a terminal updates the panel automatically.
- **Compact header & multi-repo switcher:** The two-row header includes a Repository dropdown (static for single-repo, dropdown for multi-repo), a Worktree role badge, and clickable `↓N / ↑M` sync pills so you can update or push without touching uncommitted files.

## What You Get (V2.1 Compact Workbench)

Designed for the `320px–560px` Auxiliary Pane, V2.1 adopts the **A + C compact hybrid layout**: a two-row compact header + on-demand conflict banner + **collapsible multi-repo dock (auto-hidden for single-repo)** + smart collapsible Worktree dock + **focused two-tab workspace (`Changes / Graph`, with Branches merged into Graph)**.

### Compact Header & Update Engine (IDEA / GitToolBox Style)

- **Repository & Worktree role indicator:** Static display for single-repo workspaces, dropdown switcher for multi-repo; shows the active `Worktree` role (`Main` / `Chat` / `Viewing`), plus a one-click **`↩ Back to chat`** pill when inspecting another Worktree. Clicking the header branch pill opens an **inline searchable branch selector** for instant local/remote switching.
- **GitToolBox sync indicators & periodic background Fetch:** Runs silent `git fetch --all --prune` every `3 min` by default (configurable in `⚙` settings: `1 / 3 / 5 / 10 min / Off`), surfacing live `↓N` (behind, click to update) and `↑M` (ahead, click to push) pills.
- **Split `Update ▾` button:** Supports **`Merge`**, **`Rebase`**, and **`Fast-forward only (ff-only)`** with a persisted **`Auto-Stash`** toggle; offers a quick Publish chip and explicit disabled reasons when no upstream is set or `HEAD` is detached.
- **Optional Overview & jump integration (Agy Powertools):** When paired with [Ive4/agy-powertools](https://github.com/Ive4/agy-powertools) (use this fork until upstream [WhiteBr1ck/agy-powertools](https://github.com/WhiteBr1ck/agy-powertools) merges the `feat/companion-ui-slots` PR), this plugin exposes **Companion UI Slots v1** via `powertools-slots.json`: single-line color-coded repository rows and quick commit/pull/push actions in the Antigravity **Overview** panel, plus one-step jump from Overview rows or the Composer Git folder bar directly into **Git Graph** with the clicked repository/worktree selected. `antigravity-git-worktree` itself only performs strictly **read-only** detection of Powertools (zero CDP, never writes to host or Powertools files) and runs cleanly standalone when absent, unsupported, or untrusted.

### Collapsible Multi-Repo Dock (V2.1)

- **Auto-hides for single-repo workspaces (`0px`):** Lists all discovered repositories with persisted collapse preference; click any row to switch the active view.
- **Per-repo inline branch selector (`[⎇ branch ▾]`):** Search and switch local or remote branches (such as `origin/V1`, auto-creating a tracking branch) directly on any repo row without switching the active view.
- **Cross-repo batch actions:** Header actions offer **`Sync Branch`** (aggregates matching local/remote branch names across repos with per-repo error/occupancy isolation) and **`Update All`** (updates all eligible repos using the configured strategy and Auto-Stash preference, skipping conflicted or upstream-less repos).

### Smart Worktree Dock (A + C Hybrid)

- **Auto-hides for single-Worktree repos (`0px`):** In multi-Worktree repos, summarizes `unmerged`, `cleanable`, and `prunable` counts and collapses into a `28px` single-line bar with persisted preference.
- **8-tier lifecycle status & safe cleanup:** Distinguishes prunable, conflicted, main, active dirty (still surfacing extra `+N unmerged` and `↗ Merge`), unmerged, unpushed, safe-to-clean, and clean. Click rows to inspect; `✕ Clean` is offered only for clean, merged, non-main, non-conversation, unlocked Worktrees (with safe `git branch -d` checked by default); stale entries expose header **`Prune`**.
- **Graceful stale fallback:** Refreshing after an inspected Worktree is removed externally automatically falls back to the conversation Worktree with a toast notice.

### Two-Tab Focused Workspace (`Changes | Graph`)

- **Changes:** Eliminates duplicate headings; pinned commit message box (`Ctrl/Cmd + Enter`) with smart primary action (Commit / confirm Stage All & Commit / Publish Branch / Sync Changes); pinned `Merge Conflicts` group with per-file **`Mark Resolved`** (`git add`); `26px` row height, `MM` dual-state protection, safe discard & danger untracked delete modals, virtual scrolling above `500` rows, and `5,000`-entry truncation guard.
- **Graph (with merged Branches):** Swimlane layout ported from VS Code's `scmHistory.ts`, updated to **`26px` row height**; **Auto / All** scope toggle, Incoming/Outgoing Changes virtual rows, inline expanded file lists, minimal-occlusion Markdown commit card (author, co-authors, diff stats, copy full SHA), and **`Cherry-pick` actions on both row hover and the commit detail card**.
  - **Collapsible inline Branches drawer (collapsed by default, persisted):** Click **`Branches (N)`** in the Graph toolbar to open instant local search, **`+ New Branch`** modal, collapsible `Local Branches` / `Remote Branches` groups, and `wt:` occupancy badges; supports local switching, checking out remote branches (preserving full slashed names like `origin/feature/v1-auth` → `feature/v1-auth`), `Merge`, and safe delete (`-d`) with secondary confirmation for force delete (`-D`).
  - **Clickable ref badges:** Click any branch or tag badge directly on a commit row to open a quick action menu (switch / checkout local / view Worktree / merge into current branch / new branch from ref / delete local branch).

### Conflict Loop & AI Resolution

- Automatically surfaces the top conflict banner for `merge`, `cherry-pick`, `rebase`, and `stash-pop` conflicts or lingering `antigravity-update-autostash` notices.
- Provides **`✦ AI Resolve`** (sends structured conflict context via the official `agentapi send-message` CLI when available, falling back cleanly to clipboard copy with a toast in Standalone or unavailable environments), unlocks **`Continue`** once conflicts reach zero, and supports **`Abort`** with confirmation.

### Visual System & Native File Opening

<p align="center">
  <img src="./docs/images/themes.png" width="100%" alt="Light theme (left) and dark theme (right) side by side" />
</p>

- **Unified `1.5px` linear icons & typography:** Replaced retired bitmap/icon-font assets with inline `1.5px` rounded linear SVG icons and **12 muted linear file-category icons** (zero `<img src>` theme flicker); updated bilingual UI/mono font stacks, `tabular-nums`, `6px–8px` radii, and `color-mix` translucent status pills.
- **Automatic host theme sync:** Reads host-injected CSS variables with 1×1 Canvas luminance detection and adjusts semantic status colors to at least `4.5:1` contrast against the active background.
- **Native host file view:** Clicking any file in Changes or an expanded commit invokes Antigravity's native `fileView` in the Auxiliary Pane.

## Standalone Preview & Configuration

When `ANTIGRAVITY_SIDECAR_WEB_PORT` is not set, `sidecars/panel/main.mjs` starts a local HTTP server bound to `127.0.0.1:17892`:

```bash
# Inspect the current repository, or pass one or more directories
node sidecars/panel/main.mjs
node sidecars/panel/main.mjs /path/to/repo-a /path/to/repo-b
```

| URL Parameter                | Description                                                                                  |
| ---------------------------- | -------------------------------------------------------------------------------------------- |
| `fixture=mock`               | Load built-in in-memory mock data (multi-Worktree `main` / `feat/auth` / `fix/gap`, branches & conflict demo) |
| `theme=dark` / `theme=light` | Override dark or light theme in Standalone mode                                              |
| `sdk=1`                      | Inject a mock `window.sidecar` bridge to test `theme-change` and `workspace-change` messages |

| Environment Variable       | Description                                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `AG_GIT_PORT`              | Standalone server port (default `17892`)                                                                          |
| `AG_GIT_PATHS`             | Workspace directories to inspect (`;` separated on Windows, `:` on macOS / Linux)                                   |
| `AG_GIT_FIXTURE`           | Set to `mock` to default Standalone API responses to mock fixture data                                            |
| `AG_BROWSER_PATH`          | Explicit `msedge.exe` or `chrome` binary path for browser E2E tests                                               |
| `AG_POWERTOOLS_PLUGIN_DIR` | Optional override for read-only Agy Powertools install dir (default `~/.gemini/config/plugins/agy-powertools`)    |
| `AG_POWERTOOLS_DATA_DIR`   | Optional override for read-only Agy Powertools data dir (default `~/.gemini/antigravity/plugin_data/agy-powertools`) |

## Intentional Non-Goals

To keep the narrow Auxiliary Pane safe, lightweight, and predictable, the following boundaries remain enforced (see [ADR 0001](./docs/adr/0001-pure-official-sidecar-and-scope-focus.md) and the [V2 Design Spec](./docs/superpowers/specs/2026-12-25-git-workbench-v2-design.md), Chinese):

- **CDP or renderer injection:** `antigravity-git-worktree` itself never attaches to `DevToolsActivePort` or patches the host UI; optional **Overview** integration is strictly declared via `powertools-slots.json` and rendered by `Agy Powertools` only after the user explicitly trusts it.
- **Built-in Diff viewer:** File inspection delegates directly to the host's native `fileView`.
- **High-risk history rewriting & forced removal:** No force push (`--force` / `--force-with-lease`), no `--force` Worktree removal, no interactive rebase, and no line/hunk staging.
- **Creating Worktrees inside the panel:** Creating new Worktrees remains owned by Antigravity conversations.

## Roadmap / TODO

- **Git Flow (high-priority TODO):** Zero-dependency pure `git` implementation reading/writing `gitflow.*` config keys for initialization and `feature / release / hotfix` start/finish flows.
- **Optional enhancements:** In-panel Worktree creation, bulk branch cleanup, Stash queue viewer/manager, and merge-commit Cherry-pick (`-m`).

## Project Status & Development

**Status:** `v0.1.0` — The V2 Git & Worktree compact workbench is implemented and covered by unit, real multi-Worktree integration, and headless browser E2E tests.

<details>
<summary>Run tests (zero npm install required)</summary>

All test suites use Node.js built-in `node:test`. Headless browser E2E tests require Node.js `>= 22` (native `WebSocket` and `fetch`) plus a local Google Chrome or Microsoft Edge installation.

```bash
# Full suite: unit, backend integration, and headless browser E2E
node --test tests/unit/*.test.mjs tests/integration/*.test.mjs tests/browser/*.test.mjs

# Run by layer
node --test tests/unit/*.test.mjs
node --test tests/integration/*.test.mjs
node --test tests/browser/v2-workbench-e2e.test.mjs tests/browser/m5-e2e-browser.test.mjs
```

</details>

**Documentation:** [V2 Design Spec](./docs/superpowers/specs/2026-12-25-git-workbench-v2-design.md) · [Architecture Spec (V1 baseline)](./docs/spec.md) · [Domain Glossary](./GLOSSARY.md) · [ADRs](./docs/adr/) · [Agent Conventions](./AGENTS.md)

## License & Third-Party Notices

Released under the [MIT License](./LICENSE).

The swimlane layout algorithm is ported from Visual Studio Code. Full license texts and attributions are in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
