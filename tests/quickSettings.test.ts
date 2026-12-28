import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { Window } from 'happy-dom';

const bundle = await build({ stdin: { contents: "export * from './src/quickSettings'; export { IndexNavigationStore } from './src/indexNavigationStore'; export { PublishSettings } from './src/publishSettings'; export { TFile, TFolder, Notice } from 'obsidian';", resolveDir: process.cwd() }, bundle: true, platform: 'node', format: 'esm', write: false,
	plugins: [{ name: 'obsidian-adapter', setup(b) {
		b.onResolve({ filter: /^obsidian$/ }, () => ({ path: 'obsidian', namespace: 'test' }));
		b.onLoad({ filter: /.*/, namespace: 'test' }, () => ({ contents: 'export const setIcon=()=>{}; export const requestUrl=()=>{}; export class Modal {} export class Notice {static messages=[];constructor(text){Notice.messages.push(text)}} export class TFile {} export class TFolder {} export const getFrontMatterInfo=()=>({}); export const parseYaml=JSON.parse; export const stringifyYaml=JSON.stringify;'  }));
	} }],
});
const { PublishSettings, renderQuickSettings, DocumentQuickSettings, IndexNavigationStore, TFile, TFolder, Notice } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles![0]!.contents).toString('base64'));
const settle = () => new Promise<void>(resolve => setImmediate(resolve));

test('real voice list arrives late; choices persist through existing queue without altering other settings', async () => {
	const win = new Window(), root = win.document.createElement('div'); win.document.body.append(root);
	let saved: any = { publishShortcut: false, arrange: { keep: true }, zhouyouSyncUrl: 'https://example.com/api/producer-documents/obsidian-sync' };
	const store = new PublishSettings({ loadData: async () => saved, saveData: async d => { saved = structuredClone(d); } }); await store.load();
	const synth = new win.EventTarget() as any;
	let voices: any[] = []; synth.getVoices = () => voices;
	const cleanup = renderQuickSettings(root as any, synth, store);
	try {
		const voice = root.querySelector('select')!, rate = root.querySelector('input')!;
		assert.equal(voice.options.length, 1); assert.match(root.textContent, /尚未返回/);
		voices = [{ voiceURI: 'device-a', name: '设备声音甲', lang: 'zh-CN' }, { voiceURI: 'device-b', name: 'Device B', lang: 'en-US' }];
		synth.dispatchEvent(new win.Event('voiceschanged'));
		assert.equal(voice.options.length, 2); assert.equal(voice.options[1]!.text, '设备声音甲 · zh-CN');
		voice.value = 'device-a'; voice.dispatchEvent(new win.Event('change'));
		rate.value = '1.4'; rate.dispatchEvent(new win.Event('input')); rate.dispatchEvent(new win.Event('change'));
		await store.setPublishShortcut(true); await settle();
		assert.deepEqual(saved.readAloud, { voiceURI: 'device-a', rate: 1.4, pitch: 1 });
		assert.equal(saved.publishShortcut, true); assert.deepEqual(saved.arrange, { keep: true });
		assert.equal(saved.zhouyouSyncUrl, 'https://example.com/api/producer-documents/obsidian-sync');
		assert.match(root.textContent, /已保存/);
		const reloaded = new PublishSettings({ loadData: async () => saved, saveData: async () => {} }); await reloaded.load();
		assert.deepEqual(reloaded.getReadAloudPreferences(), saved.readAloud);
		cleanup(); voices = []; synth.dispatchEvent(new win.Event('voiceschanged')); assert.equal(voice.options.length, 2);
	} finally { cleanup(); await win.happyDOM.abort(); }
});

test('missing saved voice remains saved when changing rate; failed save is shown honestly', async () => {
	const win = new Window(), root = win.document.createElement('div');
	let fail = false;
	const store = new PublishSettings({ loadData: async () => ({ readAloud: { voiceURI: 'other-device', rate: 1.2 } }), saveData: async () => { if (fail) throw Error('disk'); } }); await store.load();
	const cleanup = renderQuickSettings(root as any, undefined, store);
	try {
		const rate = root.querySelector('input')!; rate.value = '1.5'; rate.dispatchEvent(new win.Event('change')); await settle();
		assert.deepEqual(store.getReadAloudPreferences(), { voiceURI: 'other-device', rate: 1.5, pitch: 1 });
		fail = true; rate.value = '1.8'; rate.dispatchEvent(new win.Event('change')); await settle();
		assert.match(root.textContent, /未能保存/); assert.equal(rate.value, '1.5');
		assert.deepEqual(store.getReadAloudPreferences(), { voiceURI: 'other-device', rate: 1.5, pitch: 1 });
	} finally { cleanup(); await win.happyDOM.abort(); }
});

