import { Menu, Modal, Notice, Platform, sanitizeHTMLToDom, setIcon, type App } from 'obsidian';
import { TalkMention, mentionText } from './talkMention';
import MarkdownIt from 'markdown-it';
import { canAssignChild, delegationNote, type ArrangeItem } from './arrangeCore';
import { noteBase, type ArrangeStore } from './arrangeStore';
import { recoveryButton, renderMembers } from './arrangeMembers';
import { type Change, consoleLink, localDraft, talkIdentity, talkLink, talkRequest, TalkError,
	type FileTalkSource, type Mention, type TalkDraft, type TalkMessage, type TalkMode, type Outgoing, type Snapshot, type TalkSession } from './arrangeTalkClient';

const markdown = new MarkdownIt({ html: false, breaks: true }).disable('image');
markdown.validateLink = (href: string) => /^https?:\/\//i.test(href);
const picture = /^data:image\/(png|jpeg|webp|gif);base64,/i;
const receipt: Record<string, string> = {
	queued: '排队中', dispatching: '发送中', submitted: '已提交', confirmed: '已收件',
	unknown: '等待核实收件', failed: '发送出错', stopped: '已停止', interrupted: '回复中断',
};
type Destination = 'title' | 'note' | 'child' | 'assign' | 'document';
const labels = { title: '追加到正文', note: '追加到附注', child: '只建子项', assign: '确认交办', document: '保存为文档' };

function button(root: HTMLElement, name: string, action: (event: MouseEvent) => void, icon?: string) {
	const el = root.createEl('button', { attr: { type: 'button', 'aria-label': name } });
	el.title = name;
	if (icon) setIcon(el, icon);
	else el.textContent = name;
	el.onclick = action;
	return el;
}
function link(root: HTMLElement, name: string, url: string) {
	const href = consoleLink(url);
	if (href) root.createEl('a', { text: name, attr: { href, target: '_blank', rel: 'noopener noreferrer' } });
}
function sessionName(s: TalkSession) {
	return [s.title, s.model, s.effort].filter(Boolean).join(' · ');
}
function randomAttempt() {
	return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
}
function readImage(file: File) {
	return new Promise<string>((resolve, reject) => {
		const reader = new window.FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.onerror = reader.onabort = () => reject(Error('图片读取出错'));
		reader.readAsDataURL(file);
	});
}

export class ArrangeTalk {
	private readonly identity;
	private readonly key: string;
	private readonly root: HTMLElement;
	private readonly heading: HTMLElement;
	private readonly sessions: HTMLElement;
	private readonly members: HTMLElement;
	private changing = false;
	private checks = 0;
	private readonly log: HTMLElement;
	private readonly status: HTMLElement;
	private readonly mentions: TalkMention;
	private readonly input: HTMLTextAreaElement;
	private readonly tray: HTMLElement;
	private readonly submit: HTMLButtonElement;
	private draft: TalkDraft = { text: '', quote: [], images: [], pending: [] };
	private snapshot?: Snapshot;
	private restored = false;
	private closed = false;
	private reading = false;
	private binding = false;
	private queued = new Set<string>();
	private outbox = Promise.resolve();
	private get sending() { return this.queued.size > 0; }
	private loading = false;
	private revision = 0;
	private selection = 0;
	private timer?: number;
	private error = '';
	private auth = false;
	private storageWarning = false;
	private dialog?: Modal;
	private rows = new Map<string, { el: HTMLElement; message: TalkMessage }>();

