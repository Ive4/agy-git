<div align="center">

<h1>agy-git</h1>

<p>
  <strong>VS Code-style Source Control and inline SVG Commit Graph in the Antigravity 2.0 Auxiliary Pane (panel title: Git Graph).</strong><br/>
  Automatically follows the active conversation Worktree — zero build step, zero runtime dependencies, optional Rust (<code>gix</code>) read-only accelerator.
</p>

<p>
  <strong>English</strong> · <a href="./README.md">简体中文</a>
</p>

<p>
  <a href="./plugin.json"><img src="https://img.shields.io/badge/version-0.2.0-3794ff?style=flat-square" alt="Version 0.2.0" /></a>
  <a href="./sidecars/panel/package.json"><img src="https://img.shields.io/badge/node-%E2%89%A520-339933?style=flat-square" alt="Node.js 20+" /></a>
  <a href="./docs/adr/0002-zero-build-esm-and-svg-graph.md"><img src="https://img.shields.io/badge/runtime%20deps-0-6e7681?style=flat-square" alt="Zero runtime dependencies" /></a>
  <a href="./native/git-read-engine/Cargo.toml"><img src="https://img.shields.io/badge/Rust%20gix-optional-dea584?style=flat-square" alt="Optional Rust gix read-only accelerator" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-b180d7?style=flat-square" alt="MIT License" /></a>
</p>

<img src="./docs/images/hero.svg" width="100%" alt="agy-git (Git Graph) for Antigravity 2.0 Auxiliary Pane: follows every conversation to its active Worktree with multi-repo health overview and a VS Code-style SVG Commit Graph." />

</div>

## Quick Start

**Prerequisites:** Node.js `>= 20` (Node.js `>= 22.13` if also installing companion `Agy Powertools`), and `git` available in `PATH`. Optional `cargo` is only needed when building the Rust read-only accelerator locally without a prebuilt release binary.

### Full Install / Update (Recommended, with companion Agy Powertools)

