import assert from 'node:assert/strict';
import test from 'node:test';
import {loadSpace,controls} from './spaceFixture.ts';
import { Window } from 'happy-dom';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const at=1798430000;
function item(id:string,props:any={}) { return {id,kind:'group',name:'PA 比赛测试 '+id,path:'/examples/demo/'+id,bytes:2**30,category:'测试与复现',advice:'可归档',reason:'比赛测试时生成的截图、语音和验收记录。',impact:'移走后不能在本机复查原验收证据。',recover:'先异机归档并校验，再从归档恢复。',locked:false,focus:true,groupId:'',decision:'',decidedAt:0,delta:0,...props}; }
const state=(props:any={})=>({v:1,revision:'a'.repeat(32),updated:at,scanAt:at,attempt:at,total:80*2**30,free:6*2**30,threshold:100000000,level:'critical',error:'',items:[item('one'),item('two'),item('swap',{name:'系统交换空间',locked:true,focus:false,advice:'保护',kind:'file',path:'/swapfile'})],logs:[{at,text:'完成只读扫描'}],receipt:{request:'',status:'',message:''},...props});
const status=(d:any)=>'<!-- gvkit-director-space -->\n'+JSON.stringify(d)+'\n';
const blank='<!-- gvkit-director-space-control -->\n{}\n';

test('空间批量选择、等待回执、长期保留与撤回均只写固定控制文件',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'gvkit-space-')),win=new Window();
 try {
  const m=await loadSpace(dir);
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
  const {click,open,choose}=controls(panel);
  assert.match(panel.root.textContent,/剩余 6.00 GiB/);
  assert.equal(panel.root.querySelectorAll('.gvkit-space-list .gvkit-space-row').length,2);
  assert.doesNotMatch(panel.root.textContent,/移走后不能在本机复查/);
  open('one');assert.match(panel.root.textContent,/移走后不能在本机复查/);
  click('标记删除');open('two');click('长期保留');
  assert.equal(writes.length,0);
  assert.match(panel.root.textContent,/删 1留 1/);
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
  assert.equal(panel.root.querySelectorAll('.gvkit-space-list .gvkit-space-row').length,0);
  assert.doesNotMatch(panel.root.textContent,/删 1留 1/);
  choose('已选与已确认');assert.equal(panel.root.querySelectorAll('.gvkit-space-list .gvkit-space-row').length,2);
  open('two');click('撤回决定');
  click('保存这批选择');await new Promise(r=>setTimeout(r,10));
  const undo=m.parseSpaceControl(files.get(m.SPACE_CONTROL_PATH));
  assert.deepEqual(undo.changes,[{id:'two',decision:''}]);
  assert.deepEqual(writes,[m.SPACE_CONTROL_PATH,m.SPACE_CONTROL_PATH]);
  choose('待处理');choose('大文件');open('swap');
  assert.match(panel.root.textContent,/已保护/);
  assert.equal(panel.root.querySelectorAll('.gvkit-space-actions [data-mark]').length,0);
  disposers.forEach(fn=>fn());
 } finally {win.happyDOM.abort();await rm(dir,{recursive:true,force:true});}
});

test('空间记录跨设备在途保护、恶意名称纯文本及六百项分页',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'gvkit-space-')),win=new Window();
 try {
  const m=await loadSpace(dir);
  const items=Array.from({length:635},(_,i)=>item('g'+i,{name:i===0?'<img src=x onerror=alert(1)>':'测试归档 '+i,bytes:10**9-i}));
  const d=state({items});
  const pending={v:1,revision:d.revision,request:'c'.repeat(32),action:'decide',changes:[{id:'g0',decision:'keep'}]};
  assert.equal(m.pendingSpace(pending,d),true);
  assert.equal(m.pendingSpace(pending,state({receipt:{request:pending.request,status:'',message:''}})),true);
  const files=new Map([[m.SPACE_PATH,status(d)],[m.SPACE_CONTROL_PATH,'<!-- gvkit-director-space-control -->\n'+JSON.stringify(pending)+'\n']]);
  const app:any={vault:{getFileByPath:(p:string)=>({path:p}),read:async(f:any)=>files.get(f.path),on:()=>({}),process:async()=>{throw Error('不应覆盖在途请求');}}};
  const panel=new m.DirectorSpace(app,{register(){},registerEvent(){}},win.document.createElement('div'));
  panel.show(true);await panel.refresh();
  assert.equal(panel.root.querySelectorAll('.gvkit-space-list .gvkit-space-row').length,24);
  assert.equal(panel.root.querySelectorAll('img').length,0);
  assert.match(panel.root.textContent,/<img src=x/);
  const {click,menu}=controls(panel);
  click('下一页');assert.equal(panel.root.querySelectorAll('.gvkit-space-list .gvkit-space-row').length,24);
  const scan=menu('重新扫描',true);
  assert.equal(scan.disabled,true);
  await assert.rejects(()=>m.requestSpace(app,d,[{id:'g2',decision:'delete'}]));
  files.set(m.SPACE_CONTROL_PATH,blank);
  await panel.refresh();
  files.set(m.SPACE_PATH,'broken');
  await panel.refresh();
  assert.match(panel.root.textContent,/读取出错/);
  assert.match(panel.root.textContent,/635 项/);
 } finally {win.happyDOM.abort();await rm(dir,{recursive:true,force:true});}
});

