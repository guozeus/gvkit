import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { Window } from 'happy-dom';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const at=1798430000;
function item(id:string,props:any={}) { return {id,kind:'group',name:'PA 比赛测试 '+id,path:'/root/demo/'+id,bytes:2**30,category:'测试与复现',advice:'可归档',reason:'比赛测试时生成的截图、语音和验收记录。',impact:'移走后不能在本机复查原验收证据。',recover:'先异机归档并校验，再从归档恢复。',locked:false,focus:true,groupId:'',decision:'',decidedAt:0,delta:0,...props}; }
const state=(props:any={})=>({v:1,revision:'a'.repeat(32),updated:at,scanAt:at,attempt:at,total:80*2**30,free:6*2**30,threshold:100000000,level:'critical',error:'',items:[item('one'),item('two'),item('swap',{name:'系统交换空间',locked:true,focus:false,advice:'保护',kind:'file',path:'/swapfile'})],logs:[{at,text:'完成只读扫描'}],receipt:{request:'',status:'',message:''},...props});
const status=(d:any)=>'<!-- gvkit-director-space -->\n'+JSON.stringify(d)+'\n';
const blank='<!-- gvkit-director-space-control -->\n{}\n';

test('空间批量选择、等待回执、长期保留与撤回均只写固定控制文件',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'gvkit-space-')),win=new Window();
 try {
  await build({entryPoints:['src/directorSpace.ts'],outfile:join(dir,'space.mjs'),bundle:true,platform:'node',format:'esm'});
  const m=await import(pathToFileURL(join(dir,'space.mjs')).href);
  assert.deepEqual(m.parseSpace(status(state())),state());
  assert.throws(()=>m.parseSpace(status(state({items:[item('same'),item('same')]}))));
  assert.throws(()=>m.parseSpace(status(state({free:Infinity}))));
  assert.throws(()=>m.parseSpaceControl('unrelated note'));
  const files=new Map([[m.SPACE_PATH,status(state())],[m.SPACE_CONTROL_PATH,blank]]);
  const writes:string[]=[],disposers:(()=>void)[]=[];
  const app:any={vault:{getFileByPath:(path:string)=>files.has(path)?{path}:null,read:async(f:any)=>files.get(f.path),
   process:async(f:any,fn:any)=>{files.set(f.path,fn(files.get(f.path)));writes.push(f.path);},on:()=>({})}};
  const host:any={registerEvent(){},register(fn:()=>void){disposers.push(fn);}};
  const parent=win.document.createElement('div');
  const panel=new m.DirectorSpace(app,host,parent);
  panel.show(true);await panel.refresh();
  const click=(label:string,scope:any=panel.root)=>{
   const b=[...scope.querySelectorAll('button')].find((b:any)=>b.textContent===label) as HTMLButtonElement;
   assert.ok(b,'按钮存在 '+label);b.click();return b;
  };
  assert.match(panel.root.textContent,/剩余 6.00 GiB/);
  assert.equal(panel.root.querySelectorAll('article').length,2);
  assert.match(panel.root.textContent,/移走后不能在本机复查/);
  click('标记删除',panel.root.querySelector('[data-space-id="one"]'));
  click('长期保留',panel.root.querySelector('[data-space-id="two"]'));
  assert.equal(writes.length,0);
  assert.match(panel.root.textContent,/待保存 2 项/);
  click('保存这批选择');await new Promise(r=>setTimeout(r,10));
  assert.deepEqual(writes,[m.SPACE_CONTROL_PATH]);
  const control=m.parseSpaceControl(files.get(m.SPACE_CONTROL_PATH));
  assert.equal(control.action,'decide');
  assert.deepEqual(control.changes,[{id:'one',decision:'delete'},{id:'two',decision:'keep'}]);
  assert.match(panel.root.textContent,/等待开发机确认/);
  await assert.rejects(()=>m.requestSpace(app,state(),[{id:'one',decision:'delete'}]));
  await assert.rejects(()=>m.requestSpace(app,state(),[{id:'swap',decision:'delete'}]));
  files.set(m.SPACE_PATH,status(state({revision:'b'.repeat(32),items:[item('one',{decision:'delete',decidedAt:at}),item('two',{decision:'keep',decidedAt:at}),item('swap',{locked:true,focus:false,advice:'保护',kind:'file',path:'/swapfile'})],receipt:{request:control.request,status:'ok',message:'已保存 2 项，本次没有删除文件'}})));
  await panel.refresh();
  assert.equal(panel.root.querySelectorAll('article').length,0);
  assert.doesNotMatch(panel.root.textContent,/待保存 2 项/);
  click('已确认');assert.equal(panel.root.querySelectorAll('article').length,2);
  click('撤回决定',panel.root.querySelector('[data-space-id="two"]'));
  click('保存这批选择');await new Promise(r=>setTimeout(r,10));
  const undo=m.parseSpaceControl(files.get(m.SPACE_CONTROL_PATH));
  assert.deepEqual(undo.changes,[{id:'two',decision:''}]);
  assert.deepEqual(writes,[m.SPACE_CONTROL_PATH,m.SPACE_CONTROL_PATH]);
  click('大文件');
  const locked=panel.root.querySelector('[data-space-id="swap"]');
  assert.match(locked.textContent,/已保护/);
  assert.equal(locked.querySelectorAll('button').length,0);
  disposers.forEach(fn=>fn());
 } finally {win.happyDOM.abort();await rm(dir,{recursive:true,force:true});}
});

