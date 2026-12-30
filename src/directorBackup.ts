import type { App } from 'obsidian';
export const SCOPE = 'settings/gvkit/backup-scope.md';
const inbox = 'settings/gvkit/backup-requests/';
const local = 'gvkit.backup.choices.v1';
type Choice = 'include' | 'skip';
type Change = { id:string; rev:string; choice:Choice };
type Row = Omit<Change,'choice'> & { choice:Choice|''; name:string; path:string; kind:string; alert:string;
 note:string; reason:string; scope:string; group:string; size:number; limited:boolean; pending:boolean; changed:boolean; covered:boolean };
type View = { v:1; errors?:number; updated:number; items:Row[]; history:string[]; batches?:{id:string; changes:Change[]}[]; issues?:string[]; receipts:Record<string,string>; unconfirmed:number };
const token = (s:unknown) => typeof s==='string' && /^[a-f0-9]{32}$/.test(s);
const label = {include:'纳入',skip:'暂不备份'};
function parse(raw:string):View {
 const lines=raw.trim().split(/\r?\n/);
 if(lines.length!==2 || lines[0]!=='<!-- gvkit-backup-scope -->') throw Error();
 const v=JSON.parse(lines[1]!);
 if(v?.v!==1 || !Number.isSafeInteger(v.updated) || !Array.isArray(v.history) || !v.history.every((s:unknown)=>typeof s==='string')
    || !v.receipts || !Array.isArray(v.items) || new Set(v.items.map((x:Row)=>x.id)).size!==v.items.length
    || !v.items.every((x:Row)=>token(x.id)&&token(x.rev)&&['','include','skip'].includes(x.choice)
      && [x.name,x.path,x.kind,x.alert,x.note,x.reason,x.scope,x.group].every(s=>typeof s==='string')
      && [x.limited,x.pending,x.changed,x.covered].every(b=>typeof b==='boolean')&&Number.isSafeInteger(x.size))) throw Error();
 return v;
}
function add<K extends keyof HTMLElementTagNameMap>(p:HTMLElement,k:K,text='',cls='') {
 const el=p.ownerDocument.createElement(k); el.textContent=text; el.className=cls; p.append(el); return el;
}
function button(p:HTMLElement,text:string,act:()=>void,disabled=false) {
 const b=add(p,'button',text); b.type='button'; b.disabled=disabled; b.onclick=act; return b;
}
function size(x:Row) {
 const unit=x.size>=1048576?'MiB':'KiB';
 return (x.limited?'至少 ':'约 ')+Math.ceil(x.size/(unit==='MiB'?1048576:1024))+' '+unit;
}
export class DirectorBackup {
 private view?:View;
 private changes=new Map<string,Change>();
 private request='';
 private message='';
 private review=false;
 private filter='';
 private generation=0;
 private expanded=new Set<string>(['待判断','本次选择']);
 private lastFilter='';
 private scrollBack=0;
 private list:HTMLElement;
 private bar:HTMLElement;
 private query:HTMLInputElement;
 private info:HTMLElement;
 constructor(private app:App,private root:HTMLElement,private update:(badge:string)=>void) {
  const saved=app.loadLocalStorage?.(local);
  if(saved && Array.isArray(saved.changes)) {
   for(const c of saved.changes) if(token(c?.id)&&token(c.rev)&&['include','skip'].includes(c.choice)) this.changes.set(c.id,c);
   if(token(saved.id)) { this.request=saved.id; this.review=true; }
  }
  this.bar=add(root,'div','','gvkit-backup-bar');
  this.query=add(root,'input','','gvkit-backup-search');
  this.query.type='search'; this.query.placeholder='搜索项目、资料或路径';
  this.query.oninput=()=>{this.filter=this.query.value.trim().toLowerCase();this.paint();};
  this.info=add(root,'div');
  this.list=add(root,'div');
 }
 private save() {
  this.app.saveLocalStorage?.(local,{id:this.request,changes:[...this.changes.values()]});
 }
 async refresh() {
  const gen=++this.generation;
  try {
   const file=this.app.vault.getFileByPath(SCOPE);
   if(!file) throw Error();
   const v=parse(await this.app.vault.read(file));
   if(gen!==this.generation || (this.view && this.view.updated>v.updated)) return;
   this.view=v;
   const ack=v.receipts[this.request];
   if(ack==='accepted'||ack==='conflict') {
    this.request=''; this.review=ack==='conflict';
    if(ack==='accepted') this.changes.clear();
    this.message=ack==='accepted'?'已登记，现有备份不变':'范围或选择有变化，整批未登记，请重新核对';
    this.save();
   }
  } catch {
   if(gen!==this.generation) return;
   this.view=undefined;
  }
  this.paint();
 }
 private paint() {
  const v=this.view;
  const scroll=this.root.parentElement;
  const top=scroll?.scrollTop??0;
  for(const d of Array.from(this.root.querySelectorAll<HTMLDetailsElement>('details[data-key]'))) {
   if(!this.lastFilter || !d.dataset.group) this.remember(d.dataset.key!,d.open);
  }
  this.lastFilter=this.filter;
  this.bar.replaceChildren(); this.list.replaceChildren(); this.info.replaceChildren();
  this.query.hidden=this.review||!v;
  if(!v) { add(this.bar,'div','范围待读取，请检查同步'); this.update('范围待同步'); return; }
  const count=v.items.filter(x=>x.pending).length, alerts=v.items.filter(x=>x.alert).length;
  const stale=Date.now()/1000-v.updated>3600;
  this.update('待判断 '+count+(alerts?' · 异常 '+alerts:'')+(stale?' · 扫描待更新':''));
  const n=this.changes.size, busy=!!this.request;
  const invalid=[...this.changes.values()].some(c=>!v.items.some(x=>x.id===c.id&&x.rev===c.rev));
  if(busy) {
   add(this.bar,'div','等待后台回执 · '+n+' 项，请保持同步');
   if(!this.app.vault.getFileByPath(inbox+this.request+'.md')&&!this.writing)
    button(this.bar,'核对并补存原批次',()=>void this.submit());
  }
  else if(this.review) {
   button(this.bar,'继续选择',()=>{this.review=false;this.paint();if(scroll) scroll.scrollTop=this.scrollBack;});
   button(this.bar,'提交 '+n+' 项',()=>void this.submit(),!n||invalid||stale).className='mod-cta';
  } else button(this.bar,'查看选择 '+n,()=>{this.scrollBack=top;this.review=true;this.paint();if(scroll) scroll.scrollTop=0;},!n);
  if(this.message) add(this.bar,'div',this.message,'gvkit-weekly-message');
  if(invalid) add(this.bar,'div','有项目已变化，请重新点选或取消原选择');
  if(stale) add(this.bar,'div','扫描超过一小时未更新，等待同步后再提交');
  if(v.errors) add(this.info,"div","扫描或同步连续出错，请检查最近更新时间");
  if(v.unconfirmed) add(this.info,'div','提醒结果待核对 '+v.unconfirmed+' 次');
  add(this.info,'div','只登记意向，现有备份不变。','gvkit-weekly-hint');
  const history=add(this.info,'details');
  history.dataset.key='history'; history.open=this.expanded.has('history');
  add(history,'summary','现行保护与恢复指引');
  for(const line of v.issues??[]) add(history,'div',line);
  if(v.batches?.length) {
   const log=add(this.info,'details'); log.dataset.key='log'; log.open=this.expanded.has('log');
   add(log,'summary','近期提交回执');
   for(const batch of v.batches) {
    add(log,'strong',batch.id.slice(0,8)+' · '+(v.receipts[batch.id]==='accepted'?'已登记':'未登记，请复核'));
    for(const c of batch.changes) add(log,'div',(v.items.find(x=>x.id===c.id)?.name??'来源已变更')+' · '+label[c.choice]);
   }
  }
  for(const line of v.history) add(history,'p',line);
  const rows=v.items.filter(x=>this.review?this.changes.has(x.id):
   [x.name,x.path,x.kind,x.alert].join(' ').toLowerCase().includes(this.filter));
  if(!rows.length) add(this.list,'div',this.review?'没有待提交的选择':'未找到匹配项');
  const groups=this.review?['本次选择']:['待判断','已选择，待启用','已纳入周包范围','暂不备份'];
  for(const group of groups) {
   const items=rows.filter(x=>this.review||group===(x.pending?'待判断':x.choice==='skip'?'暂不备份':x.choice==='include'?'已选择，待启用':'已纳入周包范围')).sort((a,b)=>Number(!!b.alert)-Number(!!a.alert));
   if(!items.length) continue;
   const part=add(this.list,'details');
   part.dataset.key=group; part.dataset.group='yes';
   part.open=this.review||!!this.filter||this.expanded.has(group);
   add(part,'summary',group+' · '+items.length);

   for(const x of items) this.row(part,x);
  }
  for(const c of this.changes.values()) if(!v.items.some(x=>x.id===c.id))
   button(this.list,'取消已失效的选择',()=>{this.changes.delete(c.id);this.save();this.paint();},busy);
  if(scroll) scroll.scrollTop=top;
 }

