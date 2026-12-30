/**
 * 分支分叉（NON_FAST_FORWARD）恢复流程的纯逻辑辅助模块。
 * 严格零 DOM / 零 innerHTML / 仅使用顶层具名 export，兼容 public-bundle.mjs 经典脚本装配。
 */

const isEligibleUpstreamRepo = (repo) => Boolean(
  repo
  && !repo.isBare
  && !repo.isDetached
  && !repo.isUnborn
  && repo.upstream,
);

/**
 * 判断推送前是否应直接弹出分叉恢复对话框（避免必定失败的网络往返）。
 *
 * @param {Record<string, any> | null | undefined} repo 仓库状态对象
 * @returns {boolean} 是否已知远端领先本地
 */
export function shouldPromptDivergedBeforePush(repo) {
  return isEligibleUpstreamRepo(repo) && Number(repo.behind ?? 0) > 0;
}

/**
 * 判断 `ff-only` 更新前是否应直接弹出分叉恢复对话框。
 *
 * @param {Record<string, any> | null | undefined} repo 仓库状态对象
 * @param {string} strategy 目标更新策略
 * @returns {boolean} 是否为 `ff-only` 且本地与远端均领先
 */
export function shouldPromptDivergedBeforeUpdate(repo, strategy) {
  return (
    strategy === 'ff-only'
    && isEligibleUpstreamRepo(repo)
    && Number(repo.ahead ?? 0) > 0
    && Number(repo.behind ?? 0) > 0
  );
}

/**
 * 判断 `ff-only` 同步前是否应直接弹出分叉恢复对话框。
 *
 * @param {Record<string, any> | null | undefined} repo 仓库状态对象
 * @param {string} strategy 目标同步策略
 * @returns {boolean} 是否为 `ff-only` 且本地与远端均领先
 */
export function shouldPromptDivergedBeforeSync(repo, strategy) {
  return shouldPromptDivergedBeforeUpdate(repo, strategy);
}

/**
 * 生成分叉恢复弹窗的渲染描述对象。
 *
 * @param {{
 *   mode: 'push' | 'sync' | 'update',
 *   repo?: Record<string, any> | null,
 *   defaultStrategy?: 'merge' | 'rebase' | 'ff-only',
 *   autoStash?: boolean,
 *   autoPush?: boolean,
 *   trackedDirtyCount?: number,
 *   t: (key: string, params?: Record<string, unknown>) => string
 * }} params 弹窗上下文参数
 * @returns {{
 *   mode: 'push' | 'sync' | 'update',
 *   title: string,
 *   body: string,
 *   branchLabel: string,
 *   upstreamLabel: string,
 *   ahead: number,
 *   behind: number,
 *   behindUnknown: boolean,
 *   preferredStrategy: 'merge' | 'rebase',
 *   autoPush: boolean,
 *   autoStash: boolean,
 *   showAutoPushToggle: boolean,
 *   autoPushLabel: string,
 *   showAutoStashToggle: boolean,
 *   autoStashLabel: string,
 *   conflictHint: string,
 *   cancelLabel: string,
 *   choices: Array<{
 *     strategy: 'merge' | 'rebase',
 *     label: string,
 *     description: string,
 *     badge: string,
 *     primary: boolean,
 *     testid: string
 *   }>
 * }} 弹窗描述对象（无副作用）
 */
