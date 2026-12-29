import { Modal, Notice, type App } from 'obsidian';
import type { ArrangeItem } from './arrangeCore';
import { recoveryButton } from './arrangeMembers';
import { consoleLink, sessionName, talkIdentity, talkRequest, TalkError, type ExecutionState, type TalkSession } from './arrangeTalkClient';

/** Leave the native click in charge of short presses. Ignore the click from a consumed gesture only. */
export function holdForExecution(button: HTMLButtonElement, open: () => void) {
	button.title += ' · 长按 1 秒选择执行会话';
	button.setAttribute('aria-description', '长按 1 秒选择执行会话');
	let consumed = false;
	button.addEventListener('click', event => {
		if (consumed) { event.preventDefault(); event.stopImmediatePropagation(); }
	}, true);
	button.addEventListener('keydown', event => {
		if (event.key === 'Enter' || event.key === ' ') consumed = false;
	});
	button.addEventListener('contextmenu', event => { event.preventDefault(); event.stopPropagation(); });
	button.addEventListener('pointerdown', down => {
		if (down.button !== 0 || down.isPrimary === false) return;
		consumed = false;
		const doc = button.ownerDocument, win = doc.defaultView ?? window;
		const listeners = new AbortController();
		const options = { capture: true, signal: listeners.signal };
		const moved = (e: PointerEvent) => Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 9;
		button.dataset.holding = 'true';
		const end = () => { delete button.dataset.holding; win.clearTimeout(timer); listeners.abort(); };
		const cancel = () => { consumed = true; end(); };
		const hold = () => {
			cancel();
			if (button.isConnected && !button.disabled && !doc.hidden) open();
		};
		const timer = win.setTimeout(hold, 1000);
		doc.addEventListener('pointermove', e => {
			if (e.pointerId === down.pointerId && moved(e)) cancel();
		}, options);
		doc.addEventListener('pointerup', e => {
			if (e.pointerId !== down.pointerId || moved(e)) cancel();
			else if (e.timeStamp - down.timeStamp >= 1000) hold();
			else end();
		}, options);
		for (const type of ['pointerdown', 'pointercancel', 'dragstart', 'scroll', 'visibilitychange'])
			doc.addEventListener(type, cancel, options);
		button.addEventListener('lostpointercapture', cancel, options);
		button.addEventListener('pointerleave', cancel, options);
		win.addEventListener('blur', cancel, options);
		win.addEventListener('scroll', cancel, options);
	});
}

