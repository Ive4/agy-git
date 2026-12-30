/**
 * 未提交文件差异查看器（Diff Viewer）模块。
 * 支持已暂存 / 未暂存 / 未跟踪 / 合并冲突文件的行级与行内（intra-line）差异展示、
 * 双态（MM）快速切换、文件间步进导航以及直接在差异视图中暂存、取消暂存、放弃更改或打开文件。
 */

import { createIcon } from './icons.js';
import { createFileIcon } from './file-icons.js';

const INLINE_DIFF_MAX_LINE_LEN = 500;
const INLINE_DIFF_MAX_CHANGED_RATIO = 0.85;
const INLINE_DIFF_MAX_PAIRS = 20;
const INLINE_DIFF_MAX_TOKENS = 128;

const GROUP_ORDER = ['conflicted', 'staged', 'unstaged'];

const normalizeNavEntry = (groupKey, file) => ({
  groupKey,
  path: file.path,
  origPath: file.origPath ?? null,
  status: file.status ?? (file.untracked ? 'U' : 'M'),
  untracked: Boolean(file.untracked),
  fileUri: file.fileUri ?? null,
  file,
});

/**
 * 将工作区变更集合拍平为有序的差异导航列表（冲突 → 已暂存 → 未暂存）。
 *
 * @param {{ conflicted?: Array<Record<string, any>>, staged?: Array<Record<string, any>>, unstaged?: Array<Record<string, any>> } | null} changes 当前变更对象
 * @returns {Array<{ groupKey: 'conflicted' | 'staged' | 'unstaged', path: string, origPath: string | null, status: string, untracked: boolean, fileUri: string | null, file: Record<string, any> }>} 导航条目列表
 */
export const buildDiffNavigationList = (changes) => {
  const list = [];
  if (!changes || typeof changes !== 'object') return list;
  for (const groupKey of GROUP_ORDER) {
    const items = Array.isArray(changes[groupKey]) ? changes[groupKey] : [];
    for (const file of items) {
      if (!file?.path) continue;
      list.push(normalizeNavEntry(groupKey, file));
    }
  }
  return list;
};

/**
 * 判断指定路径是否同时存在于暂存区与未暂存区（如 `MM` 双态文件）。
 *
 * @param {{ staged?: Array<{ path?: string }>, unstaged?: Array<{ path?: string }> } | null} changes 当前变更对象
 * @param {string | null | undefined} filePath 目标相对路径
 * @returns {{ hasStaged: boolean, hasUnstaged: boolean }} 双态存在标志
 */
export const findDualScopePartner = (changes, filePath) => {
  if (!changes || !filePath) {
    return { hasStaged: false, hasUnstaged: false };
  }
  const hasStaged = Array.isArray(changes.staged) && changes.staged.some((item) => item?.path === filePath);
  const hasUnstaged = Array.isArray(changes.unstaged) && changes.unstaged.some((item) => item?.path === filePath);
  return { hasStaged, hasUnstaged };
};

