import { Menu, setIcon, type App, type Component } from 'obsidian';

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
type Disk = 'system'|'data';
export type SpaceItem = { disk?:Disk; selectionId?:string; partial?:boolean; id: string; kind: 'group'|'dir'|'file'; name: string; path: string; bytes: number;
 category: string; advice: string; reason: string; impact: string; kept?: string; heldAt?:number; original?:string; project?:string; canPark?:boolean; recover: string; locked: boolean; focus: boolean;
 groupId: string; decision: SpaceDecision; decidedAt: number; delta: number };
type Entry = [string,string,'dir'|'file'|'changed'|'mount'|'link'|'special',number];
type Folder = { disk?:Disk; id:string; parent:string; path:string; size:number; start:number; total:number; skipped:number; entries:Entry[] };
type Review = { id:string; at:number; ticket:string; expires:number; profile:string; files:number; bytes:number; allow:boolean; reason:string };
type Batch = {active:boolean;total:number;done:number;deleted:number;parked:number;kept:number;cleared:number;question:number;
 issues:{id:string;name:string;reason:string}[]};
type Command = {action:'park';ids:string[]} | {action:'restore';id:string} | {action:'browse'; id:string; offset:number} | {action:'inspect';id:string;child:string}
 | {action:'review';id:string} | {action:'erase';id:string;ticket:string};
