import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createSlotProviderHandler } from '../../sidecars/panel/powertools-slot-provider.mjs';
import { startStandaloneServer } from '../../sidecars/panel/main.mjs';
import { toFileUri, toPathKey } from '../../sidecars/panel/backend/discovery.mjs';
import { AppError, ERROR_CODES } from '../../sidecars/panel/backend/git-runner.mjs';
import { readFreshHostFocusRequest, resolveSharedHostFocusPath } from '../../sidecars/panel/backend/host-focus.mjs';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, '..', '..');
const MANIFEST_PATH = path.join(REPO_ROOT, 'powertools-slots.json');
const PROVIDER_PATH = path.join(REPO_ROOT, 'sidecars', 'panel', 'powertools-slot-provider.mjs');
const FORBIDDEN_DOTS = /[\u00b7\u2022\u2027\u30fb]/;

function git(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test User',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test User',
      GIT_COMMITTER_EMAIL: 'test@example.com',
    },
  }).trim();
}

function assertNoForbiddenDots(value, label) {
  if (typeof value === 'string') {
    assert.equal(FORBIDDEN_DOTS.test(value), false, `${label} contains forbidden dot: ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertNoForbiddenDots(item, `${label}[${idx}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      assertNoForbiddenDots(v, `${label}.${k}`);
    }
  }
}

async function createMultiRepoFixture() {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'agw-slots-int-')));
  const bareA = path.join(root, 'remote-a.git');
  const bareB = path.join(root, 'remote-b.git');
  const repoA = path.join(root, 'repo-a');
  const repoB = path.join(root, 'repo-b');
  const wtA = path.join(root, 'repo-a-wt');
  const prefsPath = path.join(root, 'prefs.json');

  await fs.mkdir(bareA, { recursive: true });
  await fs.mkdir(bareB, { recursive: true });
  git(bareA, ['init', '--bare', '-b', 'main']);
  git(bareB, ['init', '--bare', '-b', 'main']);

  // Seed repoA
  await fs.mkdir(repoA, { recursive: true });
  git(repoA, ['init', '-b', 'main']);
  git(repoA, ['config', 'user.name', 'Test User']);
  git(repoA, ['config', 'user.email', 'test@example.com']);
  await fs.writeFile(path.join(repoA, 'README.md'), '# repo-a\n', 'utf8');
  git(repoA, ['add', 'README.md']);
  git(repoA, ['commit', '-m', 'chore: init repo-a']);
  git(repoA, ['remote', 'add', 'origin', bareA]);
  git(repoA, ['push', '-u', 'origin', 'main']);

  // Create remote-only branch v1 on bareA via temporary commit
  git(repoA, ['checkout', '-b', 'v1']);
  await fs.writeFile(path.join(repoA, 'v1.txt'), 'v1\n', 'utf8');
  git(repoA, ['add', 'v1.txt']);
  git(repoA, ['commit', '-m', 'feat: add v1']);
  git(repoA, ['push', 'origin', 'v1']);
  git(repoA, ['checkout', 'main']);
  git(repoA, ['branch', '-D', 'v1']);

  // Create local branch + linked worktree occupying it
  git(repoA, ['branch', 'feat-wt']);
  git(repoA, ['worktree', 'add', wtA, 'feat-wt']);
  git(repoA, ['fetch', 'origin']);

  // Make repoA dirty
  await fs.writeFile(path.join(repoA, 'README.md'), '# repo-a\nupdated\n', 'utf8');

  // Seed repoB (clean, ahead of origin)
  await fs.mkdir(repoB, { recursive: true });
  git(repoB, ['init', '-b', 'main']);
  git(repoB, ['config', 'user.name', 'Test User']);
  git(repoB, ['config', 'user.email', 'test@example.com']);
  await fs.writeFile(path.join(repoB, 'index.js'), 'export const ok = true;\n', 'utf8');
  git(repoB, ['add', 'index.js']);
  git(repoB, ['commit', '-m', 'chore: init repo-b']);
  git(repoB, ['remote', 'add', 'origin', bareB]);
  git(repoB, ['push', '-u', 'origin', 'main']);

  // Advance bareB so repoB can pull or push
  const cloneB = path.join(root, 'clone-b');
  git(root, ['clone', bareB, cloneB]);
  git(cloneB, ['config', 'user.name', 'Test User']);
  git(cloneB, ['config', 'user.email', 'test@example.com']);
  await fs.writeFile(path.join(cloneB, 'remote.txt'), 'from remote\n', 'utf8');
  git(cloneB, ['add', 'remote.txt']);
  git(cloneB, ['commit', '-m', 'feat: remote update']);
  git(cloneB, ['push', 'origin', 'main']);
  git(repoB, ['fetch', 'origin']);

  return {
    root,
    repoA,
    repoB,
    wtA,
    prefsPath,
    cleanup: () => fs.rm(root, { recursive: true, force: true }),
  };
}

