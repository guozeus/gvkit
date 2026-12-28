import assert from 'node:assert/strict';
import test from 'node:test';
import { Window } from 'happy-dom';
import { WorldPanel, rank, link, isArchive, parseDigest } from '../src/world.ts';

const now = Date.now();
function item(i: number) {
	const lead = { title:'条目'+i, summary:'<img src=x>', detail:'', source:'来源', status:'报道', kind:'类别'+i,
		url:'javascript:alert(1)', at:now-i, score:10-i, interest:i!==5 };
	return { selected:true, surprise:i===5, lead, history:[lead], id:String(i).padStart(18,'a'), rev:String(i).padStart(18,'b'), change:'', at:lead.at };
}
const feed = { edition:2, checked:now, updated:now, errors:[], events:[1,2,3,4,5,6].map(item) };
const raw = '<!-- gvkit-world-v1 -->\n'+JSON.stringify(feed);
const prefs = { words:'', following:[], less:[], seen:[] };

test('seen revisions stay in history, corrections return, discovery clears a relevance threshold', () => {
	const d = parseDigest(raw);
	const row = d.events[0]!;
	const p = { ...prefs, seen:[row.rev] };
	assert.equal(rank(d,p,now).list.filter(x=>x.fresh).length,5);
	row.rev = 'c'.repeat(18); row.change = '更正';
	assert.equal(rank(d,p,now).list[0]!.e,row);
	assert.equal(rank(d,p,now).list[3]!.e,d.events[4]);
	d.events[4]!.lead.score=1;
	assert.equal(rank(d,p,now).discovery,undefined);
	assert.equal(rank(d,p,now+4*86400000).list.some(x=>x.fresh),false);
	assert.throws(()=>parseDigest(raw.slice(0,-1)));
	assert.equal(link('https://t.me/tnews365/1?next=bad'),'');
});

for (const width of [320, 768, 1280]) test('reading panel at '+width+' preserves editor, closes on pending read and recovers offline',async () => {
	const w = new Window({width});
	try {
		const doc=w.document;
		doc.body.innerHTML='<main><div class="view-header"><button></button></div><textarea>草稿</textarea></main>';
		const host=doc.querySelector('main')!, entry=doc.querySelector('button')!, editor=doc.querySelector('textarea')!;
		editor.scrollTop=72;
		let pending!: (s:string)=>void;
		let read=()=>new Promise<string>(resolve=>pending=resolve);
		let saved:any;
		const app={workspace:{getMostRecentLeaf:()=>({view:{containerEl:host}})},vault:{adapter:{read:()=>read()}},
			loadLocalStorage:()=>saved,saveLocalStorage:(_:string,v:any)=>saved=v};
		new WorldPanel(app as any,entry as any);
		entry.click(); entry.click(); pending(raw); await Promise.resolve();
		assert.equal(host.querySelector('section'),null);
		read=async()=>raw;
		entry.click(); await Promise.resolve();
		const panel=host.querySelector('section')!;
		assert.equal(panel.querySelectorAll('details').length,6);
		assert.equal(panel.querySelector('img,a'),null);
		const click=(s:string)=>Array.from(panel.querySelectorAll('button')).find(b=>b.textContent?.startsWith(s))!.click();
		click('追踪此事'); assert.equal(saved.following.length,1);
		click('减少此类'); assert.equal(saved.less.length,1);
		click('偏好'); panel.querySelector('input')!.value='条目6'; click('应用');
		assert.equal(saved.words,'条目6');
		entry.click(); assert.equal(host.querySelector('section'),null);
		assert.equal(editor.scrollTop,72); assert.equal(editor.value,'草稿');
		read=async()=>{throw Error()}; entry.click(); await Promise.resolve();
		assert.match(host.textContent!,/保留上次速览/);
		assert.ok(host.querySelector('details'));
	} finally { await w.happyDOM.close(); }
});

test('world accepts only selected editions and direct article links', () => {
	assert.throws(()=>parseDigest(raw.replace('"edition":2','"edition":1')), /等待精选/);
	assert.throws(()=>parseDigest(raw.replace('"selected":true','"selected":false')));
	const d=parseDigest(raw);
	d.events[4]!.surprise=false;
	assert.equal(rank(d,{...prefs,words:'其他'},now).discovery,undefined);
	assert.equal(link('https://t.me/tnews365/1'),'https://t.me/s/tnews365/1');
	for (const url of ['https://openai.com/index/sample/','https://huggingface.co/blog/sample/article','https://www.solidot.org/story?sid=1']) {
		assert.equal(link(url),url);
		assert.equal(link(url+'?next=bad'),'');
	}
	for (const url of ['https://openai.com@evil.invalid/index/a/','https://openai.com/index/../','https://openai.com/index/%2e%2e/','https://t.me/share/url']) assert.equal(link(url),'');
});

test('world distinguishes reporting, comparisons and archives', () => {
	assert.equal(isArchive('CDT'),false);
	assert.equal(isArchive('CDT·404维修站'),false);
	assert.equal(isArchive('CDT·404文库'),true);
	assert.equal(isArchive('自由微信 · 测试'),true);
	const page = 'https://www1.folha.uol.com.br/test/2001/01/example.shtml';
	assert.equal(link(page),page);
	assert.equal(link(page+'?redirect=1'),'');
});