	constructor(area: HTMLElement, private app: App, private store: ArrangeStore, readonly itemId: string,
		private close: () => void, private commit: (action: () => Promise<void>) => Promise<boolean>,
		private focus?: string, private file?: FileTalkSource) {
		this.identity = file?.identity ?? talkIdentity(this.current()!);
		this.key = 'gvkit:talk:' + JSON.stringify([app.vault.getName?.(), ...('file' in this.identity ? ['file:' + this.identity.file] : [this.identity.item, this.identity.instance])]);
		area.addClass('has-talk');
		if (Platform.isTablet) area.addClass('is-talk-tablet');
		this.root = area.createDiv({ cls: 'gvkit-talk', attr: { 'aria-label': file ? '文件讨论' : '事项讨论' } });
		const top = this.root.createDiv('gvkit-talk-bar');
		button(top, file ? '返回文件' : '返回事项', close, 'arrow-left');
		this.heading = top.createEl('strong', { text: file ? file.name() : this.current()!.title });
		button(top, '刷新讨论', () => void this.refresh(true), 'refresh-cw');
		if (!file) button(top, '关联会话', () => this.connections(), 'link');
		this.members = this.root.createDiv('gvkit-talk-members');
		this.sessions = this.root.createDiv('gvkit-talk-sessions');
		this.log = this.root.createDiv('gvkit-talk-log');
		this.status = this.root.createDiv({ cls: 'gvkit-talk-status', attr: { role: 'status' } });
		this.status.textContent = '正在加载讨论…';
		this.tray = this.root.createDiv('gvkit-talk-tray');
		const composer = this.root.createDiv('gvkit-talk-bar gvkit-talk-compose');
		const files = composer.createEl('input', { type: 'file' });
		files.hidden = true;
		files.accept = 'image/png,image/jpeg,image/gif,image/webp';
		files.multiple = true;
		files.onchange = () => { void this.attach(Array.from(files.files ?? [])); files.value = ''; };
		button(composer, '添加图片', () => files.click(), 'image-plus');
		this.input = composer.createEl('textarea', { attr: { 'aria-label': '讨论内容', placeholder: file ? '聊聊这个文件…' : '聊聊这件事…', rows: '1' } });
		this.input.disabled = true;
		this.mentions = new TalkMention(this.input, () => this.snapshot, target => {
			this.draft.mention = target;
			this.draft.text = this.input.value;
			this.resize(); this.persist(); this.paintTray();
		});
		this.input.oninput = () => { this.draft.text = this.input.value; this.resize(); this.persist(); };
		this.input.onpaste = event => {
			const images = Array.from(event.clipboardData?.files ?? []).filter(f => f.type.startsWith('image/'));
			if (images.length) { event.preventDefault(); void this.attach(images); }
		};
		this.input.onkeydown = event => {
			if (this.mentions.key(event)) return;
			if (event.key === 'Backspace' && !this.input.value && this.draft.mention) {
				event.preventDefault(); this.clearMention(); return;
			}
			if (event.key !== 'Enter' || event.shiftKey
				|| (Platform.isMobileApp && !event.ctrlKey && !event.metaKey)) return;
			event.preventDefault();
			if (!event.repeat) this.send();
		};
		button(composer, file ? '整理讨论' : '整理与交办', event => this.actions(event), 'more-horizontal');
		this.submit = button(composer, '发送讨论', () => this.send(), 'arrow-up');
		this.submit.addClass('mod-cta');
		this.submit.disabled = true;
		void this.restore();
	}

	private current() { return this.file ? undefined : this.store.items.find(i => i.id === this.itemId); }
	update() {
		if (this.file) { this.heading.textContent = this.file.name(); return; }
		const item = this.current();
		if (!item || JSON.stringify(this.identity) !== JSON.stringify(talkIdentity(item))) this.close();
		else this.heading.textContent = item.title;
	}
	destroy() {
		this.closed = true;
		window.clearTimeout(this.timer);
		this.dialog?.close();
		this.root.parentElement?.removeClass('has-talk', 'is-talk-tablet');
		this.root.remove();
	}
	private async restore() {
		try { this.draft = await localDraft(this.key) ?? this.draft; }
		catch { this.warnStorage(); }
		if (this.closed) return;
		this.input.value = this.draft.text;
		this.input.disabled = false;
		this.restored = true;
		this.resize();
		this.paintTray();
		await this.refresh();
	}
	private warnStorage() {
		if (!this.storageWarning) new Notice('讨论草稿存储出错，请在离开前复制内容');
		this.storageWarning = true;
	}
	private persist() {
		void localDraft(this.key, this.draft).catch(() => this.warnStorage());
	}
	private resize() {
		this.input.style.height = 'auto';
		this.input.style.height = this.input.scrollHeight + 'px';
	}
	private async attach(files: File[]) {
		if (!this.restored || this.reading || !files.length) return;
		const images = this.draft.images;
		const mb = 1024 * 1024;
		const size = images.reduce((sum, img) => sum + Math.floor(img.split(',')[1]!.replace(/=+$/, '').length * .75), 0);
		if (files.some(f => !/^image\/(png|jpeg|webp|gif)$/i.test(f.type))) { new Notice('请选用 JPG、PNG、GIF 或 WebP 图片'); return; }
		if (images.length + files.length > 4 || files.some(f => f.size > 4 * mb) || files.reduce((n, f) => n + f.size, size) > 6 * mb) {
			new Notice('最多 4 张图片，每张不超过 4 MB，合计不超过 6 MB'); return;
		}
		this.reading = true;
		this.feedback();
		try {
			const added = await Promise.all(files.map(readImage));
			if (!this.closed) { images.push(...added); this.persist(); this.paintTray(); }
		} catch { new Notice('图片读取出错，请重新选择'); }
		finally { this.reading = false; this.feedback(); }
	}

