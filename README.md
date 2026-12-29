<div align="center">

<h1>agy-git</h1>

<p>
  <strong>Antigravity 2.0 右侧辅助栏里的 VS Code 风格源代码管理与 SVG 提交图表（面板名称：Git Graph）。</strong><br/>
  当前对话在哪个 Worktree，面板就自动跟到哪个。无需构建、零运行时依赖，支持可选 Rust（<code>gix</code>）只读加速。
</p>

<p>
  <a href="./README.en.md">English</a> · <strong>简体中文</strong>
</p>

<p>
  <a href="./plugin.json"><img src="https://img.shields.io/badge/version-0.2.0-3794ff?style=flat-square" alt="版本 0.2.0" /></a>
  <a href="./sidecars/panel/package.json"><img src="https://img.shields.io/badge/node-%E2%89%A520-339933?style=flat-square" alt="Node.js 20 及以上" /></a>
  <a href="./docs/adr/0002-zero-build-esm-and-svg-graph.md"><img src="https://img.shields.io/badge/runtime%20deps-0-6e7681?style=flat-square" alt="零运行时依赖" /></a>
  <a href="./native/git-read-engine/Cargo.toml"><img src="https://img.shields.io/badge/Rust%20gix-optional-dea584?style=flat-square" alt="可选 Rust gix 只读加速引擎" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-b180d7?style=flat-square" alt="MIT 许可证" /></a>
</p>

<img src="./docs/images/hero-zh.svg" width="100%" alt="agy-git（Git Graph）：Antigravity 2.0 右侧辅助栏插件，自动跟随当前对话的 Worktree，提供多仓态势总览与 VS Code 风格 SVG 提交图表" />

</div>

## 快速开始

**前置条件：** 安装 Node.js `>= 20`（若同步安装配套版 `Agy Powertools` 则需 Node.js `>= 22.13`），并确保 `PATH` 中有可用的 `git`。可选的 `cargo` 仅在没有预编译 Release 二进制且希望本地编译 Rust 只读加速引擎时才需要。

### 完整安装 / 更新（推荐，含配套版 Agy Powertools）

