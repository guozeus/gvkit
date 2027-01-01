import { ArrangeNoteSearch, searchRanges } from './arrangeNoteSearch';
import { executionPicker, holdForExecution } from './arrangeExecution';
import { ArrangeTalk } from './arrangeTalk';
import { DirectorWeekly } from './directorWeekly';
import { DirectorSpace } from './directorSpace';
import { defaultMembers } from './arrangeMembers';
import { syncDirectorSelection } from './syncStatus';
import { STATUS_PATH, WAKE_PATH, SCHEDULE_PATH, checkLabel, readOverview, readWakeLog, newestWakeLog, recentWakes,
	pendingRequest, readScheduleRequest, requestSchedule, wakeReason, stages, stageOf, stale,
	type Overview, type WakeLog, type ScheduleRequest } from './directorStatus';
import { V2_ROOT } from './arrangeV2';
import { repeatLabel, type RepeatRule } from './arrangeRepeat';
import { ArrangeDatePicker, appendBatchFailures, type DatePickerUpdate } from './arrangeDatePicker';
import { ArrangeRewardsView } from './arrangeRewardsView';
import { REWARD_VALUES, rewardValue } from './arrangeRewards';
import { ItemView, MarkdownRenderer, Menu, Modal, Notice, Platform, Plugin, Scope, setIcon, Setting, TFile, WorkspaceLeaf, type App, type Component, type Events, type SliderComponent } from 'obsidian';
import { SHEET_COLORS, type SheetColor } from './sheetColor';
import type { SheetTarget } from './dingtalkSheet';
import type { ItemDocumentTarget } from './itemDocument';
import { isItemDocumentEligible } from './itemDocumentCore';
import type { CollabTarget } from './collabBoard';
import { canAssignChild, ARRANGE_ACTIONS, ARRANGE_BREATHE_SETTINGS, ARRANGE_FREE_SIZES, ARRANGE_NUMBER_SETTINGS, COMPLETION_SOUNDS, DATE_HINT_COLORS, PIN_COLORS, dateRange, dayKey, matchesDateRange, relativeDate, rowDateLabel, shiftPeriod, SUBMIT_BLUE_COLORS, todayFacts, validParent, type ArrangeItem, type ArrangeState, type DateGrain, type RowAction } from './arrangeCore';
import { mergeNoteText, type NoteBase, type NoteCopies, type NoteText } from './arrangeNote';
import { noteBase, NoteConflict, paneNote, ARRANGE_STATE_PATH, ArrangeConfigError, ArrangeCreateError, ArrangeStore, type ArrangeBatchAction, type ArrangeBatchTarget, type ArrangeBatchResult } from './arrangeStore';
import { configFingerprint, deviceArrangeTrace } from './arrangeTrace';
import { ArrangeFeedback } from './arrangeFeedback';
import { syncNoteEditor, ArrangeBodyEditor, arrangeItemLink, ArrangeTitleEditor } from './arrangeBodyEditor';
import { ArrangeTips, renderArrangeTipsSettings } from './arrangeTips';
import type { ArrangeComposerDraft } from './publishSettings';
import { gvkitStyledTextSegments, plainArrangeTitle, type ArrangeStyleAction } from './formatting';

export const ARRANGE_VIEW = 'gvkit-arrange';
const DETAIL_RATIO_KEY = 'gvkit-arrange-detail-ratio';
const actions: Record<RowAction, { title: string; icon: string }> = {
	parent: { title: '查看上级', icon: 'corner-left-up' }, date: { title: '设置日期', icon: 'calendar' },
	top: { title: '置顶', icon: 'arrow-up-to-line' }, pin: { title: '钉住位置', icon: 'pin' },
	changeParent: { title: '修改上级', icon: 'list-tree' }, copy: { title: '复制标题', icon: 'copy' },
	archive: { title: '归档', icon: 'archive' },
	developmentCompleted: { title: 'AI已执行', icon: 'code-xml' },
	developmentProject: { title: '开发工程', icon: 'folder-code' },
	specialReminder: { title: '特别提醒', icon: 'bell' },
};
const styleActions: { action: ArrangeStyleAction; title: string; icon: string }[] = [
	{ action: 'bold', title: '粗体', icon: 'bold' },
	{ action: 'text-blue', title: '蓝色文字', icon: 'gvkit-text-blue' },
	{ action: 'text-purple', title: '紫色文字', icon: 'gvkit-text-purple' },
	{ action: 'bg-blue', title: '蓝色背景', icon: 'gvkit-bg-blue' },
	{ action: 'bg-purple', title: '紫色背景', icon: 'gvkit-bg-purple' },
	{ action: 'clear', title: '清除 gvkit 标色', icon: 'eraser' },
];
function iconButton(parent: HTMLElement, label: string, icon: string, action: (event: MouseEvent) => void): HTMLButtonElement {
	const button = parent.createEl('button', { cls: 'gvkit-arrange-icon', attr: { type: 'button', 'aria-label': label } });
	setIcon(button, icon);
	button.addEventListener('click', event => { event.stopPropagation(); action(event); });
	return button;
}

function delegationPaused(item: ArrangeItem) {
	return (item.aiDelegated || item.aiInherited) && (item.aiPaused || item.aiHeld || item.pausedBy);
}

function delegationButton(parent: HTMLElement, item: ArrangeItem, click: (event: MouseEvent) => void, choose: () => void) {
	const paused = delegationPaused(item);
	const label = paused ? '已暂停跟进' : item.aiDelegated ? '已交办 AI' : item.aiInherited ? '随上级交办' : '交办给 AI';
	const button = iconButton(parent, label, paused ? 'circle-pause' : 'bot', click);
	button.addClass('gvkit-delegation');
	button.setAttribute('aria-pressed', String(Boolean(item.aiDelegated || item.aiInherited)));
	button.title = item.aiDelegated || item.aiInherited ? label + ' · 点击取消交办' : label;
	holdForExecution(button, choose);
}

function paintStyledTitle(label: HTMLElement, item: Pick<ArrangeItem, 'title' | 'titleMarkup'>, query = ''): void {
	label.replaceChildren();
	const source = item.titleMarkup && plainArrangeTitle(item.titleMarkup).trim() === item.title.trim()
		? item.titleMarkup : item.title;
	const segments = gvkitStyledTextSegments(source, true);
	const plain = segments.map(segment => segment.text).join('');
	if (plain !== item.title) { label.textContent = item.title; return; }
	const matches = searchRanges(plain, query);
	let offset = 0;
	for (const segment of segments) {
		const end = offset + segment.text.length;
		const boundaries = new Set([offset, end]);
		for (const match of matches) {
			if (match.from > offset && match.from < end) boundaries.add(match.from);
			if (match.to > offset && match.to < end) boundaries.add(match.to);
		}
		const points = [...boundaries].sort((a, b) => a - b);
		for (let index = 0; index + 1 < points.length; index++) {
			const from = points[index]!, to = points[index + 1]!;
			const text = segment.text.slice(from - offset, to - offset);
			const classes = [segment.bold ? 'gvkit-arrange-bold' : '', segment.textColor ? `gvkit-text-${segment.textColor}` : '',
				segment.backgroundColor ? `gvkit-bg-${segment.backgroundColor}` : '',
				matches.some(match => from >= match.from && to <= match.to) ? 'gvkit-arrange-match' : ''].filter(Boolean);
			if (!classes.length) label.append(label.ownerDocument.createTextNode(text));
			else { const span = label.ownerDocument.createElement('span'); span.className = classes.join(' '); span.textContent = text; label.append(span); }
		}
		offset = end;
	}
}

type DetailPaneRole = 'current' | 'parent';
type RowSource = 'main' | 'current-children' | 'parent-children';
interface DetailPaneSnapshot {
	itemId: string;
	identity?: Pick<NoteBase, 'gvid' | 'occurrenceId' | 'repeatInstance'>;
	title: string;
	body: string;
	savedTitle: string;
	savedBody: string;
	titleStart: number;
	titleEnd: number;
	anchor: number;
	head: number;
	focus: 'title' | 'body' | null;
	scroll: number;
	childrenScroll: number;
	actionsScroll: number;
}
interface DetailPaneHost {
	chooseExecution: (item: ArrangeItem) => void;
	delegate: (pane: DetailPane, item: ArrangeItem, event: MouseEvent) => void;
	app: App;
	component: Component;
	store: ArrangeStore;
	today: () => string;
	item: (id: string) => ArrangeItem | undefined;
	parent: (item: ArrangeItem) => ArrangeItem | undefined;
	children: (id: string) => ArrangeItem[];
	row: (parent: HTMLElement, item: ArrangeItem, source: RowSource) => void;
	select: (id: string | null) => void;
	openItemLink: (id: string, message?: string, instance?: string) => void;
	talk: (id: string) => void;
	action: (pane: DetailPane, key: RowAction, item: ArrangeItem, event: MouseEvent) => void;
	menu: (pane: DetailPane, item: ArrangeItem, event: MouseEvent) => void;
	complete: (pane: DetailPane, item: ArrangeItem, rect: DOMRect) => void;
	reward: (pane: DetailPane, item: ArrangeItem, points: number) => void;
	copy: (pane: DetailPane, item: ArrangeItem, includeBody: boolean) => void;
	fitCaret: () => void;
	pull: (pane: DetailPane) => void;
}

class DetailPane {
	private replies!: HTMLElement;
	private feedbackText = '';
	readonly noteSearch?: ArrangeNoteSearch;
	readonly root: HTMLElement;
	readonly scroll: HTMLElement;
	readonly children: HTMLElement;
	readonly title: ArrangeTitleEditor;
	readonly preview: HTMLElement;
	readonly error: HTMLElement;
	readonly role: DetailPaneRole;
	itemId: string;
	body: ArrangeBodyEditor;
	private base: NoteBase;
	private conflictPending = false;
	private copiesButton?: HTMLButtonElement;
	composing: 'title' | 'body' | false = false;
	private itemPath: string;
	private titleRow: HTMLElement;
	private styleTools: HTMLElement;
	private styleTarget: 'title' | 'body' | null = null;
	private completeInput: HTMLInputElement;
	private date: HTMLButtonElement;
	private rewards: HTMLElement;
	private actions: HTMLElement;
	private observer: ResizeObserver;
	private editTimer: number | null = null;
	private saving: Promise<boolean> | null = null;
	get pendingSave(): Promise<boolean> | null { return this.saving; }
	private restoring = false;
	private destroyed = false;

	constructor(parent: HTMLElement, before: Node | null, item: ArrangeItem, role: DetailPaneRole, private host: DetailPaneHost) {
		this.role = role;
		this.itemId = item.id;
		this.itemPath = item.path;
		this.base = noteBase(item);
		this.root = parent.ownerDocument.createElement('section');
		this.root.className = `gvkit-arrange-detail-pane is-${role}-pane`;
		this.root.setAttribute('aria-label', role === 'parent' ? '上级事项详情' : '当前事项详情');
		parent.insertBefore(this.root, before);

		const tools = this.root.createDiv('gvkit-arrange-detail-tools');
		iconButton(tools, '返回主列表', 'arrow-left', () => this.host.select(null));
		this.date = tools.createEl('button', { cls: 'gvkit-arrange-detail-date', attr: { type: 'button', 'aria-label': '设置日期' } });
		this.date.onclick = event => {
			const current = this.host.item(this.itemId);
			if (current) this.host.action(this, 'date', current, event);
		};
		this.rewards = this.root.createDiv('gvkit-reward-choices');
		this.rewards.createSpan({ text: '奖励点' });
		for (const points of REWARD_VALUES) {
			const button = this.rewards.createEl('button', { cls: 'gvkit-reward-choice', text: String(points), attr: { type: 'button', 'aria-label': `${points}奖励点，再点取消` } });
			button.dataset.points = String(points);
			button.onclick = () => {
				const current = this.host.item(this.itemId);
				if (current) this.host.reward(this, current, points);
			};
		}
		this.actions = tools.createDiv('gvkit-arrange-detail-actions');
		iconButton(tools, '事项更多', 'more-horizontal', event => {
			const current = this.host.item(this.itemId);
			if (current) this.host.menu(this, current, event);
		});
		const placeRewards = () => {
			if (Platform.isMobileApp || tools.clientWidth < 620) {
				if (this.rewards.nextElementSibling !== tools) this.root.insertBefore(this.rewards, tools);
			} else if (this.rewards.parentElement !== tools) tools.insertBefore(this.rewards, this.actions);
		};
		this.observer = new ResizeObserver(() => { placeRewards(); this.positionBodyTools(); });
		this.observer.observe(tools);
		placeRewards();

		this.scroll = this.root.createDiv('gvkit-arrange-detail-scroll');
		this.titleRow = this.scroll.createDiv('gvkit-arrange-detail-title-row');
		this.completeInput = this.titleRow.createEl('input', { type: 'checkbox' });
		this.completeInput.onclick = () => {
			const current = this.host.item(this.itemId);
			if (!current) return;
			this.completeInput.checked = Boolean(current.completedAt);
			this.host.complete(this, current, this.completeInput.getBoundingClientRect());
		};
		const titleHost = this.titleRow.createDiv('gvkit-arrange-detail-title-host');
		this.title = new ArrangeTitleEditor(titleHost, item.titleMarkup ?? item.title, () => {
			if (this.restoring) return;
			this.error.hidden = true; this.title.removeAttribute('aria-invalid');
			this.scheduleSave(); this.host.fitCaret();
		}, () => { if (!this.restoring) this.host.fitCaret(); }, () => this.syncStyleTools('title'));
		this.styleTools = this.root.createDiv({ cls: 'gvkit-arrange-style-tools', attr: { 'aria-label': '所选文字样式' } });
		this.styleTools.hidden = true;
		this.scroll.addEventListener('scroll', () => this.positionBodyTools());
		this.observer.observe(this.scroll);
		for (const action of styleActions) {
			const button = iconButton(this.styleTools, action.title, action.icon, () => this.applyStyle(action.action));
			button.addEventListener('pointerdown', event => event.preventDefault());
		}
		this.error = this.scroll.createDiv({ cls: 'gvkit-arrange-edit-error', attr: { role: 'status', 'aria-live': 'polite' } });
		this.error.hidden = true;
		this.preview = this.scroll.createDiv({ cls: 'gvkit-arrange-body', attr: { tabindex: '0', 'aria-label': '编辑事项正文' } });
		this.body = this.createBody(item);
		// CodeMirror can add or drop the final block when the selection moves.
		// Keep the copy row in the pane's normal flow, outside the editable lines.
		const copy = iconButton(this.preview, '复制标题及附注', 'copy', event => {
			event.preventDefault();
			const current = this.host.item(this.itemId);
			if (current) this.host.copy(this, current, true);
		});
		copy.addClass('gvkit-arrange-body-copy');
		copy.addEventListener('pointerdown', event => event.preventDefault());
		this.replies = this.scroll.createDiv('gvkit-director-replies');
		this.replies.hidden = true;
		if (role === 'current') {
			const nav = tools.createDiv({ cls: 'gvkit-arrange-note-nav', attr: { role: 'group', 'aria-label': '附注搜索结果' } });
			nav.hidden = true;
			this.date.before(nav);
			const counter = nav.createSpan({ attr: { 'aria-live': 'polite' } });
			this.noteSearch = new ArrangeNoteSearch(this.body.editor, this.replies, counter);
			for (const [step, label, icon] of [[-1, '上一个匹配项', 'chevron-up'], [1, '下一个匹配项', 'chevron-down']] as const) {
				iconButton(nav, label, icon, () => this.noteSearch?.move(step))
					.addEventListener('pointerdown', event => event.preventDefault());
			}
		}
		this.children = this.scroll.createDiv('gvkit-arrange-children');
		this.scroll.onclick = event => {
			if (event.target === this.scroll && !window.getSelection()?.toString()) this.body.focus();
		};
		this.preview.onclick = event => {
			if (event.target === this.preview && !window.getSelection()?.toString()) this.body.focus();
		};
		this.preview.onkeydown = event => {
			if (event.target === this.preview && event.key === 'Enter') { event.preventDefault(); this.body.focus(); }
		};
		for (const field of ['title', 'body'] as const) {
			const input = this[field].editor.contentDOM;
			input.addEventListener('compositionstart', () => { this.composing = field; });
			input.addEventListener('compositionend', () => {
				this.composing = false;
				window.setTimeout(() => {
					if (this.destroyed || this.composing) return;
					const latest = this.host.item(this.itemId);
					if (latest && !this.saving) this.refreshNote(latest);
					this.scheduleSave();
				}, 0);
			});
			input.addEventListener('blur', () => { void this.save(); });
		}
		this.checkCopies();
		this.host.pull(this);
		this.refresh(item);
	}
	revealLatestChild(): void {
		if (this.children.lastElementChild) this.scroll.scrollTop = this.scroll.scrollHeight;
	}

	private createBody(item: ArrangeItem): ArrangeBodyEditor {
		return new ArrangeBodyEditor(this.preview, paneNote(item).owner, this.host.store.state.bodyPlaceholder, this.host.app, item.path, this.host.component, () => {
			this.noteSearch?.bodyChanged();
			if (this.restoring) return;
			this.error.hidden = true; this.scheduleSave();
		}, () => { if (!this.restoring) this.host.fitCaret(); }, () => this.syncStyleTools('body'), this.host.openItemLink);
	}

	private resizeTitle(): void {
		this.title.requestMeasure();
	}

	private syncStyleTools(changed: 'title' | 'body'): void {
		const editor = this[changed];
		if (editor.focused && editor.hasSelection) this.styleTarget = changed;
		else if (changed === this.styleTarget || editor.focused) this.styleTarget = null;
		if (this.styleTarget === 'body') this.positionBodyTools();
		else {
			this.styleTools.style.inset = '';
			this.styleTools.hidden = this.styleTarget === null;
		}
	}

	private positionBodyTools(): void {
		if (this.styleTarget !== 'body') return;
		const tools = this.styleTools, selection = this.root.ownerDocument.getSelection();
		const range = selection?.rangeCount && !selection.isCollapsed ? selection.getRangeAt(0) : null;
		if (!range || !this.body.editor.contentDOM.contains(range.commonAncestorContainer)) {
			tools.hidden = true;
			return;
		}
		const rect = range.getBoundingClientRect(), visible = this.scroll.getBoundingClientRect();
		tools.hidden = rect.bottom <= visible.top || rect.top >= visible.bottom;
		if (tools.hidden) return;

		// The overlay belongs to the pane, outside the scrolling note. Anchor
		// to the upper edge of the visible selection, including wrapped lines.
		const pane = this.root.getBoundingClientRect();
		const center = rect.left + rect.width / 2 - pane.left;
		const left = Math.max(8, Math.min(center - tools.offsetWidth / 2, pane.width - tools.offsetWidth - 8));
		const top = Math.max(0, Math.max(rect.top, visible.top) - pane.top - tools.offsetHeight - 8);
		tools.style.inset = `${top}px auto auto ${left}px`;
	}

	private applyStyle(action: ArrangeStyleAction): void {
		const editor = this.styleTarget === 'title' ? this.title : this.styleTarget === 'body' ? this.body : null;
		if (!editor?.applyStyle(action)) return;
		this.error.hidden = true; this.scheduleSave(); editor.editor.focus();
	}

	private syncParent(item: ArrangeItem): void {
		const parent = this.host.parent(item);
		let nav = this.scroll.querySelector<HTMLButtonElement>(':scope > .gvkit-arrange-parent-name');
		if (!parent) { nav?.remove(); return; }
		if (!nav) {
			nav = this.scroll.createEl('button', { cls: 'gvkit-arrange-parent-name', attr: { type: 'button' } });
			nav.createSpan();
			setIcon(nav.createSpan({ cls: 'gvkit-arrange-parent-chevron' }), 'chevron-right');
			this.titleRow.before(nav);
		}
		paintStyledTitle(nav.firstElementChild as HTMLElement, parent);
		nav.title = parent.title;
		nav.onclick = () => this.host.select(parent.id);
	}

	private refreshNote(item: ArrangeItem): void {
		const { feedback } = paneNote(item);
		if (this.feedbackText !== feedback) {
			this.feedbackText = feedback;
			this.replies.empty(); this.replies.hidden = !feedback;
			if (feedback) {
				const block = this.replies.createDiv();
				void MarkdownRenderer.render(this.host.app, feedback, block, item.path, this.host.component).then(() => {
					if (!this.destroyed && block.parentElement === this.replies) this.noteSearch?.repliesChanged();
				});
			} else this.noteSearch?.repliesChanged();
		}
		const latest = noteBase(item);
		if (latest.gvid === this.base.gvid && latest.occurrenceId === this.base.occurrenceId && latest.repeatInstance === this.base.repeatInstance) {
			this.receive(latest);
		} else if (!this.dirty() && !this.composing) {
			this.receive(latest);
			this.base = latest;
			this.copiesButton?.remove(); this.copiesButton = undefined;
			this.conflictPending = false;
			this.checkCopies();
		}
	}

	refresh(item: ArrangeItem): void {
		if (item.id !== this.itemId || this.destroyed) return;
		if (!this.saving) this.refreshNote(item);
		this.itemPath = item.path;
		this.resizeTitle();
		this.body.placeholder = this.host.store.state.bodyPlaceholder;
		this.syncParent(item);
		this.date.hidden = !item.date;
		const text = item.date ? relativeDate(item.date, this.host.today(), Boolean(item.completedAt))
			+ (item.reopened ? ' · 待重新完成' : '')
			+ (item.repeat ? ` · ${repeatLabel(item.repeat)}` : item.occurrenceId ? ' · 本次' : '') : '';
		this.date.empty();
		if (text.includes('已逾期')) this.date.createSpan({ cls: 'gvkit-arrange-detail-overdue', text });
		else this.date.textContent = text;
		this.date.title = item.date ?? '';
		this.titleRow.toggleClass('is-completed', Boolean(item.completedAt));
		this.titleRow.toggleClass('is-development-project', Boolean(item.developmentProject));
		this.completeInput.checked = Boolean(item.completedAt);
		this.completeInput.toggleClass('is-development-completed', Boolean(item.developmentCompleted && !item.completedAt));
		this.completeInput.setAttribute('aria-label', `${item.completedAt ? '撤销完成' : '完成'}：${item.title}`);
		for (const button of Array.from(this.rewards.querySelectorAll<HTMLButtonElement>('.gvkit-reward-choice')))
			button.setAttribute('aria-pressed', String(Number(button.dataset.points) === rewardValue(item.rewardPoints)));
		this.paintActions(item);
		const childrenScroll = this.children.scrollTop;
		this.children.empty();
		for (const child of this.host.children(item.id)) this.host.row(this.children, child, this.role === 'parent' ? 'parent-children' : 'current-children');
		this.children.scrollTop = childrenScroll;
	}

	paintActions(item = this.host.item(this.itemId)): void {
		if (!item) return;
		const scroll = this.actions.scrollLeft;
		this.actions.empty();
		if (!item.occurrenceOf && !item.completedAt) delegationButton(this.actions, item, event => this.host.delegate(this, item, event), () => this.host.chooseExecution(item));
		iconButton(this.actions, '事项讨论', 'message-circle', () => this.host.talk(item.id)).title = '事项讨论';
		for (const key of this.host.store.state.detailActions) {
			if (key === 'parent' && !item.parent || key === 'top' && item.completedAt
				|| (key === 'pin' || key === 'developmentCompleted' || key === 'specialReminder') && item.completedAt) continue;
			const label = key === 'date' && item.date ? `日期：${item.date}` : actions[key].title;
			const button = iconButton(this.actions, label, actions[key].icon, event => this.host.action(this, key, item, event));
			button.toggleClass('is-active', key === 'date' && Boolean(item.date) || key === 'pin' && item.pinned
				|| key === 'developmentCompleted' && Boolean(item.developmentCompleted)
				|| key === 'developmentProject' && Boolean(item.developmentProject)
				|| key === 'specialReminder' && Boolean(item.specialReminderAt));
			if (key === 'specialReminder') button.setAttribute('aria-pressed', String(Boolean(item.specialReminderAt)));
		}
		this.actions.scrollLeft = scroll;
	}

	private dirty(): boolean {
		return this.title.value !== this.base.title || this.body.value !== this.base.body;
	}

	private receive(latest: NoteText, snapshot?: DetailPaneSnapshot, resume = false): void {
		this.restoring = true;
		const scroll = this.scroll.scrollTop;
		try {
			for (const field of ['title', 'body'] as const) {
				if (this.composing === field) continue;
				const editor = this[field];
				const start = snapshot && resume ? (field === 'title' ? snapshot.savedTitle : snapshot.savedBody) : this.base[field];
				const local = snapshot && resume ? snapshot[field] : editor.value;
				const merged = mergeNoteText(start, local, latest[field]);
				const selection = snapshot && (field === 'title'
					? { source: snapshot.title, anchor: snapshot.titleStart, head: snapshot.titleEnd }
					: { source: snapshot.body, anchor: snapshot.anchor, head: snapshot.head });
				syncNoteEditor(editor.editor, merged ?? local, selection);
				this.base[field] = merged === null ? start : latest[field];
			}
		} finally {
			this.restoring = false;
			this.scroll.scrollTop = scroll;
		}
	}