test('powertools-slots.json declares valid v1 schema and sidecar git handle', async () => {
  const manifest = JSON.parse(await fs.readFile(MANIFEST_PATH, 'utf8'));
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.id, 'agy-git');
  assert.equal(manifest.runtime, 'node');
  assert.equal(manifest.entry, 'sidecars/panel/powertools-slot-provider.mjs');
  assert.deepEqual(manifest.slots, ['overview']);
  assert.deepEqual(manifest.permissions, ['workspace-read', 'workspace-write']);
  assert.deepEqual(manifest.sidecar, {
    title: 'agy-git',
    id: 'panel',
    handles: ['git'],
  });
  assertNoForbiddenDots(manifest, 'manifest');
});

test('powertools-slot-provider handles render, toggles, picker, open-panel, branch switch, commit, pull, push, and batch-commit', async (t) => {
  const fx = await createMultiRepoFixture();
  t.after(fx.cleanup);

  const handler = createSlotProviderHandler({ prefsPath: fx.prefsPath, rustEngine: null });
  const workspacePaths = [fx.repoA, fx.repoB];

  // 1. Overview render (single-line color-coded rows) & composer hidden
  const ov = await handler({ id: 1, op: 'render', slot: 'overview', workspacePaths, language: 'zh-CN' });
  assert.equal(ov.ok, true);
  assert.equal(ov.hidden, false);
  assert.equal(ov.title, 'Git');
  assert.equal(ov.badge, '未提交 1');
  assert.equal(ov.rows.length, 2);
  assert.equal(ov.rows[0].titleActionId, 'open-panel');
  assert.deepEqual(ov.rows[0].badges, []);
  assert.deepEqual(ov.rows[1].badges, []);
  assert.equal(ov.rows[0].iconTone, 'warn');
  assert.equal(ov.rows[1].iconTone, 'info');
  assert.match(ov.rows[0].tooltip, /未提交/);
  for (const row of ov.rows) {
    for (const act of row.actions) {
      assert.equal(act.label, '', 'Row actions must be icon-only in single-line mode');
      assert.ok(act.icon, 'Row actions must include an icon');
    }
  }
  const openPanelHeaderAct = ov.headerActions.find((a) => a.id === 'open-panel');
  assert.ok(openPanelHeaderAct);
  assert.equal(openPanelHeaderAct.label, '');
  assert.equal(openPanelHeaderAct.icon, 'panel');
  assert.ok(openPanelHeaderAct.tooltip);
  assert.ok(ov.headerActions.some((a) => a.id === 'batch-commit' && a.label === '提交'));
  assertNoForbiddenDots(ov, 'overview');

  const comp = await handler({ id: 2, op: 'render', slot: 'composer', workspacePaths, language: 'zh-CN' });
  assert.equal(comp.ok, true);
  assert.equal(comp.hidden, true);
  assertNoForbiddenDots(comp, 'composer');

  // 2. Host display preferences hide overview slot / quick actions
  await fs.writeFile(fx.prefsPath, JSON.stringify({
    hostOverviewEnabled: false,
    hostComposerEnabled: true,
    hostQuickActionsEnabled: false,
  }), 'utf8');
  const ovHidden = await handler({ id: 3, op: 'render', slot: 'overview', workspacePaths, language: 'zh-CN' });
  assert.equal(ovHidden.hidden, true);
  const compStillHidden = await handler({ id: 4, op: 'render', slot: 'composer', workspacePaths, language: 'zh-CN' });
  assert.equal(compStillHidden.hidden, true);
  await fs.writeFile(fx.prefsPath, JSON.stringify({
    hostOverviewEnabled: true,
    hostComposerEnabled: false,
    hostQuickActionsEnabled: false,
  }), 'utf8');
  const ovNoActions = await handler({ id: 41, op: 'render', slot: 'overview', workspacePaths, language: 'zh-CN' });
  assert.equal(ovNoActions.hidden, false);
  assert.equal(ovNoActions.rows[0].actions.length, 0);
  await fs.writeFile(fx.prefsPath, JSON.stringify({
    hostOverviewEnabled: true,
    hostComposerEnabled: false,
    hostQuickActionsEnabled: true,
  }), 'utf8');

  // 3. Branch picker includes local, remote-only v1, and marks worktree-occupied branch disabled
  const picker = await handler({
    id: 5,
    op: 'picker',
    slot: 'overview',
    pickerId: 'branch',
    rowId: fx.repoA,
    workspacePaths,
    language: 'zh-CN',
  });
  assert.equal(picker.ok, true);
  const occupied = picker.options.find((o) => o.id === 'local:feat-wt');
  const remoteV1 = picker.options.find((o) => o.id === 'remote:origin/v1');
  assert.ok(occupied && occupied.disabled === true);
  assert.ok(remoteV1 && remoteV1.disabled === false);
  assertNoForbiddenDots(picker, 'picker');

  // 4. open-panel returns openSidecar (never openPath) and blocks spoofed out-of-workspace rowId
  const openPanel = await handler({
    id: 6,
    op: 'action',
    slot: 'overview',
    actionId: 'open-panel',
    rowId: fx.repoA,
    workspacePaths,
    language: 'zh-CN',
  });
  assert.equal(openPanel.ok, true);
  assert.deepEqual(openPanel.openSidecar, { title: 'agy-git', sidecarId: 'panel' });
  assert.equal(openPanel.openPath, undefined);

  const spoofed = await handler({
    id: 7,
    op: 'action',
    slot: 'overview',
    actionId: 'open-panel',
    rowId: path.join(fx.root, 'outside-repo'),
    workspacePaths,
    language: 'zh-CN',
  });
  assert.equal(spoofed.ok, false);

  // 5. Commit dirty repoA (auto-stage + auto-generated message), then push
  const committed = await handler({
    id: 8,
    op: 'action',
    slot: 'overview',
    actionId: 'commit',
    rowId: fx.repoA,
    workspacePaths,
    language: 'zh-CN',
  });
  assert.equal(committed.ok, true);
  assert.equal(git(fx.repoA, ['status', '--porcelain']), '');

  const pushed = await handler({
    id: 9,
    op: 'action',
    slot: 'overview',
    actionId: 'push',
    rowId: fx.repoA,
    workspacePaths,
    language: 'zh-CN',
  });
  assert.equal(pushed.ok, true);

  // 6. Switch repoA to remote tracking branch origin/v1
  const switched = await handler({
    id: 10,
    op: 'action',
    slot: 'overview',
    actionId: 'switch-branch',
    rowId: fx.repoA,
    value: 'remote:origin/v1',
    workspacePaths,
    language: 'zh-CN',
  });
  assert.equal(switched.ok, true);
  assert.equal(git(fx.repoA, ['branch', '--show-current']), 'v1');

  // 7. Pull repoB updates from bare remote
  const pulled = await handler({
    id: 11,
    op: 'action',
    slot: 'overview',
    actionId: 'pull',
    rowId: fx.repoB,
    workspacePaths,
    language: 'zh-CN',
  });
  assert.equal(pulled.ok, true);
  const remoteFile = await fs.readFile(path.join(fx.repoB, 'remote.txt'), 'utf8');
  assert.equal(remoteFile.replace(/\r\n/g, '\n'), 'from remote\n');

  // 8. batch-commit commits dirty repoB
  await fs.writeFile(path.join(fx.repoB, 'batch.txt'), 'hello\n', 'utf8');
  const batched = await handler({
    id: 12,
    op: 'action',
    slot: 'overview',
    actionId: 'batch-commit',
    workspacePaths,
    language: 'zh-CN',
  });
  assert.equal(batched.ok, true);
  assert.equal(git(fx.repoB, ['status', '--porcelain']), '');

  // 9. refresh succeeds cleanly
  const refreshed = await handler({
    id: 13,
    op: 'action',
    slot: 'overview',
    actionId: 'refresh',
    workspacePaths,
    language: 'en',
  });
  assert.equal(refreshed.ok, true);

  // 10. Clean synced repo shows green iconTone='ok' and zero redundant action icons
  await handler({ id: 14, op: 'action', slot: 'overview', actionId: 'push', rowId: fx.repoB, workspacePaths, language: 'en' });
  const syncedOv = await handler({ id: 15, op: 'render', slot: 'overview', workspacePaths: [fx.repoB], language: 'zh-CN' });
  assert.equal(syncedOv.rows[0].iconTone, 'ok');
  assert.deepEqual(syncedOv.rows[0].badges, []);
  assert.deepEqual(syncedOv.rows[0].actions, []);
  assert.match(syncedOv.rows[0].tooltip, /已同步/);
});

