import type { RepeatRule } from './arrangeRepeat';

export interface ArrangeItem {
	id: string;
	path: string;
	title: string;
	titleMarkup?: string;
	body: string;
	parent: string | null;
	date: string | null;
	completedAt: string | null;
	pinned: boolean;
	specialReminderAt?: string | null;
	rewardPoints?: number;
	repeat?: RepeatRule | null;
	repeatInstance?: string;
	reopened?: boolean;
	/** A completed occurrence projected from its original Markdown. */
	occurrenceOf?: string;
	occurrenceId?: string;
	developmentCompleted?: boolean;
	developmentProject?: boolean;
	aiDelegated?: boolean;
	aiInherited?: boolean;
	aiExcluded?: boolean;
	aiPaused?: boolean;
	aiHeld?: boolean;
	assignmentId?: string;
	assignmentSource?: { item: string; message: string; targetId?: string; round?: string; seat?: number };
	pausedBy?: string;
}

export function canAssignChild(parent?: ArrangeItem): boolean {
	return Boolean(parent && (parent.aiDelegated || parent.aiInherited)
		&& !parent.aiPaused && !parent.aiHeld && !parent.pausedBy && !parent.completedAt
		&& !parent.developmentCompleted && !parent.occurrenceOf);
}

/** Keep the latest feedback out of the editable owner text. */
export function delegationNote(body: string) {
	const divider = /^---[ \t]*\r?\n(?=(?:[ \t]*\r?\n)*(?:【AI 回复】|\*\*AI 进展|<!-- gvkit-director -->))/m.exec(body);
	if (!divider) return { owner: body, feedback: '' };
	const owner = body.slice(0, divider.index).replace(/(?:\r?\n){1,2}$/, '');
	return { owner, feedback: body.slice(divider.index) };
}

export const ARRANGE_ACTIONS = ['parent', 'date', 'top', 'pin', 'changeParent', 'copy', 'archive', 'developmentCompleted', 'developmentProject', 'specialReminder'] as const;
export type RowAction = typeof ARRANGE_ACTIONS[number];
export const SUBMIT_BLUE_COLORS = { classic: '#2463b4', console: '#2563eb', navy: '#1e3a8a' } as const;
export const DATE_HINT_COLORS = { vivid: '#0066ff', electric: '#008cff', cyan: '#00a6ff' } as const;
export const PIN_COLORS = { gold: '#bb8c18', purple: '#9860d6', blue: '#3084df' } as const;
export const COMPLETION_SOUNDS = { chime: '轻扬（原音效）', bell: '清铃', bright: '悦音', payment: '轻快确认（付款成功感）', sparkle: '星光', warm: '暖木', bloom: '绽放' } as const;
export interface ArrangeState {
	order: string[];
	/** Per-parent order of unique base identities (`occurrenceOf ?? id`). */
	childOrders: Record<string, string[]>;
	rewardsEnabledAt: string | null;
	specialReminderDay?: string | null;
	dailyGoal: { day: string; id: string | null; returnedId?: string } | null;
	achievedDays: string[];
	timezone: string;
	tips: string;
	tipsScrollSpeed: number;
	tipsInterval: number;
	tipsProbability: number;
	tipsTextColor: string;
	tipsBackgroundColor: string;
	fullscreenThreshold: number;
	keyboardGap: number;
	submitArrowSize: number;
	submitColor: keyof typeof SUBMIT_BLUE_COLORS;
	detailShadow: number;
	bodyPlaceholder: string;
	composerMaxRows: number;
	bodyMinRows: number;
	completedStyle: 'background' | 'text';
	rootItemStyle: 'background' | 'text' | 'none';
	completionSound: keyof typeof COMPLETION_SOUNDS;
	rowActions: RowAction[];
	detailActions: RowAction[];
	swipeAction: RowAction | 'none';
	pullDownClose: boolean;
	showHeaderFilter: boolean;
	showHeaderSearch: boolean;
	showHeaderSettings: boolean;
	showCompletedChildren: boolean;
	showParentNavigation: boolean;
	showParentDetailPane: boolean;
	listFontSize: number;
	rowHeight: number;
	rowDividers: boolean;
	selectedBreathePeriod: number;
	selectedBreatheLight: number;
	selectedBreatheDark: number;
	gripHeight: number;
	gripWidth: number;
	toolbarHeight: number;
	parentFontSize: number;
	closeThreshold: number;
	selectionColor: 'blue' | 'purple' | 'gold';
	detailFontSize: number;
	bodyFontSize: number;
	dateFontSize: number;
	dateHintColor: keyof typeof DATE_HINT_COLORS;
	rowIconGap: number;
	detailIconGap: number;
	pinColor: keyof typeof PIN_COLORS;
	checkboxScale: number;
	rowRightGap: number;
	mobileHeaderGap: number;
}