const tokenizeForInlineDiff = (text) => {
  const tokens = text.match(/[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu);
  return tokens ?? [];
};

const pushSegment = (segments, text, changed) => {
  if (!text) return;
  const last = segments[segments.length - 1];
  if (last && last.changed === changed) {
    last.text += text;
  } else {
    segments.push({ text, changed });
  }
};

/**
 * 计算单对删除行与新增行的行内差异片段。
 * 超过长度上限、Token 上限或差异占比过高时返回 null，避免误高亮与性能抖动。
 *
 * @param {string} oldText 删除行文本
 * @param {string} newText 新增行文本
 * @returns {{ oldSegments: Array<{ text: string, changed: boolean }>, newSegments: Array<{ text: string, changed: boolean }> } | null} 高亮分段或 null
 */
export const computeInlineLineDiff = (oldText, newText) => {
  if (typeof oldText !== 'string' || typeof newText !== 'string') return null;
  if (oldText === newText) return null;
  if (oldText.length > INLINE_DIFF_MAX_LINE_LEN || newText.length > INLINE_DIFF_MAX_LINE_LEN) return null;

  const oldTokens = tokenizeForInlineDiff(oldText);
  const newTokens = tokenizeForInlineDiff(newText);

  let prefixLen = 0;
  const minLen = Math.min(oldTokens.length, newTokens.length);
  while (prefixLen < minLen && oldTokens[prefixLen] === newTokens[prefixLen]) {
    prefixLen += 1;
  }

  let suffixLen = 0;
  while (
    suffixLen < minLen - prefixLen
    && oldTokens[oldTokens.length - 1 - suffixLen] === newTokens[newTokens.length - 1 - suffixLen]
  ) {
    suffixLen += 1;
  }

  const midOld = oldTokens.slice(prefixLen, oldTokens.length - suffixLen);
  const midNew = newTokens.slice(prefixLen, newTokens.length - suffixLen);

  const oldSegments = [];
  const newSegments = [];
  const prefixText = oldTokens.slice(0, prefixLen).join('');
  const suffixText = suffixLen > 0 ? oldTokens.slice(oldTokens.length - suffixLen).join('') : '';

  pushSegment(oldSegments, prefixText, false);
  pushSegment(newSegments, prefixText, false);

  if (midOld.length === 0 || midNew.length === 0 || midOld.length > INLINE_DIFF_MAX_TOKENS || midNew.length > INLINE_DIFF_MAX_TOKENS) {
    pushSegment(oldSegments, midOld.join(''), true);
    pushSegment(newSegments, midNew.join(''), true);
  } else {
    const m = midOld.length;
    const n = midNew.length;
    const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = m - 1; i >= 0; i -= 1) {
      for (let j = n - 1; j >= 0; j -= 1) {
        if (midOld[i] === midNew[j]) {
          dp[i][j] = dp[i + 1][j + 1] + 1;
        } else {
          dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (midOld[i] === midNew[j]) {
        pushSegment(oldSegments, midOld[i], false);
        pushSegment(newSegments, midNew[j], false);
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        pushSegment(oldSegments, midOld[i], true);
        i += 1;
      } else {
        pushSegment(newSegments, midNew[j], true);
        j += 1;
      }
    }
    while (i < m) {
      pushSegment(oldSegments, midOld[i], true);
      i += 1;
    }
    while (j < n) {
      pushSegment(newSegments, midNew[j], true);
      j += 1;
    }
  }

  pushSegment(oldSegments, suffixText, false);
  pushSegment(newSegments, suffixText, false);

  const oldChangedChars = oldSegments.reduce((acc, seg) => acc + (seg.changed ? seg.text.length : 0), 0);
  const newChangedChars = newSegments.reduce((acc, seg) => acc + (seg.changed ? seg.text.length : 0), 0);
  const totalChars = oldText.length + newText.length;
  if (totalChars > 0 && (oldChangedChars + newChangedChars) / totalChars > INLINE_DIFF_MAX_CHANGED_RATIO) {
    return null;
  }

  return { oldSegments, newSegments };
};

/**
 * 将单个 hunk 内连续的 `del` + `add` 变更块按顺序配对并计算行内差异分段映射。
 *
 * @param {Array<{ type: string, content: string }>} lines hunk 行数组
 * @returns {Map<number, Array<{ text: string, changed: boolean }>>} 行下标到高亮分段的映射
 */
export const pairHunkLinesForInlineDiff = (lines) => {
  const result = new Map();
  if (!Array.isArray(lines) || lines.length === 0) return result;

  let idx = 0;
  while (idx < lines.length) {
    if (lines[idx]?.type !== 'del') {
      idx += 1;
      continue;
    }
    const delStart = idx;
    while (idx < lines.length && lines[idx]?.type === 'del') {
      idx += 1;
    }
    const delEnd = idx;
    const addStart = idx;
    while (idx < lines.length && lines[idx]?.type === 'add') {
      idx += 1;
    }
    const addEnd = idx;

    const pairCount = Math.min(delEnd - delStart, addEnd - addStart, INLINE_DIFF_MAX_PAIRS);
    for (let offset = 0; offset < pairCount; offset += 1) {
      const delIdx = delStart + offset;
      const addIdx = addStart + offset;
      const inline = computeInlineLineDiff(lines[delIdx].content, lines[addIdx].content);
      if (inline) {
        result.set(delIdx, inline.oldSegments);
        result.set(addIdx, inline.newSegments);
      }
    }
  }
  return result;
};

/**
 * 将字节数格式化为易读的文件大小字符串（如 `0 B`、`12.4 KB`、`2.1 MB`）。
 *
 * @param {number | null | undefined} bytes 字节数
 * @returns {string} 格式化后的大小文本；无效输入返回空字符串
 */
export const formatByteSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(1)} GB`;
};

const getScopeLabel = (target, t) => {
  if (target.scope === 'conflicted') return t('diff.scopeConflicted');
  if (target.scope === 'staged') return t('diff.scopeStaged');
  if (target.untracked) return t('diff.scopeUntracked');
  return t('diff.scopeUnstaged');
};

const getScopeClass = (target) => {
  if (target.scope === 'conflicted') return 'is-conflicted';
  if (target.scope === 'staged') return 'is-staged';
  if (target.untracked) return 'is-untracked';
  return 'is-unstaged';
};

const isEditableElement = (el) => {
  if (!el || typeof el.tagName !== 'string') return false;
  const tag = el.tagName.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
};

/**
 * 创建覆盖工作区面板的未提交文件差异查看器控制器。
 *
 * @param {{ drawerEl: HTMLElement }} elements DOM 挂载容器
 * @param {{
 *   createSplitPath: (filePath: string, origPath?: string | null) => HTMLElement,
 *   openModal: (config: Record<string, any>) => void,
 *   isModalOpen: () => boolean,
 *   fetchDiff: (params: Record<string, any>, signal?: AbortSignal) => Promise<any>,
 *   onOpenFile: (file: Record<string, any>, anchorEl: Element) => void,
 *   onStage: (payload: { worktreePath: string, all: boolean, paths: string[] }) => Promise<void>,
 *   onUnstage: (payload: { worktreePath: string, all: boolean, paths: string[] }) => Promise<void>,
 *   onDiscard: (payload: { worktreePath: string, allTracked: boolean, paths: string[], untracked: boolean }) => Promise<void>,
 * }} deps 外部依赖回调
 */
export const createDiffViewer = (elements, deps) => {
  const { drawerEl } = elements;
  const doc = drawerEl.ownerDocument;

  let isOpenFlag = false;
  let activeRepo = null;
  let currentChanges = null;
  let currentRevision = 0;
  let currentPendingOp = null;
  let currentT = (key) => key;
  let target = null;
  let wrapLines = false;
  let loading = false;
  let errorMessage = '';
  let diffData = null;
  let abortController = null;
  let requestSeq = 0;
  let prevFocusedEl = null;

  const cancelPendingRequest = () => {
    requestSeq += 1;
    if (abortController) {
      abortController.abort();
      abortController = null;
    }
  };

  const renderEmptyState = (iconName, title, desc, extraNodes = []) => {
    const wrap = doc.createElement('div');
    wrap.className = 'gw-diff-empty-state';

    const iconWrap = doc.createElement('div');
    iconWrap.className = 'gw-diff-empty-icon';
    iconWrap.setAttribute('aria-hidden', 'true');
    iconWrap.append(createIcon(doc, iconName));

    const titleEl = doc.createElement('div');
    titleEl.className = 'gw-diff-empty-title';
    titleEl.textContent = title;

    const descEl = doc.createElement('div');
    descEl.className = 'gw-diff-empty-desc';
    descEl.textContent = desc;

    wrap.append(iconWrap, titleEl, descEl, ...extraNodes);
    return wrap;
  };

  const renderDiffBody = () => {
    const bodyEl = doc.createElement('div');
    bodyEl.className = 'gw-diff-body';
    bodyEl.dataset.testid = 'diff-body';

    if (loading) {
      const loadingEl = doc.createElement('div');
      loadingEl.className = 'gw-diff-empty-state';
      const spinner = doc.createElement('div');
      spinner.className = 'gw-loading-spinner';
      spinner.setAttribute('aria-hidden', 'true');
      const text = doc.createElement('div');
      text.className = 'gw-diff-empty-desc';
      text.textContent = currentT('diff.loading');
      loadingEl.append(spinner, text);
      bodyEl.append(loadingEl);
      return bodyEl;
    }

    if (errorMessage) {
      const retryBtn = doc.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'gw-btn-secondary gw-diff-retry-btn';
      retryBtn.dataset.testid = 'diff-retry-btn';
      retryBtn.textContent = currentT('diff.retry');
      retryBtn.addEventListener('click', () => {
        void loadCurrentDiff({ silent: false });
      });
      bodyEl.append(renderEmptyState('error', errorMessage, '', [retryBtn]));
      return bodyEl;
    }

    if (!diffData) {
      return bodyEl;
    }

    if (diffData.kind === 'directory') {
      bodyEl.append(renderEmptyState(
        'folder',
        currentT('diff.directoryTitle'),
        currentT('diff.directoryDesc'),
      ));
      return bodyEl;
    }

    if (diffData.kind === 'binary' || diffData.isBinary) {
      const extras = [];
      const sizeText = formatByteSize(diffData.fileSizeBytes);
      if (sizeText) {
        const meta = doc.createElement('div');
        meta.className = 'gw-diff-empty-meta';
        meta.textContent = currentT('diff.binarySize', { size: sizeText });
        extras.push(meta);
      }
      bodyEl.append(renderEmptyState(
        'file',
        currentT('diff.binaryTitle'),
        currentT('diff.binaryDesc'),
        extras,
      ));
      return bodyEl;
    }

    if (diffData.kind === 'empty' || !Array.isArray(diffData.hunks) || diffData.hunks.length === 0) {
      if (diffData.isUntracked || target?.untracked) {
        bodyEl.append(renderEmptyState(
          'file',
          currentT('diff.emptyUntrackedTitle'),
          currentT('diff.emptyUntrackedDesc'),
        ));
      } else {
        bodyEl.append(renderEmptyState(
          'info',
          currentT('diff.emptyDiffTitle'),
          currentT('diff.emptyDiffDesc'),
        ));
      }
      return bodyEl;
    }

    const table = doc.createElement('div');
    table.className = wrapLines ? 'gw-diff-table is-wrap' : 'gw-diff-table';
    table.dataset.testid = 'diff-table';
    table.setAttribute('role', 'region');
    table.setAttribute('aria-label', target?.path || currentT('diff.ariaLabel'));

    for (const hunk of diffData.hunks) {
      const hunkHeader = doc.createElement('div');
      hunkHeader.className = 'gw-diff-hunk-header';
      hunkHeader.textContent = hunk.header || '';
      table.append(hunkHeader);

      const lines = Array.isArray(hunk.lines) ? hunk.lines : [];
      const inlineMap = pairHunkLinesForInlineDiff(lines);

      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        const row = doc.createElement('div');
        row.className = `gw-diff-line is-${line.type || 'context'}`;

        const oldLn = doc.createElement('span');
        oldLn.className = 'gw-diff-ln is-old';
        oldLn.setAttribute('aria-hidden', 'true');
        oldLn.textContent = line.oldLine == null ? '' : String(line.oldLine);

        const newLn = doc.createElement('span');
        newLn.className = 'gw-diff-ln is-new';
        newLn.setAttribute('aria-hidden', 'true');
        newLn.textContent = line.newLine == null ? '' : String(line.newLine);

        const signEl = doc.createElement('span');
        signEl.className = 'gw-diff-sign';
        signEl.setAttribute('aria-hidden', 'true');
        signEl.textContent = line.type === 'add' ? '+' : (line.type === 'del' ? '-' : ' ');

        const codeEl = doc.createElement('span');
        codeEl.className = 'gw-diff-code';
        const segments = inlineMap.get(i);
        if (segments && segments.length > 0) {
          for (const seg of segments) {
            if (seg.changed) {
              const mark = doc.createElement('span');
              mark.className = 'gw-diff-inline-change';
              mark.textContent = seg.text;
              codeEl.append(mark);
            } else {
              codeEl.append(doc.createTextNode(seg.text));
            }
          }
        } else {
          codeEl.textContent = line.content ?? '';
        }

        row.append(oldLn, newLn, signEl, codeEl);
        table.append(row);
      }
    }

    bodyEl.append(table);
    return bodyEl;
  };

  const navigateBy = (delta) => {
    if (!isOpenFlag || !target) return;
    const navList = buildDiffNavigationList(currentChanges);
    if (navList.length <= 1) return;
    const curIndex = navList.findIndex((item) => item.groupKey === target.scope && item.path === target.path);
    const baseIndex = curIndex >= 0 ? curIndex : 0;
    const nextIndex = (baseIndex + delta + navList.length) % navList.length;
    const next = navList[nextIndex];
    target = {
      path: next.path,
      origPath: next.origPath,
      scope: next.groupKey,
      status: next.status,
      untracked: next.untracked,
      fileUri: next.fileUri,
      file: next.file,
    };
    void loadCurrentDiff({ silent: false });
  };

  const switchScope = (nextScope) => {
    if (!isOpenFlag || !target || target.scope === nextScope) return;
    const items = Array.isArray(currentChanges?.[nextScope]) ? currentChanges[nextScope] : [];
    const matched = items.find((item) => item?.path === target.path);
    if (!matched) return;
    target = {
      path: matched.path,
      origPath: matched.origPath ?? null,
      scope: nextScope,
      status: matched.status ?? (matched.untracked ? 'U' : 'M'),
      untracked: Boolean(matched.untracked),
      fileUri: matched.fileUri ?? null,
      file: matched,
    };
    void loadCurrentDiff({ silent: false });
  };

  const render = () => {
    if (!isOpenFlag || !target) {
      drawerEl.classList.add('hidden');
      drawerEl.replaceChildren();
      return;
    }

    drawerEl.classList.remove('hidden');
    drawerEl.setAttribute('aria-label', currentT('diff.ariaLabel'));

    const navList = buildDiffNavigationList(currentChanges);
    const curIndex = navList.findIndex((item) => item.groupKey === target.scope && item.path === target.path);

    // 第 1 行：返回按钮 + 文件路径 + 上下文件步进
    const headerEl = doc.createElement('div');
    headerEl.className = 'gw-diff-header';

    const backBtn = doc.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'gw-icon-btn gw-diff-back-btn';
    backBtn.dataset.testid = 'diff-close-btn';
    backBtn.title = currentT('diff.backTitle');
    backBtn.setAttribute('aria-label', currentT('diff.backTitle'));
    backBtn.append(createIcon(doc, 'arrowLeft'));
    backBtn.addEventListener('click', () => close());

    const titleWrap = doc.createElement('div');
    titleWrap.className = 'gw-diff-title';
    titleWrap.title = target.origPath ? `${target.origPath} → ${target.path}` : target.path;
    titleWrap.append(createFileIcon(doc, target.path), deps.createSplitPath(target.path, target.origPath));

    headerEl.append(backBtn, titleWrap);

    if (navList.length > 1) {
      const navEl = doc.createElement('div');
      navEl.className = 'gw-diff-nav';

      const prevBtn = doc.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'gw-icon-btn';
      prevBtn.dataset.testid = 'diff-prev-btn';
      prevBtn.title = currentT('diff.prevFile');
      prevBtn.setAttribute('aria-label', currentT('diff.prevFile'));
      prevBtn.append(createIcon(doc, 'chevronLeft'));
      prevBtn.addEventListener('click', () => navigateBy(-1));

      const counterEl = doc.createElement('span');
      counterEl.className = 'gw-diff-nav-counter';
      counterEl.dataset.testid = 'diff-nav-counter';
      counterEl.textContent = `${curIndex >= 0 ? curIndex + 1 : 1} / ${navList.length}`;

      const nextBtn = doc.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'gw-icon-btn';
      nextBtn.dataset.testid = 'diff-next-btn';
      nextBtn.title = currentT('diff.nextFile');
      nextBtn.setAttribute('aria-label', currentT('diff.nextFile'));
      nextBtn.append(createIcon(doc, 'chevronRight'));
      nextBtn.addEventListener('click', () => navigateBy(1));

      navEl.append(prevBtn, counterEl, nextBtn);
      headerEl.append(navEl);
    }

    // 第 2 行：作用域胶囊/双态切换 + 统计 + 换行/打开/放弃/暂存按钮
    const toolbarEl = doc.createElement('div');
    toolbarEl.className = 'gw-diff-toolbar';

    const toolbarLeft = doc.createElement('div');
    toolbarLeft.className = 'gw-diff-toolbar-left';

    const { hasStaged, hasUnstaged } = findDualScopePartner(currentChanges, target.path);
    if (hasStaged && hasUnstaged && target.scope !== 'conflicted') {
      const scopeSwitch = doc.createElement('div');
      scopeSwitch.className = 'gw-diff-scope-switch';
      scopeSwitch.dataset.testid = 'diff-scope-switch';
      scopeSwitch.setAttribute('role', 'group');

      const stagedBtn = doc.createElement('button');
      stagedBtn.type = 'button';
      stagedBtn.className = target.scope === 'staged' ? 'gw-diff-scope-btn is-active' : 'gw-diff-scope-btn';
      stagedBtn.dataset.testid = 'diff-scope-staged';
      stagedBtn.setAttribute('aria-pressed', String(target.scope === 'staged'));
      stagedBtn.textContent = currentT('diff.scopeStaged');
      stagedBtn.addEventListener('click', () => switchScope('staged'));

      const unstagedBtn = doc.createElement('button');
      unstagedBtn.type = 'button';
      unstagedBtn.className = target.scope === 'unstaged' ? 'gw-diff-scope-btn is-active' : 'gw-diff-scope-btn';
      unstagedBtn.dataset.testid = 'diff-scope-unstaged';
      unstagedBtn.setAttribute('aria-pressed', String(target.scope === 'unstaged'));
      unstagedBtn.textContent = currentT('diff.scopeUnstaged');
      unstagedBtn.addEventListener('click', () => switchScope('unstaged'));

      scopeSwitch.append(stagedBtn, unstagedBtn);
      toolbarLeft.append(scopeSwitch);
    } else {
      const badge = doc.createElement('span');
      badge.className = `gw-diff-scope-badge ${getScopeClass(target)}`;
      badge.dataset.testid = 'diff-scope-badge';
      badge.textContent = getScopeLabel(target, currentT);
      toolbarLeft.append(badge);
    }

    if (diffData?.kind === 'text' && !loading && !errorMessage) {
      const statsEl = doc.createElement('span');
      statsEl.className = 'gw-diff-stats';
      statsEl.dataset.testid = 'diff-stats';

      const addSpan = doc.createElement('span');
      addSpan.className = 'is-add';
      addSpan.textContent = `+${diffData.additions ?? 0}`;

      const delSpan = doc.createElement('span');
      delSpan.className = 'is-del';
      delSpan.textContent = `-${diffData.deletions ?? 0}`;

      statsEl.append(addSpan, delSpan);
      toolbarLeft.append(statsEl);
    }

    const toolbarRight = doc.createElement('div');
    toolbarRight.className = 'gw-diff-toolbar-right';

    const wrapBtn = doc.createElement('button');
    wrapBtn.type = 'button';
    wrapBtn.className = wrapLines ? 'gw-icon-btn is-active' : 'gw-icon-btn';
    wrapBtn.dataset.testid = 'diff-wrap-btn';
    wrapBtn.setAttribute('aria-pressed', String(wrapLines));
    const wrapLabel = wrapLines ? currentT('diff.wrapOn') : currentT('diff.wrapOff');
    wrapBtn.title = wrapLabel;
    wrapBtn.setAttribute('aria-label', wrapLabel);
    wrapBtn.append(createIcon(doc, 'wrapText'));
    wrapBtn.addEventListener('click', () => {
      wrapLines = !wrapLines;
      render();
    });
    toolbarRight.append(wrapBtn);

    const openFileBtn = doc.createElement('button');
    openFileBtn.type = 'button';
    openFileBtn.className = 'gw-icon-btn';
    openFileBtn.dataset.testid = 'diff-open-file-btn';
    openFileBtn.title = currentT('action.openFile');
    openFileBtn.setAttribute('aria-label', currentT('action.openFile'));
    openFileBtn.disabled = target.status === 'D' || diffData?.kind === 'directory';
    openFileBtn.append(createIcon(doc, 'goToFile'));
    openFileBtn.addEventListener('click', () => {
      if (target?.file) {
        deps.onOpenFile(target.file, openFileBtn);
      }
    });
    toolbarRight.append(openFileBtn);

    if (target.scope === 'unstaged') {
      const isUntracked = Boolean(target.untracked);
      const discardBtn = doc.createElement('button');
      discardBtn.type = 'button';
      discardBtn.className = 'gw-icon-btn is-danger';
      discardBtn.dataset.testid = 'diff-discard-btn';
      const discardTitle = isUntracked ? currentT('diff.deleteUntrackedBtn') : currentT('diff.discardBtn');
      discardBtn.title = discardTitle;
      discardBtn.setAttribute('aria-label', discardTitle);
      discardBtn.disabled = Boolean(currentPendingOp);
      discardBtn.append(createIcon(doc, isUntracked ? 'trash' : 'discard'));
      discardBtn.addEventListener('click', () => {
        if (!activeRepo || !target || currentPendingOp) return;
        const filePath = target.path;
        const wtPath = activeRepo.worktreePath;
        deps.openModal({
          title: isUntracked
            ? currentT('modal.deleteUntracked.title')
            : currentT('modal.discardFile.title'),
          body: isUntracked
            ? currentT('modal.deleteUntracked.body', { path: filePath })
            : currentT('modal.discardFile.body', { path: filePath }),
          confirmLabel: isUntracked
            ? currentT('modal.deleteUntracked.confirm')
            : currentT('modal.discardFile.confirm'),
          cancelLabel: currentT('modal.cancel'),
          variant: isUntracked ? 'danger' : 'default',
          onConfirm: () => {
            void deps.onDiscard({
              worktreePath: wtPath,
              allTracked: false,
              paths: [filePath],
              untracked: isUntracked,
            });
          },
        });
      });
      toolbarRight.append(discardBtn);
    }

    if (target.scope === 'conflicted') {
      const resolveBtn = doc.createElement('button');
      resolveBtn.type = 'button';
      resolveBtn.className = 'gw-diff-action-btn is-resolve';
      resolveBtn.dataset.testid = 'diff-resolve-btn';
      resolveBtn.disabled = Boolean(currentPendingOp);
      resolveBtn.append(createIcon(doc, 'check'));
      const label = doc.createElement('span');
      label.textContent = currentT('conflict.markResolved');
      resolveBtn.append(label);
      resolveBtn.addEventListener('click', () => {
        if (!activeRepo || !target || currentPendingOp) return;
        void deps.onStage({
          worktreePath: activeRepo.worktreePath,
          all: false,
          paths: [target.path],
        });
      });
      toolbarRight.append(resolveBtn);
    } else if (target.scope === 'staged') {
      const unstageBtn = doc.createElement('button');
      unstageBtn.type = 'button';
      unstageBtn.className = 'gw-diff-action-btn';
      unstageBtn.dataset.testid = 'diff-unstage-btn';
      unstageBtn.disabled = Boolean(currentPendingOp);
      unstageBtn.append(createIcon(doc, 'remove'));
      const label = doc.createElement('span');
      label.textContent = currentT('diff.unstageBtn');
      unstageBtn.append(label);
      unstageBtn.addEventListener('click', () => {
        if (!activeRepo || !target || currentPendingOp) return;
        void deps.onUnstage({
          worktreePath: activeRepo.worktreePath,
          all: false,
          paths: [target.path],
        });
      });
      toolbarRight.append(unstageBtn);
    } else {
      const stageBtn = doc.createElement('button');
      stageBtn.type = 'button';
      stageBtn.className = 'gw-diff-action-btn is-primary';
      stageBtn.dataset.testid = 'diff-stage-btn';
      stageBtn.disabled = Boolean(currentPendingOp);
      stageBtn.append(createIcon(doc, 'add'));
      const label = doc.createElement('span');
      label.textContent = currentT('diff.stageBtn');
      stageBtn.append(label);
      stageBtn.addEventListener('click', () => {
        if (!activeRepo || !target || currentPendingOp) return;
        void deps.onStage({
          worktreePath: activeRepo.worktreePath,
          all: false,
          paths: [target.path],
        });
      });
      toolbarRight.append(stageBtn);
    }

    toolbarEl.append(toolbarLeft, toolbarRight);

    const children = [headerEl, toolbarEl];

    if (diffData?.truncated && !loading && !errorMessage) {
      const notice = doc.createElement('div');
      notice.className = 'gw-diff-notice';
      notice.dataset.testid = 'diff-truncated-banner';
      notice.setAttribute('role', 'status');
      notice.append(createIcon(doc, 'warning'));
      const text = doc.createElement('span');
      text.textContent = diffData.truncatedReason === 'lines'
        ? currentT('diff.truncatedLines')
        : currentT('diff.truncatedSize');
      notice.append(text);
      children.push(notice);
    }

    children.push(renderDiffBody());
    drawerEl.replaceChildren(...children);
  };

  const loadCurrentDiff = async ({ silent = false } = {}) => {
    if (!isOpenFlag || !activeRepo?.worktreePath || !target) return;
    cancelPendingRequest();
    const mySeq = requestSeq;
    const controller = new AbortController();
    abortController = controller;

    if (!silent) {
      loading = true;
      errorMessage = '';
      render();
    }

    const reqTarget = target;
    try {
      const data = await deps.fetchDiff(
        {
          worktreePath: activeRepo.worktreePath,
          path: reqTarget.path,
          origPath: reqTarget.origPath,
          scope: reqTarget.scope,
          untracked: reqTarget.untracked,
        },
        controller.signal,
      );
      if (mySeq !== requestSeq || !isOpenFlag) return;
      diffData = data;
      errorMessage = '';
      loading = false;
      render();
    } catch (err) {
      if (err?.name === 'AbortError' || controller.signal.aborted || mySeq !== requestSeq || !isOpenFlag) {
        return;
      }
      errorMessage = err?.message || currentT('diff.retry');
      loading = false;
      render();
    } finally {
      if (abortController === controller) {
        abortController = null;
      }
    }
  };

  const handleGlobalKeydown = (event) => {
    if (!isOpenFlag) return;
    if (typeof deps.isModalOpen === 'function' && deps.isModalOpen()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (isEditableElement(doc.activeElement)) return;
    if (event.key === '[' || (event.altKey && event.key === 'ArrowUp')) {
      event.preventDefault();
      navigateBy(-1);
    } else if (event.key === ']' || (event.altKey && event.key === 'ArrowDown')) {
      event.preventDefault();
      navigateBy(1);
    }
  };

  const open = ({ repo, changes, revision, pendingOp, t, file, scope, anchorEl }) => {
    if (!repo?.worktreePath || !file?.path) return;
    const wasOpen = isOpenFlag;
    if (!wasOpen) {
      prevFocusedEl = anchorEl ?? doc.activeElement ?? null;
      doc.addEventListener('keydown', handleGlobalKeydown);
    }

    isOpenFlag = true;
    activeRepo = repo;
    currentChanges = changes ?? null;
    currentRevision = Number(revision ?? 0);
    currentPendingOp = pendingOp ?? null;
    currentT = t ?? currentT;
    target = {
      path: file.path,
      origPath: file.origPath ?? null,
      scope: scope === 'staged' || scope === 'conflicted' ? scope : 'unstaged',
      status: file.status ?? (file.untracked ? 'U' : 'M'),
      untracked: Boolean(file.untracked),
      fileUri: file.fileUri ?? null,
      file,
    };
    diffData = null;
    errorMessage = '';
    void loadCurrentDiff({ silent: false });

    const closeBtn = drawerEl.querySelector('[data-testid="diff-close-btn"]');
    if (closeBtn && !wasOpen) {
      closeBtn.focus({ preventScroll: true });
    }
  };

  const close = ({ restoreFocus = true } = {}) => {
    if (!isOpenFlag) return;
    cancelPendingRequest();
    isOpenFlag = false;
    loading = false;
    errorMessage = '';
    diffData = null;
    target = null;
    doc.removeEventListener('keydown', handleGlobalKeydown);
    drawerEl.classList.add('hidden');
    drawerEl.replaceChildren();

    const toRestore = prevFocusedEl;
    prevFocusedEl = null;
    if (restoreFocus && toRestore && toRestore.isConnected && typeof toRestore.focus === 'function') {
      toRestore.focus({ preventScroll: true });
    }
  };

  const syncSnapshot = ({ activeRepo: nextRepo, changes: nextChanges, revision: nextRevision, pendingOp, t }) => {
    if (!isOpenFlag) return;
    if (
      !nextRepo
      || nextRepo.isBare
      || !activeRepo
      || nextRepo.id !== activeRepo.id
      || nextRepo.worktreePath !== activeRepo.worktreePath
    ) {
      close({ restoreFocus: false });
      return;
    }

    const prevRev = currentRevision;
    const prevTarget = target;
    activeRepo = nextRepo;
    currentChanges = nextChanges ?? null;
    currentRevision = Number(nextRevision ?? 0);
    currentPendingOp = pendingOp ?? null;
    currentT = t ?? currentT;

    const navList = buildDiffNavigationList(currentChanges);
    if (navList.length === 0) {
      close({ restoreFocus: true });
      return;
    }

    // 优先维持同一文件与作用域；若被暂存/取消暂存则无缝跟随到另一侧，否则切到列表中的相邻文件
    let matched = navList.find((item) => item.groupKey === prevTarget.scope && item.path === prevTarget.path);
    if (!matched) {
      matched = navList.find((item) => item.path === prevTarget.path);
    }
    if (!matched) {
      matched = navList[0];
    }

    const targetChanged = matched.groupKey !== prevTarget.scope || matched.path !== prevTarget.path;
    target = {
      path: matched.path,
      origPath: matched.origPath,
      scope: matched.groupKey,
      status: matched.status,
      untracked: matched.untracked,
      fileUri: matched.fileUri,
      file: matched.file,
    };

    if (targetChanged || currentRevision !== prevRev) {
      void loadCurrentDiff({ silent: !targetChanged && Boolean(diffData) });
    } else {
      render();
    }
  };

  return {
    open,
    close,
    isOpen: () => isOpenFlag,
    syncSnapshot,
  };
};