 private remember(id:string,open:boolean) { if(open) this.expanded.add(id); else this.expanded.delete(id); }
 private row(parent:HTMLElement,x:Row) {
  const c=this.changes.get(x.id), box=add(parent,'div','','gvkit-backup-row');
  const detail=add(box,'details'); detail.open=this.expanded.has(x.id);
  detail.dataset.key=x.id;
  add(detail,'summary',x.name+' · '+x.kind);
  for(const s of [x.path,x.scope+' · '+size(x),x.reason,x.note,
    x.covered?'周包路径已列入，目标为大厅密文和云端副本。单项恢复时间未核验':'未确认异机副本与恢复时间'])
   if(s) add(detail,'div',s);
  if(x.alert) add(box,'div',x.alert,'gvkit-backup-alert');
  const intent=x.choice==='include'?'已选择，待启用':x.choice==='skip'?'暂不备份':'';
  add(box,'div',[x.changed?'范围变化，请复核':'',intent,x.group?'周包 · '+x.group:'周包未列入'].filter(Boolean).join(' · '),'gvkit-weekly-hint');
  if(c&&c.rev!==x.rev) add(box,'div','原选 '+label[c.choice]+'，请重新确认','gvkit-backup-alert');
  const actions=add(box,'div','','gvkit-backup-actions');
  for(const choice of ['include','skip'] as const) {
   const selected=c?.choice===choice&&c.rev===x.rev;
   const b=button(actions,(selected?'✓ ':'')+label[choice],()=>{
    if(selected) this.changes.delete(x.id);
    else this.changes.set(x.id,{id:x.id,rev:x.rev,choice});
    this.message=''; this.save(); this.paint();
   },!!this.request);
   b.setAttribute('aria-pressed',String(selected));
  }
  if(c&&c.rev!==x.rev) button(actions,'取消',()=>{this.changes.delete(x.id);this.save();this.paint();},!!this.request);
 }
 private writing=false;
 private async submit() {
  if(this.writing||!this.review||!this.changes.size) return;
  this.writing=true;
  const id=this.request||Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  const path=inbox+id+'.md';
  const raw='<!-- gvkit-backup-request -->\n'+JSON.stringify({v:1,id,changes:[...this.changes.values()]})+'\n';
  this.request=id; this.message=''; this.save(); this.paint();
  try {
   const vault=this.app.vault, folder=inbox.slice(0,-1);
   if(!vault.getFolderByPath(folder)) {
    try { await vault.createFolder(folder); }
    catch { if(!vault.getFolderByPath(folder)) throw Error(); }
   }
   if(!vault.getFileByPath(path)) await vault.create(path,raw);
  }
  catch {
   if(this.request===id&&!this.app.vault.getFileByPath(path)) {
    this.request=''; this.message='提交出错，选择已保留，请检查同步后重试'; this.save();
   }
  }
  this.writing=false;
  await this.refresh();
 }
}
