import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { Window } from 'happy-dom';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const shim = `
export class ItemView {
 constructor(leaf) { Object.assign(this, leaf); this.disposers=[]; }
 register(fn) { this.disposers.push(fn); } registerEvent(ref) { this.register(()=>ref.off?.()); }
 registerInterval(id) { window.clearInterval(id); }
 registerDomEvent(el,type,fn,options) { el.addEventListener(type,fn,options); this.register(()=>el.removeEventListener(type,fn,options)); }
}
export const Platform={isMobileApp:true,isIosApp:false,isTablet:false};
export class Scope { constructor(parent){this.parent=parent;} register(){return {};} }
export class Modal { constructor(){this.contentEl=document.createElement('div');} setTitle(){} open(){} close(){this.onClose?.();} }
export class Menu { addItem(){return this;} showAtMouseEvent(){} }
export class Setting { constructor(el){this.el=el;} addButton(){return this;} }
export class Notice { constructor(message){(window.notices??=[]).push(message);} }
export class TFile { constructor(path){this.path=path;this.name=path.split('/').pop();this.basename=this.name.slice(0,-3);} }
export class TFolder {} export class Plugin {} export class WorkspaceLeaf {}
export const setIcon=(el,icon)=>{el.dataset.icon=icon};
export const MarkdownRenderer={render:async(app,text,el)=>{el.textContent=text}};
export function sanitizeHTMLToDom(html){const el=document.createElement('template');el.innerHTML=html;return el.content;}
export function getFrontMatterInfo(s){const end=s.indexOf('\\n---',4);return s.startsWith('---\\n')&&end>=0?{exists:true,frontmatter:s.slice(4,end),contentStart:end+5}:{exists:false,frontmatter:'',contentStart:0};}
export const parseYaml=JSON.parse;
export const stringifyYaml=value=>JSON.stringify(value,null,2)+'\\n';
`;