export function executionPicker(app: App, item: ArrangeItem, current: () => ArrangeItem | undefined,
	changed: (state: ExecutionState) => void, closed: () => void) {
	const identity = talkIdentity(item);
	const dialog = new Modal(app);
	dialog.setTitle('选择执行会话');
	const root = dialog.contentEl;
	root.addClass('gvkit-talk-dialog');
	let disposed = false, saving = false, selection = 0, checks = 0, timer = 0;
	dialog.onClose = () => {
		disposed = true; selection++; window.clearTimeout(timer); closed();
	};
	const button = (host: HTMLElement, text: string, action: () => void) => {
		const el = host.createEl('button', { text, attr: { type: 'button', 'aria-label': text } });
		el.onclick = action;
		return el;
	};
	const show = (label: string, session?: TalkSession) => {
		if (!session) return;
		const detail = root.createEl('details');
		detail.createEl('summary', { text: label + ' · ' + sessionName(session) });
		detail.createDiv({ text: [session.project, session.targetId, session.threadId].filter(Boolean).join('\n') });
		const href = consoleLink(session.url);
		if (href) detail.createEl('a', { text: '打开会话', attr: { href, target: '_blank', rel: 'noopener noreferrer' } });
	};
	const load = async () => {
		if (disposed) return;
		window.clearTimeout(timer);
		selection++;
		root.empty();
		root.createEl('strong', { text: item.title });
		const status = root.createDiv({ text: '正在核实会话…', attr: { role: 'status' } });
		let state: ExecutionState;
		try {
			state = await talkRequest<ExecutionState>(app, identity, 'execution');
		} catch (e) {
			if (disposed) return;
			status.textContent = e instanceof TalkError ? e.message : '加载出错，请重试';
			const auth = e instanceof TalkError && e.status === 401;
			if (auth && ++checks < 12) timer = window.setTimeout(load, 2100);
			else {
				button(root, '刷新', load);
				if (auth) recoveryButton(app, root, load);
			}
			return;
		}
		if (disposed) return;
		status.remove();
		if (state.blocked) root.createDiv({ text: '原主控无法核实，请解除关联或改绑后重新拟稿。' });
		show('主控', state.controller);
		if (state.worker?.targetId !== state.controller?.targetId) show('承办', state.worker);
		for (const old of state.history ?? []) show('原会话', old);
		if (state.controller || state.blocked || item.aiDelegated || item.aiInherited)
			root.createDiv({ text: '只影响后续交办，进行中的工作不变。' });
		const url = root.createEl('input', { attr: { placeholder: '粘贴控制台会话链接', 'aria-label': '控制台会话链接' } });
		const chosen = root.createDiv();
		const picks = root.createDiv('gvkit-talk-options');
		const list = root.createDiv('gvkit-talk-list');
		url.oninput = () => { selection++; list.empty(); chosen.empty(); };
		const choose = async (project?: string) => {
			const request = ++selection;
			list.textContent = '正在加载…';
			try {
				const results = await talkRequest<{items: (TalkSession | {project: string; title: string})[]}>(
					app, identity, project === undefined ? 'projects' : 'sessions', { project });
				if (request !== selection) return;
				list.empty();
				for (const entry of results.items) {
					if ('targetId' in entry) {
						button(list, [sessionName(entry), entry.project, entry.targetId, entry.threadId].filter(Boolean).join('\n'),
							() => { url.value = entry.url; list.empty(); chosen.textContent = sessionName(entry) + ' · ' + entry.targetId; });
					} else button(list, entry.title + ' · ' + entry.project, () => void choose(entry.project));
				}
				if (!results.items.length) list.textContent = '暂无可选项';
			} catch (e) {
				if (request === selection) list.textContent = e instanceof TalkError ? e.message : '加载出错，请重试';
			}
		};
		const bind = async (data: { url: string } | { fresh: true }) => {
			if (disposed || saving) return;
			const latest = current();
			if (!latest || latest.completedAt || latest.occurrenceOf || JSON.stringify(talkIdentity(latest)) !== JSON.stringify(identity)) {
				new Notice('事项已变化，请重新选择'); dialog.close(); return;
			}
			selection++; saving = true;
			picks.inert = url.readOnly = true;
			list.textContent = '正在保存…';
			try {
				const result = await talkRequest<ExecutionState>(app, identity, 'bind', { ...data, binding: state.binding, executionOnly: true });
				if (!disposed) dialog.close();
				changed(result);
				new Notice('fresh' in data ? '已解除关联，讨论保留' : '已关联，未发送消息');
			} catch (e) {
				if (disposed) return;
				list.textContent = e instanceof TalkError ? e.message : '关联结果待核实，请刷新';
				if (e instanceof TalkError && e.status === 400) picks.inert = url.readOnly = saving = false;
				else button(list, '刷新', () => { saving = false; void load(); });
			}
		};
		button(picks, '按项目选择', () => void choose());
		button(picks, '只关联，不发送', () => {
			const value = consoleLink(url.value.trim());
			if (!value) { new Notice('请填写控制台会话链接'); return; }
			void bind({ url: value });
		}).addClass('mod-cta');
		if (state.controller || state.blocked) button(picks, '解除关联', () => void bind({ fresh: true }));
	};
	dialog.open();
	void load();
	return dialog;
}
