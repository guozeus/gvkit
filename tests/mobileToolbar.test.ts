import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';

const code = (await build({ entryPoints: ['src/mobileToolbar.ts'], bundle: true, format: 'cjs',
	external: ['obsidian'], write: false })).outputFiles[0]!.text;
const path = 'settings/gvkit/iphone-toolbar.md';
const request = '# iPhone 编辑器工具栏\n\n仅执行一次。按本机「编辑器命令」原顺序排列，再追加「编辑器工具栏」中的其余按钮，重复项保留第一次出现的位置。\n';
const commands = 'mobileToolbarCommands', buttons = 'mobileToolbarButtons';
const old = ['gvkit:format-text-purple', 'editor:toggle-bold', 'gvkit:insert-block-embed',
	'gvkit:format-text-blue', 'gvkit:format-bg-purple', 'gvkit:format-bg-blue',
	'gvkit:insert-block-link', 'editor:undo', 'editor:toggle-bold', 'other:extension'];
const defaults = ['editor:attach-file', 'editor:toolbar-commands', 'editor:insert-wikilink', 'editor:undo',
	'editor:redo', 'editor:formatting-keyboard', 'editor:block-keyboard', 'editor:contextual-options'];
const expected = [...old.slice(0, 8), 'other:extension', ...defaults.filter(id => id !== 'editor:undo')];
const settle = () => new Promise<void>(resolve => setImmediate(resolve));

function fixture(platform = { isIosApp: true, isPhone: true }) {
	const state: any = { text: request, config: { [commands]: old, [buttons]: defaults, nativeChrome: true },
		disk: { [commands]: old }, changes: [], notices: [], backup: null, events: {}, skipSave: false };
	const file = { path };
	const vault = {
		on: (type: string, fn: Function) => { state.events[type] = fn; },
		getFileByPath: (p: string) => p === path && state.text !== null ? file : null,
		read: async () => state.text,
		process: async (_: unknown, fn: Function) => { state.text = fn(state.text); state.events.modify(file); },
		getConfig: (k: string) => structuredClone(state.config[k]),
		setConfig: (k: string, value: string[]) => { state.changes.push(k); state.config[k] = value; },
		saveConfig: async () => { if (!state.skipSave) state.disk = structuredClone(state.config); },
		readConfigJson: async () => structuredClone(state.disk),
	};
	const mod = { exports: {} as any };
	new Function('module', 'exports', 'require', 'console', code)(mod, mod.exports,
		() => ({ Platform: platform, Notice: class { constructor(t: string) { state.notices.push(t); } } }),
		{ warn() {} });
	const plugin = { app: { vault, workspace: { onLayoutReady: (fn: Function) => fn() },
		loadLocalStorage: () => structuredClone(state.backup),
		saveLocalStorage: (_: string, v: unknown) => { state.backup = structuredClone(v); } },
		register: (fn: Function) => { state.stop = fn; }, registerEvent() {} };
	state.start = async () => { mod.exports.registerToolbarMigration(plugin); await settle(); };
	return state;
}

test('keeps exact phone order, native defaults and unknown IDs, preserves the command menu and native UI', async () => {
	const s = fixture();
	await s.start();
	assert.deepEqual(s.changes, [buttons]);
	assert.deepEqual(s.disk, { [commands]: old, [buttons]: expected, nativeChrome: true });
	assert.deepEqual(s.backup.original, defaults);
	assert.match(s.text, /去重 2 项，合计 16 项/);
	assert.match(s.text, /1. 紫字、2. 粗体、3. 块引用/);
	assert.doesNotMatch(s.text, /other:extension/);
});

test('request arriving by sync, repeated events, plugin restart and later manual edits', async () => {
	const s = fixture();
	s.text = null;
	s.config[buttons] = ['editor:undo', ...defaults, 'custom:one', 'custom:one'];
	await s.start();
	assert.equal(s.backup, null);
	s.text = request.replaceAll('\n', '\r\n');
	await s.events.create({ path: 'other.md' });
	assert.deepEqual(s.changes, []);
	await Promise.all(['create', 'modify', 'rename'].map(k => s.events[k]({ path })));
	assert.deepEqual(s.disk[buttons], [...expected, 'custom:one']);
	s.stop();
	s.config[buttons] = s.disk[buttons] = ['manual'];
	s.text = request;
	await s.start();
	assert.deepEqual(s.changes, [buttons]);
	assert.deepEqual(s.disk[buttons], ['manual']);
	assert.match(s.text, /已合并/);
});

test('no request, changed text, iPad, desktop, Android, unsupported host or unsaved old list leaves settings alone', async () => {
	for (const [ios, phone] of [[true, false], [false, true], [false, false]]) {
		const s = fixture({ isIosApp: ios!, isPhone: phone! });
		await s.start();
		assert.deepEqual(s.events, {});
		assert.equal(s.backup, null);
	}
	for (const adjust of [(s: any) => { s.text = request + 'add arbitrary command'; },
		(s: any) => { s.text = null; }, (s: any) => { delete s.config[buttons]; },
		(s: any) => { delete s.disk[commands]; }, (s: any) => { s.config[commands] = [42]; }]) {
		const s = fixture();
		adjust(s);
		await s.start();
		assert.deepEqual(s.changes, []);
		assert.equal(s.backup, null);
	}
});

test('readback is required before receipt; retry after interrupted save never replaces a manual change', async () => {
	const s = fixture();
	s.skipSave = true;
	await s.start();
	assert.equal(s.text, request);
	assert.equal(s.notices.length, 1);
	assert.deepEqual(s.backup.original, defaults);
	s.skipSave = false;
	s.config[buttons] = s.disk[buttons] = ['manual'];
	await s.events.modify({ path });
	assert.deepEqual(s.changes, [buttons]);
	assert.deepEqual(s.disk[buttons], ['manual']);
	assert.equal(s.text, request);
});

test('already merged list is acknowledged without writing settings', async () => {
	const s = fixture();
	s.config[buttons] = s.disk[buttons] = expected;
	await s.start();
	assert.deepEqual(s.changes, []);
	assert.match(s.text, /已合并/);
});