async function fixture(t:any,items:any[],pages:any[]=[]){
 const dir=await mkdtemp(join(tmpdir(),'gvkit-space-view-')),win=new Window();
 t.after(async()=>{win.happyDOM.abort();await rm(dir,{recursive:true,force:true});});
 const m=await loadSpace(dir);
 const d=state({items,pages,level:'normal',brief:true,unified:true,temporary:true,profile:'gpt-6.3-astra-xhigh',
  dataDisk:{path:'/drive',online:true,free:2**30,total:2**31},coverage:{dirs:20,files:41,errors:0},
  batch:{active:false,total:0,done:0,deleted:0,kept:0,parked:0,cleared:0,question:0,issues:[]}});
 let control=blank;
 const writes:any[]=[];
 const app={vault:{getFileByPath:(path:string)=>({path}),on:()=>({}),
  read:async(f:any)=>f.path===m.SPACE_PATH?status(d):control,
  process:async(f:any,fn:any)=>{
   assert.equal(f.path,m.SPACE_CONTROL_PATH);
   control=fn(control);writes.push(m.parseSpaceControl(control));
  }}};
 const containerEl=win.document.body;
 containerEl.innerHTML='<header><button class="gvkit-sync-status" data-state="synced"></button></header><div class="gvkit-arrange"><details class="gvkit-director-weekly"><summary>备份管理</summary><details open><summary>周备份</summary></details><input value="作品"></details></div>';
 const parent=containerEl.querySelector('.gvkit-arrange')!;
 const panel=new m.DirectorSpace(app,{containerEl,register(){},registerEvent(){}},parent);
 panel.show(true);await panel.refresh();
 const receipt=async(message='',result='ok')=>{
  d.receipt={request:writes.at(-1).request,status:result,message};
  await panel.refresh();
 };
 return {d,m,app,writes,panel,root:panel.root,containerEl,receipt,...controls(panel)};
}
const tick=()=>new Promise(r=>setTimeout(r,10));
const entry=(id:string,props:any={})=>item(id,{name:'画面记录',kept:'代码仍在。',reason:'验收留存的录像。',impact:'录像将永久消失。代码仍在。',canPark:true,...props});
const folder=(id:string,path:string,entries:any[],props:any={})=>({id,path,entries,start:0,total:entries.length,size:2**30,skipped:0,parent:'',...props});

