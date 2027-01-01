import { Notice, Platform, type Plugin, type Vault } from 'obsidian';

// A fixed, opt-in operation. Never take button IDs or setting names from a note.
const path = 'settings/gvkit/iphone-toolbar.md';
const request = '# iPhone 编辑器工具栏\n\n仅执行一次。按本机「编辑器命令」原顺序排列，再追加「编辑器工具栏」中的其余按钮，重复项保留第一次出现的位置。';
const backupKey = 'gvkit.iphone-toolbar.v1';
const commands = 'mobileToolbarCommands';
const buttons = 'mobileToolbarButtons';

// The mobile settings editor uses these host methods. Older hosts have no button list.
type ToolbarVault = Vault & {
	getConfig(key: string): unknown;
	setConfig(key: string, value: string[]): void;
	saveConfig(): Promise<void>;
	readConfigJson(key: 'app'): Promise<Record<string, unknown> | null>;
};
type Backup = { original: string[]; merged: string[]; receipt: string; done?: boolean };
const list = (v: unknown): v is string[] => Array.isArray(v) && v.every(id => typeof id === 'string' && id.trim());
const same = (a: unknown, b: string[]) => list(a) && a.length === b.length && a.every((id, i) => id === b[i]);
const pending = (text: string) => text.replace(/\r\n/g, '\n').trim() === request;

function plan(old: string[], original: string[]): Backup {
	const merged = [...new Set([...old, ...original])];
	const labels: Record<string, string> = {
		'editor:toggle-bold': '粗体', 'gvkit:format-text-blue': '蓝字', 'gvkit:format-text-purple': '紫字',
		'gvkit:format-bg-blue': '蓝底', 'gvkit:format-bg-purple': '紫底', 'gvkit:format-clear': '清除标色',
		'gvkit:insert-block-embed': '块引用', 'gvkit:insert-block-link': '块链接',
	};
	const positions = merged.flatMap((id, i) => Object.prototype.hasOwnProperty.call(labels, id) ? [`${i + 1}. ${labels[id]}`] : []);
	const receipt = [
		'# iPhone 编辑器工具栏', '',
		`已合并并核对。原命令 ${old.length} 项，原工具栏 ${original.length} 项，去重 ${old.length + original.length - merged.length} 项，合计 ${merged.length} 项。`,
		positions.length ? '合并时的配置位置为 ' + positions.join('、') + '。' : '',
		'原工具栏已备份在本机。此后手动调整的顺序会保留。', '',
	].join('\n');
	return { original, merged, receipt };
}

export function registerToolbarMigration(plugin: Plugin): void {
	if (!Platform.isIosApp || !Platform.isPhone) return;
	const { app } = plugin;
	const vault = app.vault as ToolbarVault;
	let disposed = false;
	plugin.register(() => { disposed = true; });

	async function apply(): Promise<void> {
		const file = vault.getFileByPath(path);
		if (!file || !pending(await vault.read(file)) || disposed || file.path !== path) return;
		let backup = app.loadLocalStorage(backupKey) as Backup | null;
		if (!backup?.done) {
			if (typeof vault.getConfig !== 'function' || typeof vault.setConfig !== 'function' ||
				typeof vault.saveConfig !== 'function' || typeof vault.readConfigJson !== 'function') return;
			const disk = await vault.readConfigJson('app');
			if (disposed || file.path !== path || !pending(await vault.read(file))) return;
			const old = vault.getConfig(commands);
			const current = vault.getConfig(buttons);
			// Wait for the saved command order, never substitute a fresh install's defaults.
			if (!list(old) || !old.length || !list(current) || !same(disk?.[commands], old) || disposed) return;
			const target = plan(old, current);
			if (!backup) {
				backup = target;
				app.saveLocalStorage(backupKey, backup);
			}
			if (!same(current, backup.merged)) {
				// An interrupted attempt must not overwrite a later manual edit.
				if (!same(current, backup.original) || !same(target.merged, backup.merged)) return;
				vault.setConfig(buttons, backup.merged);
			}
			if (!same(disk?.[buttons], backup.merged)) await vault.saveConfig();
			const saved = await vault.readConfigJson('app');
			if (!same(saved?.[buttons], backup.merged) || !same(saved?.[commands], old) ||
				!same(vault.getConfig(buttons), backup.merged)) throw Error('Toolbar verification mismatch');
			app.saveLocalStorage(backupKey, { ...backup, done: true });
		}
		// A delayed sync can replay the request. Only replace the exact request with its receipt.
		const { receipt } = backup;
		if (!disposed && file.path === path) await vault.process(file, text => pending(text) ? receipt : text);
	}

	plugin.app.workspace.onLayoutReady(() => {
		if (disposed) return;
		let busy = false, queued = false;
		const check = async (file: { path: string }) => {
			if (file.path !== path || disposed) return;
			if (busy) { queued = true; return; }
			busy = true;
			try {
				do {
					queued = false;
					await apply();
				} while (queued && !disposed);
			} catch (error) {
				console.warn('gvkit: toolbar migration', error);
				new Notice('编辑器工具栏合并尚未核实，请重新打开 Obsidian 再试。');
			} finally { busy = false; }
		};
		plugin.registerEvent(vault.on('create', check));
		plugin.registerEvent(vault.on('modify', check));
		plugin.registerEvent(vault.on('rename', check));
		void check({ path });
	});
}