	private get copiesKey(): string {
		return 'gvkit:arrange:conflicts:' + JSON.stringify([this.host.app.vault.getName?.(), this.base.gvid, this.base.occurrenceId ?? this.base.repeatInstance]);
	}
	private copies(): NoteCopies[] {
		return JSON.parse(window.localStorage.getItem(this.copiesKey) ?? '[]');
	}
	private checkCopies(): void {
		try { if (this.copies().length) this.showCopiesButton(); } catch { /* Saving reports unavailable storage. */ }
	}
	private showCopiesButton(): void {
		if (this.copiesButton) return;
		const button = this.copiesButton = this.scroll.createEl('button', { text: '查看两版' });
		this.preview.before(button);
		button.onclick = () => {
			const modal = new Modal(this.host.app);
			modal.setTitle('修改冲突');
			for (const pair of this.copies()) {
				for (const [label, note] of [['本机修改', pair.local], ['同步原件', pair.disk]] as const) {
					modal.contentEl.createEl('h4', { text: label });
					const text = modal.contentEl.createEl('textarea', { attr: { 'aria-label': label } });
					text.readOnly = true;
					text.rows = 6;
					text.style.width = '100%';
					text.value = note.title + '\n\n' + note.body;
				}
			}
			modal.open();
			this.conflictPending = false;
		};
	}

	private keepConflict(error: NoteConflict): void {
		const local = { title: this.title.value, body: this.body.value + (this.feedbackText ? '\n\n' + this.feedbackText : '') };
		try {
			window.localStorage.setItem(this.copiesKey, JSON.stringify([{ local, disk: error.disk }, ...this.copies()]));
		} catch { throw Error('冲突副本保存出错'); }
		this.showCopiesButton();
		this.conflictPending = true;
		this.restoring = true;
		try {
			syncNoteEditor(this.title.editor, error.disk.title);
			syncNoteEditor(this.body.editor, error.owner);
			this.base.title = error.disk.title;
			this.base.body = error.owner;
		} finally { this.restoring = false; }
		this.error.hidden = true;
		new Notice('修改冲突，两版已保留。请在事项详情点「查看两版」');
	}

	async saveForDelegation(enable: boolean): Promise<boolean> {
		if (!(await this.save())) return false;
		if (enable && this.conflictPending) { new Notice('请先查看两版再交办'); return false; }
		return true;
	}

	async saveForPublish(): Promise<boolean> {
		const pending = this.conflictPending;
		if (!(await this.save())) { new Notice('请先保存当前事项再发布。'); return false; }
		if (this.conflictPending) { if (pending) new Notice('请先查看两版再发布'); return false; }
		return true;
	}

	focusRole(target: EventTarget | null): 'title' | 'body' | null {
		const el = target as HTMLElement | null;
		if (this.title.contains(el)) return 'title';
		if (el && this.body.dom.contains(el)) return 'body';
		return null;
	}

	private scheduleSave(): void {
		if (this.editTimer !== null) window.clearTimeout(this.editTimer);
		this.editTimer = window.setTimeout(() => { this.editTimer = null; void this.save(); }, 600);
	}

	save(): Promise<boolean> {
		if (this.editTimer !== null) { window.clearTimeout(this.editTimer); this.editTimer = null; }
		if (this.saving) return this.saving;
		if (!this.dirty()) return Promise.resolve(!this.composing);
		this.saving = this.flush().finally(() => { this.saving = null; });
		return this.saving;
	}

	private async flush(): Promise<boolean> {
		while (!this.destroyed) {
			if (this.composing) return false;
			const title = this.title.value, body = this.body.value;
			if (!plainArrangeTitle(title).trim()) {
				this.error.textContent = '标题不能为空，请在原处补充标题'; this.error.hidden = false;
				this.title.setAttribute('aria-invalid', 'true'); return false;
			}
			if (!this.dirty()) return true;
			try {
				try {
					const written = await this.host.store.edit(this.itemId, title, body, undefined, { ...this.base });
					// The next keystroke was made against the sent draft, not the merged file.
					this.base.title = title; this.base.body = body;
					this.receive(written);
					this.error.hidden = true;
					this.conflictPending = false;
				} catch (error) {
					if (!(error instanceof NoteConflict)) throw error;
					if (this.composing) return false;
					this.keepConflict(error);
				}
				const latest = this.host.item(this.itemId);
				if (latest) this.refreshNote(latest);
			} catch (error) {
				this.error.textContent = `${error instanceof Error ? error.message : '保存出错'}；输入已保留，离开编辑区可重试`;
				this.error.hidden = false; return false;
			}
		}
		return false;
	}

	capture(): DetailPaneSnapshot {
		const active = this.root.ownerDocument.activeElement;
		const { gvid, occurrenceId, repeatInstance } = this.base;
		return { itemId: this.itemId, identity: { gvid, occurrenceId, repeatInstance }, title: this.title.value, body: this.body.value,
			savedTitle: this.base.title, savedBody: this.base.body,
			titleStart: this.title.editor.state.selection.main.anchor, titleEnd: this.title.editor.state.selection.main.head,
			anchor: this.body.editor.state.selection.main.anchor, head: this.body.editor.state.selection.main.head,
			focus: this.title.contains(active) ? 'title' : this.body.dom.contains(active) ? 'body' : null,
			scroll: this.scroll.scrollTop, childrenScroll: this.children.scrollTop, actionsScroll: this.actions.scrollLeft };
	}

	restore(snapshot: DetailPaneSnapshot, resume: boolean): void {
		if (snapshot.itemId !== this.itemId) return;
		const identity = snapshot.identity;
		if (resume && identity && (snapshot.title !== snapshot.savedTitle || snapshot.body !== snapshot.savedBody)
			&& (identity.gvid !== this.base.gvid || identity.occurrenceId !== this.base.occurrenceId || identity.repeatInstance !== this.base.repeatInstance)) {
			// A series can reuse its visible id for a different occurrence during reload.
			this.base = { ...identity, title: snapshot.savedTitle, body: snapshot.savedBody };
		}
		this.receive(this.base, snapshot, resume);
		if (resume && this.dirty()) this.scheduleSave();
		this.resizeTitle();
		this.scroll.scrollTop = snapshot.scroll; this.children.scrollTop = snapshot.childrenScroll; this.actions.scrollLeft = snapshot.actionsScroll;
		if (snapshot.focus === 'title') this.title.focus();
		else if (snapshot.focus === 'body') this.body.editor.focus();
	}

	syncRoot(): void { this.title.syncRoot(); this.body.syncRoot(); }
	updateSettings(): void { this.resizeTitle(); this.body.placeholder = this.host.store.state.bodyPlaceholder; }
	destroy(): void {
		if (this.destroyed) return;
		this.destroyed = true;
		if (this.editTimer !== null) window.clearTimeout(this.editTimer);
		this.observer.disconnect(); this.title.destroy(); this.body.destroy(); this.root.remove();
	}
}

// Transient tab state survives only the automatic reload of this leaf.
type ReloadLeaf = WorkspaceLeaf & { gvkitResumeArrange?: (view: ArrangeView) => void | Promise<void> };
export interface ArrangeDraftPersistence {
	load(): Promise<ArrangeComposerDraft | null>;
	save(draft: ArrangeComposerDraft | null): Promise<void>;
}

export function registerArrange(plugin: Plugin, openCollab?: (target: CollabTarget) => void, openSheet?: (target: SheetTarget) => void, openDocument?: (target: ItemDocumentTarget) => void, drafts?: ArrangeDraftPersistence) {
	const platform = Platform.isIosApp ? 'ios' : Platform.isAndroidApp ? 'android' : Platform.isMobileApp ? 'mobile' : 'desktop';
	const trace = deviceArrangeTrace(plugin.app.vault.getName(), plugin.manifest.version, platform);
	trace.record('plugin.initialize');
	const store = new ArrangeStore(plugin.app, trace);
	// Vault notifications can be from local code, another plugin, or Sync: no source attribution here.
	plugin.registerEvent(plugin.app.vault.on('modify', file => {
		if (!(file instanceof TFile) || file.path !== ARRANGE_STATE_PATH) return;
		const observed = { origin: 'unknown', mtime: file.stat?.mtime, size: file.stat?.size };
		trace.record('vault.modify', observed);
		void plugin.app.vault.read(file).then(source => trace.record('vault.observe', {
			...observed, ...configFingerprint(source),
		})).catch(error => trace.failure('vault.observe.fail', error, { stage: 'vault_change' }));
	}));
	plugin.registerView(ARRANGE_VIEW, leaf => new ArrangeView(leaf, store, openCollab, openSheet, openDocument, drafts));
	const syncChrome = () => document.body.classList.toggle(
		'gvkit-arrange-active', Platform.isMobileApp && plugin.app.workspace.getActiveViewOfType(ArrangeView) !== null,
	);
	const open = async (director = false, itemId?: string, message?: string, instance?: string) => {
		const active = plugin.app.workspace.getMostRecentLeaf();
		if (director && active?.view instanceof ArrangeView) {
			await active.view.toggleDirector();
			return;
		}
		const leaf = plugin.app.workspace.getLeavesOfType(ARRANGE_VIEW)[0] ?? plugin.app.workspace.getLeaf('tab');
		await leaf.setViewState({ type: ARRANGE_VIEW, active: true });
		await plugin.app.workspace.revealLeaf(leaf);
		if (director && leaf.view instanceof ArrangeView && !leaf.view.isDirectorOpen) await leaf.view.openDirector();
		if (itemId && leaf.view instanceof ArrangeView) leaf.view.openItemLink(itemId, message, instance);
		if (Platform.isMobileApp) syncChrome();
	};
	plugin.addCommand({ id: 'open-arrange', name: '打开自御安排', callback: () => { void open(); } });
	// Available even if the Arrange view fails to initialize or display.
	plugin.addCommand({ id: 'copy-arrange-config-trace', name: '复制自御配置诊断日志', callback: () => {
		void navigator.clipboard.writeText(JSON.stringify({ time: new Date().toISOString(), configTrace: trace.export() }, null, 2))
			.then(() => new Notice('已复制自御配置诊断日志'))
			.catch(() => new Notice('复制出错，请重试'));
	} });
	plugin.addRibbonIcon('bot', '办公室主任', () => { void open(true); });
	plugin.addRibbonIcon('list-checks', '自御安排', () => { void open(); });
	plugin.registerObsidianProtocolHandler('gvkit-arrange', params => {
		plugin.app.workspace.onLayoutReady(() => { void open(false, params.item, params.message, params.instance); });
	});
	// Only hide Obsidian's mobile navigation when the Arrange view is active.
	if (Platform.isMobileApp) {
		plugin.registerEvent(plugin.app.workspace.on('active-leaf-change', syncChrome));
		plugin.app.workspace.onLayoutReady(syncChrome);
		plugin.register(() => document.body.classList.remove('gvkit-arrange-active'));
	}
	const views = () => plugin.app.workspace.getLeavesOfType(ARRANGE_VIEW)
		.map(leaf => leaf.view).filter((view): view is ArrangeView => view instanceof ArrangeView);
	return {
		store,
		toggleDirector: () => open(true),
		captureForUpdate: () => views().forEach(view => view.captureForUpdate()),
		cancelUpdate: () => views().forEach(view => view.cancelUpdate()),
	};
}

export class ArrangeView extends ItemView {
	private store: ArrangeStore;
	private feedback = new ArrangeFeedback();
	private rewardsView?: ArrangeRewardsView;
	private selected: string | null = null;
	private syncDetailHistory?: (index?: number) => void;
	private multi = new Set<string>();
	private multiPreview = false;
	private multiDate = false;
	private multiFromChildren = false;
	private multiBar!: HTMLElement;
	private multiCount!: HTMLElement;
	private multiStatus!: HTMLElement;
	private multiAllButton!: HTMLButtonElement;
	private multiRetry!: HTMLButtonElement;
	private multiDetails!: HTMLButtonElement;
	private multiMessage = '';
	private multiMessageTimer: number | null = null;
	private multiReceipt: { original: ArrangeBatchTarget[]; remaining: ArrangeBatchTarget[]; action: ArrangeBatchAction; result: ArrangeBatchResult } | null = null;
	private filter: 'all' | 'today' | 'overdue' = 'all';
	private searchOpen = false;
	private hierarchyFilter: 'all' | 'roots' | 'leaves' = 'all';
	private searchHierarchy: typeof this.hierarchyFilter = 'all';
	private get activeHierarchy() {
		return this.searchOpen && !this.choosingParent ? this.searchHierarchy : this.hierarchyFilter;
	}
	private delegatedOnly = false;
	private directorHome = false;
	private directorBar!: HTMLElement;
	private weekly?: DirectorWeekly;
	private space?: DirectorSpace;
	private directorHealth!: HTMLElement;
	private scheduleButton!: HTMLButtonElement;
	private scheduleRequest: ScheduleRequest | null | undefined;
	private submittingSchedule = false;

	private paintSchedule(): void {
		const snapshot = this.snapshot, schedule = snapshot?.schedule;
		this.directorHealth.textContent = checkLabel(snapshot);
		this.directorHealth.title = this.directorHealth.textContent;
		const button = this.scheduleButton;
		button.hidden = !schedule;
		if (!snapshot || !schedule) return;
		const pending = this.submittingSchedule || pendingRequest(this.scheduleRequest ?? null, schedule);
		button.disabled = pending || stale(snapshot) || this.scheduleRequest === undefined;
		button.textContent = pending ? (schedule.paused ? '恢复待确认' : '暂停待确认') : schedule.paused ? '恢复定时' : '暂停定时';
		button.title = pending ? '正在等待开发机确认' : button.disabled ? '请等待同步'
			: schedule.paused ? '继续跟进已交办事项' : '暂停自动派工和跟进，已运行的会话继续执行';
	}

	private async changeSchedule(): Promise<void> {
		const schedule = this.snapshot?.schedule;
		if (!schedule || this.submittingSchedule || this.scheduleButton.disabled || !this.isDirectorOpen) return;
		const sync = this.containerEl?.querySelector<HTMLElement>('.gvkit-sync-status')?.dataset.state;
		if (sync && ['disconnected','disabled','paused','error','connecting','uninitialized'].includes(sync)) {
			new Notice('请先连接 Obsidian 同步，定时未更改');
			return;
		}
		this.submittingSchedule = true;
		this.paintSchedule();
		try {
			this.scheduleRequest = await requestSchedule(this.app, schedule);
		} catch (error) {
			console.warn('提交主任定时设置出错', error);
			new Notice('未确认定时更改，请检查同步状态');
		} finally {
			this.submittingSchedule = false;
			if (this.isDirectorOpen) { this.paintSchedule(); void this.refreshDirector(); }
		}
	}
	get isDirectorOpen(): boolean { return this.directorHome && this.delegatedOnly && !this.closed; }
	async toggleDirector(): Promise<void> {
		if (this.isDirectorOpen) await this.closeDirector();
		else await this.openDirector();
	}
	private showWakeLog = false;
	private openWakeItems = new Set<string>();
	private snapshot: Overview | null | undefined = null;
	private snapshotRequest = 0;
	private lastWakeLog?: WakeLog;
	private readingDirector = false;
	private async refreshDirector(): Promise<void> {
		this.weekly?.show(this.isDirectorOpen);
		this.space?.show(this.isDirectorOpen);
		void this.weekly?.refresh();
		void this.space?.refresh();
		const token = ++this.snapshotRequest;
		this.readingDirector = true;
		const [data, backup] = await Promise.all([
			readOverview(this.app).catch(error => { console.warn('读取主任状态出错', error); return undefined; }),
			readWakeLog(this.app).catch(error => { console.warn('读取独立唤醒明细出错', error); return null; }),
		]);
		const request = data?.schedule ? await readScheduleRequest(this.app).catch(error => {
			console.warn('读取主任定时设置出错', error); return undefined;
		}) : undefined;
		if (token !== this.snapshotRequest || !this.isDirectorOpen) return;
		this.readingDirector = false;
		this.lastWakeLog = newestWakeLog(this.lastWakeLog, data, backup);
		this.scheduleRequest = request;
		this.snapshot = data;
		this.paintLists();
	}
	private projectsOnly = false;
	private previousScope?: {
		filter: 'all' | 'today' | 'overdue'; hierarchyFilter: 'all' | 'roots' | 'leaves'; searchHierarchy: 'all' | 'roots' | 'leaves';
		projectsOnly: boolean; searchOpen: boolean; searchDate: { day: string; grain: DateGrain } | null; query: string; scroll: number; selected: string | null;
	};
	private settingsButton!: HTMLButtonElement;
	private hierarchyButton!: HTMLButtonElement;
	private searchScroll = 0;
	private searchBar!: HTMLElement;
	private searchInput!: HTMLInputElement;
	private includeCompleted = false;
	private searchDate: { day: string; grain: DateGrain } | null = null;
	private showAllItemDates = false;
	private showAllDatesButton!: HTMLButtonElement;
	private completedButton!: HTMLButtonElement;
	private dateButton!: HTMLButtonElement;
	private dateBar!: HTMLElement;
	private searchButton!: HTMLButtonElement;
	private arrangeMoreButton!: HTMLButtonElement;
	private parentBar!: HTMLElement;
	private parentError!: HTMLElement;
	private choosingParent: { id: string | null; targets?: ArrangeBatchTarget[]; scroll: number; paneScrolls: { current?: DetailPaneSnapshot; parent?: DetailPaneSnapshot }; searchOpen: boolean; query: string; searchScroll: number } | null = null;
	private scrolls = new Map<string, number>();
	private list!: HTMLElement;
	private detail!: HTMLElement;
	private detailGrip!: HTMLElement;
	private detailSplitter!: HTMLElement;
	private talk?: ArrangeTalk;
	private picker?: Modal;
	private currentPane: DetailPane | null = null;
	private parentPane: DetailPane | null = null;
	private area!: HTMLElement;
	private input!: HTMLTextAreaElement;
	private dismissKeyboard?: HTMLButtonElement;
	private createButton!: HTMLButtonElement;
	private assignButton!: HTMLButtonElement;
	private creating = false;
	private createTip!: HTMLElement;
	private createTipTimer: number | null = null;
	private createDateButton!: HTMLButtonElement;
	private draftDate: string | null = null;
	private draftRepeat: RepeatRule | null = null;
	private draftSaveTimer: number | null = null;
	private datePicker: { modal: ArrangeDatePicker; kind: 'composer' | 'item' | 'batch'; id?: string } | null = null;
	private updateDateRestore: {kind: 'composer' | 'item' | 'batch'; id?: string; state: DatePickerUpdate} | null = null;
	private repeatNotice: Notice | null = null;
	private keyboardBackdrop: HTMLElement | null = null;
	private headline!: HTMLButtonElement;
	private tips!: ArrangeTips;
	private full = false;
	private busy = false;
	private closed = false;
	private preservingForUpdate = false;
	private timer: number | null = null;
	private today = '';
	private reloadTask: Promise<void> | null = null;
	private pendingReload: string | null = null;
	private restoreHeader: (() => void) | null = null;
	private cancelReorder: (() => void) | null = null;
	private cancelResize: (() => void) | null = null;
	private detailPaneRatio = .38;
	private composerComposing = false;
	private caretFrame: number | null = null;
	private panes(): DetailPane[] { return [this.parentPane, this.currentPane].filter((pane): pane is DetailPane => Boolean(pane)); }
	private activePane(): DetailPane | null {
		const active = this.contentEl.ownerDocument.activeElement;
		return this.panes().find(pane => pane.focusRole(active)) ?? null;
	}
	private fitDetailCaret(): void {
		const root = this.contentEl, win = root.ownerDocument.defaultView;
		if (!win || this.caretFrame !== null || this.closed) return;
		this.caretFrame = win.requestAnimationFrame(() => {
			this.caretFrame = null;
			const pane = this.activePane(), scroll = pane?.scroll;
			if (!scroll) return;
			if (!pane || !root.classList.contains('gvkit-arrange-detail-keyboard')) {
				root.classList.remove('gvkit-arrange-caret-tight');
				for (const current of this.panes()) { current.scroll.style.removeProperty('padding-top'); current.scroll.style.removeProperty('padding-bottom'); }
				return;
			}
			const title = pane.title.focused;
			const line = title ? pane.title.editor.defaultLineHeight : pane.body.editor.defaultLineHeight;
			const visibleBounds = () => {
				const bounds = scroll.getBoundingClientRect(), panel = this.detail.getBoundingClientRect();
				const area = this.area.getBoundingClientRect(), viewport = win.visualViewport;
				return { top: Math.max(bounds.top, panel.top, area.top, viewport?.offsetTop ?? 0),
					bottom: Math.min(bounds.bottom, panel.bottom, area.bottom, this.talk ? Infinity : this.input.getBoundingClientRect().top,
						viewport ? viewport.offsetTop + viewport.height : win.innerHeight) };
			};
			let bounds = visibleBounds();
			// In a short viewport prioritize editing over detail chrome until the
			// keyboard closes or focus leaves. Keep the global bars and composer.
			if (bounds.bottom - bounds.top < 7 * (line || 24)) {
				root.classList.add('gvkit-arrange-caret-tight'); bounds = visibleBounds();
			}
			// Padding is part of a flex item's minimum size. Never let the desired
			// margins enlarge its box beyond the actually visible parent region.
			const gap = Math.min(3 * (line || 24), Math.max(0, (bounds.bottom - bounds.top - 1) / 2));
			// Body editing keeps the title against its toolbar. At the start of
			// the note, the existing title is the upper context; don't insert blank lines.
			scroll.style.paddingTop = title ? `${gap}px` : '0px'; scroll.style.paddingBottom = `${gap}px`;
			const caret = title ? pane.title.coordsAtCaret() : pane.body.editor.coordsAtPos(pane.body.editor.state.selection.main.head);
			if (!caret) return;
			bounds = visibleBounds();
			const available = Math.max(0, (bounds.bottom - bounds.top - (caret.bottom - caret.top)) / 2);
			const margin = Math.min(gap, available);
			const top = bounds.top + margin, bottom = bounds.bottom - margin;
			if (caret.top < top) scroll.scrollTop += caret.top - top;
			else if (caret.bottom > bottom) scroll.scrollTop += caret.bottom - bottom;
		});
	}
	private interactionLog: { time: string; event: string; detail: Record<string, unknown> }[] = [];
	private trace(event: string, detail: Record<string, unknown> = {}): void {
		this.interactionLog.push({ time: new Date().toISOString(), event, detail });
		if (this.interactionLog.length > 120) this.interactionLog.shift();
	}
	private focusRole(target: EventTarget | null): string {
		const el = target as HTMLElement | null;
		if (el === this.input) return 'composer';
		for (const pane of this.panes()) {
			const role = pane.focusRole(el);
			if (role) return `${pane.role}-${role}`;
		}
		return el?.closest?.('.gvkit-arrange-row') ? 'row' : 'other';
	}
	private async copyInteractionDiagnostics(): Promise<void> {
		const doc = this.contentEl.ownerDocument, pane = this.activePane();
		const describe = (el: HTMLElement | undefined) => el ? {
			hidden: el.hidden, display: doc.defaultView?.getComputedStyle(el).display, height: el.getBoundingClientRect().height,
		} : null;
		try {
			await navigator.clipboard.writeText(JSON.stringify({ time: new Date().toISOString(),
				ownerIsMainDocument: doc === document, focused: this.focusRole(doc.activeElement),
				preview: describe(pane?.preview), editor: describe(pane?.body.dom), events: this.interactionLog,
				configTrace: this.store.trace?.export() ?? null,
			}, null, 2));
			new Notice('已复制交互诊断');
		} catch { new Notice('复制出错，请重试'); }
	}

	constructor(leaf: WorkspaceLeaf, store: ArrangeStore, private openCollab?: (target: CollabTarget) => void, private openSheet?: (target: SheetTarget) => void, private openDocument?: (target: ItemDocumentTarget) => void, private drafts?: ArrangeDraftPersistence) {
		super(leaf); this.store = store;
		// Obsidian handles shortcuts at window capture, before textarea keydown.
		// A view scope participates in that native path, including popout windows.
		this.scope = new Scope(this.app.scope);
		this.scope.register(null, 'Enter', event => {
			if (event.target !== this.input || !(event.ctrlKey || event.metaKey)
				|| event.isComposing || event.keyCode === 229 || this.composerComposing) return;
			if (!event.repeat) this.createButton.click();
			return false;
		});
	}
	getViewType(): string { return ARRANGE_VIEW; }
	getDisplayText(): string { return '自御安排'; }
	getIcon(): string { return 'list-checks'; }