test('invalid persisted rate falls back to normal speed', async () => {
	for (const rate of [null, '2', 0, 4, NaN]) {
		const store = new PublishSettings({ loadData: async () => ({ readAloud: { rate } }), saveData: async () => {} }); await store.load();
		assert.equal(store.getReadAloudPreferences().rate, 1);
	}
});

test('pitch defaults for existing settings, validates its native range, and round trips independently of speed', async () => {
	for (const pitch of [undefined, null, '1.2', -0.1, 2.1, NaN]) {
		const store = new PublishSettings({ loadData: async () => ({ readAloud: { rate: 1.4, pitch } }), saveData: async () => {} });
		await store.load(); assert.deepEqual(store.getReadAloudPreferences(), { voiceURI: '', rate: 1.4, pitch: 1 });
	}
	for (const pitch of [0, 0.6, 1.8, 2]) {
		let saved: any = { readAloud: { voiceURI: 'zh', rate: 1.4 }, arrange: { keep: true } };
		const store = new PublishSettings({ loadData: async () => saved, saveData: async data => { saved = structuredClone(data); } });
		await store.load(); await store.setReadAloudPreferences({ ...store.getReadAloudPreferences(), pitch });
		const reloaded = new PublishSettings({ loadData: async () => saved, saveData: async () => {} }); await reloaded.load();
		assert.deepEqual(reloaded.getReadAloudPreferences(), { voiceURI: 'zh', rate: 1.4, pitch });
		assert.deepEqual(saved.arrange, { keep: true });
	}
});

test('compact controls expose live name and value while adjusting, inline value on release, and restore failed pitch save', async () => {
	const win = new Window(), root = win.document.createElement('div'); win.document.body.append(root);
	let fail = false, saved: any = { readAloud: { voiceURI: '', rate: 1.4, pitch: 0.8 } };
	const store = new PublishSettings({ loadData: async () => saved, saveData: async data => { if (fail) throw Error('disk'); saved = structuredClone(data); } }); await store.load();
	const synth = new win.EventTarget() as any; synth.getVoices = () => [{ voiceURI: 'zh', name: '婷婷（增强）', lang: 'zh-CN' }];
	const cleanup = renderQuickSettings(root as any, synth, store);
	try {
		assert.equal(root.querySelector('.gvkit-quick-speech-heading')!.textContent, '朗读');
		assert.equal(root.querySelector('optgroup')!.label, '朗读音色');
		const voice = root.querySelector('select')!;
		voice.value = 'zh'; voice.dispatchEvent(new win.Event('change')); await settle();
		assert.equal(root.querySelector('.gvkit-quick-voice > span')!.textContent, '婷婷');
		assert.equal(voice.options[1]!.text, '婷婷（增强） · zh-CN');
		const pitch = root.querySelector('[aria-label="朗读音高"]')! as any;
		const wrap = pitch.parentElement, hint = wrap.querySelector('.gvkit-quick-slider-hint'), value = wrap.querySelector('.gvkit-quick-slider-value');
		assert.equal(hint.hidden, true); assert.equal(value.textContent, '0.8');
		pitch.dispatchEvent(new win.Event('pointerdown')); assert.equal(hint.hidden, false); assert.equal(value.hidden, true);
		pitch.value = '1.6'; pitch.dispatchEvent(new win.Event('input')); assert.equal(hint.textContent, '音高 1.6');
		pitch.dispatchEvent(new win.Event('change')); pitch.dispatchEvent(new win.Event('pointerup')); await settle();
		assert.equal(hint.hidden, true); assert.equal(value.hidden, false); assert.equal(value.textContent, '1.6');
		assert.equal(value.style.insetInlineStart, '8px', 'value remains opposite the thumb');
		assert.deepEqual(saved.readAloud, { voiceURI: 'zh', rate: 1.4, pitch: 1.6 });
		fail = true; pitch.value = '0.2'; pitch.dispatchEvent(new win.Event('input')); pitch.dispatchEvent(new win.Event('change')); await settle();
		assert.equal(pitch.value, '1.6'); assert.equal(value.textContent, '1.6'); assert.match(root.textContent, /未能保存/);
		pitch.dispatchEvent(new win.Event('pointerdown')); pitch.dispatchEvent(new win.Event('pointercancel')); assert.equal(hint.hidden, true);
		pitch.dispatchEvent(new win.Event('input')); pitch.dispatchEvent(new win.Event('keyup')); assert.equal(hint.hidden, true);
	} finally { cleanup(); await win.happyDOM.abort(); }
});