test('已暂存、树与大目录共用登记身份，原位置新内容和同源另一批均独立',async t=>{
 const a=entry('batch-a',{original:'/work/old',project:'灯塔',path:'/drive/held/a',heldAt:at,disk:'data',focus:false,canPark:false});
 const b={...a,id:'batch-b',path:'/drive/held/b',heldAt:at+1};
 const alias={...a,id:'dir-a',kind:'dir',selectionId:a.id};
 const other=entry('new',{path:a.original,kind:'dir',disk:'data'});
 const pages=[folder('home','/',[]),folder('drive','/drive',[[alias.id,'a','dir',a.bytes],[other.id,'old','dir',a.bytes]]),
  folder(alias.id,a.path,[['link','链接','link',0]],{parent:'drive'})];
 const {m,app,d,root,click,open,choose,menu,query,writes}=await fixture(t,[a,b,alias,other],pages);
 assert.match(menu('已暂存').title,/\(2\)/);
 choose('已暂存');choose('数据盘');click('搜索空间项目');query('灯塔');
 const list=root.querySelector('.gvkit-space-list');
 assert.equal(list.children.length,2);
 open(a.id);
 assert.deepEqual([...root.querySelectorAll('.gvkit-space-content p')].map(x=>x.textContent),[a.reason,a.impact]);
 click('核实后永久删除');click('关闭搜索');choose('大目录');
 assert.equal(list.querySelector('[data-space-id="batch-a"]').dataset.mark,'delete');
 assert.equal(list.querySelector('[data-space-id="new"]'),null);
 choose('全部目录');
 assert.equal(list.querySelector('[data-entry-id="dir-a"]').dataset.spaceId,a.id);
 assert.equal(list.querySelector('[data-entry-id="new"]').dataset.mark,undefined);
 open(a.id);click('撤销标记：核实后永久删除');click('在目录中展开');
 open('link');assert.match(root.textContent,/这是链接/);click('返回上级');
 assert.equal(writes.length,0);
 await assert.rejects(m.requestSpace(app,d,{action:'restore',id:alias.id}));
 await assert.rejects(m.requestSpace(app,d,{action:'restore',id:other.id}));
 await assert.rejects(m.requestSpace(app,d,[{id:alias.id,decision:'delete'}]));
 open(a.id);click('放回原处，不覆盖新文件');await tick();
 assert.deepEqual(writes.map(x=>[x.action,x.id]),[['restore',a.id]]);
});

test('部分用途、整目录、缺少规范项、长期保留与旧删除意向不串批',async t=>{
 const group=entry('group-set',{partial:true,path:'/work（不含另列子用途）',name:'另列以外',locked:true,focus:false});
 const dir=entry('dir-set',{kind:'dir',path:'/work',disk:'data',name:'整套画面'});
 const child=entry('child',{path:'/work/child',disk:'data'});
 const keep=entry('saved',{decision:'keep',locked:true,focus:false});
 const old=entry('old',{decision:'delete',focus:false});
 const broken=entry('broken',{kind:'dir',selectionId:'missing'});
 const home=folder('home','/',[[dir.id,'work','dir',dir.bytes],[broken.id,'unavailable','dir',1]]);
 const {panel,root,click,open,choose,writes,d}=await fixture(t,[group,dir,child,keep,old,broken],[home]);
 choose('全部目录');open(broken.id);
 assert.match(root.textContent,/缺少对应范围/);assert.equal(root.querySelectorAll('.gvkit-space-actions [data-mark]').length,0);
 open(dir.id);assert.match(root.querySelector('.gvkit-space-title').textContent,/整套画面/);
 click('移入暂存');choose('待处理');open(child.id);click('核实后永久删除');
 assert.match(root.textContent,/范围重叠/);
 choose('按用途');open(group.id);assert.match(root.textContent,/不可标记/);
 assert.equal(root.querySelectorAll('.gvkit-space-actions [data-mark]').length,0);
 choose('默认范围');choose('已选与已确认');open(keep.id);
 assert.deepEqual([...root.querySelectorAll('.gvkit-space-actions [data-mark]')].map(x=>x.dataset.mark),['clear']);
 open(old.id);assert.match(root.textContent,/尚未删除/);
 click('查看本批范围和影响');assert.equal(root.querySelectorAll('.gvkit-space-detail .gvkit-space-row').length,1);
 click('统一提交');await tick();
 assert.deepEqual(writes[0].changes,[{id:dir.id,decision:'park'}]);
 d.receipt={request:writes[0].request,status:'rejected',message:'内容已有变化'};
 d.scanAt++;await panel.refresh();
 assert.match(root.textContent,/移除/);assert.equal(root.querySelector('.gvkit-space-staging').childElementCount,0);
});