test('Arrange color editing keeps plain title semantics across list, search and copy', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'gvkit-item-color-view-'));
	const window = new Window();
	const keys = ['window', 'document', 'MouseEvent', 'navigator', 'MutationObserver', 'ResizeObserver', 'requestAnimationFrame', 'cancelAnimationFrame', 'Node', 'NodeFilter', 'Text', 'HTMLElement', 'getComputedStyle'];
	const globals = new Map(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
	let view: any;
	try {
		Object.assign(globalThis, { window, document: window.document, MouseEvent: window.MouseEvent });
		for (const key of ['MutationObserver', 'ResizeObserver', 'Node', 'NodeFilter', 'Text', 'HTMLElement'])
			(globalThis as any)[key] = (window as any)[key];
		Object.assign(globalThis, {
			requestAnimationFrame: window.requestAnimationFrame.bind(window),
			cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
			getComputedStyle: window.getComputedStyle.bind(window),
		});
		const copied: string[] = [];
		Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async (text: string) => { copied.push(text); } } } });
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
		await build({ stdin: {
			contents: `export {ArrangeView} from './src/arrangeView';export {defaultArrangeState} from './src/arrangeCore';export {V2_ACTIVATION,encodeV2} from './src/arrangeV2';export {ArrangeStore} from './src/arrangeStore';export {Platform,TFile,TFolder} from 'obsidian';`,
			resolveDir: process.cwd(),
		}, bundle: true, platform: 'node', format: 'esm', outfile: join(dir, 'view.mjs'), plugins: [{ name: 'obsidian', setup(plugin) {
			plugin.onResolve({ filter: /^obsidian$/ }, () => ({ path: 'obsidian', namespace: 'shim' }));
			plugin.onLoad({ filter: /.*/, namespace: 'shim' }, () => ({ contents: shim, loader: 'js' }));
		} }] });
		const { ArrangeView, ArrangeStore, TFile, TFolder, Platform, defaultArrangeState, V2_ACTIVATION, encodeV2 } = await import(pathToFileURL(join(dir, 'view.mjs')).href);
		const files = new Map<string, any>();
		for (const path of ['安排/待执行', '安排/已完成', '安排/历史', 'settings/gvkit']) files.set(path, new TFolder());
		const disk = (path: string) => join(dir, encodeURIComponent(path));
		const vault = {
			on: () => ({ off() {} }),
			getMarkdownFiles: () => [...files.values()].filter(file => file instanceof TFile),
			getAbstractFileByPath: (path: string) => files.get(path) ?? null,
			read: (file: any) => readFile(disk(file.path), 'utf8'),
			createFolder: async (path: string) => { files.set(path, new TFolder()); },
			create: async (path: string, source: string) => { await writeFile(disk(path), source); const file = new TFile(path); files.set(path, file); return file; },
			process: async (file: any, change: (source: string) => string) => { const source = change(await readFile(disk(file.path), 'utf8')); await writeFile(disk(file.path), source); return source; },
		};
		const app = { vault, fileManager: { renameFile: async () => {} }, workspace: {
			onLayoutReady: (action: () => void) => action(), getActiveViewOfType: () => view, on: () => ({ off() {} }),
		} };
		await vault.createFolder('settings/gvkit/arrange-v2');
		await vault.create(V2_ACTIVATION, encodeV2({ schema: 2, epoch: 'item-color', state: defaultArrangeState(), legacy: '' }));
		const store = new ArrangeStore(app); await store.load();
		const id = await store.create('标色标题', null);
		const coloredTitle = '~={gv-blue}标色=~标题';
		const coloredBody = '~={gv-bg-purple}附注=bg~内容';
		await store.edit(id, coloredTitle, coloredBody, null);
		const host = window.document.createElement('div'); window.document.body.append(host);
		host.innerHTML = '<div class="view-header"><div class="view-header-title-container"><div class="view-header-title">Arrange</div></div></div>';
		const root = window.document.createElement('main'); host.append(root);
		view = new ArrangeView({ app, contentEl: root, containerEl: host }, store); await view.onOpen();

		let label = view.list.querySelector<HTMLElement>(`[data-id="${id}"] .gvkit-arrange-title`)!;
		assert.equal(label.textContent, '标色标题');
		assert.equal(label.querySelector('.gvkit-text-blue')?.textContent, '标色');
		view.searchOpen = true; view.searchInput.value = '标色'; view.paintLists();
		label = view.list.querySelector<HTMLElement>(`[data-id="${id}"] .gvkit-arrange-title`)!;
		assert.equal(label.querySelector('.gvkit-arrange-match.gvkit-text-blue')?.textContent, '标色');

		view.searchOpen = false; view.searchInput.value = ''; await view.select(id);
		const pane = view.currentPane;
		assert.equal(pane.title.value, coloredTitle);
		assert.equal(pane.title.editor.contentDOM.querySelector('.gvkit-text-blue')?.textContent, '标色');
		pane.title.focus();
		pane.title.setSelectionRange(coloredTitle.indexOf('标题'), coloredTitle.indexOf('标题') + 2);
		let tools = pane.root.querySelector<HTMLElement>('.gvkit-arrange-style-tools')!;
		assert.equal(tools.hidden, false);
		const purpleBackground = tools.querySelector<HTMLButtonElement>('[aria-label="紫色背景"]')!;
		assert.equal(purpleBackground.hasAttribute('title'), false,
			'Obsidian aria-label tooltip must not be duplicated by a native title tooltip');
		purpleBackground.click();
		await pane.save();
		assert.equal(store.items.find((item: any) => item.id === id).title, '标色标题');
		assert.match(store.items.find((item: any) => item.id === id).titleMarkup, /gv-bg-purple/u);

		const bodyFrom = pane.body.value.indexOf('附注');
		pane.body.focus(bodyFrom);
		pane.body.editor.dispatch({ selection: { anchor: bodyFrom, head: bodyFrom + 2 } });
		tools = pane.root.querySelector<HTMLElement>('.gvkit-arrange-style-tools')!;
		assert.equal(tools.hidden, false);
		tools.querySelector<HTMLButtonElement>('[aria-label="蓝色文字"]')!.click();
		await pane.save();
		const saved = store.items.find((item: any) => item.id === id);
		assert.equal(saved.title, '标色标题');
		assert.match(saved.body, /gv-text-blue|gv-blue/u);
		assert.equal(pane.body.editor.contentDOM.querySelector('.gvkit-text-blue')?.textContent, '附注');

		await view.copyItem(saved, false, pane);
		assert.equal(copied.at(-1), '标色标题');
		assert.equal(copied.at(-1)?.includes('gv-'), false);

		// 0.7.44: iPhone and iPad share the accepted composer contract. Both
		// actions appear only for effective text and disappear after clear/send.
		const assertComposerActions = (device: string, visible: boolean) => {
			assert.equal(view.createDateButton.hidden, !visible, `${device} date action visibility follows effective text`);
			assert.equal(view.createButton.hidden, !visible, `${device} send action visibility follows effective text`);
		};
		view.input.value = ''; view.updateComposer(); assertComposerActions('iPhone empty', false);
		view.input.value = ' \n\t '; view.updateComposer(); assertComposerActions('iPhone whitespace', false);
		view.input.value = '手机日期草稿'; view.updateComposer(); assertComposerActions('iPhone text', true);
		assert.equal(view.createDateButton.getAttribute('aria-label'), '设置新事项日期');
		view.input.value = ''; view.updateComposer(); assertComposerActions('iPhone cleared', false);
		await view.onClose(); view.disposers.forEach((dispose: () => void) => dispose()); host.remove();
		Platform.isMobileApp = true; Platform.isTablet = true;
		const style = window.document.createElement('style');
		// Obsidian's tablet rule gives a 40px button 20px of padding on each side.
		style.textContent = '.is-tablet button:not(.clickable-icon) { padding: 4px 20px; }\n'
			+ await readFile(join(process.cwd(), 'styles.css'), 'utf8');
		window.document.head.append(style); window.document.body.classList.add('is-mobile', 'is-tablet');
		const ipadHost = window.document.createElement('div'); window.document.body.append(ipadHost);
		ipadHost.innerHTML = '<div class="view-header"><div class="view-header-title-container"></div></div>';
		const ipadRoot = window.document.createElement('main'); ipadHost.append(ipadRoot);
		view = new ArrangeView({ app, contentEl: ipadRoot, containerEl: ipadHost }, store); await view.onOpen();
		view.input.value = ''; view.updateComposer(); assertComposerActions('iPad empty', false);
		view.input.value = ' \n\t '; view.updateComposer(); assertComposerActions('iPad whitespace', false);
		view.input.value = 'iPad日期草稿'; view.updateComposer();
		assertComposerActions('iPad text', true);
		assert.equal(view.createDateButton.getAttribute('aria-label'), '设置新事项日期');
		const dateStyle = window.getComputedStyle(view.createDateButton);
		assert.equal(dateStyle.paddingLeft, '8px');
		assert.equal(dateStyle.paddingRight, '8px');
		view.input.value = ''; view.updateComposer();
		assertComposerActions('iPad cleared', false);
		view.input.value = 'iPad日期草稿'; view.draftDate = '2026-12-11'; view.updateComposer();
		assertComposerActions('iPad dated text', true);
		assert.equal(view.createDateButton.classList.contains('is-active'), true, 'selected date keeps the existing active state');
		view.createDateButton.click();
		assert.equal(view.datePicker?.kind, 'composer', 'iPad date action opens the existing composer picker');
		view.datePicker?.modal.close();
		await view.create();
		assert.equal(view.input.value, '', 'successful send clears the iPad composer');
		assertComposerActions('iPad sent', false);
	} finally {
		if (view && !view.closed) await view.onClose();
		view?.disposers?.forEach((dispose: () => void) => dispose());
		await window.happyDOM.close();
		for (const [key, descriptor] of globals) {
			if (descriptor) Object.defineProperty(globalThis, key, descriptor);
			else Reflect.deleteProperty(globalThis, key);
		}
		await rm(dir, { recursive: true, force: true });
	}
});