test('only device zh-family choices are shown; a saved non-Chinese choice survives rate changes', async () => {
	const win = new Window(), root = win.document.createElement('div');
	const store = new PublishSettings({ loadData: async () => ({ readAloud: { voiceURI: 'en', rate: 1 } }), saveData: async () => {} }); await store.load();
	const synth = new win.EventTarget() as any;
	synth.getVoices = () => ['zh-CN', 'zh-TW', 'zh-HK', 'zh_HK', 'ZH', 'en-US', 'ja-JP'].map((lang, index) => ({ voiceURI: index === 5 ? 'en' : lang, name: lang, lang }));
	const cleanup = renderQuickSettings(root as any, synth, store);
	try {
		assert.deepEqual([...root.querySelector('select')!.options].map(option => option.value), ['', 'zh-CN', 'zh-TW', 'zh-HK', 'zh_HK', 'ZH']);
		assert.match(root.textContent, /其他语言音色继续保留/);
		const rate = root.querySelector('input')!; rate.value = '1.2'; rate.dispatchEvent(new win.Event('change')); await settle();
		assert.deepEqual(store.getReadAloudPreferences(), { voiceURI: 'en', rate: 1.2, pitch: 1 });
		assert.equal(root.querySelector('.gvkit-quick-settings-controls')!.children.length, 3);
	} finally { cleanup(); await win.happyDOM.abort(); }
});

test('gear on all Markdown; only native mobile mode button hidden, restored on unload; desktop untouched', async () => {
	const css = await readFile('styles.css', 'utf8');
	for (const mobile of [true, false]) {
		const win = new Window(), doc = win.document; doc.body.classList.toggle('is-mobile', mobile);
		const style = doc.createElement('style'); style.textContent = css; doc.head.append(style);
		const containerEl = doc.createElement('div'); containerEl.className = 'workspace-leaf-content'; containerEl.setAttribute('data-type', 'markdown'); doc.body.append(containerEl);
		const actions = doc.createElement('div'); actions.className = 'view-actions'; containerEl.append(actions);
		const native = doc.createElement('button'); actions.append(native); let mode = 'source'; native.onclick = () => { mode = mode === 'source' ? 'preview' : 'source'; };
		const other = ['更多', '发布', '朗读', '第三方插件'].map(title => { const b = doc.createElement('button'); b.textContent = title; actions.append(b); return b; });
		let opens = 0;
		const view = { containerEl, modeButtonEl: native, file: { extension: 'md', path: '日志/任意.md' }, getViewType: () => 'markdown',
			addAction: (_icon: string, title: string, callback: () => void) => { const b = doc.createElement('button'); b.textContent = title; b.onclick = callback; actions.prepend(b); return b; } };
		const leaf = { view }; let leaves = [leaf];
		const manager = new DocumentQuickSettings({ isMobile: mobile, getLeaves: () => leaves, openSettings: (v: unknown) => { assert.equal(v, view); opens++; } });
		try {
			manager.refresh(); manager.refresh();
			const gear = actions.querySelector('.gvkit-quick-settings-action')! as any; gear.click(); assert.equal(opens, 1);
			assert.equal(actions.lastElementChild, gear, 'gear follows every actual action including native more-options');
			const late = doc.createElement('button'); late.textContent = 'late plugin'; actions.prepend(late); manager.refresh();
			assert.equal(actions.lastElementChild, gear); late.remove();
			assert.equal(actions.children.length, 6);
			assert.equal(win.getComputedStyle(native).display === 'none', mobile);
			for (const b of other) assert.notEqual(win.getComputedStyle(b).display, 'none');
			native.click(); assert.equal(mode, 'preview', 'native switching is still enabled');
			leaves = []; manager.refresh(); assert.equal(gear.isConnected, false); assert.equal(native.classList.contains('gvkit-hide-mode-toggle'), false);
			leaves = [leaf]; manager.refresh(); manager.destroy();
			assert.equal(actions.children.length, 5); assert.equal(native.classList.contains('gvkit-hide-mode-toggle'), false);
		} finally { manager.destroy(); await win.happyDOM.abort(); }
	}
});