	private feedback() {
		this.submit.disabled = !this.snapshot || this.changing || this.binding || this.reading || this.auth;
		this.members.inert = this.changing || this.sending || this.binding || this.auth;
		this.status.empty();
		this.status.textContent = this.error || (this.reading ? '正在读取图片…' : this.binding ? '正在关联…'
			: this.changing ? '正在更新…' : this.sending ? '正在发送…' : this.snapshot?.notice || (this.snapshot?.busy ? '正在回复…' : ''));
		if (this.error) {
			button(this.status, '刷新', () => void this.refresh(true));
			if (this.auth && (this.snapshot || this.checks >= 12)) recoveryButton(this.app, this.status, () => void this.refresh(true));
		}
		else if (this.snapshot?.active && !this.changing && !this.sending) {
			const attempt = this.snapshot.active;
			button(this.status, '停止本轮', () => void this.change('stop', { attempt }));
		}
	}
	private async change(method: 'members' | 'stop', change: Change | { attempt: string }) {
		if (this.closed || this.changing || this.sending || this.binding) return;
		this.changing = true;
		this.revision++;
		this.feedback();
		try {
			const data = await talkRequest(this.app, this.identity, method, change);
			if (!this.closed) this.show(data);
		} catch (error) {
			if (!this.closed) {
				if (this.snapshot) this.paintMembers(this.snapshot);
				this.problem(error);
			}
		} finally {
			this.changing = false;
			if (!this.closed) { this.feedback(); this.schedule(); }
		}
	}
	private paintMembers(data: Snapshot) {
		const end = this.snapshot && data.members.length > this.snapshot.members.length;
		renderMembers(this.members, data, change => void this.change('members', change));
		const list = this.members.firstElementChild!;
		if (end) list.scrollLeft = list.scrollWidth;
	}
	private problem(error: unknown) {
		this.auth = error instanceof TalkError && error.status === 401;
		this.error = error instanceof TalkError ? error.message : '讨论连接出错';
		if (this.auth && (++this.checks >= 12 || this.snapshot)) this.error = '请检查个人库同步。若已撤销，可单独恢复本机。';
		this.feedback();
	}
	private schedule() {
		window.clearTimeout(this.timer);
		if (this.closed || this.binding || this.sending || this.changing) return;
		if (this.auth || !this.snapshot) {
			this.timer = window.setTimeout(() => void this.refresh(), this.checks < 12 ? 2100 : 30000);
		} else {
			const active = this.snapshot.busy || this.snapshot.messages.some(m => ['queued', 'dispatching', 'submitted', 'unknown'].includes(m.status ?? ''));
			this.timer = window.setTimeout(() => void this.refresh(), active && !this.error ? 1000 : 15000);
		}
	}
	async refresh(manual = false) {
		if (this.closed || !this.restored || this.binding || this.changing || this.loading || this.sending) return;
		if (!manual && this.root.ownerDocument.hidden && this.snapshot) { this.schedule(); return; }
		const revision = this.revision;
		this.loading = true;
		if (manual) this.status.textContent = '正在刷新…';
		try {
			const knownImages = this.snapshot?.messages.filter(m => m.images?.length).map(m => m.id);
			const data = await talkRequest(this.app, this.identity, 'open', { focus: this.focus, knownImages });
			if (!this.closed && revision === this.revision) this.show(data);
		} catch (error) {
			if (!this.closed && revision === this.revision) this.problem(error);
		} finally {
			this.loading = false;
			this.schedule();
		}
	}
	private send(mode: TalkMode = 'chat') {
		const item = this.current();
		if ((!item && !this.file) || this.submit.disabled || this.closed || (this.file && mode === 'assign')) return;
		const { mention } = this.draft;
		if (mention && !this.available(mention)) { new Notice('被点名的讨论者已变化，请重新选择或移除点名'); return; }
		this.mentions.hide();
		if (mode === 'assign' && this.snapshot?.blocked) { this.connections(); return; }
		const { text, images, quote } = this.draft;
		if (mode === 'chat' && !text.trim() && !images.length) { this.input.focus(); return; }
		const defaults = { chat: '', organize: '整理已确认的内容，排除否决的草案。', document: '只整理为 Markdown 文档，不开发。',
			assign: '仅拟定交办范围，保留明确选档，排除否决和已落实的内容，等我确认。' };
		const outgoing = { attempt: randomAttempt(), mention, title: this.file ? this.file.name() : item!.title, text: text.trim() || defaults[mode], images, quote,
			mode, revision: this.snapshot?.revision,
			...(mode === 'assign' && { binding: this.snapshot?.binding, targetId: this.snapshot?.controller?.targetId }) };
		this.draft = { text: '', images: [], quote: [], pending: [...this.draft.pending, outgoing] };
		this.input.value = '';
		this.resize();
		this.persist();
		this.paintTray();
		void this.dispatch(outgoing);
	}
	private dispatch(outgoing: Outgoing) {
		if (this.closed || this.submit.disabled || this.queued.has(outgoing.attempt)) return;
		this.revision++;
		this.queued.add(outgoing.attempt);
		this.error = '';
		this.feedback();
		this.paintPending();
		this.log.scrollTop = this.log.scrollHeight;
		// Capture saved material at the explicit click, even behind a slow earlier receipt.
		const item = this.current();
		const { mode } = outgoing;
		const material = this.file ? (outgoing.fileContext || outgoing.itemNote !== undefined ? undefined : this.file.material().catch(() => null))
			: (mode === 'chat' && outgoing.itemNote === undefined) || (mode === 'assign' && outgoing.ownerNote === undefined)
			? (item && JSON.stringify(talkIdentity(item)) === JSON.stringify(this.identity)
				? this.store.discussionMaterial(item, mode).catch(() => null) : Promise.resolve(null))
			: undefined;
		this.outbox = this.outbox.then(() => this.deliver(outgoing, material));
	}
	private async deliver(outgoing: Outgoing, material?: Promise<Pick<Outgoing, 'title' | 'itemNote' | 'ownerNote' | 'fileContext'> | null>) {
		try {
			if (material) {
				const requirement = await material;
				if (!requirement) throw new TalkError(this.file ? '文件身份已变化或读取出错，请重新打开讨论' : '读取已保存的事项出错，请刷新后重试', 409);
				Object.assign(outgoing, requirement);
				if (!this.closed) this.persist();
			}
			const data = await talkRequest(this.app, this.identity, 'send', outgoing);
			if (this.closed) return;
			this.show(data);
		} catch (error) {
			if (this.closed) return;
			this.problem(error);
			if (error instanceof TalkError && error.status >= 400 && error.status < 500) {
				this.draft.pending = this.draft.pending.filter(p => p !== outgoing);
				if (!this.draft.text && !this.draft.mention && !this.draft.images.length && !this.draft.quote.length) {
					this.draft.mention = outgoing.mention;
					this.draft.text = this.input.value = outgoing.text;
					this.draft.images = outgoing.images;
					this.draft.quote = outgoing.quote;
					this.resize();
					this.paintTray();
				} else this.draft.pending.push(outgoing);
				this.persist();
				new Notice(error.message);
			}
		} finally {
			this.queued.delete(outgoing.attempt);
			if (!this.closed) {
				this.feedback();
				this.paintPending();
				if (this.draft.pending.includes(outgoing) && !this.auth) void this.refresh();
				else this.schedule();
			}
		}
	}

