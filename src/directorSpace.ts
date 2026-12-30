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
 category: string; advice: string; reason: string; impact: string; kept?: string; heldAt?:number; original?:string; project?:string; canPark?:boolean; recover: string; locked: boolean; focus: boolean;
 groupId: string; decision: SpaceDecision; decidedAt: number; delta: number };
type Entry = [string,string,'dir'|'file'|'changed'|'mount'|'link'|'special',number];
type Folder = { id:string; parent:string; path:string; size:number; start:number; total:number; skipped:number; entries:Entry[] };
type Review = { id:string; at:number; ticket:string; expires:number; profile:string; files:number; bytes:number; allow:boolean; reason:string };
type Batch = {active:boolean;total:number;done:number;deleted:number;parked:number;kept:number;cleared:number;question:number;
 issues:{id:string;name:string;reason:string}[]};
type Command = {action:'park';ids:string[]} | {action:'restore';id:string} | {action:'browse'; id:string; offset:number} | {action:'inspect';id:string;child:string}
 | {action:'review';id:string} | {action:'erase';id:string;ticket:string};
export type SpaceState = { v: 1; revision: string; updated: number; scanAt: number; attempt: number; total: number;
 free: number; dataDisk?: {path:string;online:boolean;total:number;free:number}; threshold: number; level: string; error: string; items: SpaceItem[];
 unified?:boolean; batch?:Batch; temporary?:boolean; pages?: Folder[]; inspected?:string; profile?:string; coverage?:{dirs:number;files:number;errors:number;links?:number}; review?:Partial<Review>;
 logs: { at: number; text: string }[]; receipt: { request: string; status: string; message: string } };
export type SpaceChange = { id: string; decision: SpaceDecision|'park' };
export type SpaceControl = { v: 1; revision: string; request: string; action: 'decide'|'submit'; changes: SpaceChange[] }
 | { v: 1; revision: string; request: string; action: 'scan'; id: '' }
 | ({v:1;revision:string;request:string} & Command);

