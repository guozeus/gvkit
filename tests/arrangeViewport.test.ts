import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { Window } from 'happy-dom';
import { defaultArrangeState } from '../src/arrangeCore.ts';

// Tests the production view's event ordering, not physical iOS keyboard layout.
const shim = `
export class ItemView {
 constructor(leaf) { Object.assign(this, leaf); this.disposers = []; }
 register(fn) { this.disposers.push(fn); }
 registerEvent() {}
 registerInterval(id) { this.register(() => window.clearInterval(id)); }
 registerDomEvent(el, type, fn) { el.addEventListener(type, fn); this.register(() => el.removeEventListener(type, fn)); }
}
export const Platform = { isMobileApp: true, isIosApp: true, isPhone: true };
export class Scope { register() {} }
export class Modal {}
export class Menu {}
export class Notice { constructor(message) { throw Error(message); } }
export class Setting {}
export class TFile {}
export class TFolder {}
export class Plugin {}
export class WorkspaceLeaf {}
export const MarkdownRenderer = { render: async () => {} };
export const requestUrl = req => window.talkRequest(req); export function sanitizeHTMLToDom(html) { const el=document.createElement('template');el.innerHTML=html;return el.content; }
export const setIcon = () => {};
export const getFrontMatterInfo = () => ({});
export const parseYaml = JSON.parse;
export const stringifyYaml = JSON.stringify;
`;

