import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { Window } from 'happy-dom';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

test('周备份固定文件协议、下轮设置回执及独立折叠入口', async () => {
 const dir = await mkdtemp(join(tmpdir(), 'gvkit-weekly-'));
 const win = new Window();
 try {
  await build({ entryPoints: ['src/directorWeekly.ts'], outfile: join(dir, 'weekly.mjs'), bundle: true, platform: 'node', format: 'esm' });
  const m = await import(pathToFileURL(join(dir, 'weekly.mjs')).href);
  const weekly = { revision: 'a'.repeat(32), paused: false, week: '20261227', status: 'verified',
   checked: 1798430000, lastSuccess: 1798430000, next: 1799032800, completed: 13, total: 13,
   group: '', reason: '', failures: 0, logs: [{ at: 1798430000, week: '20261227', status: 'verified', completed: 13, group: '', reason: '' }] };
  const status = w => '<!-- gvkit-director-services -->\n' + JSON.stringify({ v: 1, updated: 1798430000, weekly: w }) + '\n';
  const blank = '<!-- gvkit-director-service-control -->\n{}\n';
  assert.deepEqual(m.parseServices(status(weekly)), weekly);
  assert.throws(() => m.parseServices(status({ ...weekly, completed: 14 })));
  assert.throws(() => m.parseServices(status({ ...weekly, revision: 'bad' })));
  assert.throws(() => m.parseServices(status({ ...weekly, logs: [{ ...weekly.logs[0], status: 'bad' }] })));
  assert.throws(() => m.parseControl('unrelated note'));
  assert.equal(m.parseControl(blank), null);
  const files = new Map([[m.SERVICES_PATH, status(weekly)], [m.SERVICE_CONTROL_PATH, blank]]);
  const writes = [];
  const listeners = [], disposers = [];
  const app = { vault: {
   getFileByPath: path => files.has(path) ? { path } : null,
   read: async file => files.get(file.path),
   process: async (file, fn) => { const raw = fn(files.get(file.path)); writes.push(file.path); files.set(file.path, raw); },
   on: (event, fn) => { listeners.push(fn); return {}; },
  } };
  const host = { registerEvent() {}, register(fn) { disposers.push(fn); } };
  const parent = win.document.createElement('div');
  const panel = new m.DirectorWeekly(app, host, parent);
  assert.equal(panel.root.hidden, true);
  panel.show(true); await panel.refresh();
  assert.match(panel.root.querySelector('summary').textContent, /已验证完成.*13\/13/);
  assert.match(panel.root.textContent, /最近成功/);
  assert.equal(panel.root.open, false);
  panel.root.open = true;
  let button = [...panel.root.querySelectorAll('button')].find(b => b.textContent === '暂停周备份');
  button.click();
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.deepEqual(writes, [m.SERVICE_CONTROL_PATH]);
  const submitted = m.parseControl(files.get(m.SERVICE_CONTROL_PATH));
  assert.deepEqual(submitted, { v: 1, weekly: { revision: weekly.revision, paused: true } });
  assert.equal(m.pendingWeekly(submitted, weekly), true);
  assert.match(panel.root.textContent, /设置待确认/);
  assert.match(panel.root.querySelector('summary').textContent, /已验证完成/);
  await assert.rejects(() => m.requestWeekly(app, weekly));
  files.set(m.SERVICES_PATH, status({ ...weekly, revision: 'b'.repeat(32), paused: true, status: 'paused' }));
  await panel.refresh();
  assert.match(panel.root.textContent, /设置已确认/);
  assert.match(panel.root.textContent, /继续周备份/);
  assert.equal(panel.root.open, true);
  panel.show(false); assert.equal(panel.root.hidden, true);
  assert.equal(writes.includes(m.SERVICES_PATH), false);
  disposers.forEach(fn => fn());
 } finally { win.happyDOM.abort(); await rm(dir, { recursive: true, force: true }); }
});
