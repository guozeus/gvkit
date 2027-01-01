import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { Window } from 'happy-dom';
import { mkdtemp, readFile, writeFile, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

// Real view + Store, disk-backed test Vault. No user information is accessed.
const shim = `
export class ItemView {
 constructor(leaf) { Object.assign(this, leaf); this.disposers=[]; this.moreButton={setMenuVersion(){}}; }
 onPaneMenu(menu, source) { menu.addItem(item => item.setTitle('host-' + source)); }
 register(fn) { this.disposers.push(fn); } registerEvent(ref) { this.register(()=>ref.off?.()); }
 // Keep this long disk/UI fixture independent of the wall-clock minute repaint.
 registerInterval(id) { window.clearInterval(id); }
 registerDomEvent(el,type,fn,options) { el.addEventListener(type,fn,options); this.register(()=>el.removeEventListener(type,fn,options)); }
}
export const Platform={isMobileApp:true,isIosApp:false,isTablet:false};
export class Scope {
 constructor(parent) { this.parent=parent;this.handlers=[]; }
 register(modifiers,key,func) { const handler={modifiers,key,func};this.handlers.push(handler);return handler; }
}
export class Modal {
 constructor() { this.contentEl=document.createElement('div'); }
 setTitle(title) { this.title=title; } open() { window.lastModal=this;document.body.append(this.contentEl); if(this.contentEl.classList.contains('gvkit-arrange-date-menu')) window.dateMenus=(window.dateMenus??0)+1; } close() { this.contentEl.remove(); this.onClose?.(); }
}
export class Menu {
 constructor(){this.entries=[];window.lastMenu=this;}
 addItem(fn){const entry={setTitle(v){this.title=v;return this},setIcon(){return this},setDisabled(v){this.disabled=v;return this},onClick(fn){this.click=fn;return this}};fn(entry);this.entries.push(entry);return this;}
 showAtMouseEvent(event){(window.menus??=[]).push({entries:this.entries,x:event.clientX,y:event.clientY,type:event.constructor.name});}
 showAtPosition(position){(window.menus??=[]).push({entries:this.entries,...position});}
} export class Setting {
 constructor(el){this.el=el;this.controlEl=el;}
 setDesc(desc){this.desc=desc;return this;}
 setName(name){this.name=name;return this;}
 addToggle(fn){const t={setValue(value){this.value=value;return this},onChange(change){this.change=change;return this}};fn(t);(this.el.toggles??={})[this.name]=t;return this;}
 addButton(fn){const el=this.el.createEl('button'); const b={setButtonText(t){el.textContent=t;return this},setCta(){return this},onClick(f){el.onclick=f;return this}};fn(b);return this;}
}
export class Notice { constructor(message) { (window.notices ??= []).push(message); } }
export class TFile { constructor(path) { this.path=path;this.name=path.split('/').pop();this.extension=this.name.split('.').pop();this.stat={size:1};this.basename=this.name.slice(0,-3); } }
export class FileView {
 constructor(file) { this.file=file;this.leaf={view:this};this.containerEl=document.body.createDiv();this.contentEl=this.containerEl.createDiv('view-content'); }
 addAction(icon,label,action) { const button=this.containerEl.createEl('button',{attr:{'aria-label':label}});button.onclick=action;return button; }
}
export const loadPdfJs = async () => window.pdf;
export class TFolder {} export class Plugin {} export class WorkspaceLeaf {}
export const setIcon=(el,icon)=>{el.dataset.icon=icon};
export const MarkdownRenderer={render:async(app,text,el)=>{el.textContent=text}};
export const requestUrl = req => window.talkRequest(req); export function sanitizeHTMLToDom(html) { const el=document.createElement('template');el.innerHTML=html;return el.content; }
export function getFrontMatterInfo(s) { const end=s.indexOf('\\n---',4);return s.startsWith('---\\n')&&end>=0?{exists:true,frontmatter:s.slice(4,end),contentStart:end+5}:{exists:false,frontmatter:'',contentStart:0}; }
export const parseYaml=JSON.parse;
export const stringifyYaml=value=>JSON.stringify(value,null,2)+'\\n';
`;

test('inline edits persist to Markdown, switch safely, and retain drafts on invalid or failed saves', () => exerciseView(false));
test('director on iPad restores scope and recovers a delayed log', () => exerciseView(true, false, undefined, false, false, true));
for (const desktop of [false,true]) test(`director delegation and scoped navigation in an isolated Vault (desktop=${desktop})`,
    () => exerciseView(true, false, undefined, false, desktop));

test('item links navigate by identity and desktop width survives reopening', () => exerciseView(false, true));

for (const mobile of [true, false]) test(`header icon choices persist and keep menu access (mobile=${mobile})`, () => exerciseView(false, false, mobile));

test('note hashes stay visible until heading text is entered', () => exerciseView(false, false, undefined, true));

for (const desktop of [false, true]) test(`composer dismisses keyboard without submitting or losing the draft (desktop=${desktop})`,
	() => exerciseView(false, false, 'composer', false, desktop));

test('mobile note dismisses keyboard and saves without closing detail', () => exerciseView(false, false, 'dismiss'));
test('iPad note dismisses keyboard alongside discussion', () => exerciseView(false, false, 'dismiss', false, false, true));
test('desktop note blur saves without a mobile keyboard button', () => exerciseView(false, false, 'dismiss', false, true));

for (const device of ['mobile','iPad','desktop']) test(`item discussion keeps receipts, drafts, extraction and grants separate (${device})`,
	() => exerciseView(false, false, 'talk', false, device === 'desktop', device === 'iPad'));

for (const device of ['mobile','iPad','desktop']) test('file discussion opens independently and follows the file ('+device+')',
	() => exerciseView(false, false, 'files', false, device === 'desktop', device === 'iPad'));

test('mobile detail lifts before native scrolling', () => exerciseView(false, false, 'lift'));

async function exerciseView(director: boolean, itemLinks = false, headerMobile?: boolean | 'lift' | 'dismiss' | 'composer' | 'talk' | 'files', hashes = false, desktop = false, ipad = false) {
	const dir = await mkdtemp(join(tmpdir(), 'gvkit-detail-test-'));
	const window = new Window();
	const globals = new Map(['window', 'document', 'MouseEvent', 'navigator', 'MutationObserver', 'ResizeObserver', 'requestAnimationFrame', 'cancelAnimationFrame', 'Node', 'NodeFilter', 'Text', 'HTMLElement', 'getComputedStyle'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
	let view: any;
	try {
		Object.assign(globalThis, { window, document: window.document, MouseEvent: window.MouseEvent });
		for (const key of ['MutationObserver', 'ResizeObserver', 'Node', 'NodeFilter', 'Text', 'HTMLElement']) (globalThis as any)[key] = (window as any)[key];
		Object.assign(globalThis, { requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window), getComputedStyle: window.getComputedStyle.bind(window) });
		const copied: string[] = [];
		let copyFails = false;
		Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async (text: string) => {
			if (copyFails) throw Error('clipboard unavailable');
			copied.push(text);
		} } } });
		const proto: any = window.HTMLElement.prototype;
		proto.empty = function () { this.replaceChildren(); };
		proto.addClass = function (...names: string[]) { this.classList.add(...names); };
		proto.removeClass = function (...names: string[]) { this.classList.remove(...names); };
		proto.toggleClass = function (name: string, on: boolean) { this.classList.toggle(name, on); };
		proto.createEl = function (tag: string, options: any = {}) {
			if (typeof options === 'string') options = { cls: options };
			const el = window.document.createElement(tag);
			if (options.cls) el.className = options.cls;
			if (options.text) el.textContent = options.text;
			if (options.value !== undefined) (el as any).value = options.value;
			if (options.type) (el as any).type = options.type;
			for (const [key, value] of Object.entries(options.attr ?? {})) el.setAttribute(key, String(value));
			this.append(el); return el;
		};
		proto.createDiv = function (options: unknown) { return this.createEl('div', options); };
		proto.createSpan = function (options: unknown) { return this.createEl('span', options); };
		proto.scrollIntoView = () => {};
		await build({ stdin: { contents: `export {registerFileTalk} from './src/fileTalk';export {FileTalkIds, fileTalkSource} from './src/fileTalkSource';export {FileView} from 'obsidian';export {defaultMembers} from './src/arrangeMembers';export {ArrangeBodyEditor} from './src/arrangeBodyEditor';export {ArrangeView,registerArrange} from './src/arrangeView';export {registerSyncStatus} from './src/syncStatus';export {ArrangeDatePicker} from './src/arrangeDatePicker';export {ArrangeStore} from './src/arrangeStore';export {TFile,TFolder,Platform} from 'obsidian';`, resolveDir: process.cwd() }, bundle: true, platform: 'node', format: 'esm', outfile: join(dir, 'view.mjs'), plugins: [{ name: 'test-vault', setup(b) {
			b.onResolve({ filter: /^obsidian$/ }, () => ({ path: 'obsidian', namespace: 'shim' }));
			b.onLoad({ filter: /.*/, namespace: 'shim' }, () => ({ contents: shim, loader: 'js' }));
		} }] });
		const { registerFileTalk, FileTalkIds, fileTalkSource, FileView, defaultMembers, ArrangeBodyEditor, ArrangeView, registerArrange, registerSyncStatus, ArrangeDatePicker, ArrangeStore, TFile, TFolder, Platform: tabletPlatform } = await import(pathToFileURL(join(dir, 'view.mjs')).href);
		if (hashes) {
			const body = new ArrangeBodyEditor(window.document.body, '', '', {}, '', {}, () => {});
			try {
				for (const [part, visible] of [['#', '#'], ['#', '##'], [' ', '## '], ['标题', '标题']]) {
					body.editor.dispatch(body.editor.state.replaceSelection(part));
					assert.equal(body.editor.contentDOM.textContent, visible);
				}
				assert.equal(body.value, '## 标题');
				assert.ok(body.editor.contentDOM.querySelector('.gvkit-arrange-h2'));
			} finally { body.destroy(); }
			return;
		}
		const files = new Map<string, any>();
		for (const path of ['安排/待执行', '安排/已完成', '安排/历史', 'settings/gvkit']) files.set(path, new TFolder());
		const disk = (path: string) => join(dir, encodeURIComponent(path));
		let fail = false;
		let pause: (() => Promise<void>) | null = null;
		const vaultEvents = new Map<string, ((file: any) => void)[]>();
		const vault = {
			on: (name: string, callback: (file: any) => void) => {
				vaultEvents.set(name, [...vaultEvents.get(name) ?? [], callback]); return {};
			}, getMarkdownFiles: () => [...files.values()].filter(f => f instanceof TFile),
			getFileByPath: (path: string) => files.get(path), getAbstractFileByPath: (path: string) => files.get(path), read: (file: any) => readFile(disk(file.path), 'utf8'),
			createFolder: async (path: string) => { files.set(path, new TFolder()); },
			create: async (path: string, source: string) => { await writeFile(disk(path), source); const f = new TFile(path); files.set(path, f); return f; },
			process: async (file: any, change: (source: string) => string) => {
				if (fail) throw Error('模拟写入失败');
				if (pause) await pause();
				await writeFile(disk(file.path), change(await vault.read(file)));
			},
		};
		let active = true;
		const events = new Map<string, () => void>();
		const listeners = new Map<string, Set<() => void>>();
		const app = { vault, fileManager: { renameFile: async (file: any, path: string) => {
			await rename(disk(file.path), disk(path)); files.delete(file.path); file.path = path; files.set(path, file);
		} }, workspace: { onLayoutReady: (fn: () => void) => fn(), getActiveViewOfType: () => active ? view : null,
			on: (name: string, callback: () => void) => {
				const group = listeners.get(name) ?? new Set<() => void>(); listeners.set(name, group); group.add(callback);
				events.set(name, () => { for (const fn of group) fn(); }); return { off: () => group.delete(callback) };
			} } };
		const store = new ArrangeStore(app);
		if (ipad) {
			Object.assign(tabletPlatform, { isIosApp: true, isTablet: true });
			window.document.body.classList.add('is-ios','is-tablet','is-mobile');
		}
		if (headerMobile !== undefined) tabletPlatform.isMobileApp = Boolean(headerMobile);
		if (headerMobile === 'files') {
			if (desktop) tabletPlatform.isMobileApp = false;
			const wait = async (ok: () => boolean) => {
				for (let i=0; i<120 && !ok(); i++) await new Promise(resolve => setTimeout(resolve, 10));
				assert.ok(ok(),JSON.stringify((window as any).notices));
			};
			const id = '01927352-dcef-7696-9c34-5bb6c28937b6';
			const md = (body: string) => '---\n' + JSON.stringify({ gvid: id, private: 'hidden' }) + '\n---\n' + body;
			const a = await vault.create('left/fixture.md', md('original'));
			const b = await vault.create('right/fixture.md', md('copy'));
			const text = await vault.create('letter.txt', 'letter');
			const left = new FileView(a), right = new FileView(b);
			const host = left.containerEl;
			const find = (name: string, area = host) => area.querySelector('[aria-label="'+name+'"]');
			const open = (area = host) => find('文件讨论', area).click();
			const input = () => find('讨论内容');
			const ready = () => find('发送讨论')?.disabled === false;
			const type = (value: string, data = value.slice(-1)) => {
				input().focus(); input().value = value;
				input().setSelectionRange(value.length,value.length);
				input().dispatchEvent(new window.InputEvent('input',{ data, inputType:'insertText' }));
			};
			let key = '', cleanup!: () => void, unblock: (() => void) | undefined;
			let delay = true;
			const calls: any[] = [];
			const log = new Map<string, any[]>();
			const roster = [{id: 1, profile: 'first'}, {id: 3, profile: 'first'}];
			let revision = -1;
			Object.assign(app, {
				secretStorage: { getSecret: () => key, setSecret: (_: string, value: string) => key = value },
				loadLocalStorage: (k: string) => window.localStorage.getItem(k),
				saveLocalStorage: (k: string, value: string) => window.localStorage.setItem(k,value),
			});
			Object.assign(app.workspace, { iterateAllLeaves: (fn: Function) => [left,right].forEach(v => fn(v.leaf)) });
			Object.assign(vault, { readBinary: async (f: any) => new Uint8Array(await readFile(disk(f.path))).buffer });
			(window as any).talkRequest = async (req: any) => {
				const data = JSON.parse(req.body);
				assert.ok(key && req.headers.Authorization === 'Bearer ' + key);
				const method = req.url.split('/').pop();
				calls.push({method,data});
				if (delay && method === 'open') await new Promise<void>(r => unblock = r);
				const topic = data.file ?? data.item;
				if (!log.has(topic)) log.set(topic, []);
				const messages = log.get(topic)!;
				if (method === 'send') messages.push({ id: data.attempt, attempt: data.attempt, role:'user', text:data.text, mention:data.mention, quote:data.quote });
				return { status:200,json:{messages:[...messages],revision,members:structuredClone(roster),
					models:[{key:'first',label:'First'},{key:'next',label:'Next'}],history:[],busy:false,binding:''} };
			};
			registerFileTalk({ app,registerEvent() {},register(fn: () => void){ cleanup = fn; } },store);
			try {
				// The Arrange view/store has never been opened, loaded or initialized.
				open();
				assert.ok(host.textContent.includes('等待个人库同步'));
				assert.equal(key,'');
				assert.equal(calls.length,0);
				const active = await vault.create('settings/gvkit/arrange-v2/activation.md','fixture');
				for (const fn of vaultEvents.get('create') ?? []) fn(active);
				await wait(() => !!unblock);
				assert.equal(calls[0].data.file,id);
				assert.equal(await vault.read(a),md('original'));
				assert.equal(calls[0].data.fileContext,undefined);
				type('@');
				assert.ok(!host.querySelector('.gvkit-mention-list'));
				unblock!();
				await wait(ready);
				assert.equal(host.querySelectorAll('.gvkit-mention-list button').length,2);
				for (const key of ['ArrowDown','Enter']) input().dispatchEvent(new window.KeyboardEvent('keydown',{ key,bubbles:true }));
				assert.equal(input().value,'');
				assert.match(host.querySelector('.gvkit-address').textContent,/@3号/);
				assert.ok(!find('关联会话') && !find('整理与交办'));
				assert.ok(!calls.some(c => c.method === 'send'));
				delay = false;
				const saved = 'Z'.repeat(24000) + '\n[[unrelated]]\nend';
				await writeFile(disk(a.path),md(saved));
				type('ask'); find('发送讨论').click();
				await wait(() => !!find('引用'));
				const sent = calls.at(-1).data;
				assert.equal(sent.file,id);
				assert.equal(sent.title,'fixture.md');
				assert.equal(sent.fileContext.text,saved);
				assert.doesNotMatch(JSON.stringify(sent), /hidden|left\/|original/);
				assert.equal(sent.mention.seat,3);
				assert.ok(!host.querySelector('.gvkit-address'));
				assert.match(host.querySelector('.gvkit-talk-author').textContent,/@3号/);
				find('引用').click();
				type('@');
				host.querySelectorAll('.gvkit-mention-list button')[1].click();
				type('draft');
				open(right.containerEl);
				await wait(() => !!find('1号讨论者',right.containerEl));
				assert.notEqual(calls.at(-1).data.file,id);
				assert.equal(find('讨论内容',right.containerEl).value,'');
				assert.ok(!find('引用',right.containerEl));
				left.file = text; events.get('file-open')!();
				assert.ok(!input());
				open(); await wait(ready);
				const textId = calls.at(-1).data.file;
				assert.notEqual(textId,id);
				assert.equal(input().value,'');
				type('from text'); find('发送讨论').click();
				await wait(() => !!find('引用'));
				assert.equal(calls.at(-1).data.fileContext.text,'letter');
				assert.equal(calls.at(-1).data.mention,undefined);
				const old = text.path;
				await app.fileManager.renameFile(text,'next/letter2.txt'); text.name='letter2.txt';
				for (const fn of vaultEvents.get('rename') ?? []) (fn as any)(text, old);
				const openOther = (file: any) => { left.file=file; events.get('file-open')!(); open(); };
				openOther(a); await wait(ready);
				assert.equal(input().value,'draft');
				assert.match(host.querySelector('.gvkit-address').textContent,/@3号/);
				assert.match(host.querySelector('.gvkit-talk-tray').textContent,/ask/);
				roster[1]!.profile = 'next'; revision--;
				find('刷新讨论').click();
				await wait(() => host.querySelector('.gvkit-address')?.textContent.includes('请重选'));
				find('发送讨论').click();
				assert.equal(input().value,'draft');
				host.querySelector('.gvkit-address').click();
				find('发送讨论').click();
				await wait(() => log.get(id)?.length === 2);
				assert.equal(calls.at(-1).data.mention,undefined);
				assert.deepEqual(calls.at(-1).data.quote,[sent.attempt]);
				openOther(text); await wait(ready);
				assert.equal(calls.at(-1).data.file,textId);
				assert.equal((await new FileTalkIds(vault).resolve(text)),textId);
				for (const value of ['@x','a@','blur','caret']) {
					delay=true; unblock=undefined;
					const temp = await vault.create(value+'.txt','fixture');
					openOther(temp); await wait(() => !!unblock);
					type(value === 'a@' ? 'a@' : '@');
					if (value==='@x') type(value);
					if (value==='blur') input().blur();
					if (value==='caret') input().setSelectionRange(0,0);
					unblock!(); await wait(ready);
					assert.ok(!host.querySelector('.gvkit-mention-list'));
				}
				delay=false;
				const ids = new FileTalkIds(vault);
				const source = async (file: any) => fileTalkSource(vault,store,ids,file,() => true);
				const item = await vault.create('安排/待执行/A.md','---\n'+JSON.stringify({title:'item',gvid:id,gvkit_arrange:true,repeat_instance:textId})+'\n---\nnote');
				const same = await source(item);
				assert.deepEqual(same.identity,{item:id,instance:textId});
				assert.deepEqual(await same.material(),{title:'item',itemNote:'note'});
				let destroyed = false;
				(window as any).pdf = { getDocument: () => ({ promise:Promise.resolve({numPages:2,
					getPage:async (n:number) => ({ getTextContent:async () => ({items:n===1?[{str:'first'}]:[]}) }) }),
					destroy:async () => destroyed=true }) };
				const pdf = await source(await vault.create('doc.pdf','data'));
				const partial = (await pdf.material()).fileContext;
				assert.ok(destroyed);
				assert.match(partial.notice,/1\/2/);
				assert.equal(partial.text,'first\n\n');
				const binary = await source(await vault.create('data.bin','\0'));
				assert.equal((await binary.material()).fileContext.kind,'name');
				assert.equal(await vault.read(a),md(saved));
			} finally { cleanup(); }
			assert.ok(!find('文件讨论') && !input());
			return;
		}
		if (director || itemLinks || headerMobile !== undefined) { await store.load(); await store.initialize(); }
		if (itemLinks || desktop) {
			tabletPlatform.isMobileApp = false;
			Object.assign(app, {
				loadLocalStorage: (key: string) => JSON.parse(window.localStorage.getItem(key) ?? 'null'),
				saveLocalStorage: (key: string, value: number) => window.localStorage.setItem(key, JSON.stringify(value)),
			});
		}
		assert.equal(store.state.rootItemStyle, 'background');
		await store.configure({ rootItemStyle: 'text' });
		const rootStyleReload = new ArrangeStore(app); await rootStyleReload.load();
		assert.equal(rootStyleReload.state.rootItemStyle, 'text');
		await store.configure({ rootItemStyle: 'background' });
		assert.equal(store.state.composerMaxRows, 6);
		assert.equal(store.state.bodyMinRows, 3);
		await store.configure({ composerMaxRows: 4, bodyMinRows: 2 });
		const settingsReload = new ArrangeStore(app); await settingsReload.load();
		assert.equal(settingsReload.state.composerMaxRows, 4);
		assert.equal(settingsReload.state.bodyMinRows, 2);
		await store.configure({ composerMaxRows: 6, bodyMinRows: 3 });
		const parent = await store.create('父事项', null);
		const first = await store.create('第一项完整标题', parent);
		const second = await store.create('第二项', null);
		const host = window.document.createElement('div'); window.document.body.append(host);
		host.innerHTML = '<div class="view-header"><button id="nav">导航</button><div class="view-header-title-container"><div class="view-header-title">自御安排</div></div><button id="native-more">宿主更多</button></div>';
		const hostHeader = host.querySelector<HTMLElement>('.view-header')!;
		hostHeader.getBoundingClientRect = () => ({ height: 44 } as any);
		Object.defineProperty(host.querySelector('.view-header-title-container'), 'clientWidth', { value: 600, configurable: true });
		const root = window.document.createElement('main'); host.append(root);
		view = new ArrangeView({ app, contentEl: root, containerEl: host }, store); await view.onOpen();
		if (headerMobile === 'talk') {
			const wait = async (ok: () => boolean) => {
				for (let i = 0; i < 150 && !ok(); i++) await new Promise(resolve => setTimeout(resolve, 10));
				assert.ok(ok(), JSON.stringify((window as any).notices));
			};
			const find = (label: string, el: any = root) => el.querySelector('[aria-label="' + label + '"]');
			const click = (label: string, el?: any) => find(label, el).click();
			const session = { title: 'A', targetId: 't1', project: 'fixture', model: 'M', effort: 'High', url: 'https://grealm.net/codex-console/?targetId=t1' };
			const messages: any[] = [];
			const calls: any[] = [];
			let release!: () => void;
			let savedKey = '', granted = true;
			let revision = 1, bound = true, signature = 'absent', blocked = false;
			const defaults = [{id:1,profile:'first'}];
			let defaultRevision = 1;
			const recovery = 'gvd_' + 'r'.repeat(43);
			const roster = [{id: 1, profile: 'first'}];
			const models = [{key: 'first', label: 'First'}, {key: 'second', label: 'Second'}];
			Object.assign(app, { loadLocalStorage: (key: string) => window.localStorage.getItem(key),
				saveLocalStorage: (key: string, v: string) => window.localStorage.setItem(key, v) });
			let drop = false;
			(app as any).secretStorage = { getSecret: () => savedKey, setSecret: (_id: string, key: string) => { savedKey = key; } };
			(window as any).talkRequest = async (options: any) => {
				const method = options.url.split('/').pop();
				const data = JSON.parse(options.body);
				calls.push({ method, data, url: options.url, auth: options.headers.Authorization });
				if (options.headers.Authorization !== 'Bearer ' + recovery && (!granted || !savedKey || options.headers.Authorization !== 'Bearer ' + savedKey)) return { status: 401, json: {} };
				if (method === 'projects') return { status: 200, json: { items: [{ project: session.project, title: 'A' }] } };
				if (method === 'sessions') return { status: 200, json: { items: [session] } };
				if (method === 'bind') {
					assert.equal(data.binding,signature);
					bound = !data.fresh;
					if (data.fresh) { signature = 'detached'; blocked = false; }
				}
				if (method === 'execution' || method === 'bind')
					return {status: 200, json: {blocked, controller: bound ? session : undefined, binding: signature, history: []}};
				if (method === 'defaults') {
					if (data.action) assert.equal(data.revision,defaultRevision++);
					if (data.action === 'add') defaults.push({id:2,profile:defaults[0]!.profile});
					if (data.action === 'select') defaults[data.seat-1]!.profile=data.profile;
					return { status: 200, json: { members: defaults.map(m => ({...m})), models, revision: defaultRevision } };
				}
				if (method === 'members') {
					if (data.action) assert.equal(data.revision, revision++);
					if (data.action === 'add') roster.push({id: 2,profile:roster[0]!.profile});
					if (data.action === 'remove') roster.pop();
					if (data.action === 'select') roster[data.seat-1]!.profile=data.profile;
				}
				if (method === 'send') {
					messages.push({ id: data.attempt, role: 'user', source: session.url, status: 'confirmed', ...data });
					if (drop) throw Error();
					await new Promise<void>(resolve => release = resolve);
				}
				return { status: 200, json: { blocked, controller: bound ? session : undefined, members: roster.map(m => ({...m})), models, revision, binding: signature, busy: false, messages: data.item === parent ? [...messages] : [] } };
			};
			const modal = () => (window as any).lastModal.contentEl;
			const bot = () => view.currentPane.actions.querySelector('.gvkit-delegation');
			const pointer = (target: any, name: string, options: object = {}) => {
				const event = new window.PointerEvent(name, { bubbles: true, cancelable: true, pointerId: 4,
					button: 0, pointerType: desktop ? 'mouse' : 'touch', isPrimary: true, ...options });
				target.dispatchEvent(event);
				return event;
			};
			const releaseHold = (target: any) => {
				assert.equal(target.dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true })),false);
				pointer(target,'pointerup');
				target.click();
				assert.equal(view.busy,false);
			};
			const hold = async (target = bot()) => {
				const start = calls.length;
				pointer(target,'pointerdown');
				await new Promise(resolve => setTimeout(resolve,800));
				assert.ok(!view.picker);
				await new Promise(resolve => setTimeout(resolve,250));
				assert.ok(view.picker);
				releaseHold(target);
				await wait(() => find('控制台会话链接',modal()));
				assert.equal(view.picker.title,'选择执行会话');
				assert.deepEqual(calls.slice(start).map(c => c.method),['execution']);
			};
			const short = async () => {
				const target = bot();
				pointer(target,'pointerdown'); pointer(target,'pointerup'); target.click();
				await wait(() => !view.busy);
				assert.ok(!view.picker);
			};
			const repeated = await store.create('周期',null,'2026-12-29',undefined,{unit:'day',interval:1,anchor:'2026-12-29'});
			await view.select(repeated);
			const instance = store.items.find((i:any) => i.id===repeated).repeatInstance;
			assert.ok(instance);
			const target = bot();
			for (const cancel of ['pointermove','pointercancel','pointerleave','dragstart','scroll','lostpointercapture','pointerdown']) {
				pointer(target,'pointerdown');
				pointer(target,cancel,{ clientX: 38, isPrimary: cancel !== 'pointerdown', pointerId: cancel==='pointerdown' ? 5 : 4 });
				pointer(target,'pointerup'); target.click();
				assert.equal(view.busy,false,cancel);
			}
			pointer(view.assignButton,'pointerdown');
			pointer(view.assignButton,'pointerup');
			assert.equal(calls.length,0);
			await hold();
			assert.equal(calls[0].data.item,repeated);
			assert.equal(calls[0].data.instance,instance);
			view.picker.close();
			assert.ok(!view.talk && !view.picker);
			assert.equal(calls.length,1);
			await short();
			assert.equal(store.items.find((i:any) => i.id===repeated).aiDelegated,true);
			await short();
			assert.ok(!store.items.find((i:any) => i.id===repeated).aiDelegated);
			assert.equal(calls.length,1);
			const cycle = store.items.find((i:any) => i.id===repeated);
			const fixture = root.createDiv();
			view.row(fixture,{ ...cycle, aiInherited:true, pausedBy:parent },'parent-children');
			assert.equal(fixture.querySelector('input.is-ai-delegated')?.getAttribute('aria-description'),'已暂停跟进');
			assert.ok(!view.assignButton.title.includes('长按 1 秒选择执行会话'));
			const paused = fixture.querySelector('.gvkit-delegation');
			assert.equal(paused?.getAttribute('aria-label'),'已暂停跟进');
			await hold(paused);
			view.picker.close();
			fixture.remove();
			view.currentPane.paintActions({...cycle, aiInherited:true});
			assert.equal(bot().getAttribute('aria-label'),'随上级交办');
			await hold();
			cycle.repeatInstance = 'next';
			find('控制台会话链接',modal()).value = session.url;
			click('只关联，不发送',modal());
			assert.ok(!view.picker);
			cycle.repeatInstance = instance;
			assert.deepEqual(calls.map(c => c.method),['execution','execution','execution']);
			await view.select(parent);
			const pane = view.currentPane;
			pane.body.value = 'note0';
			await pane.save();
			view.input.value = 'draft0';
			pane.scroll.scrollTop = 44;
			bound = false;
			// Leaving the editor can publish its autosave while the pointer is still down.
			const opening = hold();
			const saved = files.get(store.items.find((i:any) => i.id===parent).path);
			for (const notify of vaultEvents.get('modify') ?? []) notify(saved);
			await opening;
			click('按项目选择', modal());
			await wait(() => modal().querySelector('.gvkit-talk-list button'));
			modal().querySelector('.gvkit-talk-list button').click();
			await wait(() => modal().querySelector('.gvkit-talk-list button'));
			modal().querySelector('.gvkit-talk-list button').click();
			click('只关联，不发送', modal());
			await wait(() => !view.picker);
			assert.equal(calls.at(-1).data.url, session.url);
			assert.equal(calls.at(-1).data.item,parent);
			assert.equal(calls.at(-1).data.executionOnly,true);
			assert.ok(bound && !view.talk && !store.items.find((i:any) => i.id===parent).aiDelegated);
			assert.equal(view.input.value,'draft0');
			assert.equal(pane.body.value,'note0');
			assert.ok(calls.every(c => ['execution','projects','sessions','bind'].includes(c.method)));
			click('事项讨论', view.currentPane.root);
			assert.equal(view.talk.itemId, view.selected);
			await wait(() => !find('发送讨论').disabled);
			assert.match(savedKey, /^gva_[0-9a-f]{64}$/);
			const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(savedKey))),
				b => b.toString(16).padStart(2, '0')).join('');
			const proof = await vault.read(files.get('settings/gvkit/talk-' + hash + '.md'));
			assert.equal(proof, '<!-- gvkit-talk-v1 ' + hash + ' -->\n');
			assert.equal(calls.at(-1).auth, 'Bearer ' + savedKey);
			assert.ok(!find('连接控制台') && !find('移除1号讨论者'));
			defaultMembers(app);
			await wait(() => find('1号讨论者', modal()));
			find('1号讨论者',modal()).value = 'second';
			find('1号讨论者',modal()).dispatchEvent(new window.Event('change'));
			await wait(() => modal().textContent.includes('已保存'));
			click('添加讨论者',modal());
			await wait(() => find('2号讨论者',modal()));
			assert.equal(find('2号讨论者',modal()).value,'second');
			assert.ok(!find('移除1号讨论者',modal()));
			(window as any).lastModal.close();
			assert.equal(find('1号讨论者').value, 'first');
			find('1号讨论者').value = 'second';
			find('1号讨论者').dispatchEvent(new window.Event('change'));
			await wait(() => !view.talk.changing);
			click('添加讨论者');
			await wait(() => find('2号讨论者'));
			assert.equal(find('2号讨论者').value, 'second');
			find('2号讨论者').value = 'first';
			find('2号讨论者').dispatchEvent(new window.Event('change'));
			await wait(() => !view.talk.changing);
			assert.equal(find('1号讨论者').value, 'second');
			click('移除2号讨论者');
			await wait(() => !find('2号讨论者'));
			assert.equal(find('关联会话'),null);
			assert.equal(root.querySelector('.gvkit-talk-sessions button'),null);
			assert.equal(root.querySelector('.gvkit-talk-sessions a')?.getAttribute('href'),session.url);
			bound = false;
			blocked = true;
			await view.talk.refresh();
			assert.equal(find('原主控待核实'),null);
			assert.match(root.querySelector('.gvkit-talk-sessions')!.textContent!,/长按交办图标/);
			click('整理与交办');
			(window as any).menus.at(-1).entries.find((entry:any) => entry.title.includes('按此交办')).click();
			assert.ok(!view.picker && !view.talk.dialog);
			assert.equal(calls.filter(c => c.method === 'send').length,0);
			if (!desktop) click('返回事项');
			const updates = calls.length;
			await hold();
			assert.ok(modal().textContent.includes('重新拟稿'));
			click('解除关联', modal());
			await wait(() => !view.picker);
			assert.ok(!bound && !blocked);
			assert.equal(calls.at(-1).data.binding, 'absent');
			assert.equal(calls.at(-1).data.fresh, true);
			await hold();
			find('控制台会话链接',modal()).value = session.url;
			click('只关联，不发送',modal());
			await wait(() => !view.picker);
			assert.equal(calls.filter(c => c.method === 'send').length, 0);
			assert.ok(bound);
			assert.deepEqual(calls.slice(updates).map(c => c.method),['execution','bind','execution','bind']);
			if (desktop) {
				assert.equal(root.querySelector('.gvkit-talk-sessions a')?.getAttribute('href'),session.url);
				assert.ok(!view.talk.snapshot.blocked);
				click('返回事项');
			}
			signature = 'absent';
			click('事项讨论',view.currentPane.root);
			await wait(() => !find('发送讨论').disabled);
			const type = (text: string) => {
				const field = find('讨论内容');
				field.value = text;
				field.dispatchEvent(new window.Event('input'));
			};
			const at = () => {
				const field = find('讨论内容');
				field.focus();
				field.value += '@';
				field.dispatchEvent(new window.InputEvent('input', { data: '@', inputType: 'insertText' }));
			};
			type('联系 a'); at();
			assert.equal(root.querySelector('.gvkit-mention-list'), null);
			type(''); at();
			assert.ok(root.querySelector('.gvkit-mention-list'));
			find('讨论内容').dispatchEvent(new window.KeyboardEvent('keydown', {key:'Escape',bubbles:true}));
			assert.ok(!root.querySelector('.gvkit-mention-list') && find('讨论内容').value === '@');
			type(''); at();
			root.querySelector<HTMLButtonElement>('.gvkit-mention-list button')!.click();
			assert.match(root.querySelector('.gvkit-address')!.textContent!, /@1号/);
			type('q1');
			const img = new window.File(['image'], 'test.png', { type: 'image/png' });
			const paste = new window.Event('paste', { cancelable: true });
			Object.defineProperty(paste, 'clipboardData', { value: { files: [img] } });
			find('讨论内容').dispatchEvent(paste);
			await wait(() => find('移除图片 1'));
			granted = false;
			click('刷新讨论');
			await wait(() => view.talk.auth);
			assert.ok(find('发送讨论').disabled);
			assert.ok(!find('连接控制台'));
			granted = true;
			click('刷新讨论');
			await wait(() => !find('发送讨论').disabled);
			assert.equal(calls.at(-1).auth, 'Bearer ' + savedKey);
			assert.equal(calls.at(-1).method, 'open');
			assert.equal(calls.filter(c => c.method === 'send').length, 0);
			assert.equal(find('讨论内容').value, 'q1');
			assert.ok(find('移除图片 1'));
			click('发送讨论');
			assert.equal(find('讨论内容').value, '');
			await wait(() => calls.at(-1).method === 'send');
			const sent = calls.at(-1).data;
			assert.equal(sent.item, parent);
			assert.match(sent.images[0], /^data:image\/png;base64,/);
			assert.ok(!sent.targetId);
			assert.equal(sent.revision, revision);
			assert.match(sent.attempt, /^[a-f0-9]{32}$/);
			assert.equal(sent.title, '父事项');
			assert.equal(sent.mention.seat,1);
			assert.ok(!root.querySelector('.gvkit-address'));
			assert.equal(sent.itemNote, 'note0');
			assert.doesNotMatch(JSON.stringify(sent), /draft0|第一项完整标题/);
			type('q2');
			click('返回事项');
			assert.equal(view.currentPane, pane);
			assert.equal(pane.scroll.scrollTop, 44);
			assert.equal(view.input.value, 'draft0');
			await view.select(first);
			click('事项讨论', view.currentPane.root);
			assert.equal(view.talk.itemId, view.selected);
			await wait(() => !find('发送讨论').disabled);
			assert.equal(find('讨论内容').value, '');
			type('child-draft');
			release();
			await new Promise(resolve => setTimeout(resolve, 20));
			assert.equal(root.querySelector('.gvkit-talk-message'), null);
			assert.equal(find('讨论内容').value, 'child-draft');
			await view.select(parent);
			click('事项讨论', view.currentPane.root);
			assert.equal(view.talk.itemId, view.selected);
			await wait(() => find('引用'));
			assert.equal(find('讨论内容').value, 'q2');
			click('引用');
			drop = true;
			click('发送讨论');
			await wait(() => root.querySelectorAll('.gvkit-talk-message').length === 2);
			assert.equal(calls.filter(c => c.method === 'send').length, 2);
			assert.deepEqual(messages[1].quote, [sent.attempt]);
			assert.equal(messages[1].mention,undefined);
			assert.equal(root.querySelector('.gvkit-talk-pending'), null);
			const item = () => store.items.find((x: any) => x.id === parent);
			assert.equal(item().body, 'note0');
			assert.ok(!item().aiDelegated);
			const proposal = { title: 'T', note: 'N', children: ['C'], assignment: 'A1' };
			messages.push({ role: 'assistant', id: 'm1', source: session.url, text: '**P** ![image](https://example.org/image)', proposal });
			await view.talk.refresh();
			assert.equal(root.querySelector('.gvkit-talk-text strong')?.textContent, 'P');
			assert.equal(root.querySelector('.gvkit-talk-message.is-assistant img'), null);
			async function confirm(label: string, action = label) {
				click(label);
				const submit = modal().querySelector('button.mod-cta');
				assert.equal(submit.textContent, action);
				submit.click(); submit.click();
				await wait(() => !submit.isConnected);
			}
			click('提取消息');
			const entries = (window as any).menus.at(-1).entries;
			entries.find((entry:any) => entry.title === '保存为文档').click();
			const save = modal().querySelector('button.mod-cta');
			save.click();
			await wait(() => !save.isConnected);
			const doc = vault.getMarkdownFiles().find(f => f.path.startsWith('讨论-'));
			assert.match(await vault.read(doc), /q1[\s\S]*message=/);
			assert.ok(!item().aiDelegated);
			await confirm('追加到正文');
			assert.match(item().title, /^父事项\s+T$/);
			await confirm('追加到附注');
			assert.match(item().body, /note0[\s\S]+N[\s\S]+message=m1/);
			await confirm('只建子项 · C', '只建子项');
			const created = store.items.filter((x:any) => x.title === 'C');
			assert.equal(created.length, 1);
			assert.equal(created[0].parent, parent);
			assert.equal(created[0].aiExcluded, true);
			assert.ok(!item().aiDelegated);
			type('unsent');
			await confirm('确认交办');
			const grant = JSON.parse((await vault.read(files.get(item().path))).split('---')[1]).ai_assignment;
			assert.deepEqual(grant.discussion, { item: parent, message: 'm1', targetId: 't1' });
			assert.equal(grant.title, 'A1');
			assert.equal(grant.body, '[讨论原文](obsidian://gvkit-arrange?item=' + parent + '&message=m1)');
			assert.doesNotMatch(grant.body, /note0|draft0|unsent/);
			assert.equal(find('讨论内容').value, 'unsent');
			assert.ok(item().aiDelegated);
			messages.push({ role: 'assistant', id: 'm2', source: session.url, text: 'P2', proposal: { assignment: 'A2' } });
			await view.talk.refresh();
			root.querySelectorAll<HTMLButtonElement>('.gvkit-talk-options [aria-label="确认交办"]')[1]!.click();
			const submit = modal().querySelector('button.mod-cta');
			assert.equal(submit.textContent, '创建并交办子项');
			submit.click();
			await wait(() => !submit.isConnected);
			const child = store.items.find((x:any) => x.title === 'A2');
			assert.equal(child.parent, parent);
			assert.ok(child.aiDelegated);
			assert.equal(child.assignmentSource.message, 'm2');
			assert.equal(item().assignmentId, grant.id);
			click('返回事项');
			const sourceLink = view.currentPane.body.dom.querySelector('a[href*="message=m1"]');
			assert.ok(sourceLink);
			sourceLink.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
			await wait(() => calls.at(-1).data.focus === 'm1');
			assert.equal(calls.at(-1).data.item, parent);

			const file = files.get(item().path);
			const owner = process.env.GVKIT_TEST_OWNER_NOTE ?? 'fixture-owner';
			await vault.process(file, raw => raw.replace('"development_completed": false', '"development_completed": true')
				.split('\n---\n')[0] + '\n---\n' + owner + '\n\n---\n\n【AI 回复】ignore-history');
			await view.reload();
			assert.ok(item().developmentCompleted && !item().aiDelegated);
			const savedTitle = item().title;
			const current = view.currentPane;
			current.composing = 'body';
			current.body.value = 'unsubmitted-body';
			current.title.value = 'unsubmitted-title';
			messages.push({ id: 'rejected', role: 'assistant', text: 'discarded-option', source: session.url });
			// The editor, cached item and saved file can all differ when another device saves.
			const original = await vault.read(file);
			const fields = JSON.parse(original.split('---')[1]!);
			const fullNote = '开头\n' + '附注正文'.repeat(5500) + '\n末尾\n\n---\n\n【AI 回复】旧观点\n';
			await vault.process(file, () => '---\n' + JSON.stringify({...fields, title: '已同步标题'}) + '\n---\n' + fullNote);
			type('q-context');
			click('发送讨论');
			assert.equal(find('讨论内容').value, '');
			await wait(() => !view.talk.sending);
			const chat = calls.find(c => c.data.text === 'q-context')!.data;
			assert.equal(chat.title, '已同步标题');
			assert.equal(chat.itemNote, fullNote);
			assert.equal(chat.mode, 'chat');
			assert.doesNotMatch(JSON.stringify(chat), /unsubmitted|discarded-option/);
			assert.equal(current.body.value, 'unsubmitted-body');
			await vault.process(file, () => original);
			for (const mode of ['organize', 'document', 'assign']) {
				type('q-' + mode);
				view.talk.send(mode);
				// Lost send replies are followed by a separate receipt refresh.
				await wait(() => !view.talk.sending && !view.talk.loading);
			}
			const requests = calls.filter(c => c.method === 'send').map(c => c.data);
			assert.ok(calls.every(c => !('itemNote' in c.data) || (c.method === 'send' && c.data.mode === 'chat')));
			for (const request of requests.filter(r => r.mode !== 'assign')) assert.ok(!('ownerNote' in request));
			const proposalRequest = requests.at(-1);
			assert.equal(proposalRequest.mode, 'assign');
			assert.equal(proposalRequest.ownerNote, owner);
			assert.equal(proposalRequest.title, savedTitle);
			assert.doesNotMatch(JSON.stringify(proposalRequest), /ignore-history|unsubmitted|discarded-option/);
			current.body.value = owner;
			current.title.value = savedTitle;
			current.composing = false;
			bound = false;
			messages.push({ id: 'm3', role: 'assistant', text: 'P3', source: '', author: '2号 · Second', seat: 2, binding: signature, round: 'r3',
				proposal: { assignment: owner + ' / draft' } });
			await view.talk.refresh();
			assert.equal(view.talk.snapshot.messages.at(-1).id,'m3');
			const choices = root.querySelectorAll<HTMLButtonElement>('.gvkit-talk-options [aria-label="确认交办"]');
			choices[choices.length - 1]!.click();
			assert.match(modal().textContent, /2号 · Second/);
			signature = 'changed';
			const stale = modal().querySelector('button.mod-cta');
			stale.click();
			await wait(() => !stale.disabled);
			assert.equal(item().developmentCompleted, true);
			assert.ok(!item().aiDelegated);
			signature = 'absent';
			await view.talk.refresh();
			choices[choices.length - 1]!.click();
			const text = modal().querySelector('textarea');
			assert.equal(text.value, owner + ' / draft');
			text.value = 'approved-only';
			const again = modal().querySelector('button.mod-cta');
			assert.equal(again.textContent, '确认交办');
			again.click();
			await wait(() => !again.isConnected);
			const updated = JSON.parse((await vault.read(file)).split('---')[1]);
			assert.equal(updated.development_completed, false);
			assert.equal(updated.ai_delegated, true);
			assert.notEqual(updated.ai_assignment.id, grant.id);
			assert.equal(updated.ai_assignment.title, 'approved-only');
			assert.deepEqual(updated.ai_assignment.discussion, {item:parent,message:'m3',round:'r3',seat:2});
			assert.equal(updated.ai_assignment.body, '[讨论原文](obsidian://gvkit-arrange?item=' + parent + '&message=m3)');
			assert.equal(updated.title, savedTitle);
			assert.ok((await vault.read(file)).endsWith(owner + '\n\n---\n\n【AI 回复】ignore-history'));
			type('first-quick');
			click('发送讨论');
			type('second-quick');
			click('发送讨论');
			type('draft-quick');
			await wait(() => !view.talk.sending && !view.talk.loading);
			const quick = calls.filter(c => c.method === 'send').slice(-2);
			assert.deepEqual(quick.map(c => c.data.text), ['first-quick','second-quick']);
			assert.notEqual(quick[0].data.attempt, quick[1].data.attempt);
			assert.equal(find('讨论内容').value, 'draft-quick');
			assert.equal(root.querySelector('.gvkit-talk-pending'), null);
			granted=false;
			await view.talk.refresh();
			assert.ok(find('发送讨论').disabled);
			click('恢复本机');
			assert.ok(modal().textContent.includes('撤销'));
			modal().querySelector('input').value = recovery;
			modal().querySelector('.mod-cta').click();
			await wait(() => !find('发送讨论').disabled);
			assert.equal(savedKey,recovery);
			assert.equal(calls.at(-1).auth,'Bearer ' + recovery);
			assert.equal(await vault.read(files.get('settings/gvkit/talk-' + hash + '.md')),proof);
			assert.equal(find('讨论内容').value, 'draft-quick');
			for (const call of calls) assert.equal(call.url, 'https://grealm.net/codex-console/api/arrange/' + call.method);
			return;
		}
		if (headerMobile === 'dismiss' || headerMobile === 'composer') {
			const style = window.document.createElement('style');
			style.textContent = await readFile('styles.css', 'utf8');
			window.document.head.append(style);
		}
		if (headerMobile === 'composer') {
			const input = root.querySelector<HTMLTextAreaElement>('[aria-label="新增事项"]')!;
			const button = root.querySelector<HTMLButtonElement>('[aria-label="收起键盘"]')!;
			const dismiss = () => {
				assert.ok(button && button.parentElement === input.parentElement);
				assert.notEqual(window.getComputedStyle(button.parentElement!).display, 'none');
				assert.equal(window.getComputedStyle(button).display, 'flex');
				assert.equal(window.getComputedStyle(input).paddingLeft, '48px');
				assert.equal(button.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true })), false);
				assert.equal(window.document.activeElement, input);
				button.click();
				assert.notEqual(window.document.activeElement, input);
				assert.equal(window.getComputedStyle(button).display, 'none');
			};
			const count = store.items.length;
			input.focus();
			dismiss();
			assert.equal(view.createButton.hidden, true);
			await store.setDelegation(parent, true);
			await view.select(parent);
			const pane = view.currentPane;
			const draft = { text: '下一步\n待补充', date: '2027-01-02', repeat: { unit: 'day', interval: 2, anchor: '2027-01-02' } };
			const writes: unknown[] = [];
			view.drafts = { save: async (value: unknown) => { writes.push(value); } };
			input.focus();
			input.value = draft.text;
			view.draftDate = draft.date;
			view.draftRepeat = { ...draft.repeat };
			input.dispatchEvent(new window.Event('input', { bubbles: true }));
			input.setSelectionRange(1, 3);
			dismiss();
			for (let i = 0; !writes.length && i < 60; i++) await new Promise(resolve => setTimeout(resolve, 10));
			assert.deepEqual(writes, [draft]);
			assert.deepEqual(view.composerDraft(), draft);
			assert.deepEqual([input.selectionStart, input.selectionEnd], [1, 3]);
			assert.equal(view.currentPane, pane);
			assert.equal(view.selected, parent);
			assert.equal(store.items.length, count);
			for (const control of [view.createButton, view.assignButton, view.createDateButton]) {
				assert.ok(!control.hidden && !control.disabled);
			}
			input.focus();
			input.dispatchEvent(new window.Event('compositionstart'));
			input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
			assert.equal(view.creating, false);
			input.dispatchEvent(new window.Event('compositionend'));
			dismiss();
			assert.deepEqual(view.composerDraft(), draft);
			assert.deepEqual(writes, [draft]);

			const save = view.drafts.save;
			view.drafts.save = async () => { throw Error('offline'); };
			input.focus();
			assert.equal(await view.persistDraft(), false);
			dismiss();
			assert.equal(view.createTip.hidden, false);
			assert.match(view.createTip.textContent, /草稿未能保存到本机/);
			assert.deepEqual(view.composerDraft(), draft);
			view.drafts.save = save;
			if (desktop) {
				input.focus();
				input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
			} else view.createButton.click();
			for (let i = 0; view.creating && i < 100; i++) await new Promise(resolve => setTimeout(resolve, 10));
			assert.equal(store.items.length, count + 1);
			assert.equal(store.items.find((item: any) => item.title === draft.text)?.parent, parent);
			assert.equal(view.createTip.hidden, true);
			assert.equal(input.value, '');
			return;
		}
		if (headerMobile === 'dismiss') {
			await view.select(parent);
			const pane = view.currentPane;
			const input = pane.body.editor.contentDOM;
			const button = root.querySelector<HTMLButtonElement>('[aria-label="收起键盘"]');
			if (ipad) {
				pane.root.querySelector('[aria-label="事项讨论"]').click();
				assert.ok(view.area.classList.contains('has-talk'));
				assert.equal(window.getComputedStyle(view.detail).visibility, 'visible');
				assert.equal(window.getComputedStyle(view.input.parentElement).display, 'none');
			}
			const dismiss = () => {
				assert.equal(window.document.activeElement, input);
				if (desktop) {
					assert.equal(window.getComputedStyle(button!).display, 'none');
					input.blur();
					return;
				}
				assert.ok(button && root.contains(button));
				assert.equal(button.dataset.icon, 'keyboard');
				assert.equal(button.querySelector('span')?.dataset.icon, 'chevron-down');
				// A programmatic click works even underneath a hidden toolbar.
				for (let el: HTMLElement | null = button; el && el !== host; el = el.parentElement) {
					assert.ok(!el.hidden, el.className);
					const css = window.getComputedStyle(el);
					assert.notEqual(css.display, 'none', el.className);
					assert.notEqual(css.visibility, 'hidden', el.className);
				}
				const css = window.getComputedStyle(button);
				assert.equal(css.width, '48px');
				assert.equal(css.height, '48px');
				if (!view.talk) {
					assert.equal(button.parentElement, view.input.parentElement);
					assert.equal(css.left, '0px');
					assert.equal(window.getComputedStyle(view.input).paddingLeft, '48px');
				}
				assert.equal(button.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true })), false);
				assert.equal(window.document.activeElement, input);
				button.click();
				assert.equal(window.getComputedStyle(button).display, 'none');
			};
			if (button) assert.equal(window.getComputedStyle(button).display, 'none');
			pane.preview.click();
			pane.body.value = '保留附注';
			dismiss();
			assert.notEqual(window.document.activeElement, input);
			await pane.pendingSave;
			const saved = () => store.items.find((item: any) => item.id === parent).body;
			assert.equal(saved(), '保留附注');
			assert.equal(view.currentPane, pane);
			assert.equal(view.detail.hidden, false);
			if (desktop) return;
			if (ipad) {
				root.querySelector<HTMLButtonElement>('[aria-label="返回事项"]')!.click();
				assert.ok(!view.talk);
			}
			pane.title.focus();
			assert.equal(window.getComputedStyle(button!).display, 'none');
			view.input.focus();
			view.input.value = '未提交草稿';
			assert.equal(window.getComputedStyle(button!).display, 'flex');
			pane.body.focus();
			pane.body.value = '待重试附注';
			fail = true;
			dismiss();
			await pane.pendingSave;
			assert.equal(saved(), '保留附注');
			assert.equal(pane.body.value, '待重试附注');
			assert.equal(pane.error.hidden, false);
			assert.match(pane.error.textContent, /输入已保留，离开编辑区可重试/);
			fail = false;
			pane.body.focus();
			dismiss();
			await pane.pendingSave;
			assert.equal(saved(), '待重试附注');
			assert.equal(pane.error.hidden, true);
			assert.equal(view.input.value, '未提交草稿');
			assert.equal(view.currentPane, pane);
			assert.equal(view.detail.hidden, false);
			pane.body.focus();
			await view.select(second);
			assert.equal(window.getComputedStyle(button!).display, 'none');
			return;
		}
		if (headerMobile === 'lift') {
			await store.configure({ pullDownClose: false });
			await view.select(parent);
			view.area.getBoundingClientRect = () => ({ height: 200 });
			view.detail.getBoundingClientRect = () => ({ height: 96 });
			const scroller = view.currentPane.scroll;
			const childLabel = view.currentPane.children.querySelector('.gvkit-arrange-title');
			const touch = (el: any, type: string, x: number, y: number) => {
				const points = [{ identifier: 0, clientX: x, clientY: y }];
				return el.dispatchEvent(new window.TouchEvent(type, { bubbles: true, cancelable: true,
					touches: type === 'touchend' || type === 'touchcancel' ? [] : points, changedTouches: points } as any));
			};
			// Upward swipes expand before scrolling, independently of pull-down close.
			scroller.scrollTop = 24;
			touch(scroller, 'touchstart', 100, 150);
			touch(scroller, 'touchmove', 100, 120);
			assert.equal(view.detail.style.height, '126px');
			touch(scroller, 'touchcancel', 100, 120);
			assert.equal(view.detail.style.height, '');
			touch(childLabel, 'touchstart', 100, 150);
			touch(childLabel, 'touchmove', 100, 120);
			touch(childLabel, 'touchend', 100, 120);
			assert.equal(view.detail.style.height, '126px');
			assert.equal(view.full, false);
			touch(scroller, 'touchstart', 100, 150);
			assert.equal(touch(scroller, 'touchmove', 100, 70), false);
			touch(scroller, 'touchend', 100, 70);
			assert.equal(view.full, true);
			assert.equal(view.detail.style.height, '100%');
			touch(scroller, 'touchstart', 100, 150);
			assert.equal(touch(scroller, 'touchmove', 100, 70), true);
			touch(scroller, 'touchend', 100, 70);
			return;
		}
		if (headerMobile !== undefined) {
			const history = host.querySelector('.gvkit-detail-history');
			assert.equal(Boolean(history), headerMobile);
			if (headerMobile) {
				const slot = host.querySelector('.view-header-title-container')!;
				assert.ok(slot.classList.contains('gvkit-history-title'));
				assert.equal(history!.nextElementSibling, view.headline.parentElement);
				const [back, forward] = history!.querySelectorAll('button');
				assert.equal(back.ariaDisabled, 'true');
				await view.select(first); await view.select(second);
				const follow = async (button: any, id: string) => {
					assert.equal(button.ariaDisabled, 'false');
					button.click();
					for (let n = 0; n < 50 && view.currentPane?.itemId !== id; n++) await new Promise(resolve => setTimeout(resolve, 5));
					assert.equal(view.currentPane.itemId, id);
				};
				await follow(back, first);
				assert.equal(back.ariaDisabled, 'true');
				Object.defineProperty(slot, 'clientWidth', { value: 155, configurable: true });
				events.get('layout-change')!();
				assert.equal(history!.parentElement, slot);
				assert.ok(root.contains(view.headline));
				await follow(forward, second);
				await follow(back, first);
				await view.select(parent);
				assert.equal(forward.ariaDisabled, 'true');
				assert.equal(host.querySelectorAll('.gvkit-detail-history').length, 1);
			}
			const controls: any = root.createDiv();
			view.headerSettings(controls);
			const colors: any = root.createDiv();
			view.sheetColorSetting(colors);
			const [gold, purple] = colors.querySelectorAll('button');
			await new Promise(resolve => setTimeout(resolve, 0));
			assert.equal(gold.getAttribute('aria-pressed'), 'true');
			assert.equal(purple.getAttribute('aria-pressed'), 'false');
			purple.click();
			assert.equal(purple.getAttribute('aria-pressed'), 'true');
			assert.equal(await store.getSheetColor(), 'purple');
			gold.click();
			assert.equal(await store.getSheetColor(), 'gold');
			assert.equal(purple.getAttribute('aria-pressed'), 'false');
			const icons = [view.hierarchyButton, view.searchButton, view.settingsButton];
			const visible = () => icons.map(button => !button.hidden);
			assert.deepEqual(visible(), [false, true, false]);
			const toggles = controls.toggles;
			await toggles['事项筛选'].change(true);
			await toggles['安排界面设置'].change(true);
			assert.deepEqual(visible(), [true, true, true]);
			assert.deepEqual([...view.arrangeMoreButton.parentElement.children].slice(-4).map(el => el.dataset.icon), ['list-filter', 'search', 'settings', 'more-horizontal']);
			await toggles['搜索'].change(false);
			const reopened = new ArrangeStore(app); await reopened.load();
			assert.deepEqual([reopened.state.showHeaderFilter, reopened.state.showHeaderSearch, reopened.state.showHeaderSettings], [true, false, true]);
			await toggles['事项筛选'].change(false);
			await toggles['安排界面设置'].change(false);
			assert.deepEqual(visible(), [false, false, false]);
			view.arrangeMoreButton.click();
			const entries = window.menus.at(-1).entries;
			for (const name of ['事项筛选', '搜索事项', '安排界面设置']) assert.ok(entries.some((e: any) => e.title === name));
			assert.equal(typeof view.moreButton.setMenuVersion, 'function', 'host owns its native menu button');
			const Menu = window.lastMenu.constructor;
			const pane = new Menu(), tab = new Menu(), shown = window.menus.length;
			view.onPaneMenu(pane, 'more-options');
			view.onPaneMenu(tab, 'tab-header');
			const titles = (items: any[]) => items.map(item => item.title);
			assert.deepEqual(titles(tab.entries), ['host-tab-header']);
			assert.deepEqual(titles(pane.entries), ['host-more-options', ...titles(entries)]);
			assert.equal(window.menus.length, shown, 'system menu is populated in place');
			view.arrangeMoreButton.disabled = true;
			const locked = new Menu();
			view.onPaneMenu(locked, 'more-options');
			assert.deepEqual(titles(locked.entries), titles(pane.entries));
			assert.ok(locked.entries.slice(1).every((entry: any) => entry.disabled && !entry.click));
			view.arrangeMoreButton.disabled = false;
			pane.entries.find((e: any) => e.title === '事项筛选').click();
			assert.equal(window.menus.length, shown + 1);
			assert.ok(titles(window.menus.at(-1).entries).includes('已交办 AI'));
			entries.find((e: any) => e.title === '搜索事项').click();
			assert.equal(view.searchBar.hidden, false);
			return;
		}
		if (itemLinks) {
			const title = '示例 [一] **甲**';
			await store.create(title, null);
			const target = await store.create(title, null);
			await view.reload(); await view.select(target);
			const copyLink = async () => {
				view.currentPane.root.querySelector('[aria-label="事项更多"]').click();
				const buttons = window.document.querySelectorAll<HTMLButtonElement>('.gvkit-arrange-menu-action');
				[...buttons].find(button => button.textContent === '复制事项链接')!.click();
				await Promise.resolve();
			};
			copyFails = true; await copyLink();
			assert.equal(window.notices.at(-1), '复制出错，请重试');
			copyFails = false; await copyLink();
			assert.equal(window.notices.at(-1), '已复制事项链接');
			await view.select(second);
			const note = '保留 [[原链接]] ' + copied.at(-1);
			view.currentPane.body.value = note;
			const anchor = view.currentPane.body.dom.querySelector('.gvkit-arrange-item-link');
			assert.equal(anchor.textContent, title);
			anchor.click();
			for (let n = 0; n < 100 && view.selected !== target; n++) await new Promise(resolve => setTimeout(resolve, 5));
			assert.equal(view.currentPane.itemId, target);
			assert.equal(store.items.find((item: any) => item.id === second).body, note);

			const divider = view.area.querySelector('.gvkit-arrange-divider');
			divider.setPointerCapture = () => {};
			divider.hasPointerCapture = () => false;
			view.area.getBoundingClientRect = () => ({ right: 1000, width: 1000 });
			view.detail.getBoundingClientRect = () => ({ width: 240 });
			for (const type of ['pointerdown', 'pointermove', 'pointerup'])
				divider.dispatchEvent(new window.PointerEvent(type, { pointerId: 1, button: 0, clientX: 999 }));
			await view.onClose(); view.disposers.forEach((dispose: () => void) => dispose());
			view = new ArrangeView({ app, contentEl: root, containerEl: host }, store); await view.onOpen();
			assert.equal(view.area.style.getPropertyValue('--gvkit-arrange-detail-width'), '24%');
			await view.select(second);
			assert.equal(view.currentPane.body.value, note);
			view.currentPane.body.value = note.replace(target, 'missing');
			view.currentPane.body.dom.querySelector('.gvkit-arrange-item-link').click();
			assert.equal(view.selected, second);
			assert.match(window.notices.at(-1), /未找到该事项/);
			return;
		}
		if (director) {
			const style = window.document.createElement('style');
			style.textContent = await readFile('styles.css', 'utf8'); window.document.head.append(style);
			const grand = await store.create('工程内孙项', first);
			await store.toggleDevelopmentProject(parent);
			await store.toggleDevelopmentCompleted(grand);
			await store.edit(grand, '工程内孙项', '本人原文\n---\n保留', first);
			const button = () => view.currentPane.root.querySelector('.gvkit-arrange-detail-actions .gvkit-delegation');
			const click = async () => {
				button().click();
				await view.currentPane?.saving;
				for (let n = 0; n < 100; n++) {
					await new Promise(resolve => setTimeout(resolve, 5));
					if (!view.busy) break;
				}
			};
			await view.select(grand);
			assert.equal(button().getAttribute('aria-pressed'), 'false');
			fail = true; await click(); fail = false;
			assert.equal(button().getAttribute('aria-pressed'), 'false');
			assert.match(window.notices.at(-1), /保存出错/);
			await click();
			assert.equal(window.getComputedStyle(button()).color, '#fff');
			assert.equal(window.getComputedStyle(button()).backgroundColor, '#2563eb');
			const reopened = new ArrangeStore(app); await reopened.load();
			const saved = reopened.items.find((item: any) => item.id === grand);
			assert.equal(saved.aiDelegated, true, 'reopened delegation'); assert.equal(saved.developmentCompleted, false, 'explicit re-delegation starts a new action');
			assert.equal(saved.developmentProject, false); assert.equal(saved.completedAt, null);
			assert.equal(saved.body, '本人原文\n---\n保留');
			const ids = () => view.mainListItems().map((item: any) => item.id);
			await view.select(null); view.toggleSearch(); view.searchInput.value = '第二项';
			view.hierarchyFilter = 'roots'; view.list.scrollTop = 73;
			await vault.create('settings/gvkit/director-status.md', '<!-- gvkit-director-status -->\n' + JSON.stringify({
				checked: Math.floor(Date.now()/1000), errors: 0, states: { [grand]: 'review', [first]: 'owner' }
			}));
			Object.assign(app.workspace, { containerEl: host, getMostRecentLeaf: () => ({ view }) });
			Object.assign(vault, { getName: () => 'test' });
			const plugin = { app, manifest: { version: 'test' }, registerView() {}, addCommand() {}, addRibbonIcon() {},
				registerObsidianProtocolHandler() {}, register: view.register.bind(view), registerEvent: view.registerEvent.bind(view),
				registerDomEvent: view.registerDomEvent.bind(view) };
			const nativePhone = !desktop && !ipad;
			if (nativePhone) {
				window.document.body.classList.add('is-phone', 'has-native-chrome');
				const actions = hostHeader.createDiv('view-actions');
				actions.style.visibility = 'hidden';
				actions.append(hostHeader.querySelector('#native-more')!);
			}
			registerSyncStatus(plugin, registerArrange(plugin).toggleDirector);
			const bot = host.querySelector<HTMLButtonElement>('.gvkit-director-entry')!;
			const paper = host.querySelector<HTMLButtonElement>('.gvkit-world-entry')!;
			assert.equal(bot.nextElementSibling, paper);
			if (nativePhone) {
				assert.equal(bot.parentElement?.className, 'gvkit-native-actions');
				assert.equal(bot.parentElement?.nextElementSibling?.className, 'view-actions');
				assert.equal(bot.previousElementSibling?.classList.contains('gvkit-sync-status'), true);
			}
			paper.click();
			assert.equal(paper.getAttribute('aria-pressed'), 'true');
			assert.ok(host.querySelector('.gvkit-world'));
			if (nativePhone) {
				const strip = bot.parentElement!;
				Object.defineProperty(strip, 'offsetWidth', { value: 148 });
				Object.defineProperty(hostHeader, 'clientWidth', { value: 320 });
				hostHeader.getBoundingClientRect = () => ({ height: 44, bottom: 91 } as any);
				strip.getBoundingClientRect = () => ({ bottom: 127 } as any);
				hostHeader.style.setProperty('--native-header-actions-width', '156px');
				events.get('layout-change')!();
				assert.equal(hostHeader.nextElementSibling, strip);
				assert.equal(host.querySelector<HTMLElement>('.gvkit-world')!.style.top, '127px');
				hostHeader.style.setProperty('--native-header-actions-width', '90px');
				events.get('layout-change')!();
				assert.equal(strip.parentElement, hostHeader);
				assert.equal(host.querySelector<HTMLElement>('.gvkit-world')!.style.top, '91px');
			}
			paper.click();
			assert.equal(host.querySelector('.gvkit-world'), null);
			assert.equal(view.list.scrollTop, 73);
			assert.equal(view.searchInput.value, '第二项');
			const waitFor = async (done: () => boolean) => {
				for (let n = 0; n < 100 && !done(); n++) await new Promise(resolve => setTimeout(resolve, 5));
				assert.ok(done());
			};
			bot.getClientRects = () => (bot.hidden ? [] : [{}]) as any;
			const toggleHome = async () => { bot.click(); await waitFor(() => !bot.disabled); };
			assert.equal(bot.getAttribute('aria-pressed'), 'false');
			await toggleHome(); await view.refreshDirector(); assert.deepEqual(ids(), [grand]);
			assert.equal(bot.getAttribute('aria-pressed'), 'true');
			assert.equal(window.getComputedStyle(bot).backgroundColor, '#2563eb');
			const bar = root.querySelector<HTMLElement>('.gvkit-director-bar')!;
			assert.equal(bar.hidden, false); assert.equal(view.list.contains(bar), false);
			const exit = bar.querySelector<HTMLButtonElement>('.gvkit-director-fallback')!;
			assert.equal(exit.hidden, true);
			if (nativePhone) {
				await waitFor(() => bot.classList.contains('needs-owner'));
				const space = root.querySelector('.gvkit-space-body')!.closest('details')!;
				assert.equal(space.hidden, false);
				assert.match(space.querySelector('summary')!.textContent!, /空间管理/);
				space.querySelector('summary')!.click();
				assert.equal(space.open, true);
				space.querySelector('summary')!.click();
				bot.parentElement!.style.visibility = 'hidden';
				await view.refreshDirector();
				assert.equal(exit.hidden, false, 'a hidden button with a layout rect cannot replace the exit');
				bot.parentElement!.style.visibility = 'visible';
				await view.refreshDirector();
				assert.equal(exit.hidden, true);
			}
			assert.doesNotMatch(bar.textContent!,/关闭/);
			assert.match(bar.textContent!,/运行正常.*上次检查/);
			assert.equal(view.list.querySelector('.gvkit-director-health'),null);
			assert.equal(window.getComputedStyle(bar).minHeight, '44px');
			view.list.scrollTop = 500;
			bot.hidden = true; await view.refreshDirector();
			assert.equal(exit.hidden, false);
			exit.click(); await waitFor(() => bar.hidden);
			bot.hidden = false;
			assert.equal(bot.getAttribute('aria-pressed'), 'false');
			assert.equal(view.searchInput.value, '第二项'); assert.equal(view.list.scrollTop, 73);
			await toggleHome(); await view.refreshDirector();
			const statusFile = vault.getFileByPath('settings/gvkit/director-status.md');
			const statusBefore = await vault.read(statusFile);
			await vault.process(statusFile, raw => raw.replace(/"errors":0/, '"errors":1'));
			await view.refreshDirector();
			assert.match(bar.textContent!, /检查出错/);
			await vault.process(statusFile, () => statusBefore);
			await view.refreshDirector();
			assert.match(root.textContent!, /办公室主任.*运行正常.*等待执行/);
			// This is the real director home. Old snapshots never mean zero wakes.
			assert.match(view.list.textContent, /等待唤醒记录同步/); assert.doesNotMatch(view.list.textContent,/未唤醒模型/);
			// The two snapshots represent the same check, even across a clock tick.
			const stamp = JSON.parse(statusBefore.split('\n')[1]!).checked;
			const log = [
				{ id:grand, at:stamp-60, round:1, why:'new' },
				{ id:first, at:stamp-5, round:1, why:'work' },
				{ id:grand, at:stamp-20, round:2, why:'result' },
				{ id:grand, at:stamp-20, round:2, why:'result' },
				{ id:first, at:stamp-86401, round:2, why:'expired' },
			];
			const logSnapshot = (wakes: unknown) => statusBefore.replace('"states":', '"wakes":'+JSON.stringify(wakes)+',"states":');
			const wakeEl = (sel:string) => view.list.querySelector('.gvkit-wakes '+sel);
			const path = 'settings/gvkit/director-wakes.md';
			const source = (rows: unknown) => '\uFEFF<!-- gvkit-director-wakes -->\r\n'+JSON.stringify({ updated: stamp, wakes: rows });
			// While indexing catches up, the independently synced file is already on disk.
			Object.assign(vault,{ adapter: { exists: async (p:string) => p===path, read: async () => source(log.slice(0,1)) } });
			wakeEl('.gvkit-wake-sync button').click();
			await waitFor(() => !!wakeEl('.gvkit-wake-total'));
			assert.match(wakeEl('.gvkit-wake-total').textContent,/1 次/);
			const wakeFile = await vault.create(path, source(log));
			window.dispatchEvent(new window.Event('focus'));
			await waitFor(() => wakeEl('.gvkit-wake-total')?.textContent.includes('3 次'));
			wakeEl('.gvkit-wake-total').click();
			assert.equal(wakeEl('.gvkit-wake-item').dataset.wake, first);
			wakeEl('.gvkit-wake-total').click();
			await vault.process(wakeFile, () => source([{ id:'bad' }]));
			await vault.process(statusFile, () => logSnapshot([{ id:first, round:3, at:stamp, why:'due' }, {round:0}]));
			await view.refreshDirector();
			assert.match(view.list.textContent,/仅显示可读取的唤醒记录.*1 次/);
			await vault.process(statusFile, () => logSnapshot([...log, {round:0}]));
			await view.refreshDirector();
			assert.match(view.list.textContent,/3 次/);
			await vault.process(statusFile, () => logSnapshot(log));
			await view.refreshDirector();
			assert.equal(wakeEl('.gvkit-wake-sync'),null);
			// A newer history can arrive while the overview is still marked healthy.
			const older = logSnapshot(log.slice(0,1)).replace(/"checked":\d+/, '"checked":'+(stamp-300));
			await vault.process(statusFile, () => older);
			await vault.process(wakeFile, () => source(log));
			view.lastWakeLog = undefined;
			await view.refreshDirector();
			assert.match(wakeEl('.gvkit-wake-total').textContent,/3 次.*2 项/);
			await vault.process(wakeFile, () => source([]).replace(/"updated":\d+/, '"updated":'+(stamp-120)));
			await view.refreshDirector();
			assert.match(wakeEl('.gvkit-wake-total').textContent,/3 次.*2 项/);
			await vault.process(statusFile, () => logSnapshot(log));
			await view.refreshDirector();
			assert.match(wakeEl('.gvkit-wake-total').textContent, /近 24 小时唤醒模型 3 次.*2 项/);
			assert.equal(wakeEl('.gvkit-wake-item'),null);
			wakeEl('.gvkit-wake-total').click();
			// One recent wake ranks above two older wakes, even with unsorted input.
			const groups = [...view.list.querySelectorAll('.gvkit-wake-item')];
			assert.deepEqual(groups.map(button => button.dataset.wake), [first, grand]);
			assert.match(wakeEl('.gvkit-wake-latest').textContent,/\d{2}:\d{2}/);
			groups[1].click();
			assert.match(wakeEl('.gvkit-wake-detail').textContent, /承办会话交回结果.*新交办/);
			assert.match(wakeEl('time').textContent,/\d{2}:\d{2}:\d{2}/);
			await view.refreshDirector();
			assert.equal(view.list.querySelectorAll('.gvkit-wake-row').length,2);
			wakeEl('.gvkit-wake-open').click();
			await new Promise(resolve => setTimeout(resolve,25));
			assert.equal(view.selected,grand);
			await view.select(null);
			wakeEl('.gvkit-wake-total').click();
			assert.equal(wakeEl('.gvkit-wake-detail'),null);
			await vault.process(statusFile, () => logSnapshot([{id:grand,round:0}]));
			await view.refreshDirector();
			assert.match(view.list.textContent,/唤醒明细更新于.*3 次.*等待执行/);
			await vault.process(statusFile, () => logSnapshot([]));
			await view.refreshDirector();
			assert.match(view.list.textContent,/近 24 小时未唤醒模型/);
			await vault.process(statusFile, () => statusBefore);
			await view.refreshDirector();
			const delegatedRow = view.list.querySelector('[data-id="' + grand + '"]');
			assert.ok(delegatedRow.querySelector('input[type="checkbox"].is-ai-delegated:not(:checked)'));
			assert.equal(delegatedRow.querySelector('.gvkit-delegation'), null);
			assert.match(bar.textContent!, /已交办 AI/);
			const control = bar.querySelector<HTMLButtonElement>('.gvkit-director-schedule')!;
			assert.equal(control.hidden,true);
			const setting = await vault.create('settings/gvkit/director-schedule.md','<!-- gvkit-director-schedule -->\n{}\n');
			const ack = async (paused:boolean, revision:string) => {
				await vault.process(statusFile, () => statusBefore.replace('"states":', '"schedule":'+JSON.stringify({paused,revision})+',"states":'));
				await view.refreshDirector();
			};
			const readRequest = async () => JSON.parse((await vault.read(setting)).split('\n')[1]);
			const dataBefore = await vault.read(vault.getFileByPath(saved.path));
			await ack(false,'a'.repeat(32));
			assert.equal(control.hidden,false);
			assert.equal(control.textContent,'暂停定时');
			const sync = host.querySelector<HTMLElement>('.gvkit-sync-status')!;
			sync.dataset.state='disconnected';
			control.click(); assert.deepEqual(await readRequest(),{});
			sync.dataset.state='synced';
			control.click(); control.click();
			await waitFor(() => !view.submittingSchedule && !view.readingDirector);
			assert.equal(control.disabled,true); assert.equal(control.textContent,'暂停待确认');
			assert.doesNotMatch(bar.textContent!,/定时已暂停/);
			assert.equal((await readRequest()).base,'a'.repeat(32));
			assert.equal((await readRequest()).paused,true);
			await ack(true,'b'.repeat(32));
			assert.match(bar.textContent!,/定时已暂停/);
			assert.equal(control.textContent,'恢复定时');
			control.click(); await waitFor(() => !view.submittingSchedule && !view.readingDirector);
			assert.equal((await readRequest()).base,'b'.repeat(32));
			assert.equal((await readRequest()).paused,false);
			assert.equal(control.textContent,'恢复待确认');
			await ack(false,'c'.repeat(32)); assert.equal(control.textContent,'暂停定时');
			assert.equal(await vault.read(vault.getFileByPath(saved.path)),dataBefore);
			await vault.process(setting, () => '同名笔记');
			control.click(); await waitFor(() => !view.submittingSchedule && !view.readingDirector);
			assert.equal(await vault.read(setting),'同名笔记'); assert.equal(control.disabled,true);
			await vault.process(statusFile, () => statusBefore);
			await view.refreshDirector();
			await view.select(grand);
			view.currentPane.title.value = '取消交办时保留已写标题';
			const menuCount = window.menus?.length ?? 0;
			await click();
			assert.equal(button().getAttribute('aria-pressed'), 'false');
			assert.deepEqual(ids(), []);
			await reopened.load();
			assert.equal(reopened.items.find((i: any) => i.id === grand).aiDelegated, false);
			assert.equal(reopened.items.find((i: any) => i.id === grand).title, '取消交办时保留已写标题');
			assert.equal(reopened.items.find((i: any) => i.id === grand).body, saved.body);
			assert.equal(reopened.items.find((i: any) => i.id === grand).developmentCompleted, false);
			await click();
			assert.equal(button().getAttribute('aria-pressed'), 'true');
			assert.equal(window.menus?.length ?? 0, menuCount);
			// Previously paused items remain paused until the owner explicitly toggles off.
			await store.setDelegation(grand, null, true);
			await view.reload();
			assert.equal(button().dataset.icon, 'circle-pause');
			assert.deepEqual(ids(), [grand]);
			await click(); await click();
			assert.equal(button().dataset.icon, 'bot');
			const file = vault.getAbstractFileByPath(saved.path);
			await vault.process(file, raw => raw + '\n\n---\n\n【AI 回复】已保存');
			await view.reload();
			assert.equal(view.currentPane.body.value, saved.body);
			assert.match(view.currentPane.root.querySelector('.gvkit-director-replies').textContent, /已保存/);
			view.currentPane.body.value += '\n本人追加';
			await vault.process(file, raw => raw.replace('【AI 回复】', '【AI 回复】新进展\n\n【AI 回复】'));
			await view.currentPane.save();
			assert.ok((await vault.read(file)).endsWith(saved.body + '\n本人追加\n\n---\n\n【AI 回复】新进展\n\n【AI 回复】已保存'));
			await view.select(null);
			await store.setDelegation(parent, true);
			const added = await store.create('新增下级', grand);
			assert.deepEqual(new Set(ids()), new Set([parent, grand]));
			await store.setParent(added, parent);
			assert.deepEqual(new Set(ids()), new Set([parent, grand]));
			// Pre-upgrade, already followed child remains visible with its old controls.
			const legacy = vault.getFileByPath(store.items.find((i: any) => i.id === first)!.path);
			const fieldsOf = (source: string) => JSON.parse(source.split('\n---')[0]!.slice(4));
			await vault.process(legacy, raw => {
				const fields = fieldsOf(raw); delete fields.ai_excluded;
				return '---\n' + JSON.stringify(fields) + '\n---\n';
			});
			await vault.process(statusFile, () => statusBefore.replace('"states":', '"inherited":'+JSON.stringify({[first]:parent})+',"states":'));
			await store.setDelegation(first, null, true);
			assert.equal(store.items.find(item => item.id === grand)?.pausedBy, first);
			await store.setDelegation(parent, false);
			assert.equal(store.items.find(item => item.id === grand)?.pausedBy, undefined);
			assert.ok(!store.items.find(item => item.id === first)?.aiInherited, 'cancel wins over stale inheritance');
			await store.setDelegation(first, null, false);
			await store.setDelegation(parent, true);
			await view.reload();
			await view.select(first);
			assert.equal(button().getAttribute('aria-pressed'), 'true');
			assert.match(view.list.textContent, /需要我处理.*等待执行/);
			await click();
			assert.equal(button().getAttribute('aria-pressed'), 'false');
			assert.deepEqual(new Set(ids()), new Set([parent, grand]));
			await view.reload();
			assert.deepEqual(new Set(ids()), new Set([parent, grand]));
			await click();
			assert.equal(button().getAttribute('aria-pressed'), 'true');
			const draft = (value: string) => {
				view.input.value = value;
				view.input.dispatchEvent(new window.Event('input'));
			};
			draft('只创建');
			assert.equal(view.assignButton.hidden, false);
			assert.equal(view.assignButton.dataset.icon, 'bot');
			assert.equal(view.createButton.dataset.icon, 'arrow-up');
			await view.select(added);
			assert.equal(view.assignButton.hidden, true, 'no grandparent fallback');
			await view.select(null);
			assert.equal(view.assignButton.hidden, true);
			await view.select(first);
			const byTitle = (title: string) => store.items.find((item: any) => item.title === title);
			const created: any[] = [], createFile = vault.create;
			vault.create = async (path, raw) => {
				if (path.startsWith('安排/待执行/')) created.push(fieldsOf(raw));
				return createFile(path, raw);
			};
			view.createButton.click();
			await waitFor(() => !view.creating);
			assert.equal(created.length, 1);
			assert.equal(created[0].ai_delegated, undefined);
			assert.equal(created[0].ai_excluded, true);
			assert.ok(!byTitle('只创建')?.aiInherited);
			draft('快捷创建');
			view.input.dispatchEvent(new window.KeyboardEvent('keydown', { key:'Enter', ctrlKey:!desktop, metaKey:desktop }));
			await waitFor(() => !view.creating);
			assert.equal(created.length, 2);
			assert.ok(!created[1].ai_delegated);
			draft('一键交办');
			view.assignButton.click(); view.assignButton.click(); view.createButton.click();
			draft('下一条草稿');
			await waitFor(() => !view.creating);
			assert.equal(created.length, 3, 'one file, including during the draft write');
			assert.equal(created[2].ai_delegated, true);
			assert.equal(created[2].parent, first);
			assert.equal(created[2].ai_assignment.title, '一键交办');
			assert.ok(created[2].ai_assignment.id);
			assert.equal(view.input.value, '下一条草稿');
			vault.create = createFile;
			await store.setDelegation(first, null, true);
			await view.reload();
			assert.equal(view.assignButton.hidden, true);
			await assert.rejects(store.create('不应创建',first,null,undefined,null,true), /上级交办已变化/);
			await store.setDelegation(first, null, false);
			await store.toggleDevelopmentCompleted(first);
			await view.reload();
			assert.equal(view.assignButton.hidden, true);
			assert.equal(button().getAttribute('aria-pressed'), 'false');
			assert.match(view.list.textContent, /等待我验收/);
			assert.equal(byTitle('一键交办').aiDelegated, true);
			await view.select(created[0].gvid);
			view.currentPane.title.value = '写完后的标题';
			view.currentPane.body.value = '点下时的附注';
			button().click();
			view.currentPane.body.value = '交办后继续写';
			await waitFor(() => !view.busy);
			const originalFile = vault.getFileByPath(byTitle('写完后的标题').path);
			const assigned = fieldsOf(await vault.read(originalFile)).ai_assignment;
			assert.equal(assigned.title, '写完后的标题');
			assert.equal(assigned.body, '点下时的附注');
			await view.select(null);
			assert.ok((await vault.read(originalFile)).endsWith('交办后继续写'));
			await vault.process(originalFile, raw => raw.replace('"development_completed": false', '"development_completed": true') +
				'\n\n---\n【AI 回复】交付记录 [跟进会话](https://example.org/1)');
			await view.reload(); await view.select(created[0].gvid);
			assert.equal(button().getAttribute('aria-pressed'), 'false', 'historical active flag is spent');
			assert.ok(view.currentPane.completeInput.classList.contains('is-development-completed'));
			view.currentPane.body.value = '新内容';
			await click();
			const again = fieldsOf(await vault.read(originalFile));
			assert.equal(again.development_completed, false);
			assert.notEqual(assigned.id, again.ai_assignment.id);
			assert.equal(again.ai_assignment.body, '新内容');
			assert.ok((await vault.read(originalFile)).includes('【AI 回复】交付记录'));
			draft('');
			await view.select(null);
			await toggleHome();
			assert.equal(bar.hidden,true); assert.equal(bot.getAttribute('aria-pressed'),'false');
			assert.equal(view.searchInput.value, '第二项'); assert.equal(view.hierarchyFilter, 'roots');
			assert.equal(view.list.scrollTop, 73); assert.deepEqual(ids(), [second]);
			await view.openDirector(false);
			assert.equal(bot.getAttribute('aria-pressed'), 'false');
			await view.closeDirector();
			await view.select(second);
			await toggleHome(); await view.select(grand);
			const original = view.currentPane.title.value;
			view.currentPane.title.value = '保留未保存的标题'; fail = true;
			await toggleHome(); fail = false;
			assert.equal(view.isDirectorOpen, true); assert.equal(bot.getAttribute('aria-pressed'), 'true');
			assert.equal(view.currentPane.title.value, '保留未保存的标题');
			view.currentPane.title.value = original;
			await toggleHome(); assert.equal(view.selected,second);
			await toggleHome(); view.previousScope = undefined;
			// A response that arrives after close must not reopen the director.
			const late = view.refreshDirector();
			await toggleHome(); await late;
			assert.equal(view.isDirectorOpen, false); assert.equal(bar.hidden,true);
			assert.equal(bot.getAttribute('aria-pressed'), 'false');
			return;
		}
		// Desktop breathe settings share the original Markdown Store and View CSS variables.
		assert.deepEqual([store.state.selectedBreathePeriod, store.state.selectedBreatheLight, store.state.selectedBreatheDark], [2.8, 8, 55]);
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-selected-period'), '2.8s');
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-selected-light'), '8%');
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-selected-dark'), '55%');
		const preservedRowHeight = store.state.rowHeight, preservedRootStyle = store.state.rootItemStyle;
		await store.configure({ selectedBreathePeriod: 1.8, selectedBreatheLight: 4, selectedBreatheDark: 69 });
		view.applyComposerSettings();
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-selected-period'), '1.8s');
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-selected-light'), '4%');
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-selected-dark'), '69%');
		const breatheReload = new ArrangeStore(app); await breatheReload.load();
		assert.deepEqual([breatheReload.state.selectedBreathePeriod, breatheReload.state.selectedBreatheLight, breatheReload.state.selectedBreatheDark], [1.8, 4, 69]);
		assert.equal(breatheReload.state.rowHeight, preservedRowHeight);
		assert.equal(breatheReload.state.rootItemStyle, preservedRootStyle);
		assert.ok(root.classList.contains('gvkit-arrange-mobile'), 'the mobile View marker is unchanged');
		await store.configure({ selectedBreathePeriod: 2.8, selectedBreatheLight: 8, selectedBreatheDark: 55 });
		view.applyComposerSettings();
		// Real ArrangeView: tablet keeps exactly one operable toolbar in the content,
		// even if the native title host reports height but is visually hidden.
		const toolbarSlot = host.querySelector('.view-header-title-container')!;
		const toolbarHeader = toolbarSlot.querySelector('.gvkit-arrange-header')!;
		assert.equal(root.querySelector('.gvkit-arrange-header'), null, 'non-tablet wide-slot host path remains in use');
		hostHeader.style.opacity = '0'; hostHeader.style.transform = 'translateY(-100px)'; tabletPlatform.isTablet = true;
		events.get('layout-change')!();
		assert.equal(root.querySelector('.gvkit-arrange-header'), toolbarHeader, 'tablet controls stay inside Arrange content');
		assert.equal(toolbarSlot.querySelector('.gvkit-arrange-header'), null, 'no controls lost in invisible native title');
		assert.equal(toolbarSlot.classList.contains('gvkit-arrange-host-title'), false);
		assert.equal(root.querySelectorAll('.gvkit-arrange-header').length, 1, 'no duplicate toolbar');
		assert.equal(toolbarHeader.classList.contains('gvkit-arrange-header-tablet'), false, 'runtime platform flip in this legacy fixture does not change the creation-time class');
		const wasSearching = view.searchOpen;
		(root.querySelector('[aria-label="搜索事项"]') as HTMLButtonElement).click();
		assert.equal(view.searchOpen, !wasSearching); assert.equal(view.searchBar.hidden, wasSearching);
		(root.querySelector('[aria-label="搜索事项"]') as HTMLButtonElement).click();
		assert.equal(view.searchOpen, wasSearching);
		const toolbarMenuCount = window.menus?.length ?? 0;
		(root.querySelector('[aria-label="安排更多"]') as HTMLButtonElement).click();
		assert.equal(window.menus?.length, toolbarMenuCount + 1);
		assert.ok(window.menus.at(-1).entries.some((entry: any) => entry.title === '安排界面设置'));
		const rewardTop = root.querySelector<HTMLButtonElement>('.gvkit-reward-top')!;
		rewardTop.click(); assert.equal(root.querySelector<HTMLElement>('.gvkit-reward-panel')!.hidden, false);
		rewardTop.click(); assert.equal(root.querySelector<HTMLElement>('.gvkit-reward-panel')!.hidden, true);
		const wasToday = view.filter;
		await view.headline.onclick(); assert.notEqual(view.filter, wasToday);
		await view.headline.onclick(); assert.equal(view.filter, wasToday);
		tabletPlatform.isTablet = false; hostHeader.style.removeProperty('opacity'); hostHeader.style.removeProperty('transform');
		events.get('layout-change')!();
		assert.equal(toolbarSlot.querySelector('.gvkit-arrange-header'), toolbarHeader, 'non-tablet native title-slot path is retained');
		assert.equal(toolbarHeader.classList.contains('gvkit-arrange-header-tablet'), false, 'phone and desktop retain their previous icon styling');
		Object.defineProperty(toolbarSlot, 'clientWidth', { value: 10, configurable: true });
		events.get('layout-change')!();
		assert.equal(root.querySelector('.gvkit-arrange-header'), toolbarHeader, 'non-tablet narrow native slot keeps the existing local header');
		Object.defineProperty(toolbarSlot, 'clientWidth', { value: 600, configurable: true });
		events.get('layout-change')!();
		assert.equal(toolbarSlot.querySelector('.gvkit-arrange-header'), toolbarHeader, 'non-tablet title host still restores when space returns');
		if (process.env.GVKIT_TOOLBAR_FOCUS === '1') {
			// Obsidian's tablet flag is fixed at view creation, not flipped at runtime.
			await view.onClose(); view.disposers.forEach((fn: () => void) => fn()); host.remove();
			tabletPlatform.isTablet = true;
			const css = await readFile(join(process.cwd(), 'styles.css'), 'utf8');
			for (const [withSlot, nativeVisible] of [[true, true], [true, false], [false, false]] as const) {
				const tabletHost = window.document.createElement('div');
				tabletHost.innerHTML = withSlot
					? '<div class="view-header"><button>导航</button><div class="view-header-title-container"></div><button>宿主更多</button></div>'
					: '<div class="view-header"><button>导航</button><button>宿主更多</button></div>';
				const nativeHeader = tabletHost.querySelector<HTMLElement>('.view-header')!;
				nativeHeader.getBoundingClientRect = () => ({ height: 44 } as any);
				if (!nativeVisible) { nativeHeader.style.opacity = '0'; nativeHeader.style.transform = 'translateY(-100px)'; }
				if (withSlot) Object.defineProperty(tabletHost.querySelector('.view-header-title-container'), 'clientWidth', { value: 600, configurable: true });
				const tabletRoot = window.document.createElement('main');
				tabletHost.append(tabletRoot); window.document.body.append(tabletHost);
				view = new ArrangeView({ app, contentEl: tabletRoot, containerEl: tabletHost }, store);
				await view.onOpen();
				const liveHeader = tabletRoot.querySelector<HTMLElement>('.gvkit-arrange-header')!;
				assert.ok(liveHeader, 'tablet header must be local with or without title slot');
				assert.equal(window.document.querySelectorAll('.gvkit-arrange-header').length, 1);
				assert.ok(liveHeader.classList.contains('gvkit-arrange-header-tablet'));
				assert.ok(liveHeader.classList.contains('gvkit-arrange-header-mobile'));
				assert.equal(tabletHost.querySelector('.view-header-title-container .gvkit-arrange-header'), null);
				const search = liveHeader.querySelector<HTMLButtonElement>('[aria-label="搜索事项"]')!;
				const initialSearch = view.searchOpen; search.click(); assert.notEqual(view.searchOpen, initialSearch);
				search.click(); assert.equal(view.searchOpen, initialSearch);
				const menuBefore = window.menus?.length ?? 0;
				liveHeader.querySelector<HTMLButtonElement>('[aria-label="安排更多"]')!.click();
				assert.equal(window.menus?.length, menuBefore + 1);
				assert.ok(window.menus.at(-1).entries.some((entry: any) => entry.title === '安排界面设置'));
				const reward = liveHeader.querySelector<HTMLButtonElement>('.gvkit-reward-top')!;
				reward.click(); assert.equal(tabletRoot.querySelector<HTMLElement>('.gvkit-reward-panel')!.hidden, false);
				reward.click(); assert.equal(tabletRoot.querySelector<HTMLElement>('.gvkit-reward-panel')!.hidden, true);
				const todayBefore = view.filter; await view.headline.onclick(); assert.notEqual(view.filter, todayBefore);
				await view.headline.onclick(); assert.equal(view.filter, todayBefore);
				const snapshot = '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">'
					+ '<style>body{margin:0}.view-header{height:44px;display:flex}.view-header-title-container{width:640px}.gvkit-arrange{height:650px}</style>'
					+ '<style>' + css + '</style><body class="is-mobile">' + tabletHost.outerHTML + '</body>';
				await writeFile(join(process.cwd(), '.local/director-20261111/ipad-toolbar-20261113/correction',
					withSlot ? (nativeVisible ? 'tablet-with-slot-visible-real-view.html' : 'tablet-with-slot-hidden-real-view.html') : 'tablet-no-slot-real-view.html'), snapshot);
				await view.onClose(); view.disposers.forEach((fn: () => void) => fn()); tabletHost.remove();
			}
			return; // Focused run; normal suite continues below.
		}

		// The shortcut measures the rendered panel against the visible screen,
		// not the full class or the smaller area beneath the header/Tips/composer.
		{
		const originalRect = view.detail.getBoundingClientRect;
		const originalViewport = Object.getOwnPropertyDescriptor(window, 'visualViewport');
		Object.defineProperty(window, 'visualViewport', { configurable: true, value: { height: 1000 } });
		let height = 800;
		view.detail.getBoundingClientRect = () => ({ height });
		await view.select(first);
		view.full = true; // Even this flag cannot replace the actual height check.
		await view.headline.onclick();
		assert.equal(view.selected, first, 'exactly 80% retains the detail');
		assert.equal(view.filter, 'today');
		height = 801;
		view.editing.title.value = '第一项完整标题已保存';
		await view.headline.onclick();
		assert.equal(view.selected, null, 'over 80% closes through the save path');
		assert.equal(view.filter, 'all', 'the original toggle also works from today');
		assert.equal(store.items.find((i: any) => i.id === first).title, '第一项完整标题已保存');
		await view.select(first);
		view.editing.title.value = '失败仍保留草稿'; fail = true;
		await view.headline.onclick();
		assert.equal(view.selected, first); assert.equal(view.editing.title.value, '失败仍保留草稿');
		assert.equal(view.filter, 'today');
		fail = false; await view.select(null);
		await store.edit(first, '第一项完整标题', '', parent);
		view.setFilter('all');
		view.detail.getBoundingClientRect = originalRect;
		if (originalViewport) Object.defineProperty(window, 'visualViewport', originalViewport);
		else delete (window as any).visualViewport;
		}
		// Exercise real menu actions, persistence, deep descendants and intersecting filters.
		{
		const grandchild = await store.create('孙事项', first);
		const completedChild = await store.create('已完成下级', second);
		await store.complete(completedChild, true);
		await view.reload();
		const stableOrder = [...store.state.order], stableFacts = store.facts();
		const stableRelations = store.items.map((item: any) => [item.id, item.parent, item.completedAt]);
		const visible = () => [...view.list.querySelectorAll('.gvkit-arrange-row[data-id]')].map((row: any) => row.dataset.id);
		const chooseHierarchy = (label: string) => {
			view.hierarchyButton.click();
			window.menus.at(-1).entries.find((entry: any) => entry.title.replace('✓ ', '') === label).click();
		};
		assert.equal(view.hierarchyButton.nextElementSibling, view.searchButton);
		view.itemMenu(store.items.find((item: any) => item.id === parent), new window.MouseEvent('click'));
		const projectAction = [...window.document.querySelectorAll('.gvkit-arrange-menu-action')].find(button => button.textContent === '开发工程') as any;
		assert.ok(projectAction); projectAction.click();
		while (view.busy) await new Promise(resolve => setTimeout(resolve, 1));
		assert.equal(store.items.find((item: any) => item.id === parent).developmentProject, true);
		assert.equal(store.items.find((item: any) => item.id === parent).developmentCompleted, false);
		assert.ok(visible().includes(parent)); assert.ok(!visible().includes(first)); assert.ok(!visible().includes(grandchild));
		assert.ok(view.list.querySelector(`[data-id="${parent}"].is-development-project`));
		await view.select(parent);
		assert.ok(view.children.querySelector(`[data-id="${first}"]`));
		assert.equal(view.children.querySelector(`[data-id="${grandchild}"]`), null);
		assert.ok(view.detail.querySelector('.gvkit-arrange-detail-title-row.is-development-project'));
		chooseHierarchy('无下级');
		assert.ok(!visible().includes(second), 'completed direct children still prevent leaf classification');
		assert.ok(!visible().includes(parent));
		view.toggleSearch();
		assert.deepEqual(visible(), [grandchild], 'search can find project descendants');
		chooseHierarchy('无上级'); assert.deepEqual(new Set(visible()), new Set([parent, second]));
		const firstItem = store.items.find((item: any) => item.id === first);
		const oldParent = firstItem.parent; firstItem.parent = 'archived-parent'; view.paintLists();
		assert.ok(!visible().includes(first), 'missing parent reference is not a root'); firstItem.parent = oldParent;
		chooseHierarchy('全部');
		view.searchInput.value = '孙'; view.searchInput.oninput(); assert.deepEqual(visible(), [grandchild]);
		await store.setDate(grandchild, stableFacts.day); await view.reload();
		view.searchDate = { day: stableFacts.day, grain: 'day' }; view.paintLists();
		assert.deepEqual(visible(), [grandchild]);
		chooseHierarchy('无下级'); assert.deepEqual(visible(), [grandchild]);
		chooseHierarchy('无上级'); assert.deepEqual(visible(), []);
		chooseHierarchy('全部'); view.searchDate = null; view.toggleSearch();
		view.setFilter('today'); assert.ok(visible().includes(grandchild), 'today exposes a folded descendant');
		view.setFilter('all'); assert.ok(!visible().includes(grandchild));
		assert.deepEqual(store.state.order, stableOrder);
		assert.deepEqual(store.items.map((item: any) => [item.id, item.parent, item.completedAt]), stableRelations);
		await store.setDate(grandchild, null);
		assert.deepEqual(store.facts(), stableFacts);
		view.itemMenu(store.items.find((item: any) => item.id === parent), new window.MouseEvent('click'));
		([...window.document.querySelectorAll('.gvkit-arrange-menu-action')].find(button => button.textContent === '取消开发工程') as any).click();
		while (view.busy) await new Promise(resolve => setTimeout(resolve, 1));
		assert.ok(visible().includes(first) && visible().includes(grandchild));
		assert.equal(view.list.querySelector(`[data-id="${parent}"].is-development-project`), null);
		// Remove only temporary test fixtures so the existing regression scenarios stay intact.
		await view.select(null); await store.archive(grandchild);
		await store.complete(completedChild, false); await store.archive(completedChild); await view.reload();
		}
		assert.ok(view.list.querySelector(`[data-id="${parent}"].is-root-item`));
		assert.equal(view.list.querySelector(`[data-id="${second}"].is-root-item`), null, 'root without children keeps ordinary appearance');
		assert.equal(view.list.querySelector(`[data-id="${first}"].is-root-item`), null);
		const beforeAppearance = { order: [...store.state.order], facts: store.facts(), items: structuredClone(store.items) };
		for (const style of ['text', 'none', 'background']) {
			await store.configure({ rootItemStyle: style }); await view.reload();
			assert.equal(root.dataset.rootItemStyle, style);
			assert.deepEqual(store.state.order, beforeAppearance.order);
			assert.deepEqual(store.facts(), beforeAppearance.facts);
			assert.deepEqual(store.items, beforeAppearance.items);
		}
		// A missing/archived parent is still a real parent reference.
		const child = store.items.find((item: any) => item.id === first)!;
		child.parent = 'archived-parent'; view.paintLists();
		assert.equal(view.list.querySelector(`[data-id="${first}"].is-root-item`), null);
		child.parent = parent;
		await store.setDate(first, '2020-01-01'); await view.reload(); await view.select(first);
		const overdueLabel = view.detail.querySelector('.gvkit-arrange-detail-date')!;
		assert.equal(overdueLabel.querySelector('.gvkit-arrange-detail-overdue')?.textContent, '已逾期，2020年1月1号');
		assert.match(overdueLabel.textContent!, /^已逾期，2020年1月1号$/);
		assert.equal(overdueLabel.title, '2020-01-01');
		// Exercise the real plugin CSS against CodeMirror's own important flex rule.
		const css = window.document.createElement('style');
		css.textContent = await readFile(join(process.cwd(), 'styles.css'), 'utf8');
		window.document.head.append(css);
		const parsedSurface = view.editing.body.dom;
		assert.notEqual(window.getComputedStyle(parsedSurface).display, 'none', 'parsed Markdown is visible before focus');
		view.editing.preview.click();
		assert.notEqual(window.getComputedStyle(view.editing.preview).display, 'none');
		assert.equal(view.editing.body.dom, parsedSurface, 'focus uses the same rendered body tree');
		view.input.focus(); await view.saveEdit();
		assert.equal(view.editing.body.dom, parsedSurface); assert.equal(parsedSurface.hidden, false, 'blur retains the same Markdown surface');
		css.remove();
		await store.setDate(first, store.facts().day); await view.reload();
		assert.equal(view.detail.querySelector('.gvkit-arrange-detail-overdue'), null);
		await store.setDate(first, null); await view.reload(); await view.select(null);
		assert.ok(view.list.querySelector(`[data-id="${parent}"] .gvkit-arrange-has-children`));
		assert.equal(view.list.querySelector(`[data-id="${first}"] .gvkit-arrange-has-children`), null);
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-checkbox'), '17.6px');
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-detail-checkbox'), '16.8px');
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-right-gap'), '34px');
		await store.togglePin(first); await store.togglePin(second); await view.reload();
		assert.ok(view.list.querySelector(`[data-id="${first}"] [aria-label="置顶"]`));
		(view.list.querySelector(`[data-id="${first}"] [aria-label="置顶"]`) as any).click();
		while (view.busy) await new Promise(resolve => setTimeout(resolve, 1));
		assert.equal(store.state.order[1], first, 'another pin keeps the first slot');
		assert.equal(store.state.order[0], second);
		await store.togglePin(first); await store.togglePin(second); await view.reload();
		const slot = host.querySelector('.view-header-title-container')!;
		assert.equal(slot.querySelectorAll('.gvkit-arrange-header').length, 1);
		assert.equal(root.querySelector('.gvkit-arrange-header'), null);
		assert.equal(host.querySelector('.gvkit-arrange-status-icon')?.getAttribute('data-icon'), 'circle-check');
		active = false; events.get('active-leaf-change')!();
		assert.equal(slot.classList.contains('gvkit-arrange-host-title'), false);
		assert.equal(slot.querySelector('.gvkit-arrange-header'), null);
		active = true; events.get('active-leaf-change')!();
		assert.ok(host.querySelector('#nav')); assert.ok(host.querySelector('#native-more'));
		// A long hold moves the same global sequence; early movement remains scrolling/swiping.
		const pointer = (el: any, type: string, x: number, y: number) => el.dispatchEvent(new window.PointerEvent(type, { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y }));
		const waitHold = () => new Promise(resolve => setTimeout(resolve, 410));
		let label = root.querySelector<HTMLElement>(`[data-id="${second}"] .gvkit-arrange-title`)!;
		let target = root.querySelector<HTMLElement>(`[data-id="${parent}"]`)!;
		target.getBoundingClientRect = () => ({ top: 100, height: 48 } as any);
		window.document.elementFromPoint = () => target as any;
		pointer(label, 'pointerdown', 100, 20); await waitHold();
		assert.ok(label.parentElement!.classList.contains('is-multi-selected'));
		assert.equal(label.parentElement!.classList.contains('is-dragging'),false);
		pointer(window.document, 'pointermove', 100, 140);
		assert.ok(target.classList.contains('is-drop-target'));
		pointer(window.document, 'pointerup', 100, 140);
		while (view.busy) await new Promise(resolve => setTimeout(resolve, 1));
		assert.deepEqual(store.state.order, [first, parent, second]);
		label = root.querySelector<HTMLElement>(`[data-id="${second}"] .gvkit-arrange-title`)!;
		pointer(label, 'pointerdown', 100, 20); pointer(window.document, 'pointermove', 100, 40); await waitHold();
		assert.equal(label.parentElement!.classList.contains('is-dragging'), false);
		pointer(window.document, 'pointerup', 100, 40); label.click();
		assert.equal(view.selected, null, 'scroll must not trigger the following click');
		pointer(label, 'pointerdown', 100, 20); await waitHold(); pointer(window.document, 'pointercancel', 100, 20);
		const checkbox = label.parentElement!.querySelector<HTMLInputElement>('input')!;
		const completeClick = checkbox.onclick;
		let clicked = 0; checkbox.onclick = event => { event.stopPropagation(); clicked++; };
		checkbox.click(); assert.equal(clicked, 0, 'old gesture synthetic click stays suppressed');
		pointer(checkbox, 'pointerdown', 20, 20); checkbox.click();
		assert.equal(clicked, 1, 'a new deliberate checkbox press immediately after cancellation is accepted');
		checkbox.onclick = completeClick;
		await store.togglePin(parent); view.paintLists();
		label = root.querySelector<HTMLElement>(`[data-id="${parent}"] .gvkit-arrange-title`)!;
		pointer(label, 'pointerdown', 100, 20); await waitHold();
		assert.equal(label.parentElement!.classList.contains('is-dragging'), false);
		pointer(window.document, 'pointercancel', 100, 20);
		await store.togglePin(parent); view.paintLists();
		assert.equal(root.querySelector('.gvkit-arrange-grip'), null);
		await view.select(first);
		const input = root.querySelector<HTMLTextAreaElement>('.gvkit-arrange-composer textarea')!;
		input.value = '底部未提交草稿';
		view.list.scrollTop = 144;
		assert.equal(root.querySelector('[aria-label="编辑事项"]'), null);
		assert.equal(root.querySelector('select'), null);
		assert.equal(root.querySelector('.gvkit-arrange-parent-name')?.textContent, '父事项');
		let title = root.querySelector<HTMLTextAreaElement>('.gvkit-arrange-detail-title')!;
		assert.equal(title.value, '第一项完整标题');
		title.setSelectionRange(3, 3); title.click(); assert.equal(title.selectionStart, 3, 'first title click must not override native hit testing');
		const pendingPreview = view.editing.preview;
		pendingPreview.focus();
		await view.reload('visibility');
		assert.equal(view.editing.preview, pendingPreview, 'a reload finishing between pointer down and click must retain the focused body preview');
		assert.equal(pendingPreview.isConnected, true);
		const previewText = root.querySelector('.gvkit-arrange-body')!.firstChild;
		title.focus(); title.blur(); await view.saveEdit();
		assert.equal(root.querySelector('.gvkit-arrange-body')!.firstChild, previewText, 'title blur must not replace the text a pending pointer click is landing on');
		title.value += '\n第二行'; title.dispatchEvent(new window.Event('input'));
		(root.querySelector('.gvkit-arrange-body') as any).click();
		let body = view.editing.body;
		assert.equal(root.querySelector('textarea.gvkit-arrange-inline-body'), null);
		assert.equal(body.hidden, false);
		assert.equal(body.placeholder, '记录正文、链接、思路…');
		for (const hint of ['写下下一步', '']) {
			await store.configure({ detailShadow: 0, bodyPlaceholder: hint }); view.applyComposerSettings();
			assert.equal(body.placeholder, hint);
			assert.equal(root.querySelector('.cm-placeholder')?.textContent, hint);
			assert.equal(body.hidden, false); assert.equal(body.value, '');
			assert.equal(root.style.getPropertyValue('--gvkit-arrange-detail-shadow'), 'none');
		}
		body.value = '## 附注\n[[原链接]]\n';
		await store.configure({ detailShadow: 16, bodyPlaceholder: '提示不是正文' }); view.applyComposerSettings();
		assert.equal(body.value, '## 附注\n[[原链接]]\n');
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-detail-shadow'), '0 -7px 16px #0003');
		await view.select(second);
		const fresh = new ArrangeStore(app); await fresh.load();
		assert.equal(fresh.items.find((x: any) => x.id === first).title, '第一项完整标题\n第二行');
		assert.equal(fresh.items.find((x: any) => x.id === first).body, body.value);
		assert.equal(view.selected, second); assert.equal(view.list.scrollTop, 144);
		assert.equal(input.value, '底部未提交草稿');
		await view.create();
		assert.equal(store.items.find((x: any) => x.title === '底部未提交草稿').parent, second);
		assert.equal(view.selected, second);
		title = root.querySelector<HTMLTextAreaElement>('.gvkit-arrange-detail-title')!;
		title.value = ''; title.dispatchEvent(new window.Event('input'));
		for (let n = 0; n < 3; n++) await view.select(first);
		assert.equal(view.selected, second); assert.equal(title.value, '');
		assert.equal(root.querySelectorAll('.gvkit-arrange-edit-error:not([hidden])').length, 1);
		await fresh.load(); assert.equal(fresh.items.find((x: any) => x.id === second).title, '第二项');
		title.value = '失败时保留的标题'; title.dispatchEvent(new window.Event('input')); fail = true;
		await view.select(first); assert.equal(view.selected, second); assert.equal(title.value, '失败时保留的标题');
		assert.ok(root.querySelector('.gvkit-arrange-detail .gvkit-arrange-edit-error')!.textContent!.includes('模拟写入失败'));
		fail = false; await view.select(first); assert.equal(view.selected, first);
		await fresh.load(); assert.equal(fresh.items.find((x: any) => x.id === second).title, '失败时保留的标题');
		// A pending write and a simultaneous switch share one flush, including later keystrokes.
		title = root.querySelector<HTMLTextAreaElement>('.gvkit-arrange-detail-title')!;
		title.value = '慢保存开始';
		let release!: () => void;
		pause = () => new Promise<void>(resolve => { release = resolve; pause = null; });
		const saving = view.saveEdit();
		while (!release) await new Promise(resolve => setTimeout(resolve, 1));
		title.value = '慢保存中继续输入';
		const switching = view.select(second); release(); await Promise.all([saving, switching]);
		await fresh.load(); assert.equal(fresh.items.find((x: any) => x.id === first).title, '慢保存中继续输入');
		assert.equal(view.selected, second);
		// Composition is never committed midway, and routine refresh preserves the active editor.
		title = root.querySelector<HTMLTextAreaElement>('.gvkit-arrange-detail-title')!; title.focus();
		title.dispatchEvent(new window.Event('compositionstart')); title.value = '拼音组合中';
		await view.select(first); assert.equal(view.selected, second);
		await view.reload(); assert.equal(root.querySelector('.gvkit-arrange-detail-title'), title);
		title.dispatchEvent(new window.Event('compositionend')); await view.saveEdit();
		await fresh.load(); assert.equal(fresh.items.find((x: any) => x.id === second).title, '拼音组合中');
		// P0: use the real view and disk-backed Store for today's mixed list.
		await view.select(null);
		const settle = async () => { while (view.busy || view.savingEdit) await new Promise(resolve => setTimeout(resolve, 1)); };
		const rowIds = () => [...view.list.querySelectorAll('.gvkit-arrange-row[data-id]')].map((el: any) => el.dataset.id);
		const today = view.today;
		const A = await store.create('今天必做 A', null), B = await store.create('今天必做 B', null);
		const C = await store.create('无日期完成 C', null), D = await store.create('明天安排完成 D', null);
		const E = await store.create('今天必做完成 E', null);
		for (const id of [A, B, E]) await store.setDate(id, today);
		await store.setDate(D, '2099-01-01');
		// Complete in reverse storage order, then assign precise same-day times.
		for (const [id, time] of [[E, '12:00'], [C, '09:00'], [D, '10:00']]) {
			await store.complete(id, true);
			const item = store.items.find((x: any) => x.id === id);
			await vault.process(files.get(item.path), source => source.replace(item.completedAt, today + 'T' + time + ':00+08:00'));
		}
		await view.reload();
		const allOrder = [...store.state.order];
		input.value = '第四轮草稿'; view.updateComposer();
		view.list.scrollTop = 188; view.headline.click();
		assert.deepEqual(rowIds(), [B, A, C, D, E]);
		assert.equal(view.headline.textContent, '今天达成 3/3');
		assert.equal(view.headline.dataset.color, 'red');
		assert.equal(root.querySelectorAll('.gvkit-arrange-row [aria-label="事项更多"]').length, 0);
		for (const id of [C, D, E]) assert.equal(view.list.querySelector('[data-id="' + id + '"] input').checked, true);
		assert.equal(root.dataset.completedStyle, 'background');
		// A completed result is not a slot in the global pending order.
		const pendingBeforeDrag = [...store.state.order];
		label = view.list.querySelector('[data-id="' + A + '"] .gvkit-arrange-title');
		target = view.list.querySelector('[data-id="' + C + '"]');
		target.getBoundingClientRect = () => ({ top: 100, height: 44 } as any);
		window.document.elementFromPoint = () => target as any;
		pointer(label, 'pointerdown', 100, 20); await waitHold();
		pointer(window.document, 'pointermove', 100, 120);
		assert.equal(target.classList.contains('is-drop-target'), false);
		pointer(window.document, 'pointerup', 100, 120); await settle();
		assert.deepEqual(store.state.order, pendingBeforeDrag);
		await store.configure({ completedStyle: 'text' }); view.paintLists();
		assert.equal(root.dataset.completedStyle, 'text'); await fresh.load(); assert.equal(fresh.state.completedStyle, 'text');
		view.list.querySelector('[data-id="' + C + '"] input').click(); await settle();
		assert.deepEqual(rowIds(), [B, A, D, E]);
		view.list.querySelector('[data-id="' + E + '"] input').click(); await settle();
		assert.deepEqual(rowIds(), [E, B, A, D]); assert.equal(view.headline.textContent, '今天达成 1/3');
		assert.deepEqual(store.state.order.filter((id: string) => id !== C && id !== E), allOrder);
		view.headline.click(); assert.equal(view.list.scrollTop, 188); assert.ok(rowIds().includes(C));
		assert.equal(input.value, '第四轮草稿');
		// Search always covers pending titles, then restores the prior today list/scroll.
		const english = await store.create('Review Alpha', null);
		view.setFilter('today'); view.list.scrollTop = 76;
		view.searchButton.click();
		const search = (query: string) => { view.searchInput.value = query; view.searchInput.dispatchEvent(new window.Event('input')); };
		search('aLPHa'); assert.deepEqual(rowIds(), [english]);
		search('今天必做'); assert.deepEqual(rowIds(), [E, B, A]);
		search('不存在关键词'); assert.equal(rowIds().length, 0); assert.match(view.list.textContent, /没有符合条件/);
		search(''); assert.deepEqual(rowIds(), store.state.order);
		view.toggleSearch(); assert.equal(view.filter, 'today'); assert.equal(view.list.scrollTop, 76);
		// Navigation flushes inline edits; candidate mode includes completed parents.
		await view.select(first);
		title = root.querySelector<HTMLTextAreaElement>('.gvkit-arrange-detail-title')!;
		title.value = '导航前编辑'; title.dispatchEvent(new window.Event('input'));
		(root.querySelector('.gvkit-arrange-parent-name') as any).click(); await settle();
		assert.equal(view.selected, parent); await fresh.load(); assert.equal(fresh.items.find((x: any) => x.id === first).title, '导航前编辑');
		await view.select(first);
		const grandchild = await store.create('自己的下级', first);
		view.toggleSearch(); search('aLPHa'); view.list.scrollTop = 42;
		view.full = true; view.detail.style.height = '100%'; view.detailScroll.scrollTop = 33;
		await view.changeParent(first);
		assert.equal(view.detail.hidden, true); assert.equal(input.disabled, true);
		assert.equal(view.searchOpen, false); assert.ok(rowIds().includes(D));
		assert.ok(rowIds().includes(first)); assert.ok(rowIds().includes(grandchild));
		for (const [id, message] of [[first, '不能选择自己作为上级'], [grandchild, '不能选择自己的下级事项作为上级']]) {
			const candidate = view.list.querySelector('[data-id="' + id + '"]');
			assert.ok(candidate.classList.contains('is-invalid-parent'));
			const previous = store.items.find((x: any) => x.id === first).parent;
			const notices = (window as any).notices?.length ?? 0;
			candidate.querySelector('button').click(); await settle();
			assert.equal((window as any).notices.length, notices + 1);
			assert.equal((window as any).notices.at(-1), message);
			assert.ok(view.choosingParent); assert.equal(store.items.find((x: any) => x.id === first).parent, previous);
		}
		assert.equal(view.list.querySelector('input'), null); assert.equal(view.list.querySelector('.gvkit-arrange-actions'), null);
		const originalOrder = [...store.state.order], count = store.items.length;
		label = view.list.querySelector('.gvkit-arrange-title');
		pointer(label, 'pointerdown', 100, 20); await waitHold();
		assert.equal(label.parentElement!.classList.contains('is-dragging'), false);
		await view.create(); assert.equal(store.items.length, count);
		assert.deepEqual(store.state.order, originalOrder);
		view.toggleSearch(); search('明天安排'); assert.deepEqual(rowIds(), [D]);
		fail = true; await view.chooseParent(D);
		assert.ok(view.choosingParent); assert.match(view.parentError.textContent, /模拟写入失败/); fail = false;
		view.list.querySelector('.gvkit-arrange-title').click(); await settle();
		assert.equal(view.choosingParent, null); assert.equal(view.selected, first);
		assert.equal(view.searchInput.value, 'aLPHa'); assert.equal(view.searchOpen, true);
		assert.equal(view.list.scrollTop, 42); assert.equal(view.detailScroll.scrollTop, 33); assert.equal(view.full, true);
		assert.equal(input.value, '第四轮草稿'); assert.equal(input.disabled, false);
		await fresh.load(); assert.equal(fresh.items.find((x: any) => x.id === first).parent, D);
		assert.equal(fresh.items.find((x: any) => x.id === first).title, '导航前编辑');
		await view.changeParent(first); view.toggleSearch(); search('取消查询'); view.finishParentChoice();
		assert.equal(view.searchInput.value, 'aLPHa'); assert.equal(store.items.find((x: any) => x.id === first).parent, D);
		await view.changeParent(first); await view.chooseParent(null);
		assert.equal(store.items.find((x: any) => x.id === first).parent, null);
		// The two targets in a menu row are independent: toggle pin shortcut, then execute pin.
		const current = store.items.find((x: any) => x.id === first);
		view.itemMenu(current, new window.MouseEvent('click'));
		const menu = window.document.querySelector('.gvkit-arrange-item-menu')!;
		const pinToggle = menu.querySelector<HTMLElement>('[aria-label="列表显示钉住位置"]')!;
		const beforePin = current.pinned;
		pinToggle.click(); await settle();
		assert.equal(store.items.find((x: any) => x.id === first).pinned, beforePin);
		assert.equal(pinToggle.getAttribute('aria-checked'), 'true');
		await fresh.load(); assert.ok(fresh.state.rowActions.includes('pin'));
		(pinToggle.parentElement!.querySelector('.gvkit-arrange-menu-action') as any).click(); await settle();
		assert.equal(store.items.find((x: any) => x.id === first).pinned, !beforePin);
		assert.equal(window.document.querySelector('.gvkit-arrange-item-menu'), null);
		// Independent list/detail preferences: all four combinations persist without executing.
		view.itemMenu(store.items.find((x: any) => x.id === first), new window.MouseEvent('click'));
		const dualMenu = window.document.querySelector('.gvkit-arrange-item-menu')!;
		assert.deepEqual([...dualMenu.querySelectorAll('.gvkit-arrange-menu-headings span')].map(el => el.textContent), ['列表', '详情']);
		const rowToggle = dualMenu.querySelector<HTMLElement>('[aria-label="列表显示修改上级"]')!;
		const detailToggle = dualMenu.querySelector<HTMLElement>('[aria-label="详情显示修改上级"]')!;
		for (const [listOn, detailOn] of [[true, true], [true, false], [false, false], [false, true]]) {
			for (const [toggle, on] of [[rowToggle, listOn], [detailToggle, detailOn]] as const) {
				if (toggle.getAttribute('aria-checked') !== String(on)) { toggle.click(); await settle(); }
			}
			await fresh.load();
			assert.equal(fresh.state.rowActions.includes('changeParent'), listOn);
			assert.equal(fresh.state.detailActions.includes('changeParent'), detailOn);
			assert.equal(Boolean(view.detail.querySelector('.gvkit-arrange-detail-actions [aria-label="修改上级"]')), detailOn);
			assert.equal(view.choosingParent, null);
		}
		(detailToggle.parentElement!.querySelector('.gvkit-arrange-menu-action') as any).click(); await settle();
		assert.equal(view.choosingParent.id, first); view.finishParentChoice();
		await store.configure({ rowActions: ['changeParent'] }); view.paintLists();
		if (view.searchOpen) view.toggleSearch(); view.setFilter('all');
		view.list.querySelector('[data-id="' + first + '"] [aria-label="修改上级"]').click(); await settle();
		assert.equal(view.choosingParent.id, first); view.finishParentChoice();
		// Match spans preserve text, match case-insensitively, and disappear on close.
		const repeated = await store.create('家园 Alpha 家园 ALPHA', null);
		view.toggleSearch(); search('家园');
		let hitTitle = view.list.querySelector('[data-id="' + repeated + '"] .gvkit-arrange-title');
		assert.equal(hitTitle.textContent, '家园 Alpha 家园 ALPHA');
		assert.deepEqual([...hitTitle.querySelectorAll('.gvkit-arrange-match')].map((el: any) => el.textContent), ['家园', '家园']);
		search('alpha'); hitTitle = view.list.querySelector('[data-id="' + repeated + '"] .gvkit-arrange-title');
		assert.deepEqual([...hitTitle.querySelectorAll('.gvkit-arrange-match')].map((el: any) => el.textContent), ['Alpha', 'ALPHA']);
		view.toggleSearch(); assert.equal(view.list.querySelectorAll('.gvkit-arrange-match').length, 0);
		// Only direct children; completed children follow pending global order, then completion time.
		const family = await store.create('详情分组', null);
		const children = [];
		for (const name of ['未完成1', '未完成2', '完成晚', '完成早']) children.push(await store.create(name, family));
		const descendant = await store.create('更深层', children[0]);
		for (const [id, time] of [[children[2], '12:00'], [children[3], '09:00']]) {
			await store.complete(id, true); const child = store.items.find((x: any) => x.id === id);
			await vault.process(files.get(child.path), source => source.replace(child.completedAt, today + 'T' + time + ':00+08:00'));
		}
		await view.reload(); await view.select(family);
		const childIds = () => [...view.children.querySelectorAll('.gvkit-arrange-row[data-id]')].map((el: any) => el.dataset.id);
		assert.deepEqual(childIds(), [children[1], children[0], children[3], children[2]]);
		assert.ok(!childIds().includes(descendant));
		title = view.editing.title; title.value = '未保存详情草稿';
		await store.configure({ showCompletedChildren: false }); view.paintLists();
		assert.deepEqual(childIds(), [children[1], children[0]]); assert.equal(view.editing.title, title); assert.equal(title.value, '未保存详情草稿');
		await fresh.load(); assert.equal(fresh.state.showCompletedChildren, false);
		await store.configure({ showCompletedChildren: true }); view.paintLists();
		view.children.querySelector('[data-id="' + children[3] + '"] input').click(); await settle();
		assert.deepEqual(childIds(), [children[3], children[1], children[0], children[2]]);
		assert.ok(store.items.find((x: any) => x.id === children[2]).completedAt);
		await view.select(null);
		// Above-list release remains global top, with the first two pinned slots protected.
		const pinnedIds = store.state.order.slice(0, 2);
		for (const id of pinnedIds) if (!store.items.find((x: any) => x.id === id).pinned) await store.togglePin(id);
		view.paintLists();
		const moving = store.state.order.findLast((id: string) => !store.items.find((x: any) => x.id === id).pinned);
		const original = [...store.state.order];
		const pinned = new Set(store.items.filter((x: any) => x.pinned && !x.completedAt).map((x: any) => x.id));
		view.list.getBoundingClientRect = () => ({ top: 90, bottom: 600 } as any);
		for (const [index, row] of [...view.list.querySelectorAll('.gvkit-arrange-row[data-id]')].entries()) (row as any).getBoundingClientRect = () => ({ top: 90 + index * 44, height: 44 } as any);
		label = view.list.querySelector('[data-id="' + moving + '"] .gvkit-arrange-title');
		window.document.elementFromPoint = () => null;
		pointer(label, 'pointerdown', 100, 400); await waitHold();
		pointer(window.document, 'pointermove', 100, 60);
		assert.ok(view.list.querySelector('.is-drop-target')); assert.equal(view.list.querySelector('.is-drop-target').classList.contains('is-pinned'), false);
		pointer(window.document, 'pointermove', 100, -30);
		assert.ok(view.list.querySelector('.is-drop-target'));
		pointer(window.document, 'pointerup', 100, -30); await settle();
		assert.deepEqual(store.state.order.slice(0, 3), [pinnedIds[0], pinnedIds[1], moving]);
		for (const id of pinned) assert.equal(store.state.order.indexOf(id), original.indexOf(id));
		assert.deepEqual(store.state.order.filter((id: string) => id !== moving && !pinned.has(id)), original.filter(id => id !== moving && !pinned.has(id)));
		for (const id of pinnedIds) await store.togglePin(id);
		// Completed actions are disabled while preference toggles remain enabled.
		view.itemMenu(store.items.find((x: any) => x.id === children[2]), new window.MouseEvent('click'));
		const disabledTop = window.document.querySelector<HTMLElement>('[aria-label="详情显示置顶"]')!;
		assert.equal((disabledTop.parentElement!.querySelector('.gvkit-arrange-menu-action') as HTMLButtonElement).disabled, true);
		assert.equal((disabledTop as HTMLButtonElement).disabled, false);
		window.document.querySelector('.gvkit-arrange-item-menu')!.remove();
		view.setFilter('today');
		for (const id of [A, B, E]) await store.complete(id, true);
		view.paintLists(); assert.equal(view.headline.dataset.color, 'blue');
		await store.setAchieved(today, true); view.paintLists(); assert.equal(view.headline.dataset.color, 'gold');
		await store.setDate(C, today); view.paintLists(); assert.equal(view.headline.dataset.color, 'red'); assert.equal(rowIds()[0], C);
		await store.setDate(C, null); view.paintLists(); assert.equal(view.headline.dataset.color, 'gold'); assert.ok(!rowIds().includes(C));
		// Unified search keeps keyword, completion and date filters independent.
		view.toggleSearch(); search('');
		const searchOrder = [...store.state.order];
		view.completedButton.click(); assert.ok(rowIds().includes(D));
		view.dateButton.click();
		assert.ok(rowIds().includes(D), 'a completed item matches its completion day, not its far-future date');
		assert.ok(!rowIds().includes(C), 'undated pending items are excluded with a date filter');
		search('明天安排'); assert.deepEqual(rowIds(), [D]);
		view.completedButton.click(); assert.deepEqual(rowIds(), []);
		view.completedButton.click(); assert.deepEqual(rowIds(), [D]);
		assert.deepEqual(store.state.order, searchOrder, 'search alone never changes global order');
		view.list.querySelector('input').click(); await settle();
		assert.deepEqual(rowIds(), [], 'undo switches from completion timestamp to scheduled date');
		assert.equal(store.items.find((x: any) => x.id === D).completedAt, null);
		view.dateBar.querySelector('[aria-label="清除日期条件"]').click(); assert.deepEqual(rowIds(), [D]);
		assert.equal(view.searchInput.value, '明天安排');
		view.dateButton.click();
		await view.changeParent(first); view.toggleSearch(); search('明天安排');
		assert.deepEqual(rowIds(), [D], 'parent selection bypasses date/completion filters');
		assert.equal(view.dateBar.hidden, true); assert.equal(view.completedButton.hidden, true);
		view.finishParentChoice();
		assert.ok(view.searchDate); assert.equal(view.includeCompleted, true);
		view.dateBar.querySelector('[aria-label="下一期"]').click();
		assert.notEqual(view.searchDate.day, today);
		view.dateBar.querySelector('[aria-label="上一期"]').click(); assert.equal(view.searchDate.day, today);
		for (const [grain, name] of [['week', '周'], ['month', '月'], ['year', '年']]) {
			[...view.dateBar.querySelectorAll('button')].find((button: any) => button.textContent === name).click();
			assert.equal(view.searchDate.grain, grain); assert.ok(view.dateBar.textContent.includes('—'));
		}
		view.toggleSearch();
		// Pending descendants block both checkbox surfaces, even when hidden as a project.
		view.setFilter('all');
		const guardedOrder = [...store.state.order], guardedFacts = store.facts();
		await store.toggleDevelopmentProject(family); await view.reload();
		assert.equal(view.list.querySelector(`[data-id="${children[0]}"]`), null);
		view.list.querySelector(`[data-id="${family}"] input`).click(); await settle();
		assert.equal(window.notices.at(-1), '需先完成所有下级事项');
		assert.equal(store.items.find((x: any) => x.id === family).completedAt, null);
		assert.deepEqual(store.state.order, guardedOrder); assert.deepEqual(store.facts(), guardedFacts);
		await store.toggleDevelopmentProject(family); await view.reload();
		// Complete in detail flushes both fields, keeps the panel and children, and can undo.
		await view.select(family);
		view.editing.title.value = '详情勾选前的标题'; view.editing.body.value = '保存中的正文\n下一行';
		view.detail.querySelector('.gvkit-arrange-detail-title-row input').click(); await settle();
		assert.equal(window.notices.at(-1), '需先完成所有下级事项');
		assert.equal(view.detail.querySelector('.gvkit-arrange-detail-title-row input').checked, false);
		assert.equal(store.items.find((x: any) => x.id === family).completedAt, null);
		await store.complete(descendant, true);
		await store.complete(children[0], true); await store.complete(children[1], true); await store.complete(children[3], true);
		// Undoing a grandchild beneath a completed child must still prevent parent completion.
		await store.complete(descendant, false);
		await view.toggleComplete(family);
		assert.equal(window.notices.at(-1), '需先完成所有下级事项');
		assert.equal(store.items.find((x: any) => x.id === family).completedAt, null);
		await store.complete(descendant, true);
		await view.toggleComplete(family);
		assert.equal(view.selected, family); assert.equal(view.detail.hidden, false);
		assert.ok(view.detail.querySelector('.gvkit-arrange-detail-title-row.is-completed'));
		await fresh.load();
		assert.equal(fresh.items.find((x: any) => x.id === family).body, '保存中的正文\n下一行');
		assert.ok(fresh.items.find((x: any) => x.id === children[0]).completedAt);
		view.detail.querySelector('.gvkit-arrange-detail-title-row input').click(); await settle();
		assert.equal(store.items.find((x: any) => x.id === family).completedAt, null);
		assert.equal(view.editing.title.value, '详情勾选前的标题');
		view.editing.body.value = '不能丢失的正文'; fail = true;
		await view.toggleComplete(family);
		assert.equal(store.items.find((x: any) => x.id === family).completedAt, null);
		assert.equal(view.editing.body.value, '不能丢失的正文'); assert.equal(view.editing.error.hidden, false);
		fail = false; await view.saveEdit();
		// Colors span source lines even when the editor opens via empty detail space.
		const coloredBody = '**粗体** ~={gv-blue}第一行\n[第二行](https://example.com)=~\n~={gv-bg-purple}紫底\n第三行=bg~\n`~={gv-blue}代码=~`';
		await store.edit(family, '标色焦点回归', coloredBody, null); await view.select(family);
		const coloredEditor = view.editing.body;
		const visibleColors = () => {
			const content = coloredEditor.editor.contentDOM;
			assert.equal(content.querySelector('.gvkit-text-blue')?.textContent, '第一行');
			assert.ok(content.querySelector('.gvkit-bg-purple'));
			assert.equal(content.querySelector('strong')?.textContent, '粗体');
			assert.equal(content.querySelector('a')?.getAttribute('href'), 'https://example.com');
			assert.equal(content.querySelector('code')?.textContent, '~={gv-blue}代码=~', 'code remains literal');
			assert.equal(content.textContent.replace('~={gv-blue}代码=~', '').includes('gv-'), false);
			assert.equal(coloredEditor.value, coloredBody, 'source is never rewritten');
		};
		visibleColors();
		view.detailScroll.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); visibleColors();
		assert.equal(coloredEditor.focused, true);
		view.input.focus(); await view.saveEdit(); visibleColors();
		coloredEditor.hidden = false; coloredEditor.focus(); visibleColors();
		coloredEditor.editor.dispatch({ selection: { anchor: coloredBody.indexOf('第一行'), head: coloredBody.indexOf('第二行') + 3 } });
		assert.equal(coloredEditor.editor.state.sliceDoc(coloredEditor.editor.state.selection.main.from, coloredEditor.editor.state.selection.main.to), '第一行\n[第二行');
		visibleColors();
		const codeThenColor = '`~={gv-blue}literal`\n~={gv-blue}real=~\n```\n~={gv-bg-purple}literal\n```\n~={gv-bg-purple}real background=bg~';
		coloredEditor.value = codeThenColor;
		assert.equal(coloredEditor.editor.contentDOM.querySelector('.gvkit-text-blue')?.textContent, 'real');
		assert.equal(coloredEditor.editor.contentDOM.querySelector('.gvkit-bg-purple')?.textContent, 'real background');
		assert.equal(coloredEditor.value, codeThenColor);
		coloredEditor.editor.dispatch({ selection: { anchor: 0 } });
		coloredEditor.editor.contentDOM.blur(); await view.saveEdit(); await view.select(null);
		window.document.getSelection()?.removeAllRanges();
		// One live Markdown tree owns native caret hit testing before and after blur.
		const originalMarkdown = '## 标题\n\n第一段 **加粗文字** 尾部\n\n第二行文字';
		await store.edit(family, '光标标题', originalMarkdown, null); await view.select(family);
		const editorSurface = view.editing.body.editor.contentDOM;
		const parsedMarkup = editorSurface.innerHTML;
		view.editing.body.focus(originalMarkdown.indexOf('第二行文字') + 2);
		assert.equal(view.editing.body.editor.state.selection.main.head, originalMarkdown.indexOf('第二行文字') + 2);
		view.input.focus(); await view.saveEdit();
		assert.equal(view.editing.body.editor.contentDOM, editorSurface);
		assert.equal(editorSurface.innerHTML, parsedMarkup, 'focus and blur keep headings/emphasis/layout markup intact');
		assert.equal(view.editing.body.value, originalMarkdown);
		// The live parsed surface must also own Markdown editing commands:
		// a decorative bullet alone must never replace actual list continuation.
		const live = view.editing.body;
		const pressLiveEnter = () => {
			const event = new window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true });
			live.editor.contentDOM.dispatchEvent(event);
			assert.equal(event.defaultPrevented, true, 'Markdown Enter command is registered on the real edit surface');
		};
		for (const [source, next] of [
			['- 香蕉', '- 香蕉\n- '], ['* 香蕉', '* 香蕉\n* '], ['+ 香蕉', '+ 香蕉\n+ '],
			['  - 香蕉', '  - 香蕉\n  - '], ['- [ ] 香蕉', '- [ ] 香蕉\n- [ ] '],
			['7. 香蕉', '7. 香蕉\n8. '], ['普通香蕉', '普通香蕉\n'],
		] as const) {
			live.value = source; live.focus(source.length); pressLiveEnter();
			assert.equal(live.value, next, `visible Markdown Enter: ${source}`);
		}
		live.value = '- 香蕉\n- '; live.focus(live.value.length); pressLiveEnter();
		assert.equal(live.value, '- 香蕉\n', 'an empty list item exits the list instead of appending an empty marker');
		live.value = '- [x] 完成清单\n- [ ] 待办清单';
		assert.equal(editorSurface.querySelectorAll('input[type=checkbox]').length, 2);
		assert.equal(editorSurface.textContent.includes('•'), false, 'task checkboxes do not gain an extra list bullet');
		assert.match(editorSurface.querySelector('.gvkit-arrange-task-done').textContent, /完成清单/);
		// E correction: preserve real Markdown semantics, not just equal focus states.
		for (const [source, labels] of [
			['1. 第一步\n1. 第二步\n1. 第三步', ['1.', '2.', '3.']],
			['7. 第一步\n1. 第二步', ['7.', '8.']],
		] as const) {
			view.editing.body.value = source;
			assert.deepEqual([...editorSurface.querySelectorAll('.gvkit-arrange-list-marker')].map(el => el.textContent), labels);
			assert.equal(view.editing.body.value, source);
		}
		const tableSource = '| 项目 | 结果 |\n| --- | --- |\n| 很长很长的第一列中文内容 | 甲 |\n| 短 | 乙 |';
		view.editing.body.value = tableSource;
		assert.equal(editorSurface.querySelectorAll('.gvkit-arrange-table-row').length, 3);
		assert.deepEqual([...editorSurface.querySelectorAll('.gvkit-arrange-table-cell')].map(el => el.textContent), ['项目', '结果', '很长很长的第一列中文内容', '甲', '短', '乙']);
		assert.equal(view.editing.body.value, tableSource);
		for (const html of ['<div>\n<strong>加粗文字</strong>\n</div>', '<div>\n<strong>加粗文字</strong>\n</div>\n']) {
			view.editing.body.value = html;
			assert.equal(editorSurface.querySelector('strong')?.textContent, '加粗文字');
			assert.equal(editorSurface.textContent.trim(), '加粗文字');
			assert.ok(live.dom.nextElementSibling?.matches('.gvkit-arrange-body-copy'), 'structural HTML closing lines do not hide the existing copy action');
			const markup = editorSurface.innerHTML;
			view.editing.body.focus(html.indexOf('加粗文字')); view.input.focus();
			assert.equal(editorSurface.innerHTML, markup); assert.equal(view.editing.body.value, html);
		}
		const opened: string[] = [], oldOpen = window.open;
		window.open = ((href: string) => { opened.push(href); return null; }) as any;
		view.editing.body.value = '[链接](https://example.com)'; view.input.focus();
		const link = view.editing.body.editor.contentDOM.querySelector('a'); assert.ok(link);
		link.click(); assert.equal(opened.at(-1), 'https://example.com');
		assert.equal(view.editing.body.focused, false, 'link activation does not demand an editing step');
		window.open = oldOpen; view.editing.body.value = originalMarkdown; await view.saveEdit();
		// Batch four: the date region reuses the date operation; copying never edits the item.
		const originalCopyDate = store.items.find((x: any) => x.id === family).date;
		await store.setDate(family, '2026-10-28'); await view.reload();
		const beforeCopy = await vault.read(files.get(store.items.find((x: any) => x.id === family).path));
		const dateRegion = root.querySelector<HTMLButtonElement>('.gvkit-arrange-detail-date')!;
		assert.equal(dateRegion.tagName, 'BUTTON'); assert.equal(dateRegion.hidden, false);
		dateRegion.click();
		assert.ok(window.document.querySelector('.gvkit-arrange-date-menu .gvkit-arrange-calendar-days'));
		window.document.querySelector('.gvkit-arrange-date-menu')!.remove();
		view.itemMenu(store.items.find((x: any) => x.id === family), new window.MouseEvent('click'));
		const batch4Menu = window.document.querySelector('.gvkit-arrange-item-menu')!;
		assert.equal(batch4Menu.textContent!.includes('Markdown'), false);
		const copyTitle = [...batch4Menu.querySelectorAll<HTMLButtonElement>('.gvkit-arrange-menu-action')].find(button => button.textContent === '复制标题')!;
		copyTitle.click(); await new Promise(resolve => setTimeout(resolve, 0));
		assert.equal(copied.at(-1), '光标标题');
		let copyBody = root.querySelector<HTMLButtonElement>('.gvkit-arrange-body-copy')!;
		assert.ok(copyBody); copyBody.click(); await new Promise(resolve => setTimeout(resolve, 0));
		assert.equal(copied.at(-1), '光标标题\n\n## 标题\n\n第一段 **加粗文字** 尾部\n\n第二行文字');
		assert.equal(view.editing.body.hidden, false, 'copy leaves the shared Markdown surface visible');
		view.renderBody(); view.renderBody();
		await new Promise(resolve => setTimeout(resolve, 0));
		assert.equal(root.querySelectorAll('.gvkit-arrange-body-copy').length, 1, 'repeated body refreshes retain only one copy widget');
		assert.equal(await vault.read(files.get(store.items.find((x: any) => x.id === family).path)), beforeCopy);
		// Copy follows the final editable line, including a trailing blank line.
		for (const markdown of ['段落**最后字**', '- 列表最后字', '末尾[链接](https://example.com)', '末行\n']) {
			view.editing.body.value = markdown; view.renderBody();
			await new Promise(resolve => setTimeout(resolve, 0));
			copyBody = root.querySelector<HTMLButtonElement>('.gvkit-arrange-body-copy')!;
			assert.ok(copyBody); assert.equal(copyBody.closest('a, .cm-line'), null);
			assert.equal(view.editing.body.dom.nextElementSibling, copyBody);
			assert.equal(view.editing.body.editor.state.doc.toString(), markdown);
		}
		copyFails = true; copyBody.click(); await new Promise(resolve => setTimeout(resolve, 0));
		assert.equal((window as any).notices.at(-1), '复制出错，请重试'); copyFails = false;
		view.editing.title.value = '正在编辑的标题';
		view.action('copy', store.items.find((x: any) => x.id === family), new window.MouseEvent('click'));
		await new Promise(resolve => setTimeout(resolve, 0)); assert.equal(copied.at(-1), '正在编辑的标题');
		view.editing.title.value = '光标标题';
		view.editing.body.value = ''; view.renderBody(); await new Promise(resolve => setTimeout(resolve, 0));
		assert.equal(root.querySelector('.gvkit-arrange-body-copy'), copyBody, 'empty notes keep the same copy action');
		view.editing.body.value = '## 标题\n\n第一段 **加粗文字** 尾部\n\n第二行文字'; view.renderBody();
		await store.setDate(family, originalCopyDate);
		// Settings update the existing editor, and new Store reads all preferences from Markdown.
		const preferences = { listFontSize: 14, rowHeight: 40, rowDividers: false, gripHeight: 56, gripWidth: 96,
			toolbarHeight: 56, parentFontSize: 18, closeThreshold: 10, selectionColor: 'purple' };
		await store.configure(preferences); view.applyComposerSettings(); view.paintLists(); await fresh.load();
		for (const [key, value] of Object.entries(preferences)) assert.equal(fresh.state[key], value);
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-row-slot'), '20px');
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-grip-height'), '56px');
		assert.equal(root.dataset.rowDividers, 'false');
		assert.equal(view.headline.dataset.selectionColor, 'purple');
		assert.equal(view.headline.dataset.color, 'gold');
		view.toggleSearch(); assert.equal(view.headline.getAttribute('aria-pressed'), 'false'); view.toggleSearch();
		// The date label refreshes even while the title stays focused and un-replaced.
		view.editing.title.focus(); const stableTitle = view.editing.title;
		await view.run(() => store.setDate(family, today));
		assert.equal(view.editing.title, stableTitle);
		assert.match(view.detail.querySelector('.gvkit-arrange-detail-date').textContent, /^今天，/);
		await view.run(() => store.setDate(family, null));
		assert.equal(view.detail.querySelector('.gvkit-arrange-detail-date').hidden, true);
		// A keyboard-sized area can reach even the lowest threshold; cancel restores height.
		view.area.getBoundingClientRect = () => ({ height: 200 } as any);
		view.detail.getBoundingClientRect = () => ({ height: 96 } as any);
		const grip = view.detail.querySelector('.gvkit-arrange-panel-grip'); grip.setPointerCapture = () => {};
		pointer(grip, 'pointerdown', 30, 10); pointer(grip, 'pointermove', 30, 100);
		assert.equal(view.detail.style.height, '6px');
		pointer(grip, 'pointercancel', 30, 100); assert.equal(view.detail.hidden, false); assert.equal(view.detail.style.height, '');
		pointer(grip, 'pointerdown', 30, 100); pointer(grip, 'pointermove', 30, 20); pointer(grip, 'pointerup', 30, 20);
		assert.equal(view.full, true); assert.equal(view.detail.style.height, '100%');
		pointer(grip, 'pointerdown', 30, 10); pointer(grip, 'pointermove', 30, 20); pointer(grip, 'pointerup', 30, 20);
		assert.equal(view.full, false); assert.equal(view.detail.style.height, '86px');
		view.editing.body.value = '拖动关闭前编辑';
		view.list.scrollTop = 123; input.value = '拖动仍保留新增草稿';
		pointer(grip, 'pointerdown', 30, 10); pointer(grip, 'pointermove', 30, 100); pointer(grip, 'pointerup', 30, 100);
		await settle();
		assert.equal(view.selected, null); assert.equal(view.detail.hidden, true);
		assert.equal(view.list.scrollTop, 123); assert.equal(input.value, '拖动仍保留新增草稿');
		await fresh.load(); assert.equal(fresh.items.find((x: any) => x.id === family).body, '拖动关闭前编辑');
		// A horizontal swipe must never override the configured list shortcut set.
		view.setFilter('all'); await store.configure({ rowActions: ['top'] }); view.applyComposerSettings(); view.paintLists();
		const icons = () => [...view.list.querySelectorAll('.gvkit-arrange-row[data-id]')].map((row: any) => [...row.querySelectorAll('.gvkit-arrange-icon')].map((button: any) => button.getAttribute('aria-label')));
		const configuredIcons = icons();
		label = view.list.querySelector('.gvkit-arrange-title');
		pointer(label, 'pointerdown', 150, 30); pointer(window.document, 'pointermove', 70, 30); pointer(window.document, 'pointerup', 70, 30);
		assert.deepEqual(icons(), configuredIcons);
		await view.reload(); assert.deepEqual(icons(), configuredIcons);
		assert.ok(icons().every((row: string[]) => row.length <= 1 && row.every(name => name === '置顶')));
		// New density/detail settings persist in the same state and retain editing nodes.
		await view.select(family);
		const editor = view.editing.title; editor.value = '字体改变也保留此标题'; editor.focus();
		const compact = { rowHeight: 24, listFontSize: 14, detailFontSize: 16, bodyFontSize: 20, dateFontSize: 15, rowIconGap: 0, detailIconGap: 2 };
		await store.configure(compact); view.applyComposerSettings(); view.paintLists(); await fresh.load();
		for (const [key, value] of Object.entries(compact)) assert.equal(fresh.state[key], value);
		assert.equal(view.editing.title, editor); assert.equal(editor.value, '字体改变也保留此标题');
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-row-height'), '24px');
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-detail-checkbox'), '15.2px');
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-detail-icon'), '17px');
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-detail-slot'), '19px');
		await store.setDate(family, today); view.paintLists();
		let hint = view.list.querySelector('[data-id="' + family + '"] .gvkit-arrange-row-date');
		assert.equal(hint.textContent, '今天'); assert.equal(hint.classList.contains('is-overdue'), false);
		await store.setDate(family, '2020-01-01'); view.paintLists();
		hint = view.list.querySelector('[data-id="' + family + '"] .gvkit-arrange-row-date');
		assert.equal(hint.classList.contains('is-overdue'), true);
		await view.toggleComplete(family);
		assert.equal(view.detail.querySelector('.gvkit-arrange-detail-date').textContent.includes('逾期'), false);
		// Date operations close after persistence on desktop and mobile; clear stays open.
		for (const isMobile of [true, false]) {
			const { Platform } = await import(pathToFileURL(join(dir, 'view.mjs')).href);
			Platform.isMobileApp = isMobile;
			await store.setDate(second, '2028-01-31');
			const preserved = store.items.find((x: any) => x.id === second);
			const order = [...store.state.order];
			const openDate = () => {
				view.dateMenu(store.items.find((x:any)=>x.id===second),new window.MouseEvent('click'));
				return (window as any).lastModal.contentEl as HTMLElement;
			};
			let panel=openDate();
			assert.deepEqual([...panel.querySelectorAll('.gvkit-arrange-date-actions button')].map(x=>x.textContent),['今天','明天','后天','下周']);
			assert.deepEqual([...panel.querySelectorAll('.gvkit-arrange-date-shifts button')].map(x=>x.textContent),['+1天','-1天','+1周','+1月']);
			assert.ok(panel.querySelector('.gvkit-arrange-date-heading [aria-label="重复"]'));
			assert.equal(panel.querySelector('[aria-label="选择日期"]'),null);
			const waitDate = async (date:string|null,closed=true) => {
				for(let n=0;n<300&&(store.items.find((x:any)=>x.id===second).date!==date||view.busy||(closed&&panel.isConnected));n++)await new Promise(r=>setTimeout(r,5));
				assert.equal(store.items.find((x:any)=>x.id===second).date,date);
				assert.equal(panel.isConnected,!closed);
			};
			(panel.querySelector('[aria-label="推一月"]') as HTMLButtonElement).click();await waitDate('2028-02-29');
			panel=openDate();(panel.querySelector('[aria-label="推一天"]') as HTMLButtonElement).click();
			assert.ok(panel.textContent!.includes('2028-03-01'));await waitDate('2028-03-01');
			panel=openDate();(panel.querySelector('[aria-label="清除日期"]') as HTMLButtonElement).click();await waitDate(null,false);
			assert.equal(panel.querySelector('.gvkit-arrange-calendar-days [aria-pressed="true"]'),null);
			for(const [label,days] of [['今天',0],['明天',1],['后天',2],['下周',7]] as const){
				if(!panel.isConnected)panel=openDate();
				(panel.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement).click();
				await waitDate(new Date(Date.parse(today+'T12:00:00Z')+days*86400000).toISOString().slice(0,10));
			}
			panel=openDate();const calendar=panel.querySelector('.gvkit-arrange-calendar')!;
			(calendar.querySelector('[aria-label="下个月"]') as HTMLButtonElement).click();
			const selected=calendar.querySelector('.gvkit-arrange-calendar-days button') as HTMLButtonElement;
			const selectedDate=selected.getAttribute('aria-label');selected.click();await waitDate(selectedDate);
			assert.deepEqual(store.state.order,order);assert.equal(store.items.find((x:any)=>x.id===second).pinned,preserved.pinned);
		}
		const { Platform } = await import(pathToFileURL(join(dir, 'view.mjs')).href); Platform.isMobileApp=true;
		view.input.value='带日期草稿'; view.updateComposer(); view.createDateButton.click();
		const draftPanel = [...window.document.querySelectorAll('.gvkit-arrange-date-menu')].at(-1)!;
		(draftPanel.querySelector('[aria-label="推一天"]') as any).click();
		await new Promise(r=>setTimeout(r,280)); assert.ok(view.draftDate); assert.equal(view.input.value,'带日期草稿');
		draftPanel.remove(); view.draftDate=null; view.input.value=''; view.updateComposer();
		// One left swipe invokes only the selected action on release, with mouse-compatible coordinates.
		await view.select(null); await store.configure({ swipeAction: 'date', pullDownClose: true }); view.paintLists();
		const touch = (el: any, type: string, x: number, y: number, count = 1) => {
			const points = Array.from({ length: count }, (_, identifier) => ({ identifier, clientX: x, clientY: y }));
			return el.dispatchEvent(new window.TouchEvent(type, { bubbles: true, cancelable: true,
				touches: type === 'touchend' || type === 'touchcancel' ? [] : points, changedTouches: points } as any));
		};
		const gesture = (el: any, dx: number, dy = 0, cancel = false) => {
			touch(el, 'touchstart', 180, 60); touch(el, 'touchmove', 180 + dx, 60 + dy);
			touch(el, cancel ? 'touchcancel' : 'touchend', 180 + dx, 60 + dy);
		};
		label = view.list.querySelector(`[data-id="${second}"] .gvkit-arrange-title`);
		const dateBefore = store.items.find((x: any) => x.id === second).date;
		let menuCount = (window as any).dateMenus;
		touch(label, 'touchstart', 180, 60); touch(label, 'touchmove', 100, 62);
		assert.equal((window as any).dateMenus, menuCount);
		touch(label, 'touchend', 100, 62); label.click();
		assert.equal((window as any).dateMenus, ++menuCount); assert.equal(view.selected, null);
		assert.equal(store.items.find((x: any) => x.id === second).date, dateBefore);
		for (const [dx, dy, cancel] of [[-80, 0, true], [-10, 80, false], [80, 0, false], [-30, 0, false]] as const) gesture(label, dx, dy, cancel);
		assert.equal((window as any).dateMenus, menuCount);
		await store.configure({ swipeAction: 'none' }); gesture(label, -80);
		assert.equal((window as any).dateMenus, menuCount);
		await store.configure({ swipeAction: 'date' });
		await store.setParent(first, parent);
		await view.select(parent);
		const childLabel = view.children.querySelector('.gvkit-arrange-title');
		gesture(childLabel, -80); assert.equal((window as any).dateMenus, ++menuCount);
		// A scroll that merely reaches the top cannot close; only a fresh pull can.
		(window.document.activeElement as any)?.blur();
		let scroller = view.detailScroll;
		scroller.scrollTop = 90; touch(scroller, 'touchstart', 100, 50); scroller.scrollTop = 0;
		touch(scroller, 'touchmove', 100, 160); touch(scroller, 'touchend', 100, 160); await settle();
		assert.equal(view.selected, parent);
		for (const target of [view.editing.title, view.children.querySelector('.gvkit-arrange-title')]) {
			gesture(target, 0, 100); await settle(); assert.equal(view.selected, parent);
		}
		gesture(scroller, 0, 100, true); await settle(); assert.equal(view.selected, parent);
		gesture(scroller, 90, 0); await settle(); assert.equal(view.selected, parent);
		gesture(scroller, 0, 30); await settle(); assert.equal(view.selected, parent);
		view.editing.title.focus(); gesture(scroller, 0, 100); await settle(); assert.equal(view.selected, parent);
		view.editing.title.blur(); view.editing.composing = true;
		gesture(scroller, 0, 100); await settle(); assert.equal(view.selected, parent); view.editing.composing = false;
		await store.configure({ pullDownClose: false }); gesture(scroller, 0, 100); await settle(); assert.equal(view.selected, parent);
		await store.configure({ pullDownClose: true });
		view.editing.body.value = '下拉关闭保存正文'; view.list.scrollTop = 77; input.value = '新增草稿不丢';
		gesture(scroller, 0, 100); await settle();
		assert.equal(view.selected, null); assert.equal(view.list.scrollTop, 77); assert.equal(input.value, '新增草稿不丢');
		await fresh.load(); assert.equal(fresh.items.find((x: any) => x.id === parent).body, '下拉关闭保存正文');
		await view.select(parent); view.editing.title.value = ''; gesture(view.detailScroll, 0, 100); await settle();
		assert.equal(view.selected, parent, 'invalid draft prevents pull-close'); view.editing.title.value = '父归档前标题';
		// Dual quick toggles remain independent; archive defaults stay hidden.
		await store.configure({ rowActions: ['date'], detailActions: ['date'] }); view.paintLists();
		view.itemMenu(store.items.find((x: any) => x.id === parent), new window.MouseEvent('click'));
		const archiveMenu = window.document.querySelector('.gvkit-arrange-item-menu:last-child')!;
		const rowArchive = archiveMenu.querySelector<HTMLElement>('[aria-label="列表显示归档"]')!;
		const detailArchive = archiveMenu.querySelector<HTMLElement>('[aria-label="详情显示归档"]')!;
		assert.equal(rowArchive.getAttribute('aria-checked'), 'false'); assert.equal(detailArchive.getAttribute('aria-checked'), 'false');
		rowArchive.click(); await settle(); assert.ok(store.state.rowActions.includes('archive')); assert.ok(!store.state.detailActions.includes('archive'));
		detailArchive.click(); await settle(); assert.ok(store.state.detailActions.includes('archive'));
		archiveMenu.remove();
		fail = true; view.action('archive', store.items.find((x: any) => x.id === parent), new window.MouseEvent('click')); await settle();
		assert.equal(view.selected, parent); assert.equal(view.editing.title.value, '父归档前标题'); assert.ok(store.items.some((x: any) => x.id === parent));
		fail = false; view.action('archive', store.items.find((x: any) => x.id === parent), new window.MouseEvent('click')); await settle();
		assert.equal(view.selected, null); assert.ok(!store.items.some((x: any) => x.id === parent)); assert.equal(input.value, '新增草稿不丢');
		await view.select(first); assert.equal(view.detail.querySelector('.gvkit-arrange-parent-name'), null);
		view.editing.title.value = '父项归档后仍能保存'; assert.equal(await view.saveEdit(), true);
		await view.select(null); await store.configure({ swipeAction: 'archive' }); view.paintLists();
		label = view.list.querySelector(`[data-id="${second}"] .gvkit-arrange-title`); gesture(label, -80); await settle();
		assert.ok(!store.items.some((x: any) => x.id === second));
		const navParent = await store.create('正在编辑的子项之父', null);
		const navChild = await store.create('保留编辑节点的子项', navParent);
		await view.select(navChild); const navEditor = view.editing.title; navEditor.focus();
		view.action('archive', store.items.find((x: any) => x.id === navParent), new window.MouseEvent('click')); await settle();
		assert.equal(view.selected, navChild); assert.equal(view.editing.title, navEditor);
		assert.equal(view.detail.querySelector('.gvkit-arrange-parent-name'), null, 'archiving from the main list removes stale parent navigation without replacing the child editor');
		navEditor.value = '编辑不中断'; assert.equal(await view.saveEdit(), true);
		// Pending acceptance uses the existing menu and the same empty blue box in both views.
		await view.select(null); view.searchOpen = false; view.filter = 'all'; view.searchInput.value = '';
		const reviewId = await store.create('AI整理资料，等待制作人验收', null);
		await store.setDate(reviewId, '2026-10-26');
		await store.configure({ rowActions: ['developmentCompleted'], detailActions: ['developmentCompleted'] });
		await view.select(reviewId);
		const reviewBefore = { ...store.items.find((x: any) => x.id === reviewId) };
		assert.equal(reviewBefore.developmentProject, false, 'AI执行标记适用于普通事项');
		const reviewFacts = store.facts(), reviewOrder = [...store.state.order];
		const style = window.document.createElement('style'); style.textContent = await readFile('styles.css', 'utf8'); window.document.head.append(style);
		for (const [mobile, expected] of [[true, true], [true, false], [false, true], [false, false]] as const) {
			(await import(pathToFileURL(join(dir, 'view.mjs')).href)).Platform.isMobileApp = mobile;
			view.itemMenu(store.items.find((x: any) => x.id === reviewId), new window.MouseEvent('click'));
			const reviewMenu = window.document.querySelector('.gvkit-arrange-item-menu:last-child')!;
			const action = [...reviewMenu.querySelectorAll<HTMLButtonElement>('.gvkit-arrange-menu-action')].find(el => el.textContent === (expected ? 'AI已执行' : '取消AI已执行'))!;
			assert.equal(action.getAttribute('aria-pressed'), String(!expected)); action.click(); await settle();
			const current = { ...store.items.find((x: any) => x.id === reviewId) };
			assert.equal(current.developmentCompleted, expected);
			assert.deepEqual({ ...current, developmentCompleted: false }, reviewBefore);
			assert.deepEqual(store.facts(), reviewFacts); assert.deepEqual(store.state.order, reviewOrder);
			const boxes = [view.list.querySelector(`[data-id="${reviewId}"] input`), view.detail.querySelector('.gvkit-arrange-detail-title-row input')];
			for (const box of boxes) {
				assert.equal(box.checked, false);
				assert.equal(box.classList.contains('is-development-completed'), expected);
				if (expected) assert.equal(window.getComputedStyle(box).borderTopColor, '#2563eb');
			}
			for (const button of [view.list.querySelector(`[data-id="${reviewId}"] [aria-label="AI已执行"]`), view.detail.querySelector('[aria-label="AI已执行"]')])
				assert.equal(button.classList.contains('is-active'), expected);
		}
		// Both configured quick actions work for non-development tasks on both platforms.
		for (const mobile of [true, false]) {
			(await import(pathToFileURL(join(dir, 'view.mjs')).href)).Platform.isMobileApp = mobile;
			view.paintLists(); view.paintDetailActions();
			for (const area of [view.list, view.detail]) {
				area.querySelector(area === view.list ? `[data-id="${reviewId}"] [aria-label="AI已执行"]` : '[aria-label="AI已执行"]').click(); await settle();
				const marked = area === view.list;
				assert.equal(store.items.find((x: any) => x.id === reviewId).developmentCompleted, marked);
				assert.equal(view.detail.querySelector('.gvkit-arrange-detail-title-row input').checked, false);
			}
		}
		(await import(pathToFileURL(join(dir, 'view.mjs')).href)).Platform.isMobileApp = true;
		// External edits refresh the existing detail editor, and manual acceptance remains normal.
		await store.toggleDevelopmentCompleted(reviewId); await view.reload();
		assert.equal(view.detail.querySelector('.is-development-completed').checked, false);
		view.detail.querySelector('.gvkit-arrange-detail-title-row input').click(); await settle();
		assert.ok(store.items.find((x: any) => x.id === reviewId).completedAt);
		assert.equal(view.detail.querySelector('.is-development-completed'), null);
		assert.equal(view.detail.querySelector('.gvkit-arrange-detail-title-row input').checked, true);
		await view.toggleComplete(reviewId);
		assert.equal(store.items.find((x: any) => x.id === reviewId).date, reviewBefore.date);
		assert.equal(view.detail.querySelector('.is-development-completed').checked, false);
		// Dispatch DOM key events: same button path, no duplicate while a disk write is pending.
		await view.select(null);
		const platform = (await import(pathToFileURL(join(dir, 'view.mjs')).href)).Platform;
		platform.isMobileApp = false;
		// Desktop presses need no stationary long hold before entering the existing drop path.
		view.paintLists();
		const free = store.state.order.filter((id: string) => !store.items.find((i: any) => i.id === id).pinned);
		const mouseId = free[0], dropId = free.at(-1);
		const mouseLabel = view.list.querySelector(`[data-id="${mouseId}"] .gvkit-arrange-title`);
		const mouseDrop = view.list.querySelector(`[data-id="${dropId}"]`);
		mouseDrop.getBoundingClientRect = () => ({ top: 100, height: 48 });
		window.document.elementFromPoint = () => mouseDrop;
		pointer(mouseLabel, 'pointerdown', 100, 20);
		pointer(window.document, 'pointermove', 100, 140);
		assert.equal(mouseLabel.parentElement.classList.contains('is-dragging'), true);
		assert.equal(mouseDrop.classList.contains('is-drop-target'), true);
		pointer(window.document, 'pointerup', 100, 140); await settle();
		assert.equal(store.state.order.at(-1), mouseId);
		assert.equal(view.selected, null, 'drop does not open a detail');
		const key = (options: any = {}) => {
			const event = new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...options });
			input.dispatchEvent(event); return event;
		};
		input.value = 'CtrlEnter仅一次'; input.dispatchEvent(new window.Event('input'));
		assert.equal(key().defaultPrevented, false);
		assert.equal(key({ ctrlKey: true, isComposing: true }).defaultPrevented, false);
		let releaseCreate!: () => void;
		const createGate = new Promise<void>(resolve => { releaseCreate = resolve; });
		const originalCreate = store.create.bind(store); let createCalls = 0;
		store.create = async (...args: any[]) => { createCalls++; await createGate; return originalCreate(...args); };
		let bubbled = 0; const bubble = () => { bubbled++; }; root.addEventListener('keydown', bubble);
		assert.equal(key({ ctrlKey: true }).defaultPrevented, true);
		key({ ctrlKey: true }); key({ ctrlKey: true, repeat: true }); view.createButton.click();
		assert.equal(createCalls, 1); assert.equal(bubbled, 0);
		releaseCreate(); await settle(); await new Promise(resolve => setTimeout(resolve, 0));
		assert.equal(store.items.filter((x: any) => x.title === 'CtrlEnter仅一次').length, 1);
		assert.equal(input.value, '');
		input.value = '按住键期间的新草稿'; input.dispatchEvent(new window.Event('input'));
		key({ ctrlKey: true, repeat: true }); assert.equal(createCalls, 1);
		key({ metaKey: true }); await settle(); await new Promise(resolve => setTimeout(resolve, 0));
		assert.equal(createCalls, 2, 'Cmd+Enter remains supported');
		platform.isMobileApp = true; input.value = '手机点击'; input.dispatchEvent(new window.Event('input')); view.createButton.click();
		await settle(); await new Promise(resolve => setTimeout(resolve, 0));
		assert.equal(createCalls, 3); assert.equal(store.items.filter((x: any) => x.title === '手机点击').length, 1);
		// A native host can consume Ctrl+Enter at window capture before the input.
		// Exercise the view Scope callback at that exact boundary.
		let scopeHandled = 0;
		const hostShortcut = (event: any) => {
			if (event.key !== 'Enter') return;
			const handler = view.scope.handlers.find((value: any) => value.key === 'Enter');
			if (handler.func(event) === false) {
				scopeHandled++; event.preventDefault(); event.stopImmediatePropagation();
			}
		};
		window.addEventListener('keydown', hostShortcut, true);
		input.value = '宿主Scope输入'; input.dispatchEvent(new window.Event('input'));
		input.dispatchEvent(new window.CompositionEvent('compositionstart', { bubbles: true }));
		key({ ctrlKey: true }); assert.equal(createCalls, 3, 'IME composition also guards native scope');
		input.dispatchEvent(new window.CompositionEvent('compositionend', { bubbles: true }));
		key({ ctrlKey: true }); await settle(); await new Promise(resolve => setTimeout(resolve, 0));
		assert.equal(scopeHandled, 1); assert.equal(createCalls, 4);
		assert.equal(store.items.filter((x: any) => x.title === '宿主Scope输入').length, 1);
		assert.equal(input.value, '');
		window.removeEventListener('keydown', hostShortcut, true);
		root.removeEventListener('keydown', bubble); store.create = originalCreate;
		// Feedback is tied to saved completion, from both checkbox surfaces.
		let prepared = 0, played = 0;
		view.feedback = { prepare: () => { prepared++; }, play: () => {
			assert.ok(store.items.find((x: any) => x.id === reviewId).completedAt);
			played++;
		}, close: () => {} };
		await view.select(reviewId);
		view.detail.querySelector('.gvkit-arrange-detail-title-row input').click(); await settle();
		assert.equal(played, 1); assert.equal(prepared, 1);
		assert.equal(await store.complete(reviewId, true), false, 'already completed by another device is not a new completion');
		await view.toggleComplete(reviewId); assert.equal(played, 1, 'undo is silent');
		fail = true; await view.toggleComplete(reviewId); fail = false;
		assert.equal(played, 1, 'failed save is silent');
		assert.equal(store.items.find((x: any) => x.id === reviewId).completedAt, null);
		view.list.querySelector(`[data-id="${reviewId}"] input`).click(); await settle();
		assert.equal(played, 2);
		await view.toggleComplete(reviewId);
		await store.toggleDevelopmentCompleted(reviewId); await view.reload();
		assert.equal(played, 2, 'development and reload are silent');
		// A second device reads/writes its own configuration bytes, then the
		// existing Vault transport delivers those bytes to this open view.
		const statePath = 'settings/gvkit/arrange.md', stateFile = files.get(statePath);
		let otherDeviceBytes = await vault.read(stateFile);
		const otherVault = { ...vault,
			read: (file: any) => file.path === statePath ? Promise.resolve(otherDeviceBytes) : vault.read(file),
			process: async (file: any, change: (s: string) => string) => {
				assert.equal(file.path, statePath); otherDeviceBytes = change(otherDeviceBytes);
			} };
		const otherDevice = new ArrangeStore({ ...app, vault: otherVault }); await otherDevice.load();
		assert.deepEqual(otherDevice.state, store.state, 'all settings travel in the single Markdown file');
		await otherDevice.configure({ listFontSize: 21, pinColor: 'purple', composerMaxRows: 4,
			bodyPlaceholder: '另一设备同步提示', bodyMinRows: 5, timezone: 'Asia/Shanghai', rowActions: ['copy', 'top'] });
		await view.select(reviewId); view.editing.title.focus();
		view.editing.title.value = '同步时保留未保存标题';
		const draftNode = view.editing.title;
		view.busy = true;
		await writeFile(disk(statePath), otherDeviceBytes);
		for (const listener of vaultEvents.get('modify') ?? []) listener(stateFile);
		await new Promise(resolve => setTimeout(resolve, 220));
		assert.notEqual(store.state.listFontSize, 21, 'incoming refresh waits for the current operation');
		view.busy = false;
		// Debounce is followed by asynchronous disk reads; wait for their actual result.
		const syncDeadline = Date.now() + 5000;
		while (!isDeepStrictEqual(store.state, otherDevice.state) && Date.now() < syncDeadline)
			await new Promise(resolve => setTimeout(resolve, 20));
		assert.deepEqual(store.state, otherDevice.state);
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-list-font'), '21px');
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-body-rows'), '5');
		assert.equal(view.editing.body.placeholder, '另一设备同步提示');
		assert.equal(view.editing.title, draftNode); assert.equal(draftNode.value, '同步时保留未保存标题');
		assert.equal(played, 2, 'incoming settings never produce completion feedback');
		await view.saveEdit();
		await store.configure({ keyboardGap: 12 });
		otherDeviceBytes = await vault.read(stateFile); await otherDevice.load();
		assert.deepEqual(otherDevice.state, store.state, 'the existing file works in the return direction too');
		// Daily target reuses the real task, picker and normal complete/undo path.
		await view.select(null); view.searchOpen = false; view.filter = 'all'; view.hierarchyFilter = 'all';
		view.feedback = { prepare: () => {}, play: () => {}, close: () => {} };
		await store.configure({ rowActions: ['parent', 'date', 'top'] });
		const dailyTarget = await store.create('每日目标测试', null);
		const replacement = await store.create('更换目标测试', dailyTarget);
		await view.reload();
		assert.equal(view.list.firstElementChild.textContent, '选择今天特产产出基础目标');
		const beforeChoice = await vault.read(stateFile), achievedBeforeGoal = store.facts().achieved;
		view.list.querySelector('.gvkit-arrange-goal-empty').click(); await settle();
		assert.equal(view.parentBar.querySelector('span').textContent, '请选择今天特产基础产出事项');
		assert.ok(view.parentBar.classList.contains('gvkit-arrange-goal-picker'));
		assert.equal(view.parentBar.querySelector('button').hidden, true);
		view.parentBar.querySelectorAll('button')[1].click();
		assert.equal(await vault.read(stateFile), beforeChoice, 'cancel writes nothing');
		await view.changeParent(null); await view.chooseParent(replacement);
		assert.equal(store.state.dailyGoal.id, replacement);
		assert.equal(view.list.firstElementChild.dataset.id, replacement);
		assert.equal(view.list.querySelectorAll(`[data-id="${replacement}"]`).length, 1);
		assert.equal(store.items.find((x: any) => x.id === replacement).parent, dailyTarget);
		assert.equal(store.items.find((x: any) => x.id === replacement).date, store.facts().day);
		assert.equal(store.facts().achieved, achievedBeforeGoal, 'daily target choice is not basic input confirmation');
		const goalOrder = [...store.state.order], countBefore = store.facts().x;
		assert.equal(view.list.firstElementChild.querySelector('[aria-label="置顶"]'), null);
		assert.ok(view.list.querySelector(`[data-id="${dailyTarget}"] [aria-label="置顶"]`), 'ordinary task retains its top action');
		const replaceButton = view.list.firstElementChild.querySelector('.gvkit-arrange-goal-replace');
		assert.equal(replaceButton.getAttribute('aria-label'), '更换今天特产基础产出事项');
		replaceButton.click(); await settle();
		assert.equal(view.choosingParent.id, null, 'right-end icon opens the daily target picker');
		assert.equal(view.selected, null, 'replace does not open task details');
		view.finishParentChoice();
		assert.equal(store.state.dailyGoal.id, replacement, 'cancel replacement keeps current target');
		await view.select(replacement);
		assert.equal(view.editing.id, replacement, 'normal details open the same item');
		view.list.firstElementChild.querySelector('input').click(); await settle();
		assert.equal(view.list.firstElementChild.querySelector('.gvkit-arrange-title').textContent, '已达成今天特产产出基础目标！很棒！');
		assert.equal(store.facts().x, countBefore + 1);
		view.list.firstElementChild.querySelector('input').click(); await settle();
		assert.equal(view.list.firstElementChild.querySelector('.gvkit-arrange-title').textContent, '更换目标测试');
		assert.equal(store.facts().x, countBefore);
		assert.equal(new Set(store.state.order).size, store.state.order.length);
		await view.changeParent(null); await view.chooseParent(dailyTarget);
		assert.equal(view.list.firstElementChild.dataset.id, dailyTarget);
		assert.equal(view.list.querySelectorAll(`[data-id="${replacement}"]`).length, 1);
		assert.equal(store.items.find((x: any) => x.id === replacement).parent, dailyTarget);
		await assert.rejects(store.complete(dailyTarget, true), /下级/);
		// Parent picker retains its original self/cycle rules after target picking.
		await view.changeParent(dailyTarget);
		assert.equal(view.parentBar.querySelector('span').textContent, '选择上一级事项');
		assert.equal(view.parentBar.querySelector('button').hidden, false);
		assert.equal(view.list.querySelector(`[data-id="${dailyTarget}"] button`).getAttribute('aria-disabled'), 'true');
		view.finishParentChoice();
		assert.equal(goalOrder.length, store.state.order.length);
		// Rollover keeps the underlying order while the project stays folded.
		await store.toggleDevelopmentProject(dailyTarget);
		const foldedSibling = await store.create('仍应折叠的其它下级', dailyTarget);
		await store.setDailyGoal(replacement);
		await store.configure({ dailyGoal: { day: '2000-01-01', id: replacement } });
		await store.enter();
		await view.reload();
		assert.equal(store.state.dailyGoal.id, null);
		assert.equal(store.state.order[0], replacement);
		assert.ok(view.list.querySelector('.gvkit-arrange-goal-empty'));
		assert.equal(view.list.querySelector(`[data-id="${replacement}"]`), null);
		assert.equal(view.list.querySelector(`[data-id="${foldedSibling}"]`), null);
		assert.ok(store.items.find((x: any) => x.id === dailyTarget).developmentProject);
		const secondStore = new ArrangeStore(app); await secondStore.load();
		assert.equal(secondStore.state.dailyGoal.returnedId, replacement, 'rollover retains the returned item ID');
		await store.setDailyGoal(replacement); await store.complete(replacement, true); await view.reload();
		const achievedCount = store.facts().x;
		await store.archive(replacement); await view.reload();
		assert.ok(!store.items.some((x: any) => x.id === replacement), 'archive still removes the active task');
		assert.equal(view.list.firstElementChild.querySelector('.gvkit-arrange-goal-achieved').textContent, '已达成今天特产产出基础目标！很棒！');
		assert.equal(store.facts().x, achievedCount, 'archived target counts once through existing completion facts');
		await secondStore.load(); assert.equal(secondStore.archivedDailyGoalCompletedAt, store.archivedDailyGoalCompletedAt);
		const archivedGoalFile = vault.getMarkdownFiles().find((f: any) => f.path.startsWith('安排/历史/') && f.basename === replacement);
		await vault.process(archivedGoalFile, (source: string) => {
			const end = source.indexOf('\n---', 4), fields = JSON.parse(source.slice(4, end));
			fields.completed_at = null; return '---\n' + JSON.stringify(fields) + source.slice(end);
		});
		await view.reload();
		assert.equal(view.list.firstElementChild.querySelector('.gvkit-arrange-goal-achieved'), null, 'an externally corrected completion is not a cached achievement');
		assert.equal(store.facts().x, achievedCount - 1);
		// Clicked Top releases only its target pin, in either list.
		await view.select(null); view.setFilter('all');
		await store.configure({ rowActions: ['top'], detailActions: ['top'] });
		for (const item of [...store.items]) if (item.pinned && !item.completedAt) await store.togglePin(item.id);
		const topParent = await store.create('B置顶父项', null);
		const topIds: string[] = [];
		for (const name of ['A', 'B', 'C', 'D', 'E']) topIds.push(await store.create('B置顶子项' + name, topParent));
		const [, topB, , topD] = topIds;
		await store.togglePin(topB); await store.togglePin(topD); await view.reload();
		const revealed: { id: string; parent: HTMLElement | null }[] = [];
		proto.scrollIntoView = function () { revealed.push({ id: this.dataset.id, parent: this.parentElement }); };
		await view.select(second); // An unrelated open detail must not steal main-list positioning.
		const beforeTopClick = [...store.state.order];
		const topButton = view.list.querySelector<HTMLElement>(`[data-id="${topD}"] [aria-label="置顶"]`)!;
		assert.ok(topButton, 'pinned main-list task still exposes Top'); topButton.click(); await settle();
		assert.deepEqual(store.state.order.slice(0, 5), [topD, topIds[4], topIds[2], topB, topIds[0]]);
		assert.equal(store.state.order.indexOf(topB), beforeTopClick.indexOf(topB));
		assert.equal(view.list.querySelector('.gvkit-arrange-row[data-id]')?.getAttribute('data-id'), topD);
		assert.ok(view.list.querySelector(`[data-id="${topD}"].is-pinned`));
		assert.equal(revealed.at(-1)?.id, topD);
		assert.ok(revealed.at(-1)?.parent === view.list, 'main Top reveals the main list even with unrelated details open');
		await view.select(topParent);
		view.list.querySelector<HTMLElement>(`[data-id="${topD}"] [aria-label="置顶"]`)!.click(); await settle();
		assert.ok(revealed.at(-1)?.parent === view.list, 'a task visible in both lists still reveals its actual source list');
		const beforeChildClick = [...store.state.order];
		const childTopButton = view.children.querySelector<HTMLElement>(`[data-id="${topB}"] [aria-label="置顶"]`)!;
		assert.ok(childTopButton, 'pinned child-list task still exposes Top'); childTopButton.click(); await settle();
		assert.deepEqual(store.state.order.slice(0, 5), [topD, topB, topIds[4], topIds[2], topIds[0]]);
		assert.equal(store.state.order.indexOf(topD), beforeChildClick.indexOf(topD));
		assert.equal(view.children.querySelectorAll('.gvkit-arrange-row[data-id]')[1]?.getAttribute('data-id'), topB);
		assert.ok(view.children.querySelector(`[data-id="${topB}"].is-pinned`));
		assert.equal(revealed.at(-1)?.id, topB);
		assert.ok(revealed.at(-1)?.parent === view.children, 'child Top reveals the child list');
		const beforeNoop = await vault.read(stateFile);
		view.children.querySelector<HTMLElement>(`[data-id="${topB}"] [aria-label="置顶"]`)!.click(); await settle();
		assert.equal(await vault.read(stateFile), beforeNoop, 'earliest available pinned task is stable');
		view.detail.querySelector<HTMLElement>('.gvkit-arrange-detail-actions [aria-label="置顶"]')!.click(); await settle();
		assert.equal(store.state.order[2], topParent, 'toolbar top respects the first two pins');
		assert.equal(revealed.at(-1)?.id, topParent);
		assert.ok(revealed.at(-1)?.parent === view.list, 'detail-toolbar Top locates the selected item in the main list');
		view.children.querySelector<HTMLElement>(`[data-id="${topB}"] [aria-label="置顶"]`)!.click(); await settle();
		await view.select(null); if (view.searchOpen) view.toggleSearch();
		view.searchDate = null; view.hierarchyFilter = 'all';
		view.toggleSearch(); view.searchInput.value = 'B置顶子项'; view.searchInput.oninput();
		assert.equal(view.list.querySelectorAll('.gvkit-arrange-row[data-id]')[1]?.getAttribute('data-id'), topB);
		view.toggleSearch(); await view.reload();
		assert.equal(store.state.order[1], topB);
		assert.ok(store.items.find((item: any) => item.id === topD).pinned);
		await view.select(topParent);
		view.input.value = '新建子项定位回归'; await view.create();
		assert.ok(revealed.at(-1)?.parent === view.children, 'existing child creation still reveals the new child');
		await view.select(null);
		view.input.value = '新建主项定位回归'; await view.create();
		assert.ok(revealed.at(-1)?.parent === view.list, 'existing root creation still reveals the main list');
		// Desktop: selecting a visible child from the detail must locate the existing main-list row.
		tabletPlatform.isMobileApp = false;
		await view.select(topParent);
		assert.ok(view.list.querySelector(`[data-id="${topD}"]`));
		view.list.scrollTop = 188;
		const beforeLocate = revealed.length;
		view.children.querySelector<HTMLElement>(`[data-id="${topD}"] .gvkit-arrange-title`)!.click();
		await new Promise(resolve => setTimeout(resolve, 0)); await settle();
		assert.equal(view.selected, topD);
		assert.equal(view.list.scrollTop, 188, 'the list retains its own scroll state before targeted reveal');
		assert.equal(revealed.length, beforeLocate + 1);
		assert.equal(revealed.at(-1)?.id, topD);
		assert.equal(revealed.at(-1)?.parent, view.list);
		// A filtered-out child still opens its detail, without expanding the main list.
		await view.select(topParent); view.hierarchyFilter = 'roots'; view.paintLists();
		assert.equal(view.list.querySelector(`[data-id="${topD}"]`), null);
		const beforeHidden = revealed.length;
		view.children.querySelector<HTMLElement>(`[data-id="${topD}"] .gvkit-arrange-title`)!.click();
		await new Promise(resolve => setTimeout(resolve, 0)); await settle();
		assert.equal(view.selected, topD);
		assert.equal(revealed.length, beforeHidden);
		assert.equal(view.hierarchyFilter, 'roots', 'locate never changes the active filter');
		view.hierarchyFilter = 'all'; view.paintLists();
		// Mobile keeps its existing navigation, with no automatic main-list jump.
		await view.select(topParent); tabletPlatform.isMobileApp = true;
		const beforeMobile = revealed.length;
		view.children.querySelector<HTMLElement>(`[data-id="${topD}"] .gvkit-arrange-title`)!.click();
		await new Promise(resolve => setTimeout(resolve, 0)); await settle();
		assert.equal(view.selected, topD);
		assert.equal(revealed.length, beforeMobile);
		proto.scrollIntoView = () => {};

		// C: the real composer reopens exactly its completed direct parent.
		const cGrand = await store.create('C祖先', null);
		const cParent = await store.create('C已完成父', cGrand, '2026-11-12');
		const cSibling = await store.create('C无关兄弟', cGrand);
		await store.edit(cParent, 'C已完成父', '原正文 [[保留]]', cGrand);
		await store.toggleDevelopmentCompleted(cParent); await store.setReward(cParent, 5);
		await store.setDailyGoal(cParent);
		await store.complete(cParent, true); await store.complete(cSibling, true); await store.complete(cGrand, true);
		const cGrandFile = files.get(store.items.find((x: any) => x.id === cGrand).path);
		const cGrandBytes = await vault.read(cGrandFile);
		const siblingFile = files.get(store.items.find((x: any) => x.id === cSibling).path);
		const siblingBytes = await vault.read(siblingFile);
		const cBefore = store.facts(), cRewardBefore = store.rewards.reduce((n: number, r: any) => n + r.points, 0);
		await view.reload(); await view.select(cParent);
		view.input.value = 'C提交一次'; view.draftDate = '2026-12-01'; view.updateComposer();
		let cRelease!: () => void;
		const cGate = new Promise<void>(resolve => { cRelease = resolve; });
		const cCreate = vault.create;
		vault.create = async (path: string, source: string) => { if (source.includes('C提交一次')) await cGate; return cCreate(path, source); };
		const cPending = view.create(); await new Promise(resolve => setTimeout(resolve, 0));
		await view.create(); view.createButton.click();
		assert.equal(view.createTip.hidden, true, 'no premature success while pending');
		cRelease(); await cPending; vault.create = cCreate;
		const cChildren = store.items.filter((x: any) => x.title === 'C提交一次');
		assert.equal(cChildren.length, 1); assert.equal(cChildren[0].parent, cParent); assert.equal(cChildren[0].date, '2026-12-01');
		const cRestored = store.items.find((x: any) => x.id === cParent);
		assert.equal(cRestored.completedAt, null); assert.ok(cRestored.path.startsWith('安排/待执行/'));
		assert.equal(cRestored.body, '原正文 [[保留]]'); assert.equal(cRestored.developmentCompleted, true);
		assert.equal(cRestored.parent, cGrand); assert.equal(cRestored.rewardPoints, 5);
		assert.equal(await vault.read(cGrandFile), cGrandBytes, 'manual undo contract does not cascade ancestors');
		assert.equal(await vault.read(siblingFile), siblingBytes);
		assert.equal(store.facts().x, cBefore.x - 1);
		assert.equal(store.rewards.reduce((n: number, r: any) => n + r.points, 0), cRewardBefore - 5);
		assert.equal(store.state.dailyGoal.id, cParent);
		assert.equal(view.detail.querySelector('.gvkit-arrange-detail-title-row input').checked, false);
		assert.equal(view.createTip.hidden, false); assert.match(view.createTip.textContent, /已新增下级.*上级.*恢复未完成/);
		assert.equal(view.createTip.parentElement, view.input.parentElement); assert.equal(view.input.value, '');
		await view.reload();
		assert.equal(store.items.find((x: any) => x.id === cParent).completedAt, null);
		assert.equal(store.items.filter((x: any) => x.title === 'C提交一次').length, 1);
		view.input.value = 'C普通父新子'; await view.create();
		assert.equal(view.createTip.hidden, true, 'ordinary pending parent adds no reopen tip');

		// Failures before the child commit restore exact parent bytes/path and retain the draft.
		for (const stage of ['rename', 'state', 'child']) {
			const cp = await store.create('C失败父' + stage, null);
			await store.setReward(cp, 3); await store.complete(cp, true);
			const original = store.items.find((x: any) => x.id === cp), originalFile = files.get(original.path);
			const bytes = await vault.read(originalFile), order = [...store.state.order], rewards = JSON.stringify(store.rewards);
			await view.reload(); await view.select(cp);
			const createFn = vault.create, processFn = vault.process, renameFn = app.fileManager.renameFile;
			let fired = false;
			const trip = () => { if (!fired) { fired = true; throw Error('C模拟' + stage + '失败'); } };
			if (stage === 'rename') app.fileManager.renameFile = async (...args: any[]) => { trip(); return (renameFn as any)(...args); };
			if (stage === 'state') vault.process = async (file: any, change: any) => { if (file.path === 'settings/gvkit/arrange.md') trip(); return processFn(file, change); };
			if (stage === 'child') vault.create = async (path: string, source: string) => { if (source.includes('C失败草稿')) trip(); return createFn(path, source); };
			view.input.value = 'C失败草稿' + stage; view.draftDate = '2026-12-02';
			await view.create(); vault.create = createFn; vault.process = processFn; app.fileManager.renameFile = renameFn;
			assert.ok(fired); assert.equal(view.input.value, 'C失败草稿' + stage); assert.equal(view.draftDate, '2026-12-02');
			assert.equal(store.items.filter((x: any) => x.title === 'C失败草稿' + stage).length, 0);
			assert.equal(originalFile.path, original.path); assert.equal(await vault.read(originalFile), bytes);
			assert.deepEqual(store.state.order, order); assert.equal(JSON.stringify(store.rewards), rewards);
			assert.equal(view.createTip.hidden, false); assert.ok(view.createTip.classList.contains('is-error'));
			await view.create();
			assert.equal(store.items.filter((x: any) => x.title === 'C失败草稿' + stage).length, 1, 'retry creates exactly one child');
			assert.equal(store.items.find((x: any) => x.id === cp).completedAt, null);
		}
		// A read failure after actual child commit must not invite duplicate creation.
		const cReadParent = await store.create('C读回失败父', null); await store.complete(cReadParent, true);
		await view.reload(); await view.select(cReadParent);
		const readFn = vault.read; let failedRead = false;
		vault.read = async (file: any) => {
			const source = await readFn(file);
			if (!failedRead && source.includes('C已落盘读回失败子')) { failedRead = true; throw Error('模拟读回失败'); }
			return source;
		};
		view.input.value = 'C已落盘读回失败子'; await view.create(); vault.read = readFn;
		assert.ok(failedRead); assert.equal(view.input.value, ''); assert.match(view.createTip.textContent, /已保存.*刷新出错/);
		assert.ok(view.createTip.classList.contains('is-error')); assert.equal(store.items.filter((x: any) => x.title === 'C已落盘读回失败子').length, 1);
		await view.create(); assert.equal(store.items.filter((x: any) => x.title === 'C已落盘读回失败子').length, 1);


		// Date/repeat UI uses the real Store and preserves the live editor while it refreshes.
		const dateId = await store.create('日期交互隔离', null, '2026-11-13');
		await view.reload(); await view.select(dateId);
		view.editing.title.value = '日期操作期间的标题草稿';
		view.editing.body.value = '**日期操作期间的附注草稿**';
		// Hold the existing debounce in this fixture so the date-save refresh
		// actually meets an unsaved editor, rather than a fully saved one.
		if(view.editTimer!==null) window.clearTimeout(view.editTimer);
		view.editTimer=null;
		const retainedEditor = view.editing.body;
		const waitFor = async (check: () => boolean) => {
			for (let n=0;n<300 && !check();n++) await new Promise(r=>setTimeout(r,10));
			assert.ok(check(), 'date/repeat state settles');
		};
		let repeatWrites = 0;
		const picker = new ArrangeDatePicker(app, '2026-11-13', '2026-11-13', (date: string|null) => view.run(()=>store.setDate(dateId,date)), {
			rule:null, save:(rule: any,date: string|null)=>{repeatWrites++;return view.run(()=>store.setRepeat(dateId,rule,date));},
		});
		picker.open();
		const panel = picker.contentEl;
		const click = (label: string) => (panel.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement).click();
		const currentDateItem = () => store.items.find((x:any)=>x.id===dateId);
		click('重复');
		assert.equal(panel.querySelectorAll('.gvkit-arrange-repeat-presets button').length,5);
		assert.equal(panel.querySelector('.gvkit-arrange-repeat-custom').hidden,false,'custom controls need no third layer');
		assert.match(panel.textContent,/（周五）/); assert.match(panel.textContent,/（13号）/); assert.match(panel.textContent,/（11月13号）/);
		click('每周'); await waitFor(()=>currentDateItem().repeat?.unit==='week' && !view.busy);
		assert.deepEqual(currentDateItem().repeat.weekdays,[5]);
		const unit = panel.querySelector('[aria-label="间隔单位"]') as HTMLSelectElement;
		unit.value='week'; unit.dispatchEvent(new window.Event('change'));
		click('周一'); click('周五'); click('周三');
		await waitFor(()=>currentDateItem().date==='2026-11-16' && !view.busy);
		assert.deepEqual(currentDateItem().repeat.weekdays,[1,3]);
		click('周一'); click('周五');
		await waitFor(()=>currentDateItem().date==='2026-11-13' && !view.busy);
		assert.deepEqual(currentDateItem().repeat.weekdays,[3,5],'continuous selections use the stable opening date, not a drifting intermediate date');
		assert.equal(panel.querySelectorAll('.gvkit-arrange-repeat-presets [aria-pressed="true"]').length,0);
		click('每月'); await waitFor(()=>currentDateItem().repeat?.unit==='month' && !view.busy);
		assert.equal(panel.querySelectorAll('.gvkit-arrange-repeat-days [aria-pressed="true"]').length,0,'preset clears custom selection state');
		unit.value='month'; unit.dispatchEvent(new window.Event('change')); click('1号'); click('15号'); click('13号');
		await waitFor(()=>currentDateItem().date==='2026-11-15' && !view.busy);
		assert.deepEqual(currentDateItem().repeat.monthDays,[1,15]);
		unit.value='year'; unit.dispatchEvent(new window.Event('change'));
		click('下个月'); click('12月25日'); click('上个月');
		await waitFor(()=>currentDateItem().repeat?.yearDates?.length===2 && !view.busy);
		assert.deepEqual(currentDateItem().repeat.yearDates,['11-13','12-25']);
		assert.equal(panel.querySelector('[aria-label="11月13日"]').getAttribute('aria-pressed'),'true');
		const interval = panel.querySelector('[aria-label="重复间隔"]') as HTMLInputElement;
		interval.value='2'; interval.dispatchEvent(new window.Event('input'));
		await waitFor(()=>currentDateItem().repeat?.interval===2 && !view.busy);
		const savedBeforeFailure=await vault.read(files.get(currentDateItem().path));
		fail=true; click('11月13日');
		await waitFor(()=>panel.textContent.includes('未保存，请重试') && !view.busy);
		assert.equal(await vault.read(files.get(currentDateItem().path)),savedBeforeFailure);
		picker.close(); await new Promise(r=>setTimeout(r,30)); assert.ok(panel.isConnected,'failed save cannot masquerade as a successful close');
		fail=false; click('重试'); await waitFor(()=>currentDateItem().date==='2026-12-25' && !view.busy);
		assert.deepEqual(currentDateItem().repeat.yearDates,['12-25']);
		assert.ok(view.editing.body===retainedEditor,'unsaved editor remains mounted through date persistence'); assert.equal(view.editing.body.value,'**日期操作期间的附注草稿**');
		assert.equal(view.editing.title.value,'日期操作期间的标题草稿');
		interval.value='3'; interval.dispatchEvent(new window.Event('input')); picker.close();
		await waitFor(()=>!panel.isConnected); assert.equal(currentDateItem().repeat.interval,3,'close flushes the final number edit');
		await view.saveEdit(); await view.reload();
		assert.equal(currentDateItem().body,'**日期操作期间的附注草稿**'); assert.equal(currentDateItem().title,'日期操作期间的标题草稿');
		assert.ok(repeatWrites<16,'quick multi-select bursts are coalesced instead of writing every intermediate state');

		const legacyId=await store.create('旧月末不变',null,'2027-01-31',undefined,{unit:'month',interval:1,anchor:'2027-01-31'});
		await store.complete(legacyId,true);
		const legacyItem=store.items.find((x:any)=>x.id===legacyId), legacyFile=files.get(legacyItem.path), legacyBytes=await vault.read(legacyFile);
		let legacyWrites=0;
		const legacy=new ArrangeDatePicker(app,legacyItem.date,'2026-11-13',async()=>true,{rule:legacyItem.repeat,save:(rule:any,date:string|null)=>{legacyWrites++;return view.run(()=>store.setRepeat(legacyId,rule,date));}});
		legacy.open();(legacy.contentEl.querySelector('[aria-label="重复"]') as HTMLButtonElement).click();
		const sameInterval=legacy.contentEl.querySelector('[aria-label="重复间隔"]') as HTMLInputElement;
		sameInterval.value='1';sameInterval.dispatchEvent(new window.Event('input'));legacy.close();
		await waitFor(()=>!legacy.contentEl.isConnected);
		assert.equal(legacyWrites,0); assert.equal(await vault.read(legacyFile),legacyBytes,'unchanged UI preserves legacy month-end anchor/history');
		await store.complete(legacyId,true);assert.equal(store.items.find((x:any)=>x.id===legacyId).date,'2027-03-31');

		// Calendar completion waits for the final snapshot, keeps failed choices, and retries in place.
		let releaseDateWrite!: () => void;
		let blockDateWrite = true, calendarFails = false;
		const dateWrites: (string|null)[] = [];
		const finishPicker = new ArrangeDatePicker(app,'2026-11-13','2026-11-13',async date=>{
			if(blockDateWrite) await new Promise<void>(resolve=>{releaseDateWrite=resolve;});
			if(calendarFails) return false;
			dateWrites.push(date); return true;
		});
		finishPicker.open();
		(finishPicker.contentEl.querySelector('[aria-label="推一天"]') as HTMLButtonElement).click();
		await waitFor(()=>Boolean(releaseDateWrite));
		let calendarMenu=finishPicker.contentEl;
		(calendarMenu.querySelector('[aria-label="2026-11-20"]') as HTMLButtonElement).click();
		assert.ok(finishPicker.contentEl.isConnected && calendarMenu.isConnected);
		assert.equal(calendarMenu.textContent!.includes('正在保存'),false);
		blockDateWrite=false;releaseDateWrite();
		await waitFor(()=>!finishPicker.contentEl.isConnected);
		assert.deepEqual(dateWrites,['2026-11-14','2026-11-20'],'pending earlier write is followed by the final calendar snapshot');
		assert.equal(calendarMenu.isConnected,false);

		const failedPicker=new ArrangeDatePicker(app,'2026-11-13','2026-11-13',async date=>{
			if(calendarFails)return false;dateWrites.push(date);return true;
		});
		failedPicker.open();calendarFails=true;
		calendarMenu=failedPicker.contentEl;
		(calendarMenu.querySelector('[aria-label="2026-11-21"]') as HTMLButtonElement).click();
		await waitFor(()=>!(calendarMenu.querySelector('[aria-label="重试"]') as HTMLButtonElement).hidden);
		assert.ok(failedPicker.contentEl.isConnected && calendarMenu.isConnected);
		assert.equal(calendarMenu.querySelector('[aria-label="2026-11-21"]')!.getAttribute('aria-pressed'),'true');
		assert.match(calendarMenu.textContent,/未保存，请重试/);
		calendarFails=false;(calendarMenu.querySelector('[aria-label="重试"]') as HTMLButtonElement).click();
		await waitFor(()=>!failedPicker.contentEl.isConnected);assert.equal(dateWrites.at(-1),'2026-11-21');

		const cancelPicker=new ArrangeDatePicker(app,'2026-11-13','2026-11-13',async date=>{dateWrites.push(date);return true;});
		cancelPicker.open();const beforeCancel=dateWrites.length;
		(cancelPicker.contentEl.querySelector('[aria-label="下个月"]') as HTMLButtonElement).click();
		cancelPicker.close();await waitFor(()=>!cancelPicker.contentEl.isConnected);
		assert.equal(dateWrites.length,beforeCancel,'browsing another month never writes a date');

		// Selection, full-result actions, and the three independently identified picker/parent edges.
		await view.select(null);tabletPlatform.isMobileApp=false;tabletPlatform.isTablet=false;
		view.searchOpen=false;view.searchInput.value='';view.filter='all';view.hierarchyFilter='all';view.includeCompleted=false;view.syncSearch();
		const multiIds:string[]=[];
		for(let n=0;n<14;n++)multiIds.push(await store.create('多选验收'+n,null,n===0?null:'2026-11-13'));
		const commonParent=await store.create('多选共同上级',null);await view.reload();
		view.input.value='多选保留草稿';view.draftDate='2026-11-30';view.updateComposer();
		const press=view.list.querySelector(`[data-id="${multiIds[0]}"] .gvkit-arrange-title`)!;
		pointer(press,'pointerdown',100,100);await waitHold();assert.equal(view.multi.size,1);assert.equal(view.selected,null);
		pointer(window.document,'pointerup',100,100);(press as any).click();assert.equal(view.multi.size,1,'long hold synthetic click cannot deselect');
		const nextRow=view.list.querySelector(`[data-id="${multiIds[1]}"]`)!;
		pointer(nextRow,'pointerdown',100,140);(nextRow.querySelector('.gvkit-arrange-title') as any).click();assert.equal(view.multi.size,2);
		view.setMulti([]);assert.equal(view.input.value,'多选保留草稿');assert.equal(view.draftDate,'2026-11-30');
		view.toggleSearch();view.searchInput.value='多选验收';view.paintLists();view.multiAllButton.click();assert.equal(view.multi.size,14);
		const batchButton=(key:string)=>root.querySelector<HTMLButtonElement>(`[data-batch-action="${key}"]`)!;
		const waitBatch=async()=>{await new Promise(r=>setTimeout(r,30));await waitFor(()=>!view.busy);};
		batchButton('pin').click();await waitBatch();assert.ok(multiIds.every(id=>store.items.find((x:any)=>x.id===id).pinned));
		batchButton('pin').click();await waitBatch();assert.ok(multiIds.every(id=>!store.items.find((x:any)=>x.id===id).pinned));
		batchButton('developmentCompleted').click();await waitBatch();assert.ok(multiIds.every(id=>store.items.find((x:any)=>x.id===id).developmentCompleted));
		batchButton('developmentCompleted').click();await waitBatch();assert.ok(multiIds.every(id=>!store.items.find((x:any)=>x.id===id).developmentCompleted));
		batchButton('copy').click();await waitBatch();assert.equal(copied.at(-1),view.multiItems().map((x:any)=>x.title).join('\n'));
		batchButton('top').click();await waitBatch();assert.equal(view.multi.size,14);
		batchButton('date').click();let batchPanel=(window as any).lastModal.contentEl as HTMLElement;
		assert.match(batchPanel.textContent,/日期不同/);assert.equal((batchPanel.querySelector('[aria-label="清除日期"]') as HTMLElement).hidden,false);
		(batchPanel.querySelector('[aria-label="清除日期"]') as HTMLButtonElement).click();await new Promise(r=>setTimeout(r,300));await waitBatch();
		assert.ok(multiIds.every(id=>store.items.find((x:any)=>x.id===id).date===null),'explicit mixed clear must persist');
		(window as any).lastModal.close();await waitFor(()=>!batchPanel.isConnected);assert.equal(view.multiDate,false);
		batchButton('changeParent').click();await waitFor(()=>Boolean(view.choosingParent));assert.equal(view.multiAllButton.hidden,true);
		view.toggleSearch();view.searchInput.value='多选共同上级';view.searchInput.dispatchEvent(new window.Event('input',{bubbles:true}));
		const frozen=view.choosingParent.targets.map((x:any)=>x.id);view.selectAllResults();assert.deepEqual(view.choosingParent.targets.map((x:any)=>x.id),frozen);assert.equal(view.multi.size,14);
		await view.chooseParent(commonParent);assert.ok(multiIds.every(id=>store.items.find((x:any)=>x.id===id).parent===commonParent));
		view.searchInput.value='变化查询';view.searchInput.dispatchEvent(new window.Event('input',{bubbles:true}));assert.equal(view.multi.size,0);
		// A partial X write makes saved D uncertain; explicitly choosing D must still write A back.
		let partial=true;const actualDates:(string|null)[]=['2026-11-13','2026-11-13'];
		const opts={count:2,mixed:false,anyDate:true,failureMessage:()=> '已应用1/2，B未保存',failureDetails:()=>['B：写入拒绝'],onClose:()=>{}};
		const partialPicker=new ArrangeDatePicker(app,'2026-11-13','2026-11-14',async date=>{actualDates[0]=date;if(partial)return false;actualDates[1]=date;return true;},undefined,undefined,opts);
		partialPicker.open();(partialPicker as any).changeDate('2026-11-20');assert.equal(await (partialPicker as any).flush(),false);assert.deepEqual(actualDates,['2026-11-20','2026-11-13']);
		partial=false;(partialPicker as any).changeDate('2026-11-13');assert.equal(await (partialPicker as any).flush(),true);assert.deepEqual(actualDates,['2026-11-13','2026-11-13']);partialPicker.close();

		// R1-F1: exact failures must be reachable in each active surface and after ending settings.
		view.searchOpen=false;view.searchInput.value='';view.syncSearch();
		const failedIds=multiIds.slice(0,3);
		for(const id of failedIds)await store.setDate(id,'2026-11-20');
		await view.reload();view.setMulti(failedIds);
		const processBefore=vault.process, failedPaths=failedIds.slice(0,2).map(id=>store.items.find((x:any)=>x.id===id).path);
		let rejectBatch=true;const batchWrites:string[]=[];
		vault.process=async(file:any,change:(source:string)=>string)=>{
			if(failedIds.some(id=>store.items.find((x:any)=>x.id===id).path===file.path)){
				batchWrites.push(file.path);if(rejectBatch&&failedPaths.includes(file.path))throw Error('R2隔离写入拒绝');
			}
			return processBefore(file,change);
		};
		const assertFailures=(surface:HTMLElement)=>{
			const details=surface.querySelector('.gvkit-arrange-batch-failures')!;
			assert.ok(details,'failure details belong to the current surface');
			assert.equal(details.querySelectorAll('p').length,2);
			for(const id of failedIds.slice(0,2))assert.ok(details.textContent!.includes(store.items.find((x:any)=>x.id===id).title));
			assert.match(details.textContent!,/R2隔离写入拒绝/);
		};
		batchButton('date').click();batchPanel=(window as any).lastModal.contentEl;
		calendarMenu=batchPanel;
		(calendarMenu.querySelector('[aria-label="2026-11-24"]') as HTMLButtonElement).click();
		await waitFor(()=>!(calendarMenu.querySelector('[aria-label="重试"]') as HTMLButtonElement).hidden);assertFailures(calendarMenu as HTMLElement);
		assert.deepEqual(failedIds.map(id=>store.items.find((x:any)=>x.id===id).date),['2026-11-20','2026-11-20','2026-11-24']);
		assertFailures(batchPanel);
		(batchPanel.querySelector('[aria-label="结束设置"]') as HTMLButtonElement).click();
		assert.equal(batchPanel.isConnected,false);assert.equal(view.multiReceipt.result.failed.length,2);assert.equal(view.multiDetails.hidden,false);
		view.multiDetails.click();const failuresModal=(window as any).lastModal;assert.match(failuresModal.contentEl.textContent,/R2隔离写入拒绝/);failuresModal.close();
		rejectBatch=false;batchWrites.length=0;view.multiRetry.click();await waitBatch();
		assert.deepEqual(batchWrites.sort(),[...failedPaths].sort(),'same date retry writes only the two failed files');
		assert.ok(failedIds.every(id=>store.items.find((x:any)=>x.id===id).date==='2026-11-24'));
		assert.equal(view.multiReceipt,null);
		// Parent cancellation keeps the same failure receipt; selecting the original target retries sparsely.
		rejectBatch=true;batchWrites.length=0;batchButton('changeParent').click();await waitFor(()=>Boolean(view.choosingParent));
		(view.parentBar.querySelector('button') as HTMLButtonElement).click();await waitBatch();assertFailures(view.parentError);
		(view.parentBar.querySelectorAll('button')[1] as HTMLButtonElement).click();assert.equal(view.choosingParent,null);
		assert.equal(view.multiReceipt.result.failed.length,2);assert.equal(view.multiDetails.hidden,false);
		rejectBatch=false;batchWrites.length=0;view.multiRetry.click();await waitBatch();
		assert.deepEqual(batchWrites.sort(),[...failedPaths].sort());assert.ok(failedIds.every(id=>store.items.find((x:any)=>x.id===id).parent===null));
		vault.process=processBefore;

		await view.onClose();
		assert.equal(slot.classList.contains('gvkit-arrange-host-title'), false);
		assert.equal(slot.querySelector('.gvkit-arrange-header'), null);
	} finally {
		if (view && !view.closed) await view.onClose();
		view?.disposers.forEach((fn: () => void) => fn());
		await window.happyDOM.close();
		for (const [key, descriptor] of globals) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key); }
		await rm(dir, { recursive: true, force: true });
	}
}
