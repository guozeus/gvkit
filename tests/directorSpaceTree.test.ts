import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {Window} from 'happy-dom';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

test('小目录和单项说明可直接展开。标记及复核不能触发删除，复核只对本人确认的那一项生效',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'space-tree-')),win=new Window();
 try{
  await build({entryPoints:['src/directorSpace.ts'],outfile:join(dir,'space.mjs'),bundle:true,platform:'node',format:'esm'});
  const m=await import(pathToFileURL(join(dir,'space.mjs')).href);
  const item={id:'dir-sample',name:'测试片段',kind:'dir',path:'/sample',category:'验收',reason:'旧的比赛测试批次',
    impact:'原始截图会消失。',kept:'定稿和玩家进度保留。',bytes:1024,advice:'可归档',recover:'需异机副本',locked:false,
    focus:false,decision:'delete',decidedAt:20,delta:0,groupId:''};
  const root={id:'dir-root',parent:'',path:'/',start:0,total:1,size:1024,skipped:0,entries:[['dir-sample','sample','dir',1024]]};
  const sub={...root,id:item.id,parent:root.id,path:item.path,entries:[['file-x','tiny.txt','file',77]]};
  const state:any={v:1,revision:'1'.repeat(32),updated:33,scanAt:22,attempt:20,total:2048,free:1024,threshold:100000000,level:'low',
   error:'',logs:[],receipt:{request:'',status:'',message:''},items:[item],pages:[root,sub],coverage:{dirs:2,files:1,errors:0},
   profile:'gpt-6.3-astra-xhigh',review:{}};
  let control='<!-- gvkit-director-space-control -->\n{}\n';
  const requests:any[]=[];
  const app:any={vault:{getFileByPath:(path:string)=>({path}),on:()=>({}),read:async(f:any)=>f.path===m.SPACE_PATH?
   '<!-- gvkit-director-space -->\n'+JSON.stringify(state)+'\n':control,process:async(f:any,fn:any)=>{
    assert.equal(f.path,m.SPACE_CONTROL_PATH);control=fn(control);requests.push(m.parseSpaceControl(control));}}};
  const panel=new m.DirectorSpace(app,{register(){},registerEvent(){}},win.document.createElement('div'));
  const click=(label:string)=>{const el=[...panel.root.querySelectorAll('button')].find((b:any)=>b.textContent===label);assert.ok(el,label);el.click();};
  panel.show(true);await panel.refresh();
  state.dataDisk={online:true,path:'/data',total:8192,free:4096};
  state.pages.push({...root,id:'dir-data',path:'/data',entries:[['file-new','new.png','file',32]]});
  await panel.refresh();
  assert.match(panel.root.textContent,/系统盘剩余.*数据盘剩余/);
  click('全部目录');click('数据盘');assert.match(panel.root.textContent,/new.png/);
  click('系统盘');assert.doesNotMatch(panel.root.textContent,/new.png/);
  assert.equal(requests.length,0);
  state.dataDisk={online:false,path:'/data',total:0,free:0};
  state.pages.pop();await panel.refresh();
  assert.match(panel.root.textContent,/数据盘未就绪/);
  assert.throws(()=>m.parseSpace('<!-- gvkit-director-space -->\n'+JSON.stringify({...state,dataDisk:{...state.dataDisk,free:1}})+'\n'),/数据盘/);
  delete state.dataDisk;await panel.refresh();
  click('展开');assert.match(panel.root.textContent,/tiny.txt/);assert.match(panel.root.textContent,/77 B/);
  click('返回上级');click('查看影响');
  assert.match(panel.root.textContent,/会消失.*原始截图/);assert.match(panel.root.textContent,/会保留.*定稿和玩家进度/);
  assert.equal(requests.length,0);
  click('已确认');click('请 GPT-6.3 极高复核');await new Promise(r=>setTimeout(r,10));
  assert.equal(requests.length,1);assert.equal(requests[0].action,'review');
  const ticket='e'.repeat(32);
  state.review={id:item.id,ticket,profile:state.profile,at:35,expires:Math.ceil(Date.now()/1000)+60,allow:true,reason:'核实通过',files:1,bytes:1024};
  state.receipt={request:requests[0].request,status:'ok',message:'已核对'};
  await panel.refresh();
  await assert.rejects(m.requestSpace(app,state,{action:'erase',id:item.id,ticket:'f'.repeat(32)}));
  click('删除已复核内容…');click('取消');assert.equal(requests.length,1);
  click('删除已复核内容…');click('确认永久删除');await new Promise(r=>setTimeout(r,10));
  assert.deepEqual(requests.map(r=>r.action),['review','erase']);assert.equal(requests[1].ticket,ticket);
  assert.equal(requests[1].id,item.id);assert.equal(requests[1].path,undefined);
  state.receipt={request:requests[1].request,status:'ok',message:'已清理'};
  state.temporary=true;state.review={};state.items=[{...item,id:'group-sample',kind:'group',decision:'',decidedAt:0,focus:true,canPark:true}];
  await panel.refresh();click('优先处理');click('标记移入临时目录');assert.equal(requests.length,2);
  click('移入临时目录');await new Promise(r=>setTimeout(r,10));
  assert.equal(requests[2].action,'park');assert.deepEqual(requests[2].ids,['group-sample']);
  state.receipt={request:requests[2].request,status:'ok',message:'已移动'};
  state.items=[{...state.items[0],id:'group-hold',heldAt:100,project:'trial',original:'/sample',path:'/tempfordel/sample',canPark:false,focus:false}];
  await panel.refresh();assert.match(panel.root.textContent,/原位置/);click('放回原处');await new Promise(r=>setTimeout(r,10));
  assert.equal(requests[3].action,'restore');assert.equal(requests[3].id,'group-hold');
 } finally {win.happyDOM.abort();await rm(dir,{recursive:true,force:true});}
});

