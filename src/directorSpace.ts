import type { App, Component } from 'obsidian';

export const SPACE_PATH = 'settings/gvkit/director-space.md';
export const SPACE_CONTROL_PATH = 'settings/gvkit/director-space-control.md';
const STATUS_MARK = '<!-- gvkit-director-space -->';
const CONTROL_MARK = '<!-- gvkit-director-space-control -->';
const revision = (v: unknown) => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v);
const id = (v: unknown) => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(v);
const integer = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0;
const text = (v: unknown) => typeof v === 'string' && v.length <= 6000;
const decisions = ['', 'keep', 'delete'] as const;
export type SpaceDecision = typeof decisions[number];
export type SpaceItem = { id: string; kind: 'group'|'dir'|'file'; name: string; path: string; bytes: number;
 category: string; advice: string; reason: string; impact: string; recover: string; locked: boolean; focus: boolean;
 groupId: string; decision: SpaceDecision; decidedAt: number; delta: number };
export type SpaceState = { v: 1; revision: string; updated: number; scanAt: number; attempt: number; total: number;
 free: number; threshold: number; level: string; error: string; items: SpaceItem[];
 logs: { at: number; text: string }[]; receipt: { request: string; status: string; message: string } };
export type SpaceChange = { id: string; decision: SpaceDecision };
export type SpaceControl = { v: 1; revision: string; request: string; action: 'decide'; changes: SpaceChange[] }
 | { v: 1; revision: string; request: string; action: 'scan'; id: '' };

function record(raw: string, marker: string) {
 const lines = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trimEnd().split('\n');
 if (lines.length !== 2 || lines[0] !== marker || lines[1]!.length > 8_000_000) throw Error('空间管理记录格式出错');
 return JSON.parse(lines[1]!);
}
export function parseSpace(raw: string): SpaceState {
 const d = record(raw, STATUS_MARK);
 if (d?.v !== 1 || !revision(d.revision) || ![d.updated,d.scanAt,d.attempt,d.total,d.free,d.threshold].every(integer)
  || d.free > d.total || !['normal','low','critical','urgent'].includes(d.level) || !text(d.error)
  || !Array.isArray(d.items) || d.items.length > 10000 || !Array.isArray(d.logs) || d.logs.length > 128
  || !d.logs.every((l: any) => l && integer(l.at) && text(l.text))
  || !d.receipt || !(d.receipt.request === '' || revision(d.receipt.request))
  || !['','ok','rejected'].includes(d.receipt.status) || !text(d.receipt.message)) throw Error('空间状态不完整');
 const seen = new Set<string>();
 for (const r of d.items) {
  if (!r || !id(r.id) || seen.has(r.id) || !['group','dir','file'].includes(r.kind) || !integer(r.bytes)
   || !['name','path','category','advice','reason','impact','recover'].every(k => text(r[k]))
   || !['保护','保留','可重建','可归档','待判断'].includes(r.advice)
   || typeof r.locked !== 'boolean' || typeof r.focus !== 'boolean'
   || !(r.groupId === '' || id(r.groupId)) || !decisions.includes(r.decision)
   || !integer(r.decidedAt) || !Number.isSafeInteger(r.delta)) throw Error('空间项目记录不完整');
  seen.add(r.id);
 }
 return d;
}
export function parseSpaceControl(raw: string): SpaceControl | null {
 const d = record(raw, CONTROL_MARK);
 if (d && d.constructor === Object && Object.keys(d).length === 0) return null;
 if (d?.v !== 1 || !revision(d.revision) || !revision(d.request)) throw Error('空间选择记录格式出错');
 if (d.action === 'scan' && d.id === '') return d;
 if (d.action !== 'decide' || !Array.isArray(d.changes) || !d.changes.length || d.changes.length > 200) throw Error('空间选择范围不完整');
 const seen = new Set();
 for (const r of d.changes) {
  if (!r || !id(r.id) || seen.has(r.id) || !decisions.includes(r.decision)) throw Error('空间选择范围不完整');
  seen.add(r.id);
 }
 return d;
}
export function pendingSpace(control: SpaceControl | null, state: SpaceState) {
 return !!control && !(control.request === state.receipt.request && ['ok','rejected'].includes(state.receipt.status));
}
function requestId() {
 const bytes = new Uint8Array(16);
 globalThis.crypto.getRandomValues(bytes);
 return Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('');
}
async function read(app: App, path: string) {
 const f = app.vault.getFileByPath(path);
 return f ? app.vault.read(f) : await app.vault.adapter?.exists(path) ? app.vault.adapter.read(path) : null;
}
export async function requestSpace(app: App, state: SpaceState, changes: SpaceChange[] | null): Promise<SpaceControl> {
 const file = app.vault.getFileByPath(SPACE_CONTROL_PATH);
 if (!file) throw Error('空间管理控制尚未同步');
 if (changes !== null) {
  if (!changes.length || changes.length > 200) throw Error('每次最多保存 200 项选择');
  const known = new Map(state.items.map(i => [i.id,i]));
  const seen = new Set();
  for (const c of changes) {
   const item = known.get(c.id);
   if (!item || seen.has(c.id) || !decisions.includes(c.decision) || c.decision === 'delete' && item.locked) throw Error('选择包含需要保护的项目，请重新核对');
   seen.add(c.id);
  }
 }
 const target: SpaceControl = changes === null
  ? { v:1,revision:state.revision,request:requestId(),action:'scan',id:'' }
  : { v:1,revision:state.revision,request:requestId(),action:'decide',changes:changes.map(c=>({...c})) };
 await app.vault.process(file, raw => {
  if (file.path !== SPACE_CONTROL_PATH) throw Error('空间控制位置已变更');
  const previous = parseSpaceControl(raw);
  if (pendingSpace(previous,state)) throw Error('上一批选择仍在等待确认，请先重新读取');
  return CONTROL_MARK+'\n'+JSON.stringify(target)+'\n';
 });
 return target;
}
function add<K extends keyof HTMLElementTagNameMap>(p: HTMLElement, tag: K, value = '', cls = '') {
 const el = p.ownerDocument.createElement(tag); el.textContent = value;
 if (cls) el.className = cls; p.append(el); return el;
}
export function spaceBytes(n: number) {
 return n >= 1073741824 ? (n/1073741824).toFixed(2)+' GiB' : (n/1048576).toFixed(1)+' MiB';
}
export function spaceTime(at: number) {
 return at ? new Date(at*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}) : '尚无记录';
}
type View = 'focus'|'group'|'dir'|'file'|'decisions';
const views: [View,string][] = [['focus','优先处理'],['group','按用途'],['dir','大目录'],['file','大文件'],['decisions','已确认']];
const levelNames: Record<string,string> = {normal:'空间充足',low:'建议整理',critical:'信息库备份空间不足',urgent:'备份空间紧张'};

