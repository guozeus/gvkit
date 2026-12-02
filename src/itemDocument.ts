import { FuzzySuggestModal, getFrontMatterInfo, Modal, Notice, parseYaml, Plugin, TFile, TFolder } from 'obsidian';
import { ArrangeStore, ARRANGE_STATE_PATH } from './arrangeStore';
import { V2_ROOT } from './arrangeV2';
import { createGvid } from './fileIdCore';
import { itemDocumentLink, itemDocumentRoot, renderItemDocument, rebaseItemNoteLinks, isItemDocumentEligible } from './itemDocumentCore';

export type ItemDocumentTarget = { root: string; current(): boolean; published(): Promise<void> };

class FolderPicker extends FuzzySuggestModal<TFolder> {
	constructor(private plugin: Plugin, private picked: (folder: TFolder) => void) { super(plugin.app); this.setPlaceholder('选择外置信息库目录'); }
	getItems(): TFolder[] { return this.app.vault.getAllLoadedFiles().filter((file): file is TFolder => file instanceof TFolder && !file.path.startsWith('安排/') && file.path !== '安排' && !file.path.startsWith('settings/gvkit')); }
	getItemText(folder: TFolder): string { return folder.path; }
	onChooseItem(folder: TFolder): void { this.picked(folder); }
}

const fieldsOf = (source: string): Record<string, unknown> => {
	const info = getFrontMatterInfo(source);
	return info.exists ? parseYaml(info.frontmatter) ?? {} : {};
};

export class ItemDocuments {
	private timer: number | undefined;
	private running = false;
	private pending = false;
	private stopped = false;
	private panel?: Modal;
	constructor(private plugin: Plugin, private store: ArrangeStore) {
		const app = plugin.app;
		const changed = (path: string) => {
			if (path.startsWith(V2_ROOT + '/')) store.v2.invalidate(path);
			if (path.startsWith('安排/') || path === ARRANGE_STATE_PATH || path.startsWith(V2_ROOT + '/')) this.schedule();
		};
		plugin.registerEvent(app.vault.on('create', file => changed(file.path)));
		plugin.registerEvent(app.vault.on('modify', file => changed(file.path)));
		plugin.registerEvent(app.vault.on('delete', file => changed(file.path)));
		plugin.registerEvent(app.vault.on('rename', (file, oldPath) => {
			changed(oldPath); changed(file.path);
			if (file instanceof TFile && itemDocumentRoot(app.metadataCache.getFileCache(file)?.frontmatter)) this.schedule();
		}));
		plugin.registerEvent(app.metadataCache.on('changed', (file, _data, cache) => {
			if (itemDocumentRoot(cache.frontmatter)) this.schedule();
		}));
		app.workspace.onLayoutReady(() => this.schedule());
		plugin.registerDomEvent(document, 'visibilitychange', () => { if (!document.hidden) this.schedule(); });
		plugin.register(() => { this.stopped = true; if (this.timer !== undefined) window.clearTimeout(this.timer); this.panel?.close(); });
	}

	private schedule(): void {
		if (this.stopped) return;
		this.pending = true;
		if (this.running) return;
		if (this.timer !== undefined) window.clearTimeout(this.timer);
		this.timer = window.setTimeout(() => { this.timer = undefined; void this.sync(); }, 250);
	}

	private documents(): { file: TFile; root: string }[] {
		return this.plugin.app.vault.getMarkdownFiles().flatMap(file => {
			const root = itemDocumentRoot(this.plugin.app.metadataCache.getFileCache(file)?.frontmatter);
			return root ? [{file, root}] : [];
		});
	}

	private async render(root: string, path: string, gvid: string): Promise<string> {
		const item = this.store.items.find(value => value.id === root);
		if (!item || this.store.configIssue || this.store.hasConfigConflict('order', 'childOrders'))
			throw Error('事项或排序暂未同步，请待同步后重试');
		return renderItemDocument(item, id => this.store.directChildren(id, true),
			gvid, itemDocumentLink(path), id => this.store.sheetSourceReady(id),
			(body, source) => rebaseItemNoteLinks(body, source.path, path,
				(link, sourcePath) => this.plugin.app.metadataCache.getFirstLinkpathDest(link, sourcePath)?.path,
				source.id));
	}

