import { FileView, Notice, setIcon, TFile, type Plugin } from 'obsidian';
import type { ArrangeStore } from './arrangeStore';
import { ArrangeTalk } from './arrangeTalk';
import { V2_ACTIVATION } from './arrangeV2';
import { FileTalkIds, fileTalkSource } from './fileTalkSource';

export function registerFileTalk(plugin: Plugin, store: ArrangeStore) {
	const { app } = plugin;
	const { vault, workspace } = app;
	const ids = new FileTalkIds(vault);
	const views = new Map<FileView, { file: TFile; close(): void; destroy(): void; refresh(): void }>();
	let disposed = false;
	function mount(view: FileView, file: TFile) {
		const host = view.containerEl;
		const valid = () => !disposed && view.leaf.view === view && view.file === file && vault.getAbstractFileByPath(file.path) === file;
		let panel: HTMLElement | undefined;
		let talk: ArrangeTalk | undefined;
		let resume: (() => void) | undefined;
		const viewport = host.ownerDocument.defaultView?.visualViewport;
		const layout = () => {
			fallback.hidden = Boolean(panel || action.getClientRects().length);
			if (!panel) return;
			host.classList.toggle('gvkit-file-side', host.clientWidth >= 720);
			const rect = host.getBoundingClientRect();
			panel.style.top = Math.max(0, view.contentEl.getBoundingClientRect().top - rect.top) + 'px';
			panel.style.bottom = (viewport ? Math.max(0, rect.bottom - viewport.height - viewport.offsetTop) : 0) + 'px';
		};
		const close = () => {
			resume = undefined;
			talk?.destroy(); talk = undefined;
			panel?.remove(); panel = undefined;
			host.classList.remove('gvkit-file-side');
			viewport?.removeEventListener('resize', layout);
			viewport?.removeEventListener('scroll', layout);
			layout();
		};
		const toggle = async () => {
			if (panel) { close(); return; }
			if (!valid()) { sync(); return; }
			for (const entry of views.values()) if (entry.file === file) entry.close();
			const area = panel = host.createDiv('gvkit-file-talk');
			area.textContent = '正在打开讨论…';
			layout();
			viewport?.addEventListener('resize', layout);
			viewport?.addEventListener('scroll', layout);
			area.onkeydown = event => {
				if (event.key === 'Escape' && !event.isComposing && !event.defaultPrevented) {
					event.stopPropagation(); close();
				}
			};
			if (!vault.getAbstractFileByPath(V2_ACTIVATION)) {
				area.textContent = '正在等待个人库同步…';
				area.createEl('button', { text: '返回文件' }).onclick = close;
				resume = () => { close(); void toggle(); };
				return;
			}
			try {
				const source = await fileTalkSource(vault, store, ids, file, valid);
				if (area !== panel) return;
				if (!valid()) { close(); return; }
				area.empty();
				talk = new ArrangeTalk(area, app, store, '', close, async () => false, undefined, source);
			} catch {
				if (area !== panel) return;
				close();
				new Notice('文件讨论打开出错，请检查个人库同步后重试');
			}
		};
		const action = view.addAction('message-circle', '文件讨论', toggle);
		// Some mobile layouts hide the whole native view header.
		const fallback = host.createEl('button', { cls: 'gvkit-file-bubble', attr: { 'aria-label': '文件讨论', type: 'button' } });
		setIcon(fallback, 'message-circle');
		fallback.onclick = toggle;
		const size = new ResizeObserver(layout);
		size.observe(host); size.observe(action);
		layout();
		return {
			file, close, refresh: () => { if (resume && vault.getAbstractFileByPath(V2_ACTIVATION)) resume(); else talk?.update(); },
			destroy() { close(); size.disconnect(); action.remove(); fallback.remove(); },
		};
	}
	function sync() {
		if (disposed) return;
		const live = new Set<FileView>();
		workspace.iterateAllLeaves(leaf => {
			const view = leaf.view;
			if (!(view instanceof FileView) || !view.file) return;
			live.add(view);
			const old = views.get(view);
			if (old?.file === view.file) { old.refresh(); return; }
			old?.destroy();
			views.set(view, mount(view, view.file));
		});
		for (const [view, entry] of views) if (!live.has(view)) { entry.destroy(); views.delete(view); }
	}
	workspace.onLayoutReady(sync);
	plugin.registerEvent(workspace.on('file-open', sync));
	plugin.registerEvent(workspace.on('layout-change', sync));
	plugin.registerEvent(workspace.on('active-leaf-change', sync));
	const warning = () => new Notice('同步文件讨论标识出错，请检查个人库同步');
	plugin.registerEvent(vault.on('create', file => { if (file.path === V2_ACTIVATION) sync(); }));
	plugin.registerEvent(vault.on('rename', (file, old) => {
		void ids.move(old, file.path).catch(warning);
		sync();
	}));
	plugin.registerEvent(vault.on('delete', file => {
		void ids.move(file.path).catch(warning);
		for (const [view, entry] of views) if (entry.file === file) { entry.destroy(); views.delete(view); }
	}));
	plugin.register(() => {
		disposed = true;
		for (const entry of views.values()) entry.destroy();
		views.clear();
	});
}