export class DirectorSpace {
 readonly root: HTMLDetailsElement;
 private summary: HTMLElement;
 private info: HTMLElement;
 private messageEl: HTMLElement;
 private search: HTMLInputElement;
 private tabs: HTMLElement;
 private list: HTMLElement;
 private tools: HTMLElement;
 private staging: HTMLElement;
 private footer: HTMLElement;
 private history: HTMLDetailsElement;
 private data: SpaceState | null = null;
 private control: SpaceControl | null = null;
 private controlReady = false;
 private active = false;
 private closed = false;
 private reading = false;
 private submitting = false;
 private token = 0;
 private view: View = 'focus';
 private page = 0;
 private query = '';
 private drafts = new Map<string,SpaceDecision>();
 private request: SpaceControl | null = null;
 private requestAt = 0;
 private message = '';
 constructor(private app: App, host: Component, parent: HTMLElement) {
  this.root = add(parent,'details','','gvkit-director-space'); this.root.hidden = true;
  this.summary = add(this.root,'summary','空间管理 · 等待状态同步');
  const body = add(this.root,'div','','gvkit-space-body');
  this.info = add(body,'div','','gvkit-space-info');
  add(body,'p','默认保留。可以连续标记想删除的项目，再保存这一批。当前只记录意向，文件仍在。','gvkit-space-policy');
  this.tools = add(body,'div','','gvkit-space-tools');
  this.messageEl = add(body,'div','','gvkit-space-message'); this.messageEl.setAttribute('role','status');
  this.staging = add(body,'div','','gvkit-space-staging');
  this.tabs = add(body,'div','','gvkit-space-tabs'); this.tabs.setAttribute('role','tablist');
  this.search = add(body,'input','','gvkit-space-search'); this.search.type = 'search';
  this.search.placeholder = '查找名称、用途或路径'; this.search.setAttribute('aria-label','查找空间项目');
  this.search.oninput = () => { this.query=this.search.value.trim().toLocaleLowerCase(); this.page=0; this.paintList(); };
  this.list = add(body,'div','','gvkit-space-list');
  this.footer = add(body,'div','','gvkit-space-footer');
  this.history = add(body,'details','','gvkit-space-history');
  add(this.history,'summary','扫描与操作日志');
  for (const event of ['create','modify','delete','rename'] as const) {
   host.registerEvent(app.vault.on(event as 'modify',file => {
    if (this.active && [SPACE_PATH,SPACE_CONTROL_PATH].includes(file.path)) void this.refresh();
   }));
  }
  host.register(() => { this.closed=true; this.token++; });
 }
 show(active: boolean) { this.active=active; this.root.hidden=!active; }
 async refresh() {
  if (!this.active || this.closed) return;
  const token=++this.token; this.reading=true;
  try {
   const [status,control] = await Promise.all([read(this.app,SPACE_PATH),read(this.app,SPACE_CONTROL_PATH)]);
   if (token!==this.token || this.closed) return;
   this.data=status===null?null:parseSpace(status);
   this.controlReady=false;
   try { this.control=control===null?null:parseSpaceControl(control);this.controlReady=control!==null; }
   catch { this.message='选择记录读取出错，请检查同步'; }
   if (this.request && this.data?.receipt.request===this.request.request && ['ok','rejected'].includes(this.data.receipt.status)) {
    const ok=this.data.receipt.status==='ok';
    this.message=this.data.receipt.message || (ok?'本批选择已保存':'本批选择未保存，请核对后调整');
    if (ok && this.request.action==='decide') {
     for (const c of this.request.changes) if (this.drafts.get(c.id)===c.decision) this.drafts.delete(c.id);
    }
    this.request=null;
   }
  } catch {
   if (token===this.token) { this.controlReady=false;this.message='空间状态读取出错，已显示的数据可能较旧，请检查同步'; }
  } finally { if (token===this.token && !this.closed) { this.reading=false;this.paint(); } }
 }
 private pending() { return this.submitting || !!this.request || !!this.data && pendingSpace(this.control,this.data); }
 private button(parent: HTMLElement,label: string, fn: () => void, disabled=false, cls='') {
  const b=add(parent,'button',label,cls);b.type='button';b.disabled=disabled;b.onclick=fn;return b;
 }
 private paint() {
  const d=this.data,pending=this.pending();
  this.summary.textContent='空间管理 · '+(d?(d.scanAt?'剩余 '+spaceBytes(d.free)+' · '+levelNames[d.level]:'尚未完成扫描'):'等待状态同步');
  this.info.replaceChildren();this.tools.replaceChildren();this.staging.replaceChildren();
  this.history.querySelectorAll('.gvkit-space-log').forEach(e=>e.remove());
  if (d) {
   add(this.info,'strong','剩余 '+spaceBytes(d.free)+' / '+spaceBytes(d.total));
   add(this.info,'span','扫描 '+spaceTime(d.scanAt)+' · 北京时间');
   if (d.level!=='normal') add(this.info,'span',levelNames[d.level] || '请关注空间','gvkit-space-alert');
   if (d.error) add(this.info,'div',d.error,'gvkit-space-alert');
   for (const log of d.logs) add(this.history,'div',spaceTime(log.at)+' · '+log.text,'gvkit-space-log');
  }
  this.button(this.tools,'重新读取',()=>{void this.refresh();},this.reading);
  this.button(this.tools,'重新扫描',()=>{void this.submit(null);},!d||!this.controlReady||pending||this.drafts.size>0);
  if (this.drafts.size) {
   add(this.staging,'span','待保存 '+this.drafts.size+' 项');
   this.button(this.staging,'保存这批选择',()=>{void this.submit([...this.drafts].map(([id,decision])=>({id,decision})));},!d||!this.controlReady||pending,'mod-cta');
   this.button(this.staging,'撤销本批',()=>{this.drafts.clear();this.paint();},pending);
   const preview=add(this.staging,'details','','gvkit-space-draft-list');
   add(preview,'summary','查看本批项目');
   const names=new Map(d?.items.map(i=>[i.id,i.name])??[]);
   for (const [id,decision] of this.drafts) {
    const row=add(preview,'div','','gvkit-space-draft-row');
    add(row,'span',(names.get(id)||'项目已变更')+' · '+(decision==='delete'?'标记删除':decision==='keep'?'长期保留':'撤回决定'));
    this.button(row,'移出本批',()=>{this.drafts.delete(id);this.paint();},pending);
   }
  }
  let message=this.message;
  if (pending) message='已提交，等待开发机确认。通常约一分钟，可先继续整理其他项目。';
  if (pending && this.requestAt && Date.now()-this.requestAt>90000) message='回执尚未同步，请重新读取核对。为避免重复提交，本批仍保留。';
  this.messageEl.textContent=message;this.messageEl.hidden=!message;
  this.paintList();
 }
 private selected(item: SpaceItem) { return this.drafts.has(item.id)?this.drafts.get(item.id)!:item.decision; }
 private stage(item: SpaceItem,decision: SpaceDecision) {
  if (decision==='delete' && item.locked || this.pending() && this.request?.action==='decide' && this.request.changes.some(c=>c.id===item.id)) return;
  if (this.drafts.size>=200 && !this.drafts.has(item.id)) { this.message='本批已达 200 项，请先保存';this.paint();return; }
  if (decision===item.decision) this.drafts.delete(item.id); else this.drafts.set(item.id,decision);
  this.paint();
 }
 private paintList() {
  const d=this.data;
  this.tabs.replaceChildren();this.list.replaceChildren();this.footer.replaceChildren();
  if (!d) { add(this.list,'p','等待开发机空间状态同步。');return; }
  for (const [view,label] of views) {
   const b=this.button(this.tabs,label,()=>{this.view=view;this.page=0;this.paintList();});
   b.setAttribute('role','tab');b.setAttribute('aria-selected',String(this.view===view));
  }
  const found=d.items.filter(i=>{
   const picked=this.selected(i);
   const scope=this.view==='focus'?i.focus&&!picked&&!i.locked:this.view==='decisions'?!!picked:i.kind===this.view;
   return scope && (!this.query||[i.name,i.path,i.reason,i.impact,i.recover,i.category].join(' ').toLocaleLowerCase().includes(this.query));
  }).sort((a,b)=>b.bytes-a.bytes||a.id.localeCompare(b.id));
  const pages=Math.max(1,Math.ceil(found.length/24));this.page=Math.min(this.page,pages-1);
  add(this.list,'div',found.length+' 项 · 目录包含下级，用量不能相加','gvkit-space-count');
  if (!found.length) add(this.list,'p',this.view==='focus'?'暂无需要新确认的重点项目。已确认的内容可在“已确认”查看。':'没有符合条件的项目。');
  for (const item of found.slice(this.page*24,(this.page+1)*24)) {
   const card=add(this.list,'article','','gvkit-space-card');card.dataset.spaceId=item.id;
   const head=add(card,'div','','gvkit-space-card-head');
   add(head,'strong',item.name);add(head,'span',spaceBytes(item.bytes),'gvkit-space-size');
   add(card,'p',item.reason||'用途待查明，请先保留。','gvkit-space-purpose');
   const detail=add(card,'details','','gvkit-space-detail');add(detail,'summary','用途、影响和恢复方式');
   for (const [label,value] of [['用途与来源',item.reason],['移走后会怎样',item.impact],['如何恢复或重新生成',item.recover],['所在位置',item.path]]) {
    add(detail,'h5',label);add(detail,'p',value||'尚未核实，请先保留。');
   }
   if (item.delta) add(detail,'p',(item.delta>0?'较上次增加 ':'较上次减少 ')+spaceBytes(Math.abs(item.delta)));
   const row=add(card,'div','','gvkit-space-actions');
   const picked=this.selected(item),draft=this.drafts.has(item.id);
   const busy=this.pending()&&this.request?.action==='decide'&&this.request.changes.some(c=>c.id===item.id);
   if (picked) {
    add(row,'span',(draft?'待保存 · ':'已确认 · ')+(picked==='keep'?'长期保留':'删除意向，尚未删除'),'gvkit-space-decision');
    this.button(row,draft?'撤销选择':'撤回决定',()=>this.stage(item,item.decision&&draft?item.decision:''),!!busy);
   } else if (item.locked) {
    add(row,'span','关键资料，已保护','gvkit-space-decision');
   } else {
    this.button(row,'标记删除',()=>this.stage(item,'delete'),!!busy,'gvkit-space-delete');
    this.button(row,'长期保留',()=>this.stage(item,'keep'),!!busy);
   }
   if (item.decidedAt && !draft) add(card,'div','确认于 '+spaceTime(item.decidedAt),'gvkit-space-count');
  }
  if (pages>1) {
   this.button(this.footer,'上一页',()=>{this.page--;this.paintList();},this.page===0);
   add(this.footer,'span',this.page+1+' / '+pages);
   this.button(this.footer,'下一页',()=>{this.page++;this.paintList();},this.page===pages-1);
  }
 }
 private async submit(changes: SpaceChange[] | null) {
  if (!this.active||!this.data||this.pending()||!this.controlReady) return;
  const sync=this.root.parentElement?.querySelector<HTMLElement>('.gvkit-sync-status')?.dataset.state;
  if (sync&&['disconnected','disabled','paused','error','connecting','uninitialized'].includes(sync)) {
   this.message='请先连接 Obsidian 同步，本批选择仍保留';this.paint();return;
  }
  this.submitting=true;this.message='';this.paint();
  try {
   this.request=this.control=await requestSpace(this.app,this.data,changes);
   this.requestAt=Date.now();
  } catch (error) { this.message=error instanceof Error?error.message:'选择尚未确认，请核对同步'; }
  finally { this.submitting=false;if(!this.closed){this.paint();void this.refresh();} }
 }
}