export function describeDivergedRecovery({
  mode = 'push',
  repo = null,
  defaultStrategy = 'merge',
  autoStash = true,
  autoPush,
  trackedDirtyCount = 0,
  t,
}) {
  const effectiveAutoPush = typeof autoPush === 'boolean'
    ? autoPush
    : (mode === 'push' || mode === 'sync');
  const preferredStrategy = defaultStrategy === 'rebase' ? 'rebase' : 'merge';
  const branchLabel = repo?.branch || 'HEAD';
  const upstreamLabel = repo?.upstream || 'upstream';
  const ahead = Math.max(0, Number(repo?.ahead ?? 0) || 0);
  const behind = Math.max(0, Number(repo?.behind ?? 0) || 0);
  const behindUnknown = behind === 0;
  const dirtyCount = Math.max(0, Number(trackedDirtyCount) || 0);

  const titleKey = mode === 'update'
    ? 'modal.diverged.updateTitle'
    : (mode === 'sync' ? 'modal.diverged.syncTitle' : 'modal.diverged.pushTitle');
  const bodyKey = mode === 'update'
    ? 'modal.diverged.updateBody'
    : (mode === 'sync' ? 'modal.diverged.syncBody' : 'modal.diverged.pushBody');

  const mergeBadge = defaultStrategy === 'merge'
    ? t('modal.diverged.badgeDefault')
    : (defaultStrategy === 'ff-only' ? t('modal.diverged.badgeRecommended') : '');
  const rebaseBadge = defaultStrategy === 'rebase'
    ? t('modal.diverged.badgeDefault')
    : '';

  const choices = [
    {
      strategy: 'merge',
      label: effectiveAutoPush ? t('modal.diverged.mergeAndPush') : t('modal.diverged.mergeOnly'),
      description: effectiveAutoPush ? t('modal.diverged.mergeAndPushDesc') : t('modal.diverged.mergeOnlyDesc'),
      badge: mergeBadge,
      primary: preferredStrategy === 'merge',
      testid: 'modal-diverged-merge-btn',
    },
    {
      strategy: 'rebase',
      label: effectiveAutoPush ? t('modal.diverged.rebaseAndPush') : t('modal.diverged.rebaseOnly'),
      description: effectiveAutoPush ? t('modal.diverged.rebaseAndPushDesc') : t('modal.diverged.rebaseOnlyDesc'),
      badge: rebaseBadge,
      primary: preferredStrategy === 'rebase',
      testid: 'modal-diverged-rebase-btn',
    },
  ];

  return {
    mode,
    title: t(titleKey),
    body: t(bodyKey, { branch: branchLabel, upstream: upstreamLabel }),
    branchLabel,
    upstreamLabel,
    ahead,
    behind,
    behindUnknown,
    preferredStrategy,
    autoPush: effectiveAutoPush,
    autoStash: Boolean(autoStash),
    showAutoPushToggle: true,
    autoPushLabel: t('modal.diverged.autoPushToggle'),
    showAutoStashToggle: dirtyCount > 0,
    autoStashLabel: t('modal.diverged.autoStashToggle', { count: dirtyCount }),
    conflictHint: t('modal.diverged.conflictHint'),
    cancelLabel: t('modal.cancel'),
    choices,
  };
}

/**
 * 根据 `update` 或 `sync` 接口返回结果生成精准 Toast 提示信息。
 * 避免 `sync` 仅本地领先并成功推送时（`outcome: 'up-to-date', pushed: true`）误报「已是最新，无需更新」。
 *
 * @param {Record<string, any> | null | undefined} result 更新或同步结果
 * @param {(key: string, params?: Record<string, unknown>) => string} t 翻译函数
 * @returns {{ variant: 'info' | 'success' | 'warning', message: string, detail: string } | null} 提示描述或 null
 */
export function formatSyncOutcomeToast(result, t) {
  if (!result || typeof result !== 'object') return null;
  if (result.outcome === 'conflict') {
    return {
      variant: 'warning',
      message: result.operation === 'stash-pop'
        ? t('update.stashPopConflictToast')
        : t('update.conflictToast'),
      detail: result.autoStashed && result.operation !== 'stash-pop'
        ? t('conflict.autoStashAfterConflict')
        : '',
    };
  }
  if (result.pushed === true) {
    if (result.outcome === 'updated') {
      return {
        variant: 'success',
        message: result.strategy === 'rebase'
          ? t('sync.rebasedAndPushedToast')
          : t('sync.mergedAndPushedToast'),
        detail: '',
      };
    }
    return {
      variant: 'success',
      message: t('sync.pushedToast'),
      detail: '',
    };
  }
  if (result.outcome === 'up-to-date') {
    return {
      variant: 'info',
      message: t('update.upToDateToast'),
      detail: '',
    };
  }
  if (result.outcome === 'updated') {
    return {
      variant: 'success',
      message: t('update.updatedToast'),
      detail: '',
    };
  }
  return null;
}

/**
 * 从批量更新或批量提交结果中提取因 `NON_FAST_FORWARD` 分叉受阻的目标条目。
 *
 * @param {Array<Record<string, any>> | null | undefined} results 批量操作逐项结果列表
 * @returns {{ count: number, items: Array<{ name: string, branch: string, worktreePath: string }> }} 分叉条目汇总
 */
export function describeBatchDivergedItems(results) {
  const list = Array.isArray(results) ? results : [];
  const items = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const isUpdateDiverged = item.outcome === 'failed' && item.code === 'NON_FAST_FORWARD';
    const isPushDiverged = item.pushError?.code === 'NON_FAST_FORWARD';
    if (!isUpdateDiverged && !isPushDiverged) continue;
    const worktreePath = typeof item.worktreePath === 'string' ? item.worktreePath.trim() : '';
    if (!worktreePath) continue;
    items.push({
      name: String(item.repoName || item.name || item.repoId || item.id || worktreePath),
      branch: typeof item.branch === 'string' ? item.branch : '',
      worktreePath,
    });
  }
  return { count: items.length, items };
}