test('powertools-slot-provider NDJSON stdio subprocess round-trip works end-to-end', async (t) => {
  const fx = await createMultiRepoFixture();
  t.after(fx.cleanup);

  const child = spawn(process.execPath, [PROVIDER_PATH], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env },
  });
  t.after(() => {
    try { child.kill(); } catch {}
  });

  const rl = readline.createInterface({ input: child.stdout });
  const pending = new Map();
  rl.on('line', (line) => {
    const msg = JSON.parse(line);
    const resolve = pending.get(msg.id);
    if (resolve) {
      pending.delete(msg.id);
      resolve(msg);
    }
  });
  const send = (req) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for id ${req.id}`)), 10_000);
    pending.set(req.id, (msg) => {
      clearTimeout(timer);
      resolve(msg);
    });
    child.stdin.write(`${JSON.stringify(req)}\n`);
  });

  const ov = await send({ id: 101, op: 'render', slot: 'overview', workspacePaths: [fx.repoA], language: 'en' });
  assert.equal(ov.ok, true);
  assert.equal(ov.hidden, false);
  assert.equal(ov.title, 'Git');
  assert.ok(ov.headerActions.some((a) => a.id === 'open-panel' && a.icon === 'panel' && a.label === ''));
  assert.equal(ov.rows[0].titleActionId, 'open-panel');

  const act = await send({ id: 102, op: 'action', slot: 'composer', actionId: 'open-panel', rowId: fx.repoA, workspacePaths: [fx.repoA], language: 'en' });
  assert.equal(act.ok, true);
  assert.deepEqual(act.openSidecar, { title: 'agy-git', sidecarId: 'panel' });

  child.stdin.end();
});

test('open-panel focus handoff selects clicked repo on cold load, wakes warm events/wait, preserves manual switch, and ignores unrelated workspace', async (t) => {
  const fx = await createMultiRepoFixture();
  t.after(fx.cleanup);

  const repoC = path.join(fx.root, 'repo-c');
  await fs.mkdir(repoC, { recursive: true });
  git(repoC, ['init', '-b', 'main']);
  git(repoC, ['config', 'user.name', 'Test User']);
  git(repoC, ['config', 'user.email', 'test@example.com']);
  await fs.writeFile(path.join(repoC, 'README.md'), '# repo-c\n', 'utf8');
  git(repoC, ['add', 'README.md']);
  git(repoC, ['commit', '-m', 'chore: init repo-c']);

  const subDirB = path.join(fx.repoB, 'packages', 'app');
  await fs.mkdir(subDirB, { recursive: true });

  const dataDir = path.join(fx.root, 'shared-data');
  const focusFilePath = resolveSharedHostFocusPath({ dataDir });
  const workspacePaths = [fx.repoA, fx.repoB];
  const workspaceUris = workspacePaths.map((p) => toFileUri(p));

  const handler = createSlotProviderHandler({ prefsPath: fx.prefsPath, focusFilePath });
  const server = await startStandaloneServer({
    port: 0,
    workspacePaths,
    preferencesPath: path.join(fx.root, 'server-prefs.json'),
    hostFocusPath: focusFilePath,
  });
  t.after(() => server.close());

  const postApi = async (route, body) => {
    const res = await fetch(`${server.url}${route}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: server.url,
      },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.ok, true, JSON.stringify(json));
    return json.data;
  };

  // 1. open-panel with repoB writes host-focus.json
  const openRes1 = await handler({
    id: 201,
    op: 'action',
    slot: 'overview',
    actionId: 'open-panel',
    rowId: fx.repoB,
    workspacePaths,
    dataDir,
    language: 'zh-CN',
  });
  assert.equal(openRes1.ok, true);
  const focus1 = await readFreshHostFocusRequest({ filePath: focusFilePath });
  assert.ok(focus1?.nonce);
  assert.equal(toPathKey(focus1.worktreePath), toPathKey(fx.repoB));

  // 2. Cold /api/snapshot selects repoB and returns hostFocusApplied + hostFocusNonce
  const coldSnap = await postApi('/api/snapshot', { workspaceUris, allowCached: true });
  assert.equal(toPathKey(coldSnap.activeRepo.worktreePath), toPathKey(fx.repoB));
  assert.equal(coldSnap.hostFocusNonce, focus1.nonce);
  assert.equal(coldSnap.hostFocusApplied?.repoId, coldSnap.activeRepo.id);

  // Manual switch back to repoA with lastHostFocusNonce stays on repoA
  const repoASummary = coldSnap.repositories.find((r) => toPathKey(r.worktreePath) === toPathKey(fx.repoA));
  const repoBSummary = coldSnap.repositories.find((r) => toPathKey(r.worktreePath) === toPathKey(fx.repoB));
  assert.ok(repoASummary && repoBSummary);
  const manualSnap = await postApi('/api/snapshot', {
    workspaceUris,
    selectedRepoId: repoASummary.id,
    lastHostFocusNonce: focus1.nonce,
    allowCached: true,
  });
  assert.equal(manualSnap.activeRepo.id, repoASummary.id);
  assert.equal(manualSnap.hostFocusApplied, undefined);

  // 3. Warm switch via subdirectory rowId under repoB wakes /api/events/wait and switches snapshot to repoB
  const openRes2 = await handler({
    id: 202,
    op: 'action',
    slot: 'overview',
    actionId: 'open-panel',
    rowId: subDirB,
    workspacePaths,
    dataDir,
    language: 'zh-CN',
  });
  assert.equal(openRes2.ok, true);
  const focus2 = await readFreshHostFocusRequest({ filePath: focusFilePath });
  assert.ok(focus2?.nonce && focus2.nonce !== focus1.nonce);
  assert.equal(toPathKey(focus2.worktreePath), toPathKey(fx.repoB));

  const waitRes = await postApi('/api/events/wait', {
    workspaceKey: manualSnap.workspaceKey,
    sinceRevision: manualSnap.revision,
    lastHostFocusNonce: focus1.nonce,
    timeoutMs: 1500,
  });
  assert.equal(waitRes.refresh, 'full');

  const warmSnap = await postApi('/api/snapshot', {
    workspaceUris,
    selectedRepoId: repoASummary.id,
    lastHostFocusNonce: focus1.nonce,
    allowCached: true,
  });
  assert.equal(warmSnap.activeRepo.id, repoBSummary.id);
  assert.equal(warmSnap.hostFocusNonce, focus2.nonce);
  assert.equal(warmSnap.hostFocusApplied?.repoId, repoBSummary.id);

  // 4. Subsequent manual switch with new nonce stays on repoA
  const afterWarmManual = await postApi('/api/snapshot', {
    workspaceUris,
    selectedRepoId: repoASummary.id,
    lastHostFocusNonce: focus2.nonce,
    allowCached: true,
  });
  assert.equal(afterWarmManual.activeRepo.id, repoASummary.id);
  assert.equal(afterWarmManual.hostFocusApplied, undefined);

  // 5. Unrelated workspace (repoC) stays on repoC with hostFocusNonce set and no hostFocusApplied
  const unrelatedSnap = await postApi('/api/snapshot', {
    workspaceUris: [toFileUri(repoC)],
    allowCached: true,
  });
  assert.equal(toPathKey(unrelatedSnap.activeRepo.worktreePath), toPathKey(repoC));
  assert.equal(unrelatedSnap.hostFocusNonce, focus2.nonce);
  assert.equal(unrelatedSnap.hostFocusApplied, undefined);
});