test('真实层级的同步状态和折叠项独立，断开、拒绝、明确重试、等待中只读核对',async t=>{
 const {panel,root,containerEl,click,open,query,writes,receipt}=await fixture(t,[entry('foo')]);
 const weekly=containerEl.querySelector<HTMLDetailsElement>('.gvkit-director-weekly')!;
 const sync=containerEl.querySelector<HTMLElement>('.gvkit-sync-status')!;
 weekly.open=true;await tick();root.open=true;await tick();
 assert.equal(weekly.open,false);
 click('搜索空间项目');query('录像');open('foo');click('核实后永久删除');
 weekly.open=true;await tick();assert.equal(root.open,false);
 assert.equal(weekly.querySelector('input')!.value,'作品');assert.equal(weekly.querySelector('details')!.open,true);
 root.open=true;await tick();assert.equal(root.querySelector('input').value,'录像');
 sync.dataset.state='disconnected';click('确认提交（删1）');
 assert.match(root.textContent,/同步未连接，本批选择已保留/);assert.equal(writes.length,0);
 sync.dataset.state='synced';click('确认提交（删1）');await tick();
 assert.equal(writes.length,1);
 panel.requestAt=Date.now()-91000;await panel.refresh();
 assert.match(root.textContent,/回执尚未同步/);
 click('重新读取');await tick();assert.equal(writes.length,1);
 await receipt('请稍后重试','rejected');
 assert.match(root.textContent,/请稍后重试/);click('确认提交（删1）');await tick();
 assert.equal(writes.length,2);assert.notEqual(writes[0].request,writes[1].request);
 assert.deepEqual(writes[1].changes,writes[0].changes);
 await receipt('已接收');assert.equal(root.querySelector('.gvkit-space-staging').childElementCount,0);
});

test('搜索、分页与回退保留位置，按需读取仅更新对应详情',async t=>{
 const entries=Array.from({length:128},(_,i)=>['dir-'+i,'目录'+i,'dir',512]);
 const home=folder('home','/',entries,{total:130});
 const tail=folder('home','/',[['last','目录末项','dir',1],['small','小文件','file',90]],{start:128,total:130});
 const sub=folder('last','/last',[['tiny','小项','file',4],['link','另一个入口','link',0]],{parent:'home'});
 const {d,root,click,open,choose,query,receipt,writes}=await fixture(t,[],[home]);
 const list=root.querySelector('.gvkit-space-list');
 choose('全部目录');click('下一页');list.scrollTop=93;
 click('搜索空间项目');query('目录3');click('关闭搜索');
 assert.equal(list.scrollTop,93);assert.match(list.textContent,/目录24/);
 click('下一批');await tick();
 assert.deepEqual([writes[0].action,writes[0].id,writes[0].offset],['browse','home',128]);
 d.pages=[home,tail];await receipt('已读取');
 click('搜索空间项目');query('末项');list.scrollTop=7;
 click('进入目录：目录末项');await tick();
 assert.equal(writes[1].id,'last');d.pages=[home,sub];await receipt();
 open('tiny');await tick();assert.match(root.textContent,/正在读取这项说明/);
 assert.deepEqual([writes[2].action,writes[2].child],['inspect','tiny']);
 open('link');d.items.push(entry('tiny',{kind:'file',focus:false}));await receipt();
 assert.match(root.textContent,/这是链接/);open('tiny');assert.match(root.textContent,/验收留存的录像/);
 click('返回上级');await tick();
 assert.deepEqual([writes[3].action,writes[3].id,writes[3].offset],['browse','home',128]);
 d.pages=[home,tail];await receipt();
 assert.equal(root.querySelector('input').value,'末项');assert.equal(list.scrollTop,7);
 assert.doesNotMatch(list.textContent,/小文件/);
});

test('统一批次最多 200 项且暂存最多 50 项，锁定项不能仅凭暂存标志加入',async t=>{
 const items=Array.from({length:201},(_,i)=>entry('sample-'+i));
 const {m,d,app,writes}=await fixture(t,[...items,entry('locked',{locked:true})]);
 const changes=items.map(({id},i)=>({id,decision:i<50?'park':'keep'}));
 await assert.rejects(m.requestSpace(app,d,changes));
 await assert.rejects(m.requestSpace(app,d,changes.slice(0,51).map(c=>({...c,decision:'park'}))));
 await assert.rejects(m.requestSpace(app,d,[{id:'locked',decision:'park'}]));
 assert.equal(writes.length,0);
 await m.requestSpace(app,d,changes.slice(0,200));
 assert.equal(writes[0].changes.length,200);
});
