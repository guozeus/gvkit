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
export class Modal { constructor(){this.contentEl=document.createElement('div');} setTitle(){} open(){window.modal=this;} close(){this.onClose?.();} }
export class Menu { addItem(){return this;} showAtMouseEvent(){} }
export class Setting { constructor(el){this.el=el;} addButton(){return this;} }
export class Notice { constructor(message){(window.notices??=[]).push(message);} }
export class TFile { constructor(path){this.path=path;this.name=path.split('/').pop();this.basename=this.name.slice(0,-3);} }
export class TFolder {} export class Plugin {} export class WorkspaceLeaf {}
export const setIcon=(el,icon)=>{el.dataset.icon=icon};
export const MarkdownRenderer={render:async(app,text,el)=>{el.textContent=text}};
export const requestUrl = req => window.talkRequest(req); export function sanitizeHTMLToDom(html){const el=document.createElement('template');el.innerHTML=html;return el.content;}
export function getFrontMatterInfo(s){const end=s.indexOf('\\n---',4);return s.startsWith('---\\n')&&end>=0?{exists:true,frontmatter:s.slice(4,end),contentStart:end+5}:{exists:false,frontmatter:'',contentStart:0};}
export const parseYaml=JSON.parse;
export const stringifyYaml=value=>JSON.stringify(value,null,2)+'\\n';
`;

test('Arrange color editing keeps plain title semantics across list, search and copy', () => exerciseView(false));
test('Arrange detail reconciles synced notes and protects conflicting drafts', () => exerciseView(true));

for (const mobile of [false, true]) {
	test(`Arrange note search navigation (${mobile ? 'mobile' : 'desktop'})`, () => exerciseView(false, mobile, true));
	test(`Arrange note focus keeps the bottom of detail and list stable (${mobile ? 'mobile' : 'desktop'})`, () => exerciseView(false, mobile));
}

test('desktop split leaves keep one toolbar when either note takes focus', () => exerciseView(false, 'split'));

async function exerciseView(sync: boolean, focusMobile?: boolean | 'split', noteSearch = false) {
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
			contents: `export {undo} from '@codemirror/commands';export {ArrangeView} from './src/arrangeView';export {defaultArrangeState} from './src/arrangeCore';export {V2_ACTIVATION,encodeV2} from './src/arrangeV2';export {ArrangeStore} from './src/arrangeStore';export {Platform,TFile,TFolder} from 'obsidian';`,
			resolveDir: process.cwd(),
		}, bundle: true, platform: 'node', format: 'esm', outfile: join(dir, 'view.mjs'), plugins: [{ name: 'obsidian', setup(plugin) {
			plugin.onResolve({ filter: /^obsidian$/ }, () => ({ path: 'obsidian', namespace: 'shim' }));
			plugin.onLoad({ filter: /.*/, namespace: 'shim' }, () => ({ contents: shim, loader: 'js' }));
		} }] });
		const { undo, ArrangeView, ArrangeStore, TFile, TFolder, Platform, defaultArrangeState, V2_ACTIVATION, encodeV2 } = await import(pathToFileURL(join(dir, 'view.mjs')).href);
		if (focusMobile !== undefined) Platform.isMobileApp = focusMobile === true;
		const files = new Map<string, any>();
		for (const path of ['安排/待执行', '安排/已完成', '安排/历史', 'settings/gvkit']) files.set(path, new TFolder());
		const disk = (path: string) => join(dir, encodeURIComponent(path));
		const vault = {
			on: () => ({ off() {} }),
			getMarkdownFiles: () => [...files.values()].filter(file => file instanceof TFile),
			getFileByPath: (path: string) => files.get(path) ?? null,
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
		if (focusMobile === 'split') {
			await store.configure({ showParentDetailPane: true });
			const style = document.createElement('style');
			style.textContent = await readFile('styles.css', 'utf8');
			document.head.append(style);
			const events = new window.EventTarget();
			let active: any;
			Object.assign(app.workspace, {
				getActiveViewOfType: () => active,
				on(name: string, fn: () => void) {
					events.addEventListener(name, fn);
					return { off: () => events.removeEventListener(name, fn) };
				},
			});
			const resize = new Map<any, () => void>();
			globalThis.ResizeObserver = class extends window.ResizeObserver {
				notify: any;
				constructor(notify: any) { super(notify); this.notify = notify; }
				observe(el: any) { resize.set(el, this.notify); }
			} as any;
			const open = async (parent: string) => {
				const child = await store.create('子事项', parent);
				await store.edit(child, '子事项', '一段附注', parent);
				const host = document.body.appendChild(document.createElement('div'));
				host.innerHTML = '<div class="view-header"><div class="view-header-nav-buttons"><button><i class="lucide-arrow-left"></i></button><button><i class="lucide-arrow-right"></i></button></div>'
					+ '<div class="view-header-title-container"><div class="view-header-title">自御安排</div></div><div class="view-actions"><button>更多</button></div></div><main></main>';
				const native = host.querySelector<HTMLElement>('.view-header')!, slot = host.querySelector('.view-header-title-container')!;
				const root = host.querySelector('main')!, size = { width: 1300, height: 40 };
				native.getBoundingClientRect = () => size as DOMRect;
				root.getBoundingClientRect = () => ({ width: 1640, height: 2000 } as DOMRect);
				Object.defineProperty(slot, 'clientWidth', { get: () => size.width });
				const leaf = new ArrangeView({ app, contentEl: root, containerEl: host, leaf: app.workspace }, store);
				active ??= leaf;
				await leaf.onOpen();
				await leaf.select(parent);
				await leaf.select(child);
				const bar = host.querySelector('.gvkit-arrange-header')!;
				const editor = leaf.currentPane.body.editor;
				editor.dispatch({ selection: { anchor: 1, head: 3 } });
				leaf.parentPane.scroll.scrollTop = 72;
				leaf.currentPane.scroll.scrollTop = 110;
				leaf.list.scrollTop = 32;
				return { host, root, native, slot, size, leaf, child, parent, bar, editor };
			};
			const leaves = [await open(id), await open(await store.create('另一父项', null))];
			const rows = () => leaves.map(({ size, root }) => Number(size.height > 0) + root.querySelectorAll('.gvkit-arrange-header').length);
			const focus = async (index: number) => {
				const { editor, leaf } = leaves[index];
				editor.contentDOM.focus();
				editor.contentDOM.click();
				active = leaf;
				events.dispatchEvent(new window.Event('active-leaf-change'));
				await leaf.reloadTask;
				return rows();
			};
			try {
				assert.deepEqual([rows(), await focus(1), await focus(0)], [[1, 1], [1, 1], [1, 1]]);
				for (const { host, native, slot, size, root, bar, leaf, editor, parent, child } of leaves) {
					assert.equal(host.querySelectorAll('.gvkit-arrange-header').length, 1);
					assert.equal(window.getComputedStyle(slot.querySelector('.view-header-title') as any).display, 'none');
					assert.equal(host.querySelectorAll('.view-header-nav-buttons button, .view-actions button').length, 3);
					const css = window.getComputedStyle(bar as any);
					assert.deepEqual([css.flexWrap, css.overflowX, css.height], ['nowrap', 'auto', '40px']);
					assert.ok(bar.querySelector('.gvkit-reward-bar'));
					assert.ok(bar.querySelector('[aria-label="安排更多"]'));
					assert.deepEqual([leaf.parentPane.itemId, leaf.currentPane.itemId], [parent, child]);
					assert.deepEqual([leaf.parentPane.scroll.scrollTop, leaf.currentPane.scroll.scrollTop, leaf.list.scrollTop], [72, 110, 32]);
					assert.equal(leaf.currentPane.body.editor === editor, true);
					assert.deepEqual([editor.state.selection.main.from, editor.state.selection.main.to], [1, 3]);
					for (const width of [341, 339, 32, 1300]) {
						size.width = width;
						resize.get(slot)!();
						assert.equal(slot.contains(bar), true);
						assert.deepEqual(rows(), [1, 1]);
						if (width === 32) assert.deepEqual(await focus(active === leaves[0].leaf ? 1 : 0), [1, 1]);
					}
					size.height = 0;
					events.dispatchEvent(new window.Event('layout-change'));
					assert.equal(root.firstElementChild === bar, true);
					assert.deepEqual(await focus(1), [1, 1]);
					size.height = 40;
					resize.get(native)!();
					assert.equal(slot.contains(bar), true);
				}
			} finally {
				for (const { leaf } of leaves) {
					await leaf.onClose();
					leaf.disposers.forEach((dispose: () => void) => dispose());
				}
			}
			return;
		}
		const host = window.document.createElement('div'); window.document.body.append(host);
		host.innerHTML = '<div class="view-header"><div class="view-header-title-container"><div class="view-header-title">Arrange</div></div></div>';
		const root = window.document.createElement('main'); host.append(root);
		view = new ArrangeView({ app, contentEl: root, containerEl: host }, store); await view.onOpen();

		if (noteSearch) {
			const targets: number[] = [];
			const reveal = window.HTMLElement.prototype.scrollIntoView;
			const replies: string[] = [];
			proto.scrollIntoView = function (...args: any[]) {
				if (this.classList.contains('is-current-hit')) replies.push(this.textContent);
				reveal.apply(this, args);
			};
			const source = '开头 **Alpha** 和 alpha\n\n---\n\n【AI 回复】ALPHA';
			await store.edit(id, coloredTitle, source, null);
			view.toggleSearch();
			const search = (value: string) => { view.searchInput.value = value; view.searchInput.oninput(); };
			assert.equal(view.searchInput.placeholder, '搜索标题或附注');
			search(' aLpHa ');
			const result = view.list.querySelector('[data-id="' + id + '"] .gvkit-arrange-title');
			assert.ok(result, 'a body-only match opens from the list');
			result.click();
			await new Promise(resolve => setTimeout(resolve, 0));
			const pane = view.currentPane, editor = pane.body.editor;
			const nav = pane.root.querySelector('.gvkit-arrange-note-nav');
			const current = () => pane.root.querySelector('.is-current-hit')?.textContent;
			const step = (icon: string) => nav.querySelector('[data-icon="' + icon + '"]').click();
			assert.equal(nav.textContent, '1/3');
			assert.equal(current(), 'Alpha');
			assert.equal(editor.hasFocus, false);
			const scrollIntoView = editor.constructor.scrollIntoView;
			editor.constructor.scrollIntoView = (pos: number, options: any) => {
				if (options.y === 'center') targets.push(pos);
				return scrollIntoView(pos, options);
			};
			editor.dispatch({ selection: { anchor: 1, head: 2 } });
			step('chevron-up');
			assert.equal(nav.textContent, '3/3');
			assert.equal(current(), 'ALPHA');
			step('chevron-down');
			step('chevron-down');
			assert.equal(nav.textContent, '2/3');
			assert.equal(current(), 'alpha');
			assert.deepEqual(replies, ['ALPHA']);
			assert.deepEqual(targets, [source.indexOf('Alpha'), source.indexOf('alpha')]);
			assert.deepEqual([editor.state.selection.main.anchor, editor.state.selection.main.head], [1, 2]);
			assert.equal(pane.dirty(), false);
			editor.dispatch({ changes: { from: 0, insert: 'Alpha ' } });
			await Promise.resolve();
			assert.equal(nav.textContent, '2/4');
			assert.equal(await pane.save(), true);
			assert.equal(store.items.find((item: any) => item.id === id).body, 'Alpha ' + source);
			search('开头');
			assert.equal(nav.hidden, true);
			assert.equal(current(), '开头');
			search('标色');
			assert.equal(pane.root.querySelector('.gvkit-arrange-note-hit'), null);
			search('alpha');
			view.toggleSearch();
			assert.equal(pane.root.querySelector('.gvkit-arrange-note-hit'), null);
			assert.equal(nav.hidden, true);
			return;
		}

		if (focusMobile !== undefined) {
			const source = '正文行\n'.repeat(80) + '末行';
			await store.edit(id, coloredTitle, source, null);
			await view.select(id);
			const pane = view.currentPane, editor = pane.body.editor, input = view.input;
			// CodeMirror may omit the last block until the selection enters it.
			const copy = pane.preview.querySelector('.gvkit-arrange-body-copy');
			assert.ok(copy, 'copy is present before the last line enters the editor viewport');
			const checkCopy = () => {
				assert.equal(pane.preview.querySelectorAll('.gvkit-arrange-body-copy').length, 1);
				assert.equal(editor.dom.nextElementSibling, copy, 'the same action follows the editor outside its virtual lines');
				assert.equal(copy.hidden, false);
			};
			checkCopy();
			// happy-dom has no flex layout. Model the browser clamping bottom scroll
			// offsets when a forced layout temporarily gives the panes more space.
			input.parentElement.style.paddingBottom = '0px';
			input.style.height = '72px';
			input.value = '草稿一\n草稿二';
			const composer = input.parentElement;
			const originalStyle = window.getComputedStyle.bind(window);
			window.getComputedStyle = (el: any) => el === composer
				? ({ height: '72px' } as any) : originalStyle(el);
			pane.scroll.scrollTop = 800;
			view.list.scrollTop = 400;
			Object.defineProperty(input, 'scrollHeight', { get() {
				const reserved = parseFloat(composer.style.height || input.style.height);
				const extra = Math.max(0, 72 - Math.max(24, reserved));
				pane.scroll.scrollTop = Math.min(pane.scroll.scrollTop, 800 - extra);
				view.list.scrollTop = Math.min(view.list.scrollTop, 400 - extra);
				return 72;
			} });
			editor.contentDOM.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
			editor.contentDOM.focus();
			editor.dispatch({ selection: { anchor: source.length - 1 }, userEvent: 'select.pointer' });
			editor.contentDOM.click();
			await new Promise(resolve => window.requestAnimationFrame(resolve));
			const offsets = () => [pane.scroll.scrollTop, view.list.scrollTop];
			assert.deepEqual(offsets(), [800, 400], 'first focus must not move either pane');
			assert.equal(editor.state.selection.main.head, source.length - 1);
			checkCopy();
			editor.dispatch({ selection: { anchor: source.length, head: source.length - 2 } });
			const selection = editor.state.selection;
			const press = new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true });
			copy.dispatchEvent(press);
			assert.ok(press.defaultPrevented);
			copy.click();
			assert.equal(copied.at(-1), '标色标题\n\n' + source);
			assert.ok(editor.hasFocus && editor.state.selection.eq(selection));
			checkCopy();
			await view.reload('vault_change');
			assert.deepEqual(offsets(), [800, 400], 'unchanged sync must not move either pane');
			assert.equal(editor.hasFocus, true);
			assert.equal(editor.state.sliceDoc(editor.state.selection.main.from, editor.state.selection.main.to), '末行');
			assert.equal(input.value, '草稿一\n草稿二');
			assert.equal(composer.style.height, '');
			editor.dispatch({ selection: { anchor: 0 } });
			editor.contentDOM.blur();
			await new Promise(resolve => window.requestAnimationFrame(resolve));
			checkCopy();
			copy.click();
			assert.equal(copied.length, 2);
			assert.equal(copied.at(-1), '标色标题\n\n' + source);
			assert.equal(editor.hasFocus, false);
			editor.contentDOM.focus();
			checkCopy();
			assert.deepEqual(offsets(), [800, 400]);
			for (const text of ['末行\n', '', '短附注']) {
				pane.body.value = text;
				checkCopy();
				assert.equal(editor.contentDOM.querySelectorAll('.cm-line').length, text.split('\n').length);
				copy.click();
				assert.equal(copied.at(-1), '标色标题\n\n' + text);
				assert.equal(editor.state.doc.toString(), text);
			}
			return;
		}

		if (sync) {
			const current = () => store.items.find((item: any) => item.id === id);
			const file = files.get(current().path);
			const fresh = async (target = id) => {
				const reader = new ArrangeStore(app); await reader.load();
				return reader.items.find((item: any) => item.id === target);
			};
			const remote = async (body: string, fields = {}, target = file) => {
				const raw = await vault.read(target);
				const header = JSON.parse(raw.slice(4, raw.indexOf('\n---', 4)));
				await writeFile(disk(target.path), '---\n' + JSON.stringify({...header, ...fields}, null, 2) + '\n---\n' + body);
			};
			const base = '甲乙丙丁戊己庚辛壬癸';
			const latest = '~={gv-blue}甲=~乙~={gv-blue}丙=~补充一~={gv-blue}丁=~戊~={gv-blue}己=~庚辛补充二~={gv-blue}壬=~~={gv-blue}癸=~';
			await remote(base); await view.reload(); await view.select(id);
			const pane = view.currentPane, editor = pane.body.editor;
			pane.body.focus(6);
			editor.dispatch({ selection: { anchor: 8, head: 6 } });
			pane.scroll.scrollTop = 72;
			await remote(latest); await view.reload('vault_change');
			await new Promise(resolve => window.requestAnimationFrame(resolve));
			const received = pane.body.value, range = editor.state.selection.main;
			const append = (text: string) => editor.dispatch({ changes: { from: editor.state.doc.length, insert: text } });
			append('\n续写'); await pane.save();
			assert.equal((await fresh()).body, latest + '\n续写');
			assert.equal(received, latest);
			assert.equal(received.slice(range.from, range.to), '庚辛');
			assert.ok(range.anchor > range.head && editor.hasFocus);
			assert.equal(pane.scroll.scrollTop, 72);
			assert.equal(undo(editor), true); assert.equal(pane.body.value, latest);
			append('\n再次续写'); await pane.save();
			assert.equal((await fresh()).body, latest + '\n再次续写');
			// Write-time changes are newer than both the screen and the store's pre-read.
			const processFile = vault.process;
			const firstWrites: string[] = [];
			const pauseNext = () => {
				const paused = Promise.withResolvers<void>(), release = Promise.withResolvers<void>();
				vault.process = async (target, change) => {
					if (target === file) {
						vault.process = processFile;
						paused.resolve(); await release.promise;
						const source = await processFile(target, change);
						firstWrites.push(source.slice(source.indexOf('\n---', 4) + 5));
						return source;
					}
					return processFile(target, change);
				};
				return { paused: paused.promise, release: release.resolve };
			};
			const parent = await store.create('上级', null);
			const ai = '\n\n---\n\n【AI 回复】进展\n[跟进会话](mock)';
			pane.title.focus(); await pane.save();
			pane.title.value = '~={gv-blue}本机=~标题';
			const titleGate = pauseNext();
			pane.title.editor.contentDOM.blur();
			await titleGate.paused;
			await remote('新正文' + ai, { parent, ai_delegated: true });
			titleGate.release(); await store.whenIdle(); await pane.save();
			const titled = await fresh();
			assert.equal(titled.title, '本机标题'); assert.equal(titled.titleMarkup, pane.title.value);
			assert.equal(titled.parent, parent); assert.equal(titled.body, '新正文' + ai);
			assert.equal(pane.body.value, '新正文'); assert.match(pane.replies.textContent, /进展/);
			append('继续'); await pane.save();
			assert.equal((await fresh()).body, '新正文继续' + ai);

			await remote('A', { ai_delegated: false }); await view.reload();
			append('B');
			const gate = pauseNext();
			const writing = pane.save(); await gate.paused;
			await remote('XA'); append('C');
			const leaving = view.select(null);
			gate.release(); await Promise.all([writing, leaving]);
			assert.equal(firstWrites.at(-1), 'XAB');
			assert.equal((await fresh()).body, 'XABC'); assert.equal(view.currentPane, null);

			await view.select(id);
			const active = view.currentPane;
			const ime = (event: string) => active.body.editor.contentDOM.dispatchEvent(new window.CompositionEvent(event, { bubbles: true }));
			active.body.focus(2); ime('compositionstart');
			await remote('前XABC'); await view.reload();
			assert.equal(active.body.value, 'XABC');
			ime('compositionend'); await new Promise(resolve => setTimeout(resolve, 20));
			assert.equal(active.body.value, '前XABC', 'canceling composition receives pending sync');
			active.body.value += 'D';
			const slow = pauseNext(), commit = active.save(); await slow.paused;
			await remote('另前XABC');
			ime('compositionstart'); active.body.value += '拼';
			slow.release(); await commit;
			assert.equal(active.body.value, '前XABCD拼');
			assert.equal((await fresh()).body, '另前XABCD');
			ime('compositionend'); await new Promise(resolve => setTimeout(resolve, 20)); await active.save();
			assert.equal((await fresh()).body, '另前XABCD拼');

			active.body.value += '离线';
			await remote('重连另前XABCD拼'); await view.reload('visibility');
			assert.equal(active.body.value, '重连另前XABCD拼离线');
			await active.save(); assert.equal((await fresh()).body, active.body.value);
			await view.changeParent(id);
			await remote('新' + active.body.value); await view.reload();
			await view.finishParentChoice();
			assert.equal(active.body.value, '新重连另前XABCD拼离线');
			active.body.value += '草稿';
			view.leaf = { view };
			view.captureForUpdate();
			const leaf = view.leaf;
			await view.onClose(); view.disposers.forEach((dispose: () => void) => dispose());
			await remote('同步新重连另前XABCD拼离线');
			const resumed = new ArrangeStore(app);
			view = new ArrangeView({ app, contentEl: root, containerEl: host, leaf }, resumed);
			leaf.view = view; Object.assign(app.workspace, { activeLeaf: leaf });
			await view.onOpen();
			const restored = view.currentPane;
			assert.equal(restored.body.value, '同步新重连另前XABCD拼离线草稿');
			await new Promise(resolve => setTimeout(resolve, 700)); await resumed.whenIdle();
			assert.equal((await fresh()).body, restored.body.value);

			const published: string[] = [];
			view.openSheet = view.openDocument = view.openCollab = () => published.push(resumed.items.find((item: any) => item.id === id).body);
			const publish = async () => {
				for (const action of ['openItemSheet', 'openItemDocument', 'openItemCollab'])
					await view[action](view.currentPane, current());
			};
			await remote('甲乙丙丁'); await view.reload();
			restored.body.value = '甲乙新丙丁';
			await remote('~={gv-blue}甲=~乙丙~={gv-blue}丁=~');
			await publish();
			assert.deepEqual(published, Array(3).fill('~={gv-blue}甲=~乙新丙~={gv-blue}丁=~'));
			published.length = 0;
			await remote('乙'); await view.reload();
			restored.body.focus(1);
			restored.body.value = '甲'; restored.title.value = '本机题';
			await remote('丙', { title:'同步题', title_markup:'同步题' });
			const bytes = await vault.read(file);
			let writes = 0;
			vault.process = async (target, change) => {
				const source = await processFile(target, change);
				if (target === file) writes++;
				return source;
			};
			const storage = Object.getOwnPropertyDescriptor(window, 'localStorage')!;
			Object.defineProperty(window, 'localStorage', { configurable: true, value: {
				getItem: () => null, setItem: () => { throw Error('no space'); },
			} });
			try {
				assert.equal(await restored.save(), false);
				assert.equal(restored.body.value, '甲'); assert.match(restored.error.textContent, /重试/);
			} finally { Object.defineProperty(window, 'localStorage', storage); }
			restored.body.editor.contentDOM.blur();
			await publish(); await view.select(null); await view.select(id);
			assert.equal(await vault.read(file), bytes);
			assert.deepEqual(published, []); assert.equal(writes, 0);
			assert.equal(view.currentPane.body.value, '丙');
			const copies = () => {
				const button = Array.from(view.currentPane.root.querySelectorAll('button')).find((el: any) => el.textContent === '查看两版') as HTMLButtonElement;
				button.click();
				return Array.from((window as any).modal.contentEl.querySelectorAll('textarea'), (el: any) => el.value);
			};
			assert.deepEqual(copies(), ['本机题\n\n甲', '同步题\n\n丙']);
			await remote('甲乙丙'); await view.reload();
			view.currentPane.body.value = '~={gv-blue}甲乙=~丙';
			await remote('甲~={gv-purple}乙丙=~');
			await publish();
			assert.deepEqual(published, []); assert.equal(writes, 0);
			assert.deepEqual(copies().slice(0,2), ['同步题\n\n~={gv-blue}甲乙=~丙', '同步题\n\n甲~={gv-purple}乙丙=~']);

			// Extending an existing run moves a delimiter. The other edit must never
			// move across that delimiter or be undone, even when both sides type.
			const blue = (s: string) => '~={gv-blue}' + s + '=~';
			for (const synced of [blue('甲乙') + '丁戊', blue('甲乙') + '增丙丁戊']) {
				const start = blue('甲乙') + '丙丁戊';
				await remote(start); await view.reload();
				const body = view.currentPane.body, from = start.indexOf('丙');
				body.focus(from);
				body.editor.dispatch({ selection: { anchor: from, head: from + 1 } });
				assert.ok(body.applyStyle('text-blue'));
				body.editor.dispatch({ changes: { from: body.value.length, insert: '新句' } });
				const local = blue('甲乙丙') + '丁戊新句';
				assert.equal(body.value, local);
				await remote(synced);
				await publish();
				assert.equal((await fresh()).body, synced);
				assert.equal(writes, 0); assert.deepEqual(published, []);
				assert.deepEqual(copies().slice(0, 2), ['同步题\n\n' + local, '同步题\n\n' + synced]);
			}

			Platform.isMobileApp = false;
			await resumed.configure({ showParentDetailPane: true }); await view.reload();
			const nextParent = await resumed.create('另一上级', null);
			view.parentPane.body.value = '上级草稿';
			await remote('子正文', { parent: nextParent });
			await view.run(() => resumed.togglePin(id));
			assert.equal((await fresh(parent)).body, '上级草稿');
			assert.equal(view.parentPane.itemId, nextParent);
			const parentFile = files.get((await fresh(nextParent)).path);
			await remote('乙', {}, parentFile); await view.reload();
			view.parentPane.body.value = '甲'; view.currentPane.body.value += '关闭前续写';
			await remote('丙', {}, parentFile);
			await view.onClose();
			assert.equal((await fresh(nextParent)).body, '丙');
			assert.equal((await fresh()).body, '子正文关闭前续写');
			return;
		}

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
		const bold = tools.querySelector<HTMLButtonElement>('[aria-label="粗体"]')!;
		assert.equal(bold.dataset.icon, 'bold');
		bold.click();
		assert.equal(pane.title.editor.contentDOM.querySelector('.gvkit-arrange-bold')?.textContent, '标题');
		await pane.save();
		const styled = store.items.find((item: any) => item.id === id);
		assert.equal(styled.title, '标色标题');
		assert.match(styled.titleMarkup, /gv-bold/);
		view.paintLists();
		assert.equal(view.list.querySelector(`[data-id="${id}"] .gvkit-arrange-bold`)?.textContent, '标题');
		bold.click();
		assert.equal(pane.title.value, coloredTitle);
		const purpleBackground = tools.querySelector<HTMLButtonElement>('[aria-label="紫色背景"]')!;
		assert.equal(purpleBackground.hasAttribute('title'), false,
			'Obsidian aria-label tooltip must not be duplicated by a native title tooltip');
		purpleBackground.click();
		await pane.save();
		assert.equal(store.items.find((item: any) => item.id === id).title, '标色标题');
		assert.match(store.items.find((item: any) => item.id === id).titleMarkup, /gv-bg-purple/u);

		const bodyFrom = pane.body.value.indexOf('附注');
		// happy-dom has no layout. Give the selection and its scroller visible bounds.
		pane.scroll.getBoundingClientRect = () => new window.DOMRect(0, 0, 320, 480);
		window.Range.prototype.getBoundingClientRect = () => new window.DOMRect(10, 50, 40, 20);
		pane.body.focus(bodyFrom);
		pane.body.editor.dispatch({ selection: { anchor: bodyFrom, head: bodyFrom + 2 } });
		tools = pane.root.querySelector<HTMLElement>('.gvkit-arrange-style-tools')!;
		assert.equal(tools.hidden, false);
		const originalNote = pane.body.value;
		bold.click();
		assert.equal(pane.body.editor.contentDOM.querySelector('strong')?.textContent, '附注');
		await pane.save();
		assert.ok(store.items.find((item: any) => item.id === id).body.includes('**附注**'));
		bold.click();
		assert.equal(pane.body.value, originalNote);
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
}
