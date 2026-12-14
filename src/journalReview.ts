import { ItemView, MarkdownView, Notice, TFile, Vault, type App, type CachedMetadata, type Plugin, type WorkspaceLeaf } from 'obsidian';

const journal = '日志/基础日记';
const folder = journal + '/回顾整理';
const recent = '最近回顾纵览';
const history = (page: number) => '历史回顾纵览-' + page;
const latestPath = folder + '/' + recent + '.md';
const start = '<!-- gvkit-review:start -->';
const end = '<!-- gvkit-review:end -->';
const dailyPath = /^日志\/基础日记\/(?:\d{4}\/\d{1,2}\/)?(\d{4}-\d{2}-\d{2})\.md$/;
const historyName = /^历史回顾纵览-([1-9]\d*)\.md$/;
const pageSize = 300;
const indexKey = 'gvkit-journal-review-index';
type ReviewIndex = Record<string, { mtime: number; hasReview: boolean }>;

// Only the generated rows of the recent page are a sequence of spoken reviews.
export function recentReviewParts(source: string, path: string) {
	if (path !== latestPath) return;
	const from = source.indexOf(start);
	const to = source.indexOf(end);
	if (from < 0 || to < from) return;
	const refs = source.slice(from + start.length, to).matchAll(/^!\[\[([^\[\]#|\r\n]+)#回顾\]\]\r?$/gm);
	const first = refs.next().value?.[1];
	if (!first) return;
	return { first, refs, before: source.slice(0, from), after: source.slice(to + end.length) };
}

function hasReview(cache: CachedMetadata): boolean {
	const headings = cache.headings ?? [];
	const review = headings.find(heading => heading.heading === '回顾');
	if (!review) return false;
	const from = review.position.end.line;
	const until = headings.find(heading => heading.position.start.line > from && heading.level <= review.level);
	return Boolean(cache.sections?.some(section => section.position.start.line > from
		&& section.position.start.line < (until?.position.start.line ?? Infinity) && section.type !== 'thematicBreak'));
}

// Only the generated references belong to GVKit. Keep frontmatter and personal notes.
function updateSection(source: string, generated: string, page: number): string {
	const from = source.indexOf(start);
	const to = source.indexOf(end);
	if (from < 0 && to < 0) return source + (source ? '\n\n' : '') + generated + '\n';
	if (from < 0 || to < from || source.indexOf(start, from + start.length) >= 0 || source.indexOf(end, to + end.length) >= 0)
		throw new Error('纵览标记不完整');
	if (source.slice(from, to + end.length) === generated) return source;
	// Obsidian can shorten or rename the embed target when the diary is moved.
	const lines = source.slice(from + start.length, to).split(/\r?\n/).filter(line => line.trim());
	const date = /^## \d{4}-\d{2}-\d{2}$/;
	if (!lines.every((line, i) => date.test(line)
		|| ((page === 0 || date.test(lines[i - 1] ?? '')) && /^!\[\[[^\[\]#|]+#回顾\]\]$/.test(line))
		|| /^\[\[日志\/基础日记\/回顾整理\/历史回顾纵览-\d+\|历史回顾纵览-\d+\]\]$/.test(line)))
		throw new Error('纵览自动引用区内有手写内容');
	return source.slice(0, from) + generated + source.slice(to + end.length);
}

async function refreshPages(app: App): Promise<void> {
	const { vault, metadataCache } = app;
	const root = vault.getFolderByPath(journal);
	const output = vault.getFolderByPath(folder);
	if (!root || !output) return;
	const previous: ReviewIndex = app.loadLocalStorage(indexKey) ?? {};
	const index: ReviewIndex = {};
	const files: TFile[] = [];
	Vault.recurseChildren(root, file => {
		if (file instanceof TFile && dailyPath.test(file.path)) files.push(file);
	});
	let changed = files.length !== Object.keys(previous).length;
	const reviews: TFile[] = [];
	for (const file of files) {
		let entry = previous[file.path];
		if (entry?.mtime !== file.stat.mtime) {
			const cache = metadataCache.getFileCache(file);
			if (!cache) return; // Keep the previous index and pages until the metadata is available.
			entry = { mtime: file.stat.mtime, hasReview: hasReview(cache) };
			changed = true;
		}
		index[file.path] = entry;
		if (entry.hasReview) reviews.push(file);
	}
	if (changed) app.saveLocalStorage(indexKey, index);
	reviews.sort((a, b) => b.basename.localeCompare(a.basename) || a.path.localeCompare(b.path));
	const pages = Math.max(1, Math.ceil(reviews.length / pageSize));
	const indices = new Set(Array.from({ length: pages }, (_, i) => i));
	for (const file of output.children) {
		const match = historyName.exec(file.name);
		if (match) indices.add(Number(match[1]));
	}
	for (const page of indices) {
		const path = folder + '/' + (page ? history(page) : recent) + '.md';
		const entries = reviews.slice(page * pageSize, (page + 1) * pageSize)
			.map(file => (page ? '## ' + file.basename + '\n\n' : '') + '![[' + file.path.slice(0, -3) + '#回顾]]');
		if (page + 1 < pages) entries.push('[[' + folder + '/' + history(page + 1) + '|' + history(page + 1) + ']]');
		const generated = [start, ...entries, end].join('\n\n');
		const file = vault.getFileByPath(path);
		if (!file) await vault.create(path, generated + '\n');
		else {
			const current = await vault.cachedRead(file);
			if (page >= pages && !current.includes(start)) continue;
			if (updateSection(current, generated, page) !== current)
				await vault.process(file, text => updateSection(text, generated, page));
		}
	}
}

export function registerJournalReview(plugin: Plugin): void {
	const { app } = plugin;
	const { workspace, vault } = app;
	const opened = new WeakMap<WorkspaceLeaf, string>();
	let queue = Promise.resolve();
	let disposed = false;
	const sync = () => {
		const run = queue.then(async () => {
			// Immediately after a save, getFileCache can still describe the previous mtime.
			const cache = app.metadataCache as typeof app.metadataCache & { onCleanCache?(ready: () => void): void };
			if (cache.onCleanCache) await new Promise<void>(cache.onCleanCache.bind(cache));
			if (!disposed) await refreshPages(app);
		});
		queue = run.catch(() => {});
		return run;
	};
	const onOpen = () => {
		const view = workspace.getActiveViewOfType(MarkdownView);
		if (!view?.file) return;
		const { leaf, file } = view;
		view.containerEl.classList.toggle('gvkit-recent-review', file.path === latestPath);
		if (opened.get(leaf) === file.path) return;
		opened.set(leaf, file.path);
		if (file.path === latestPath || (file.parent?.path === folder && historyName.test(file.name)))
			void sync().catch(() => new Notice('回顾纵览更新失败，请检查纵览文件'));
	};
	const buttons = new Map<ItemView, HTMLElement>();
	const toolbar = () => {
		if (disposed) return;
		const views = workspace.getLeavesOfType('journal-view').map(leaf => leaf.view);
		for (const [view, button] of buttons) {
			if (!views.includes(view) || !view.containerEl.contains(button)) { button.remove(); buttons.delete(view); }
		}
		if (!views.length || !vault.getFolderByPath(journal)) return;
		for (const view of views) {
			if (!(view instanceof ItemView) || buttons.has(view)) continue;
			const button = view.addAction('book-open', '打开最近回顾纵览', async () => {
				try {
					if (!vault.getFolderByPath(folder)) await vault.createFolder(folder);
					const existing = vault.getFileByPath(latestPath);
					if (!existing) await sync();
					const file = existing ?? vault.getFileByPath(latestPath);
					if (!file) throw new Error('尚未生成纵览');
					const leaf = workspace.getLeaf('tab');
					if (!existing) opened.set(leaf, latestPath);
					await leaf.openFile(file, { state: { mode: 'preview' } });
				} catch { new Notice('无法打开最近回顾纵览，请稍后重试'); }
			});
			buttons.set(view, button);
		}
	};
	plugin.registerEvent(workspace.on('layout-change', toolbar));
	plugin.registerEvent(workspace.on('active-leaf-change', toolbar));
	workspace.onLayoutReady(() => {
		if (disposed) return;
		toolbar();
		// Restored tabs (including deferred views) and tab switches are not new opens.
		for (const leaf of workspace.getLeavesOfType('markdown')) {
			const path = leaf.getViewState().state?.file;
			if (typeof path === 'string') opened.set(leaf, path);
			if (path === latestPath) leaf.view.containerEl.classList.add('gvkit-recent-review');
		}
		plugin.registerEvent(workspace.on('file-open', onOpen));
		plugin.registerEvent(workspace.on('active-leaf-change', onOpen));
	});
	plugin.register(() => {
		disposed = true;
		for (const button of buttons.values()) button.remove();
		for (const leaf of workspace.getLeavesOfType('markdown')) leaf.view.containerEl.classList.remove('gvkit-recent-review');
	});
}