export const ARRANGE_BREATHE_SETTINGS = {
	selectedBreathePeriod: [1.2, 8, 2.8],
	selectedBreatheLight: [0, 30, 8],
	selectedBreatheDark: [30, 75, 55],
} as const;

export const ARRANGE_NUMBER_SETTINGS = {
	gripHeight: [24, 56, 32], gripWidth: [24, 96, 36], toolbarHeight: [40, 56, 44], closeThreshold: [10, 40, 25],
	rowIconGap: [0, 24, 4], detailIconGap: [0, 32, 8], mobileHeaderGap: [0, 12, 8],
} as const;

/** CSS sizes accept nonnegative numbers; do not impose product typography limits. */
export const ARRANGE_FREE_SIZES = {
	listFontSize: 17, rowHeight: 44, detailFontSize: 18, bodyFontSize: 16, parentFontSize: 13, dateFontSize: 12,
	checkboxScale: 80, rowRightGap: 2,
} as const;

export function defaultArrangeState(): ArrangeState {
	return { order: [], childOrders: {}, rewardsEnabledAt: null, dailyGoal: null, achievedDays: [], timezone: 'Asia/Shanghai', fullscreenThreshold: 80, keyboardGap: 7,
		tips: '', tipsScrollSpeed: 45, tipsInterval: 3, tipsProbability: 10,
		tipsTextColor: '#ffd76a', tipsBackgroundColor: '#6b3a91',
		submitArrowSize: 24, submitColor: 'classic', mobileHeaderGap: 8,
		detailShadow: 24, bodyPlaceholder: '记录正文、链接、思路…', completedStyle: 'background', rootItemStyle: 'background',
		composerMaxRows: 6, bodyMinRows: 3, pinColor: 'gold', checkboxScale: 80, rowRightGap: 2, completionSound: 'chime',
		rowActions: ['parent', 'date', 'top'], detailActions: ['parent', 'date', 'top', 'pin', 'changeParent'],
		showHeaderFilter: false, showHeaderSearch: true, showHeaderSettings: false,
		swipeAction: 'date', pullDownClose: true, showCompletedChildren: true, showParentNavigation: true,
		showParentDetailPane: true,
		listFontSize: 17, rowHeight: 44, rowDividers: true,
		selectedBreathePeriod: 2.8, selectedBreatheLight: 8, selectedBreatheDark: 55,
		gripHeight: 32, gripWidth: 36,
		toolbarHeight: 44, parentFontSize: 13, closeThreshold: 25, selectionColor: 'blue',
		detailFontSize: 18, bodyFontSize: 16, dateFontSize: 12, dateHintColor: 'vivid', rowIconGap: 4, detailIconGap: 8 };
}

/** Missing IDs are new externally created items; stale/completed IDs are not slots. */
export function pendingOrder(items: ArrangeItem[], order: string[]): string[] {
	const pending = new Set(items.filter(item => !item.completedAt).map(item => item.id));
	const known = new Set<string>();
	const result = order.filter(id => { if (!pending.has(id) || known.has(id)) return false; known.add(id); return true; });
	const fresh = items.filter(item => pending.has(item.id) && !known.has(item.id));
	if (!fresh.length) return result;
	const pinned = new Set(items.filter(item => item.pinned && known.has(item.id)).map(item => item.id));
	const slots = new Map<number, string>();
	result.forEach((id, index) => { if (pinned.has(id)) slots.set(index, id); });
	let firstFree = 0;
	for (const item of fresh) if (item.pinned) {
		while (slots.has(firstFree)) firstFree++;
		slots.set(firstFree, item.id);
	}
	const movable = [...fresh.filter(item => !item.pinned).map(item => item.id).reverse(), ...result.filter(id => !pinned.has(id))];
	let cursor = 0;
	return Array.from({ length: result.length + fresh.length }, (_, index) => slots.get(index) ?? movable[cursor++]!);
}

