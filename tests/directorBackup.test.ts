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
   assert.equal(win.getComputedStyle(bar()[0].parentElement).position,'sticky');
   buttons()[0].click(); groups()[0].open=false;groups()[1].open=true;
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