	private async sync(): Promise<void> {
		if (this.running || this.stopped) return;
		this.running = true; this.pending = false;
		try {
			const documents = this.documents();
			if (!documents.length) return;
			await this.store.refreshDocument();
			for (const {file, root} of documents) {
				if (this.stopped) break;
				const item = this.store.items.find(value => value.id === root);
				if (item && !isItemDocumentEligible(item)) continue;
				try {
					const source = await this.plugin.app.vault.read(file);
					const fields = fieldsOf(source);
					if (itemDocumentRoot(fields) !== root || typeof fields.gvid !== 'string') continue;
					const next = await this.render(root, file.path, fields.gvid);
					if (source !== next) await this.plugin.app.vault.process(file, current => current === source ? next : current);
				} catch (error) {
					// A missing/temporarily incomplete source never replaces its last readable document.
					console.warn('gvkit: item document update deferred', error instanceof Error ? error.message : String(error));
				}
			}
		} catch (error) { console.warn('gvkit: item document refresh failed', error); }
		finally { this.running = false; if (this.pending) this.schedule(); }
	}

	async open(target: ItemDocumentTarget): Promise<void> {
		const item = this.store.items.find(value => value.id === target.root);
		if (!item || !target.current()) return;
		if (!isItemDocumentEligible(item)) { new Notice('重复事项不能发布到外置信息库'); return; }
		const binding = item.id;
		this.panel?.close();
		const modal = new Modal(this.plugin.app); this.panel = modal;
		modal.setTitle('发布到外置信息库');
		let folder = this.plugin.app.vault.getRoot();
		const folderButton = modal.contentEl.createEl('button', { text: '选择目录：/' });
		folderButton.onclick = () => new FolderPicker(this.plugin, selected => {
			folder = selected; folderButton.setText('目录：' + selected.path);
		}).open();
		const name = modal.contentEl.createEl('input', { type: 'text', placeholder: '文档名称' });
		name.setAttribute('aria-label', '文档名称');
		name.style.fontSize = '16px';
		name.value = item.title.replace(/[\\/:*?"<>|#^\[\]\r\n]/g, ' ').trim();
		const message = modal.contentEl.createEl('p');
		const publish = modal.contentEl.createEl('button', { text: '发布' });
		let active = true;
		modal.onClose = () => { active = false; if (this.panel === modal) this.panel = undefined; };
		publish.onclick = async () => {
			if (!active || publish.disabled || !target.current()) return;
			publish.disabled = true; message.setText('正在发布…');
			let created = false;
			try {
				const title = name.value.trim().replace(/\.md$/i, '');
				if (!title || title === '.' || title === '..' || /[\\/:*?"<>|#^\[\]\r\n]/.test(title))
					throw Error('请输入有效的文档名称');
				const directory = !folder.path || folder.path === '/' ? '' : folder.path + '/';
				if (/[#^|\[\]]/.test(directory)) throw Error('请选择可生成内部链接的目录');
				const path = directory + title + '.md';
				const vault = this.plugin.app.vault;
				await this.store.refreshDocument();
				if (!active || !target.current()) return;
				const current = this.store.items.find(value => value.id === binding);
				if (!current || !isItemDocumentEligible(current)) throw Error('重复事项不能发布到外置信息库');
				const existing = vault.getAbstractFileByPath(path);
				if (existing) {
					if (!(existing instanceof TFile) || itemDocumentRoot(fieldsOf(await vault.read(existing))) !== binding)
						throw Error('该位置已有同名文档，请更换名称或目录');
					// Retry the link only, without replacing an existing document.
				} else {
					await vault.create(path, await this.render(binding, path, createGvid()));
					created = true;
				}
				await this.store.appendDocumentLink(binding, itemDocumentLink(path));
				await target.published();
				new Notice('已发布到外置信息库');
				modal.close(); this.schedule();
			} catch (error) {
				if (active) message.setText((created ? '文档已创建，可再次点击发布补充链接。' : '') + (error instanceof Error ? error.message : '发布失败，请重试'));
			} finally { if (active) publish.disabled = false; }
		};
		modal.open();
	}
}
