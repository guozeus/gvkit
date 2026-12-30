import { DirectorBackup, SCOPE } from './directorBackup';
import type { App, Component } from 'obsidian';

export const SERVICES_PATH = 'settings/gvkit/director-services.md';
export const SERVICE_CONTROL_PATH = 'settings/gvkit/director-service-control.md';
const STATUS_MARK = '<!-- gvkit-director-services -->';
const CONTROL_MARK = '<!-- gvkit-director-service-control -->';
export const weeklyLabels = {
 waiting: '等待执行', running: '正在备份', verified: '已验证完成',
 incomplete: '备份未完成', overdue: '已逾期', paused: '已暂停',
} as const;
type WeeklyStatus = keyof typeof weeklyLabels;
type Log = { at: number; week: string; status: WeeklyStatus; completed: number; group: string; reason: string };
export type Weekly = { revision: string; paused: boolean; week: string; status: WeeklyStatus;
 checked: number; lastSuccess: number; next: number; completed: number; total: number;
 group: string; reason: string; failures: number; logs: Log[] };
type Control = { v: 1; weekly: { revision: string; paused: boolean } };
const integer = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0;
const revision = (v: unknown) => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v);
function record(raw: string, mark: string) {
 const lines = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trimEnd().split('\n');
 if (lines.length !== 2 || lines[0] !== mark) throw Error('周备份记录格式出错');
 return JSON.parse(lines[1]!);
}
function validLog(w: any): boolean {
 return !!w && integer(w.at) && typeof w.week === 'string' && typeof w.status === 'string'
  && Object.prototype.hasOwnProperty.call(weeklyLabels, w.status) && integer(w.completed) && w.completed <= 13
  && typeof w.group === 'string' && typeof w.reason === 'string';
}
export function parseServices(raw: string): Weekly {
 const data = record(raw, STATUS_MARK), w = data?.weekly;
 if (data?.v !== 1 || !integer(data.updated) || !validLog({ ...w, at: w?.checked })
  || !revision(w?.revision) || typeof w.paused !== 'boolean' || !integer(w.lastSuccess)
  || !integer(w.next) || w.total !== 13 || !integer(w.failures) || !Array.isArray(w.logs)
  || w.logs.length > 32 || !w.logs.every(validLog)) throw Error('周备份状态不完整');
 return w;
}
export function parseControl(raw: string): Control | null {
 const v = record(raw, CONTROL_MARK);
 if (v && v.constructor === Object && Object.keys(v).length === 0) return null;
 if (v?.v !== 1 || !revision(v.weekly?.revision) || typeof v.weekly?.paused !== 'boolean')
  throw Error('周备份控制记录格式出错');
 return v;
}
export function pendingWeekly(control: Control | null, weekly: Weekly) {
 return control?.weekly.revision === weekly.revision && control.weekly.paused !== weekly.paused;
}
async function read(app: App, path: string) {
 const file = app.vault.getFileByPath(path);
 return file ? app.vault.read(file) : await app.vault.adapter?.exists(path) ? app.vault.adapter.read(path) : null;
}
export async function requestWeekly(app: App, weekly: Weekly): Promise<Control> {
 const file = app.vault.getFileByPath(SERVICE_CONTROL_PATH);
 if (!file) throw Error('周备份控制尚未同步');
 const target: Control = { v: 1, weekly: { revision: weekly.revision, paused: !weekly.paused } };
 await app.vault.process(file, raw => {
  if (file.path !== SERVICE_CONTROL_PATH) throw Error('周备份控制位置已变更');
  const previous = parseControl(raw);
  if (pendingWeekly(previous, weekly)) throw Error('请等待周备份设置回执');
  return CONTROL_MARK + '\n' + JSON.stringify(target) + '\n';
 });
 return target;
}
export function weeklyTime(at: number) {
 return at ? new Date(at * 1000).toLocaleString('zh-CN', {
  timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
 }) : '尚无记录';
}
function add<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text = '', cls = '') {
 const el = parent.ownerDocument.createElement(tag); el.textContent = text;
 if (cls) el.className = cls; parent.append(el); return el;
}
export class DirectorWeekly {
 readonly root: HTMLDetailsElement;
 private summary: HTMLElement;
 private body: HTMLElement;
 private backup:DirectorBackup;
 private badge='';
 private weekly: Weekly | null = null;
 private control: Control | null = null;
 private controlReady = false;
 private reading = false;
 private submitting = false;
 private message = '';
 private token = 0;
 private active = false;
 private closed = false;
 private request: Control | null = null;
 constructor(private app: App, host: Component, parent: HTMLElement) {
  this.root = add(parent, 'details', '', 'gvkit-director-weekly');
  this.root.hidden = true;
  this.summary = add(this.root, 'summary', '备份管理 · 等待状态同步');
  const scroll=add(this.root,'div','','gvkit-weekly-body');
  const scope=add(scroll,'div');
  this.backup=new DirectorBackup(app,scope,badge=>{this.badge=badge;this.paint();});
  const weekly=add(scroll,'details');
  add(weekly,'summary','周备份 · 状态、设置与日志');
  scroll.prepend(weekly);
  this.body=add(weekly,'div');
  this.body.setAttribute('aria-live', 'polite');
  for (const event of ['create', 'modify', 'delete', 'rename'] as const) {
   host.registerEvent(app.vault.on(event as 'modify', file => {
    if (this.active && file.path===SCOPE) void this.backup.refresh();
    if (this.active && [SERVICES_PATH, SERVICE_CONTROL_PATH].includes(file.path)) void this.refresh();
   }));
  }
  host.register(() => { this.closed = true; this.token++; });
 }
 show(active: boolean) { this.active = active; this.root.hidden = !active; }
 async refresh() {
  if (!this.active || this.closed) return;
  const scope=this.backup.refresh();
  const token = ++this.token; this.reading = true;
  try {
   const [status, control] = await Promise.all([read(this.app, SERVICES_PATH), read(this.app, SERVICE_CONTROL_PATH)]);
   if (token !== this.token || this.closed) return;
   this.weekly = status === null ? null : parseServices(status);
   this.controlReady = false;
   try { this.control = control === null ? null : parseControl(control); this.controlReady = control !== null; }
   catch { this.message = '控制记录读取出错，请检查同步'; }
   if (this.request && this.weekly && this.request.weekly.revision !== this.weekly.revision) {
    this.message = this.request.weekly.paused === this.weekly.paused ? '设置已确认'
     : '状态已更新，本次设置未确认，请核对后重试';
    this.request = null;
   }
  } catch { if (token === this.token) { this.weekly = null; this.controlReady = false; this.message = '读取周备份状态出错，请检查同步'; } }
  finally { await scope; if (token === this.token && !this.closed) { this.reading = false; this.paint(); } }
 }
 private paint() {
  const w = this.weekly;
  this.summary.textContent = '备份管理 · ' + (this.badge?this.badge+' · ':'') + '周备份 · ' + (w ? weeklyLabels[w.status] + ' · ' + w.completed + '/' + w.total + ' 组'
   : this.reading ? '正在读取…' : '等待状态同步');
  this.body.replaceChildren();
  if (w) {
   add(this.body, 'div', '最近成功：' + weeklyTime(w.lastSuccess) + '（北京时间）');
   add(this.body, 'div', '本轮：' + (w.week || '尚无记录') + ' · ' + w.completed + '/' + w.total + ' 组'
    + (w.group ? ' · ' + w.group : ''));
   add(this.body, 'div', '上次检查：' + weeklyTime(w.checked) + ' · 下次：' + weeklyTime(w.next));
   if (w.reason || w.failures) add(this.body, 'div', '未完成原因：' + (w.reason || '尚未记录') + ' · 连续出错 ' + w.failures + ' 次');
   const pending = this.submitting || pendingWeekly(this.control, w) || !!this.request && this.request.weekly.revision === w.revision;
   const button = add(this.body, 'button', pending ? '设置待确认' : w.paused ? '继续周备份' : '暂停周备份');
   button.type = 'button'; button.disabled = pending || !this.controlReady;
   button.onclick = () => { void this.change(); };
   add(this.body, 'span', w.paused ? ' 后续备份已暂停；回报继续' : ' 仅影响下一轮，运行中的备份继续', 'gvkit-weekly-hint');
   if (pending) add(this.body, 'div', '正在等待开发机状态回执，请勿重复操作');
   add(this.body, 'h4', '近期运行日志');
   if (!w.logs.length) add(this.body, 'div', '尚无运行日志');
   for (const log of w.logs) add(this.body, 'div', weeklyTime(log.at) + ' · ' + weeklyLabels[log.status]
    + ' · ' + log.completed + '/' + w.total + ' 组' + (log.group ? ' · ' + log.group : '')
    + (log.reason ? ' · ' + log.reason : ''), 'gvkit-weekly-log');
  }
  if (this.message) add(this.body, 'div', this.message, 'gvkit-weekly-message');
  const refresh = add(this.body, 'button', '重新读取'); refresh.type = 'button';
  refresh.disabled = this.reading; refresh.onclick = () => { void this.refresh(); };
 }
 private async change() {
  const w = this.weekly;
  if (!this.active || !w || this.submitting || !this.controlReady || pendingWeekly(this.control, w) || this.request) return;
  const sync = this.root.parentElement?.querySelector<HTMLElement>('.gvkit-sync-status')?.dataset.state;
  if (sync && ['disconnected', 'disabled', 'paused', 'error', 'connecting', 'uninitialized'].includes(sync)) {
   this.message = '请先连接 Obsidian 同步，周备份设置未更改'; this.paint(); return;
  }
  this.submitting = true; this.message = ''; this.paint();
  try { this.request = this.control = await requestWeekly(this.app, w); }
  catch { this.message = '周备份设置未确认，请检查同步状态'; }
  finally { this.submitting = false; if (!this.closed) { this.paint(); void this.refresh(); } }
 }
}