test('空间记录跨设备在途保护、恶意名称纯文本及六百项分页',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'gvkit-space-')),win=new Window();
 try {
  await build({entryPoints:['src/directorSpace.ts'],outfile:join(dir,'space.mjs'),bundle:true,platform:'node',format:'esm'});
  const m=await import(pathToFileURL(join(dir,'space.mjs')).href);
  const items=Array.from({length:635},(_,i)=>item('g'+i,{name:i===0?'<img src=x onerror=alert(1)>':'测试归档 '+i,bytes:10**9-i}));
  const d=state({items});
  const pending={v:1,revision:d.revision,request:'c'.repeat(32),action:'decide',changes:[{id:'g0',decision:'keep'}]};
  assert.equal(m.pendingSpace(pending,d),true);
  assert.equal(m.pendingSpace(pending,state({receipt:{request:pending.request,status:'',message:''}})),true);
  const files=new Map([[m.SPACE_PATH,status(d)],[m.SPACE_CONTROL_PATH,'<!-- gvkit-director-space-control -->\n'+JSON.stringify(pending)+'\n']]);
  const app:any={vault:{getFileByPath:(p:string)=>({path:p}),read:async(f:any)=>files.get(f.path),on:()=>({}),process:async()=>{throw Error('不应覆盖在途请求');}}};
  const panel=new m.DirectorSpace(app,{register(){},registerEvent(){}},win.document.createElement('div'));
  panel.show(true);await panel.refresh();
  assert.equal(panel.root.querySelectorAll('article').length,24);
  assert.equal(panel.root.querySelectorAll('img').length,0);
  assert.match(panel.root.textContent,/<img src=x/);
  const next=[...panel.root.querySelectorAll('button')].find((b:any)=>b.textContent==='下一页') as HTMLButtonElement;
  next.click();assert.equal(panel.root.querySelectorAll('article').length,24);
  const scan=[...panel.root.querySelectorAll('button')].find((b:any)=>b.textContent==='重新扫描') as HTMLButtonElement;
  assert.equal(scan.disabled,true);
  await assert.rejects(()=>m.requestSpace(app,d,[{id:'g2',decision:'delete'}]));
  files.set(m.SPACE_CONTROL_PATH,blank);
  await panel.refresh();
  const old=panel.root.textContent;
  files.set(m.SPACE_PATH,'broken');
  await panel.refresh();
  assert.match(panel.root.textContent,/读取出错/);
  assert.match(panel.root.textContent,/635 项/);
 } finally {win.happyDOM.abort();await rm(dir,{recursive:true,force:true});}
});