/** Ordinary moves protect pinned slots; moving a pinned ID permutes only pinned slots. */
export function moveInOrder(order: string[], items: ArrangeItem[], id: string, before?: string, after = false): string[] {
	const pinned = new Set(items.filter(item => item.pinned && !item.completedAt).map(item => item.id));
	if (before === id) return [...order];
	if (pinned.has(id)) {
		if (before || !order.includes(id)) return [...order];
		const pins = [id, ...order.filter(value => pinned.has(value) && value !== id)];
		let cursor = 0;
		return order.map(value => pinned.has(value) ? pins[cursor++]! : value);
	}
	const movable = order.filter(value => !pinned.has(value) && value !== id);
	const target = before ? order.indexOf(before) + (after ? 1 : 0) : 0;
	const index = before && target >= 0
		? order.slice(0, target).filter(value => !pinned.has(value) && value !== id).length : 0;
	movable.splice(index, 0, id);
	let cursor = 0;
	const length = order.includes(id) ? order.length : order.length + 1;
	return Array.from({ length }, (_, position) => {
		const old = order[position];
		return old && pinned.has(old) ? old : movable[cursor++]!;
	});
}

/** Explicit Top releases the chosen pin slots and preserves every other pinned rank. */
export function topInOrder(order: string[], items: ArrangeItem[], ids: readonly string[]): string[] {
	const chosen = new Set(ids);
	const fixed = new Set(items.filter(item => item.pinned && !item.completedAt && !chosen.has(item.id)).map(item => item.id));
	const movable = [...order.filter(id => chosen.has(id)), ...order.filter(id => !chosen.has(id) && !fixed.has(id))];
	let cursor = 0;
	return order.map(id => fixed.has(id) ? id : movable[cursor++]!);
}

/** Daily reminders use the same free slots and selected order as manual Top. */
export function reminderTopInOrder(order: string[], items: ArrangeItem[]): string[] {
	const reminders = items.filter(item => !item.completedAt && !item.occurrenceId && item.specialReminderAt).map(item => item.id);
	return topInOrder(order, items, reminders);
}

export function validParent(items: ArrangeItem[], id: string, parent: string | null): boolean {
	const seen = new Set([id]);
	let next = parent;
	while (next) {
		if (seen.has(next)) return false;
		seen.add(next);
		const item = items.find(value => value.id === next);
		// Keep an existing reference to an archived parent; new choices must be active.
		// An active parent's own archived ancestor does not invalidate that choice.
		if (!item) return next !== parent || items.find(value => value.id === id)?.parent === parent;
		next = item.parent;
	}
	return true;
}

// The same timezone is used across a Vault. Reuse its formatter while scanning history.
let dayFormatter: { timezone: string; value: Intl.DateTimeFormat } | undefined;
export function dayKey(date: Date, timezone: string): string {
	if (dayFormatter?.timezone !== timezone) dayFormatter = { timezone,
		value: new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }) };
	const parts = dayFormatter.value.formatToParts(date);
	const get = (type: string) => parts.find(part => part.type === type)?.value;
	return `${get('year')}-${get('month')}-${get('day')}`;
}

export function offsetDay(day: string, amount: number): string {
	const date = new Date(`${day}T12:00:00Z`);
	date.setUTCDate(date.getUTCDate() + amount);
	return date.toISOString().slice(0, 10);
}