test('统一提交一次包含永久删除与暂存，只有疑点需要查看',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'space-tree-')),win=new Window();
 try{
  await build({entryPoints:['src/directorSpace.ts'],outfile:join(dir,'space.mjs'),bundle:true,platform:'node',format:'esm'});
  const m=await import(pathToFileURL(join(dir,'space.mjs')).href);
  const item={id:'dir-sample',name:'测试片段',kind:'dir',path:'/sample',category:'验收',reason:'旧的比赛测试批次',
    impact:'原始截图会消失。',kept:'定稿和玩家进度保留。',bytes:1024,advice:'可归档',recover:'需异机副本',locked:false,
    focus:false,decision:'delete',decidedAt:20,delta:0,groupId:''};
  const root={id:'dir-root',parent:'',path:'/',start:0,total:1,size:1024,skipped:0,entries:[['dir-sample','sample','dir',1024]]};
  const sub={...root,id:item.id,parent:root.id,path:item.path,entries:[['file-x','tiny.txt','file',77]]};
  const state:any={v:1,revision:'1'.repeat(32),updated:33,scanAt:22,attempt:20,total:2048,free:1024,threshold:100000000,level:'low',
   error:'',logs:[],receipt:{request:'',status:'',message:''},items:[item],pages:[root,sub],coverage:{dirs:2,files:1,errors:0},
   profile:'gpt-6.3-astra-xhigh',review:{}};
  let control='<!-- gvkit-director-space-control -->\n{}\n';
  const requests:any[]=[];
  const app:any={vault:{getFileByPath:(path:string)=>({path}),on:()=>({}),read:async(f:any)=>f.path===m.SPACE_PATH?
   '<!-- gvkit-director-space -->\n'+JSON.stringify(state)+'\n':control,process:async(f:any,fn:any)=>{
    assert.equal(f.path,m.SPACE_CONTROL_PATH);control=fn(control);requests.push(m.parseSpaceControl(control));}}};
  const panel=new m.DirectorSpace(app,{register(){},registerEvent(){}},win.document.createElement('div'));
  const click=(label:string)=>{const el=[...panel.root.querySelectorAll('button')].find((b:any)=>b.textContent===label);assert.ok(el,label);el.click();};
  panel.show(true);await panel.refresh();
  const batch={active:false,total:0,done:0,deleted:0,parked:0,kept:0,cleared:0,question:0,issues:[]};
  const mark={...item,kind:'group',focus:true,decision:'',decidedAt:0};
  Object.assign(state,{unified:true,temporary:true,batch,items:[mark,{...mark,id:'group-trial',name:'试验材料',path:'/trial',canPark:true,bytes:512}]});
  await panel.refresh();
  click('标记删除');click('标记移入待删除临时目录');
  assert.equal(requests.length,0);
  assert.match(panel.root.textContent,/核实后永久删除 1 项.*移入待删除临时目录 1 项/);
  assert.doesNotMatch(panel.root.textContent,/保存标记，去复核|确认永久删除|由你确认/);
  click('统一提交');await new Promise(r=>setTimeout(r,15));
  assert.equal(requests.length,1);
  assert.equal(requests[0].action,'submit');
  assert.deepEqual(requests[0].changes,[{id:mark.id,decision:'delete'},{id:'group-trial',decision:'park'}]);
  state.batch={...batch,active:true,total:2};
  state.receipt={request:requests[0].request,status:'ok',message:'开发机正在逐项处理'};
  await panel.refresh();
  assert.equal(m.pendingSpace(requests[0],state),true);
  assert.match(panel.root.textContent,/关闭面板/);
  assert.doesNotMatch(panel.root.textContent,/查看本批范围/);
  await assert.rejects(m.requestSpace(app,state,[{id:mark.id,decision:'delete'}]));
  state.batch={...batch,total:2,done:2,parked:1,question:1,issues:[{id:mark.id,name:mark.name,reason:'定稿是否独立待核实'}]};
  await panel.refresh();
  assert.equal(m.pendingSpace(requests[0],state),false);
  assert.match(panel.root.textContent,/已暂存 1 项/);
  assert.match(panel.root.textContent,/定稿是否独立待核实/);
  click('查看这一项');
  assert.match(panel.root.textContent,/会保留.*定稿和玩家进度/);
  assert.equal(requests.length,1);
  click('标记删除');
  state.items[0]={...mark,kept:'保留范围有变'};
  await panel.refresh();
  assert.match(panel.root.textContent,/已从本批移除/);
  assert.equal(requests.length,1);
 } finally {win.happyDOM.abort();await rm(dir,{recursive:true,force:true});}
});