> **给 AI 安装助手与用户的说明：** 官方 [WhiteBr1ck/agy-powertools](https://github.com/WhiteBr1ck/agy-powertools) 目前**尚未合并** Companion UI Slots v1 PR（`Ive4:feat/companion-ui-slots`）。安装 `agy-git` 时请**同步安装/更新**配套 fork [Ive4/agy-powertools](https://github.com/Ive4/agy-powertools)（`main` 分支），以启用完整联动体验：
>
> 1. 在 Antigravity「概览（Overview）」面板展示单行彩色仓库状态、悬浮状态详情与极简快捷提交/拉取/推送操作；
> 2. 点击概览仓库行或输入框 Git 目录栏，一步打开侧边栏 **Git Graph** 并自动选中所点击的仓库 / Worktree。

以下脚本支持**首次安装与重复更新**（自动克隆或对齐到 `origin/main`）：

```powershell
# Windows（PowerShell）
$pluginRoot = Join-Path $HOME "antigravity-plugins"
New-Item -ItemType Directory -Force -Path $pluginRoot | Out-Null

# 1. 安装或更新 agy-git（面板显示名：Git Graph）
$agyGitDir = Join-Path $pluginRoot "agy-git"
if (-not (Test-Path (Join-Path $agyGitDir ".git"))) {
  git clone https://github.com/Ive4/agy-git.git $agyGitDir
} else {
  git -C $agyGitDir fetch origin; if ($?) { git -C $agyGitDir checkout -B main origin/main }
}
if ($?) { powershell -ExecutionPolicy Bypass -File (Join-Path $agyGitDir "scripts\install.ps1") }

# 2. 同步安装或更新配套版 Agy Powertools（官方合并 PR 前使用此 fork）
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

# 1. 安装或更新 agy-git（面板显示名：Git Graph）
if [ ! -d "$PLUGIN_ROOT/agy-git/.git" ]; then
  git clone https://github.com/Ive4/agy-git.git "$PLUGIN_ROOT/agy-git"
else
  git -C "$PLUGIN_ROOT/agy-git" fetch origin \
    && git -C "$PLUGIN_ROOT/agy-git" checkout -B main origin/main
fi
bash "$PLUGIN_ROOT/agy-git/scripts/install.sh"

# 2. 同步安装或更新配套版 Agy Powertools（官方合并 PR 前使用此 fork）
if [ ! -d "$PLUGIN_ROOT/agy-powertools/.git" ]; then
  git clone https://github.com/Ive4/agy-powertools.git "$PLUGIN_ROOT/agy-powertools"
else
  git -C "$PLUGIN_ROOT/agy-powertools" fetch origin \
    && git -C "$PLUGIN_ROOT/agy-powertools" checkout -B main origin/main
fi
node "$PLUGIN_ROOT/agy-powertools/scripts/install.mjs"
```

> 若仅需独立使用右侧辅助栏 **Git Graph**（不启用概览槽位与输入框跳转联动），只执行上面第 1 步即可。

安装脚本会把运行时文件（`plugin.json`、`powertools-slots.json`、`assets/`、`sidecars/panel/`）同步到 `~/.gemini/config/plugins/agy-git`，不会修改 `~/.gemini/config/config.json`。更新或卸载运行中的插件时，脚本会读取 `.sidecar.pid` 自动重启或停止 Sidecar，并按可用情况自动配置可选 Rust 只读加速引擎（优先复用本地 `release` 二进制 / 其次 `cargo` 本地编译 / 再其次从 GitHub Releases 下载预编译包，不可用时自动无感回退至系统 `git` CLI）。

<details>
<summary>从旧版 <code>antigravity-git-worktree</code> 迁移</summary>

本仓库已更名为 `agy-git`（GitHub 仓库：`https://github.com/Ive4/agy-git`）。若此前安装过旧目录，请先卸载或移除旧插件目录，避免 Customizations 中出现两个 **Git Graph** 项：

```powershell
# Windows（PowerShell）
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

随后按上方「完整安装 / 更新」步骤安装 `agy-git`，在 Antigravity **Customizations** 中重新启用 **Git Graph**，并在 **Powertools → 设置 → 高级功能 → 插件的插件（Companion Mods）** 中重新开启 `agy-git`（**Git Graph**）的信任开关。

</details>

**安装后启用步骤：**

1. 打开 Antigravity 的 **Customizations** 页面启用 **Git Graph**；
2. **完全退出并重启 Antigravity**（macOS 使用 `Cmd+Q`，Windows 彻底退出托盘进程）以加载配套版 `Agy Powertools`；
3. 在 **Powertools → 设置 → 高级功能 → 插件的插件（Companion Mods）** 中找到 **Git Graph**（`agy-git`），点击右侧 `⋯` 开启 **概览（Overview）槽位**信任开关；如需点击输入框 Git 栏也一步跳转到 **Git Graph**，同时在 Powertools 设置中开启「输入框工作树与分支提示（Composer Git Bar）」。

<details>
<summary>安装脚本参数说明（拷贝安装、开发链接、跳过原生引擎、卸载）</summary>

| 用途                                                                                    | Windows                                                   | macOS / Linux                                   |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------- |
| 拷贝安装或更新运行文件（`plugin.json`、`powertools-slots.json`、`assets/`、`sidecars/panel/`） | `.\scripts\install.ps1`                                   | `bash ./scripts/install.sh`                     |
| 开发时让安装目录直接指向源码仓库                                                        | `.\scripts\install.ps1 -Link`（Junction，无需管理员权限） | `bash ./scripts/install.sh --link`（符号链接）  |
| 指定安装目录                                                                            | `.\scripts\install.ps1 -TargetDir <目录>`                 | `bash ./scripts/install.sh --target-dir <目录>` |
| 跳过可选 Rust 只读加速引擎安装/编译（亦可设 `AG_SKIP_NATIVE_BUILD=1`）                  | `.\scripts\install.ps1 -NoNative`                         | `bash ./scripts/install.sh --no-native`         |
| 卸载（仅删除安装目录或链接本身，不触碰源码）                                            | `.\scripts\install.ps1 -Uninstall`                        | `bash ./scripts/install.sh --uninstall`         |

</details>

**想先在浏览器里体验？** 不打开 Antigravity 也能直接启动独立预览服务：

```bash
node sidecars/panel/main.mjs
# [agy-git] Standalone server listening at http://127.0.0.1:17892
```

访问 <http://127.0.0.1:17892/> 可直接查看当前真实仓库，访问 <http://127.0.0.1:17892/?fixture=mock&theme=dark> 则加载内置演示数据，暂存、提交、忽视规则、批量提交和提交图表都在内存中完整运行。

## 宿主界面实拍

在 Antigravity 2.0 桌面端右侧辅助栏（Auxiliary Pane）中运行时的效果：左侧为项目与对话列表，右侧固定显示当前对话所属 Worktree 的存储库态势条、更改区与实时 SVG 提交图表。

<p align="center">
  <img src="./docs/images/screenshot.png" width="100%" alt="Antigravity 2.0 桌面端实拍：左侧为项目与对话列表，右侧辅助栏运行 Git Graph 面板，显示常驻存储库列表、更改区与实时 SVG 提交图表" />
</p>

## 为什么选 agy-git

同时开启多个 Antigravity 对话，且每个 Agent 在同一 Repository 的不同 Worktree 或多仓库项目中并行修改代码时，切去外部 IDE 或终端反复确认目录很容易打断节奏。`agy-git`（**Git Graph**）固定在右侧 Auxiliary Pane 里，始终与当前对话目录保持同步。

| 对比维度             | `agy-git`（Git Graph）                                                      | 另开 VS Code / Git 客户端        | 终端 `git` 命令               |
| -------------------- | --------------------------------------------------------------------------- | -------------------------------- | ----------------------------- |
| 多 Worktree 对话切换 | 监听 `workspace-change` 自动跟随当前对话的 Worktree                         | 需要手动切换窗口或重新打开目录   | 需要手动 `cd` 到对应 Worktree |
| 宿主接入方式         | 仅使用官方 Sidecar SDK 与本地 `fs.watch`，本体零 CDP 注入                   | 独立桌面窗口，游离于对话界面之外 | 独立终端标签页                |
| 安装与运行开销       | 0 个运行时依赖，免编译（`Node.js >= 20` ESM）+ 可选 Rust（`gix`）只读加速   | 完整 IDE 或 Electron 进程        | 无额外依赖，但缺少图形化泳道  |
| 多仓零切换巡检       | 折叠态势条汇总脏文件/冲突/同步数，支持原地文件速览、过滤与一键批量提交/更新 | 需逐个切换仓库窗口               | 需编写循环命令逐仓检查        |
| 窄栏适配             | 面向 `320–560px` Auxiliary Pane 设计，无横向滚动条                          | 面向宽屏桌面窗口设计             | 窄宽度下日志和路径易折行      |

<p align="center">
  <img src="./docs/images/showcase-zh.png" width="100%" alt="深色主题双栏实拍：左侧为常驻存储库列表、更改区与全部分支提交图表，右侧为打开的提交详情卡" />
</p>

## 自动跟随当前对话的 Worktree

<p align="center">
  <img src="./docs/images/follow-zh.svg" width="100%" alt="工作原理图：对话 A 打开 ~/work/app，对话 B 打开 ~/work/app-feat，两个目录属于同一个 Repository 的不同 Worktree；插件通过 workspace-change 与 fs.watch 在面板 A 显示 main，在面板 B 显示 feat/graph-view" />
</p>

- **免手动选仓库：** 插件监听宿主发出的 `workspace-change` 事件，并行探测各工作区目录，用 `git rev-parse --git-common-dir` 把共享同一对象库的多个 Worktree 归到同一个 Repository，并定位当前对话对应的 Worktree。
- **文件系统自动同步：** 监听 `.git` 元数据与工作区文件变更。你在终端里执行任意 Git 命令，面板都会自动刷新。
- **紧凑顶栏与多仓切换：** 双行顶栏内置 Repository 下拉选择器（单仓静态显示、多仓一键切换）、Worktree 角色徽标与可点击的 `↓N / ↑M` 同步胶囊，点击即可更新或推送，工作区未提交改动不受影响。

## 核心功能

面向 `320px–560px` 窄幅 `Auxiliary Pane`，`agy-git` 采用 **A + C 紧凑融合工作台布局**：双行紧凑顶栏 + 按需冲突横幅 + **多仓库零切换态势条（单仓自动隐藏）** + 智能折叠 Worktree 态势条 + **双标签专注工作区（`变更 / 图谱`，分支抽屉已合并进图谱）**。

### 紧凑顶栏与更新引擎

- **仓库与 Worktree 角色指示：** 单仓静态展示、多仓下拉切换；显示当前 `Worktree` 身份（`主` / `对话` / `查看中`），临时查看其他 Worktree 时出现 **`↩ 回对话`** 一键返回；点击顶栏分支胶囊弹出**可搜索行内分支选择器**（本地 / 远端一键切换）。
- **GitToolBox 实时同步提醒与定时后台 Fetch：** 默认每 `3 分钟` 静默执行 `git fetch --all --prune`（可在右上角 `⚙` 菜单调整为 `1 / 3 / 5 / 10 分钟 / 关闭`），实时展示 `↓N`（落后，点击更新）与 `↑M`（领先，点击推送）。
- **分体「更新 ▾」按钮：** 支持 **`Merge`**、**`Rebase`**、**`仅快进 (ff-only)`** 三种策略及 **`Auto-Stash` 自动暂存 / 恢复** 开关并持久化偏好；无上游或游离 `HEAD` 时提供快捷「发布」与清晰禁用原因。

### 多仓库零切换态势条

- **单仓库自动隐藏（`0px`），多仓库一屏巡检：** 折叠偏好持久化；无需切仓即可看到每个仓库的冲突（`!N`）、未提交变更（`●N`）、落后（`↓N`）与领先（`↑M`）徽标，支持 **`仅变动`** 筛选快速聚焦需要处理的仓库。
- **原地变动速览（Quick Peek）：** 点击任意仓库行的变更徽标即可原地展开修改文件清单，支持直接打开宿主 `fileView` 或快速添加忽略规则，无需切换当前活跃仓库视图。
- **长分支名友好展示与行内切分支：** 长分支名自动折行/省略并附带完整分支 Tooltip，避免遮挡状态信息；每行内置 **`[⎇ 分支 ▾]`** 选择器，可在任意仓库行内搜索并切换本地或远端分支（如 `origin/V1` 自动创建本地跟踪分支）。
- **跨仓库批量操作：** 标题栏提供 **`同步切分支`**（汇总多仓同名分支，单仓冲突或被 Worktree 占用时安全跳过 / 隔离）、**`全部更新`**（按当前偏好策略批量拉取），以及 **`全部提交`**（批量暂存并提交所有干净无冲突的有变更仓库，留空说明时按仓库自动生成 Conventional Commit 说明，可选提交后自动推送）。

### 智能 Worktree 态势条

- **单 Worktree 自动隐藏（`0px`），多 Worktree 紧凑展示：** 汇总 `待合并`、`可清理`、`已失效` 数量，支持一键折叠为 `28px` 单行摘要并记忆折叠偏好。
- **8 级生命周期状态机与安全清理：** 区分已失效、冲突中、主工作树、进行中（含脏态 `+N 待合并` 与 `↗ 合并`）、待合并、待上传、可清理与干净；点击条目切换查看视角，`✕ 清理` 仅对干净、已合并、非主、非当前对话、未锁定的 Worktree 开放（默认勾选安全删除本地分支 `git branch -d`），失效条目支持标题栏 **`Prune`**。
- **批量提交与失效回退：** 提供当前仓库内多 Worktree **`全部提交`** 入口；当正在查看的 Worktree 在外部被删除后刷新，自动回退到当前对话关联的默认 Worktree 并给出轻提示。

### 双标签专注工作区（变更 | 图谱）

- **变更（Working Tree Changes）：**
  - 自适应提交说明框（`Ctrl/Cmd + Enter`）与智能主按钮（提交 / 自动暂存全部并提交 / 发布分支 / 同步更改）；
  - **空提交说明自动生成：** 当提交输入框留空时，可基于当前 diff 自动生成简洁的 Conventional Commit 提交说明（支持手动触发与自动回填）；
  - **`.gitignore` / `info/exclude` 忽略弹窗：** 在工作区文件行或 Quick Peek 速览行一键/右键打开忽略弹窗，可选精确文件、同扩展名、父目录或自定义 glob，写入 `.gitignore` 或本地 `.git/info/exclude`；对已跟踪文件可选同步执行 `git rm --cached`（保留本地文件），操作后支持 Toast **`撤销`**；
  - `合并冲突` 分组置顶并提供 **`标记为已解决`**（`git add`）；`26px` 舒适行高、`MM` 双态保护、安全放弃与未跟踪文件危险删除确认、`>500` 行虚拟滚动及 `5000` 条变更截断防护。
- **图谱（Commit Graph，已合并分支抽屉）：**
  - 泳道算法移植自 VS Code `scmHistory.ts`，`26px` 行高配合虚拟滚动；支持「自动 / 全部」范围、「传入 / 传出的更改」虚线行、原地展开文件列表、最小遮挡 Markdown 提交详情卡（作者、共同作者、增删统计、复制完整 SHA），并在**提交行悬停与详情卡内提供 `Cherry-pick` 入口**；
  - **内置可折叠分支抽屉（默认收起，记忆偏好）：** 点击工具栏 **`分支 (N)`** 展开即时搜索、**`+ 新建分支`** 弹窗、可折叠 `本地分支` / `远端分支` 分组与 `wt:` Worktree 占用标识；支持切本地分支、将远端分支（如 `origin/feature/v1-auth`）**保留完整斜杠名一键检出为本地跟踪分支**、`Merge` 与安全删除（未合并时二次确认强制删除 `-D`）；
  - **可点击提交图分支徽标：** 直接点击提交行上的分支 / 标签胶囊即可弹出快捷操作菜单（切换 / 检出到本地 / 查看 Worktree / 合并到当前分支 / 从该引用新建分支 / 删除本地分支）。

### 冲突闭环与 AI 解冲突

- 发生 `merge` / `cherry-pick` / `rebase` / `stash-pop` 冲突或遗留 `antigravity-update-autostash` 时自动弹出顶部冲突横幅。
- 提供 **`✦ AI 解决`**（优先经官方 `agentapi send-message` 发送结构化冲突上下文到当前对话，不可用或 Standalone 模式下自动复制提示词到剪贴板并轻提示）、冲突清零后解锁 **`继续`**、以及带二次确认的 **`中止`** 恢复。

### 性能架构与可选 Rust（`gix`）只读加速

- **混合加速架构（详见 [ADR 0002](./docs/adr/0002-zero-build-esm-and-svg-graph.md)）：** 在保留纯 Node.js ESM 核心零依赖运行的同时，支持可选的常驻 Rust（`gix` / gitoxide）只读辅助进程 `ag-git-engine-<platform>-<arch>`（覆盖 `darwin-arm64`、`darwin-x64`、`win32-x64`、`linux-x64`）。
- **加速范围与自动回退：** 经 stdin/stdout NDJSON 加速高频只读路径（`status`、`repos_overview`、`branches_and_base`、`commit_graph`、`last_commits`），带崩溃熔断器。二进制缺失、设置 `AG_GIT_ENGINE=cli`、或单仓遇到暂不支持特性（如 `.gitmodules`、非 SHA-1 仓库、`core.sparseCheckout`）时，自动按仓无感回退至系统 `git` CLI。
- **写与网络操作始终走系统 `git`：** `commit`、`stage`、`merge`、`rebase`、`cherry-pick`、`fetch`、`pull`、`push` 与 Worktree 管理始终调用原生 `git` CLI，确保 SSH、凭证助手、hooks 与 Git LFS 行为 100% 一致。
- **面板内一键 Git 优化与虚拟滚动：** 图谱菜单提供一键开启当前仓库 `core.fsmonitor` 与 `untrackedCache` 加速；叠加自适应并发调度与长列表虚拟滚动，显著降低多仓与 Windows 环境卡顿。

### Agy Powertools 联动（Companion UI Slots v1）

- **声明式零入侵协议：** 通过仓库根目录 `powertools-slots.json` 与独立隔离的 `sidecars/panel/powertools-slot-provider.mjs` worker 接入 `Agy Powertools` 的 Companion UI Slots v1。`agy-git` 本体保持**零 CDP**，对 Powertools 目录与配置仅做**只读检测**；未安装、版本不支持或未开启信任时完全不影响独立运行。
- **概览（Overview）槽位：** 每个仓库 / Worktree 简化为**单行彩色状态**（按冲突 / 脏态 / 领先落后 / 未发布 / 已同步着色），悬浮显示完整状态说明，配备极简图标级快捷操作（提交 / 拉取 / 推送）与标题栏批量操作。
- **一步跳转并自动选中目标仓库：** 点击概览槽位中的仓库行，或点击 `Agy Powertools` 输入框 Git 目录栏，均可一步打开侧边栏 **Git Graph** 并通过原子文件交接（`host-focus.json`）自动选中并滚动到所点击的仓库 / Worktree。
- **面板内展示开关：** 在 **Git Graph** 右上角 `⚙` 设置菜单可直接开关「概览仓库状态卡片」（`hostOverviewEnabled`）与「概览快捷操作按钮」（`hostQuickActionsEnabled`），偏好自动镜像至 `~/.gemini/antigravity/plugin_data/agy-git/prefs.json` 供宿主槽位实时读取。

> **当前状态：** 需配合 [Ive4/agy-powertools](https://github.com/Ive4/agy-powertools)（`main` 分支）使用；待上游 [WhiteBr1ck/agy-powertools](https://github.com/WhiteBr1ck/agy-powertools) 合并 `feat/companion-ui-slots` PR 后即可切回官方版本。

### 面板内自更新（GitHub Releases）

- 在右上角 `⚙` 设置菜单内提供版本状态与**检查更新**入口，跟踪 `Ive4/agy-git` 稳定标签（`vX.Y.Z`），存在新版本时在 `⚙` 图标显示更新提示徽标。
- 执行更新前严格校验 `SHA256SUMS.txt`、运行时包 `agy-git-v*.bundle.gz`（含逐文件 SHA-256）以及对应平台的可选 `ag-git-engine-*` 原生二进制，采用原子替换与回滚保护，写入完成后自动重启 Sidecar 并刷新面板。
- 针对 `--link` / `-Link` 开发态软链接或 Git 检出目录，仅允许检查版本，自动禁用原地覆写以保护源码工作区。

### 视觉系统与原生文件打开

<p align="center">
  <img src="./docs/images/themes-zh.png" width="100%" alt="浅色主题（左）与深色主题（右）实拍对比" />
</p>

- **统一 `1.5px` 圆角线性图标与现代排版：** 全量使用内联 SVG `1.5px` 线性图标与 **12 类低饱和线性文件类别图标**（消除 `<img src>` 主题闪烁）；中英混排字体栈、`tabular-nums` 等宽数字、`6px–8px` 柔和圆角与 `color-mix` 半透明语义胶囊。
- **跟随宿主主题与 WCAG 对比度校正：** 读取宿主注入 CSS 变量并配合 1×1 Canvas 亮度检测自动同步浅色 / 深色主题，语义状态色自动校正至与背景至少 `4.5:1` 对比度。
- **宿主原生打开文件：** 点击更改区、速览列表或提交展开的文件，统一调用宿主 `fileView` 在辅助栏中打开。

## 浏览器独立预览与环境变量

未注入 `ANTIGRAVITY_SIDECAR_WEB_PORT` 时，`sidecars/panel/main.mjs` 会在 `127.0.0.1:17892` 启动本地 HTTP 服务：

```bash
# 显示当前仓库，或传入一个或多个仓库目录
node sidecars/panel/main.mjs
node sidecars/panel/main.mjs /path/to/repo-a /path/to/repo-b
```

| URL 参数                    | 说明                                                                              |
| --------------------------- | --------------------------------------------------------------------------------- |
| `fixture=mock`              | 使用内置内存演示数据（多 Worktree、多仓态势、分支、忽略弹窗与冲突演示）           |
| `theme=dark`、`theme=light` | 在独立预览模式中指定深色或浅色主题                                                |
| `sdk=1`                     | 注入模拟的 `window.sidecar`，用于调试 `theme-change` 与 `workspace-change` 消息   |

| 环境变量                   | 说明                                                                                           |
| -------------------------- | ---------------------------------------------------------------------------------------------- |
| `AG_GIT_PORT`              | 独立预览服务端口，默认 `17892`                                                                 |
| `AG_GIT_PATHS`             | 指定显示的仓库目录（Windows 用 `;` 分隔，macOS / Linux 用 `:` 分隔）                           |
| `AG_GIT_FIXTURE`           | 设为 `mock` 时默认返回内置演示数据                                                             |
| `AG_GIT_ENGINE`            | 设为 `cli` 可显式禁用可选 Rust 只读加速引擎，强制全部走系统 `git` CLI                          |
| `AG_GIT_ENGINE_BIN`        | 显式指定自定义 `ag-git-engine` 可执行文件路径                                                  |
| `AG_SKIP_NATIVE_BUILD`     | 设为 `1` 或 `true` 时，安装脚本与自更新器跳过可选 Rust 二进制下载 / 编译                       |
| `AG_PLUGIN_UPDATE_REPO`    | 可选覆盖插件自更新器检查的 GitHub Releases 仓库（默认为 `plugin.json` 中的 `updateRepository`） |
| `AG_POWERTOOLS_PLUGIN_DIR` | 可选覆盖只读检测的 Agy Powertools 插件安装目录（默认 `~/.gemini/config/plugins/agy-powertools`） |
| `AG_POWERTOOLS_DATA_DIR`   | 可选覆盖只读检测的 Agy Powertools 数据目录（默认 `~/.gemini/antigravity/plugin_data/agy-powertools`） |
| `AG_BROWSER_PATH`          | 浏览器端到端测试中显式指定 `msedge.exe` 或 `chrome` 路径                                       |

## 刻意不做的事

为了保持窄幅辅助栏的安全、轻量与可预测，以下边界持续生效（详见 [ADR 0001](./docs/adr/0001-pure-official-sidecar-and-scope-focus.md) 与 [V2 设计规格](./docs/superpowers/specs/2026-12-25-git-workbench-v2-design.md)）：

- **CDP 或非公开宿主注入：** `agy-git` 本体不连接 `DevToolsActivePort`，不修改宿主渲染进程；可选的「概览（Overview）」与输入框跳转联动仅通过声明式 `powertools-slots.json` 协议，在用户于 `Agy Powertools` 中显式开启信任后由对方负责渲染。
- **内建 Diff 查看器：** 查看文件统一交给宿主原生 `fileView`。
- **高风险历史改写与强删：** 不支持强制推送（`--force` / `--force-with-lease`）、`--force` 移除 Worktree、交互式 Rebase 或行级 / Hunk 级局部暂存。
- **面板内新建 Worktree：** 新建 Worktree 继续由 Antigravity 对话创建承担。

## 路线图 / TODO

- **Git Flow（高优先级 TODO）：** 保持零外部依赖，通过纯 `git` 命令读写 `.git/config` 中的 `gitflow.*` 配置，支持仓库初始化及 `feature / release / hotfix` 分支的开始与完成。
- **上游协同：** 跟进 [WhiteBr1ck/agy-powertools](https://github.com/WhiteBr1ck/agy-powertools) 对 `feat/companion-ui-slots` PR 的合并进度，合并后将安装文档切回官方主线。
- **可选增强：** 面板内新建 Worktree、分支批量清理、Stash 队列查看与管理、Cherry-pick 合并提交 `-m` 支持。

## 项目状态与开发

**当前状态：** `v0.2.0` — 包含完整 Git & Worktree 紧凑工作台、多仓态势与 Quick Peek、忽略管理、智能提交与批量提交、可选 Rust（`gix`）只读加速、面板内自更新以及 Companion UI Slots v1 联动；配套单元测试、真实多 Worktree 后端集成测试与无头浏览器端到端测试。

<details>
<summary>运行测试（Node 测试无需 npm install）</summary>

全部 JS 测试使用 Node.js 内置 `node:test`。浏览器端到端测试需要 Node.js `>= 22`（使用内置 `WebSocket` 与 `fetch`）以及本机安装的 Google Chrome 或 Microsoft Edge。

```bash
# 运行全部三层 Node 测试：单元测试、集成测试与无头浏览器端到端测试
node --test tests/unit/*.test.mjs tests/integration/*.test.mjs tests/browser/*.test.mjs

# 按层单独运行
node --test tests/unit/*.test.mjs
node --test tests/integration/*.test.mjs
node --test tests/browser/v2-workbench-e2e.test.mjs tests/browser/m5-e2e-browser.test.mjs

# 运行可选 Rust 只读加速引擎单元测试（需安装 Rust 工具链）
cargo test --manifest-path native/git-read-engine/Cargo.toml
```

</details>

**项目文档：** [V2 设计规格](./docs/superpowers/specs/2026-12-25-git-workbench-v2-design.md) · [多仓与分支设计](./docs/superpowers/specs/2026-12-25-multi-repo-and-graph-branches-design.md) · [V1 架构规格](./docs/spec.md) · [领域词汇表](./GLOSSARY.md) · [架构决策记录](./docs/adr/) · [协作约定](./AGENTS.md)

## 许可证与第三方声明

本项目采用 [MIT 许可证](./LICENSE) 开源。

泳道布局算法移植自 Visual Studio Code，完整归属与许可证全文见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