export type SpaceState = { v: 1; revision: string; updated: number; scanAt: number; attempt: number; total: number;
 free: number; dataDisk?: {path:string;online:boolean;total:number;free:number}; threshold: number; level: string; error: string; items: SpaceItem[];
 brief?:boolean; unified?:boolean; batch?:Batch; temporary?:boolean; pages?: Folder[]; inspected?:string; profile?:string; coverage?:{dirs:number;files:number;errors:number;links?:number}; review?:Partial<Review>;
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
   || r.disk!==undefined&&!['system','data'].includes(r.disk)
   || r.selectionId!==undefined&&!id(r.selectionId) || r.partial!==undefined&&typeof r.partial!=='boolean'
   || r.canPark!==undefined&&typeof r.canPark!=='boolean'
   || r.heldAt!==undefined&&(!integer(r.heldAt)||!text(r.original)||!text(r.project))
   || r.kept!==undefined&&!text(r.kept)
   || typeof r.locked !== 'boolean' || typeof r.focus !== 'boolean'
   || !(r.groupId === '' || id(r.groupId)) || !decisions.includes(r.decision)
   || !integer(r.decidedAt) || !Number.isSafeInteger(r.delta)) throw Error('空间项目记录不完整');
  seen.add(r.id);
 }
 if (d.brief!==undefined && typeof d.brief!=='boolean') throw Error('空间说明格式出错');
 if (d.unified!==undefined) {
  const b=d.batch;
  if (d.unified!==true || d.profile!=='gpt-6.3-astra-xhigh' || !b || typeof b.active!=='boolean'
   || ![b.total,b.done,b.deleted,b.parked,b.kept,b.cleared,b.question].every(integer) || b.done>b.total
   || !Array.isArray(b.issues) || b.issues.some((q:any)=>!q||!id(q.id)||!text(q.name)||!text(q.reason))) throw Error('清理回执不完整');
 }
 if (d.pages!==undefined) {
  if (!Array.isArray(d.pages) || d.pages.length>64 || !d.coverage || ![d.coverage.dirs,d.coverage.files,d.coverage.errors].every(integer)) throw Error('目录统计出错');
  for (const p of d.pages) if (!p||p.disk!==undefined&&!['system','data'].includes(p.disk)||!id(p.id)||!(p.parent===''||id(p.parent))||!text(p.path)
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
  const targets:SpaceItem[]=[];
  let parks=0;
  const seen = new Set();
  for (const c of changes) {
   const item = known.get(c.id);
   if (!item || item.selectionId || offlineDisk(state,item) || seen.has(c.id) || (c.decision==='park'?(!state.unified||!canPark(item)||++parks>50):!decisions.includes(c.decision))
      || c.decision === 'delete' && (item.locked || item.decision==='keep' || state.unified && (!item.kept||state.profile!=='gpt-6.3-astra-xhigh'))) throw Error('选择包含需要保护的项目，请重新核对');
   if (c.decision && state.unified) {
    if (targets.some(x=>overlap(x,item))) throw Error('本批范围重叠，请只选一处');
    targets.push(item);
   }
   seen.add(c.id);
  }
 }
 if (changes && !Array.isArray(changes) && (changes.action==='review'||changes.action==='erase')) {
  const row=state.items.find(x=>x.id===changes.id);
  if (state.profile!=='gpt-6.3-astra-xhigh'||!row||row.selectionId||offlineDisk(state,row)||row.locked||row.decision!=='delete'||!row.kept) throw Error('请先保存删除意向并核对范围');
  if (changes.action==='erase' && (!state.review?.allow || state.review.id!==row.id || state.review.ticket!==changes.ticket
     || !state.review.expires || state.review.expires*1000<=Date.now())) throw Error('范围或时间已变更，请重新复核');
 }
 if (changes&&!Array.isArray(changes)&&changes.action==='park' && (!changes.ids.length || changes.ids.length>50 ||
  new Set(changes.ids).size!==changes.ids.length||changes.ids.some(key=>!state.items.some(i=>i.id===key&&!i.selectionId&&!offlineDisk(state,i)&&canPark(i))))) throw Error('暂存范围已变更，请重新核对');
 if (changes&&!Array.isArray(changes)&&changes.action==='restore' && !state.items.some(i=>i.id===changes.id&&!i.selectionId&&!offlineDisk(state,i)&&held(i)&&!i.decision)) throw Error('暂存记录已变更');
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
type View = 'holding'|'tree'|'focus'|'decisions';
type Grain = ''|SpaceItem['kind'];
type Position = {page:number; top:number};
type Place = Position & {view:View; disk:Disk|''; grain:Grain; folder:string; offset:number; search:string|null; beforeSearch:Position};
type Draft = { decision:SpaceChange['decision']; scope:string };
type Detail = {id:string; entry?:Entry; parent?:Folder} | 'history' | 'drafts';
const views = {focus:'待处理',tree:'全部目录',holding:'已暂存',decisions:'已选与已确认'};
const grains = {'':'默认范围',group:'按用途',dir:'大目录',file:'大文件'};
const disks = {'':'两块盘',system:'系统盘',data:'数据盘'};
const actions = {park:'移入暂存',delete:'核实后永久删除',keep:'长期保留','':'撤回决定'};
const marks = {park:'archive',delete:'trash-2',keep:'shield-check','':'undo-2'};
const levelNames:Record<string,string> = {normal:'',low:'建议整理',critical:'备份空间不足',urgent:'备份空间紧张'};
const beginning = {page:0,top:0};
const initial:Place = {...beginning,view:'focus',disk:'',grain:'',folder:'',offset:0,search:null,beforeSearch:beginning};
const partialSuffix='（不含另列子用途）';
const held=(x:SpaceItem)=>!!(x.heldAt&&x.project&&x.original);
const partial=(x:SpaceItem)=>x.kind==='group'&&(x.partial||x.path.endsWith(partialSuffix));
const canPark=(x:SpaceItem)=>!!x.canPark&&!x.locked&&!partial(x)&&!x.heldAt&&!x.decision;
function volume(d:SpaceState,x:{disk?:Disk;path:string}):Disk {
 const root=d.dataDisk?.path;
 return x.disk??(root&&(x.path===root||x.path.startsWith(root+'/'))?'data':'system');
}
function offlineDisk(d:SpaceState,x:SpaceItem) { return d.dataDisk?.online===false&&volume(d,x)==='data'; }
function covers(a:SpaceItem,b:SpaceItem) {
 if(a.kind==='group'){
  if(b.groupId===a.id)return true;
  if(partial(a))return false;
 }
 return a.kind!=='file'&&(a.path===b.path||b.path.startsWith(a.path.replace(/\/$/,'')+'/'));
}
function overlap(a:SpaceItem,b:SpaceItem) {return covers(a,b)||covers(b,a);}
function shortSize(n:number) {
 const k=n>=2**30?3:n>=2**20?2:n>=1024?1:0;
 const value=n/1024**k;
 return Number(value.toFixed(value>=100?0:1))+'BKMG'.charAt(k);
}
function caption(x:SpaceItem) {
 const project=x.project||x.path.match(/^\/(?:root|data\/projects)\/([^/]+)\//)?.[1];
 return project&&!project.startsWith('.')&&!x.name.includes(project)?project+' / '+x.name:x.name;
}
function button(parent:HTMLElement,label:string,run:(event:MouseEvent)=>void,disabled=false,cls='') {
 const b=add(parent,'button',label,cls);
 b.type='button';b.disabled=disabled;b.onclick=e=>{e.stopPropagation();run(e);};return b;
}
function icon(parent:HTMLElement,label:string,name:string,run:(event:MouseEvent)=>void,disabled=false) {
 const b=button(parent,'',run,disabled,'gvkit-arrange-icon gvkit-space-icon');
 b.title=label;b.setAttribute('aria-label',label);setIcon(b,name);return b;
}
function menuItem(menu:Menu,title:string,name:string,run:()=>void,disabled=false) {
 menu.addItem(entry=>entry.setTitle(title).setIcon(name).setDisabled(disabled).onClick(run));
}

export class DirectorSpace {
 readonly root:HTMLDetailsElement;
 private summary:HTMLElement;
 private tools:HTMLElement;
 private messageEl:HTMLElement;
 private searchBar:HTMLElement;
 private search:HTMLInputElement;
 private nav:HTMLElement;
 private list:HTMLElement;
 private drawer:HTMLElement;
 private staging:HTMLElement;
 private data:SpaceState|null=null;
 private items=new Map<string,SpaceItem>();
 private control:SpaceControl|null=null;
 private controlReady=false;
 private active=false;
 private closed=false;
 private reading=false;
 private submitting=false;
 private token=0;
 private place={...initial};
 private positions=new Map<string,Position>();
 private back:Place[]=[];
 private arrival?:()=>void;
 private detail?:Detail;
 private full=false;
 private armed='';
 private drafts=new Map<string,Draft>();
 private request:SpaceControl|null=null;
 private requestAt=0;
 private timeout?:number;
 private message='';
 private readonly hostElement:HTMLElement;

 constructor(private app:App,host:Component,parent:HTMLElement) {
  this.hostElement=(host as Component & {containerEl?:HTMLElement}).containerEl??parent;
  this.root=add(parent,'details','','gvkit-director-space');this.root.hidden=true;
  this.summary=add(this.root,'summary','空间管理 · 等待状态同步');
  const body=add(this.root,'div','','gvkit-space-body');
  this.tools=add(body,'div','','gvkit-space-tools');
  this.searchBar=add(body,'div','','gvkit-space-search-bar');
  this.search=add(this.searchBar,'input','','gvkit-space-search');
  this.search.type='search';this.search.setAttribute('aria-label','查找空间项目');
  this.search.oninput=()=>this.searchFor(this.search.value);
  this.search.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();this.searchFor(null);}};
  icon(this.searchBar,'清空搜索','delete',()=>{this.searchFor('');this.search.focus();});
  icon(this.searchBar,'关闭搜索','x',()=>this.searchFor(null));
  this.messageEl=add(body,'div','','gvkit-space-message');this.messageEl.setAttribute('role','status');
  this.nav=add(body,'div','','gvkit-space-nav');
  const panes=add(body,'div','','gvkit-space-panes');
  this.list=add(panes,'div','','gvkit-space-list');
  this.drawer=add(panes,'section','','gvkit-space-detail');this.drawer.hidden=true;
  this.staging=add(body,'div','','gvkit-space-staging');

  // Only the outer service panels share the available height. Keep their children mounted.
  const weekly=parent.querySelector<HTMLDetailsElement>('.gvkit-director-weekly');
  if(weekly){
   const switchPanel=(e:Event)=>{
    if(e.target===weekly&&weekly.open)this.root.open=false;
    if(e.target===this.root&&this.root.open)weekly.open=false;
   };
   weekly.addEventListener('toggle',switchPanel);
   this.root.addEventListener('toggle',switchPanel);
   host.register(()=>{weekly.removeEventListener('toggle',switchPanel);this.root.removeEventListener('toggle',switchPanel);});
  }
  for(const event of ['create','modify','delete','rename'] as const){
   host.registerEvent(app.vault.on(event as 'modify',file=>{
    if(this.active&&[SPACE_PATH,SPACE_CONTROL_PATH].includes(file.path))void this.refresh();
   }));
  }
  host.register(()=>{this.closed=true;this.token++;this.stopTimer();});
 }
 show(active:boolean) {this.active=active;this.root.hidden=!active;}
 private stopTimer(){this.root.ownerDocument.defaultView?.clearTimeout(this.timeout);}
 private pending(){return this.submitting||!!this.request||!!this.data&&pendingSpace(this.control,this.data);}
 private disconnected(){
  const sync=this.hostElement.querySelector<HTMLElement>('.gvkit-sync-status')?.dataset.state;
  return !!sync&&['disconnected','disabled','paused','error','connecting','uninitialized'].includes(sync);
 }
 private canonical(x?:SpaceItem){
  if(!x?.selectionId)return x;
  const target=this.items.get(x.selectionId);
  return target&&!target.selectionId&&!partial(x)&&!partial(target)?target:undefined;
 }
 private scope(x:SpaceItem){
  const d=this.data!;
  return JSON.stringify([d.scanAt,d.unified?d.revision:undefined,d.unified,d.brief,x.kind,x.groupId,x.partial,x.selectionId,x.disk,
   x.path,x.name,x.reason,x.impact,x.kept,x.recover,x.bytes,x.locked,x.canPark,x.decision,x.heldAt,x.original,x.project]);
 }
 async refresh(manual=false) {
  if(!this.active||this.closed)return;
  const token=++this.token;this.reading=true;
  if(manual){this.message='正在重新读取…';this.paintStatus();}
  try {
   const [status,control]=await Promise.all([read(this.app,SPACE_PATH),read(this.app,SPACE_CONTROL_PATH)]);
   if(token!==this.token||this.closed)return;
   if(status===null){this.controlReady=false;this.message='空间状态尚未同步，请重新读取';return;}
   const d=parseSpace(status);
   this.controlReady=false;
   this.control=control===null?null:parseSpaceControl(control);
   this.data=d;this.items=new Map(d.items.map(x=>[x.id,x]));
   this.controlReady=control!==null;
   if(manual||this.message.startsWith('空间状态')||this.message==='正在重新读取…')this.message=manual?'已重新读取':'';
   if(this.request&&d.receipt.request===this.request.request&&d.receipt.status){
    this.receive(this.request,d);
    this.request=null;this.stopTimer();this.armed='';
   }
   if(!this.request&&!this.submitting){
    for(const [key,draft] of this.drafts){
     const item=this.items.get(key);
     if(!item||this.scope(item)!==draft.scope){
      this.drafts.delete(key);this.message='清单或范围已改变，相关选择已从本批移除，请重新核对';
     }
    }
    if(!this.drafts.size&&this.detail==='drafts')this.closeDetail();
   }
  }catch{
   if(token===this.token){this.controlReady=false;this.message='空间状态读取出错，显示的可能是旧清单，请重试';}
  }finally{if(token===this.token&&!this.closed){this.reading=false;this.paint();}}
 }
 private receive(request:SpaceControl,d:SpaceState){
  const ok=d.receipt.status==='ok';
  this.message=d.receipt.message||(ok?'已收到回执':'请求未应用，请核对后重试');
  if(request.action==='browse'){
   if(ok&&this.arrival){this.arrival();this.message='';}
   this.arrival=undefined;
  }
  if(!ok)return;
  if(request.action==='inspect'){this.message='';return;}
  if(request.action==='submit'||request.action==='decide'){
   for(const c of request.changes)this.drafts.delete(c.id);
   const detail=this.detail;
   if(detail==='drafts'||typeof detail==='object'&&request.changes.some(c=>c.id===(this.canonical(this.items.get(detail.id))?.id??detail.id)))this.closeDetail();
   if(request.action==='submit'&&request.changes.every(c=>c.decision==='park'))this.go({...initial,view:'holding'});
   if(request.action==='decide'&&d.profile&&request.changes.some(c=>c.decision==='delete')){
    this.go({...initial,view:'decisions'});this.message='已标记，文件仍在。请点开对应项目发起复核。';
   }
  }
  if(request.action==='park'||request.action==='restore'){
   if(request.action==='park')for(const key of request.ids)this.drafts.delete(key);
   this.go({...initial,view:'holding'});
  }
 }
 private async submit(changes:SpaceChange[]|null|Command) {
  if(!this.active||!this.data||this.pending()||!this.controlReady)return;
  if(this.disconnected()){
   this.message='同步未连接'+(this.drafts.size?'，本批选择已保留':'，请连接后重试');this.paint();return;
  }
  this.submitting=true;this.message='';this.paint();
  try{
   this.request=this.control=await requestSpace(this.app,this.data,changes);
   this.requestAt=Date.now();
   if(!this.closed)this.timeout=this.root.ownerDocument.defaultView?.setTimeout(()=>this.paintStatus(),90050);
  }catch(error){
   this.arrival=undefined;
   this.message=error instanceof Error&&/[一-龥]/.test(error.message)&&!/失败|fail/i.test(error.message)?error.message:'提交出错，请重新读取核对';
  }finally{this.submitting=false;if(!this.closed){this.paint();void this.refresh();}}
 }
 private snapshot():Place {return {...this.place,top:this.list.scrollTop};}
 private positionKey(p:Place){return [p.view,p.grain,p.disk].join('/');}
 private go(p:Place){
  this.arrival=undefined;this.closeDetail();this.place=p;
  if(this.search.value!==(p.search??''))this.search.value=p.search??'';
  this.paint(p.top);
 }
 private filter(values:Partial<Pick<Place,'view'|'disk'|'grain'>>,reset=false){
  const old=this.snapshot();
  this.positions.set(this.positionKey(old),old.search===null?{page:old.page,top:old.top}:old.beforeSearch);
  const next={...initial,...(reset?{}:{view:old.view,disk:old.disk,grain:old.grain,search:old.search}),...values};
  if(next.view==='tree')next.grain='';
  const pos=this.positions.get(this.positionKey(next))??beginning;
  this.back=[];this.message='';
  this.go({...next,...(next.search?beginning:pos),beforeSearch:pos});
 }
 private searchFor(search:string|null){
  const old=this.snapshot();
  const beforeSearch=old.search===null?{page:old.page,top:old.top}:old.beforeSearch;
  this.go({...old,search,beforeSearch,...(search?beginning:beforeSearch)});
 }
 private get filtered(){return this.place.view!=='focus'||!!this.place.grain||!!this.place.disk;}
 private filterMenu(e:MouseEvent){
  const d=this.data;if(!d)return;
  const menu=new Menu(),p=this.place;
  const choice=(name:string,checked:boolean,run:()=>void,glyph:string)=>menuItem(menu,(checked?'✓ ':'')+name,glyph,run);
  const all=d.items.filter(x=>!x.selectionId);
  const confirmed=new Set(all.filter(x=>x.decision||this.drafts.has(x.id)).map(x=>x.id));
  for(const q of d.batch?.issues??[])confirmed.add(this.canonical(this.items.get(q.id))?.id??q.id);
  choice(views.focus,p.view==='focus',()=>this.filter({view:'focus',grain:''}),'inbox');
  if(d.pages?.length)choice(views.tree,p.view==='tree',()=>this.filter({view:'tree'}),'folder-tree');
  if(d.temporary)choice('已暂存 ('+all.filter(held).length+')',p.view==='holding',()=>this.filter({view:'holding'}),'archive');
  choice('已选与已确认 ('+confirmed.size+')',p.view==='decisions',()=>this.filter({view:'decisions'}),'list-checks');
  if(d.dataDisk){
   menu.addSeparator();
   for(const disk of ['','system','data'] as const){
    const offline=disk==='data'&&!d.dataDisk.online;
    choice(disks[disk]+(offline?'（未挂载）':''),p.disk===disk,()=>this.filter({disk}),'hard-drive');
   }
  }
  if(p.view!=='tree'){
   menu.addSeparator();
   for(const grain of ['','group','dir','file'] as const)
    choice(grains[grain],p.grain===grain,()=>this.filter({grain}),({'':'list',group:'layers',dir:'folder',file:'file'})[grain]);
  }
  if(this.filtered){menu.addSeparator();menuItem(menu,'恢复默认筛选','rotate-ccw',()=>this.filter({},true));}
  menu.showAtMouseEvent(e);
 }
 private moreMenu(e:MouseEvent){
  const d=this.data,menu=new Menu();
  if(d){
   const info=(label:string)=>menu.addItem(i=>i.setTitle(label).setDisabled(true));
   info('系统盘余 '+spaceBytes(d.free)+' / '+spaceBytes(d.total));
   if(d.dataDisk)info(d.dataDisk.online?'数据盘余 '+spaceBytes(d.dataDisk.free)+' / '+spaceBytes(d.dataDisk.total):'数据盘未挂载');
   info('扫描 '+spaceTime(d.scanAt)+' · 北京时间');
   if(d.coverage)info(d.coverage.dirs+' 个目录 · '+d.coverage.files+' 个文件'+(d.coverage.errors?' · '+d.coverage.errors+' 处未读取':''));
   menu.addSeparator();
  }
  menuItem(menu,'重新读取','refresh-cw',()=>void this.refresh(true),this.reading);
  menuItem(menu,'重新扫描'+(this.drafts.size?'（请先处理本批）':''),'scan-search',()=>void this.submit(null),!d||!this.controlReady||this.pending()||!!this.drafts.size);
  menuItem(menu,'扫描与操作日志','history',()=>this.openDetail('history'),!d);
  menu.showAtMouseEvent(e);
 }
 private paintStatus(){
  const d=this.data,b=d?.batch,disk=d?.dataDisk,issues=b?.issues??[];
  const remaining=d?.scanAt?(disk?'系统余 '+shortSize(d.free)+' · '+(disk.online?'数据余 '+shortSize(disk.free):'数据盘未挂载'):'剩余 '+spaceBytes(d.free)):d?'尚未完成扫描':'等待状态同步';
  const concern=issues.length?issues.length+' 项需判断':d&&levelNames[d.level];
  this.summary.textContent='空间管理 · '+remaining+(concern&&disk?.online!==false?' · '+concern:'');
  this.summary.title=this.summary.textContent;
  let message=this.message;
  const waiting=this.pending();
  if(b?.active)message='正在逐项核实处理 '+b.done+'/'+b.total+'，可关闭面板，后台继续';
  else if(waiting){
   const action=this.request?.action??this.control?.action;
   message=this.submitting?'正在提交…':action==='browse'||action==='inspect'?'正在读取明细，通常约一分钟':
    action==='park'||action==='restore'?'正在移动并核对原件，不会删除':
    action==='review'?'GPT-6.3 极高正在复核，文件仍在':
    action==='erase'?'正在核对原清单并执行，请等候回执':action==='scan'?'正在等待扫描回执':
    d?.unified?'已提交，正在等待开发机接收':'已提交，等待开发机确认';
   if(this.request&&Date.now()-this.requestAt>=90000)message='回执尚未同步，请重新读取核对';
  }else if(!this.controlReady&&!message.startsWith('空间状态')&&!this.reading)message='控制记录尚未同步，请重新读取';
  else if(this.disconnected())message=this.drafts.size?'同步未连接，本批选择已保留':'同步未连接，请连接后重试';
  else if(!message||message.startsWith('同步未连接'))message=d?.error||(disk?.online===false?'数据盘未挂载，该盘操作已暂停':'');
  if(b?.total&&!waiting&&message.startsWith('开发机正在逐项处理')){
   message='上批'+[[b.deleted,'已永久删除'],[b.parked,'已暂存'],[b.kept,'已保留'],[b.cleared,'已撤回'],[b.question,'需你判断']]
    .filter(([n])=>n).map(([n,label])=>label+' '+n+' 项').join('，');
  }
  this.messageEl.replaceChildren();
  if(message)add(this.messageEl,'span',message);
  if(issues.length){
   const q=issues[0]!;
   const jump=button(this.messageEl,issues.length+' 项需判断',()=>{
    this.filter({view:'decisions'},true);this.openDetail({id:q.id});
   },false,'gvkit-space-alert');
   jump.title=q.name+' · '+q.reason;
  }
  if(!this.controlReady||waiting||message.includes('出错'))icon(this.messageEl,'重新读取','refresh-cw',()=>void this.refresh(true),this.reading);
  this.messageEl.hidden=!this.messageEl.childElementCount;
 }
 private paint(top=this.list.scrollTop){
  const d=this.data,p=this.place;
  this.paintStatus();
  this.tools.replaceChildren();this.list.replaceChildren();this.nav.replaceChildren();
  const title=[p.view==='focus'&&p.grain?'':views[p.view],p.grain&&grains[p.grain],p.disk&&disks[p.disk]].filter(Boolean).join(' · ');
  add(this.tools,'strong',title).title=title;
  if(this.filtered)icon(this.tools,'恢复默认筛选','x',()=>this.filter({},true));
  icon(this.tools,'空间筛选','list-filter',e=>this.filterMenu(e),!d).setAttribute('aria-pressed',String(this.filtered));
  icon(this.tools,'搜索空间项目','search',()=>{
   this.searchFor(p.search===null?'':null);
   if(this.place.search!==null)this.search.focus();
  },!d).setAttribute('aria-pressed',String(p.search!==null));
  icon(this.tools,'空间更多','more-horizontal',e=>this.moreMenu(e));
  this.searchBar.hidden=p.search===null;
  this.search.placeholder='查找名称、项目、路径或说明';
  if(!d)add(this.list,'p','等待开发机空间状态同步');
  else if(p.view==='tree')this.paintTree(d);
  else this.paintRows(d);
  this.paintDrafts();
  this.paintDetail();
  this.list.scrollTop=top;
 }
 private get query(){return this.place.search?.trim().toLocaleLowerCase()??'';}
 private issue(id:string){return this.data?.batch?.issues.find(q=>(this.canonical(this.items.get(q.id))?.id??q.id)===id);}
 private section(x:SpaceItem){
  return this.drafts.has(x.id)?'待提交':this.issue(x.id)?'需你判断':x.decision==='keep'?'已确认保留':x.decision==='delete'?'已确认删除意向 · 尚未删除':'';
 }
 private paintRows(d:SpaceState){
  const {view,grain,disk}=this.place,query=this.query;
  const rows=new Map<string,SpaceItem>();
  for(const source of d.items){
   if(grain&&(source.kind!==grain||grain!=='group'&&source.bytes<d.threshold))continue;
   const x=this.canonical(source)??source;
   if(disk&&volume(d,x)!==disk)continue;
   if(view==='holding'&&!held(x)||view==='decisions'&&!this.section(x))continue;
   if(view==='focus'&&!grain&&(!x.focus||x.decision||x.locked||held(x)))continue;
   if(query&&![caption(x),x.path,x.reason,x.impact,x.kept,x.recover,x.category,x.original,x.project].join(' ').toLocaleLowerCase().includes(query))continue;
   rows.set(x.id,x);
  }
  const order=['待提交','需你判断','已确认保留','已确认删除意向 · 尚未删除'];
  const found=[...rows.values()].sort((a,b)=>
   (view==='holding'?(a.project??'').localeCompare(b.project??''):view==='decisions'?order.indexOf(this.section(a))-order.indexOf(this.section(b)):0)
    ||b.bytes-a.bytes||a.id.localeCompare(b.id));
  if(view==='decisions'&&!disk&&!grain){
   for(const q of d.batch?.issues??[]){
    if(!this.items.has(q.id)&&(!query||(q.name+' '+q.reason).toLocaleLowerCase().includes(query)))
     button(this.list,q.name+' · 需判断',()=>this.openDetail({id:q.id}),false,'gvkit-space-missing');
   }
  }
  this.pageRows(found,x=>this.row(this.list,x.id,caption(x),x.bytes,volume(d,x)),view==='decisions'?x=>this.section(x):undefined);
 }
 private pageRows<T>(rows:T[],render:(x:T)=>void,section?:(x:T)=>string){
  const p=this.place,pages=Math.max(1,Math.ceil(rows.length/24));
  p.page=Math.min(pages-1,p.page);
  this.list.setAttribute('aria-label',rows.length+' 项');
  let previous='';
  for(const row of rows.slice(p.page*24,(p.page+1)*24)){
   const heading=section?.(row);
   if(heading&&heading!==previous){add(this.list,'div',heading,'gvkit-space-heading');previous=heading;}
   render(row);
  }
  if(!rows.length&&!this.list.childElementCount){
   const empty=add(this.list,'div','','gvkit-space-empty');
   add(empty,'span',this.query?'没有匹配的内容':p.view==='tree'?'此目录为空':p.view==='holding'?'暂无已暂存内容':this.filtered?'没有符合条件的项目':'暂无待处理项目');
   if(this.query)icon(empty,'清空搜索','x',()=>this.searchFor(''));
   else if(this.filtered)icon(empty,'恢复默认筛选','rotate-ccw',()=>this.filter({},true));
  }
  if(pages>1){
   const foot=add(this.list,'div','','gvkit-space-footer');
   icon(foot,'上一页','chevron-left',()=>{p.page--;this.closeDetail();this.paint(0);},!p.page);
   add(foot,'span',p.page+1+' / '+pages+' · '+rows.length+' 项');
   icon(foot,'下一页','chevron-right',()=>{p.page++;this.closeDetail();this.paint(0);},p.page===pages-1);
  }
 }
 private row(parent:HTMLElement,id:string,name:string,bytes:number,disk:Disk|undefined,entry?:Entry,folder?:Folder,preview=false){
  const source=this.items.get(id),x=this.canonical(source),key=x?.id??id;
  const draft=this.drafts.get(key),problem=this.issue(key);
  const kind=entry?.[2]??x?.kind;
  const row=add(parent,'div','','gvkit-space-row');
  row.dataset.spaceId=key;
  if(entry)row.dataset.entryId=id;
  if(draft)row.dataset.mark=draft.decision||'clear';
  const selected=typeof this.detail==='object'&&this.detail.id===id;
  const main=button(row,'',()=>this.openDetail({id,entry,parent:folder}),false,'gvkit-space-main');
  main.setAttribute('aria-expanded',String(selected));
  const status=draft?'待提交 · '+actions[draft.decision]:problem?'需你判断':x?.decision==='keep'?'长期保留':x?.decision==='delete'?'删除意向，尚未删除':x&&held(x)?'已暂存':x?.locked?'已保护':'';
  const glyph=draft?marks[draft.decision]:problem?'circle-alert':x?.decision==='keep'?'shield-check':x?.decision==='delete'?'clock':x&&held(x)?'archive':x?.locked||source&&!x?'lock':kind==='dir'?'folder':kind==='file'?'file':kind==='group'?'layers':kind==='link'?'link':'circle-alert';
  const badge=add(main,'span','','gvkit-space-badge');
  setIcon(badge,glyph);badge.title=status;
  if(problem)badge.classList.add('gvkit-space-alert');
  add(main,'span',name,'gvkit-space-name');
  if(preview&&x)add(main,'span',x.original||x.path,'gvkit-space-preview-path');
  const size=(this.data?.dataDisk&&disk?(disk==='data'?'数 ':'系 '):'')+(kind==='mount'||kind==='changed'?'—':shortSize(bytes));
  add(main,'span',size,'gvkit-space-size');
  main.setAttribute('aria-label',[name,status,disk&&disks[disk],size].filter(Boolean).join(' · '));
  main.title=[name,status].filter(Boolean).join(' · ');
  if(entry?.[2]==='dir')icon(row,'进入目录：'+name,'chevron-right',()=>this.enter(id,disk));
  if(preview)icon(row,'移出本批：'+name,'x',()=>this.unstage(key),this.pending());
 }
 private navigate(next:Place,stack:Place[]){
  const arrive=()=>{this.back=stack;this.go(next);};
  if(next.view!=='tree'||this.data?.pages?.some(p=>p.id===next.folder&&p.start===next.offset)){arrive();return;}
  if(!this.pending()&&this.controlReady){
   this.arrival=arrive;void this.submit({action:'browse',id:next.folder,offset:next.offset});
  }
 }
 private enter(folder:string,disk?:Disk){
  this.navigate({...initial,view:'tree',folder,disk:disk??''},[...this.back,this.snapshot()]);
 }
 private paintTree(d:SpaceState){
  const p=this.place,pages=d.pages??[],nav=this.nav;
  const home=pages.find(x=>!x.start&&x.path==='/');
  const data=pages.find(x=>!x.start&&x.path===d.dataDisk?.path);
  const current=p.folder?pages.find(x=>x.id===p.folder&&x.start===p.offset):p.disk==='data'?data:home;
  const previous=this.back[this.back.length-1];
  if(previous||current?.parent)icon(nav,'返回上级','arrow-left',()=>{
   this.navigate(previous??{...initial,view:'tree',folder:current!.parent,disk:p.disk},this.back.slice(0,-1));
  });
  if(!current||p.disk==='data'&&d.dataDisk?.online===false){
   add(this.list,'p',p.disk==='data'&&d.dataDisk?.online===false?'数据盘未挂载':'目录已更新，请重新读取');
   if(p.folder)icon(this.list,'重新读取目录','refresh-cw',()=>this.navigate({...p},this.back),this.pending()||!this.controlReady);
   icon(this.list,'返回根目录','home',()=>this.filter({disk:''}));return;
  }
  p.folder=current.id;
  if(!current.parent&&d.dataDisk?.online&&home&&data){
   for(const [disk,root] of [['system',home],['data',data]] as const){
    const b=button(nav,disks[disk],()=>this.navigate({...initial,view:'tree',disk,folder:root.id},[]),false,'gvkit-space-root');
    const symbol=add(b,'span');setIcon(symbol,'hard-drive');b.prepend(symbol);
    b.setAttribute('aria-pressed',String(root.id===current.id));
   }
  }else{
   const path=add(nav,'span','','gvkit-space-path');
   add(path,'bdi',current.path);path.title=current.path;
  }
  if(current.total>128){
   const step=(delta:number)=>this.navigate({...p,...beginning,beforeSearch:beginning,offset:p.offset+delta},this.back);
   icon(nav,'上一批','chevron-left',()=>step(-128),!current.start);
   add(nav,'span',(current.start+1)+'–'+(current.start+current.entries.length)+'/'+current.total);
   icon(nav,'下一批','chevron-right',()=>step(128),current.start+128>=current.total);
  }
  if(current.skipped)add(this.list,'div',current.skipped+' 项读取时有变化，请重新扫描','gvkit-space-alert');
  this.search.placeholder=current.total>128?'查找当前这批名称':'查找当前目录名称';
  const query=this.query;
  this.pageRows(current.entries.filter(x=>x[1].toLocaleLowerCase().includes(query)),entry=>{
   const [key,name,kind,bytes]=entry;
   const x=this.items.get(key);
   const disk=kind==='mount'?undefined:volume(d,x??current);
   this.row(this.list,key,name,bytes,disk,entry,current);
  });
 }
 private closeDetail(){this.detail=undefined;this.armed='';this.full=false;}
 private openDetail(next:Detail){
  this.arrival=undefined;
  const same=typeof next==='string'?next===this.detail:typeof this.detail==='object'&&this.detail.id===next.id;
  this.closeDetail();
  if(!same)this.detail=next;
  this.drawer.scrollTop=0;
  this.paint();
  if(!same&&typeof next==='object'&&next.entry&&next.parent&&!this.items.has(next.id)&&!this.unavailable(next.entry)){
   void this.submit({action:'inspect',id:next.parent.id,child:next.id});
  }
 }
 private unavailable(entry:Entry){
  if(/^\[(内部项-|已隐去)/.test(entry[1]))return '名称已隐去，无法核对具体范围。请先查看上级目录的用途。';
  return {dir:'',file:'',link:'这是链接，无法从这里确认目标内容。请到目标目录核对。',
   mount:'这是独立挂载点，不能随上级目录处理。请从对应磁盘查看。',
   changed:'扫描后目录已有变化，请重新扫描后再查看。',special:'这是系统特殊项，不能按普通文件移动或删除。'}[entry[2]];
 }
 private paintDetail(){
  const d=this.data,detail=this.detail,box=this.drawer;
  const top=box.scrollTop;
  box.replaceChildren();box.hidden=!d||!detail;
  if(!detail||!d)return;
  box.classList.toggle('is-full',this.full);
  const bar=add(box,'div','','gvkit-space-actions');
  icon(bar,'关闭详情','x',()=>{this.closeDetail();this.paint();});
  icon(bar,this.full?'缩小详情':'展开详情',this.full?'minimize-2':'maximize-2',()=>{this.full=!this.full;this.paintDetail();}).classList.add('gvkit-space-expand');
  add(bar,'span','','gvkit-space-spacer');
  const content=add(box,'div','','gvkit-space-content');
  if(detail==='history'){
   add(content,'strong','扫描与操作日志');
   if(d.batch?.total)add(content,'div','上批已永久删除 '+d.batch.deleted+' 项，已暂存 '+d.batch.parked+' 项，保留 '+d.batch.kept+' 项，撤回 '+d.batch.cleared+' 项，需判断 '+d.batch.question+' 项');
   for(const log of d.logs)add(content,'div',spaceTime(log.at)+' · '+log.text,'gvkit-space-log');
   if(!d.logs.length)add(content,'p','暂无记录');
  }else if(detail==='drafts'){
   add(content,'div',d.unified?'统一提交即确认。GPT-6.3 极高逐项核实，符合说明就永久删除，有疑问的暂停交你判断。暂存仍占空间，可放回。':'保存仅记录意向，删除须另行复核。暂存会移走原件。','gvkit-space-policy');
   for(const [key] of this.drafts){
    const x=this.items.get(key);
    if(x)this.row(content,key,caption(x),x.bytes,volume(d,x),undefined,undefined,true);
   }
  }else{
   const {id,entry,parent}=detail,source=this.items.get(id);
   const x=this.canonical(source);
   const issue=this.issue(x?.id??id);
   const blocked=entry&&this.unavailable(entry);
   if(!x||blocked){
    add(content,'strong',entry?.[1]||source?.name||issue?.name||'清单已变化');
    if(issue)add(content,'div','需你判断 · '+issue.reason,'gvkit-space-alert');
    if(blocked)add(content,'p',blocked);
    else if(source||!entry||!parent){
     add(content,'p','当前清单缺少对应范围，已暂停操作。请重新读取后核对。');
     icon(bar,'重新读取','refresh-cw',()=>void this.refresh(true),this.reading);
    }else{
     const req=this.request??this.control;
     const loading=this.submitting||this.pending()&&req?.action==='inspect'&&req.child===id;
     add(content,'p',loading?'正在读取这项说明…':this.pending()?'请等上一条回执同步后再读取。':'尚未读到这项说明，请重试。');
     if(!loading)icon(bar,'重新读取说明','refresh-cw',()=>void this.submit({action:'inspect',id:parent.id,child:id}),this.pending()||!this.controlReady);
    }
   }else this.itemDetail(d,x,bar,content,entry);
  }
  box.scrollTop=top;
 }
 private itemDetail(d:SpaceState,x:SpaceItem,bar:HTMLElement,body:HTMLElement,entry?:Entry){
  const draft=this.drafts.get(x.id),issue=this.issue(x.id);
  const busy=this.pending(),registered=held(x);
  const disabled=busy||offlineDisk(d,x);
  const mark=(decision:SpaceChange['decision'],label=actions[decision])=>{
   const selected=draft?.decision===decision;
   const b=icon(bar,(selected?'撤销标记：':'')+label,marks[decision],()=>this.stage(x,decision),disabled);
   b.dataset.mark=decision||'clear';b.setAttribute('aria-pressed',String(selected));
  };
  if(x.decision){
   mark('');
   if(d.unified&&x.decision==='delete'&&!x.locked)mark('delete','加入本批永久删除');
  }else if(registered){
   icon(bar,'放回原处，不覆盖新文件','undo-2',()=>void this.submit({action:'restore',id:x.id}),disabled||!!this.drafts.size||!this.controlReady);
   if(!x.locked)mark('delete',d.unified?actions.delete:'标记删除');
  }else if(!x.locked){
   if(canPark(x))mark('park');
   mark('delete',d.unified?actions.delete:'标记删除');mark('keep');
  }
  // Navigation uses the directory's own ID, independent of the selection.
  const dir=entry?.[2]==='dir'?entry[0]:x.kind==='dir'?x.id:
   d.items.find(i=>i.kind==='dir'&&i.selectionId===x.id)?.id??x.id.replace(/^group-/,'dir-');
  if(d.pages?.length&&x.kind!=='file'&&entry?.[2]!=='file'&&(x.kind==='dir'||entry||this.items.get(dir)?.kind==='dir'||d.pages.some(p=>p.id===dir)))
   icon(bar,'在目录中展开','folder-open',()=>this.enter(dir,volume(d,x)));
  add(body,'strong',caption(x),'gvkit-space-title');
  const meta=[disks[volume(d,x)],spaceBytes(x.bytes)];
  if(registered)meta.push('暂存于 '+spaceTime(x.heldAt!));
  else if(x.decidedAt)meta.push('确认于 '+spaceTime(x.decidedAt));
  else if(x.delta)meta.push((x.delta>0?'增加 ':'减少 ')+spaceBytes(Math.abs(x.delta)));
  add(body,'div',meta.join(' · '),'gvkit-space-meta');
  if(draft){
   const label=!d.unified&&draft.decision==='delete'?'删除意向':actions[draft.decision];
   const sent=this.request?.action==='submit'||this.request?.action==='decide'||this.request?.action==='park';
   const status=add(body,'div',sent?'等待回执 · '+label:'待提交 · '+label+'，文件仍在，再点取消','gvkit-space-decision');
   status.dataset.mark=draft.decision||'clear';
  }else if(x.decision)add(body,'div',x.decision==='keep'?'已确认 · 长期保留':'已确认删除意向，尚未删除','gvkit-space-decision');
  else if(x.locked)add(body,'div','已保护 · 不可标记暂存或删除','gvkit-space-decision');
  if(issue)add(body,'div','需你判断 · '+issue.reason,'gvkit-space-alert');
  if(registered){
   add(body,'div','已暂存，仍占空间，不自动删除。同盘放回不覆盖新文件。','gvkit-space-meta');
   if(this.drafts.size)add(body,'div','放回前请先提交或撤销当前批次','gvkit-space-alert');
  }
  if(draft?.decision==='park')add(body,'div','暂存会移出原位置，仍占空间。依赖原路径的工具可能要放回后才能用。','gvkit-space-alert');
  const pathLine=(path:string,prefix:string)=>{
   const line=add(body,'div','','gvkit-space-location');
   add(line,'span',prefix+path);
   icon(line,'复制'+(prefix||'路径'),'copy',async()=>{
    try{
     const nav=this.root.ownerDocument.defaultView!.navigator;
     await nav.clipboard.writeText(path);
     if(this.drawer.contains(line)){this.message='路径已复制';this.paintStatus();}
    }catch{if(this.drawer.contains(line)){this.message='复制出错，请长按路径复制';this.paintStatus();}}
   });
  };
  if(partial(x))add(body,'div','此项不含另列子用途','gvkit-space-meta');
  pathLine(partial(x)?x.path.replace(/（不含另列子用途）$/,''):x.path,'');
  if(registered)pathLine(x.original!,'原位置 ');
  add(body,'p',x.reason||'用途尚未核实，请先保留。','gvkit-space-purpose');
  const impact=d.brief?x.impact:[x.impact,x.kept,x.recover].filter(Boolean).join(' ');
  add(body,'p',impact||'删除影响尚未核实，请先保留。','gvkit-space-loss');
  if(!d.unified&&!draft&&!x.locked&&x.decision==='delete'&&d.profile==='gpt-6.3-astra-xhigh')this.reviewPanel(d,x,body);
 }
 private stage(x:SpaceItem,decision:SpaceChange['decision']){
  if(this.pending()||this.items.get(x.id)!==x||x.selectionId||offlineDisk(this.data!,x))return;
  const current=this.drafts.get(x.id);
  if(current?.decision===decision){this.unstage(x.id);return;}
  let message='';
  if(!current&&this.drafts.size>=200)message='每批最多 200 项，请先提交';
  else if(decision==='park'&&[...this.drafts.values()].filter(v=>v.decision==='park').length>=50)message='每批最多暂存 50 项';
  else if(decision&&this.data?.unified){
   for(const [key,other] of this.drafts){
    const row=this.items.get(key);
    if(key!==x.id&&other.decision&&row&&overlap(x,row)){message='与本批「'+caption(row)+'」范围重叠，请只选一处';break;}
   }
  }
  if(!message)this.drafts.set(x.id,{decision,scope:this.scope(x)});
  this.message=message;this.drawer.scrollTop=0;this.paint();
 }
 private unstage(key?:string){
  if(this.pending())return;
  if(key)this.drafts.delete(key);else this.drafts.clear();
  if(!this.drafts.size&&this.detail==='drafts')this.closeDetail();
  this.message='';this.paint();
 }
 private paintDrafts(){
  const d=this.data,box=this.staging;
  box.replaceChildren();
  if(!d||!this.drafts.size)return;
  const changes=[...this.drafts].map(([id,{decision}])=>({id,decision}));
  const park=changes.filter(x=>x.decision==='park'),deletes=changes.filter(x=>x.decision==='delete').length;
  const busy=this.pending(),disabled=busy||!this.controlReady||this.reading;
  const preview=button(box,'',()=>this.openDetail('drafts'),false,'gvkit-space-preview');
  preview.setAttribute('aria-label','查看本批范围和影响');preview.setAttribute('aria-expanded',String(this.detail==='drafts'));
  for(const [key,name] of [['delete','删'],['park','暂存'],['keep','留'],['','撤']] as const){
   const n=changes.filter(x=>x.decision===key).length;
   if(n)add(preview,'span',name+' '+n).dataset.mark=key||'clear';
  }
  setIcon(add(preview,'span'),this.detail==='drafts'?'chevron-down':'chevron-up');
  icon(box,'撤销本批','rotate-ccw',()=>this.unstage(),busy);
  if(d.unified){
   const label=deletes?'统一提交，确认核实后永久删除 '+deletes+' 项':'统一提交';
   const submit=button(box,'',()=>void this.submit(changes),disabled,'gvkit-space-submit '+(deletes?'mod-warning':'mod-cta'));
   submit.title=label; submit.setAttribute('aria-label',label);
   setIcon(add(submit,'span'),'check-check');
   if(deletes)add(submit,'span','确认提交（删'+deletes+'）');
  }else{
   const decisions=changes.filter(x=>x.decision!=='park');
   if(park.length)button(box,'移入临时目录',()=>void this.submit({action:'park',ids:park.map(x=>x.id)}),disabled,'mod-cta');
   if(decisions.length)button(box,d.profile&&deletes?'保存标记，去复核':'保存这批选择',()=>void this.submit(decisions),disabled,'mod-cta');
  }
 }
 private reviewPanel(d:SpaceState,item:SpaceItem,card:HTMLElement) {
  const busy=this.pending()||!this.controlReady||!!this.drafts.size;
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
     button(area,'取消',()=>{this.armed='';this.paintDetail();},busy);
     button(area,'确认永久删除',()=>{this.armed='';void this.submit({action:'erase',id:item.id,ticket});},busy,'gvkit-space-delete');
    } else button(area,'删除已复核内容…',()=>{this.armed=ticket;this.paintDetail();},busy,'gvkit-space-delete');
    return;
   }
   if (a.allow) add(area,'span','本次复核已过期，请重新核对。');
  }
  button(area,'请 GPT-6.3 极高复核',()=>{void this.submit({action:'review',id:item.id});},busy);
 }
}