test('single-repo overview header shows push after commit, pull when behind, publish when unpublished, and caps actions at 4 preserving open-panel and refresh', async (t) => {
  const fx = await createMultiRepoFixture();
  t.after(fx.cleanup);

  const handler = createSlotProviderHandler({ prefsPath: fx.prefsPath, rustEngine: null });

  // 1. Single-repo dirty (repoA): shows batch-commit, no push-all
  const dirtyOv = await handler({ id: 301, op: 'render', slot: 'overview', workspacePaths: [fx.repoA], language: 'zh-CN' });
  assert.equal(dirtyOv.ok, true);
  assert.ok(dirtyOv.headerActions.some((a) => a.id === 'batch-commit' && a.label === '提交' && a.tone === 'active'));
  assert.equal(dirtyOv.headerActions.some((a) => a.id === 'push-all'), false);
  assert.ok(dirtyOv.headerActions.some((a) => a.id === 'open-panel'));
  assert.ok(dirtyOv.headerActions.some((a) => a.id === 'refresh'));
  assertNoForbiddenDots(dirtyOv, 'single-repo dirty');

  // 2. Commit single repo via batch-commit -> re-render shows active push-all, no batch-commit
  const committed = await handler({ id: 302, op: 'action', slot: 'overview', actionId: 'batch-commit', workspacePaths: [fx.repoA], language: 'zh-CN' });
  assert.equal(committed.ok, true);

  const aheadOv = await handler({ id: 303, op: 'render', slot: 'overview', workspacePaths: [fx.repoA], language: 'zh-CN' });
  assert.equal(aheadOv.ok, true);
  assert.equal(aheadOv.headerActions.some((a) => a.id === 'batch-commit'), false);
  const pushAct = aheadOv.headerActions.find((a) => a.id === 'push-all');
  assert.ok(pushAct, 'expected push-all header action after committing in single-repo mode');
  assert.equal(pushAct.label, '推送');
  assert.equal(pushAct.icon, 'push');
  assert.equal(pushAct.tone, 'active');
  assert.ok(aheadOv.headerActions.some((a) => a.id === 'open-panel'));
  assert.ok(aheadOv.headerActions.some((a) => a.id === 'refresh'));
  assertNoForbiddenDots(aheadOv, 'single-repo ahead');

  // 3. Push via push-all -> clears push-all from header
  const pushed = await handler({ id: 304, op: 'action', slot: 'overview', actionId: 'push-all', workspacePaths: [fx.repoA], language: 'zh-CN' });
  assert.equal(pushed.ok, true);

  const syncedOv = await handler({ id: 305, op: 'render', slot: 'overview', workspacePaths: [fx.repoA], language: 'zh-CN' });
  assert.equal(syncedOv.headerActions.some((a) => a.id === 'push-all'), false);
  assert.equal(syncedOv.headerActions.some((a) => a.id === 'batch-commit'), false);
  assert.equal(syncedOv.headerActions.some((a) => a.id === 'pull-all'), false);

  // 4. Single-repo behind (repoB): shows pull-all, executing clears it
  const behindOv = await handler({ id: 306, op: 'render', slot: 'overview', workspacePaths: [fx.repoB], language: 'zh-CN' });
  assert.equal(behindOv.ok, true);
  const pullAct = behindOv.headerActions.find((a) => a.id === 'pull-all');
  assert.ok(pullAct, 'expected pull-all header action when single repo is behind');
  assert.equal(pullAct.label, '拉取');
  assert.equal(pullAct.icon, 'pull');
  assertNoForbiddenDots(behindOv, 'single-repo behind');

  const pulled = await handler({ id: 307, op: 'action', slot: 'overview', actionId: 'pull-all', workspacePaths: [fx.repoB], language: 'zh-CN' });
  assert.equal(pulled.ok, true);
  const afterPullOv = await handler({ id: 308, op: 'render', slot: 'overview', workspacePaths: [fx.repoB], language: 'zh-CN' });
  assert.equal(afterPullOv.headerActions.some((a) => a.id === 'pull-all'), false);

  // 5. Single-repo unpublished local branch: shows neutral push-all (no tone)
  git(fx.repoA, ['checkout', '-b', 'local-only']);
  const unpubOv = await handler({ id: 309, op: 'render', slot: 'overview', workspacePaths: [fx.repoA], language: 'zh-CN' });
  const unpubPush = unpubOv.headerActions.find((a) => a.id === 'push-all');
  assert.ok(unpubPush, 'expected push-all header action for unpublished branch');
  assert.equal(unpubPush.label, '推送');
  assert.equal(unpubPush.tone, undefined);
  assertNoForbiddenDots(unpubOv, 'single-repo unpublished');

  // 6. Combined dirty + behind + ahead workspace caps headerActions at 4 and keeps open-panel + refresh
  const capHandler = createSlotProviderHandler({
    prefsPath: fx.prefsPath,
    rustEngine: null,
    discoverRepositories: async () => ([
      { id: 'r1', name: 'r1', worktreePath: fx.repoA, gitCommonDir: path.join(fx.repoA, '.git'), gitDir: path.join(fx.repoA, '.git'), isBare: false },
    ]),
    queryReposOverview: async () => ({
      repos: [{
        id: 'r1',
        name: 'r1',
        worktreePath: fx.repoA,
        isBare: false,
        branch: 'main',
        isDetached: false,
        upstream: 'origin/main',
        ahead: 2,
        behind: 3,
        dirtyCount: 1,
        conflictedCount: 0,
        stagedCount: 0,
        unstagedCount: 1,
        untrackedCount: 0,
        hasConflict: false,
        error: null,
      }],
    }),
  });
  const cappedOv = await capHandler({ id: 310, op: 'render', slot: 'overview', workspacePaths: [fx.repoA], language: 'zh-CN' });
  assert.equal(cappedOv.ok, true);
  assert.ok(cappedOv.headerActions.length <= 4, `expected <= 4 headerActions, got ${cappedOv.headerActions.length}`);
  assert.deepEqual(
    cappedOv.headerActions.map((a) => a.id),
    ['batch-commit', 'pull-all', 'open-panel', 'refresh'],
  );
  assertNoForbiddenDots(cappedOv, 'capped headerActions');
});