	async onOpen(): Promise<void> {
		this.closed = false;
		this.store.trace?.record('view.open');
		const root = this.contentEl;
		root.empty();
		root.addClass('gvkit-arrange');
		// Obsidian's mobile swipe recognizer explicitly honors this ancestor flag.
		root.dataset.ignoreSwipe = 'true';
		this.register(() => { delete root.dataset.ignoreSwipe; });
		root.toggleClass('gvkit-arrange-mobile', Platform.isMobileApp);
		for (const type of ['focusin', 'focusout'] as const) this.registerDomEvent(root, type, event => {
			this.trace(type, { role: this.focusRole(event.target), next: this.focusRole(event.relatedTarget) });
		}, true);
		const ownerWindow = root.ownerDocument.defaultView ?? window;
		this.registerDomEvent(ownerWindow, 'blur', () => this.trace('window.blur'));
		this.registerDomEvent(ownerWindow, 'focus', () => this.trace('window.focus'));
		if (Platform.isIosApp) this.guardSmallEditorZoom(root);
		const header = root.createDiv('gvkit-arrange-header');
		header.toggleClass('gvkit-arrange-header-mobile', Platform.isMobileApp);
		header.toggleClass('gvkit-arrange-header-tablet', Platform.isTablet);
		header.dataset.ignoreSwipe = 'true';
		this.headline = header.createEl('button', { cls: 'gvkit-arrange-today' });
		this.headline.onclick = async () => {
			const ownerWindow = this.detail.ownerDocument.defaultView ?? window;
			const screenHeight = ownerWindow.visualViewport?.height ?? ownerWindow.innerHeight;
			if (Platform.isMobileApp && !this.detail.hidden && screenHeight > 0
				&& this.detail.getBoundingClientRect().height > screenHeight * 0.8) await this.select(null);
			this.setFilter(this.filter === 'today' ? 'all' : 'today');
		};
		this.hierarchyButton = iconButton(header, '事项筛选：全部', 'list-filter', event => this.filterMenu(event));
		this.hierarchyButton.hidden = !this.store.state.showHeaderFilter;
		this.searchButton = iconButton(header, '搜索事项', 'search', () => this.toggleSearch());
		this.searchButton.hidden = !this.store.state.showHeaderSearch;
		this.settingsButton = iconButton(header, '安排界面设置', 'settings', () => this.settings());
		this.settingsButton.hidden = !this.store.state.showHeaderSettings;
		this.arrangeMoreButton = iconButton(header, '安排更多', 'more-horizontal', event => this.headerMenu(event));
		this.rewardsView = new ArrangeRewardsView(this.app, this.store, root, header);
		this.register(() => this.rewardsView?.close());
		// Use only this leaf's title slot. Unknown/hidden host layouts keep the thin local bar.
		const titleSlot = this.containerEl?.querySelector<HTMLElement>('.view-header-title-container');
		const hostHeader = titleSlot?.closest<HTMLElement>('.view-header');
		const history = Platform.isMobileApp ? header.createDiv('gvkit-detail-history') : null;
		if (history) header.prepend(history);
		const historyHost = history ?? hostHeader;
		if (historyHost) this.bindDetailHistory(historyHost);
		if (titleSlot && hostHeader) {
			const syncHeader = () => {
				// Every visible desktop leaf owns one row, including inactive split panes.
				// Only mobile needs to measure room for the title and history buttons.
				const visible = !this.closed && hostHeader.getBoundingClientRect().height > 0;
				let fits = visible;
				if (history) {
					const usable = visible && !Platform.isTablet && this.app.workspace.getActiveViewOfType(ArrangeView) === this;
					const needed = Array.from(header.children).reduce((sum, child) => {
						if (child === history) return sum;
						const text = child.querySelector<HTMLElement>('.gvkit-reward-bar-text');
						return sum + (text ? Math.max(44, text.scrollWidth + 2) : child.getBoundingClientRect().width);
					}, 0) + this.store.state.mobileHeaderGap + 10;
					fits = usable && titleSlot.clientWidth >= needed + 152;
					// Leave space for the native title and the two 36px arrows.
					const inTitle = usable && titleSlot.clientWidth >= 152;
					titleSlot.classList.toggle('gvkit-history-title', inTitle);
					if (inTitle && history.parentElement !== titleSlot) titleSlot.append(history);
					if (!inTitle && history.parentElement !== header) header.prepend(history);
					header.style.width = fits ? Math.ceil(needed) + 'px' : '';
				}
				titleSlot.classList.toggle('gvkit-arrange-host-title', fits);
				if (fits) { if (header.parentElement !== titleSlot) titleSlot.append(header); }
				else if (header.parentElement !== root) root.prepend(header);
			};
			this.restoreHeader = () => {
				titleSlot.classList.remove('gvkit-arrange-host-title', 'gvkit-history-title');
				history?.remove();
				root.prepend(header);
			};
			if (history) this.registerEvent(this.app.workspace.on('active-leaf-change', syncHeader));
			this.registerEvent(this.app.workspace.on('layout-change', syncHeader));
			const headerSize = new ResizeObserver(syncHeader);
			if (!history) headerSize.observe(hostHeader);
			headerSize.observe(titleSlot);
			if (history) {
				for (const el of [root, this.headline, this.hierarchyButton, this.searchButton, this.settingsButton, header.querySelector('.gvkit-reward-top')!]) headerSize.observe(el);
			}
			this.register(() => headerSize.disconnect());
			this.register(() => this.restoreHeader?.());
			syncHeader();
		}
		this.tips = new ArrangeTips(root);
		for (const surface of [root, header]) {
			for (const type of ['click', 'input', 'change', 'contextmenu'] as const)
				this.registerDomEvent(surface, type, event => this.tips.interaction(event), true);
		}
		this.registerDomEvent(root, 'keydown', event => this.tips.interaction(event), true);
		this.parentBar = root.createDiv('gvkit-arrange-parent-picker');
		this.parentBar.hidden = true;
		this.parentBar.createSpan({ text: '选择上一级事项' });
		this.parentBar.createEl('button', { text: '无上级' }).onclick = () => { void this.chooseParent(null); };
		this.parentBar.createEl('button', { text: '取消' }).onclick = () => this.finishParentChoice();
		this.parentError = this.parentBar.createDiv({ cls: 'gvkit-arrange-edit-error', attr: { role: 'status' } });
		this.parentError.hidden = true;
		this.searchBar = root.createDiv('gvkit-arrange-search');
		this.searchBar.hidden = true;
		this.searchInput = this.searchBar.createEl('input', { type: 'search' });
		this.searchInput.oninput = () => { if(this.busy&&this.multi.size)return; this.clearMultiForScope(); this.paintLists(); this.list.scrollTop = 0; };
		this.showAllDatesButton = iconButton(this.searchBar, '显示所有事项日期', 'calendar-days', () => {
			this.showAllItemDates = !this.showAllItemDates; this.syncSearch(); this.paintLists();
		});
		this.multiAllButton = iconButton(this.searchBar, '全选搜索结果', 'square-check-big', () => this.selectAllResults());
		this.completedButton = iconButton(this.searchBar, '包含已完成', 'list-checks', () => {
			if(this.busy&&this.multi.size)return;this.clearMultiForScope();this.includeCompleted = !this.includeCompleted; this.syncSearch(); this.paintLists(); this.list.scrollTop = 0;
		});
		this.dateButton = iconButton(this.searchBar, '时间范围', 'calendar-range', () => {
			if(this.busy&&this.multi.size)return;this.clearMultiForScope();this.searchDate = this.searchDate ? null : { day: dayKey(new Date(), this.store.state.timezone), grain: 'day' };
			this.syncSearch(); this.paintLists(); this.list.scrollTop = 0;
		});
		iconButton(this.searchBar, '关闭搜索', 'x', () => this.toggleSearch());
		this.dateBar = root.createDiv('gvkit-arrange-date-filter'); this.dateBar.hidden = true;
		// Keep the exit outside the scrolling list, including when a detail covers it.
		this.directorBar = root.createDiv('gvkit-director-bar');
		this.directorBar.hidden = true;
		this.directorBar.createEl('strong', { text: '办公室主任' });
		this.directorBar.createSpan({ cls: 'gvkit-director-scope', text: '已交办 AI' });
		this.directorHealth = this.directorBar.createSpan({ cls: 'gvkit-director-health', attr: { role: 'status' } });
		const commands = this.directorBar.createDiv('gvkit-director-commands');
		this.scheduleButton = commands.createEl('button', { cls: 'gvkit-director-schedule', attr: { type: 'button' } });
		this.scheduleButton.hidden = true;
		this.scheduleButton.onclick = () => { void this.changeSchedule(); };
		const fallback = commands.createEl('button', { cls: 'gvkit-director-fallback clickable-icon',
			attr: { type: 'button', 'aria-label': '关闭办公室主任', 'aria-pressed': 'true' } });
		fallback.hidden = true;
		setIcon(fallback, 'bot');
		fallback.onclick = () => { void this.closeDirector(); };
		this.weekly = new DirectorWeekly(this.app, this, root);
		this.space = new DirectorSpace(this.app, this, root);
		this.area = root.createDiv('gvkit-arrange-area');
		this.list = this.area.createDiv('gvkit-arrange-list');
		this.list.setAttribute('aria-label', '事项列表');
		const divider = this.area.createDiv({ cls: 'gvkit-arrange-divider', attr: { role: 'separator', 'aria-label': '拖动调整列表与详情宽度', 'aria-orientation': 'vertical' } });
		this.widthGesture(divider);
		this.detail = this.area.createDiv('gvkit-arrange-detail');
		this.detail.hidden = true;
		this.detailGrip = this.detail.createDiv('gvkit-arrange-panel-grip');
		this.detailGrip.setAttribute('aria-label', '拖动调整详情高度');
		this.panelGesture(this.detailGrip);
		this.detailSplitter = this.detail.createDiv({ cls: 'gvkit-arrange-detail-splitter', attr: {
			role: 'separator', 'aria-label': '拖动调整上级与当前事项详情高度', 'aria-orientation': 'horizontal',
		} });
		this.detailHeightGesture(this.detailSplitter);
		const detailSize = new ResizeObserver(() => this.applyDetailPaneRatio());
		detailSize.observe(this.detail);
		this.register(() => detailSize.disconnect());
		const composer = root.createDiv('gvkit-arrange-composer');
		this.createTip = composer.createDiv({ cls: 'gvkit-arrange-create-tip', attr: { role: 'status', 'aria-live': 'polite' } });
		this.createTip.hidden = true;
		this.register(() => { if (this.createTipTimer !== null) window.clearTimeout(this.createTipTimer); });
		this.buildMultiBar(composer);
		const dismiss = iconButton(composer, '收起键盘', 'keyboard', () => {
			if (root.ownerDocument.activeElement === this.input) this.input.blur();
			else this.currentPane?.body.editor.contentDOM.blur();
		});
		this.dismissKeyboard = dismiss;
		dismiss.addClass('gvkit-dismiss-keyboard');
		dismiss.hidden = true;
		setIcon(dismiss.createSpan(), 'chevron-down');
		// Keep focus until click so the button stays under the finger.
		dismiss.addEventListener('pointerdown', event => event.preventDefault());
		this.input = composer.createEl('textarea', { attr: { rows: '1', placeholder: '想到就记…', 'aria-label': '新增事项' } });
		const iphone = Platform.isIosApp && Platform.isPhone;
		const nativeIphone = () => iphone && root.ownerDocument.body.classList.contains('has-native-chrome');
		for (const type of ['focusin', 'focusout'] as const) this.registerDomEvent(root, type, event => {
			const input = event.target === this.input;
			if (!input && !(Platform.isMobileApp && event.target === this.currentPane?.body.editor.contentDOM)) return;
			// The native iPhone dismiss action works in both editors. Leave its toolbar untouched.
			dismiss.hidden = type === 'focusout' || nativeIphone();
			if (input && this.input.value) this.resizeComposer();
		}, true);
		this.createButton = iconButton(composer, '创建事项', 'arrow-up', () => { void this.create(); });
		this.createButton.addClass('gvkit-arrange-submit');
		this.assignButton = iconButton(composer, '创建并交办给 AI', 'bot', () => { void this.create(true); });
		this.assignButton.title = '创建并交办给 AI';
		this.assignButton.addClass('gvkit-arrange-assign');
		this.createDateButton = iconButton(composer, '设置新事项日期', 'calendar', event => {
			this.chooseDate(this.draftDate, async date => { this.draftDate = date; if(this.draftRepeat) this.draftRepeat=date ? {...this.draftRepeat,anchor:date} : null; this.updateComposer(); this.scheduleDraftSave(); return true; }, event, {rule:this.draftRepeat,save:async(rule,date)=>{this.draftRepeat=rule;this.draftDate=date;this.updateComposer();this.scheduleDraftSave();return true;}}, {kind:'composer'});
		});
		this.createDateButton.addClass('gvkit-arrange-composer-date');
		this.registerDomEvent(this.input, 'input', () => { this.updateComposer(); this.scheduleDraftSave(); });
		this.updateComposer();
		this.applyComposerSettings();
		this.registerDomEvent(root,'focusin',event=>{
			if(this.multi.size&&!this.busy&&(event.target as HTMLElement)?.closest?.('.gvkit-arrange-detail-title,.gvkit-arrange-body'))this.setMulti([]);
		});
		this.register(()=>{if(this.multiMessageTimer!==null)(root.ownerDocument.defaultView??window).clearTimeout(this.multiMessageTimer);});
		if (Platform.isIosApp) {
			this.keyboardBackdrop = document.body.createDiv({ cls: 'gvkit-arrange-keyboard-backdrop', attr: { 'aria-hidden': 'true' } });
			this.keyboardBackdrop.hidden = true;
			this.register(() => { this.keyboardBackdrop?.remove(); this.keyboardBackdrop = null; });
		}
		this.input.onkeydown = event => {
			if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && !event.isComposing && event.keyCode !== 229 && !this.composerComposing) {
				event.preventDefault(); event.stopPropagation();
				if (!event.repeat) this.createButton.click();
			}
		};
		this.registerDomEvent(this.input, 'compositionstart', () => { this.composerComposing = true; });
		this.registerDomEvent(this.input, 'compositionend', () => { this.composerComposing = false; });
		this.registerDomEvent(root, 'keydown', event => {
			if (event.key !== 'Escape') return;
			if (this.talk) { event.preventDefault(); event.stopPropagation(); this.closeTalk(); return; }
			if (this.multiDate || this.busy && this.multi.size > 0) return;
			if (this.choosingParent) this.finishParentChoice();
			else if(this.multi.size) { this.setMulti([]);event.preventDefault();event.stopPropagation(); }
			else if (this.searchOpen) this.toggleSearch();
			else void this.select(null);
		});
		const refresh = () => {
			if (this.timer !== null) window.clearTimeout(this.timer);
			this.timer = window.setTimeout(() => {
				this.timer = null;
				// An editor blur can save while the delegation button is still pressed.
				if (this.busy || root.querySelector('.gvkit-delegation[data-holding]')) refresh();
				else void this.reload('vault_change');
			}, 180);
		};
		for (const name of ['create', 'modify', 'delete', 'rename'] as const) {
			this.registerEvent(this.app.vault.on(name as 'modify', file => {
				if ((file.path === STATUS_PATH || file.path === WAKE_PATH || file.path === SCHEDULE_PATH) && this.isDirectorOpen) void this.refreshDirector();
				if (file.path.startsWith(V2_ROOT + '/')) this.store.v2.invalidate(file.path);
				if (file.path === STATUS_PATH || file.path.startsWith('安排/') || file.path === ARRANGE_STATE_PATH || file.path.startsWith(V2_ROOT + '/')) refresh();
			}));
		}
		if (this.app.metadataCache) this.registerEvent(this.app.metadataCache.on('changed', file => {
			if (file.path.startsWith('安排/历史/')) refresh();
		}));
		this.registerInterval(window.setInterval(() => {
			if (this.today !== dayKey(new Date(), this.store.state.timezone)) { if (!this.busy) void this.reload('day_tick'); }
			else if (this.isDirectorOpen && this.isDisplayed()) void this.refreshDirector();
			else this.paintLists();
		}, 60_000));
		this.registerDomEvent(ownerWindow, 'focus', () => {
			if (!root.ownerDocument.hidden) void this.talk?.refresh();
			if (this.isDirectorOpen && !root.ownerDocument.hidden) void this.refreshDirector();
		});
		this.registerDomEvent(root.ownerDocument, 'visibilitychange', () => { if (root.ownerDocument.hidden) void this.saveAllPanes(); else { void this.talk?.refresh(); void this.reload('visibility'); } });
		// iOS can keep visualViewport unchanged while Obsidian first adds a CSS
		// keyboard inset, then shrinks the host. Reserve only the remaining overlap.
		let restingHeight = ownerWindow.innerHeight;
		let disposed = false;
		this.register(() => { disposed = true; });
		let composerWidth = this.input.offsetWidth;
		const fit = () => {
			if (disposed || this.closed) return;
			const ownerWindow = root.ownerDocument.defaultView ?? window;
			const viewport = ownerWindow.visualViewport;
			const bounds = root.getBoundingClientRect();
			const bottom = bounds.bottom;
			const css = window.getComputedStyle(root);
			const keyboard = Platform.isIosApp
				? Math.max(0, parseFloat(css.getPropertyValue('--keyboard-height')) || 0) : 0;
			root.classList.toggle('gvkit-arrange-keyboard-open', keyboard > 0);
			const visibleBottom = Math.min(viewport ? viewport.height + viewport.offsetTop : ownerWindow.innerHeight,
				keyboard > 0 ? ownerWindow.innerHeight - keyboard : Infinity);
			const composerFocused = root.ownerDocument.activeElement === this.input;
			const keyboardVisible = keyboard > 0 || visibleBottom < ownerWindow.innerHeight
				|| ownerWindow.innerHeight < restingHeight;
			const native = nativeIphone();
			const reserve = native && keyboardVisible;
			const layoutChanged = composer.classList.contains('gvkit-native-iphone') !== native ||
				composer.classList.contains('gvkit-iphone-keyboard') !== reserve;
			if (layoutChanged) {
				composer.classList.toggle('gvkit-native-iphone', native);
				composer.classList.toggle('gvkit-iphone-keyboard', reserve);
				dismiss.hidden = native || !(composerFocused || root.ownerDocument.activeElement === this.currentPane?.body.editor.contentDOM);
				this.trace('keyboard.iphone', { native, reserve, focus: this.focusRole(root.ownerDocument.activeElement) });
			}
			// Span host insets for the input and panel, retaining the list's original inset.
			composer.style.marginLeft = `-${css.paddingLeft}`;
			composer.style.marginRight = `-${css.paddingRight}`;
			// Focusing a note doesn't rewrap the draft or require a list update.
			const width = this.input.offsetWidth;
			if (layoutChanged || width !== composerWidth) {
				composerWidth = width;
				this.updateComposer();
			}
			if (Platform.isMobileApp) {
				this.area.style.marginLeft = `-${css.paddingLeft}`; this.area.style.marginRight = `-${css.paddingRight}`;
				this.list.style.paddingLeft = css.paddingLeft; this.list.style.paddingRight = css.paddingRight;
			}
			const expandDetail = Platform.isMobileApp && composerFocused && keyboardVisible;
			root.classList.toggle('gvkit-arrange-composer-keyboard', expandDetail);
			const active = root.ownerDocument.activeElement;
			const detailEditing = Boolean(this.activePane());
			root.classList.toggle('gvkit-arrange-detail-keyboard', Platform.isMobileApp && detailEditing && keyboardVisible);
			const editing = active && root.contains(active) && active.matches('textarea,input,.cm-content');
			if (!editing && keyboard === 0 && visibleBottom >= ownerWindow.innerHeight) restingHeight = ownerWindow.innerHeight;
			const overlap = Math.max(0, bottom - visibleBottom);
			if (keyboard > 0 || overlap > 0) {
				// Explicit zero must override the host CSS inset after it has resized.
				root.style.setProperty('padding-bottom', `${overlap}px`, keyboard > 0 ? 'important' : '');
			} else root.style.removeProperty('padding-bottom');
			this.fitDetailCaret();
			// Paint behind native keyboard corners, outside the host's clipped pane.
			// This is decoration only: it never changes keyboard/composer geometry.
			if (this.keyboardBackdrop) {
				this.keyboardBackdrop.hidden = this.closed || keyboard <= 0
					|| this.app.workspace.getActiveViewOfType(ArrangeView) !== this;
				Object.assign(this.keyboardBackdrop.style, {
					top: `${Math.max(0, visibleBottom - 1)}px`, left: `${bounds.left}px`, width: `${bounds.width}px`,
				});
			}
		};
		if (iphone) {
			for (const event of ['keyboardDidShow', 'keyboardDidHide']) {
				ownerWindow.addEventListener(event, fit);
				this.register(() => ownerWindow.removeEventListener(event, fit));
			}
		}
		this.registerDomEvent(this.input, 'focus', fit);
		this.registerDomEvent(root, 'focusin', fit);
		this.registerDomEvent(root, 'focusout', () => ownerWindow.requestAnimationFrame(fit));
		this.registerDomEvent(root.ownerDocument, 'selectionchange', () => this.fitDetailCaret());
		this.registerDomEvent(this.input, 'blur', () => root.classList.remove('gvkit-arrange-composer-keyboard'));
		if (Platform.isIosApp) this.registerEvent(this.app.workspace.on('active-leaf-change', fit));
		if (ownerWindow.visualViewport) {
			const observer = new ResizeObserver(fit);
			// Padding changes the content box; watch the host-controlled border box
			// so our own compensation does not trigger a resize feedback loop.
			observer.observe(root, { box: 'border-box' });
			const resize = () => fit(), scroll = () => fit();
			let detachViewport = () => {};
			const bindViewport = () => {
				detachViewport();
				const viewport = root.ownerDocument.defaultView?.visualViewport;
				viewport?.addEventListener('resize', resize);
				viewport?.addEventListener('scroll', scroll);
				detachViewport = () => { viewport?.removeEventListener('resize', resize); viewport?.removeEventListener('scroll', scroll); };
				fit();
			};
			if (root.onWindowMigrated) this.register(root.onWindowMigrated(() => {
				for (const pane of this.panes()) pane.syncRoot();
				bindViewport();
			}));
			this.register(() => {
				observer.disconnect();
				detachViewport();
				root.style.paddingBottom = '';
				root.classList.remove('gvkit-arrange-keyboard-open');
				root.classList.remove('gvkit-arrange-composer-keyboard');
				root.classList.remove('gvkit-arrange-detail-keyboard');
				root.classList.remove('gvkit-arrange-caret-tight');
				root.style.removeProperty('--gvkit-arrange-keyboard-gap');
			});
			bindViewport();
		}
		await this.reload('view_open');
		await this.restoreDraft();
		const leaf = this.leaf as ReloadLeaf;
		if (leaf?.gvkitResumeArrange) {
			await leaf.gvkitResumeArrange(this);
			if (this.isDirectorOpen) void this.refreshDirector();
			delete leaf.gvkitResumeArrange;
		}
		let shown = this.isDisplayed(), active = this.app.workspace.getActiveViewOfType(ArrangeView) === this;
		this.registerEvent(this.app.workspace.on('active-leaf-change', () => {
			const next = this.app.workspace.getActiveViewOfType(ArrangeView) === this;
			if (next && !active && this.isDisplayed()) void this.reload('view_enter');
			active = next;
		}));
		this.registerEvent(this.app.workspace.on('layout-change', () => {
			const next = this.isDisplayed();
			if (next && !shown) void this.reload('view_enter');
			shown = next;
		}));
	}
	async onClose(): Promise<void> {
		this.picker?.close();
		this.closeTalk();
		this.store.trace?.record('view.close');
		if (this.preservingForUpdate) {
			void this.persistDraft();
			// A new parent may be projected after reload. Finish its draft here and
			// capture the current editor after any in-flight receipt and later typing.
			await Promise.all([this.parentPane?.save(), this.currentPane?.pendingSave]);
			this.rememberForUpdate(this.updateDateRestore);
		} else {
			await this.persistDraft();
			if (!(await this.saveAllPanes())) return;
		}
		this.closed = true;
		syncDirectorSelection(this);
		if (this.caretFrame !== null) this.contentEl.ownerDocument.defaultView?.cancelAnimationFrame(this.caretFrame);
		this.caretFrame = null;
		this.tips.destroy();
		this.feedback.close();
		delete this.contentEl.dataset.ignoreSwipe;
		this.cancelReorder?.();
		this.cancelResize?.();
		this.restoreHeader?.();
		this.contentEl.style.removeProperty('--gvkit-arrange-detail-shadow');
		this.contentEl.style.removeProperty('--gvkit-arrange-submit-size');
		this.contentEl.style.removeProperty('--gvkit-arrange-submit-color');
		this.keyboardBackdrop?.remove(); this.keyboardBackdrop = null;
		if (this.timer !== null) window.clearTimeout(this.timer);
		this.destroyPanes();
	}
	captureForUpdate(): void {
		if (this.closed) return;
		this.preservingForUpdate = true;
		void this.persistDraft();
		const picker = this.datePicker;
		const dateUpdate = picker && picker.modal.modalEl.isConnected
			? { kind: picker.kind, id: picker.id, state: picker.modal.captureForUpdate() } : null;
		this.updateDateRestore = dateUpdate;
		this.cancelReorder?.(); this.cancelResize?.();
		this.rememberForUpdate(dateUpdate);
	}
	/** A failed external switch must restore the old instance's local editor. */
	cancelUpdate(): void {
		this.preservingForUpdate = false;
		delete (this.leaf as ReloadLeaf).gvkitResumeArrange;
		if (this.updateDateRestore && !this.closed) this.restoreUpdateDate(this.updateDateRestore);
		this.updateDateRestore = null;
	}
	private restoreUpdateDate(snapshot: {kind: 'composer' | 'item' | 'batch'; id?: string; state: DatePickerUpdate}): void {
		if (snapshot.kind === 'composer') this.createDateButton.click();
		else if (snapshot.kind === 'batch') void this.multiAction('date', {} as MouseEvent);
		else {
			const item = this.store.items.find(item => item.id === snapshot.id);
			if (item) this.dateMenu(item, {} as MouseEvent, this.paneForItem(item.id));
		}
		this.datePicker?.modal.restoreFromUpdate(snapshot.state);
	}
	private rememberForUpdate(dateUpdate: {kind: 'composer' | 'item' | 'batch'; id?: string; state: DatePickerUpdate} | null): void {
		const { filter, hierarchyFilter, searchHierarchy, delegatedOnly, directorHome, snapshot, projectsOnly, previousScope, selected, full, searchOpen, searchScroll, searchDate, includeCompleted, showAllItemDates } = this;
		const scrolls = new Map(this.scrolls);
		const query = this.searchInput.value, scroll = this.list.scrollTop;
		const { height, maxHeight } = this.detail.style;
		const draft = { text: this.input.value, date: this.draftDate, repeat: this.draftRepeat,
			start: this.input.selectionStart, end: this.input.selectionEnd };
		const paneSnapshots = this.captureAllPanes();
		const focusComposer = this.contentEl.ownerDocument.activeElement === this.input;
		const multi = [...this.multi], multiReceipt = this.multiReceipt, multiMessage = this.multiMessage;
		const multiFromChildren = this.multiFromChildren, multiPreview = this.multiPreview;
		const choosingParent = this.choosingParent ? {...this.choosingParent} : null;
		const parentError = this.parentError.textContent, parentErrorHidden = this.parentError.hidden;
		(this.leaf as ReloadLeaf).gvkitResumeArrange = async view => {
			Object.assign(view, { filter, hierarchyFilter, searchHierarchy, delegatedOnly, directorHome, snapshot, projectsOnly, previousScope, selected, full, searchOpen, searchScroll, searchDate, includeCompleted, showAllItemDates, scrolls });
			view.searchInput.value = query;
			view.syncSearch();
			view.paintLists();
			await view.refreshPanes();
			view.restoreAllPanes(paneSnapshots);
			Object.assign(view.detail.style, { height, maxHeight });
			view.list.scrollTop = scroll;
			view.input.value = draft.text; view.draftDate = draft.date; view.draftRepeat = draft.repeat;
			view.input.setSelectionRange(draft.start, draft.end);
			view.scheduleDraftSave();
			view.multi = new Set(multi); view.multiReceipt = multiReceipt; view.multiMessage = multiMessage;
			view.multiFromChildren = multiFromChildren; view.multiPreview = multiPreview;
			view.choosingParent = choosingParent;
			view.parentBar.hidden = !choosingParent;
			if (choosingParent) {
				view.parentBar.querySelector('span')!.textContent = choosingParent.targets ? `为${choosingParent.targets.length}项选择上级`
					: choosingParent.id === null ? '请选择今天特产基础产出事项' : '选择上一级事项';
				view.parentBar.querySelector('button')!.hidden = choosingParent.id === null;
				view.parentBar.toggleClass('gvkit-arrange-goal-picker', choosingParent.id === null);
				view.detail.hidden = true;
			}
			view.parentError.textContent = parentError; view.parentError.hidden = parentErrorHidden;
			view.updateComposer(); view.syncMulti();
			if (dateUpdate) view.restoreUpdateDate(dateUpdate);
			if (focusComposer) view.input.focus();
		};
	}
	private isDisplayed(): boolean {
		const bounds = this.contentEl.getBoundingClientRect();
		return !this.closed && !this.contentEl.ownerDocument.hidden && bounds.width > 0 && bounds.height > 0;
	}
	private reload(trigger = 'view_reload'): Promise<void> {
		if (this.isDirectorOpen && (trigger === 'visibility' || trigger === 'view_enter')) void this.refreshDirector();
		if (this.reloadTask) {
			if (trigger === 'vault_change') this.pendingReload = trigger;
			return this.reloadTask;
		}
		this.reloadTask = (async () => {
			do {
				this.pendingReload = null;
				try {
					if (['view_open', 'view_enter', 'visibility'].includes(trigger) && this.isDisplayed()) await this.store.enter(trigger);
					else await this.store.refresh(trigger);
					if (this.store.configIssue && !this.store.canInitialize) this.error(this.store.configIssue);
					else if (this.store.goalIssue) this.error(this.store.goalIssue);
					if (!this.closed) { this.applyComposerSettings(); this.paintLists(); await this.refreshPanes(); }
				} catch (error) { this.error(error); }
				trigger = this.pendingReload ?? '';
			} while (trigger && !this.closed);
		})().finally(() => { this.reloadTask = null; });
		return this.reloadTask;
	}
	private error(error: unknown): void {
		if (error instanceof ArrangeConfigError) {
			if (!this.store.claimConfigNotice(error.fingerprint)) return;
		}
		new Notice(error instanceof Error ? error.message : '安排操作未成功，请重试', 7000);
	}

	private guardSmallEditorZoom(root: HTMLElement): void {
		const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
		if (!meta) return;
		let locked = false, original: string | null = null;
		let timer: number | null = null;
		const smallEditor = (target: EventTarget | null): boolean => {
			const el = target as HTMLElement | null;
			return Boolean(el && root.contains(el) && el.matches?.('textarea,input:not([type="checkbox"]),.gvkit-arrange-inline-body .cm-content,.gvkit-arrange-detail-title .cm-content')
				&& parseFloat(window.getComputedStyle(el).fontSize) < 16);
		};
		const restore = () => {
			if (!locked) return;
			if (original === null) meta.removeAttribute('content'); else meta.setAttribute('content', original);
			locked = false;
		};
		const enable = (target: EventTarget | null) => {
			if (!smallEditor(target) || locked) return;
			original = meta.getAttribute('content'); locked = true;
			const parts = (original ?? 'width=device-width, initial-scale=1').split(',')
				.map(part => part.trim()).filter(part => part && !/^maximum-scale\s*=/i.test(part));
			meta.setAttribute('content', [...parts, 'maximum-scale=1'].join(', '));
		};
		this.registerDomEvent(root, 'pointerdown', event => enable(event.target));
		this.registerDomEvent(root, 'touchstart', event => enable(event.target), { passive: true });
		this.registerDomEvent(root, 'focusin', event => { if (smallEditor(event.target)) enable(event.target); else restore(); });
		const restoreAfterGesture = () => {
			if (timer !== null) window.clearTimeout(timer);
			timer = window.setTimeout(() => { timer = null; if (!smallEditor(document.activeElement)) restore(); }, 0);
		};
		this.registerDomEvent(root, 'focusout', restoreAfterGesture);
		// A touch can turn into a scroll without ever focusing the editor.
		for (const type of ['pointerup', 'pointercancel', 'touchend', 'touchcancel'] as const)
			this.registerDomEvent(document, type, restoreAfterGesture, { passive: true });
		this.registerEvent(this.app.workspace.on('active-leaf-change', () => {
			if (this.app.workspace.getActiveViewOfType(ArrangeView) !== this) restore();
		}));
		this.register(() => { if (timer !== null) window.clearTimeout(timer); restore(); });
	}
	private applyComposerSettings(): void {
		this.tips?.update(this.store.state);
		const state = this.store.state;
		for (const [name, value] of Object.entries({
			'list-font': state.listFontSize, 'row-height': state.rowHeight,
			'row-icon': state.listFontSize + 2, 'row-slot': state.listFontSize + 2 + state.rowIconGap,
			'checkbox': (state.listFontSize + 5) * state.checkboxScale / 100, 'check-gap': Math.round(state.listFontSize * 0.5),
			'right-gap': state.listFontSize * state.rowRightGap,
			'detail-font': state.detailFontSize, 'body-font': state.bodyFontSize, 'date-font': state.dateFontSize,
			'detail-checkbox': (state.detailFontSize + 3) * state.checkboxScale / 100, 'detail-icon': state.detailFontSize + 1,
			'detail-slot': state.detailFontSize + 1 + state.detailIconGap,
			'grip-height': state.gripHeight, 'grip-width': state.gripWidth,
			'toolbar-height': state.toolbarHeight, 'parent-font': state.parentFontSize,
		})) this.contentEl.style.setProperty(`--gvkit-arrange-${name}`, `${value}px`);
		this.contentEl.dataset.rowDividers = String(state.rowDividers);
		this.contentEl.dataset.showParentNavigation = String(state.showParentNavigation);
		this.contentEl.style.setProperty('--gvkit-arrange-selected-period', `${state.selectedBreathePeriod}s`);
		this.contentEl.style.setProperty('--gvkit-arrange-selected-light', `${state.selectedBreatheLight}%`);
		this.contentEl.style.setProperty('--gvkit-arrange-selected-dark', `${state.selectedBreatheDark}%`);
		this.contentEl.style.setProperty('--gvkit-arrange-pin-color', PIN_COLORS[state.pinColor]);
		this.contentEl.style.setProperty('--gvkit-arrange-date-color', DATE_HINT_COLORS[state.dateHintColor] ?? DATE_HINT_COLORS.vivid);
		this.headline.dataset.selectionColor = state.selectionColor;
		this.headline.parentElement?.style.setProperty('--gvkit-mobile-header-gap', `${state.mobileHeaderGap}px`);
		this.contentEl.style.setProperty('--gvkit-arrange-keyboard-gap', `${this.store.state.keyboardGap}px`);
		this.contentEl.style.setProperty('--gvkit-arrange-submit-size', `${this.store.state.submitArrowSize}px`);
		this.contentEl.style.setProperty('--gvkit-arrange-submit-color', SUBMIT_BLUE_COLORS[this.store.state.submitColor]);
		this.contentEl.style.setProperty('--gvkit-arrange-detail-shadow', this.store.state.detailShadow === 0 ? 'none' : `0 -7px ${this.store.state.detailShadow ?? 24}px #0003`);
		this.contentEl.style.setProperty('--gvkit-arrange-body-rows', String(state.bodyMinRows));
		this.updateComposer();
		for (const pane of this.panes()) pane.updateSettings();
	}
	private updateComposer(): void {
		const empty = !this.input.value.trim();
		this.createButton.hidden = this.createDateButton.hidden = empty;
		this.assignButton.hidden = empty || Boolean(this.choosingParent) || this.multi.size > 0
			|| !canAssignChild(this.store.items.find(i => i.id === this.selected));
		this.resizeComposer();
		const initializing = this.store.canInitialize;
		this.createDateButton.disabled = initializing || this.busy || Boolean(this.choosingParent) || this.multi.size > 0;
		this.createDateButton.toggleClass('is-active', Boolean(this.draftDate));
		this.createDateButton.title = this.draftDate ? `新事项日期：${this.draftDate}${this.draftRepeat ? ` · ${repeatLabel(this.draftRepeat)}` : ''}` : '设置新事项日期';
		this.input.disabled = initializing || Boolean(this.choosingParent) || this.multi.size > 0 && !this.multiPreview;
		this.assignButton.disabled = this.createButton.disabled = initializing || this.creating || this.busy || empty || Boolean(this.choosingParent) || this.multi.size > 0;
		this.syncMulti();
	}
	private resizeComposer(): void {
		const css = window.getComputedStyle(this.input);
		const line = parseFloat(css.lineHeight) || 24;
		const padding = (parseFloat(css.paddingTop) || 0) + (parseFloat(css.paddingBottom) || 0);
		const minimum = line + padding;
		const maximum = line * (this.store.state.composerMaxRows ?? 6) + padding;
		// Keep the flex slot occupied during the forced layout, including Vault
		// refreshes. Otherwise both scrollers can lose their bottom position.
		const composer = this.input.parentElement!;
		composer.style.height = window.getComputedStyle(composer).height;
		this.input.style.height = '0';
		// Measure the compact row before expanding. A sentence that fits only at
		// full width must stay stacked on repeated resize / input events.
		const canStack = composer.classList.contains('gvkit-native-iphone') && !this.createButton.hidden;
		if (composer.classList.contains('gvkit-composer-stacked') && (!canStack || this.input.scrollHeight <= minimum + 1)) {
			composer.classList.remove('gvkit-composer-stacked');
		}
		const stacked = canStack && this.input.scrollHeight > minimum + 1;
		composer.classList.toggle('gvkit-composer-stacked', stacked);
		const height = Math.min(maximum, Math.max(minimum, this.input.scrollHeight));
		this.input.style.height = `${height}px`;
		composer.style.height = '';
		this.input.style.overflowY = this.input.scrollHeight > height ? 'auto' : 'hidden';
		// Keep the mobile panel's visible height while its bottom follows the composer.
		// The button row adds 40px below the text and releases 6px above it.
		this.contentEl.style.setProperty('--gvkit-arrange-composer-growth', `${Math.max(0, height - minimum) + (stacked ? 34 : 0)}px`);
	}
	private async run(action: () => Promise<unknown>): Promise<boolean> {
		if (this.busy) return false;
		this.busy = true;
		this.updateComposer();
		try { await action(); this.paintLists(); await this.refreshPanes(); return true; }
		catch (error) { this.error(error); await this.reload(); return false; }
		finally { this.busy = false; this.updateComposer(); }
	}
	private ordered(): ArrangeItem[] {
		const byId = new Map(this.store.items.map(item => [item.id, item]));
		return this.store.state.order.map(id => byId.get(id)).filter((item): item is ArrangeItem => Boolean(item));
	}
	private buildMultiBar(composer: HTMLElement): void {
		this.multiBar=composer.createDiv('gvkit-arrange-multi-bar');this.multiBar.hidden=true;
		const heading=this.multiBar.createDiv('gvkit-arrange-multi-heading');
		this.multiCount=heading.createSpan({attr:{role:'status','aria-live':'polite'}});
		heading.createEl('button',{text:'退出',attr:{type:'button','aria-label':'退出多选'}}).onclick=()=>{if(!this.busy)this.setMulti([]);};
		const buttons=this.multiBar.createDiv('gvkit-arrange-multi-actions');
		for(const [key,label] of [['date','日期'],['top','置顶'],['pin','钉住'],['changeParent','上级'],['developmentCompleted','AI已执行'],['copy','复制']] as const){
			const button=buttons.createEl('button',{attr:{type:'button','aria-label':actions[key].title}});
			button.dataset.batchAction=key;setIcon(button.createSpan(),actions[key].icon);button.createSpan({text:label});
			button.onclick=event=>{void this.multiAction(key,event);};
		}
		const feedback=this.multiBar.createDiv('gvkit-arrange-multi-feedback');
		this.multiStatus=feedback.createSpan({attr:{role:'status','aria-live':'polite'}});
		this.multiRetry=feedback.createEl('button',{text:'重试',attr:{type:'button'}});
		this.multiRetry.onclick=()=>{const pending=this.multiReceipt;if(pending)void this.performBatch(pending.original,pending.action);};
		this.multiDetails=feedback.createEl('button',{text:'查看',attr:{type:'button'}});
		this.multiDetails.onclick=()=>{
			const modal=new Modal(this.app);modal.setTitle('未保存事项');
			for(const text of this.batchFailureDetails())modal.contentEl.createEl('p',{text});
			modal.open();
		};
	}
	private batchFailureDetails(): string[] {
		return (this.multiReceipt?.result.failed??[]).map(failure=>`${failure.title}：${failure.uncertain?'结果待确认，重试先读回':failure.message}`);
	}
	private multiItems(): ArrangeItem[] {
		const goal=this.dailyGoalItem();
		const items=[...(goal?[goal]:[]),...this.mainListItems(),...(this.selected?this.directChildren(this.selected):[])];
		return [...new Map(items.map(item=>[item.id,item])).values()].filter(item=>this.multi.has(item.id));
	}
	private setMulti(ids: string[], preview=false): void {
		this.multi=new Set(ids);this.multiPreview=preview;this.multiReceipt=null;this.multiMessage='';
		if(this.multi.size&&!preview)this.input.blur();
		this.updateComposer();this.syncMulti();
	}
	private clearMultiForScope(): void {
		if(this.choosingParent||!this.multi.size)return;
		this.setMulti([]);new Notice('已清除选择');
	}
	private pruneMulti(): void {
		if(!this.multi.size||this.multiPreview||this.multiDate||this.choosingParent||this.busy)return;
		const visible=new Set(this.multiItems().map(item=>item.id)),previous=this.multi.size;
		this.multi=new Set([...this.multi].filter(id=>visible.has(id)));
		if(this.multi.size!==previous){
			if(!this.multiReceipt)this.multiMessage='';
			new Notice(`已移除${previous-this.multi.size}项选择`);
			if(!this.multi.size)this.updateComposer();
		}
	}
	private selectAllResults(): void {
		if(this.busy||this.choosingParent||!this.searchOpen)return;
		const ids=this.mainListItems().map(item=>item.id);
		if(!ids.length){new Notice('没有可选事项');return;}
		this.multiFromChildren=false;
		this.setMulti(ids.length===this.multi.size&&ids.every(id=>this.multi.has(id))?[]:ids);
	}
	private multiUnavailable(key: RowAction, items=this.multiItems()): string {
		if(!items.length)return '请先选择事项';
		if(['top','pin','developmentCompleted'].includes(key)&&items.some(item=>item.completedAt))return '含已完成事项，请先取消选择';
		const goal=this.dailyGoalItem();
		if(key==='top'&&goal&&items.some(item=>item.id===goal.id))return '今天特产事项固定显示，不能置顶';
		return '';
	}
	private syncMulti(): void {
		if(!this.multiBar||!this.input)return;
		const active=this.multi.size>0&&!this.choosingParent;
		this.contentEl.toggleClass('is-multiselect',active);
		this.contentEl.toggleClass('is-multi-preview',active&&this.multiPreview);
		this.multiBar.hidden=!active;this.multiCount.textContent=`${this.multi.size}项`;
		this.multiStatus.textContent=this.multiMessage;
		this.multiStatus.parentElement!.hidden=!this.multiMessage;
		this.multiRetry.hidden=!this.multiReceipt||this.multiDate;
		this.multiDetails.hidden=!this.multiReceipt;
		const items=this.multiItems();
		for(const button of Array.from(this.multiBar.querySelectorAll<HTMLButtonElement>('button'))){
			button.disabled=this.busy||this.multiPreview;
			const key=button.dataset.batchAction as RowAction|undefined;
			if(!key)continue;
			const reason=this.multiUnavailable(key,items);
			button.setAttribute('aria-disabled',String(Boolean(reason)));
			const label=actions[key].title;
			button.title=reason||label;
			button.setAttribute('aria-label',label);
			if(key==='top'||key==='pin')button.lastElementChild!.textContent=key==='top'?'置顶':'钉住';
			if(key==='pin'||key==='developmentCompleted'){
				const values=items.map(item=>Boolean(key==='pin'?item.pinned:item.developmentCompleted));
				button.setAttribute('aria-pressed',values.length&&values.every(Boolean)?'true':values.some(Boolean)?'mixed':'false');
			}
		}
		for(const row of Array.from(this.contentEl.querySelectorAll<HTMLElement>('.gvkit-arrange-row[data-id]'))){
			if(this.parentPane?.root.contains(row))continue;
			const chosen=active&&this.multi.has(row.dataset.id!);row.toggleClass('is-multi-selected',chosen);
			for(const control of Array.from(row.querySelectorAll<HTMLElement>('input,button'))){
				control.tabIndex=active&&!control.classList.contains('gvkit-arrange-title')?-1:0;
				if(control.classList.contains('gvkit-arrange-title')){
					if(active)control.setAttribute('aria-pressed',String(chosen));else control.removeAttribute('aria-pressed');
				}
			}
		}
		if(this.multiAllButton){
			this.multiAllButton.hidden=Boolean(this.choosingParent);this.multiAllButton.disabled=this.busy;
			const ids=this.mainListItems().map(item=>item.id);
			this.multiAllButton.setAttribute('aria-pressed',String(Boolean(ids.length&&ids.length===this.multi.size&&ids.every(id=>this.multi.has(id)))));
		}
		const bulkBusy=this.busy&&this.multi.size>0;
		this.searchInput.disabled=bulkBusy;
		this.completedButton.disabled=this.dateButton.disabled=bulkBusy;
		this.settingsButton.disabled=this.arrangeMoreButton.disabled=this.hierarchyButton.disabled=Boolean(this.choosingParent)||bulkBusy;
	}
	private multiFeedback(message:string,error=false):void {
		const win=this.contentEl.ownerDocument.defaultView??window;
		if(this.multiMessageTimer!==null)win.clearTimeout(this.multiMessageTimer);
		this.multiMessage=message;this.multiStatus.toggleClass('is-error',error);this.syncMulti();
		this.multiMessageTimer=message&&!error?win.setTimeout(()=>{this.multiMessage='';this.multiMessageTimer=null;this.syncMulti();},3500):null;
	}
	private async performBatch(original: ArrangeBatchTarget[],action:ArrangeBatchAction):Promise<boolean>{
		if(this.busy)return false;
		const previous=this.multiReceipt;
		const same=previous&&JSON.stringify(previous.action)===JSON.stringify(action)&&original.length===previous.original.length&&original.every((item,index)=>item.id===previous.original[index]?.id);
		const targets=same?previous.remaining:original;
		this.busy=true;this.updateComposer();this.multiFeedback(`正在保存 0/${targets.length}`,true);
		let result:ArrangeBatchResult;
		try{
			for (const pane of this.panes()) if (original.some(item => item.id === pane.itemId) && !(await pane.save())) throw Error('请先完成当前编辑');
			if (action.kind === 'parent' && this.selected && original.some(item => item.id === this.selected)) {
				const parent = this.store.items.find(item => item.id === action.value)?.occurrenceOf ?? action.value;
				if (!(await this.preflightPaneTransition(this.selected, this.expectedParentId(this.selected, parent)))) throw Error('请先完成当前编辑');
			}
			const parentScope = this.multiFromChildren && (action.kind === 'top' || action.kind === 'pin') ? this.selected ?? undefined : undefined;
			result=await this.store.applyBatch(targets,action,(done,total)=>this.multiFeedback(`正在保存 ${done}/${total}`,true),parentScope);
		}catch(error){result={applied:[],failed:targets.map(item=>({id:item.id,title:item.title,message:error instanceof Error?error.message:'保存出错'}))};}
		this.busy=false;
		const failed=new Set(result.failed.map(item=>item.id));
		this.multiReceipt=result.failed.length?{original,remaining:original.filter(item=>failed.has(item.id)),action,result}:null;
		this.paintLists();await this.refreshPanes();this.updateComposer();
		if(result.failed.length){
			const detail=result.failed.length===1?`${result.failed[0]!.title}：${result.failed[0]!.uncertain?'结果待确认':result.failed[0]!.message}`:`${result.failed.length}项未保存`;
			this.multiFeedback(`已应用${original.length-result.failed.length}/${original.length}，${detail}`,true);
			if(this.choosingParent){
				this.parentError.empty();this.parentError.createSpan({text:this.multiMessage});
				appendBatchFailures(this.parentError,this.batchFailureDetails());this.parentError.hidden=false;
			}
			return false;
		}
		if(result.refreshError)new Notice(`已保存，刷新出错：${result.refreshError}`);
		const label=action.kind==='pin'?(action.value?'已钉住':'已取消钉住')
			:action.kind==='developmentCompleted'?(action.value?'已设为AI已执行':'已取消AI已执行')
			:action.kind==='top'?'已置于最前可用位置'
			:action.kind==='date'?'已设置日期':'已修改上级';
		this.multiFeedback(`${label} · ${original.length}项`);
		if(action.kind==='top'){
			const ids=new Set(original.map(item=>item.id));
			const first=this.multiFromChildren&&this.selected
				?this.store.directChildren(this.selected).find(item=>ids.has(item.id))?.id
				:this.store.state.order.find(id=>ids.has(id));
			if(first)this.reveal(first,this.multiFromChildren?this.currentPane?.children:this.list);
		}
		return true;
	}
	private async multiAction(key:RowAction,event:MouseEvent):Promise<void>{
		if(this.busy||this.multiPreview||this.choosingParent)return;
		const items=this.multiItems(),reason=this.multiUnavailable(key,items);
		if(reason){this.multiFeedback(reason,true);return;}
		const targets:ArrangeBatchTarget[]=items.map(item=>({id:item.id,title:item.title,occurrenceId:item.occurrenceId,repeatInstance:item.repeatInstance}));
		if(key==='copy'){
			this.multiReceipt=null;
			try{
				const copyItems=this.multiFromChildren&&this.selected
					?[...new Map([...this.directChildren(this.selected),...items].map(item=>[item.id,item])).values()].filter(item=>this.multi.has(item.id))
					:items;
				const text=copyItems.map(item=>plainArrangeTitle(this.paneForItem(item.id)?.title.value ?? item.title)).join('\n');
				await navigator.clipboard.writeText(text);this.multiReceipt=null;this.multiFeedback(`已复制${items.length}项标题`);
			}catch{this.multiFeedback('复制出错，请重试',true);}return;
		}
		if(key==='date'){
			this.multiReceipt=null;this.multiDate=true;
			const dates=new Set(items.map(item=>item.date));
			const picker = new ArrangeDatePicker(this.app,dates.size===1?items[0]!.date:null,this.store.facts().day,
				date=>this.performBatch(targets,{kind:'date',value:date}),undefined,event=>this.tips.interaction(event),{
					count:items.length,mixed:dates.size>1,anyDate:items.some(item=>Boolean(item.date)),
					clearBlocked:items.some(item=>!item.occurrenceId&&item.repeat)?'重复事项需单独清除日期':undefined,
					failureMessage:()=>this.multiMessage,
					failureDetails:()=>this.batchFailureDetails(),
					onClose:()=>{this.multiDate=false;this.paintLists();this.updateComposer();},
				}, () => { if(this.datePicker?.modal===picker) this.datePicker=null; });
			this.datePicker = {modal:picker,kind:'batch'};picker.open();return;
		}
		if(key==='changeParent'){this.multiReceipt=null;void this.changeParent(targets[0]!.id,targets);return;}
		if(key==='top'){await this.performBatch(targets,{kind:'top'});return;}
		if(key==='pin'||key==='developmentCompleted'){
			const pending=this.multiReceipt;
			if(pending?.action.kind===key){await this.performBatch(pending.original,pending.action);return;}
			const value=!items.every(item=>key==='pin'?item.pinned:item.developmentCompleted);
			await this.performBatch(targets,{kind:key,value});
		}
	}
	private paintLists(): void {
		if (!this.headline || this.closed) return;
		this.directorBar.hidden = !this.isDirectorOpen;
		this.weekly?.show(this.isDirectorOpen);
		this.space?.show(this.isDirectorOpen);
		if (this.isDirectorOpen) this.paintSchedule();
		syncDirectorSelection(this);
		this.cancelReorder?.();
		const facts = this.store.facts();
		if (!this.store.goalIssue && this.store.state.dailyGoal && this.store.state.dailyGoal.day < facts.day) {
			if (!this.busy) void this.reload();
			return;
		}
		this.today = facts.day;
		this.rewardsView?.paint();
		this.headline.empty();
		const initializing = this.store.canInitialize;
		const statusColor = initializing ? 'red' : facts.color;
		const statusIcon = this.headline.createSpan({ cls: 'gvkit-arrange-status-icon', attr: { 'aria-hidden': 'true' } });
		setIcon(statusIcon, statusColor === 'red' ? 'circle-alert' : statusColor === 'gold' ? 'trophy' : 'circle-check');
		this.headline.createSpan({ text: initializing ? '尚未初始化' : this.store.configIssue ? '配置等待同步' : this.store.isolatedItems.size ? '部分事项待确认' : `今天达成 ${facts.x}/${facts.y}${this.store.isolatedItems.size ? ' · 部分事项待确认' : this.store.goalIssue ? ' · 目标待确认' : this.store.v2.pending ? ' · 已保存在本机' : ''}` });
		this.headline.setAttribute('aria-label', initializing ? '自御系统尚未初始化' : this.store.configIssue ? '配置等待同步，普通事项可继续使用' : this.store.goalIssue ? '昨日目标返回状态待确认，普通事项可正常保存' : `今天达成 ${facts.x}/${facts.y}，今天必做剩余 ${facts.remaining} 项。点击切换今日必做与完成事项`);
		this.headline.dataset.color = statusColor;
		this.headline.setAttribute('aria-pressed', String(this.filter === 'today' && !this.searchOpen && !this.choosingParent));
		this.headline.disabled = Boolean(this.choosingParent) || Boolean(this.store.configIssue);
		this.hierarchyButton.hidden = !this.store.state.showHeaderFilter;
		this.searchButton.hidden = !this.store.state.showHeaderSearch;
		this.settingsButton.hidden = !this.store.state.showHeaderSettings;
		this.settingsButton.disabled = this.arrangeMoreButton.disabled = Boolean(this.choosingParent) || initializing;
		this.hierarchyButton.disabled = Boolean(this.choosingParent) || initializing;
		this.searchButton.disabled = initializing;
		if (initializing) {
			this.searchBar.hidden = true;
			this.dateBar.hidden = true;
			this.parentBar.hidden = true;
			this.detail.hidden = true;
			this.list.empty();
			const empty = this.list.createDiv('gvkit-arrange-empty');
			empty.createDiv({ text: '自御系统尚未初始化' });
			empty.createDiv({ text: '仅在全新 Vault 的一台设备上初始化；其他设备等 Obsidian Sync 完成后再使用。已有自御数据请勿重新初始化。' });
			const button = empty.createEl('button', { cls: 'mod-cta', text: '初始化自御系统', attr: { type: 'button' } });
			button.onclick = () => { void this.initialize(); };
			this.list.scrollTop = 0;
			this.updateComposer();
			return;
		}
		const hierarchyLabel = `事项筛选：${{ all: '全部', roots: '无上级', leaves: '无下级' }[this.activeHierarchy]}`;
		this.hierarchyButton.setAttribute('aria-label', hierarchyLabel);
		this.hierarchyButton.title = hierarchyLabel;
		this.hierarchyButton.setAttribute('aria-pressed', String(this.activeHierarchy !== 'all'));
		this.contentEl.dataset.completedStyle = this.store.state.completedStyle ?? 'background';
		this.contentEl.dataset.rootItemStyle = this.store.state.rootItemStyle;
		const scroll = this.list.scrollTop;
		this.list.empty();
		const scoped = this.delegatedOnly || this.projectsOnly;
		const overview = this.delegatedOnly && this.directorHome && !this.choosingParent;
		const goal = scoped ? undefined : this.dailyGoalItem();
		if (!this.choosingParent && scoped && !overview) {
			const bar = this.list.createDiv('gvkit-arrange-scope');
			bar.createSpan({ text: [this.delegatedOnly && '已交办 AI', this.projectsOnly && '开发工程'].filter(Boolean).join(' · ') });
			iconButton(bar, '退出筛选', 'x', () => {
				if (this.delegatedOnly) void this.closeDirector();
				else { this.projectsOnly = false; this.paintLists(); }
			});
		} else if (!this.choosingParent && !overview && !this.searchOpen) {
			if (goal) this.row(this.list, goal, 'main', true);
			else {
				const slot = this.list.createDiv('gvkit-arrange-row gvkit-arrange-daily-goal');
				if (this.store.archivedDailyGoalCompletedAt && dayKey(new Date(this.store.archivedDailyGoalCompletedAt), this.store.state.timezone) === facts.day) {
					// Archiving leaves the original completion fact intact; this is
					// a status, not a copied or reactivated task.
					slot.addClass('is-completed', 'gvkit-arrange-goal-done');
					slot.createSpan({ cls: 'gvkit-arrange-title gvkit-arrange-goal-achieved', text: '已达成今天特产产出基础目标！很棒！', attr: { role: 'status' } });
					this.goalReplaceButton(slot);
				} else {
					const choose = slot.createEl('button', { cls: 'gvkit-arrange-title gvkit-arrange-goal-empty', text: '选择今天特产产出基础目标' });
					choose.onclick = () => { void this.changeParent(null); };
				}
			}
		}
		if (this.filter === 'overdue' && !this.searchOpen && !this.choosingParent) {
			const bar = this.list.createDiv('gvkit-arrange-scope');
			bar.createSpan({ text: '逾期事项' });
			iconButton(bar, '返回全部事项', 'x', () => this.setFilter('all'));
		}
		const items = this.mainListItems(goal);
		if (overview) {
			this.paintWakeLog();
			for (const key of Object.keys(stages) as (keyof typeof stages)[]) {
				const group = items.filter(i => stageOf(i, this.snapshot) === key);
				if (!group.length) continue;
				const heading = this.list.createDiv({ cls: 'gvkit-director-group' });
				heading.dataset.stage = key;
				heading.createSpan({ text: stages[key] });
				heading.createSpan({ text: String(group.length) });
				for (const item of group) this.row(this.list, item, 'main');
			}
			if (!items.length) this.list.createDiv({ cls: 'gvkit-arrange-empty', text:
				this.snapshot?.errors || this.snapshot === undefined || this.store.configIssue ? '暂时无法确认全部交办状态' :
				this.projectsOnly || this.searchOpen || this.filter !== 'all' || this.activeHierarchy !== 'all' ? '没有符合条件的事项' :
				'暂无交办事项。点事项旁的机器人即可交办。' });
		} else for (const item of items) this.row(this.list, item, 'main', !this.choosingParent && item.id === goal?.id);
		if (!overview && !items.length) this.list.createDiv({ cls: 'gvkit-arrange-empty', text: scoped || this.searchOpen || this.choosingParent ? '没有符合条件的事项' : this.filter === 'all' ? '想到什么，就从下面记下来。' : '这里已经清空。' });
		this.list.scrollTop = scroll;
		for (const pane of this.panes()) {
			const item = this.store.items.find(candidate => candidate.id === pane.itemId);
			if (item) pane.refresh(item);
		}
		this.syncNoteSearch();
		this.pruneMulti();this.syncMulti();
	}
	private syncNoteSearch(): void {
		if (!this.choosingParent) this.currentPane?.noteSearch?.setQuery(this.searchOpen ? this.searchInput.value.trim().toLowerCase() : '');
	}
	private paintWakeLog(block = this.list.createDiv('gvkit-wakes')): void {
		block.empty();
		const current = recentWakes(this.snapshot);
		const synced = this.snapshot && !stale(this.snapshot) && current && !current.partial;
		const cached = recentWakes(this.lastWakeLog);
		// Never hide a new valid round behind an older cached count.
		const usePartial = current?.partial && current.groups.some(group => {
			const known = cached?.groups.find(g => g.id === group.id);
			return group.rows.some(row => !known?.rows.some(w => w.round === row.round));
		});
		const data = usePartial ? current : cached ?? current;
		if (!synced) {
			const row = block.createDiv('gvkit-wake-sync');
			const stamp = this.lastWakeLog && new Date(this.lastWakeLog.updated * 1000)
				.toLocaleString('zh-CN', { month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hour12:false });
			row.createSpan({ text: usePartial ? '仅显示可读取的唤醒记录' : stamp ? '唤醒明细更新于 ' + stamp
				: this.readingDirector ? '正在读取唤醒记录…' : '等待唤醒记录同步' });
			const retry = row.createEl('button', { text: '重新读取', attr: { type: 'button' } });
			retry.onclick = () => { retry.disabled = true; void this.refreshDirector(); };
			if (!data?.total) {
				if (stamp && data) block.createDiv({ cls: 'gvkit-wake-empty', text: '已同步的记录中，近 24 小时没有唤醒' });
				return;
			}
		}
		if (!data) return;
		if (!data.total) {
			block.createDiv({ cls: 'gvkit-wake-empty', text: '近 24 小时未唤醒模型' });
			return;
		}
		const toggle = (parent: HTMLElement, cls: string, name: string, count: string, open: boolean, change: () => void, latest?: string) => {
			const button = parent.createEl('button', { cls: 'gvkit-wake-toggle ' + cls, attr: {
				type: 'button', 'aria-expanded': String(open)
			}});
			button.createSpan({ cls: 'gvkit-wake-label', text: name });
			if (latest) button.createSpan({ cls: 'gvkit-wake-latest', text: latest, attr: { title: '最近唤醒 ' + latest } });
			button.createSpan({ cls: 'gvkit-wake-count', text: count });
			setIcon(button.createSpan({ cls: 'gvkit-wake-arrow' }), open ? 'chevron-down' : 'chevron-right');
			button.addEventListener('click', () => {
				change();
				// Replace this small read-only section without reloading an editor.
				this.paintWakeLog(block);
				const buttons = block.querySelectorAll<HTMLButtonElement>('.gvkit-wake-toggle');
				Array.from(buttons).find(b => b.dataset.wake === button.dataset.wake)?.focus({ preventScroll: true });
			});
			return button;
		};
		toggle(block, 'gvkit-wake-total', '近 24 小时唤醒模型 ' + data.total + ' 次', data.groups.length + ' 项',
			this.showWakeLog, () => { this.showWakeLog = !this.showWakeLog; });
		if (!this.showWakeLog) return;
		const index = new Map(this.store.items.map(item => [item.id, item]));
		const stamp = new Intl.DateTimeFormat('zh-CN', { timeZone: this.store.state.timezone, month: '2-digit',
			day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
		const timeZone = this.store.state.timezone;
		const today = dayKey(new Date(), timeZone);
		const clock = new Intl.DateTimeFormat('zh-CN', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
		for (const { id, rows } of data.groups) {
			const recent = new Date(rows[0]!.at * 1000);
			const latest = (dayKey(recent, timeZone) === today ? '' : '昨 ') + clock.format(recent);
			const item = index.get(id);
			const expanded = this.openWakeItems.has(id);
			const group = block.createDiv('gvkit-wake-group');
			const title = item?.title.trim() || (item ? '未命名事项' : '已移出列表的事项');
			const button = toggle(group, 'gvkit-wake-item', title, rows.length + ' 次', expanded, () => {
				if (expanded) this.openWakeItems.delete(id);
				else this.openWakeItems.add(id);
			}, latest);
			button.dataset.wake = id;
			if (!expanded) continue;
			const detail = group.createDiv('gvkit-wake-detail');
			for (const entry of rows) {
				const line = detail.createDiv('gvkit-wake-row');
				line.createEl('time', { text: stamp.format(new Date(entry.at * 1000)) });
				line.createSpan({ text: wakeReason(entry.why) });
			}
			if (item) detail.createEl('button', { cls: 'gvkit-wake-open', text: '打开原事项', attr: { type: 'button' } })
				.addEventListener('click', () => { void this.select(id); });
		}
	}
	private dailyGoalItem(): ArrangeItem | undefined {
		if (this.store.goalIssue) return undefined;
		const facts=this.store.facts();
		return this.store.state.dailyGoal?.day === facts.day
			? (this.store.items.find(item => item.occurrenceOf === this.store.state.dailyGoal!.id && item.completedAt && dayKey(new Date(item.completedAt),this.store.state.timezone)===facts.day) ?? this.store.items.find(item => item.id === this.store.state.dailyGoal!.id)) : undefined;
	}
	private mainListItems(goal=this.dailyGoalItem()): ArrangeItem[] {
		const facts=this.store.facts();
		let items = this.ordered();
		if (this.choosingParent) {
			items = [...items, ...this.store.items.filter(item => item.completedAt
				&& (this.choosingParent!.id !== null || dayKey(new Date(item.completedAt), this.store.state.timezone) === facts.day))];
		} else if (!this.searchOpen) {
			if (this.filter === 'today') items = [
				...items.filter(item => item.date && item.date <= facts.day),
				...this.store.items.filter(item => item.completedAt && dayKey(new Date(item.completedAt), this.store.state.timezone) === facts.day)
					.sort((a, b) => Date.parse(a.completedAt!) - Date.parse(b.completedAt!)),
			];
			if (this.filter === 'overdue') items = items.filter(item => item.date && item.date < facts.day);
		}
		if (this.searchOpen) {
			if (!this.choosingParent) {
				if (this.includeCompleted) items.push(...this.store.items.filter(item => item.completedAt)
					.sort((a, b) => Date.parse(b.completedAt!) - Date.parse(a.completedAt!)));
				if (this.searchDate) items = items.filter(item => matchesDateRange(item, dateRange(this.searchDate!.day, this.searchDate!.grain), this.store.state.timezone));
			}
			const query = this.searchInput.value.trim().toLowerCase();
			items = items.filter(item => item.title.toLowerCase().includes(query)
				|| !this.choosingParent && item.body.toLowerCase().includes(query));
		}
		if (!this.choosingParent) {
			if (this.delegatedOnly) items = items.filter(item => item.aiDelegated || item.aiInherited
				|| (this.directorHome && item.developmentCompleted && !item.completedAt));
			if (this.projectsOnly) items = items.filter(item => item.developmentProject);
			// Relationships come from all loaded items, before any visibility filter.
			if (this.activeHierarchy === 'roots') items = items.filter(item => item.parent === null);
			if (this.activeHierarchy === 'leaves') {
				const parents = this.store.parentIds;
				items = items.filter(item => !parents.has(item.id));
			}
		}
		const defaultMainList = !this.delegatedOnly && !this.projectsOnly && !this.choosingParent && !this.searchOpen && this.filter === 'all';
		if (defaultMainList || this.choosingParent?.id === null) {
			const byId = new Map(this.store.items.map(item => [item.id, item]));
			items = items.filter(item => {
				const seen = new Set([item.id]);
				let parent = item.parent;
				while (parent && !seen.has(parent)) {
					seen.add(parent);
					const ancestor = byId.get(parent);
					if (ancestor?.developmentProject) return false;
					parent = ancestor?.parent ?? null;
				}
				return true;
			});
		}
		if (!this.searchOpen && !this.choosingParent && !this.delegatedOnly && !this.projectsOnly && goal) items = items.filter(item => item.id !== goal.id);
		return items;
	}
	private directChildren(id: string): ArrangeItem[] {
		return this.store.directChildren(id);
	}
	private paintTitle(label: HTMLElement, item: ArrangeItem, searchable: boolean): void {
		const query = searchable && this.searchOpen ? this.searchInput.value.trim().toLowerCase() : '';
		paintStyledTitle(label, item, query);
	}
	async openDirector(shortcut = true): Promise<void> {
		if (this.choosingParent || this.busy || this.store.canInitialize) {
			new Notice(this.choosingParent ? '请先完成上级选择' : this.busy ? '正在保存，请稍后再试' : '请先完成自御初始化');
			return;
		}
		const { filter, hierarchyFilter, searchHierarchy, projectsOnly, searchOpen, selected } = this;
		const previous = { filter, hierarchyFilter, searchHierarchy, projectsOnly, searchOpen, selected, searchDate: this.searchDate,
			query: this.searchInput.value, scroll: this.list.scrollTop };
		if (selected) { await this.select(null); if (this.selected) return; }
		this.clearMultiForScope();
		this.previousScope ??= previous;
		this.delegatedOnly = true;
		this.directorHome = shortcut;
		if (shortcut) {
			this.filter = this.hierarchyFilter = this.searchHierarchy = 'all';
			this.projectsOnly = this.searchOpen = false;
			this.searchDate = null;
			this.searchInput.value = '';
			this.syncSearch();
			void this.refreshDirector();
		}
		this.paintLists(); this.list.scrollTop = 0;
	}
	private async closeDirector(): Promise<void> {
		const previous = this.previousScope;
		if (!this.delegatedOnly) return;
		if (this.busy || this.choosingParent) {
			new Notice(this.choosingParent ? '请先完成上级选择' : '正在保存，请稍后再试');
			return;
		}
		if (this.selected) { await this.select(null); if (this.selected) return; }
		this.clearMultiForScope();
		this.previousScope = undefined;
		this.delegatedOnly = this.directorHome = false;
		this.snapshotRequest++;
		this.readingDirector = false;
		this.showWakeLog = false; this.openWakeItems.clear();
		if (!previous) { this.paintLists(); return; }
		const { query, scroll, selected, ...scope } = previous;
		Object.assign(this, scope); this.searchInput.value = query;
		this.syncSearch(); this.paintLists();
		if (selected && this.store.items.some(item => item.id === selected)) await this.select(selected);
		this.list.scrollTop = scroll;
	}
	private setFilter(filter: typeof this.filter): void {
		if (this.choosingParent || this.busy && this.multi.size > 0) return;
		this.clearMultiForScope();
		if (this.searchOpen) this.toggleSearch();
		this.scrolls.set(this.filter, this.list.scrollTop);
		this.filter = filter;
		this.paintLists();
		this.list.scrollTop = this.scrolls.get(filter) ?? 0;
	}
	private toggleSearch(): void {
		if(this.busy&&this.multi.size)return;this.clearMultiForScope();
		if (!this.searchOpen) {
			this.searchScroll = this.list.scrollTop;
			if (!this.choosingParent) this.searchHierarchy = 'all';
		}
		this.searchOpen = !this.searchOpen;
		if (!this.searchOpen) this.searchInput.blur();
		this.searchInput.value = '';
		this.syncSearch();
		this.paintLists();
		this.list.scrollTop = this.searchOpen ? 0 : this.searchScroll;
		if (this.searchOpen) this.searchInput.focus({ preventScroll: true });
	}
	private syncSearch(): void {
		this.searchInput.placeholder = this.choosingParent ? '搜索事项标题' : '搜索标题或附注';
		this.searchInput.setAttribute('aria-label', this.searchInput.placeholder);
		this.searchBar.hidden = !this.searchOpen;
		this.searchButton.setAttribute('aria-pressed', String(this.searchOpen));
		this.multiAllButton.hidden = Boolean(this.choosingParent);
		this.showAllDatesButton.hidden = Boolean(this.choosingParent);
		this.completedButton.hidden = Boolean(this.choosingParent);
		this.dateButton.hidden = Boolean(this.choosingParent);
		this.showAllDatesButton.setAttribute('aria-pressed', String(this.showAllItemDates));
		this.completedButton.setAttribute('aria-pressed', String(this.includeCompleted));
		this.dateButton.setAttribute('aria-pressed', String(Boolean(this.searchDate)));
		this.dateBar.hidden = !this.searchOpen || !this.searchDate || Boolean(this.choosingParent);
		this.dateBar.empty();
		if (this.dateBar.hidden || !this.searchDate) return;
		const filter = this.searchDate;
		const update = () => { if(this.busy&&this.multi.size)return;this.clearMultiForScope();this.syncSearch(); this.paintLists(); this.list.scrollTop = 0; };
		const grains = this.dateBar.createDiv('gvkit-arrange-date-grains');
		for (const [grain, name] of [['day', '日'], ['week', '周'], ['month', '月'], ['year', '年']] as const) {
			const button = grains.createEl('button', { text: name, attr: { 'aria-pressed': String(filter.grain === grain) } });
			button.onclick = () => { filter.grain = grain; update(); };
		}
		iconButton(grains, '清除日期条件', 'x', () => { this.searchDate = null; update(); });
		const period = this.dateBar.createDiv('gvkit-arrange-date-period');
		iconButton(period, '上一期', 'chevron-left', () => { filter.day = shiftPeriod(filter.day, filter.grain, -1); update(); });
		if (filter.grain === 'day') {
			const input = period.createEl('input', { type: 'date', value: filter.day, attr: { 'aria-label': '搜索日期' } });
			input.onchange = () => { if (input.value) { filter.day = input.value; update(); } };
		} else {
			const range = dateRange(filter.day, filter.grain);
			period.createSpan({ text: `${range.start} — ${range.end}` });
		}
		iconButton(period, '下一期', 'chevron-right', () => { filter.day = shiftPeriod(filter.day, filter.grain, 1); update(); });
	}
	private row(parent: HTMLElement, item: ArrangeItem, source: RowSource = 'main', dailyGoal = false): void {
		const parentSiblings = source === 'parent-children';
		const currentChildren = source === 'current-children';
		const row = parent.createDiv('gvkit-arrange-row');
		row.toggleClass('gvkit-arrange-daily-goal', dailyGoal);
		row.dataset.id = item.id;
		row.toggleClass('is-selected', item.id === this.selected);
		row.toggleClass('is-multi-selected',!parentSiblings&&!this.choosingParent&&this.multi.has(item.id));
		row.toggleClass('is-pinned', item.pinned);
		row.toggleClass('is-special-reminder', Boolean(item.specialReminderAt));
		row.toggleClass('is-root-item', item.parent === null && this.store.parentIds.has(item.id));
		row.toggleClass('is-development-project', Boolean(item.developmentProject));
		row.toggleClass('is-completed', Boolean(item.completedAt));
		if (this.choosingParent) {
			const targetParent=item.occurrenceOf??item.id;
			const invalid = this.choosingParent.targets ? this.choosingParent.targets.some(target=>!validParent(this.store.items,target.id,targetParent)) : this.choosingParent.id !== null && !validParent(this.store.items, this.choosingParent.id, targetParent);
			row.toggleClass('is-invalid-parent', invalid);
			const label = row.createEl('button', { cls: 'gvkit-arrange-title', attr: { 'aria-disabled': String(invalid) } });
			this.paintTitle(label, item, true);
			label.onclick = () => { void this.chooseParent(item.id); };
			return;
		}
		const complete = row.createEl('input', { type: 'checkbox', attr: { 'aria-label': `${item.completedAt ? '撤销完成' : '完成'}：${item.title}` } });
		complete.checked = Boolean(item.completedAt);
		complete.toggleClass('is-development-completed', Boolean(item.developmentCompleted && !item.completedAt));
		if (!item.occurrenceOf && !item.completedAt && !item.developmentCompleted && (item.aiDelegated || item.aiInherited)) {
			complete.addClass('is-ai-delegated');
			complete.title = delegationPaused(item) ? '已暂停跟进' : item.aiDelegated ? '已交办 AI' : '随上级交办';
			complete.setAttribute('aria-description', complete.title);
		}
		complete.onclick = event => {
			event.stopPropagation(); complete.checked = Boolean(item.completedAt);
			void this.toggleComplete(item.id, complete.getBoundingClientRect());
		};
		const label = row.createEl('button', { cls: 'gvkit-arrange-title', attr: { title: item.title } });
		this.paintTitle(label, item, source === 'main');
		if (dailyGoal && item.completedAt && dayKey(new Date(item.completedAt), this.store.state.timezone) === this.today) {
			label.textContent = '已达成今天特产产出基础目标！很棒！';
			label.addClass('gvkit-arrange-goal-achieved');
			row.addClass('gvkit-arrange-goal-done');
		}
		label.onclick = () => {
			const selecting = this.selected !== item.id;
			if (parentSiblings) {
				if (selecting) void this.select(item.id);
				return;
			}
			void this.select(selecting ? item.id : null, selecting && currentChildren);
		};
		if (this.store.parentIds.has(item.id)) {
			const indicator = row.createSpan({ cls: 'gvkit-arrange-has-children', attr: { title: '有直接下级事项', 'aria-label': '有直接下级事项' } });
			setIcon(indicator, 'list-tree');
		}
		if (item.date) {
			label.dataset.date = item.date;
			label.title = `${item.title} · ${item.date}${item.date < this.today && !item.completedAt ? ' · 逾期' : ''}`;
			if (!item.completedAt && item.date < this.today) label.addClass('is-overdue');
		}
		const dateText = item.occurrenceId && item.date ? item.date : rowDateLabel(item, this.today)
			|| (this.showAllItemDates && item.date ? relativeDate(item.date, this.today, Boolean(item.completedAt)) : '');
		if (dateText) {
			const hint = row.createEl('button', { cls: 'gvkit-arrange-row-date', text: dateText, attr: { type: 'button', title: item.date!, 'aria-label': `设置日期：${item.date}` } });
			hint.onclick = event => { event.stopPropagation(); this.dateMenu(item, event, this.paneForItem(item.id)); };
			hint.toggleClass('is-overdue', !item.completedAt && item.date! < this.today);
		}
		const actionArea = row.createDiv('gvkit-arrange-actions');
		if (!item.occurrenceOf && !item.completedAt && delegationPaused(item))
			delegationButton(actionArea, item, event => this.delegate(item, event), () => this.chooseExecution(item));
		for (const key of this.store.state.rowActions) {
			if (dailyGoal && key === 'top' || !this.actionAvailable(key, item)) continue;
			const button = iconButton(actionArea, this.actionLabel(key, item, source !== 'main'), actions[key].icon, event =>
				this.action(key, item, event, source));
			if (key === 'pin' && item.pinned) button.addClass('is-active');
			if (key === 'specialReminder') { button.toggleClass('is-active', Boolean(item.specialReminderAt)); button.setAttribute('aria-pressed', String(Boolean(item.specialReminderAt))); }
			if (key === 'date' && item.date) button.addClass('is-active');
			if (key === 'developmentCompleted') button.toggleClass('is-active', Boolean(item.developmentCompleted));
			if (key === 'developmentProject') button.toggleClass('is-active', Boolean(item.developmentProject));
		}
		if (dailyGoal) {
			this.goalReplaceButton(row);
		}
		if (parentSiblings) {
			row.oncontextmenu = event => {
				event.preventDefault();
				this.itemMenu(item, event, undefined, source);
			};
		}
		this.rowGesture(row, label, item, source);
	}
	private goalReplaceButton(row: HTMLElement): void {
		iconButton(row, '更换今天特产基础产出事项', 'refresh-cw', () => { void this.changeParent(null); })
			.addClass('gvkit-arrange-goal-replace');
	}
	private rowGesture(row: HTMLElement, label: HTMLElement, item: ArrangeItem, source: RowSource): void {
		let suppressClickUntil = 0;
		row.addEventListener('click', event => {
			if (Date.now() < suppressClickUntil) { event.preventDefault(); event.stopImmediatePropagation(); return; }
			if(source !== 'parent-children'&&this.multi.size&&!this.multiPreview){
				event.preventDefault();event.stopImmediatePropagation();
				if(!this.busy){const ids=new Set(this.multi);if(ids.has(item.id))ids.delete(item.id);else ids.add(item.id);this.setMulti([...ids]);}
			}
		}, true);
		label.addEventListener('contextmenu', event => event.preventDefault());
		const start = (x: number, y: number, touch: boolean) => {
			const doc = row.ownerDocument, win = doc.defaultView ?? window;
			const parentSiblings = source === 'parent-children';
			const allowSwipe = !parentSiblings;
			this.cancelReorder?.();
			this.trace('drag.press', { scope: row.parentElement === this.list ? 'main' : 'children', touch, ownerIsMainDocument: doc === document });
			let dragging = false, moved = false, held = false, previewing = false;
			const inMulti=this.multi.size>0&&!this.multiPreview;
			let moves = 0;
			let target: HTMLElement | null = null;
			let after = false;
			let topDrop = false;
			let axis: 'left' | 'other' | null = null;
			let lastX = x, lastY = y;
			const pressedBounds = row.getBoundingClientRect();
			let preview: HTMLElement | null = null;
			const childList = source !== 'main';
			const dropRows = '.gvkit-arrange-row:not(.gvkit-arrange-daily-goal)' + (childList ? '' : ':not(.is-completed)');
			const canDrag = () => Boolean(row.parentElement && !this.busy && !inMulti && !item.pinned && (childList || !item.completedAt)
				&& !row.classList.contains('gvkit-arrange-daily-goal'));
			const beginDrag = () => {
				if (!canDrag()) return;
				// Keep the source in layout. A viewport preview cannot extend the
				// list's scroll range or drift when edge scrolling moves the source.
				preview = this.contentEl.cloneNode(false) as HTMLElement;
				preview.removeAttribute('id');
				preview.addClass('gvkit-arrange-drag-preview');
				preview.style.cssText = this.contentEl.style.cssText;
				Object.assign(preview.style, { position: 'fixed', left: `${pressedBounds.left}px`, top: `${pressedBounds.top}px`,
					width: `${pressedBounds.width}px`, height: `${pressedBounds.height}px`, overflow: 'visible',
					pointerEvents: 'none', zIndex: '1000', fontFamily: win.getComputedStyle(row).fontFamily });
				preview.setAttribute('aria-hidden', 'true'); preview.inert = true;
				const copy = row.cloneNode(true) as HTMLElement;
				copy.addClass('is-dragging'); copy.style.removeProperty('transform');
				preview.append(copy); doc.body.append(preview);
				dragging = true; row.addClass('is-dragging'); this.tips.start();
				this.trace('drag.begin');
				suppressClickUntil = Infinity;
			};
			const timer = win.setTimeout(() => {
				if(!moved&&!inMulti&&!this.busy){
					held=true;suppressClickUntil=Infinity;
					if(parentSiblings)beginDrag();
					else{previewing=true;this.multiFromChildren=row.parentElement!==this.list;this.setMulti([item.id],true);}
				}
			}, 380);
			const cleanup = () => {
				win.clearTimeout(timer);
				doc.removeEventListener('touchmove', touchMove); doc.removeEventListener('touchend', touchEnd);
				doc.removeEventListener('touchcancel', cancel); doc.removeEventListener('touchstart', extraTouch);
				doc.removeEventListener('pointermove', mouseMove); doc.removeEventListener('pointerup', mouseEnd);
				doc.removeEventListener('pointercancel', cancel); win.removeEventListener('blur', cancel);
				row.removeClass('is-dragging'); row.style.removeProperty('transform'); target?.removeClass('is-drop-target');
				preview?.remove(); preview = null;
				if (dragging || moved || held) suppressClickUntil = Date.now() + 500;
				if (this.cancelReorder === cancel) this.cancelReorder = null;
			};
			const cancel = (event?: Event) => { this.trace('drag.cancel', { cause: event?.type ?? 'repaint', moves }); if(previewing){previewing=false;this.setMulti([]);}cleanup(); };
			const move = (clientX: number, clientY: number, event: Event) => {
				if (++moves === 1) this.trace('drag.move', { dx: clientX - x, dy: clientY - y });
				lastX = clientX; lastY = clientY;
				const distance=Math.hypot(clientX-x,clientY-y);
				if(inMulti){if(distance>8)moved=true;return;}
				if(previewing&&distance>8){
					previewing=false;this.setMulti([]);moved=true;axis='other';beginDrag();
				}
				if (!dragging) {
					const dx = clientX - x, dy = clientY - y;
					if (Math.hypot(dx, dy) > 8) {
						moved = true; win.clearTimeout(timer);
						// Vertical mouse movement starts sorting; horizontal swipes and touch keep their behavior.
						if (!held && !touch && !Platform.isMobileApp && Math.abs(dy) > Math.abs(dx) / 1.5) beginDrag();
						axis ??= dx < -Math.abs(dy) * 1.5 ? 'left' : 'other';
					}
					if (!dragging && allowSwipe && axis === 'left' && this.store.state.swipeAction !== 'none') {
						event.preventDefault();
						row.style.transform = `translateX(${Math.max(-80, Math.min(0, dx))}px)`;
					}
					if (!dragging) return;
				}
				event.preventDefault();
				if (preview) preview.style.transform = `translate3d(${clientX - x}px, ${clientY - y}px, 0)`;
				updateDrop(clientX, clientY);
			};
			const updateDrop = (clientX: number, clientY: number) => {
				target?.removeClass('is-drop-target');
				const container = row.parentElement!;
				const scroller = row.closest<HTMLElement>('.gvkit-arrange-detail-scroll') ?? this.list;
				const bounds = scroller.getBoundingClientRect();
				const point = doc.elementFromPoint(clientX, clientY);
				const list = point?.closest('.gvkit-arrange-list, .gvkit-arrange-children');
				if ((list && list !== container) || (bounds.width && (clientX < bounds.left || clientX > bounds.right))) {
					target = null;
					topDrop = false;
					return;
				}
				// Short lists end at the last row; long lists end at the visible scroll edge.
				const first = container.querySelector<HTMLElement>(dropRows);
				const last = container.lastElementChild!.getBoundingClientRect();
				topDrop = Boolean(first && clientY <= Math.max(bounds.top, first.getBoundingClientRect().top));
				const bottomDrop = bounds.bottom > bounds.top && clientY >= Math.min(bounds.bottom, last.bottom);
				if (topDrop || bottomDrop) {
					const free = container.querySelectorAll<HTMLElement>(dropRows + ':not(.is-pinned):not(.is-dragging)');
					after = !topDrop;
					target = free[after ? free.length - 1 : 0] ?? null;
				} else {
					const hit = point?.closest<HTMLElement>('.gvkit-arrange-row');
					target = hit && hit !== row && hit.parentElement === container && (childList || !hit.classList.contains('is-completed')) ? hit : null;
					after = Boolean(target && clientY > target.getBoundingClientRect().top + target.getBoundingClientRect().height / 2);
				}
				target?.addClass('is-drop-target');
				if (target) target.dataset.dropAfter = String(after);
				if ((topDrop || bottomDrop) && target) {
					const rect = target.getBoundingClientRect();
					const line = after ? rect.bottom : rect.top;
					if (line < bounds.top || line >= bounds.bottom - 2) scroller.scrollTop += line - (after ? bounds.bottom - 2 : bounds.top);
				} else {
					if (clientY < bounds.top + 32) scroller.scrollTop -= 14;
					if (clientY > bounds.bottom - 32) scroller.scrollTop += 14;
				}
			};
			const end = (event: Event, point?: Touch | PointerEvent) => {
				if (point && (point.clientX !== lastX || point.clientY !== lastY)) {
					lastX = point.clientX; lastY = point.clientY;
					if (dragging) updateDrop(lastX, lastY);
				}
				const targetId = target?.dataset.id;
				const key = this.store.state.swipeAction;
				const swipe = allowSwipe && !inMulti && !held && !dragging && axis === 'left' && x - lastX >= 56 && x - lastX > Math.abs(lastY - y) * 1.5;
				if(previewing){previewing=false;this.multiPreview=false;this.input.blur();this.updateComposer();this.syncMulti();event.preventDefault();}
				if (dragging || swipe) event.preventDefault();
				this.trace('drag.release', { dragging, moves, target: Boolean(targetId), topDrop, swipe });
				cleanup();
				if (dragging && (topDrop || targetId)) void this.run(() => source === 'main'
					? this.store.move(item.id, topDrop ? undefined : targetId, after)
					: this.store.moveChild(item.parent!, item.id, topDrop ? undefined : targetId, after));
				else if (swipe && key !== 'none' && !this.busy) {
					this.tips.start();
					this.action(key, item, new win.MouseEvent('click', { clientX: lastX, clientY: lastY, view: win }), source);
				}
			};
			const extraTouch = (e: TouchEvent) => { if (e.touches.length !== 1) cancel(); };
			const touchMove = (e: TouchEvent) => {
				// Once the stationary hold owns this gesture, stop the nested list
				// from claiming its first move before the drag threshold is crossed.
				if (held && canDrag()) e.preventDefault();
				const p = e.touches[0]; if (p && e.touches.length === 1) move(p.clientX, p.clientY, e); else cancel();
			};
			const touchEnd = (e: TouchEvent) => end(e, e.changedTouches[0]);
			const mouseMove = (e: PointerEvent) => move(e.clientX, e.clientY, e);
			const mouseEnd = (e: PointerEvent) => end(e, e);
			if (touch) {
				doc.addEventListener('touchmove', touchMove, { passive: false });
				doc.addEventListener('touchend', touchEnd, { passive: false });
				doc.addEventListener('touchcancel', cancel); doc.addEventListener('touchstart', extraTouch);
			} else {
				doc.addEventListener('pointermove', mouseMove); doc.addEventListener('pointerup', mouseEnd); doc.addEventListener('pointercancel', cancel);
			}
			win.addEventListener('blur', cancel);
			this.cancelReorder = cancel;
		};
		const onBody = (target: EventTarget | null) => target === row || label.contains(target as Node);
		row.addEventListener('touchstart', event => {
			// New presses, including checkboxes/shortcuts, are not the old gesture's synthetic click.
			suppressClickUntil = 0;
			if (event.touches.length === 1 && onBody(event.target)) start(event.touches[0]!.clientX, event.touches[0]!.clientY, true);
		}, { passive: true });
		row.addEventListener('pointerdown', event => {
			suppressClickUntil = 0;
			if (event.pointerType !== 'touch' && event.button === 0 && onBody(event.target)) start(event.clientX, event.clientY, false);
		});
	}
	private widthGesture(divider: HTMLElement): void {
		if (Platform.isMobileApp) return;
		const apply = (ratio: number) => this.area.style.setProperty('--gvkit-arrange-detail-width', `${ratio * 100}%`);
		try {
			const ratio = this.app.loadLocalStorage(DETAIL_RATIO_KEY);
			if (typeof ratio === 'number' && ratio > 0 && ratio < 1) apply(ratio);
		} catch { /* Keep the default width when device storage is unavailable. */ }
		divider.onpointerdown = event => {
			if (event.button !== 0 || this.detail.hidden) return;
			event.preventDefault();
			this.cancelResize?.(); this.cancelReorder?.();
			divider.setPointerCapture(event.pointerId);
			divider.addClass('is-resizing');
			let moved = false;
			const move = (e: PointerEvent) => {
				if (e.pointerId !== event.pointerId) return;
				const bounds = this.area.getBoundingClientRect();
				if (!bounds.width) return;
				if (!moved) this.tips.start();
				moved = true;
				apply((bounds.right - e.clientX) / bounds.width);
				for (const pane of this.panes()) pane.updateSettings();
			};
			const end = () => {
				// Capture the rendered width after CSS limits, never the off-screen pointer.
				if (moved) {
					const ratio = this.detail.getBoundingClientRect().width / this.area.getBoundingClientRect().width;
					if (ratio > 0 && ratio < 1) {
						apply(ratio);
						try { this.app.saveLocalStorage(DETAIL_RATIO_KEY, ratio); }
						catch { new Notice('分屏比例未保存，请重新拖动'); }
					}
				}
				divider.removeEventListener('pointermove', move); divider.removeEventListener('pointerup', end);
				divider.removeEventListener('pointercancel', end); divider.removeEventListener('lostpointercapture', end);
				window.removeEventListener('blur', end);
				divider.removeClass('is-resizing');
				if (divider.hasPointerCapture(event.pointerId)) divider.releasePointerCapture(event.pointerId);
				this.cancelResize = null;
			};
			divider.addEventListener('pointermove', move); divider.addEventListener('pointerup', end);
			divider.addEventListener('pointercancel', end); divider.addEventListener('lostpointercapture', end);
			window.addEventListener('blur', end);
			this.cancelResize = end;
		};
	}
	private detailHeightGesture(divider: HTMLElement): void {
		divider.onpointerdown = event => {
			if (Platform.isMobileApp || event.button !== 0 || this.detail.hidden || !this.parentPane || !this.currentPane) return;
			event.preventDefault();
			this.cancelResize?.(); this.cancelReorder?.();
			divider.setPointerCapture(event.pointerId);
			divider.addClass('is-resizing');
			let moved = false;
			const move = (e: PointerEvent) => {
				if (e.pointerId !== event.pointerId || !this.parentPane || !this.currentPane) return;
				const available = this.detailPaneAvailableHeight();
				if (available <= 0) return;
				if (!moved) this.tips.start();
				moved = true;
				const top = this.parentPane.root.getBoundingClientRect().top;
				const minimum = Math.min(144, available / 2);
				const height = Math.max(minimum, Math.min(available - minimum, e.clientY - top));
				this.detailPaneRatio = height / available;
				this.applyDetailPaneRatio();
			};
			const end = () => {
				divider.removeEventListener('pointermove', move); divider.removeEventListener('pointerup', end);
				divider.removeEventListener('pointercancel', end); divider.removeEventListener('lostpointercapture', end);
				window.removeEventListener('blur', end);
				divider.removeClass('is-resizing');
				if (divider.hasPointerCapture(event.pointerId)) divider.releasePointerCapture(event.pointerId);
				this.cancelResize = null;
			};
			divider.addEventListener('pointermove', move); divider.addEventListener('pointerup', end);
			divider.addEventListener('pointercancel', end); divider.addEventListener('lostpointercapture', end);
			window.addEventListener('blur', end);
			this.cancelResize = end;
		};
	}
	private detailPaneAvailableHeight(): number {
		return this.detail.clientHeight - this.detailGrip.getBoundingClientRect().height
			- this.detailSplitter.getBoundingClientRect().height;
	}
	private applyDetailPaneRatio(): void {
		if (Platform.isMobileApp || this.detail.hidden || !this.parentPane || !this.currentPane) return;
		const available = this.detailPaneAvailableHeight();
		if (available <= 0) return;
		const minimum = Math.min(144, available / 2);
		const height = Math.max(minimum, Math.min(available - minimum, available * this.detailPaneRatio));
		this.detail.style.setProperty('--gvkit-arrange-parent-height', `${height}px`);
	}
	private actionLabel(key: RowAction, item: ArrangeItem, childScope = false): string {
		if (!childScope && item.parent && key === 'top') return '主列表置顶';
		if (!childScope && item.parent && key === 'pin') return '钉住主列表位置';
		return actions[key].title;
	}
	private actionAvailable(key: RowAction, item: ArrangeItem): boolean {
		if (key === 'parent') return Boolean(item.parent && this.store.items.some(parent => parent.id === item.parent));
		if (key === 'top') return !item.completedAt;
		if (key === 'pin' || key === 'developmentCompleted' || key === 'specialReminder') return !item.completedAt;
		return true;
	}
	private action(key: RowAction, item: ArrangeItem, event: MouseEvent, source: RowSource = 'main', pane?: DetailPane): void {
		if(this.multi.size){if(this.busy)return;this.setMulti([]);}
		if (!this.store.items.some(value => value.id === item.id)) return;
		if (!this.actionAvailable(key, item)) return;
		const fromChildren = source !== 'main', parentSiblings = source === 'parent-children';
		const parentScope = item.parent && (fromChildren || pane) ? item.parent : null;
		if (key === 'parent' && item.parent) {
			if (parentSiblings || pane) { void this.select(item.parent); return; }
			void this.select(item.parent).then(() => {
				const row = this.currentPane?.children.querySelector<HTMLElement>(`[data-id="${item.id}"]`);
				row?.scrollIntoView({ block: 'nearest' }); row?.addClass('is-located');
			});
		} else if (key === 'date') this.dateMenu(item, event, pane ?? this.paneForItem(item.id));
		else if (key === 'top') void this.runWithPaneSave(pane ?? this.paneForItem(item.id), () => parentScope
			? this.store.topChild(parentScope, item.id) : this.store.top(item.id)).then(ok => {
			if (ok) {
				const container = fromChildren ? (source === 'parent-children' ? this.parentPane?.children : this.currentPane?.children)
					: parentScope ? (this.parentPane?.itemId === parentScope ? this.parentPane.children : undefined) : this.list;
				this.reveal(item.id, container);
				if (parentScope && !container) new Notice('已置顶');
			}
		});
		else if (key === 'specialReminder') void this.runWithPaneSave(pane ?? this.paneForItem(item.id), () => this.store.toggleSpecialReminder(item.id)).then(ok => { if (ok) new Notice(this.store.items.find(value => value.id === item.id)?.specialReminderAt ? '已开启特别提醒' : '已关闭特别提醒'); });
		else if (key === 'pin') void this.runWithPaneSave(pane ?? this.paneForItem(item.id), () => parentScope
			? this.store.togglePinChild(parentScope, item.id) : this.store.togglePin(item.id));
		else if (key === 'developmentCompleted') void this.runWithPaneSave(pane ?? this.paneForItem(item.id), () => this.store.toggleDevelopmentCompleted(item.id));
		else if (key === 'developmentProject') void this.runWithPaneSave(pane ?? this.paneForItem(item.id), () => this.store.toggleDevelopmentProject(item.id));
		else if (key === 'changeParent') void this.changeParent(item.id, undefined, pane);
		else if (key === 'copy') void this.copyItem(item, false, pane);
		else if (key === 'archive') void this.archiveItem(item);
	}
	private chooseExecution(item: ArrangeItem) {
		if (this.closed || this.picker) return;
		this.picker = executionPicker(this.app, item, () => this.store.items.find(i => i.id === item.id),
			state => this.talk?.executionChanged(item, state), () => { this.picker = undefined; });
	}
	private delegate(item: ArrangeItem, _event: MouseEvent, pane = this.paneForItem(item.id)): void {
		const enable = !(item.aiDelegated || item.aiInherited);
		const input = pane ? { title: pane.title.value, body: pane.body.value } : noteBase(item);
		void this.run(async () => {
			if (pane && !(await pane.saveForDelegation(enable))) return;
			await this.store.setDelegation(item.id, enable, false, input);
		});
	}
	private async runWithPaneSave(pane: DetailPane | null | undefined, action: () => Promise<unknown>): Promise<boolean> {
		if (pane && !(await pane.save())) return false;
		return this.run(action);
	}
	private async archiveItem(item: ArrangeItem): Promise<void> {
		const targetCurrent = this.selected === item.id ? null : this.selected;
		const targetParent = this.parentPane?.itemId === item.id ? null : this.expectedParentId(targetCurrent);
		if (!(await this.preflightPaneTransition(targetCurrent, targetParent))) return;
		await this.run(async () => {
			await this.store.archive(item.id);
			if (this.selected === item.id) this.selected = null;
		});
	}
	private async copyItem(item: ArrangeItem, includeBody = false, pane = this.paneForItem(item.id)): Promise<void> {
		const title = plainArrangeTitle(pane?.title.value ?? item.title);
		const feedback = paneNote(item).feedback;
		const body = pane ? pane.body.value + (feedback ? '\n\n' + feedback : '') : item.body;
		try {
			await navigator.clipboard.writeText(includeBody ? `${title}\n\n${body}` : title);
			new Notice(includeBody ? '已复制标题及附注' : '已复制标题');
		} catch { new Notice('复制出错，请重试'); }
	}
	private reveal(id: string, parent = this.selected ? this.currentPane?.children : this.list): void {
		parent?.querySelector<HTMLElement>(`[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
	}
	private itemMenu(item: ArrangeItem, event: MouseEvent, pane?: DetailPane, source: RowSource = 'main'): void {
		const modal = new Modal(this.app);
		modal.contentEl.addEventListener('click', event => this.tips.interaction(event), true);
		modal.contentEl.addEventListener('input', event => this.tips.interaction(event), true);
		modal.contentEl.addEventListener('change', event => this.tips.interaction(event), true);
		modal.setTitle('事项操作');
		modal.contentEl.addClass('gvkit-arrange-item-menu');
		const headings = modal.contentEl.createDiv('gvkit-arrange-menu-headings');
		headings.createSpan({ text: '列表' }); headings.createSpan({ text: '详情' });
		const entry = (title: string, icon: string, action: () => void) => {
			const row = modal.contentEl.createDiv('gvkit-arrange-menu-row');
			const button = row.createEl('button', { cls: 'gvkit-arrange-menu-action' });
			setIcon(button.createSpan(), icon);
			button.createSpan({ text: title });
			button.onclick = () => { modal.close(); action(); };
			return row;
		};
		if (!pane && !item.occurrenceOf && !item.completedAt && (item.aiDelegated || item.aiInherited || item.developmentCompleted))
			entry(item.aiDelegated || item.aiInherited ? '取消交办' : '交办给 AI', 'bot', () => this.delegate(item, event));
		for (const key of ARRANGE_ACTIONS) {
			const scoped = source !== 'main' || Boolean(pane);
			const title = key === 'pin' && item.pinned ? (item.parent && !scoped ? '取消主列表钉住' : '取消钉住')
				: key === 'specialReminder' ? (item.specialReminderAt ? '关闭特别提醒' : '开启特别提醒')
				: key === 'developmentCompleted' && item.developmentCompleted ? '取消AI已执行'
				: key === 'developmentProject' && item.developmentProject ? '取消开发工程' : this.actionLabel(key, item, scoped);
			const row = entry(title, actions[key].icon, () => this.action(key, item, event, source, pane));
			if (pane && key === 'copy') entry('复制事项链接', 'link', async () => {
				const title = plainArrangeTitle(pane.title.value).trim() || item.title;
				try {
					await navigator.clipboard.writeText(arrangeItemLink(item.occurrenceId ?? item.id, title));
					new Notice('已复制事项链接');
				} catch { new Notice('复制出错，请重试'); }
			});
			if (key === 'specialReminder') {
				const button = row.querySelector<HTMLButtonElement>('.gvkit-arrange-menu-action')!;
				button.setAttribute('aria-pressed', String(Boolean(item.specialReminderAt)));
				button.toggleClass('is-active', Boolean(item.specialReminderAt));
			}
			if (key === 'developmentCompleted' || key === 'developmentProject') {
				const button = row.querySelector<HTMLButtonElement>('.gvkit-arrange-menu-action')!;
				button.setAttribute('aria-pressed', String(Boolean(item[key])));
				button.toggleClass('is-active', Boolean(item[key]));
			}
			row.querySelector<HTMLButtonElement>('.gvkit-arrange-menu-action')!.disabled = !this.actionAvailable(key, item);
			for (const [setting, name] of [['rowActions', '列表'], ['detailActions', '详情']] as const) {
				const toggle = row.createEl('button', { cls: 'gvkit-arrange-menu-toggle', attr: { role: 'checkbox', 'aria-label': `${name}显示${actions[key].title}` } });
				const paint = () => {
					const checked = this.store.state[setting].includes(key);
					toggle.setAttribute('aria-checked', String(checked)); setIcon(toggle, checked ? 'square-check' : 'square');
				};
				paint();
				toggle.onclick = async () => {
					if (toggle.disabled) return;
					toggle.disabled = true;
					await this.run(() => {
						const values = this.store.state[setting];
						return this.store.configure({ [setting]: values.includes(key) ? values.filter(value => value !== key) : [...values, key] });
					});
					for (const current of this.panes()) current.paintActions();
					paint(); toggle.disabled = false;
				};
			}
		}
		if (pane && this.openCollab && (!item.occurrenceOf || item.occurrenceOf === item.id)) {
			entry('协作板', 'share-2', () => { void this.openItemCollab(pane, item); });
		}
		if (pane && this.openSheet && (!item.occurrenceOf || item.occurrenceOf === item.id)) {
			entry('发布到钉钉文档表格', 'table', () => { void this.openItemSheet(pane, item); });
        }
		if (pane && this.openDocument && isItemDocumentEligible(item)) {
			entry('发布到外置信息库', 'file-text', () => { void this.openItemDocument(pane, item); });
		}
        modal.open();
    }
	private async openItemDocument(pane: DetailPane, item: ArrangeItem): Promise<void> {
		if (!(await pane.saveForPublish())) return;
		const current = () => this.panes().includes(pane) && pane.itemId === item.id && this.leaf.view === this
			&& this.store.items.some(value => value.id === item.id);
		if (current()) this.openDocument?.({ root: item.id, current,
			published: async () => { this.paintLists(); await this.refreshPanes(); } });
	}
	private async openItemSheet(pane: DetailPane, item: ArrangeItem): Promise<void> {
		if (!(await pane.saveForPublish())) return;
		const current = () => this.panes().includes(pane) && pane.itemId === item.id && this.leaf.view === this && this.app.workspace.activeLeaf === this.leaf
            && this.store.items.some(r => r.id === item.id && r.path === item.path);
        if (current()) this.openSheet?.({ root:item.id, current });
    }
	private async openItemCollab(pane: DetailPane, item: ArrangeItem): Promise<void> {
		if (!(await pane.saveForPublish())) return;
		if (!this.panes().includes(pane) || pane.itemId !== item.id || this.leaf.view !== this) return;
		const current = this.store.items.find(value => value.id === item.id);
		const file = current && this.app.vault.getFileByPath(current.path);
		if (!file || !current) { new Notice('事项原件暂不可用，请重新打开事项。'); return; }
		this.openCollab?.({
			file,
			expectedGvid: current.id,
			isCurrent: () => this.panes().includes(pane) && pane.itemId === current.id && this.leaf.view === this
				&& this.store.items.some(value => value.id === current.id && value.path === file.path),
		});
	}
	private dateMenu(item: ArrangeItem, event: MouseEvent, pane?: DetailPane | null): void {
		this.chooseDate(item.date, date => this.runWithPaneSave(pane, () => this.store.setDate(item.id, date)), event,
			item.completedAt ? undefined : {rule:item.repeat ?? null, save:(rule,date)=>this.runWithPaneSave(pane,()=>this.store.setRepeat(item.id,rule,date))}, {kind:'item',id:item.id});
	}
	private chooseDate(current: string | null, save: (date: string | null) => Promise<boolean>, _event: MouseEvent, repeat?: {rule:RepeatRule | null; save:(rule:RepeatRule | null,date:string|null)=>Promise<boolean>}, role?: {kind:'composer'|'item';id?:string}): void {
		const picker = new ArrangeDatePicker(this.app, current, todayFacts(this.store.items, this.store.state).day, save, repeat, event => this.tips.interaction(event), undefined, () => { if(this.datePicker?.modal===picker) this.datePicker=null; });
		if (role) this.datePicker = {modal:picker,...role};
		picker.open();
	}

	private closeTalk() {
		if (this.dismissKeyboard?.parentElement === this.detail) this.input.before(this.dismissKeyboard);
		this.talk?.destroy();
		this.talk = undefined;
	}
	private openTalk(id: string, focus?: string) {
		this.closeTalk();
		const pane = this.paneForItem(id);
		if (!pane || this.closed || !this.store.items.some(item => item.id === id)) return;
		this.talk = new ArrangeTalk(this.area, this.app, this.store, id, () => this.closeTalk(), async action => {
			if (this.busy) { new Notice('正在保存，请稍候'); return false; }
			if (!(await pane.saveForDelegation(true)) || this.paneForItem(id) !== pane) {
				new Notice('请先核对事项编辑内容'); return false;
			}
			return this.run(action);
		}, focus);
		// Tablet split view keeps the note editable but hides the entire composer.
		if (Platform.isTablet && this.dismissKeyboard) this.detail.append(this.dismissKeyboard);
	}
	openItemLink(id: string, message?: string, instance?: string): void {
		const target = this.store.items.find(item => message
			? (item.occurrenceOf ?? item.id) === id && (item.occurrenceId ?? item.repeatInstance) === instance
			: item.id === id || item.occurrenceId === id);
		if (!target) { new Notice('未找到该事项，请检查链接或同步后重试'); return; }
		void this.select(target.id, true).then(() => {
			if (message && this.selected === target.id) this.openTalk(target.id, message);
		});
	}
	private bindDetailHistory(header: HTMLElement): void {
		const nav = header.querySelector('.view-header-nav-buttons');
		const arrow = (direction: 'left' | 'right', label: string) => {
			if (!Platform.isMobileApp) return nav?.querySelector('.lucide-arrow-' + direction)?.closest('button');
			const button = header.createEl('button', { attr: { type: 'button', 'aria-label': label } });
			setIcon(button, 'arrow-' + direction);
			return button;
		};
		const back = arrow('left', '返回上一事项');
		const forward = arrow('right', '前进到下一事项');
		if (!back || !forward) return;

		// Keep only this view's opened details, independent of Obsidian's file history.
		const ids: string[] = [];
		let cursor = -1;
		const target = (step: number) => {
			if (this.choosingParent) return -1;
			for (let i = cursor + step; i >= 0 && i < ids.length; i += step) {
				if (ids[i] !== this.selected && this.store.items.some(item => item.id === ids[i])) return i;
			}
			return -1;
		};
		const update = () => {
			back.ariaDisabled = String(target(-1) < 0);
			forward.ariaDisabled = String(target(1) < 0);
		};
		this.syncDetailHistory = index => {
			const id = this.currentPane?.itemId;
			if (id && index !== undefined) cursor = index;
			else if (id && id !== ids[cursor]) {
				ids.length = cursor + 1;
				cursor = ids.push(id) - 1;
			}
			update();
		};
		for (const [button, step] of [[back, -1], [forward, 1]] as const) {
			this.registerDomEvent(button, 'click', event => {
				event.preventDefault();
				event.stopImmediatePropagation();
				const index = target(step), id = ids[index];
				if (id) void this.select(id, true, index);
			}, true);
		}
		if (!Platform.isMobileApp) this.registerEvent((this.leaf as Events).on('history-change', update));
		update();
	}
	private async select(id: string | null, fromCurrentChildren = false, historyIndex?: number): Promise<void> {
		if (this.choosingParent || this.busy && this.multi.size > 0) return;
		if(this.multi.size)this.setMulti([]);
		const targetParent = this.expectedParentId(id);
		if (!(await this.preflightPaneTransition(id, targetParent))) return;
		this.selected = id;
		this.paintLists(); await this.refreshPanes(historyIndex);
		if (fromCurrentChildren && !Platform.isMobileApp && id) this.reveal(id, this.list);
	}
	private async toggleComplete(id: string, rect?: DOMRect, pane?: DetailPane): Promise<void> {
		if(this.multi.size&&!this.busy)this.setMulti([]);
		if (this.busy) return;
		if (!this.store.items.find(item => item.id === id)?.completedAt) this.feedback.prepare();
		const beforeItem = this.store.items.find(item => item.id === id);
		if (beforeItem && (beforeItem.repeat || beforeItem.occurrenceId || beforeItem.repeatInstance)) {
			if (!(await this.saveAllPanes())) return;
		} else if ((pane ?? this.paneForItem(id)) && !(await (pane ?? this.paneForItem(id))!.save())) return;
		await this.run(async () => {
			const item = this.store.items.find(item => item.id === id);
			if (item) {
				const done = !item.completedAt;
				const before = this.rewardsView?.levels() ?? [];
				const beforeIds=new Set(this.store.rewards.map(record=>record.id));
				const changed = await this.store.complete(id, done);
				if (changed && done && !this.closed) {
     this.feedback.play(this.store.state.completionSound);
     const awards = this.store.rewards.filter(record => record.id === id || !beforeIds.has(record.id));
     const award=awards[awards.length-1];
     if (award) this.rewardsView?.celebrate(award.points, before, rect);
     const next=this.store.items.find(value=>value.id===id && !value.completedAt);
     if (next && (item.repeat || next.reopened)) {this.repeatNotice?.hide();this.repeatNotice=new Notice(`本次已完成，${next.reopened ? '待重新完成' : '下次'}${next.date ? ' '+relativeDate(next.date,this.today,true) : ''}`);}
    }
			}
		});
	}
	private paneHost(): DetailPaneHost {
		return {
			app: this.app, component: this, store: this.store, today: () => this.today,
			item: id => this.store.items.find(item => item.id === id),
			parent: item => item.parent ? this.store.items.find(parent => parent.id === item.parent) : undefined,
			children: id => this.directChildren(id),
			row: (parent, item, source) => this.row(parent, item, source),
			select: id => { void this.select(id); },
			openItemLink: (id, message, instance) => this.openItemLink(id, message, instance),
			talk: id => this.openTalk(id),
			chooseExecution: item => this.chooseExecution(item),
			delegate: (pane, item, event) => this.delegate(item, event, pane),
			action: (pane, key, item, event) => this.action(key, item, event, 'main', pane),
			menu: (pane, item, event) => this.itemMenu(item, event, pane),
			complete: (pane, item, rect) => { void this.toggleComplete(item.id, rect, pane); },
			reward: (pane, item, points) => { void this.setPaneReward(pane, item, points); },
			copy: (pane, item, includeBody) => { void this.copyItem(item, includeBody, pane); },
			fitCaret: () => this.fitDetailCaret(),
			pull: pane => this.contentPullGesture(pane),
		};
	}
	private paneForItem(id: string): DetailPane | null {
		return this.panes().find(pane => pane.itemId === id) ?? null;
	}
	private expectedParentId(currentId: string | null, overrideParent?: string | null): string | null {
		if (Platform.isMobileApp || !this.store.state.showParentDetailPane || !currentId) return null;
		const current = this.store.items.find(item => item.id === currentId);
		const parentId = overrideParent === undefined ? current?.parent ?? null : overrideParent;
		return parentId && this.store.items.some(item => item.id === parentId) ? parentId : null;
	}
	private async saveAllPanes(): Promise<boolean> {
		return (await Promise.all(this.panes().map(pane => pane.save()))).every(Boolean);
	}
	private captureAllPanes(): { current?: DetailPaneSnapshot; parent?: DetailPaneSnapshot } {
		return { current: this.currentPane?.capture(), parent: this.parentPane?.capture() };
	}
	private restoreAllPanes(snapshots: { current?: DetailPaneSnapshot; parent?: DetailPaneSnapshot }, resume = true): void {
		if (snapshots.parent) this.parentPane?.restore(snapshots.parent, resume);
		if (snapshots.current) this.currentPane?.restore(snapshots.current, resume);
	}
	private destroyPanes(): void {
		this.parentPane?.destroy(); this.parentPane = null;
		this.currentPane?.destroy(); this.currentPane = null;
	}
	private async preflightPaneTransition(targetCurrentId: string | null, targetParentId: string | null): Promise<boolean> {
		const leaving = [
			this.parentPane && this.parentPane.itemId !== targetParentId ? this.parentPane : null,
			this.currentPane && this.currentPane.itemId !== targetCurrentId ? this.currentPane : null,
		].filter((pane): pane is DetailPane => Boolean(pane));
		return (await Promise.all(leaving.map(pane => pane.save()))).every(Boolean);
	}
	private async refreshPanes(historyIndex?: number): Promise<boolean> {
		const opened: DetailPane[] = [];
		const selected = this.selected;
		let current = this.store.items.find(item => item.id === selected);
		const currentId = current?.id ?? null;
		const parentId = this.expectedParentId(currentId);
		if (this.currentPane && this.currentPane.itemId !== currentId || this.parentPane && this.parentPane.itemId !== parentId) {
			if (!(await this.preflightPaneTransition(currentId, parentId))) return false;
			if (this.closed || this.selected !== selected) return false;
			current = this.store.items.find(item => item.id === currentId);
		}
		if (Boolean(this.choosingParent) || !currentId || (this.currentPane?.itemId ?? null) !== currentId
			|| (this.parentPane?.itemId ?? null) !== parentId) this.cancelResize?.();
		if (this.currentPane && this.currentPane.itemId !== currentId) {
			if (this.dismissKeyboard && this.contentEl.ownerDocument.activeElement !== this.input) this.dismissKeyboard.hidden = true;
			this.currentPane.destroy(); this.currentPane = null;
		}
		if (this.parentPane && this.parentPane.itemId !== parentId) { this.parentPane.destroy(); this.parentPane = null; }
		if (!current) {
			this.selected = null;
			this.full = false;
			this.detail.style.height = '';
			this.detail.style.maxHeight = '';
		}
		const parent = parentId ? this.store.items.find(item => item.id === parentId) : undefined;
		const host = this.paneHost();
		if (parent) {
			if (!this.parentPane) { this.parentPane = new DetailPane(this.detail, this.detailSplitter, parent, 'parent', host); opened.push(this.parentPane); }
			else this.parentPane.refresh(parent);
		}
		if (current) {
			if (!this.currentPane) { this.currentPane = new DetailPane(this.detail, null, current, 'current', host); opened.push(this.currentPane); }
			else this.currentPane.refresh(current);
		}
		this.detail.toggleClass('has-parent-pane', Boolean(this.parentPane));
		this.detail.hidden = Boolean(this.choosingParent) || !this.currentPane;
		if (this.talk && (this.detail.hidden || !this.paneForItem(this.talk.itemId))) this.closeTalk();
		else this.talk?.update();
		this.detail.toggleClass('is-full', this.full);
		this.applyDetailPaneRatio();
		if (!this.detail.hidden) for (const pane of opened) pane.revealLatestChild();
		this.syncNoteSearch();
		this.updateComposer();
		this.syncDetailHistory?.(typeof historyIndex === 'number' ? historyIndex : undefined);
		return true;
	}
	private async setPaneReward(pane: DetailPane, item: ArrangeItem, points: number): Promise<void> {
		if (!(await pane.save())) return;
		await this.run(async () => {
			const current = this.store.items.find(value => value.id === item.id);
			await this.store.setReward(item.id, rewardValue(current?.rewardPoints) === points ? 0 : points);
		});
	}
	private contentPullGesture(pane: DetailPane): void {
		const scroller = pane.scroll;
		let start: { x: number; y: number; time: number; canClose: boolean; row: boolean } | null = null;
		let lift: { initial: number; available: number; previous: string; height: number } | null = null;
		let distance = 0, suppressClickUntil = 0;
		const editing = () => pane.composing || Boolean(window.getSelection()?.toString())
			|| Boolean(document.activeElement?.matches('input, textarea, [contenteditable="true"]'));
		const reset = () => {
			if (lift) this.detail.style.height = lift.previous;
			lift = null; start = null; distance = 0; this.detail.style.removeProperty('transform');
		};
		scroller.addEventListener('click', event => {
			if (Date.now() < suppressClickUntil) { event.preventDefault(); event.stopImmediatePropagation(); }
		}, true);
		scroller.addEventListener('touchstart', event => {
			reset(); suppressClickUntil = 0;
			if (!Platform.isMobileApp || this.busy || editing() || event.touches.length !== 1) return;
			const target = event.target as HTMLElement;
			const row = Boolean(target.closest('.gvkit-arrange-row'));
			const canClose = this.store.state.pullDownClose && scroller.scrollTop >= 0 && scroller.scrollTop <= 1
				&& !row && !target.closest('input, textarea, button, a, [contenteditable]');
			const p = event.touches[0]!;
			start = { x: p.clientX, y: p.clientY, time: Date.now(), canClose, row };
		}, { passive: true });
		scroller.addEventListener('touchmove', event => {
			if (!start) return;
			if (event.touches.length !== 1 || editing() || this.busy) { reset(); return; }
			const p = event.touches[0]!, dx = p.clientX - start.x, dy = p.clientY - start.y;
			const elapsed = Date.now() - start.time;
			if (!lift && !distance && dy < 0 && !this.full) {
				if (Math.abs(dx) >= -dy || (start.row && elapsed >= 380) || !event.cancelable) { reset(); return; }
				const available = this.area.getBoundingClientRect().height;
				const initial = this.detail.getBoundingClientRect().height;
				if (initial >= available || initial <= 0) { reset(); return; }
				// Claim the first vertical move before native scrolling starts.
				event.preventDefault();
				if (dy >= -8) return;
				lift = { initial, available, height: initial, previous: this.detail.style.height };
				this.tips.start();
			}
			if (lift) {
				event.preventDefault();
				lift.height = Math.min(lift.available, lift.initial + Math.max(0, -dy));
				this.detail.style.height = `${lift.height}px`;
				return;
			}
			if (!start.canClose || !this.store.state.pullDownClose || scroller.scrollTop > 1
				|| elapsed > 900 || dy < -8 || Math.abs(dx) > Math.max(8, dy / 1.5)) { reset(); return; }
			distance = Math.max(0, dy);
			if (distance > 8) {
				event.preventDefault(); suppressClickUntil = Date.now() + 500;
				this.detail.style.transform = `translateY(${Math.min(120, distance)}px)`;
			}
		}, { passive: false });
		scroller.addEventListener('touchend', event => {
			if (lift) {
				event.preventDefault(); suppressClickUntil = Date.now() + 500;
				this.finishPanelHeight(lift.height, lift.available);
				lift = null; reset(); return;
			}
			const p = event.changedTouches[0];
			const close = start && p && distance >= 72 && p.clientY - start.y >= 72
				&& Math.abs(p.clientX - start.x) < (p.clientY - start.y) / 1.5
				&& this.store.state.pullDownClose && !editing() && !this.busy;
			if (distance > 8) { event.preventDefault(); suppressClickUntil = Date.now() + 500; }
			reset();
			if (close) { this.tips.start(); void this.select(null); }
		}, { passive: false });
		scroller.addEventListener('touchcancel', reset);
	}
	private finishPanelHeight(height: number, available: number): void {
		this.full = height / available * 100 >= this.store.state.fullscreenThreshold;
		this.detail.toggleClass('is-full', this.full);
		if (this.full) this.detail.style.height = '100%';
	}
	private panelGesture(grip: HTMLElement): void {
		grip.onpointerdown = event => {
			if (!Platform.isMobileApp || event.isPrimary === false || event.button > 0) return;
			const available = this.area.getBoundingClientRect().height;
			if (available <= 0) return;
			event.preventDefault(); grip.setPointerCapture(event.pointerId);
			const startY = event.clientY, startHeight = this.detail.getBoundingClientRect().height;
			const previous = { height: this.detail.style.height, maxHeight: this.detail.style.maxHeight, full: this.full };
			const restore = () => { this.detail.style.height = previous.height; this.detail.style.maxHeight = previous.maxHeight;
				this.full = previous.full; this.detail.toggleClass('is-full', this.full); };
			let height = startHeight;
			let moved = false;
			this.detail.style.maxHeight = '100%';
			const move = (e: PointerEvent) => {
				if (e.pointerId !== event.pointerId) return;
				if (!moved) this.tips.start();
				moved = true;
				height = Math.min(available, Math.max(0, startHeight + startY - e.clientY));
				this.detail.style.height = `${height}px`;
			};
			const end = (e: PointerEvent) => {
				if (e.pointerId !== event.pointerId) return;
				grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', end); grip.removeEventListener('pointercancel', end);
				if (e.type === 'pointercancel' || !moved) { restore(); return; }
				if (height / available * 100 <= this.store.state.closeThreshold) {
					void this.select(null).then(() => { if (this.selected) restore(); });
					return;
				}
				this.finishPanelHeight(height, available);
			};
			grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
		};
	}
	private async changeParent(id: string | null, targets?: ArrangeBatchTarget[], pane?: DetailPane): Promise<void> {
		if (this.busy || this.choosingParent) return;
		if (!targets && this.multi.size) this.setMulti([]);
		const editing = pane ?? (id ? this.paneForItem(id) : null);
		if (editing && !(await editing.save())) return;
		const item = this.store.items.find(item => item.id === id);
		if (id !== null && !item) return;
		this.choosingParent = { id, targets, scroll: this.list.scrollTop, paneScrolls: this.captureAllPanes(),
			searchOpen: this.searchOpen, query: this.searchInput.value, searchScroll: this.searchScroll };
		this.syncDetailHistory?.();
		this.cancelReorder?.();
		this.searchOpen = false; this.searchInput.value = ''; this.syncSearch();
		this.parentError.textContent = ''; this.parentError.hidden = true; this.parentBar.hidden = false;
		this.parentBar.querySelector('span')!.textContent = targets ? `为${targets.length}项选择上级` : id === null ? '请选择今天特产基础产出事项' : '选择上一级事项';
		this.parentBar.querySelector('button')!.hidden = id === null;
		this.parentBar.toggleClass('gvkit-arrange-goal-picker', id === null);
		this.closeTalk(); this.detail.hidden = true; this.updateComposer(); this.paintLists(); this.list.scrollTop = 0;
	}
	private async chooseParent(parent: string | null): Promise<void> {
		const choice = this.choosingParent;
		if (!choice || this.busy) return;
		if (choice.targets) {
			const targetParent = this.store.items.find(item => item.id === parent)?.occurrenceOf ?? parent;
			if (choice.targets.some(item => !validParent(this.store.items, item.id, targetParent))) { new Notice('不能将自己或自己的下级设为上级'); return; }
			if (await this.performBatch(choice.targets, {kind:'parent', value:parent})) await this.finishParentChoice();
			return;
		}
		if (choice.id !== null && parent && !validParent(this.store.items, choice.id, parent)) {
			new Notice(parent === choice.id ? '不能选择自己作为上级' : '不能选择自己的下级事项作为上级', 2500);
			return;
		}
		this.busy = true;
		this.parentError.textContent = '';
		this.parentError.hidden = true;
		try {
			if (choice.id === null) {
				if (!parent) return;
				await this.store.setDailyGoal(parent);
			} else {
				const targetParent = this.store.items.find(item => item.id === parent)?.occurrenceOf ?? parent;
				if (choice.id === this.selected) {
					if (!(await this.preflightPaneTransition(this.selected, this.expectedParentId(this.selected, targetParent)))) return;
				} else {
					const editing = this.paneForItem(choice.id);
					if (editing && !(await editing.save())) return;
				}
				await this.store.setParent(choice.id, parent);
			}
			this.busy = false;
			await this.finishParentChoice();
		} catch (error) {
			this.parentError.textContent = error instanceof Error ? error.message : '保存出错，请重试';
			this.parentError.hidden = false;
		} finally { this.busy = false; this.updateComposer(); }
	}
	private async finishParentChoice(): Promise<void> {
		const choice = this.choosingParent;
		if (!choice || this.busy) return;
		this.choosingParent = null;
		this.searchInput.blur();
		this.searchOpen = choice.searchOpen; this.searchInput.value = choice.query; this.searchScroll = choice.searchScroll;
		this.syncSearch(); this.parentBar.hidden = true; this.parentError.hidden = true; this.updateComposer();
		this.paintLists(); await this.refreshPanes(); this.list.scrollTop = choice.scroll;
		this.restoreAllPanes(choice.paneScrolls, false);
	}
	private showCreateTip(text: string, error = false): void {
		if (this.createTipTimer !== null) window.clearTimeout(this.createTipTimer);
		this.createTip.textContent = text;
		this.createTip.hidden = !text;
		this.createTip.toggleClass('is-error', error);
		this.createTipTimer = text && !error ? window.setTimeout(() => { this.createTip.hidden = true; this.createTipTimer = null; }, 6000) : null;
	}
	private composerDraft(): ArrangeComposerDraft {
		return { text: this.input.value, date: this.draftDate,
			repeat: this.draftRepeat ? JSON.parse(JSON.stringify(this.draftRepeat)) as RepeatRule : null };
	}
	private sameDraft(value: ArrangeComposerDraft): boolean {
		return this.input.value === value.text && this.draftDate === value.date
			&& JSON.stringify(this.draftRepeat) === JSON.stringify(value.repeat);
	}
	private scheduleDraftSave(): void {
		if (!this.drafts) return;
		if (this.draftSaveTimer !== null) window.clearTimeout(this.draftSaveTimer);
		this.draftSaveTimer = window.setTimeout(() => { this.draftSaveTimer = null; void this.persistDraft(); }, 180);
	}
	private async persistDraft(value: ArrangeComposerDraft | null = this.composerDraft()): Promise<boolean> {
		if (this.draftSaveTimer !== null) { window.clearTimeout(this.draftSaveTimer); this.draftSaveTimer = null; }
		if (!this.drafts) return true;
		try { await this.drafts.save(value); return true; }
		catch {
			if (!this.closed) this.showCreateTip('草稿未能保存到本机，请保持输入并重试', true);
			return false;
		}
	}
	private async restoreDraft(): Promise<void> {
		if (!this.drafts) return;
		try {
			const draft = await this.drafts.load();
			if (!draft) return;
			this.input.value = draft.text; this.draftDate = draft.date; this.draftRepeat = draft.repeat;
			this.updateComposer();
		} catch { this.showCreateTip('本机草稿暂未恢复，请重新打开安排', true); }
	}
	private async initialize(): Promise<void> {
		if (this.busy) return;
		const initialized = await this.run(() => this.store.initialize());
		if (initialized) new Notice('自御系统初始化完成，可以开始记录事项');
	}
	private async create(delegate = false): Promise<void> {
		if (this.choosingParent || this.busy || this.creating || this.multi.size || this.composerComposing) return;
		this.creating = true;
		this.updateComposer();
		try { await this.createFromDraft(delegate); }
		finally { this.creating = false; this.updateComposer(); }
	}
	private async createFromDraft(delegate: boolean): Promise<void> {
		const draft = this.input.value;
		if (!draft.trim()) return;
		const draftSnapshot = this.composerDraft();
		const parent = this.selected;
		const parentItem = this.store.items.find(item => item.id === parent);
		const parentSeries=parentItem?.occurrenceOf ?? parent;
		if (!(await this.persistDraft(draftSnapshot))) return;
		if (parentItem?.completedAt && parentSeries !== parent) {
			if (!(await this.saveAllPanes())) return;
		} else if (this.currentPane && !(await this.currentPane.save())) return;
		let id: string | undefined, parentRestored = false;
		const date = draftSnapshot.date;
		this.showCreateTip('');
		const saved = await this.run(async () => {
			try {
				id = await this.store.create(draft, parent, date, () => { parentRestored = true; }, draftSnapshot.repeat, delegate);
				if(parentRestored && parentSeries!==parent) this.selected=parentSeries;
			}
			catch (error) {
				if (error instanceof ArrangeCreateError) id = error.createdId;
				this.showCreateTip(error instanceof Error ? error.message : '新增出错，输入已保留，请重试', true);
				throw error;
			}
		});
		if (saved || id) {
			if (this.sameDraft(draftSnapshot)) {
				if (await this.persistDraft(null)) {
					if (this.sameDraft(draftSnapshot)) { this.input.value = ''; this.draftDate = null; this.draftRepeat=null; }
					else this.scheduleDraftSave();
				}
				else this.showCreateTip('事项已创建，但本机草稿未能清除；请勿重复提交', true);
			}
			this.updateComposer();
			if (id) this.reveal(id);
		}
		if (saved && parentRestored) this.showCreateTip('已新增下级，上级事项已恢复未完成');
	}
	private filterMenu(event?: MouseEvent): void {
		const menu = new Menu();
		for (const [value, label] of [['all', '全部'], ['roots', '无上级'], ['leaves', '无下级']] as const) {
			menu.addItem(entry => entry.setTitle(`${this.activeHierarchy === value ? '✓ ' : ''}${label}`).onClick(() => {
				this.tips.start();
				if(this.busy&&this.multi.size)return;this.clearMultiForScope();
				if (this.searchOpen && !this.choosingParent) this.searchHierarchy = value;
				else this.hierarchyFilter = value;
				this.paintLists(); this.list.scrollTop = 0;
			}));
		}
		menu.addItem(entry => entry.setTitle((this.delegatedOnly ? '✓ ' : '') + '已交办 AI').setIcon('bot')
			.onClick(() => { void (this.delegatedOnly ? this.closeDirector() : this.openDirector(false)); }));
		menu.addItem(entry => entry.setTitle((this.projectsOnly ? '✓ ' : '') + '开发工程').setIcon('folder-code')
			.onClick(() => {
				this.clearMultiForScope(); this.projectsOnly = !this.projectsOnly;
				this.paintLists(); this.list.scrollTop = 0;
			}));
		if (event) menu.showAtMouseEvent(event);
		else {
			const anchor = this.arrangeMoreButton ?? this.contentEl;
			const { left, bottom } = anchor.getBoundingClientRect();
			menu.showAtPosition({ x: left, y: bottom }, anchor.ownerDocument);
		}
	}
	onPaneMenu(menu: Menu, source: string): void {
		super.onPaneMenu(menu, source);
		if (source === 'more-options') this.addHeaderItems(menu);
	}
	private headerMenu(event: MouseEvent): void {
		const menu = new Menu();
		this.addHeaderItems(menu, event);
		menu.showAtMouseEvent(event);
	}
	private addHeaderItems(menu: Menu, event?: MouseEvent): void {
		const add = (title: string, icon: string, run: () => void) => menu.addItem(item => {
			item.setTitle(title).setIcon(icon);
			if (this.arrangeMoreButton?.disabled) item.setDisabled(true);
			else item.onClick(run);
		});
		const facts = todayFacts(this.store.items, this.store.state);
		add(facts.achieved ? '撤销今天基础特产投入达标' : '确认今天基础特产投入已达标', 'sun', () => { this.tips.start(); void this.run(() => this.store.setAchieved(facts.day, !facts.achieved)); });
		add('事项筛选', 'list-filter', () => this.filterMenu(event));
		if (this.searchButton.hidden) add('搜索事项', 'search', () => this.toggleSearch());
		add('检查逾期事项', 'calendar-clock', () => { this.tips.start(); this.setFilter('overdue'); });
		add('安排界面设置', 'settings', () => { this.tips.start(); this.settings(); });
		add('复制手机快捷入口', 'link', async () => {
			this.tips.start();
			try { await navigator.clipboard.writeText(`obsidian://gvkit-arrange?vault=${encodeURIComponent(this.app.vault.getName())}`); new Notice('已复制。iPhone 快捷指令使用“打开 URL”，再添加到主屏幕。'); }
			catch { new Notice('无法复制，请使用命令面板“打开自御安排”'); }
		});
		add('刷新', 'refresh-cw', () => { this.tips.start(); void this.reload('manual_refresh'); });
		add('复制交互诊断（含配置 Trace）', 'clipboard-list', () => { this.tips.start(); void this.copyInteractionDiagnostics(); });
	}
	private async configureView(changes: Parameters<ArrangeStore['configure']>[0]): Promise<boolean> {
		if (changes.showParentDetailPane === false && this.store.state.showParentDetailPane
			&& !(await this.preflightPaneTransition(this.selected, null))) return false;
		try {
			await this.store.configure(changes);
			this.applyComposerSettings(); this.paintLists(); await this.refreshPanes();
			return true;
		} catch (error) { this.error(error); return false; }
	}
	private headerSettings(container: HTMLElement): void {
		container.createEl('h4', { text: '主界面顶部图标' });
		for (const [key, name] of [['showHeaderFilter', '事项筛选'], ['showHeaderSearch', '搜索'], ['showHeaderSettings', '安排界面设置']] as const) {
			new Setting(container).setName(name).addToggle(toggle => toggle.setValue(this.store.state[key]).onChange(async value => {
				if (!(await this.configureView({ [key]: value }))) toggle.setValue(this.store.state[key]);
			}));
		}
	}
	private sheetColorSetting(container: HTMLElement): void {
		const setting = new Setting(container).setName('钉钉表格 · ###### 底色')
			.setDesc('标题或附注行首 6 个 #。5 个 # 仍为淡紫色。更改后自动同步到已发布表格。');
		const choices = [['gold', '金色'], ['purple', '深紫色']] as const;
		const buttons = choices.map(([color, label]) => {
			const button = setting.controlEl.createEl('button', { text: label, attr: { type: 'button', 'aria-label': label } });
			button.disabled = true;
			button.style.background = SHEET_COLORS[color];
			button.style.color = '#211D2B';
			button.addEventListener('click', () => {
				if (button.getAttribute('aria-pressed') === 'true') return;
				select(color);
				void this.store.setSheetColor(color).catch(error => { this.error(error); reload(); });
			});
			return button;
		});
		const select = (value: SheetColor) => buttons.forEach((button, index) => {
			const [color, label] = choices[index]!;
			button.disabled = false;
			button.setAttribute('aria-pressed', String(color === value));
			button.textContent = (color === value ? '✓ ' : '') + label;
		});
		const reload = () => { void this.store.getSheetColor().then(select).catch(error => this.error(error)); };
		reload();
	}
	private settings(): void {
		const modal = new Modal(this.app);
		modal.contentEl.classList.add('gvkit-arrange-settings');
		modal.contentEl.addEventListener('click', event => this.tips.interaction(event), true);
		modal.contentEl.addEventListener('input', event => this.tips.interaction(event), true);
		modal.contentEl.addEventListener('change', event => this.tips.interaction(event), true); modal.setTitle('安排界面设置');
		modal.contentEl.createEl('p', { text: '设置自动保存，并随同一 Vault 同步到其他设备。完成时播放轻音；触觉反馈取决于设备支持与系统设置，不支持震动的平台仅播放音效。' });
		modal.contentEl.dataset.ignoreSwipe = 'true';
		let rowActions = [...this.store.state.rowActions];
		const configure = (changes: Parameters<ArrangeStore['configure']>[0]) => this.configureView(changes);
		this.headerSettings(modal.contentEl);
		new Setting(modal.contentEl).setName('事项讨论').addButton(b => b.setButtonText('新群默认讨论者')
			.onClick(() => defaultMembers(this.app)));
		renderArrangeTipsSettings(modal.contentEl, this.store, () => this.tips.update(this.store.state));
		const names: Record<keyof typeof ARRANGE_NUMBER_SETTINGS | keyof typeof ARRANGE_FREE_SIZES, string> = {
			listFontSize: '列表标题字号', rowHeight: '事项行高', gripHeight: '顶部抓取触摸带高度',
			gripWidth: '可见拖动横条宽度', toolbarHeight: '详情操作栏高度', parentFontSize: '上级导航文字字号',
			closeThreshold: '向下拖动关闭阈值',
			detailFontSize: '详情标题字号', bodyFontSize: '详情正文字号', dateFontSize: '日期提示字号（列表与详情共用）',
			rowIconGap: '列表操作图标间距', detailIconGap: '详情操作图标间距',
			checkboxScale: '勾选框尺寸（原尺寸百分比）', rowRightGap: '列表右侧留白（字宽）',
			mobileHeaderGap: '手机顶栏达成与奖励间距',
		};
		// Keep the established settings order; input implementation must not reorder it.
		for (const settingKey of Object.keys(names) as (keyof typeof names)[]) {
			if (settingKey in ARRANGE_NUMBER_SETTINGS) {
				const key = settingKey as keyof typeof ARRANGE_NUMBER_SETTINGS;
				const [min, max, initial] = ARRANGE_NUMBER_SETTINGS[key];
				new Setting(modal.contentEl).setName(names[key])
					.setDesc(key === 'closeThreshold' ? `松手时剩余高度不大于此比例则关闭；默认 ${initial}%。`
						: `${min}～${max} 像素，默认 ${initial}。`)
					.addSlider(slider => slider.setLimits(min, max, 1).setValue(this.store.state[key]).setDynamicTooltip()
						.onChange(value => configure({ [key]: value })));
				continue;
			}
			const key = settingKey as keyof typeof ARRANGE_FREE_SIZES;
			const initial = ARRANGE_FREE_SIZES[key];
			let input: HTMLInputElement;
			let sizeSlider: SliderComponent;
			const sliderMax = (value: number) => Math.max(key === 'rowHeight' ? 128 : 64, value);
			const updateSlider = (value: number) => {
				sizeSlider.setLimits(0, sliderMax(value), 1);
				// Opening settings must preserve arbitrary saved fractions.
				sizeSlider.sliderEl.step = 'any';
				sizeSlider.setValue(value);
			};
			const setting = new Setting(modal.contentEl).setName(names[key])
				.setDesc(`滑动调节；也可精确输入，范围随数值扩展。支持小数和0，默认 ${initial}。`);
			setting.settingEl.addClass('gvkit-arrange-size-setting');
			setting.addSlider(slider => {
					sizeSlider = slider; updateSlider(this.store.state[key]);
					slider.sliderEl.setAttribute('aria-label', names[key]);
					slider.setDynamicTooltip().onChange(value => {
						// Use familiar whole-pixel drag steps without rounding stored/custom input values.
						value = Math.min(Number(slider.sliderEl.max), Math.round(value)); slider.setValue(value);
						input.value = String(value); input.removeAttribute('aria-invalid'); configure({ [key]: value });
					});
				})
				.addText(text => {
					input = text.inputEl;
					input.type = 'number'; input.min = '0'; input.step = 'any';
					input.setAttribute('aria-label', names[key]);
					text.setValue(String(this.store.state[key])).onChange(raw => {
						const value = Number(raw);
						const valid = raw.trim() !== '' && Number.isFinite(value) && value >= 0;
						input.setAttribute('aria-invalid', String(!valid));
						if (valid) { updateSlider(value); configure({ [key]: value }); }
					});
				});
			iconButton(setting.nameEl, `${names[key]}恢复默认`, 'rotate-ccw', () => {
				input.value = String(initial); input.removeAttribute('aria-invalid'); updateSlider(initial); configure({ [key]: initial });
			}).addClass('gvkit-arrange-setting-reset');
		}
		if (!Platform.isMobileApp) {
			const breatheNames = { selectedBreathePeriod: '选中呼吸周期（秒）', selectedBreatheLight: '选中呼吸最浅（%）', selectedBreatheDark: '选中呼吸最深（%）' } as const;
			// Keep rapid consecutive slider updates together through the existing async save/reload path.
			const breatheDraft = {
				selectedBreathePeriod: this.store.state.selectedBreathePeriod,
				selectedBreatheLight: this.store.state.selectedBreatheLight,
				selectedBreatheDark: this.store.state.selectedBreatheDark,
			};
			for (const key of Object.keys(ARRANGE_BREATHE_SETTINGS) as (keyof typeof ARRANGE_BREATHE_SETTINGS)[]) {
				const [min, max] = ARRANGE_BREATHE_SETTINGS[key];
				new Setting(modal.contentEl).setName(breatheNames[key])
					.addSlider(slider => slider.setLimits(min, max, key === 'selectedBreathePeriod' ? 0.2 : 1)
						.setValue(this.store.state[key]).setDynamicTooltip()
						.onChange(value => { breatheDraft[key] = value; configure({ ...breatheDraft }); }));
			}
		}
		this.sheetColorSetting(modal.contentEl);
		new Setting(modal.contentEl).setName('钉住竖条颜色')
			.addDropdown(dropdown => dropdown.addOptions({ gold: '金色（默认）', purple: '紫色', blue: '蓝色' })
				.setValue(this.store.state.pinColor).onChange(value => configure({ pinColor: value as ArrangeState['pinColor'] })));
		new Setting(modal.contentEl).setName('今天与日期提示颜色').setDesc('列表“今天”与详情日期共用；逾期仍为红色。')
			.addDropdown(dropdown => dropdown.addOptions({ vivid: '鲜亮蓝（默认）', electric: '电光蓝', cyan: '亮青蓝' })
				.setValue(this.store.state.dateHintColor).onChange(value => configure({ dateHintColor: value as ArrangeState['dateHintColor'] })));
		new Setting(modal.contentEl).setName('事项行分隔线')
			.addToggle(toggle => toggle.setValue(this.store.state.rowDividers).onChange(value => configure({ rowDividers: value })));
		new Setting(modal.contentEl).setName('今天达成筛选选中强调色').setDesc('仅改变选中底板与边框，不改变成就状态和统计。')
			.addDropdown(dropdown => dropdown.addOptions({ blue: '蓝色（默认）', purple: '紫色', gold: '金色' })
				.setValue(this.store.state.selectionColor).onChange(value => configure({ selectionColor: value as ArrangeState['selectionColor'] })));
		new Setting(modal.contentEl).setName('已完成事项外观')
			.addDropdown(dropdown => dropdown.addOptions({ background: '淡蓝底板、正常文字', text: '原底板、蓝色文字' })
				.setValue(this.store.state.completedStyle).onChange(value => configure({ completedStyle: value as ArrangeState['completedStyle'] })));
		new Setting(modal.contentEl).setName('无上级事项外观').setDesc('仅应用于无上级且有下级的事项；不改变排序或钉住位置，已完成外观优先。')
			.addDropdown(dropdown => dropdown.addOptions({ background: '淡紫底板（默认）', text: '紫色文字', none: '普通样式' })
				.setValue(this.store.state.rootItemStyle).onChange(value => configure({ rootItemStyle: value as ArrangeState['rootItemStyle'] })));
		new Setting(modal.contentEl).setName('完成音效')
			.addDropdown(dropdown => dropdown.addOptions(COMPLETION_SOUNDS)
				.setValue(this.store.state.completionSound).onChange(value => configure({ completionSound: value as ArrangeState['completionSound'] })));
		new Setting(modal.contentEl).setName('详情显示上级事项')
			.addToggle(toggle => toggle.setValue(this.store.state.showParentNavigation).onChange(value => configure({ showParentNavigation: value })));
		if (!Platform.isMobileApp) {
			new Setting(modal.contentEl).setName('上下显示上级事项详情')
				.addToggle(toggle => toggle.setValue(this.store.state.showParentDetailPane).onChange(async value => {
					if (!(await configure({ showParentDetailPane: value }))) toggle.setValue(this.store.state.showParentDetailPane);
				}));
		}
		new Setting(modal.contentEl).setName('事项详情显示已完成下级')
			.addToggle(toggle => toggle.setValue(this.store.state.showCompletedChildren).onChange(value => configure({ showCompletedChildren: value })));
		new Setting(modal.contentEl).setName('事项左滑操作')
			.addDropdown(dropdown => dropdown.addOptions({ none: '无／关闭', ...Object.fromEntries(ARRANGE_ACTIONS.map(key => [key, actions[key].title])) })
				.setValue(this.store.state.swipeAction).onChange(value => configure({ swipeAction: value as ArrangeState['swipeAction'] })));
		new Setting(modal.contentEl).setName('详情到顶下拉关闭').setDesc('滚动到顶部并松手后，再向下拖动关闭；顶部抓取带不受此开关影响。')
			.addToggle(toggle => toggle.setValue(this.store.state.pullDownClose).onChange(value => configure({ pullDownClose: value })));
		new Setting(modal.contentEl).setName('详情面板顶部阴影范围').setDesc('0～40 像素，默认 24；0 为关闭阴影，可先试 12～16。')
			.addSlider(slider => slider.setLimits(0, 40, 1).setValue(this.store.state.detailShadow).setDynamicTooltip()
				.onChange(value => configure({ detailShadow: value })));
		new Setting(modal.contentEl).setName('空正文提示文字').setDesc('留空则不显示提示；只改变界面，不修改事项正文。')
			.addText(text => text.setValue(this.store.state.bodyPlaceholder).onChange(value => configure({ bodyPlaceholder: value })));
		for (const [key, name, initial] of [['composerMaxRows', '事项输入框最多行数', 6], ['bodyMinRows', '附注默认可见行数', 3]] as const) {
			new Setting(modal.contentEl).setName(name).setDesc(`正整数，默认 ${initial} 行。`)
				.addText(text => {
					text.inputEl.type = 'number'; text.inputEl.min = '1'; text.inputEl.step = '1';
					text.setValue(String(this.store.state[key])).onChange(raw => {
						const value = Number(raw), valid = Number.isSafeInteger(value) && value > 0;
						text.inputEl.setAttribute('aria-invalid', String(!valid));
						if (valid) configure({ [key]: value });
					});
				});
		}
		new Setting(modal.contentEl).setName('键盘上方留白').setDesc('输入区与键盘之间的留白（像素）；0 为贴紧，默认 7。键盘收起后保留系统安全区。')
			.addSlider(slider => slider.setLimits(0, 40, 1).setValue(this.store.state.keyboardGap).setDynamicTooltip()
				.onChange(value => configure({ keyboardGap: value })));
		new Setting(modal.contentEl).setName('提交箭头大小').setDesc('16～32 像素，默认 24；按钮外框大小保持不变。')
			.addSlider(slider => slider.setLimits(16, 32, 1).setValue(this.store.state.submitArrowSize).setDynamicTooltip()
				.onChange(value => configure({ submitArrowSize: value })));
		new Setting(modal.contentEl).setName('提交按钮颜色').setDesc('三档蓝色，均搭配白色箭头。')
			.addDropdown(dropdown => dropdown.addOptions({ classic: '深蓝（默认）', console: '亮蓝（网页控制台）', navy: '藏蓝' })
				.setValue(this.store.state.submitColor).onChange(value => configure({ submitColor: value as ArrangeState['submitColor'] })));
		new Setting(modal.contentEl).setName('松手后全屏阈值').setDesc('占底部输入区以上可用高度的百分比；默认 80%。')
			.addSlider(slider => slider.setLimits(55, 95, 5).setValue(this.store.state.fullscreenThreshold).setDynamicTooltip()
				.onChange(value => configure({ fullscreenThreshold: value })));
		for (const key of ARRANGE_ACTIONS) {
			new Setting(modal.contentEl).setName(`常驻${actions[key].title}`).addToggle(toggle => toggle.setValue(this.store.state.rowActions.includes(key)).onChange(value => {
				rowActions = rowActions.filter(action => action !== key);
				if (value) rowActions.push(key);
				configure({ rowActions: [...rowActions] });
			}));
		}
		modal.contentEl.createEl('p', { text: '列表始终只显示已勾选的快捷图标；所有操作均可从详情右侧更多进入。' });
		new Setting(modal.contentEl).setName('统一日界时区').setDesc('所有设备使用同一时区计算“今天”。')
			.addText(text => text.setValue(this.store.state.timezone).onChange(value => {
				try { new Intl.DateTimeFormat('en', { timeZone: value }); configure({ timezone: value }); } catch { /* Wait for a complete timezone. */ }
			}));
		modal.open();
	}
}
