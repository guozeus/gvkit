import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';

test('范围登记 · 首次同步、折叠、重开与跨端回执',async()=>{
 const bundle=await build({entryPoints:['src/directorBackup.ts'],bundle:true,format:'esm',write:false});
 const {DirectorBackup,SCOPE}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
 for(const width of [320,768,1280]) {
  const win=new Window({width,height:700});
  try {
   const doc=win.document, style=doc.createElement('style');
   style.textContent=await readFile('styles.css','utf8'); doc.head.append(style);
   const container=doc.createElement('div'); container.className='gvkit-weekly-body'; doc.body.append(container);
   const items=['a','b','c'].map((k,i)=>({id:k.repeat(32),rev:k.repeat(32),choice:'',name:'Example '+i,path:'sample/'+i,
    kind:'资料',alert:'',note:'',reason:'',scope:'',group:i===2?'01-sample':'',size:12,limited:false,pending:i!==2,changed:false,covered:i===2}));
   const view={v:1,items,updated:Math.floor(Date.now()/1000),history:['示例'],receipts:{},batches:[]};
   let saved=null,folder='',req=null,writes=0;
   const app={loadLocalStorage:()=>saved,saveLocalStorage:(_,v)=>saved=structuredClone(v),vault:{
    getFileByPath:p=>p===SCOPE||req&&p.endsWith(req.id+'.md')?{path:p}:null,read:async()=> '<!-- gvkit-backup-scope -->\n'+JSON.stringify(view),
    getFolderByPath:p=>folder===p?{}:null,createFolder:async p=>{folder=p;},
    create:async(p,raw)=>{writes++; req=JSON.parse(raw.split('\n')[1]);assert.equal(p,folder+'/'+req.id+'.md');}
   }};
   const open=async()=>{
    const host=doc.createElement('div');container.replaceChildren(host);
    const panel=new DirectorBackup(app,host,()=>{});await panel.refresh();return panel;
   };
   let panel=await open();
   const groups=()=>[...container.querySelectorAll('details[data-group]')];
   const buttons=()=>[...container.querySelectorAll('.gvkit-backup-actions button')];
   const bar=()=>[...container.querySelectorAll('.gvkit-backup-bar button')];
   assert.equal(win.getComputedStyle(buttons()[0]).minHeight,'40px');
   assert.equal(win.getComputedStyle(container.querySelector('.gvkit-backup-bar')).position,'sticky');
   assert.equal(bar().length,0);
   groups()[0].open=true; container.querySelector('.gvkit-backup-row details').open=true;
   buttons()[0].click(); groups()[0].open=false;groups()[1].open=true;
   container.querySelectorAll('.gvkit-backup-row details')[2].open=true;
   buttons()[5].click();await panel.refresh();
   assert.equal(groups()[0].open,false);assert.equal(groups()[1].open,true);
   assert.equal(saved.changes.length,2);
   bar()[0].click();assert.equal(buttons().length,4);
   bar()[1].click();await new Promise(r=>setTimeout(r,5));
   assert.equal(folder,'settings/gvkit/backup-requests');assert.equal(writes,1);
   panel=await open();assert.match(container.textContent,/等待后台回执/);
   view.receipts[req.id]='accepted';view.batches.push(req);
   for(const c of req.changes) Object.assign(items.find(x=>x.id===c.id),{choice:c.choice,pending:false});
   await panel.refresh();assert.equal(saved.changes.length,0);
   assert.match(container.textContent,/已登记 2 项，现有备份不变/);
   saved=null;await open();assert.match(container.textContent,/近期提交回执/);
   assert.match(container.textContent,/已选择，待启用/);assert.match(container.textContent,/暂不备份/);
   const search=container.querySelector('input');search.value='Example 1';search.dispatchEvent(new win.Event('input'));
   assert.equal(buttons().length,2);
   buttons()[0].click();bar()[0].click();bar()[1].click();await new Promise(r=>setTimeout(r,5));
   view.receipts[req.id]='conflict';items[1].rev='f'.repeat(32);
   await open();assert.match(container.textContent,/整批未登记/);assert.equal(bar()[1].disabled,true);
   assert.equal(saved.changes.length,1);
  } finally {win.happyDOM.abort();}
 }
});

test('正常迁移不催选，技术问题与可选补充分开，只有原意向确需复核才置顶',async()=>{
 const bundle=await build({entryPoints:['src/directorBackup.ts'],bundle:true,format:'esm',write:false});
 const {DirectorBackup}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
 const win=new Window({width:320,height:700});
 try{
  const host=win.document.createElement('div');win.document.body.append(host);
  const items=Array.from({length:91},(_,n)=>({id:n.toString(16).padStart(32,'0'),rev:'1'.repeat(32),choice:'',kind:n===90?'数据库':'项目',
   name:n===90?'记录库':'示例项目'+n,path:'/sample/'+n,scope:'工程原件',alert:n===90?'超过单库上限':'',
   group:n<40?'01-example':'',covered:n<40,limited:false,changed:n<10,pending:n<10||n>=40,reason:'',size:999,note:''}));
  const view={v:1,items,updated:Math.floor(Date.now()/1000),history:[],receipts:{}};
  let badge='',writes=0;
  const app={vault:{getFileByPath:p=>({path:p}),read:async()=>'<!-- gvkit-backup-scope -->\n'+JSON.stringify(view),
   create:async()=>{writes++;}}};
  const panel=new DirectorBackup(app,host,txt=>{badge=txt;});await panel.refresh();
  const group=k=>Array.from(host.querySelectorAll('details[data-group]')).find(g=>g.dataset.key===k);
  assert.match(badge,/无需重新选择.*需技术处理 1/);
  assert.equal(group('需你确认'),undefined);
  assert.equal(group('需技术处理').open,true);
  assert.match(group('需技术处理').textContent,/记录库.*超过单库上限/);
  assert.equal(group('需技术处理').querySelector('.gvkit-backup-row').children.length,1);
  assert.equal(group('已纳入周包范围').querySelectorAll('.gvkit-backup-row').length,40);
  assert.equal(group('可选补充').querySelectorAll('.gvkit-backup-row').length,50);
  assert.equal(group('可选补充').open,false);
  const q=host.querySelector('input');
  q.value='示例项目42';q.dispatchEvent(new win.Event('input'));
  assert.equal(group('可选补充').open,true);
  q.value='';q.dispatchEvent(new win.Event('input'));
  assert.equal(group('可选补充').open,false);
  Object.assign(items[0],{pending:true,choice:'skip',reviewNote:'发现了「定稿」。'});await panel.refresh();
  assert.match(badge,/需你确认 1/);
  assert.match(group('需你确认').textContent,/原选暂不备份.*发现了「定稿」/);
  Object.assign(items[0],{alert:'来源未找到'});await panel.refresh();
  assert.match(group('需技术处理').textContent,/已登记暂不备份/);
  assert.equal(group('需你确认'),undefined);
  assert.equal(group('需技术处理').querySelectorAll('button').length,0);
  Object.assign(items[42],{newImportant:true});await panel.refresh();
  assert.match(badge,/需你确认 1/);
  assert.match(group('需你确认').textContent,/示例项目42.*重要资料.*不选就维持现状/);
  assert.equal(group('需你确认').querySelectorAll('button').length,2);
  Object.assign(items[42],{newImportant:false,pending:false,choice:'include'});await panel.refresh();
  assert.equal(group('需你确认'),undefined);
  assert.match(group('已选择，待启用').textContent,/示例项目42/);
  assert.equal(writes,0);
 } finally {win.happyDOM.abort();}
});