test('powertools-slot-provider handles NON_FAST_FORWARD on push, push-all, pull, and pull-all with fetch refresh', async (t) => {
  const fx = await createMultiRepoFixture();
  t.after(() => fs.rm(fx.root, { recursive: true, force: true }));

  const fetched = [];
  const makeHandler = ({ ahead = 1, behind = 1 } = {}) => createSlotProviderHandler({
    prefsPath: fx.prefsPath,
    rustEngine: null,
    discoverRepositories: async () => ([
      { id: 'r1', name: 'r1', worktreePath: fx.repoA, gitCommonDir: path.join(fx.repoA, '.git'), gitDir: path.join(fx.repoA, '.git'), isBare: false },
    ]),
    queryReposOverview: async () => ({
      repos: [{
        id: 'r1',
        name: 'r1',
        worktreePath: fx.repoA,
        isBare: false,
        branch: 'main',
        isDetached: false,
        upstream: 'origin/main',
        ahead,
        behind,
        dirtyCount: 0,
        conflictedCount: 0,
        stagedCount: 0,
        unstagedCount: 0,
        untrackedCount: 0,
        hasConflict: false,
        error: null,
      }],
    }),
    pushBranch: async () => {
      throw new AppError(ERROR_CODES.NON_FAST_FORWARD, 'rejected non-fast-forward');
    },
    updateBranch: async () => {
      throw new AppError(ERROR_CODES.NON_FAST_FORWARD, 'not possible to fast-forward');
    },
    fetchRepository: async (params) => {
      fetched.push(params.worktreePath);
      return { remotes: ['origin'], updated: true };
    },
  });

  const handler = makeHandler();
  const workspacePaths = [fx.repoA];

  // push -> triggers fetchRepository and returns actionable guidance
  const pushRes = await handler({ id: 401, op: 'action', slot: 'overview', actionId: 'push', rowId: fx.repoA, workspacePaths, language: 'zh-CN' });
  assert.equal(pushRes.ok, false);
  assert.equal(pushRes.refresh, true);
  assert.match(pushRes.error, /已刷新远端状态/);
  assert.equal(fetched.length, 1);

  // push-all -> triggers fetchRepository and reports diverged count
  const pushAllRes = await handler({ id: 402, op: 'action', slot: 'overview', actionId: 'push-all', workspacePaths, language: 'zh-CN' });
  assert.equal(pushAllRes.ok, false);
  assert.equal(pushAllRes.refresh, true);
  assert.match(pushAllRes.error, /分叉需拉取 1/);
  assert.equal(fetched.length, 2);

  // pull -> returns actionable guidance without manual terminal directive
  const pullRes = await handler({ id: 403, op: 'action', slot: 'overview', actionId: 'pull', rowId: fx.repoA, workspacePaths, language: 'zh-CN' });
  assert.equal(pullRes.ok, false);
  assert.equal(pullRes.refresh, true);
  assert.match(pullRes.error, /Merge 或 Rebase/);

  // pull-all -> reports diverged count
  const pullAllRes = await handler({ id: 404, op: 'action', slot: 'overview', actionId: 'pull-all', workspacePaths, language: 'en' });
  assert.equal(pullAllRes.ok, false);
  assert.equal(pullAllRes.refresh, true);
  assert.match(pullAllRes.error, /Diverged 1/);
});