function record(raw: string, marker: string) {
 const lines = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trimEnd().split('\n');
 if (lines.length !== 2 || lines[0] !== marker || lines[1]!.length > 8_000_000) throw Error('空间管理记录格式出错');
 return JSON.parse(lines[1]!);
}
export function parseSpace(raw: string): SpaceState {
 const d = record(raw, STATUS_MARK);
 const disk = d?.dataDisk;
 if (disk!==undefined && (!disk||!text(disk.path)||!disk.path.startsWith('/')||typeof disk.online!=='boolean'
  || ![disk.total,disk.free].every(integer)||disk.free>disk.total||(disk.online?disk.total===0:disk.total!==0))) throw Error('数据盘状态不完整');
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
   || r.canPark!==undefined&&typeof r.canPark!=='boolean'
   || r.heldAt!==undefined&&(!integer(r.heldAt)||!text(r.original)||!text(r.project))
   || r.kept!==undefined&&!text(r.kept)
   || typeof r.locked !== 'boolean' || typeof r.focus !== 'boolean'
   || !(r.groupId === '' || id(r.groupId)) || !decisions.includes(r.decision)
   || !integer(r.decidedAt) || !Number.isSafeInteger(r.delta)) throw Error('空间项目记录不完整');
  seen.add(r.id);
 }
 if (d.unified!==undefined) {
  const b=d.batch;
  if (d.unified!==true || d.profile!=='gpt-6.3-astra-xhigh' || !b || typeof b.active!=='boolean'
   || ![b.total,b.done,b.deleted,b.parked,b.kept,b.cleared,b.question].every(integer) || b.done>b.total
   || !Array.isArray(b.issues) || b.issues.some((q:any)=>!q||!id(q.id)||!text(q.name)||!text(q.reason))) throw Error('清理回执不完整');
 }
 if (d.pages!==undefined) {
  if (!Array.isArray(d.pages) || d.pages.length>64 || !d.coverage || ![d.coverage.dirs,d.coverage.files,d.coverage.errors].every(integer)) throw Error('目录统计出错');
  for (const p of d.pages) if (!p||!id(p.id)||!(p.parent===''||id(p.parent))||!text(p.path)
    || ![p.start,p.total,p.size,p.skipped].every(integer)||!Array.isArray(p.entries)||p.entries.length>128
    || p.entries.some((a:any)=>!Array.isArray(a)||a.length!==4||!id(a[0])||!text(a[1])||!['dir','file','mount','changed','link','special'].includes(a[2])||!integer(a[3]))) throw Error('目录明细出错');
  const a=d.review;
  if (a?.id!==undefined && (!seen.has(a.id)||!revision(a.ticket)||a.profile!=='gpt-6.3-astra-xhigh'||typeof a.allow!=='boolean'||!text(a.reason)||![a.at,a.expires,a.files,a.bytes].every(integer))) throw Error('清理复核记录出错');
 }
 return d;
}
export function parseSpaceControl(raw: string): SpaceControl | null {
 const d = record(raw, CONTROL_MARK);
 if (d && d.constructor === Object && Object.keys(d).length === 0) return null;
 if (d?.v !== 1 || !revision(d.revision) || !revision(d.request)) throw Error('空间选择记录格式出错');
 if (d.action === 'scan' && d.id === '') return d;
 if (d.action==='park'&&Array.isArray(d.ids)&&d.ids.length>0&&d.ids.length<=50&&d.ids.every(id)) return d;
 if (d.action==='restore'&&id(d.id)) return d;
 if (id(d.id) && (d.action==='browse'&&integer(d.offset)||d.action==='inspect'&&id(d.child)||d.action==='review'||d.action==='erase'&&revision(d.ticket))) return d;
 if (!['decide','submit'].includes(d.action) || !Array.isArray(d.changes) || !d.changes.length || d.changes.length > 200) throw Error('空间选择范围不完整');
 const seen = new Set();
 for (const r of d.changes) {
  if (!r || !id(r.id) || seen.has(r.id) || !(decisions.includes(r.decision)||d.action==='submit'&&r.decision==='park')) throw Error('空间选择范围不完整');
  seen.add(r.id);
 }
 return d;
}
export function pendingSpace(control: SpaceControl | null, state: SpaceState) {
 return !!state.batch?.active || !!control && !(control.request === state.receipt.request && ['ok','rejected'].includes(state.receipt.status));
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
export async function requestSpace(app: App, state: SpaceState, changes: SpaceChange[] | null | Command): Promise<SpaceControl> {
 const file = app.vault.getFileByPath(SPACE_CONTROL_PATH);
 if (!file) throw Error('空间管理控制尚未同步');
 if (Array.isArray(changes)) {
  if (!changes.length || changes.length > 200) throw Error('每次最多保存 200 项选择');
  const known = new Map(state.items.map(i => [i.id,i]));
  const seen = new Set();
  for (const c of changes) {
   const item = known.get(c.id);
   if (!item || seen.has(c.id) || (c.decision==='park'?(!state.unified||!item.canPark):!decisions.includes(c.decision))
      || c.decision === 'delete' && (item.locked || state.unified && (!item.kept||state.profile!=='gpt-6.3-astra-xhigh'))) throw Error('选择包含需要保护的项目，请重新核对');
   seen.add(c.id);
  }
 }
 if (changes && !Array.isArray(changes) && (changes.action==='review'||changes.action==='erase')) {
  const row=state.items.find(x=>x.id===changes.id);
  if (state.profile!=='gpt-6.3-astra-xhigh'||!row||row.locked||row.decision!=='delete'||!row.kept) throw Error('请先保存删除意向并核对范围');
  if (changes.action==='erase' && (!state.review?.allow || state.review.id!==row.id || state.review.ticket!==changes.ticket
     || !state.review.expires || state.review.expires*1000<=Date.now())) throw Error('范围或时间已变更，请重新复核');
 }
 if (changes&&!Array.isArray(changes)&&changes.action==='park' && (!changes.ids.length || changes.ids.length>50 ||
  new Set(changes.ids).size!==changes.ids.length||changes.ids.some(key=>!state.items.find(i=>i.id===key)?.canPark))) throw Error('暂存范围已变更，请重新核对');
 if (changes&&!Array.isArray(changes)&&changes.action==='restore' && !state.items.find(i=>i.id===changes.id)?.heldAt) throw Error('暂存记录已变更');
 const target: SpaceControl = changes === null
  ? { v:1,revision:state.revision,request:requestId(),action:'scan',id:'' }
  : Array.isArray(changes) ? { v:1,revision:state.revision,request:requestId(),action:state.unified?'submit':'decide',changes:changes.map(c=>({...c})) }
  : { v:1,revision:state.revision,request:requestId(),...changes };
 await app.vault.process(file, raw => {
  if (file.path !== SPACE_CONTROL_PATH) throw Error('空间控制位置已变更');
  const previous = parseSpaceControl(raw);
  if (pendingSpace(previous,state)) throw Error('上一批仍在处理，请先重新读取');
  return CONTROL_MARK+'\n'+JSON.stringify(target)+'\n';
 });
 return target;
}
function add<K extends keyof HTMLElementTagNameMap>(p: HTMLElement, tag: K, value = '', cls = '') {
 const el = p.ownerDocument.createElement(tag); el.textContent = value;
 if (cls) el.className = cls; p.append(el); return el;
}
export function spaceBytes(n: number) {
 return n >= 1073741824 ? (n/1073741824).toFixed(2)+' GiB' : n>=1048576 ? (n/1048576).toFixed(1)+' MiB' : n>=1024 ? (n/1024).toFixed(1)+' KiB' : n+' B';
}
export function spaceTime(at: number) {
 return at ? new Date(at*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}) : '尚无记录';
}
type View = 'holding'|'tree'|'focus'|'group'|'dir'|'file'|'decisions';
const views: [View,string][] = [['focus','优先处理'],['tree','全部目录'],['holding','待删除临时目录'],['group','按用途'],['dir','大目录'],['file','大文件'],['decisions','已确认']];
const levelNames: Record<string,string> = {normal:'空间充足',low:'建议整理',critical:'信息库备份空间不足',urgent:'备份空间紧张'};