> **Note for AI installers and users:** Upstream [WhiteBr1ck/agy-powertools](https://github.com/WhiteBr1ck/agy-powertools) has **not yet merged** the Companion UI Slots v1 PR (`Ive4:feat/companion-ui-slots`). When installing `agy-git`, please **also install/update** the companion fork [Ive4/agy-powertools](https://github.com/Ive4/agy-powertools) (`main` branch) to enable:
>
> 1. Single-line color-coded repository status rows, hover status details, and minimal quick commit/pull/push actions in the Antigravity **Overview** panel;
> 2. One-step jump from Overview rows or the Composer Git folder bar into the **Git Graph** sidecar with the clicked repository/Worktree auto-selected.

The scripts below support **both first-time install and repeated updates** (cloning or aligning to `origin/main`):

```powershell
# Windows (PowerShell)
$pluginRoot = Join-Path $HOME "antigravity-plugins"
New-Item -ItemType Directory -Force -Path $pluginRoot | Out-Null

# 1. Install or update agy-git (panel title: Git Graph)
$agyGitDir = Join-Path $pluginRoot "agy-git"
if (-not (Test-Path (Join-Path $agyGitDir ".git"))) {
  git clone https://github.com/Ive4/agy-git.git $agyGitDir
} else {
  git -C $agyGitDir fetch origin; if ($?) { git -C $agyGitDir checkout -B main origin/main }
}
if ($?) { powershell -ExecutionPolicy Bypass -File (Join-Path $agyGitDir "scripts\install.ps1") }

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

# 1. Install or update agy-git (panel title: Git Graph)
if [ ! -d "$PLUGIN_ROOT/agy-git/.git" ]; then
  git clone https://github.com/Ive4/agy-git.git "$PLUGIN_ROOT/agy-git"
else
  git -C "$PLUGIN_ROOT/agy-git" fetch origin \
    && git -C "$PLUGIN_ROOT/agy-git" checkout -B main origin/main
fi
bash "$PLUGIN_ROOT/agy-git/scripts/install.sh"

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

The installer syncs runtime files (`plugin.json`, `powertools-slots.json`, `assets/`, `sidecars/panel/`) into `~/.gemini/config/plugins/agy-git` without modifying `~/.gemini/config/config.json`. When updating or uninstalling a running instance, it reads `.sidecar.pid` to restart or stop the sidecar automatically, and provisions the optional Rust read-only accelerator when available (local release binary → local `cargo` build → GitHub Releases prebuilt download → seamless fallback to system `git` CLI).

<details>
<summary>Migrating from legacy <code>antigravity-git-worktree</code></summary>

This project has been renamed to `agy-git` (GitHub repository: `https://github.com/Ive4/agy-git`). If you previously installed the old directory, uninstall or remove it first to avoid duplicate **Git Graph** entries in Customizations:

```powershell
# Windows (PowerShell)
$oldPlugin = Join-Path $HOME ".gemini\config\plugins\antigravity-git-worktree"
if (Test-Path $oldPlugin) {
  $oldScript = Join-Path $HOME "antigravity-plugins\antigravity-git-worktree\scripts\install.ps1"
  if (Test-Path $oldScript) { powershell -ExecutionPolicy Bypass -File $oldScript -Uninstall }
  else { Remove-Item -Recurse -Force $oldPlugin }
}
```

```bash
# macOS / Linux
OLD_PLUGIN="$HOME/.gemini/config/plugins/antigravity-git-worktree"
if [ -L "$OLD_PLUGIN" ] || [ -e "$OLD_PLUGIN" ]; then
  if [ -f "$HOME/antigravity-plugins/antigravity-git-worktree/scripts/install.sh" ]; then
    bash "$HOME/antigravity-plugins/antigravity-git-worktree/scripts/install.sh" --uninstall
  else
    rm -rf "$OLD_PLUGIN"
  fi
fi
```

Then run the **Full Install / Update** commands above for `agy-git`, re-enable **Git Graph** in Antigravity **Customizations**, and re-trust `agy-git` (**Git Graph**) in **Powertools → Settings → Advanced → Companion Mods**.

</details>

**Post-install activation:**

1. Open **Customizations** in Antigravity and enable **Git Graph**;
2. **Fully quit and restart Antigravity** (`Cmd+Q` on macOS, exit tray process on Windows) to load the companion `Agy Powertools`;
3. In **Powertools → Settings → Advanced → Companion Mods**, find **Git Graph** (`agy-git`), click `⋯`, and trust the **Overview** slot (optionally also enable **Composer Git Bar** in Powertools Settings for one-step jumps from the composer folder pill directly into **Git Graph**).

<details>
<summary>Install script options (copy, symlink/junction for development, skip native engine, uninstall)</summary>

| Action                                                                                          | Windows                                                          | macOS / Linux                                  |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------- |
| Install or update runtime files (`plugin.json`, `powertools-slots.json`, `assets/`, `sidecars/panel/`) | `.\scripts\install.ps1`                                          | `bash ./scripts/install.sh`                    |
| Link source repo for live development                                                           | `.\scripts\install.ps1 -Link` (NTFS Junction, no admin required) | `bash ./scripts/install.sh --link` (symlink)   |
| Custom install directory                                                                        | `.\scripts\install.ps1 -TargetDir <dir>`                         | `bash ./scripts/install.sh --target-dir <dir>` |
| Skip optional Rust read-only accelerator setup (or set `AG_SKIP_NATIVE_BUILD=1`)                | `.\scripts\install.ps1 -NoNative`                                | `bash ./scripts/install.sh --no-native`        |
| Uninstall (removes install directory or link only)                                              | `.\scripts\install.ps1 -Uninstall`                               | `bash ./scripts/install.sh --uninstall`        |

</details>

**Want to try the UI in a browser first?** Run Standalone mode without opening Antigravity:

```bash
node sidecars/panel/main.mjs
# [agy-git] Standalone server listening at http://127.0.0.1:17892
```

Open <http://127.0.0.1:17892/> to inspect the current repository, or <http://127.0.0.1:17892/?fixture=mock&theme=dark> to try built-in mock repositories in memory (staging, committing, ignore rules, batch commit, and graph inspection all work offline).

## Live in Antigravity 2.0

`agy-git` (**Git Graph**) pinned in the right-hand Auxiliary Pane of the Antigravity 2.0 desktop app: Projects and conversations sit on the left, while the sidecar tracks the active Worktree with a live Repositories dock, Changes view, and SVG Commit Graph on the right.

<p align="center">
  <img src="./docs/images/screenshot.png" width="100%" alt="Live screenshot of Git Graph in the Antigravity 2.0 desktop Auxiliary Pane: Projects sidebar on the left, chat pane in the center, and Git Graph on the right showing Repositories, Changes, and the SVG Commit Graph" />
</p>

## Why agy-git

When running multiple Antigravity conversations across separate Git Worktrees of the same Repository or across multi-repo workspaces, switching context manually in an external IDE or terminal breaks flow. `agy-git` (**Git Graph**) stays pinned in the right-hand Auxiliary Pane and tracks whichever directory the active conversation opens.

| Dimension                     | `agy-git` (Git Graph)                                                                   | External VS Code / Git GUI                       | Terminal `git` CLI                     |
| ----------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------ | -------------------------------------- |
| Multi-Worktree agent workflow | Automatically switches to the active conversation's Worktree via `workspace-change`     | Requires switching windows or re-opening folders | Requires `cd` per Worktree             |
| Host integration boundary     | Official Sidecar SDK + local `fs.watch` only (zero CDP injection in core)               | Separate desktop window outside Antigravity      | Separate terminal pane                 |
| Install & runtime footprint   | 0 runtime dependencies, 0 build step (`Node.js >= 20` ESM) + optional Rust (`gix`) read | Full IDE / Electron binary                       | Built-in CLI, no visual swimlane graph |
| Zero-switch multi-repo triage | Health badges, inline Quick Peek, Dirty-only filter, batch commit/update                | Requires opening or switching repo windows       | Requires scripted loops per repo       |
| Narrow pane ergonomics        | Built for `320–560px` Auxiliary Pane with zero horizontal overflow                      | Designed for full-width desktop windows          | Wraps long commit graphs and paths     |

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

## Core Capabilities

Designed for the `320px–560px` Auxiliary Pane, `agy-git` uses an **A + C compact hybrid workbench**: a two-row compact header + on-demand conflict banner + **collapsible multi-repo dock (auto-hidden for single-repo)** + smart collapsible Worktree dock + **focused two-tab workspace (`Changes | Graph`, with Branches merged into Graph)**.

### Compact Header & Update Engine

- **Repository & Worktree role indicator:** Static display for single-repo workspaces, dropdown switcher for multi-repo; shows the active `Worktree` role (`Main` / `Chat` / `Viewing`), plus a one-click **`↩ Back to chat`** pill when inspecting another Worktree. Clicking the header branch pill opens an **inline searchable branch selector** for instant local/remote switching.
- **GitToolBox sync indicators & periodic background Fetch:** Runs silent `git fetch --all --prune` every `3 min` by default (configurable in `⚙` settings: `1 / 3 / 5 / 10 min / Off`), surfacing live `↓N` (behind, click to update) and `↑M` (ahead, click to push) pills.
- **Split `Update ▾` button:** Supports **`Merge`**, **`Rebase`**, and **`Fast-forward only (ff-only)`** with a persisted **`Auto-Stash`** toggle; offers a quick Publish chip and explicit disabled reasons when no upstream is set or `HEAD` is detached.

### Multi-Repo Dock (Zero-Switch Overview)

- **Auto-hides for single-repo workspaces (`0px`):** Lists all discovered repositories with persisted collapse preference; surfaces conflict (`!N`), dirty (`●N`), behind (`↓N`), and ahead (`↑M`) badges at a glance, with a **`Dirty only`** filter to focus immediately on active repos.
- **Inline Quick Peek:** Click a repo's dirty count badge to inspect its changed files inline (open in native `fileView` or add ignore rules) without switching the active repository view.
- **Readable long branch names & inline branch picker (`[⎇ branch ▾]`):** Long branch names wrap cleanly with full-name tooltips so status pills stay legible; search and switch local or remote branches (such as `origin/V1`, auto-creating a tracking branch) directly on any repo row.
- **Cross-repo batch actions:** Header actions offer **`Sync Branch`** (aggregates matching branch names across repos with per-repo conflict/occupancy isolation), **`Update All`** (updates all eligible repos using the configured strategy and Auto-Stash preference), and **`Commit All`** (stages and commits all dirty, non-conflicted repos with a unified message or per-repo auto-generated Conventional Commit messages, plus optional auto-push).

### Smart Worktree Dock

- **Auto-hides for single-Worktree repos (`0px`):** In multi-Worktree repos, summarizes `unmerged`, `cleanable`, and `prunable` counts and collapses into a `28px` single-line bar with persisted preference.
- **8-tier lifecycle status & safe cleanup:** Distinguishes prunable, conflicted, main, active dirty (still surfacing extra `+N unmerged` and `↗ Merge`), unmerged, unpushed, safe-to-clean, and clean. Click rows to inspect; `✕ Clean` is offered only for clean, merged, non-main, non-conversation, unlocked Worktrees (with safe `git branch -d` checked by default); stale entries expose header **`Prune`**.
- **Batch commit & graceful stale fallback:** Includes **`Commit All`** across dirty Worktrees in the active repository. Refreshing after an inspected Worktree is removed externally automatically falls back to the conversation Worktree with a toast notice.

### Focused Two-Tab Workspace (`Changes | Graph`)

- **Changes:**
  - Pinned commit message box (`Ctrl/Cmd + Enter`) with smart primary action (Commit / Stage All & Commit / Publish Branch / Sync Changes);
  - **Auto-generated commit messages:** Leaving the commit message empty can automatically generate a concise Conventional Commit summary from the current diff;
  - **Ignore popover (`.gitignore` / `.git/info/exclude`):** Triggered from working-tree or Quick Peek file rows to ignore exact files, extensions, parent folders, or custom globs into `.gitignore` or local `.git/info/exclude`. For tracked files, optionally runs `git rm --cached` (keeping local files on disk), with instant Toast **`Undo`**;
  - Pinned `Merge Conflicts` group with per-file **`Mark Resolved`** (`git add`); `26px` row height, `MM` dual-state protection, safe discard & danger untracked delete modals, virtual scrolling above `500` rows, and `5,000`-entry truncation guard.
- **Graph (with merged Branches drawer):**
  - Swimlane layout ported from VS Code's `scmHistory.ts`, at **`26px` row height** with virtual scrolling; **Auto / All** scope toggle, Incoming/Outgoing Changes virtual rows, inline expanded file lists, minimal-occlusion Markdown commit card (author, co-authors, diff stats, copy full SHA), and **`Cherry-pick` actions on both row hover and the commit detail card**;
  - **Collapsible inline Branches drawer (collapsed by default, persisted):** Click **`Branches (N)`** in the Graph toolbar for instant search, **`+ New Branch`** modal, collapsible `Local Branches` / `Remote Branches` groups, and `wt:` occupancy badges; supports local switching, checking out remote branches (preserving full slashed names like `origin/feature/v1-auth` → `feature/v1-auth`), `Merge`, and safe delete (`-d`) with secondary confirmation for force delete (`-D`);
  - **Clickable ref badges:** Click any branch or tag badge directly on a commit row to open a quick action menu (switch / checkout local / view Worktree / merge into current branch / new branch from ref / delete local branch).

### Conflict Loop & AI Resolution

- Automatically surfaces the top conflict banner for `merge`, `cherry-pick`, `rebase`, and `stash-pop` conflicts or lingering `antigravity-update-autostash` notices.
- Provides **`✦ AI Resolve`** (sends structured conflict context via the official `agentapi send-message` CLI when available, falling back cleanly to clipboard copy with a toast in Standalone or unavailable environments), unlocks **`Continue`** once conflicts reach zero, and supports **`Abort`** with confirmation.

### Performance & Optional Rust (`gix`) Read-Only Accelerator

- **Hybrid architecture (see [ADR 0002](./docs/adr/0002-zero-build-esm-and-svg-graph.md)):** Keeps the core pure Node.js ESM runtime dependency-free while supporting an optional persistent Rust (`gix` / gitoxide) helper `ag-git-engine-<platform>-<arch>` (`darwin-arm64`, `darwin-x64`, `win32-x64`, `linux-x64`).
- **Accelerated reads with automatic fallback:** Multiplexes high-frequency read paths (`status`, `repos_overview`, `branches_and_base`, `commit_graph`, `last_commits`) over stdin/stdout NDJSON with a crash circuit breaker. Automatically falls back per repo to system `git` CLI when the binary is absent, `AG_GIT_ENGINE=cli` is set, or a repo uses unsupported features (`.gitmodules`, non-SHA-1, `core.sparseCheckout`).
- **Writes & network always use system `git`:** `commit`, `stage`, `merge`, `rebase`, `cherry-pick`, `fetch`, `pull`, `push`, and Worktree management always run through native `git` CLI so SSH, credential helpers, hooks, and Git LFS behave identically.
- **One-click Git optimization & virtual scrolling:** Includes an in-panel action to enable `core.fsmonitor` and `untrackedCache` on the active repository, paired with adaptive concurrency and virtual scrolling for large commit graphs and file lists.

### Agy Powertools Integration (Companion UI Slots v1)

- **Declarative, zero-injection integration:** Exposes `powertools-slots.json` and an isolated `sidecars/panel/powertools-slot-provider.mjs` worker for `Agy Powertools` Companion UI Slots v1. `agy-git` itself stays strictly **zero-CDP** and read-only toward Powertools; when absent, unsupported, or untrusted, `agy-git` runs cleanly standalone.
- **Overview Slot:** Renders each repository/Worktree as a **single color-coded line** (conflict / dirty / ahead-behind / unpublished / synced), with hover status tooltips, minimal icon-only quick actions (commit / pull / push), and header batch actions.
- **One-step jump & auto-focus:** Clicking an Overview row or Powertools' Composer Git folder pill opens the **Git Graph** sidecar in one step and hands off selection atomically (`host-focus.json`) so the clicked repository/Worktree is automatically selected and scrolled into view.
- **In-panel display toggles (`⚙`):** Toggle the Overview card (`hostOverviewEnabled`) and quick action buttons (`hostQuickActionsEnabled`) right inside **Git Graph** settings (mirrored to `~/.gemini/antigravity/plugin_data/agy-git/prefs.json`).

> **Current status:** Requires [Ive4/agy-powertools](https://github.com/Ive4/agy-powertools) (`main` branch) until upstream [WhiteBr1ck/agy-powertools](https://github.com/WhiteBr1ck/agy-powertools) merges the `feat/companion-ui-slots` PR.

### In-Panel Self-Updater (GitHub Releases)

- Checks stable `vX.Y.Z` GitHub Releases on `Ive4/agy-git` from the `⚙` settings menu and highlights `⚙` when an update is available.
- Verifies `SHA256SUMS.txt`, the runtime bundle `agy-git-v*.bundle.gz` (including per-file SHA-256), and any matching platform `ag-git-engine-*` native binary before applying an atomic in-place update with rollback protection and automatic sidecar restart.
- Safely blocks in-place overwrites on `--link` / `-Link` development symlinks or Git checkouts while still allowing update checks.

### Visual System & Native File View

<p align="center">
  <img src="./docs/images/themes.png" width="100%" alt="Light theme (left) and dark theme (right) side by side" />
</p>

- **Unified `1.5px` linear icons & typography:** Inline `1.5px` rounded linear SVG icons and **12 muted linear file-category icons** (zero `<img src>` theme flicker); bilingual UI/mono font stacks, `tabular-nums`, `6px–8px` radii, and `color-mix` translucent status pills.
- **Automatic host theme sync:** Reads host-injected CSS variables with 1×1 Canvas luminance detection and adjusts semantic status colors to at least `4.5:1` contrast against the active background.
- **Native host file view:** Clicking any file in Changes, Quick Peek, or an expanded commit invokes Antigravity's native `fileView` in the Auxiliary Pane.

## Standalone Preview & Configuration

When `ANTIGRAVITY_SIDECAR_WEB_PORT` is not set, `sidecars/panel/main.mjs` starts a local HTTP server bound to `127.0.0.1:17892`:

```bash
# Inspect the current repository, or pass one or more directories
node sidecars/panel/main.mjs
node sidecars/panel/main.mjs /path/to/repo-a /path/to/repo-b
```

| URL Parameter                | Description                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------ |
| `fixture=mock`               | Load built-in in-memory mock data (multi-Worktree, multi-repo overview, branches, ignore & conflict demo) |
| `theme=dark` / `theme=light` | Override dark or light theme in Standalone mode                                                  |
| `sdk=1`                      | Inject a mock `window.sidecar` bridge to test `theme-change` and `workspace-change` messages     |

| Environment Variable       | Description                                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `AG_GIT_PORT`              | Standalone server port (default `17892`)                                                                          |
| `AG_GIT_PATHS`             | Workspace directories to inspect (`;` separated on Windows, `:` on macOS / Linux)                                 |
| `AG_GIT_FIXTURE`           | Set to `mock` to default Standalone API responses to mock fixture data                                            |
| `AG_GIT_ENGINE`            | Set to `cli` to disable the optional Rust read-only accelerator and force system `git` CLI                        |
| `AG_GIT_ENGINE_BIN`        | Explicit path override to a custom `ag-git-engine` binary                                                         |
| `AG_SKIP_NATIVE_BUILD`     | Set to `1` or `true` to skip optional Rust binary download/build in installers and self-updater                   |
| `AG_PLUGIN_UPDATE_REPO`    | Optional override for the GitHub Releases repository checked by the self-updater (defaults to `plugin.json`)      |
| `AG_POWERTOOLS_PLUGIN_DIR` | Optional override for read-only Agy Powertools install dir (default `~/.gemini/config/plugins/agy-powertools`)    |
| `AG_POWERTOOLS_DATA_DIR`   | Optional override for read-only Agy Powertools data dir (default `~/.gemini/antigravity/plugin_data/agy-powertools`) |
| `AG_BROWSER_PATH`          | Explicit `msedge.exe` or `chrome` binary path for browser E2E tests                                               |

## Intentional Non-Goals

To keep the narrow Auxiliary Pane safe, lightweight, and predictable, the following boundaries remain enforced (see [ADR 0001](./docs/adr/0001-pure-official-sidecar-and-scope-focus.md) and the [V2 Design Spec](./docs/superpowers/specs/2026-12-25-git-workbench-v2-design.md), Chinese):

- **CDP or renderer injection:** `agy-git` itself never attaches to `DevToolsActivePort` or patches the host UI; optional **Overview** and composer-jump integration is strictly declared via `powertools-slots.json` and rendered by `Agy Powertools` only after explicit user trust.
- **Built-in Diff viewer:** File inspection delegates directly to the host's native `fileView`.
- **High-risk history rewriting & forced removal:** No force push (`--force` / `--force-with-lease`), no `--force` Worktree removal, no interactive rebase, and no line/hunk staging.
- **Creating Worktrees inside the panel:** Creating new Worktrees remains owned by Antigravity conversations.

## Roadmap / TODO

- **Git Flow (high-priority TODO):** Zero-dependency pure `git` implementation reading/writing `gitflow.*` config keys for initialization and `feature / release / hotfix` start/finish flows.
- **Upstream alignment:** Track `feat/companion-ui-slots` in [WhiteBr1ck/agy-powertools](https://github.com/WhiteBr1ck/agy-powertools) and switch install docs back to upstream once merged.
- **Optional enhancements:** In-panel Worktree creation, bulk branch cleanup, Stash queue viewer/manager, and merge-commit Cherry-pick (`-m`).

## Project Status & Development

**Status:** `v0.2.0` — Complete compact Git & Worktree workbench with multi-repo health overview & Quick Peek, ignore management, auto-generated & batch commits, optional Rust (`gix`) read-only acceleration, in-panel self-updates, and Companion UI Slots v1 integration, backed by unit, real multi-Worktree integration, and headless browser E2E tests.

<details>
<summary>Run tests (Node tests require zero npm install)</summary>

All JS test suites use Node.js built-in `node:test`. Headless browser E2E tests require Node.js `>= 22` (native `WebSocket` and `fetch`) plus a local Google Chrome or Microsoft Edge installation.

```bash
# Full Node suite: unit, backend integration, and headless browser E2E
node --test tests/unit/*.test.mjs tests/integration/*.test.mjs tests/browser/*.test.mjs

# Run by layer
node --test tests/unit/*.test.mjs
node --test tests/integration/*.test.mjs
node --test tests/browser/v2-workbench-e2e.test.mjs tests/browser/m5-e2e-browser.test.mjs

# Optional Rust read-only accelerator unit tests (requires Rust toolchain)
cargo test --manifest-path native/git-read-engine/Cargo.toml
```

</details>

**Documentation:** [V2 Design Spec](./docs/superpowers/specs/2026-12-25-git-workbench-v2-design.md) · [Multi-Repo & Branches Design](./docs/superpowers/specs/2026-12-25-multi-repo-and-graph-branches-design.md) · [Architecture Spec (V1 baseline)](./docs/spec.md) · [Domain Glossary](./GLOSSARY.md) · [ADRs](./docs/adr/) · [Agent Conventions](./AGENTS.md)

## License & Third-Party Notices

Released under the [MIT License](./LICENSE).

The swimlane layout algorithm is ported from Visual Studio Code. Full license texts and attributions are in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