export type DateGrain = 'day' | 'week' | 'month' | 'year';
export function dateRange(day: string, grain: DateGrain): { start: string; end: string } {
	if (grain === 'day') return { start: day, end: day };
	if (grain === 'week') {
		const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
		const start = offsetDay(day, -((weekday + 6) % 7));
		return { start, end: offsetDay(start, 6) };
	}
	const start = grain === 'month' ? `${day.slice(0, 7)}-01` : `${day.slice(0, 4)}-01-01`;
	const next = new Date(`${start}T12:00:00Z`);
	if (grain === 'month') next.setUTCMonth(next.getUTCMonth() + 1);
	else next.setUTCFullYear(next.getUTCFullYear() + 1);
	return { start, end: offsetDay(next.toISOString().slice(0, 10), -1) };
}
export function shiftPeriod(day: string, grain: DateGrain, direction: number): string {
	if (grain === 'day' || grain === 'week') return offsetDay(day, direction * (grain === 'week' ? 7 : 1));
	const date = new Date(`${dateRange(day, grain).start}T12:00:00Z`);
	if (grain === 'month') date.setUTCMonth(date.getUTCMonth() + direction);
	else date.setUTCFullYear(date.getUTCFullYear() + direction);
	return date.toISOString().slice(0, 10);
}
/** Calendar-month shift preserves the day, clamped to the target month's end. */
export function shiftDateMonth(day: string, months: number): string {
	const target = new Date(`${day.slice(0, 7)}-01T12:00:00Z`);
	target.setUTCMonth(target.getUTCMonth() + months);
	const start = target.toISOString().slice(0, 10);
	return `${start.slice(0, 7)}-${String(Math.min(Number(day.slice(8)), Number(dateRange(start, 'month').end.slice(8)))).padStart(2, '0')}`;
}
export function matchesDateRange(item: ArrangeItem, range: { start: string; end: string }, timezone: string): boolean {
	const day = item.completedAt ? dayKey(new Date(item.completedAt), timezone) : item.date;
	return Boolean(day && day >= range.start && day <= range.end);
}
export function relativeDate(date: string, today: string, completed = false): string {
	if (!completed && date < today) {
		const days = (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${date}T12:00:00Z`)) / 86400000;
		const hint = days <= 7 ? rowDateLabel({ date, completedAt: null }, today) : relativeDate(date, today, true);
		return `已逾期，${hint}`;
	}
	const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
	const week = dateRange(today, 'week');
	const relative = date === today ? '今天' : date === offsetDay(today, 1) ? '明天'
		: date < today ? (completed ? '' : '已逾期') : date <= week.end ? `本周${'日一二三四五六'[weekday]}`
			: date <= offsetDay(week.end, 7) ? `下周${'日一二三四五六'[weekday]}` : '';
	const absolute = `${date.slice(0, 4) !== today.slice(0, 4) ? `${Number(date.slice(0, 4))}年` : ''}${Number(date.slice(5, 7))}月${Number(date.slice(8, 10))}号`;
	return relative ? `${relative}，${absolute}` : absolute;
}

/** A compact deadline hint, using the same calendar day as the detail and counts. */
export function rowDateLabel(item: Pick<ArrangeItem, 'date' | 'completedAt'>, today: string): string {
	const date = item.date;
	if (!date || date > today || (item.completedAt && date < today)) return '';
	if (date === today) return '今天';
	if (date === offsetDay(today, -1)) return '昨天';
	if (date === offsetDay(today, -2)) return '前天';
	const week = dateRange(today, 'week');
	const weekday = '日一二三四五六'[new Date(`${date}T12:00:00Z`).getUTCDay()];
	if (date >= week.start) return `本周${weekday}`;
	if (date >= offsetDay(week.start, -7)) return `上周${weekday}`;
	const days = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${date}T12:00:00Z`)) / 86400000);
	return `${days}天前`;
}

export function todayFacts(items: ArrangeItem[], state: ArrangeState, now = new Date(), archivedCompletions: readonly string[] = []) {
	const day = dayKey(now, state.timezone);
	const due = items.filter(item => item.date === day || (item.date && item.date < day
		&& (!item.completedAt || dayKey(new Date(item.completedAt), state.timezone) === day)));
	const x = items.filter(item => item.completedAt && dayKey(new Date(item.completedAt), state.timezone) === day).length
		+ archivedCompletions.filter(value => dayKey(new Date(value), state.timezone) === day).length;
	const remaining = due.filter(item => !item.completedAt).length;
	const achieved = state.achievedDays.includes(day);
	return { day, x, y: due.length, remaining, achieved,
		color: remaining > 0 ? 'red' : achieved ? 'gold' : 'blue' };
}
