import test from 'node:test';
import assert from 'node:assert/strict';
import { bundle, fixture, fields, md } from './helpers/arrangeV2Fixture.ts';
import { ArrangeTrace } from '../src/arrangeTrace.ts';

const m = await bundle();
test.after(async () => { await m.close(); delete (globalThis as any).window; });
const path = '安排/待执行/series.md';
const day = (n: number) => '2026-02-' + String(n).padStart(2,'0');
const completed = (n: number) => ({
 id:'instance-' + n, date:day(n), completed_at:day(n) + 'T01:02:03.000Z',
 title:'private title', body:'private text\n', parent:null, reward_points:1, reward_awarded:1
});
const clean = {
 gvid:'series', gvkit_arrange:true, title:'current', parent:null, date:day(8), completed_at:null,
 repeat:{unit:'day',interval:1,anchor:day(6)}, repeat_instance:'instance-8',
 repeat_history:[completed(4),completed(6),completed(7)], repeat_reopened:[]
};
const replay = {...clean, date:day(5), repeat_history:[completed(4),completed(4),completed(6),completed(7)]};
const backups = (x:any) => [...x.data].filter(([p])=>p.includes('/recovery/')).map(([,s])=>s);
function withHistory(x:any, versions:string[]) {
 x.app.internalPlugins={getEnabledPluginById:(id:string) => id==='file-recovery' ? {
  db:{transaction:()=>({store:{index:()=>({getAll:async()=>versions.map((data,ts)=>({path,ts,data}))})}})}
 } : null};
}

test('a late replay cannot put an already advanced series back, even after restart',async()=>{
 const x=fixture(m); x.put(path,md(clean)); const first=x.store(); await first.load();
 const trace = new ArrangeTrace(x.storage,'test','test','ios');
 const store=x.store(); store.trace=trace;
 const extra={title:'later title',parent:'later parent',reward_points:7,other:'keep'};
 const bad=md({...replay,...extra})+'new private body\n';
 x.put(path,bad); await store.refresh('vault_change');
 assert.equal(store.isolatedItems.size,0);
 assert.equal(store.items.find((i:any)=>i.id==='series').date,day(8));
 assert.equal(store.rewards.length,3);
 assert.equal(x.data.get(path),md({...clean,...extra})+'new private body\n');
 assert.deepEqual(backups(x),[bad]);
 await store.load(); assert.equal(backups(x).length,1);
 assert.equal(await store.complete('series',true),true);
 assert.equal(fields(x.data.get(path)!).date,day(9));
 assert.equal(await store.complete('instance-8',false),true);
 assert.equal(fields(x.data.get(path)!).date,day(8));
 assert.equal(await store.complete('series',true),true);
 assert.equal(fields(x.data.get(path)!).date,day(9));
 const log=trace.export();
 assert.ok(log.events.some(e=>e.event==='v2.repeat.repair.ok' && e.detail.readbackFingerprint===e.detail.candidateFingerprint));
 assert.ok(log.events.some(e=>e.event==='v2.repeat.write.ok' && e.detail.trigger==='undo' && e.detail.sourceFingerprint));
 assert.ok(log.events.some(e=>e.event==='v2.repeat.write.ok' && e.detail.trigger==='complete'));
 assert.doesNotMatch(JSON.stringify(log),/private|later title|instance-8|series\.md/);
});

test('another device can recover using the matching cycle from File Recovery without restoring old text',async()=>{
 const x=fixture(m); const body='newer body\n'; const bad=md(replay)+body;
 x.put(path,bad); withHistory(x,[md({...clean,repeat_instance:'older',date:day(3)}),md(clean)+'old body',bad]);
 const s=x.store(); await s.load();
 assert.equal(s.isolatedItems.size,0); assert.equal(x.data.get(path),md(clean)+body);
 assert.deepEqual(backups(x),[bad]);
});

test('no guessed scheduling, merging different edits, or overwriting a race',async()=>{
 for(const [bad,versions] of [
  [replay,[]],
  [replay,[md({...clean,repeat_instance:'different'})]],
  [replay,[md(clean),md({...clean,date:day(9)})]],
  [{...replay,repeat_history:[completed(4),{...completed(4),body:'new'},completed(6),completed(7)]},[md(clean)]],
  [{...replay,repeat:{...clean.repeat,anchor:day(5)}},[md(clean)]],
  [{...replay,repeat_reopened:[completed(5)]},[md(clean)]],
  [{...replay,date:day(12)},[md(clean)]],
 ] as const){
  const x=fixture(m);const raw=md(bad); x.put(path,raw); withHistory(x,[...versions]);
  const s=x.store();await s.load();assert.equal(x.data.get(path),raw);
  assert.equal(backups(x).length,0);assert.equal(s.isolatedItems.size,1);
 }
 const x=fixture(m);x.put(path,md(replay));withHistory(x,[md(clean)]);
 const original=x.vault.process, later=md({...clean,title:'later'})+'body';
 x.vault.process=async(f:any,fn:any)=>{if(f.path===path)x.put(path,later);return original(f,fn);};
 const s=x.store();await s.load();assert.equal(x.data.get(path),later);
 assert.equal(s.items.find((i:any)=>i.id==='series').title,'later');
});

test('manual moves, distinct instances on one day and real undos stay intact', async()=>{
 const x=fixture(m);x.put(path,md(clean)); const s=x.store();await s.load();
 await s.setDate('series',day(5));
 const rescheduled=x.data.get(path)!;await s.load();
 assert.equal(fields(rescheduled).date,day(5));assert.equal(x.data.get(path),rescheduled);
 const other=md({...clean,repeat_history:[completed(4),{...completed(4),id:'other'},completed(6),completed(7)]});
 x.put(path,other);await s.load();assert.equal(x.data.get(path),other);
 assert.equal(s.rewards.length,4);assert.equal(backups(x).length,0);
});