	private show(data: Snapshot) {
		if (!Array.isArray(data.messages)) throw Error();
		const follow = !this.snapshot || this.log.scrollHeight - this.log.scrollTop - this.log.clientHeight < 64;
		const changed = this.snapshot?.revision !== data.revision;
		if (changed) this.paintMembers(data);
		this.snapshot = data;
		if (changed) this.mentions.rosterChanged();
		this.checks = 0;
		this.error = '';
		this.auth = false;
		this.sessions.empty();
		for (const [label, s] of [['主控', data.controller], ['承办', data.worker]] as const) {
			if (!s || (label === '承办' && s.targetId === data.controller?.targetId)) continue;
			const el = button(this.sessions, label + ' · ' + sessionName(s), () => this.connections());
			el.title = [s.project, s.targetId, s.threadId].filter(Boolean).join('\n');
		}
		if (data.blocked) button(this.sessions, '原主控待核实', () => this.connections());
		const pending = this.draft.pending.filter(p => !data.messages.some(m => m.attempt === p.attempt));
		if (pending.length !== this.draft.pending.length) { this.draft.pending = pending; this.persist(); }
		const keep = new Set(data.messages.map(m => m.id));
		for (const [id, row] of this.rows) if (!keep.has(id)) { row.el.remove(); this.rows.delete(id); }
		let before = this.log.firstElementChild;
		for (const message of data.messages) {
			const old = this.rows.get(message.id);
			if (old?.message.images && !message.images) message.images = old.message.images;
			if (old && old.message.text === message.text && old.message.status === message.status
				&& old.message.source === message.source && old.message.at === message.at
				&& old.message.images?.length === message.images?.length
				&& JSON.stringify(old.message.receipts) === JSON.stringify(message.receipts)
				&& JSON.stringify(old.message.proposal) === JSON.stringify(message.proposal)) { before = old.el.nextElementSibling; continue; }
			const el = this.message(message);
			if (old) old.el.replaceWith(el);
			else this.log.insertBefore(el, before);
			this.rows.set(message.id, { el, message });
			before = el.nextElementSibling;
		}
		this.paintPending();
		this.paintTray();
		this.feedback();
		if (this.focus) { this.jump(this.focus); this.focus = undefined; }
		else if (follow) this.log.scrollTop = this.log.scrollHeight;
	}
	private jump(id: string) {
		const row = this.rows.get(id)?.el;
		if (!row) { new Notice('未找到这条讨论'); return; }
		row.scrollIntoView({ block: 'center' });
		row.animate?.([{ opacity: .35 }, { opacity: 1 }], 600);
	}
	private paintPending() {
		this.log.querySelectorAll('.gvkit-talk-pending').forEach(el => el.remove());
		for (const p of this.draft.pending) {
			const root = this.log.createDiv('gvkit-talk-pending');
			if (p.mention) root.createDiv({ cls: 'gvkit-talk-author', text: mentionText(p.mention) });
			root.createDiv({ text: p.text });
			this.pictures(root, p.images);
			if (this.queued.has(p.attempt)) root.createSpan({ text: '正在发送…' });
			else {
				root.createSpan({ text: '未核实收件' });
				button(root, '核实收件', () => void this.refresh(true));
				if (!this.error && !(this.file && p.mode === 'assign') && (p.mode !== 'assign' || p.targetId === this.snapshot?.controller?.targetId))
					button(root, '原请求重试', () => void this.dispatch(p));
			}
		}
	}
	private pictures(root: HTMLElement, images?: string[]) {
		for (const src of images ?? []) if (picture.test(src)) {
			const img = root.createEl('img', { attr: { src, alt: '讨论图片' } });
			img.onclick = () => {
				const dialog = this.modal('图片');
				dialog.contentEl.createEl('img', { attr: { src, alt: '讨论图片' } });
				dialog.open();
			};
		}
	}
	private message(m: TalkMessage) {
		const row = this.root.ownerDocument.createElement('article');
		row.className = 'gvkit-talk-message is-' + m.role;
		if (m.mention) row.createDiv({ cls: 'gvkit-talk-author', text: mentionText(m.mention) });
		if (m.fileNotice) row.createDiv({ cls: 'gvkit-talk-status', text: m.fileNotice });
		if (m.author) row.createDiv({ cls: 'gvkit-talk-author', text: m.author });
		for (const id of m.quote ?? []) {
			const ref = this.snapshot?.messages.find(other => other.id === id);
			button(row, '↪ ' + (ref?.seat ? ref.seat + '号 ' : '') + (ref?.text.slice(0, 42) || '查看引用'),
				() => this.jump(id)).addClass('gvkit-talk-ref');
		}
		const body = row.createDiv('gvkit-talk-text');
		if (m.role === 'assistant') body.append(sanitizeHTMLToDom(markdown.render(m.text)));
		else body.textContent = m.text;
		this.pictures(row, m.images);
		const foot = row.createDiv('gvkit-talk-foot');
		if (m.at) foot.createSpan({ text: new Date(m.at * 1000).toLocaleString([], { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) });
		if (m.status && receipt[m.status]) foot.createSpan({ text: receipt[m.status] });
		for (const r of m.receipts ?? []) {
			const label = r.error || (r.status === 'queued' ? '排队中' : r.status === 'running' ? '回复中' : '');
			if (label) foot.createSpan({ text: r.seat + '号 ' + label });
		}
		link(foot, '出处', m.source);
		button(foot, '引用', () => this.quote(m.id), 'reply');
		button(foot, '提取消息', event => this.actions(event, m), 'more-horizontal');
		const proposal = m.proposal;
		if (!this.file && m.role === 'assistant' && proposal) {
			const options = row.createDiv('gvkit-talk-options');
			const add = (dest: Destination, value?: string) => {
				if (value?.trim()) button(options, labels[dest] + (dest === 'child' ? ' · ' + value.slice(0, 12) : ''),
					() => this.preview(dest, value, [m]));
			};
			add('title', proposal.title);
			add('note', proposal.note);
			for (const child of proposal.children ?? []) add('child', child);
			if (!proposal.done) add('assign', proposal.assignment);
		}
		return row;
	}
	private quote(id: string) {
		const ids = this.draft.quote;
		if (ids.includes(id)) ids.splice(ids.indexOf(id), 1);
		else ids.push(id);
		this.persist();
		this.paintTray();
		this.input.focus();
	}
	private available(target: Mention) {
		return this.snapshot?.members.some(m => m.id === target.seat && m.profile === target.profile);
	}
	private clearMention() {
		delete this.draft.mention;
		this.persist(); this.paintTray(); this.input.focus();
	}
	private paintTray() {
		this.tray.empty();
		const target = this.draft.mention;
		if (target) {
			const stale = this.snapshot && !this.available(target);
			button(this.tray, (stale ? '请重选 ' : '') + mentionText(target) + ' ×', () => this.clearMention()).addClass('gvkit-address');
		}
		this.draft.images.forEach((src, i) => {
			const remove = button(this.tray, '移除图片 ' + (i + 1), () => {
				this.draft.images.splice(i, 1); this.persist(); this.paintTray();
			});
			remove.empty();
			remove.createEl('img', { attr: { src } });
			remove.createSpan({ text: '×' });
		});
		for (const id of this.draft.quote) {
			button(this.tray, '↪ ' + (this.rows.get(id)?.message.text.slice(0, 20) || '图片') + ' ×', () => this.quote(id));
		}
	}
	private actions(event: MouseEvent, single?: TalkMessage) {
		const menu = new Menu();
		const add = (label: string, icon: string, callback: () => void) =>
			menu.addItem(item => item.setTitle(label).setIcon(icon).onClick(callback));
		const selected = single ? [single] : this.snapshot?.messages.filter(m => this.draft.quote.includes(m.id)) ?? [];
		if (selected.length) {
			const text = selected.map(m => m.text).join('\n\n');
			for (const [dest, icon] of [['title', 'text'], ['note', 'notebook-pen'], ['child', 'list-tree'], ['document', 'file-down']] as const)
				if (!this.file || dest === 'document') add(labels[dest], icon, () => this.preview(dest, text, selected));
			if (single) add(this.draft.quote.includes(single.id) ? '取消引用' : '引用并继续选择', 'reply', () => this.quote(single.id));
		}
		if (!single && this.snapshot) {
			add('发给 AI 整理', 'wand-sparkles', () => this.send('organize'));
			add('仅出文档', 'file-text', () => this.send('document'));
			if (!this.file) add('按此交办 · 先拟稿', 'bot', () => this.send('assign'));
		}
		menu.showAtMouseEvent(event);
	}

	private modal(title: string) {
		this.dialog?.close();
		const dialog = this.dialog = new Modal(this.app);
		dialog.setTitle(title);
		dialog.contentEl.addClass('gvkit-talk-dialog');
		return dialog;
	}
	private preview(dest: Destination, value: string, sources: TalkMessage[]) {
		const item = this.current();
		if (this.closed || (!item && (!this.file || dest !== 'document'))) return;
		const assigning = dest === 'assign';
		const supplement = assigning && item && canAssignChild(item);
		const target = this.snapshot?.controller;
		const source = sources[0]!;
		const group = Boolean(source.round && source.seat && source.binding && source.binding === this.snapshot?.binding);
		if (assigning && (!item || this.snapshot?.blocked || (source.round ? !group : !target) || item.completedAt || item.occurrenceOf || item.aiHeld || item.aiPaused || item.pausedBy
			|| !source.proposal?.assignment || source.proposal.done || source.role !== 'assistant')) {
			new Notice('请先核对当前事项与主控，再拟交办'); return;
		}
		const title = supplement ? '创建并交办子项' : labels[dest];
		if (assigning && this.store.items.some(i => i.assignmentSource && i.assignmentSource.item === (item?.occurrenceOf ?? item?.id)
			&& (i.assignmentSource.message === source.id || source.round && i.assignmentSource.round === source.round))) { new Notice('这条讨论已交办'); return; }
		const dialog = this.modal(title);
		const root = dialog.contentEl;
		root.createEl('strong', { text: item?.title ?? this.file!.name() });
		if (assigning) {
			if (source.author) root.createDiv({ text: '拟稿 · ' + source.author });
			root.createDiv({ text: target ? '主控 · ' + sessionName(target) : '交办后由主任安排主控' });
			root.createDiv({ text: '只交办下方内容，附讨论出处' });
		}
		if (dest === 'child' && item?.completedAt) root.createDiv({ text: '新增子项会恢复上级为未完成' });
		const edit = root.createEl('textarea', { attr: { rows: '6', 'aria-label': title } });
		edit.value = value;
		const links = item ? sources.map(m => talkLink(item, m.id)).join(' ') : this.file!.link();
		const sourceTarget = consoleLink(source.source) && new URL(source.source).searchParams.get('targetId');
		if (assigning && sourceTarget && sourceTarget !== target?.targetId) {
			new Notice('请在当前主控下重新拟稿'); return;
		}
		const confirm = button(root, title, async () => {
			const text = edit.value.trim();
			if (this.closed || confirm.disabled) return;
			if (!text) { edit.focus(); return; }
			if (delegationNote(text).feedback && dest !== 'document') { new Notice('请移除 AI 回复分隔线'); return; }
			confirm.disabled = true;
			edit.readOnly = true;
			confirm.textContent = '正在保存…';
			try {
				const body = text + '\n\n' + links;
				if (dest === 'document') {
					const name = '讨论-' + new Date().toISOString().replace(/[:.]/g, '-') + '.md';
					const file = await this.app.vault.create(name, body);
					new Notice('已保存 ' + file.path);
				} else if (item) {
					if (assigning) {
						const latest = await talkRequest(this.app, this.identity, 'open');
						if (this.closed || !root.isConnected) return;
						const original = latest.messages.find(m => m.id === source.id);
						const proposal = original?.proposal;
						if (latest.blocked || latest.controller?.targetId !== target?.targetId || latest.controller?.threadId !== target?.threadId
							|| original?.role !== 'assistant' || original.source !== source.source || original.round !== source.round
							|| original.seat !== source.seat || original.profile !== source.profile
							|| (group && (original.binding !== source.binding || original.binding !== latest.binding))
							|| !proposal || proposal.done
							|| proposal.assignment !== source.proposal?.assignment) {
							this.show(latest);
							throw Error('会话或交办内容已变化，请重新核对');
						}
					}
					const ok = await this.commit(async () => {
						const current = this.current();
						if (this.closed || !current || current.title !== item.title || current.repeatInstance !== item.repeatInstance
							|| current.occurrenceId !== item.occurrenceId || current.assignmentId !== item.assignmentId
							|| current.completedAt !== item.completedAt || canAssignChild(current) !== canAssignChild(item))
							throw Error('事项已变化，请重新核对');
						if (assigning) {
							const discussion = { item: talkIdentity(item).item, message: source.id, ...(target && { targetId: target.targetId }),
								...(group && { round: source.round, seat: source.seat }) };
							if (supplement) await this.store.create(text, item.id, null, undefined, null, true, { expected: item, body: links, discussion });
							else await this.store.setDelegation(item.id, true, false, { title: text, body: links }, { expected: item, discussion });
						} else if (dest === 'child') {
							await this.store.create(text, item.id, null, undefined, null, false, { expected: item, body: links });
						} else {
							const base = noteBase(current);
							const title = dest === 'title' ? base.title + '\n' + text : base.title;
							const next = [base.body, dest === 'note' ? body : links].filter(Boolean).join('\n\n');
							await this.store.edit(item.id, title, next, undefined, base);
						}
					});
					if (!ok) return;
					new Notice(assigning ? (supplement ? '子项已创建并交办' : '已交办') : dest === 'child' ? '已创建子项' : '已保存');
				}
				dialog.close();
			} catch (e) {
				new Notice(e instanceof Error && dest !== 'document' ? e.message : '文档保存出错，请重试');
			} finally {
				confirm.disabled = false;
				edit.readOnly = false;
				confirm.textContent = title;
			}
		});
		confirm.addClass('mod-cta');
		dialog.open();
	}

	private connections() {
		if (this.closed || this.binding) return;
		const dialog = this.modal('关联会话');
		const root = dialog.contentEl;
		const show = (label: string, s?: TalkSession) => {
			if (!s) return;
			const detail = root.createEl('details');
			detail.createEl('summary', { text: label + ' · ' + sessionName(s) });
			detail.createDiv({ text: [s.project, s.targetId, s.threadId].filter(Boolean).join('\n') });
			link(detail, '打开会话', s.url);
		};
		const snapshot = this.snapshot;
		if (snapshot?.blocked) root.createDiv({ text: '原主控无法核实。解除关联或改绑后请重新拟稿，进行中的工作不变。' });
		show('主控', snapshot?.controller);
		if (snapshot?.worker?.targetId !== snapshot?.controller?.targetId) show('承办', snapshot?.worker);
		for (const old of snapshot?.history ?? []) show('原会话', old);
		if (snapshot && !this.auth) {
			const url = root.createEl('input', { attr: { placeholder: '粘贴控制台会话链接', 'aria-label': '控制台会话链接' } });
			const chosen = root.createDiv();
			url.oninput = () => chosen.empty();
			const picks = root.createDiv('gvkit-talk-options');
			const list = root.createDiv('gvkit-talk-list');
			const choose = async (project?: string) => {
				const selection = ++this.selection;
				list.textContent = '正在加载…';
				try {
					const results: { items: (TalkSession | { project: string; title: string })[] } = project === undefined
						? await talkRequest<{items: {project: string; title: string}[]}>(this.app, this.identity, 'projects')
						: await talkRequest<{items: TalkSession[]}>(this.app, this.identity, 'sessions', { project });
					if (selection !== this.selection) return;
					list.empty();
					for (const entry of results.items) {
						if ('targetId' in entry) {
							button(list, [sessionName(entry), entry.project, entry.targetId, entry.threadId].filter(Boolean).join('\n'),
								() => { url.value = entry.url; list.empty(); chosen.textContent = sessionName(entry) + ' · ' + entry.targetId; });
						} else button(list, entry.title + ' · ' + entry.project, () => void choose(entry.project));
					}
					if (!results.items.length) list.textContent = '暂无可选项';
				} catch (e) { list.textContent = e instanceof TalkError ? e.message : '加载出错，请重试'; }
			};
			button(picks, '按项目选择', () => void choose());
			button(picks, '只关联，不发送', () => {
				const value = consoleLink(url.value.trim());
				if (!value) { new Notice('请填写控制台会话链接'); return; }
				void this.bind(dialog, { url: value }, snapshot.binding);
			}).addClass('mod-cta');
			if (snapshot.controller || snapshot.blocked) button(picks, '解除关联', () => void this.bind(dialog, { fresh: true }, snapshot.binding));
		}
		dialog.open();
	}
	private async bind(dialog: Modal, data: { url: string } | { fresh: true }, binding: string) {
		if (this.closed || this.binding || !this.restored) return;
		if (this.sending || this.changing) { new Notice('正在发送，请稍候'); return; }
		this.binding = true;
		this.revision++;
		dialog.close();
		this.feedback();
		try {
			const result = await talkRequest(this.app, this.identity, 'bind', { ...data, binding });
			if (!this.closed) {
				this.show(result);
				new Notice('fresh' in data ? '已解除关联，讨论保留' : '已关联，未发送消息');
			}
		} catch (error) {
			if (!this.closed) { this.snapshot = undefined; this.problem(error); }
		} finally {
			this.binding = false;
			this.feedback();
			this.schedule();
		}
	}
}