test('Index chapter action on mobile and desktop uses only the current folder and never overwrites', async () => {
	for (const mobile of [true, false]) {
		const win = new Window(), actions = win.document.createElement('div');
		const prefix = mobile ? '书稿/' : '';
		const note = (name: string) => Object.assign(new TFile(), { name, path: prefix + name, extension: 'md' });
		const children = [note('第10章.md'), note('第12章草稿.md'), { name: '第20章.md' }];
		const calls: string[] = [];
		const folder = Object.assign(new TFolder(), { path: prefix.slice(0, -1) || '/', children });
		const file = Object.assign(note('Index.md'), { parent: folder });
		children.push(file);
		let disk = '---\ngvid: fixed\n---\n# 手写前言\n';
		let live = disk + (mobile ? '正在输入\n' : '');
		let resume!: () => void;
		const saving = new Promise<void>(resolve => { resume = resolve; });
		const vault = {
			getRoot: () => folder,
			getAbstractFileByPath: (path: string) => path === folder.path ? folder : path === file.path ? file : null,
			async read() { return disk; },
			async process(_file: unknown, fn: (src: string) => string) {
				await saving;
				return disk = fn(disk);
			},
			async create(path: string, text: string) {
				calls.push(path);
				if (calls.length === 3) throw new Error('busy');
				assert.equal(text, '');
				const created = Object.assign(note(path.slice(prefix.length)), { parent: folder });
				children.push(created);
				return created; // no create event
			},
		};
		const view = { file, getViewType: () => 'markdown',
			getMode: () => mobile ? 'source' : 'preview', data: disk,
			getViewData: () => live,
			setViewData(text: string, clear: boolean) { assert.equal(clear, false); live = text; },
			editor: {
				getValue: () => live, offsetToPos: (n: number) => n,
				replaceRange(text: string, from: number, to: number) { live = live.slice(0, from) + text + live.slice(to); },
			},
			async save() { await saving; this.data = disk = live; },
			addAction(icon: string, title: string, click: () => void) {
				const b = win.document.createElement('button');
				b.id = icon; b.title = title; b.onclick = click; actions.prepend(b); return b;
			} };
		const leaf = { view };
		const store = new IndexNavigationStore({ vault, workspace: { getLeavesOfType: () => [leaf] } });
		const manager = new DocumentQuickSettings({ isMobile: mobile, getLeaves: () => [leaf],
			addChapter: (index: any) => store.addChapter(index) });
		try {
			manager.refresh(); manager.refresh();
			assert.equal(actions.children.length, 2);
			const button = actions.querySelector('button#book-plus')!;
			const previous = Notice.messages.length;
			button.click(); button.click(); await settle();
			assert.equal(button.getAttribute('aria-busy'), 'true');
			assert.equal(Notice.messages.length, previous);
			assert.equal(calls.length, 1);
			if (mobile) assert.ok(live.includes('第1章.md|第1章'));
			resume(); await settle();
			assert.equal(Notice.messages.at(-1), '已创建第1章');
			assert.ok(live.includes('第1章.md|第1章'));
			assert.equal(live, disk);
			if (mobile) assert.ok(disk.includes('正在输入'));
			assert.ok(disk.includes('gvid: fixed'));
			button.click(); await settle();
			button.click(); await settle();
			assert.match(Notice.messages.at(-1), /第12章出错/);
			button.click(); await settle();
			assert.ok(live.includes('第11章.md|第11章'));
			assert.ok(live.includes('第12章.md|第12章'));
			assert.equal(live, disk);
			assert.deepEqual(calls, [1, 11, 12, 12].map(n => prefix + '第' + n + '章.md'));
			view.file = note('正文.md'); manager.refresh();
			assert.equal(actions.children.length, 1);
			button.click(); assert.equal(calls.length, 4);
			view.file = file; manager.refresh(); manager.destroy();
			assert.equal(actions.children.length, 0);
		} finally { manager.destroy(); await win.happyDOM.abort(); }
	}
});