test('keyboard compensation follows delayed host resize, preserves draft, and cleans up', async () => {
	const bundle = await build({ entryPoints: ['src/arrangeView.ts'], bundle: true, platform: 'node', format: 'cjs', write: false,
		plugins: [{ name: 'obsidian-shim', setup(b) {
			b.onResolve({ filter: /^obsidian$/ }, () => ({ path: 'obsidian', namespace: 'shim' }));
			b.onLoad({ filter: /.*/, namespace: 'shim' }, () => ({ contents: shim, loader: 'js' }));
		} }] });
	const module: any = { exports: {} };
	new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(module, module.exports, createRequire(import.meta.url));
	const window = new Window();
	const meta = window.document.createElement('meta');
	meta.name = 'viewport'; meta.content = 'width=device-width, initial-scale=1, maximum-scale=5';
	window.document.head.append(meta);
	const originalViewport = meta.content;
	const saved = new Map(['window', 'document', 'ResizeObserver', 'MutationObserver', 'requestAnimationFrame', 'cancelAnimationFrame', 'Node', 'NodeFilter', 'Text', 'HTMLElement', 'getComputedStyle'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
	let notifyResize = () => {};
	let disconnected = false;
	let observedBox = '';
	let observedTarget: unknown;
	const viewport = Object.assign(new window.EventTarget(), { height: 500, offsetTop: 0 });
	Object.defineProperty(window, 'visualViewport', { value: viewport });
	const root = window.document.createElement('div');
	window.document.body.append(root);
	let hostBottom = 844;
	root.getBoundingClientRect = () => ({ bottom: hostBottom, left: 0, width: 440 } as any);
	const proto: any = window.HTMLElement.prototype;
	proto.empty = function () { this.replaceChildren(); };
	proto.addClass = function (...names: string[]) { this.classList.add(...names); };
	proto.toggleClass = function (name: string, on: boolean) { this.classList.toggle(name, on); };
	proto.createEl = function (tag: string, options: any = {}) {
		if (typeof options === 'string') options = { cls: options };
		const el = window.document.createElement(tag);
		if (options.cls) el.className = options.cls;
		if (options.text) el.textContent = options.text;
		for (const [key, value] of Object.entries(options.attr ?? {})) el.setAttribute(key, String(value));
		this.append(el); return el;
	};
	proto.createDiv = function (options: unknown) { return this.createEl('div', options); };
	proto.createSpan = function (options: unknown) { return this.createEl('span', options); };
	for (const key of ['MutationObserver', 'Node', 'NodeFilter', 'Text', 'HTMLElement']) (globalThis as any)[key] = (window as any)[key];
	Object.assign(globalThis, { requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window), getComputedStyle: window.getComputedStyle.bind(window) });
	Object.assign(globalThis, { window, document: window.document, ResizeObserver: class {
		callback: () => void;
		rootObserver = false;
		constructor(callback: () => void) { this.callback = callback; }
		observe(target: unknown, options?: { box: string }) {
			if (target === root) { this.rootObserver = true; notifyResize = this.callback; observedTarget = target; observedBox = options?.box ?? ''; }
		}
		disconnect() { if (this.rootObserver) disconnected = true; }
	} });
	let view: any;
	let active = true;
	const leafCallbacks: (() => void)[] = [];
	const changeLeaf = () => leafCallbacks.forEach(fn => fn());
	try {
		const store = { load: async () => {}, refresh: async () => {}, enableRewards: async () => {}, rewards: [], isolatedItems: new Set(), v2: { pending: false }, facts: () => ({ day: '2026-10-26', x: 0, y: 0, remaining: 0, achieved: false, color: 'blue' }), items: [] as any[], directChildren(id: string) { return this.items.filter(item => item.parent === id); }, state: defaultArrangeState() };
		const keyboardButton = { role: 'keyboard' };
		const buttons = { slot: 'toolbar', buttons: [keyboardButton], setButtons(list: typeof keyboardButton[]) { this.buttons = list; } };
		view = new module.exports.ArrangeView({ contentEl: root, app: {
			mobileToolbar: { keyboardButton, buttons },
			vault: { on: () => ({}) },
			workspace: { getActiveViewOfType: () => active ? view : null, on: (_name: string, fn: () => void) => { leafCallbacks.push(fn); return {}; } },
		} }, store);
		await view.onOpen();
		assert.equal(root.dataset.ignoreSwipe, 'true');
		assert.equal(window.document.body.dataset.ignoreSwipe, undefined, 'normal notes must retain host swipes');
		assert.equal(root.style.paddingBottom, '344px', 'opening with an already visible keyboard fits immediately');
		assert.equal(observedTarget, root);
		assert.equal(observedBox, 'border-box');
		const input = root.querySelector('textarea')!;
		input.style.fontSize = '8px';
		input.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
		assert.match(meta.content, /maximum-scale=1/);
		assert.ok(!meta.content.includes('maximum-scale=5'));
		input.dispatchEvent(new window.Event('pointercancel', { bubbles: true }));
		await new Promise(resolve => window.setTimeout(resolve, 5));
		assert.equal(meta.content, originalViewport, 'scroll gesture without focus cannot leave a viewport lock');
		input.dispatchEvent(new window.Event('touchstart', { bubbles: true }));
		input.focus();
		const second = root.createEl('textarea');
		second.style.fontSize = '9px'; second.focus();
		await new Promise(resolve => window.setTimeout(resolve, 5));
		assert.match(meta.content, /maximum-scale=1/, 'moving between small editors retains protection');
		second.blur();
		await new Promise(resolve => window.setTimeout(resolve, 5));
		assert.equal(meta.content, originalViewport, 'blur restores exact host viewport');
		input.focus(); active = false; changeLeaf();
		assert.equal(meta.content, originalViewport, 'leaving the view restores viewport');
		active = true; input.blur(); second.remove(); input.style.fontSize = '16px'; input.focus();
		assert.equal(meta.content, originalViewport, 'normal-size editors do not change host viewport');
		const submit = root.querySelector<HTMLButtonElement>('.gvkit-arrange-submit')!;
		assert.equal(submit.hidden, true, 'empty input does not show a submit button');
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-keyboard-gap'), '7px');
		input.value = '尚未提交的中文草稿'; input.focus();
		input.dispatchEvent(new window.Event('input'));
		assert.equal(submit.hidden, false);
		input.value = ' \n '; input.dispatchEvent(new window.Event('input'));
		assert.equal(submit.hidden, true, 'whitespace cannot be submitted');
		input.value = '尚未提交的中文草稿'; input.dispatchEvent(new window.Event('input'));
		store.state.keyboardGap = 0; await view.reload();
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-keyboard-gap'), '0px');
		// Native host catches up after the last visualViewport event.
		hostBottom = 500; notifyResize();
		assert.equal(root.style.paddingBottom, '', 'host-reserved space must not be subtracted twice');
		// Host can also resize first; only the remaining obscured region is padded.
		hostBottom = 844; notifyResize();
		assert.equal(root.style.paddingBottom, '344px');
		viewport.offsetTop = 30; viewport.dispatchEvent(new window.Event('scroll'));
		assert.equal(root.style.paddingBottom, '314px');
		viewport.height = 460; viewport.dispatchEvent(new window.Event('resize'));
		assert.equal(root.style.paddingBottom, '354px');
		hostBottom = 490; notifyResize();
		assert.equal(root.style.paddingBottom, '');
		viewport.height = 844; viewport.offsetTop = 0; viewport.dispatchEvent(new window.Event('resize'));
		hostBottom = 844; notifyResize();
		assert.equal(root.style.paddingBottom, '');
		assert.equal(root.querySelectorAll('.gvkit-arrange-composer textarea').length, 1);
		assert.equal(root.querySelector('textarea'), input);
		assert.equal(input.value, '尚未提交的中文草稿');
		assert.equal(window.document.activeElement, input);
		viewport.height = 500; viewport.dispatchEvent(new window.Event('resize'));
		assert.equal(root.style.paddingBottom, '344px');
		// iPhone trace: viewport stays 956; CSS inset arrives before the host shrinks.
		Object.defineProperty(window, 'innerHeight', { value: 956 });
		const hostStyle = window.document.createElement('style');
		hostStyle.textContent = '.gvkit-arrange { padding-bottom: var(--safe-area-inset-bottom) !important; }';
		window.document.head.append(hostStyle);
		viewport.height = 956; hostBottom = 956;
		root.style.setProperty('--safe-area-inset-bottom', '378px');
		root.style.setProperty('--keyboard-height', '378px');
		viewport.dispatchEvent(new window.Event('scroll'));
		assert.equal(root.style.paddingBottom, '378px', 'before host shrink the keyboard still needs avoidance');
		assert.equal(root.classList.contains('gvkit-arrange-keyboard-open'), true);
		assert.equal(root.classList.contains('gvkit-arrange-composer-keyboard'), true, 'focused composer expands mobile detail while keyboard occupies space');
		const backdrop = window.document.querySelector<HTMLElement>('.gvkit-arrange-keyboard-backdrop')!;
		assert.equal(backdrop.hidden, false);
		assert.equal(backdrop.style.top, '577px');
		assert.equal(backdrop.style.width, '440px');
		const composer = input.parentElement!;
		const avoidsClose = () => composer.classList.contains('gvkit-iphone-keyboard');
		assert.equal(avoidsClose(), false, 'web toolbar does not consume extra space');
		assert.equal(buttons.buttons[0], keyboardButton);
		window.document.body.classList.add('has-native-chrome');
		notifyResize();
		const dismiss = root.querySelector<HTMLButtonElement>('.gvkit-dismiss-keyboard')!;
		assert.equal(avoidsClose(), true);
		assert.equal(dismiss.hidden, true, 'native iPhone has only the host dismiss button');
		assert.deepEqual(buttons.buttons, [keyboardButton]);
		active = false; changeLeaf(); assert.equal(backdrop.hidden, true, 'switching leaves hides decoration immediately');
		assert.equal(buttons.buttons[0], keyboardButton);
		active = true; changeLeaf(); assert.equal(backdrop.hidden, false);
		assert.equal(dismiss.hidden, true);
		delete (view.app as any).mobileToolbar;
		notifyResize();
		assert.equal(avoidsClose(), true, 'reserve space without a private toolbar API');
		assert.equal(dismiss.hidden, true);
		window.document.body.classList.remove('has-native-chrome');
		notifyResize();
		assert.equal(dismiss.hidden, false, 'GVKit is the fallback when native controls are off');
		window.document.body.classList.add('has-native-chrome');
		notifyResize();
		// Simulate text that fits only when the actions have their own row.
		const stacked = () => composer.classList.contains('gvkit-composer-stacked');
		const before = input.getAttribute('style');
		input.style.lineHeight = '24px'; input.style.padding = '12px';
		let compact = 2, full = 1;
		Object.defineProperty(input, 'scrollHeight', { configurable: true, get: () => 24 + 24 * (stacked() ? full : compact) });
		for (let i = 0; i < 3; i++) {
			view.resizeComposer();
			assert.equal(stacked(), true, 'repeat layout must not oscillate');
			assert.equal(input.style.height, '48px');
		}
		compact = 10; full = 8;
		view.resizeComposer();
		assert.equal(input.style.height, '168px', 'the six-row limit still applies');
		assert.equal(input.style.overflowY, 'auto');
		compact = full = 1;
		view.resizeComposer();
		assert.equal(stacked(), false, 'editing back to a short draft restores the compact row');
		assert.equal(input.style.overflowY, 'hidden');
		Reflect.deleteProperty(input, 'scrollHeight');
		input.setAttribute('style', before ?? '');
		view.app.mobileToolbar = { keyboardButton, buttons };
		hostBottom = 578; notifyResize();
		assert.equal(root.style.paddingBottom, '0px', 'explicit zero prevents the host CSS inset returning');
		assert.equal(window.getComputedStyle(root).paddingBottom, '0px');
		assert.equal(root.style.getPropertyPriority('padding-bottom'), 'important');
		// A keyboard height change is also phased: only its uncovered difference is reserved.
		root.style.setProperty('--keyboard-height', '400px');
		root.style.setProperty('--safe-area-inset-bottom', '400px');
		viewport.dispatchEvent(new window.Event('scroll'));
		assert.equal(root.style.paddingBottom, '22px');
		hostBottom = 556; notifyResize();
		assert.equal(root.style.paddingBottom, '0px');
		root.style.setProperty('--keyboard-height', '0px');
		root.style.setProperty('--safe-area-inset-bottom', '34px');
		hostBottom = 956; notifyResize();
		assert.equal(root.style.paddingBottom, '');
		assert.equal(root.style.getPropertyPriority('padding-bottom'), '');
		assert.equal(window.getComputedStyle(root).paddingBottom, '34px', 'keyboard close restores the original idle CSS');
		assert.equal(root.classList.contains('gvkit-arrange-keyboard-open'), false);
		assert.equal(root.classList.contains('gvkit-arrange-composer-keyboard'), false, 'keyboard close restores panel sizing even while composer stays focused');
		assert.equal(backdrop.hidden, true, 'keyboard close hides the background');
		assert.equal(avoidsClose(), false, 'release the space on keyboard close');
		assert.equal(buttons.buttons[0], keyboardButton);
		assert.equal(input.value, '尚未提交的中文草稿');
		assert.equal(root.querySelector('textarea'), input);
		root.style.setProperty('--keyboard-height', '378px'); notifyResize();
		assert.equal(root.classList.contains('gvkit-arrange-keyboard-open'), true);
		input.style.fontSize = '8px'; input.dispatchEvent(new window.Event('touchstart', { bubbles: true }));
		assert.match(meta.content, /maximum-scale=1/);
		// Model the native focus scroll racing the first keyboard/host reflow.
		store.items.push({ id: 'focus-item', title: '首次标题', body: '正文', parent: null, date: null, completedAt: null, pinned: false });
		await view.select('focus-item');
		const title = view.currentPane.title;
		const scroller = root.querySelector<HTMLElement>('.gvkit-arrange-detail-scroll')!;
		scroller.scrollTop = 0;
		title.dom.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
		scroller.scrollTop = 120; // Native first-focus scroll used the pre-keyboard panel.
		title.focus(); title.setSelectionRange(2, 2);
		notifyResize();
		assert.equal(root.classList.contains('gvkit-arrange-composer-keyboard'), false);
		assert.equal(root.classList.contains('gvkit-arrange-detail-keyboard'), true, 'detail editing expands while keyboard occupies space');
		assert.equal(title.selectionStart, 2, 'native caret placement survives');
		assert.equal(buttons.buttons[0], keyboardButton, 'title has no GVKit dismiss action');
		assert.equal(avoidsClose(), true, 'a draft remains submittable while editing the title');
		title.dom.dispatchEvent(new window.Event('touchmove', { bubbles: true })); scroller.scrollTop = 60;
		notifyResize();
		assert.equal(title.selectionStart, 2, 'fitting never rewrites the native caret');
		title.blur();
		view.currentPane.preview.click();
		const note = view.currentPane.body.editor.contentDOM;
		assert.equal(window.document.activeElement === note, true);
		assert.equal(dismiss.hidden, true, 'native iPhone note uses the same single dismiss action');
		assert.equal(buttons.buttons[0], keyboardButton);
		note.blur();
		assert.equal(view.detail.hidden, false);
		scroller.scrollTop = 240; // Opening details positioned the newest child here.
		input.focus();
		assert.equal(root.classList.contains('gvkit-arrange-composer-keyboard'), true);
		assert.equal(scroller.scrollTop, 240, 'opening the child composer keeps the newest child visible');
		input.value = '正在输入新子事项'; input.dispatchEvent(new window.Event('input'));
		viewport.height = 480; viewport.dispatchEvent(new window.Event('resize'));
		assert.equal(scroller.scrollTop, 240, 'keyboard viewport changes do not reset the detail position while typing');
		input.blur(); scroller.scrollTop = 160; input.focus();
		assert.equal(scroller.scrollTop, 160, 'manual detail scrolling survives closing and reopening the keyboard');
		view.detail.style.height = '180px'; view.full = false;
		input.blur();
		assert.equal(root.classList.contains('gvkit-arrange-composer-keyboard'), false);
		assert.equal(view.detail.style.height, '180px', 'temporary expansion preserves the manual panel size');
		assert.equal(view.full, false);
		await view.onClose(); view.disposers.forEach((fn: () => void) => fn());
		assert.equal(root.dataset.ignoreSwipe, undefined, 'closing restores host behavior');
		assert.equal(meta.content, originalViewport, 'unloading restores the original viewport');
		assert.equal(window.document.querySelector('.gvkit-arrange-keyboard-backdrop'), null);
		assert.equal(disconnected, true);
		assert.equal(root.classList.contains('gvkit-arrange-keyboard-open'), false);
		assert.equal(root.style.paddingBottom, '');
		assert.equal(root.style.getPropertyValue('--gvkit-arrange-keyboard-gap'), '');
		viewport.height = 400; viewport.dispatchEvent(new window.Event('resize'));
		assert.equal(root.style.paddingBottom, '', 'closed view has no viewport listeners');
	} finally {
		view?.disposers.forEach((fn: () => void) => fn());
		await window.happyDOM.close();
		for (const [key, descriptor] of saved) {
			if (descriptor) Object.defineProperty(globalThis, key, descriptor);
			else Reflect.deleteProperty(globalThis, key);
		}
	}
});


test('list date buttons retain blue and overdue red against the host button selector', async () => {
 const window = new Window();
 try {
  // Obsidian 1.14.5's button:not(.clickable-icon) outranks a single class.
  const style = window.document.createElement('style');
  style.textContent = `:root { --text-normal: #222222; --color-red: #e93147; --gvkit-arrange-date-color: #0066ff; }
  button { --text-color: var(--text-normal); } button:not(.clickable-icon) { color: var(--text-color); }
  ` + await readFile('styles.css', 'utf8');
  window.document.head.append(style);
  window.document.body.innerHTML = '<div class="gvkit-arrange"><button class="gvkit-arrange-row-date">今天</button><button class="gvkit-arrange-row-date is-overdue">昨天</button></div>';
  const [today, late] = window.document.querySelectorAll('button');
  assert.equal(window.getComputedStyle(today).color,'#0066ff');
  assert.equal(window.getComputedStyle(late).color,'#e93147');
 } finally { await window.happyDOM.close(); }
});