export class DirectorSpace {
 readonly root: HTMLDetailsElement;
 private summary: HTMLElement;
 private info: HTMLElement;
 private policy: HTMLElement;
 private readonly stagedScope=new Map<string,string>();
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
 private folder = '';
 private offset = 0;
 private detailId = '';
 private armed = '';
 private parkDrafts = new Set<string>();
 private back: {folder:string;offset:number;page:number}[] = [];
 private drafts = new Map<string,SpaceDecision>();
 private request: SpaceControl | null = null;
 private requestAt = 0;
 private message = '';
 constructor(private app: App, host: Component, parent: HTMLElement) {
  this.root = add(parent,'details','','gvkit-director-space'); this.root.hidden = true;
  this.summary = add(this.root,'summary','空间管理 · 等待状态同步');
  const body = add(this.root,'div','','gvkit-space-body');
  this.info = add(body,'div','','gvkit-space-info');
  this.policy=add(body,'p','','gvkit-space-policy');
  this.tools = add(body,'div','','gvkit-space-tools');
  this.messageEl = add(body,'div','','gvkit-space-message'); this.messageEl.setAttribute('role','status');
  this.staging = add(body,'div','','gvkit-space-staging');
  this.tabs = add(body,'div','','gvkit-space-tabs'); this.tabs.setAttribute('role','tablist');
  this.search = add(body,'input','','gvkit-space-search'); this.search.type = 'search';
  this.search.placeholder = '查找名称、用途或路径'; this.search.setAttribute('aria-label','查找空间项目');
  this.search.oninput = () => { this.query=this.search.value.trim().toLocaleLowerCase(); this.page=0; this.detailId=''; this.paintList(); };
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
    if (ok && (this.request.action==='decide'||this.request.action==='submit')) {
     for (const c of this.request.changes) {
      if(c.decision==='park') this.parkDrafts.delete(c.id);
      else if(this.drafts.get(c.id)===c.decision) this.drafts.delete(c.id);
      this.stagedScope.delete(c.id);
     }
     if(this.request.action==='submit'&&this.request.changes.every(c=>c.decision==='park')){
      this.view='holding';this.page=0;this.resetSearch();this.detailId='';
     }
    }
    if (ok && this.request.action==='park') {
     for(const key of this.request.ids)this.parkDrafts.delete(key);
     this.view='holding';this.page=0;this.resetSearch();this.detailId='';
    }
    if (ok && this.request.action==='restore') { this.view='holding';this.page=0;this.resetSearch();this.detailId=''; }
    if (ok && this.request.action==='decide' && this.data.profile && this.request.changes.some(c=>c.decision==='delete')) {
     this.view='decisions';this.page=0;this.resetSearch();this.detailId='';
     this.message='已标记，文件仍在。请核对下方项目并发起复核。';
    }
    if (ok && this.request.action==='browse') {
     this.view='tree';this.folder=this.request.id;this.offset=this.request.offset;this.page=0;this.detailId='';
    }
    if (ok && this.request.action==='inspect') this.detailId=this.request.child;
    this.armed='';
    this.request=null;
   }
   if(this.data?.unified&&!this.request){
    for(const [key,scope] of this.stagedScope){
     const item=this.data.items.find(i=>i.id===key);
     if(!this.drafts.has(key)&&!this.parkDrafts.has(key))this.stagedScope.delete(key);
     else if(!item||this.scope(item)!==scope){
      this.drafts.delete(key);this.parkDrafts.delete(key);this.stagedScope.delete(key);
      this.message='有项目或影响说明已改变，已从本批移除，请查看最新说明。';
     }
    }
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
  const disk=d?.dataDisk;
  const remaining=d&&disk?'系统盘剩余 '+spaceBytes(d.free)+' · '+(disk.online?'数据盘剩余 '+spaceBytes(disk.free):'数据盘未挂载'):'';
  this.summary.textContent='空间管理 · '+(d?(d.scanAt?(remaining||'剩余 '+spaceBytes(d.free))+(disk&&d.level==='normal'?'':' · '+levelNames[d.level]):'尚未完成扫描'):'等待状态同步');
  this.info.replaceChildren();this.tools.replaceChildren();this.staging.replaceChildren();
  this.history.querySelectorAll('.gvkit-space-log').forEach(e=>e.remove());
  if (d) {
   this.policy.textContent=d.unified?'统一提交即确认。GPT-6.3 极高逐项核实，符合下方说明就永久删除，有疑问才请你判断。暂存可放回，仍占空间。':'标记后仅记录意向，需另行复核。暂存可放回，仍占空间。';
   add(this.info,'strong',(disk?'系统盘':'')+'剩余 '+spaceBytes(d.free)+' / '+spaceBytes(d.total));
   if (disk) {
    if (disk.online) add(this.info,'strong','数据盘剩余 '+spaceBytes(disk.free)+' / '+spaceBytes(disk.total));
    else add(this.info,'span','数据盘未就绪，已暂停该盘操作。挂载后会重新扫描。','gvkit-space-alert');
   }
   add(this.info,'span','扫描 '+spaceTime(d.scanAt)+' · 北京时间');
   if (d.level!=='normal') add(this.info,'span',levelNames[d.level] || '请关注空间','gvkit-space-alert');
   if (d.coverage) {
    add(this.info,'span','全盘 '+d.coverage.dirs.toLocaleString('zh-CN')+' 个目录 · '+d.coverage.files.toLocaleString('zh-CN')+' 个文件');
    if(d.coverage.errors) add(this.info,'span','有 '+d.coverage.errors+' 处未能读取','gvkit-space-alert');
   }
   if (d.error) add(this.info,'div',d.error,'gvkit-space-alert');
   if(d.batch?.issues.length){
    this.summary.textContent+=' · '+d.batch.issues.length+' 项需你判断';
    const issues=add(this.info,'div','','gvkit-space-alert');
    add(issues,'strong','有疑问的项目已暂停');
    for(const q of d.batch.issues){
     const row=add(issues,'div',q.name+' · '+q.reason+' ');
     if(d.items.some(x=>x.id===q.id)) this.button(row,'查看这一项',()=>{
      this.view='tree';this.detailId=q.id;this.page=0;this.resetSearch();this.paintList();
      this.list.querySelector('article')?.scrollIntoView?.({block:'nearest'});
     });
    }
   }
   for (const log of d.logs) add(this.history,'div',spaceTime(log.at)+' · '+log.text,'gvkit-space-log');
  }
  this.button(this.tools,'重新读取',()=>{void this.refresh();},this.reading);
  this.button(this.tools,'重新扫描',()=>{void this.submit(null);},!d||!this.controlReady||pending||this.drafts.size>0||this.parkDrafts.size>0);
  if (d?.unified && (this.parkDrafts.size||this.drafts.size)) {
   const changes:SpaceChange[]=[...[...this.drafts].map(([id,decision])=>({id,decision})),
      ...[...this.parkDrafts].map(id=>({id,decision:'park' as const}))];
   const labels={delete:'核实后永久删除',park:'移入待删除临时目录',keep:'长期保留','':'撤回'};
   const counts=Object.entries(labels).map(([key,label])=>{
    const n=changes.filter(c=>c.decision===key).length;return n?label+' '+n+' 项':'';
   }).filter(Boolean);
   add(this.staging,'span',counts.join(' · '));
   this.button(this.staging,'统一提交',()=>{void this.submit(changes);},!this.controlReady||pending,'mod-cta');
   this.button(this.staging,'撤销本批',()=>{this.drafts.clear();this.parkDrafts.clear();this.stagedScope.clear();this.paint();},pending);
   const preview=add(this.staging,'details','','gvkit-space-draft-list');
   add(preview,'summary','查看本批范围和影响');
   for(const change of changes){
    const row=add(preview,'div','','gvkit-space-draft-row');
    const item=d.items.find(i=>i.id===change.id);
    const detail=add(row,'div',(item?.name??'项目已变更')+' · '+labels[change.decision]);
    if(item){
     add(detail,'div',item.original||item.path);
     if(change.decision==='delete'){
      add(detail,'div','会消失　'+item.impact,'gvkit-space-loss');
      add(detail,'div','会保留　'+item.kept,'gvkit-space-kept');
     }
     if(change.decision==='park')add(detail,'div','移出原位置，保留完整内容。依赖该位置的工具可能需要先放回才能使用。');
    }
    this.button(row,'移出本批',()=>{this.drafts.delete(change.id);this.parkDrafts.delete(change.id);this.stagedScope.delete(change.id);this.paint();},pending);
   }
  }
  if (!d?.unified && this.parkDrafts.size) {
   add(this.staging,'span','待暂存 '+this.parkDrafts.size+' 项');
   this.button(this.staging,'移入临时目录',()=>{void this.submit({action:'park',ids:[...this.parkDrafts]});},!d||!this.controlReady||pending,'mod-cta');
   this.button(this.staging,'撤销暂存标记',()=>{this.parkDrafts.clear();this.paint();},pending);
   const review=add(this.staging,'details','','gvkit-space-draft-list');
   add(review,'summary','查看将移走的内容');
   for(const key of this.parkDrafts){
    const x=d?.items.find(i=>i.id===key);
    const line=add(review,'div','','gvkit-space-draft-row');
    add(line,'span',x?.path??'项目已变更');
    this.button(line,'移出本批',()=>{this.parkDrafts.delete(key);this.paint();},pending);
   }
  }
  if (!d?.unified && this.drafts.size) {
   add(this.staging,'span','待保存 '+this.drafts.size+' 项');
   this.button(this.staging,d?.profile&&[...this.drafts.values()].includes('delete')?'保存标记，去复核':'保存这批选择',()=>{void this.submit([...this.drafts].map(([id,decision])=>({id,decision})));},!d||!this.controlReady||pending,'mod-cta');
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
  if (pending) message=d?.unified?'已提交，正在等待开发机接收。':'已提交，等待开发机确认。';
  if (pending && this.requestAt && Date.now()-this.requestAt>90000) message='回执尚未同步，请重新读取核对。为避免重复提交，本批仍保留。';
  if (this.request?.action==='park'||this.request?.action==='restore') message='正在移动并核对原件。仅改变位置，不会永久删除。';
  if (this.request?.action==='review') message='正在请 GPT-6.3 Astra 极高复核。文件仍保留。';
  if (this.request?.action==='erase') message='正在核对原清单并执行，请等候回执。';
  if (this.request?.action==='browse'||this.request?.action==='inspect') message='开发机正在读取明细，通常约一分钟。';
  if (d?.batch?.active) message='正在逐项处理，已完成 '+d.batch.done+'/'+d.batch.total+'。可以关闭面板，后台会继续。';
  else if (d?.batch?.total && !pending && (!message || message.startsWith('开发机正在逐项处理'))){
   const b=d.batch;
   message='上批'+[[b.deleted,'已永久删除'],[b.parked,'已暂存'],[b.kept,'已保留'],[b.cleared,'已撤回'],[b.question,'需你判断']].filter(([n])=>n).map(([n,label])=>String(label)+' '+n+' 项').join('，')+'。';
  }
  this.messageEl.textContent=message;this.messageEl.hidden=!message;
  this.paintList();
 }
 private scope(x:SpaceItem) {return JSON.stringify([x.path,x.name,x.reason,x.impact,x.kept,x.recover,x.bytes,x.locked,x.canPark,x.decision]);}
 private selected(item: SpaceItem) { return this.drafts.has(item.id)?this.drafts.get(item.id)!:item.decision; }
 private stage(item: SpaceItem,decision: SpaceDecision) {
  if(this.data?.unified&&this.pending())return;
  if (decision==='delete' && item.locked || this.pending() && this.request?.action==='decide' && this.request.changes.some(c=>c.id===item.id)) return;
  if (this.drafts.size+this.parkDrafts.size>=200 && !this.drafts.has(item.id)) { this.message='本批已达 200 项，请先保存';this.paint();return; }
  if (decision===item.decision) this.drafts.delete(item.id); else this.drafts.set(item.id,decision);
  if(this.data?.unified)this.stagedScope.set(item.id,this.scope(item));
  this.paint();
 }
 private paintList() {
  const d=this.data;
  this.tabs.replaceChildren();this.list.replaceChildren();this.footer.replaceChildren();
  if (!d) { add(this.list,'p','等待开发机空间状态同步。');return; }
  for (const [view,label] of views) {
   if (view==='tree'&&!d.pages?.length || view==='holding'&&!d.temporary) continue;
   const b=this.button(this.tabs,label,()=>{this.view=view;this.page=0;this.detailId='';this.armed='';this.resetSearch();this.paintList();});
   b.setAttribute('role','tab');b.setAttribute('aria-selected',String(this.view===view));
  }
  if (this.view==='tree'&&d.pages?.length) {this.paintTree(d);return;}
  this.search.placeholder='查找名称、用途或路径';
  if (this.view==='holding') add(this.list,'p',d.dataDisk?'两块盘各自暂存，按项目统一显示。暂存不释放空间，不会自动删除，放回时不覆盖新文件。':'tempfordel · 按项目存放，不会到期自动删除。原位置如有新文件，放回时不会覆盖。','gvkit-space-count');
  const found=d.items.filter(i=>{
   const picked=this.selected(i);
   const scope=this.view==='holding'?!!i.heldAt:this.view==='focus'?i.focus&&!picked&&!i.locked&&!this.parkDrafts.has(i.id):this.view==='decisions'?!!picked||this.parkDrafts.has(i.id):i.kind===this.view&&(this.view==='group'||i.bytes>=d.threshold);
   return scope && (!this.query||[i.name,i.path,i.reason,i.impact,i.kept,i.recover,i.category,i.original,i.project].join(' ').toLocaleLowerCase().includes(this.query));
  }).sort((a,b)=>(this.view==='holding'?(a.project??'').localeCompare(b.project??''):0)||b.bytes-a.bytes||a.id.localeCompare(b.id));
  const pages=Math.max(1,Math.ceil(found.length/24));this.page=Math.min(this.page,pages-1);
  add(this.list,'div',found.length+' 项 · 目录包含下级，用量不能相加','gvkit-space-count');
  if (!found.length) add(this.list,'p',this.view==='focus'?'暂无需要新确认的重点项目。已确认的内容可在“已确认”查看。':this.view==='holding'&&!this.query?'暂时没有移入的项目。':'没有符合条件的项目。');
  for (const item of found.slice(this.page*24,(this.page+1)*24)) {
   this.card(d,item);
  }
  this.pager(pages);
 }
 private card(d:SpaceState,item:SpaceItem) {
   const card=add(this.list,'article','','gvkit-space-card');card.dataset.spaceId=item.id;
   const head=add(card,'div','','gvkit-space-card-head');
   const volume=d.dataDisk?(item.path===d.dataDisk.path||item.path.startsWith(d.dataDisk.path+'/')?'数据盘 · ':'系统盘 · '):'';
   add(head,'strong',item.name);add(head,'span',volume+spaceBytes(item.bytes),'gvkit-space-size');
   if (item.heldAt) add(card,'p','暂存于 '+spaceTime(item.heldAt)+' · 原位置 '+item.original,'gvkit-space-count');
   const origin=item.reason.split('实测 ')[0]!;
   if (origin && !origin.includes('这里可能包含')) add(card,'p',origin,'gvkit-space-purpose');
   const line=(label:string,value:string,cls:string)=>{
    const el=add(card,'p','',cls);add(el,'strong',label+'　');add(el,'span',value);
   };
   line('删除会消失',item.impact,'gvkit-space-loss');
   line('会保留',item.kept||'尚未核实，请先保留。','gvkit-space-kept');
   if (item.canPark && !item.decision) add(card,'p','暂存会移走原位置的文件。依赖原路径的工具可能要放回后才能使用。','gvkit-space-count');
   const detail=add(card,'details','','gvkit-space-detail');add(detail,'summary','查看位置、占用与恢复方式');
   for (const [label,value] of [['用途与来源',item.reason],['如何恢复或重新生成',item.recover],['所在位置',item.path]]) {
    add(detail,'h5',label);add(detail,'p',value||'尚未核实，请先保留。');
   }
   if (item.delta) add(detail,'p',(item.delta>0?'较上次增加 ':'较上次减少 ')+spaceBytes(Math.abs(item.delta)));
   const row=add(card,'div','','gvkit-space-actions');
   const picked=this.selected(item),draft=this.drafts.has(item.id);
   const doubt=d.batch?.issues.find(q=>q.id===item.id);
   if(doubt)add(card,'p','需你判断　'+doubt.reason,'gvkit-space-alert');
   const busy=d.unified?this.pending():!!(this.pending()&&this.request?.action==='decide'&&this.request.changes.some(c=>c.id===item.id));
   if (this.parkDrafts.has(item.id)) {
    add(row,'span','已标记暂存，尚未移动','gvkit-space-decision');
    this.button(row,'撤销暂存标记',()=>{this.parkDrafts.delete(item.id);this.paint();},this.pending());
   } else if (picked) {
    add(row,'span',(draft?'待提交 · ':'已确认 · ')+(picked==='keep'?'长期保留':d.unified&&draft?'核实后永久删除':'删除意向，尚未删除'),'gvkit-space-decision');
    this.button(row,draft?'撤销选择':'撤回决定',()=>this.stage(item,item.decision&&draft?item.decision:''),!!busy);
   } else if (item.locked) {
    add(row,'span','关键资料，已保护','gvkit-space-decision');
   } else {
    this.button(row,'标记删除',()=>this.stage(item,'delete'),!!busy,'gvkit-space-delete');
    this.button(row,'长期保留',()=>this.stage(item,'keep'),!!busy);
   }
   if (item.canPark&&!picked&&!this.parkDrafts.has(item.id)) {
    this.button(row,d.unified?'标记移入待删除临时目录':'标记移入临时目录',()=>{
     if (this.parkDrafts.size>=50||this.drafts.size+this.parkDrafts.size>=200) this.message='每批最多 200 项，其中暂存最多 50 项。';
     else { this.drafts.delete(item.id);this.parkDrafts.add(item.id);if(d.unified)this.stagedScope.set(item.id,this.scope(item)); }
     this.paint();
    },this.pending());
   }
   if (item.heldAt&&!picked) {
    this.button(row,'放回原处',()=>{void this.submit({action:'restore',id:item.id});},this.pending()||!!this.parkDrafts.size||!!this.drafts.size);
   }
   if (d.pages?.length && item.kind!=='file' && (item.kind==='dir'||d.pages.some(p=>p.id===item.id.replace(/^group-/,'dir-'))||d.items.some(i=>i.id===item.id.replace(/^group-/,'dir-')))) {
    const folder=item.id.replace(/^group-/,'dir-');
    this.button(row,'展开目录',()=>{ this.back=[];this.openFolder(folder,0); },this.pending());
   }
   if (item.decidedAt && !draft) add(card,'div','确认于 '+spaceTime(item.decidedAt),'gvkit-space-count');
   if(d.unified&&!draft&&!item.locked&&picked==='delete'){
    this.button(row,'加入本批删除',()=>{this.stagedScope.set(item.id,this.scope(item));this.drafts.set(item.id,'delete');this.paint();},busy);
   }
   if (!d.unified && !draft && !item.locked && picked==='delete' && d.profile==='gpt-6.3-astra-xhigh') this.reviewPanel(d,item,card);
 }
 private resetSearch() { this.query='';this.search.value=''; }
 private openFolder(id:string,offset:number,page=0) {
  if (!this.data?.pages?.length || this.pending()) return;
  this.view='tree';this.page=page;this.resetSearch();this.detailId='';this.armed='';
  if (this.data.pages.some(p=>p.id===id&&p.start===offset)) {
   this.folder=id;this.offset=offset;this.paintList();
  } else void this.submit({action:'browse',id,offset});
 }
 private paintTree(d:SpaceState) {
  const pages=d.pages!;
  const current=pages.find(p=>p.id===this.folder&&p.start===this.offset)??pages.find(p=>p.path==='/'&&p.start===0);
  if (!current) {add(this.list,'p','目录已更新，请重新读取。');return;}
  this.folder=current.id;this.offset=current.start;
  const waiting=this.pending()||!this.controlReady;
  const nav=add(this.list,'div','','gvkit-space-actions');
  const home=pages.find(p=>p.path==='/'&&!p.start);
  const data=d.dataDisk?.online&&pages.find(p=>p.path===d.dataDisk?.path&&!p.start);
  if (data && home) {
   this.button(nav,'系统盘',()=>{this.back=[];this.openFolder(home.id,0);},waiting||current.id===home.id&&!current.start);
   this.button(nav,'数据盘',()=>{this.back=[];this.openFolder(data.id,0);},waiting||current.id===data.id&&!current.start);
  }
  if (current.parent && home) {
   if (!data) this.button(nav,'根目录',()=>{this.back=[];this.openFolder(home.id,0);},waiting);
   this.button(nav,'返回上级',()=>{
    const previous=this.back.pop();
    if (previous?.folder===current.parent) this.openFolder(previous.folder,previous.offset,previous.page);
    else this.openFolder(current.parent,0);
   },waiting);
  }
  add(nav,'strong',current.path);
  add(this.list,'p','按占用从大到小 · '+current.total+' 项 · '+spaceBytes(current.size)+'。目录已含下级，链接不跟随，敏感名称已隐去。','gvkit-space-count');
  if (current.skipped) add(this.list,'p',current.skipped+' 项读取时有变化，请重新扫描。','gvkit-space-alert');
  const batch=()=>{
   if (current.total<=128) return;
   const box=add(this.list,'div','','gvkit-space-actions');
   this.button(box,'上一批',()=>this.openFolder(current.id,current.start-128),waiting||current.start===0);
   add(box,'span',(current.start+1)+'–'+(current.start+current.entries.length)+' / '+current.total);
   this.button(box,'下一批',()=>this.openFolder(current.id,current.start+128),waiting||current.start+128>=current.total);
  };
  batch();
  this.search.placeholder=current.total>128?'查找当前这批名称':'查找当前目录名称';
  const filtered=current.entries.filter(a=>a[1].toLocaleLowerCase().includes(this.query));
  const count=Math.max(1,Math.ceil(filtered.length/24));this.page=Math.min(count-1,this.page);
  const index=new Map(d.items.map(x=>[x.id,x]));
  const detail=this.detailId&&index.get(this.detailId);
  if (detail) {
   this.button(this.list,'收起这项说明',()=>{this.detailId='';this.paintList();});
   this.card(d,detail);
  }
  if (!filtered.length) add(this.list,'p',this.query?'本批没有符合条件的内容。':'此目录为空。');
  const types={dir:'目录',file:'文件',link:'链接',mount:'其他挂载点',changed:'新目录，请重扫',special:'系统特殊项'};
  for (const [key,name,kind,bytes] of filtered.slice(this.page*24,(this.page+1)*24)) {
   const line=add(this.list,'div','','gvkit-space-tree-row');
   const group=index.get(key.replace(/^(dir|file)-/,'group-'));
   const item=(group&&!group.path.includes('（不含另列子用途）')?group:undefined)??index.get(key);
   const head=add(line,'div','','gvkit-space-card-head');
   add(head,'strong',name);add(head,'span',kind==='mount'||kind==='changed'?'—':spaceBytes(bytes),'gvkit-space-size');
   const actions=add(line,'div','','gvkit-space-actions');
   const picked=item&&this.selected(item);
   add(actions,'span',types[kind]+(picked==='keep'?' · 长期保留':picked==='delete'?' · 标记待核':item?.locked?' · 已保护':''),'gvkit-space-count');
   if (kind==='dir') this.button(actions,'展开',()=>{
    this.back.push({folder:current.id,offset:current.start,page:this.page});this.openFolder(key,0);
   },waiting);
   if (item) this.button(actions,'查看影响',()=>{this.detailId=item.id;this.paintList();this.list.querySelector('article')?.scrollIntoView?.({block:'nearest'});});
   else if ((kind==='dir'||kind==='file') && !name.startsWith('[内部项-')&&!name.startsWith('[已隐去'))
    this.button(actions,'单独查看',()=>{void this.submit({action:'inspect',id:current.id,child:key});},waiting);
  }
  this.pager(count);
 }
 private reviewPanel(d:SpaceState,item:SpaceItem,card:HTMLElement) {
  const busy=this.pending()||!this.controlReady||!!this.drafts.size||!!this.parkDrafts.size;
  const area=add(card,'div','','gvkit-space-review');
  const a=d.review;
  if (a?.id===item.id) {
   add(area,'p','GPT-6.3 Astra 极高 · '+(a.allow?'复核通过':'保留')+' · '+a.files+' 个文件 · '+spaceBytes(a.bytes??0));
   add(area,'p',a.reason);
   if (a.allow && a.ticket && a.expires && a.expires*1000>Date.now()) {
    const ticket=a.ticket;
    if (this.armed===ticket) {
     add(area,'strong','永久删除本项已核对的内容？操作不可撤销。');
     add(area,'p',item.path);
     this.button(area,'取消',()=>{this.armed='';this.paintList();},busy);
     this.button(area,'确认永久删除',()=>{this.armed='';void this.submit({action:'erase',id:item.id,ticket});},busy,'gvkit-space-delete');
    } else this.button(area,'删除已复核内容…',()=>{this.armed=ticket;this.paintList();},busy,'gvkit-space-delete');
    return;
   }
   if (a.allow) add(area,'span','本次复核已过期，请重新核对。');
  }
  this.button(area,'请 GPT-6.3 极高复核',()=>{void this.submit({action:'review',id:item.id});},busy);
 }
 private pager(pages:number) {
  if (pages>1) {
   this.button(this.footer,'上一页',()=>{this.page--;this.paintList();},this.page===0);
   add(this.footer,'span',this.page+1+' / '+pages);
   this.button(this.footer,'下一页',()=>{this.page++;this.paintList();},this.page===pages-1);
  }
 }
 private async submit(changes: SpaceChange[] | null | Command) {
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
