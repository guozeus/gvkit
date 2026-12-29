import { ArrangeV2Store } from './arrangeV2Store';
import { ArrangeHistory, repairOriginal } from './arrangeRecovery';
import { SHEET_COLOR_FILE, sheetColor, type SheetColor } from './sheetColor';
import { clone, validSetting, V2_ACTIVATION, V2_ROOT, type OrderIntent } from './arrangeV2';
import { nextRepeatDate, repeatRule, sameRepeatCadence, validDate, type RepeatRule, type RepeatCompletion } from './arrangeRepeat';
import { pendingSlot, replayedHistory, type PendingSlot } from './arrangeRepeatReplay';
import { rewardRecord, rewardValue, type RewardRecord } from './arrangeRewards';
import { App, getFrontMatterInfo, parseYaml, stringifyYaml, TFile, TFolder } from 'obsidian';
import { createGvid, isUuidV7 } from './fileIdCore';
import { ArrangeTrace, configFingerprint, type ArrangeTraceDetail } from './arrangeTrace';
import { readOverview } from './directorStatus';
import { canAssignChild, delegationNote, ARRANGE_ACTIONS, ARRANGE_BREATHE_SETTINGS, ARRANGE_FREE_SIZES, ARRANGE_NUMBER_SETTINGS, COMPLETION_SOUNDS, DATE_HINT_COLORS, dayKey, defaultArrangeState, moveInOrder, pendingOrder, reminderTopInOrder, SUBMIT_BLUE_COLORS, todayFacts, topInOrder, validParent, type ArrangeItem, type ArrangeState } from './arrangeCore';
import { mergeNoteText, type NoteBase, type NoteText } from './arrangeNote';
import { plainArrangeTitle } from './formatting';

export const ARRANGE_STATE_PATH = 'settings/gvkit/arrange.md';
const TODO = '安排/待执行';
const DONE = '安排/已完成';
const HISTORY = '安排/历史';

function documentParts(source: string): { fields: Record<string, unknown>; body: string } {
	const info = getFrontMatterInfo(source);
	const parsed: unknown = info.exists ? parseYaml(info.frontmatter) : {};
	if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw Error('事项属性格式不正确，请先在 Markdown 中修正');
	return { fields: parsed as Record<string, unknown>, body: source.slice(info.contentStart) };
}
function markdown(fields: Record<string, unknown>, body: string): string {
	return `---\n${stringifyYaml(fields)}---\n${body}`;
}

function sheetDocument(source: string, id: string) {
	const { fields, body } = documentParts(source);
	if (fields.gvid !== id || fields.gvkit_arrange !== true)
		throw Error('事项已变化，请刷新后重试');
	const value = fields.dingtalk_sheet;
	if (value != null && (typeof value !== 'object' || Array.isArray(value)))
		throw Error('请先核对事项中的钉钉发布设置');
	return { fields, body, settings: (value ?? {}) as Record<string, unknown> };
}

function withSheetPublication(source: string, id: string, url: string, noteIndent: number): string {
	const { fields, body, settings } = sheetDocument(source, id);
	if (settings.url === url && (settings.note_indent ?? 2) === noteIndent) return source;
	const value = { ...settings, url, note_indent: noteIndent };
	const from = source.indexOf('\n') + 1;
	const to = source.slice(0, source.length - body.length).lastIndexOf('\n---') + 1;
	const invalid = '无法安全更新钉钉发布设置，请先核对事项属性';
	if (from < 1 || to <= from) throw Error(invalid);
	const eol = source[from - 2] === '\r' ? '\r\n' : '\n';
	const block = stringifyYaml({ dingtalk_sheet: value }).trimEnd().replace(/\r?\n/g, eol) + eol;
	// Replace just the top-level key. Leave other YAML, comments and the body byte-for-byte intact.
	let inSheet = false, found = false;
	let header = '';
	for (const line of source.slice(from, to - 1).split('\n')) {
		if (/^(?:dingtalk_sheet|"dingtalk_sheet"|'dingtalk_sheet')[ \t]*:/.test(line)) {
			if (found) throw Error(invalid);
			found = inSheet = true;
			header += /:\s*(?:#.*)?$/.test(line.trimEnd()) ? line + '\n' + block.slice(block.indexOf('\n') + 1) : block;
			continue;
		}
		if (/^[^\s#]/.test(line)) inSheet = false;
		if (!inSheet || /^\s*(?:#|$)/.test(line)) header += line + '\n';
	}
	if (found !== Object.prototype.hasOwnProperty.call(fields, 'dingtalk_sheet')) throw Error(invalid);
	if (!found) header += block;
	const next = source.slice(0, from) + header + source.slice(to);
	const check = documentParts(next);
	if (check.body !== body || !sameValue(check.fields, { ...fields, dingtalk_sheet: value })) throw Error(invalid);
	return next;
}

class DuplicateCompletion extends Error {}

export class ArrangeConfigError extends Error {
	constructor(readonly fingerprint: string, readonly cause: unknown) {
		super('配置等待同步；已保留本机设置，普通事项可继续使用。');
	}
}
export class ArrangeGoalIssue extends ArrangeConfigError {
	constructor(fingerprint: string) {
		super('goal:' + fingerprint, Error('unconfirmed_returned_id'));
		this.message = '昨日目标返回状态待确认；普通事项可正常保存，目标设置暂不可用。';
	}
}
function unconfirmedReturnedId(goal: ArrangeState['dailyGoal']): boolean {
	if (!goal || !Object.prototype.hasOwnProperty.call(goal, 'returnedId')) return false;
	const id = goal.returnedId;
	return typeof id !== 'string' || (/^[0-9a-f]{8}-/i.test(id)
		&& !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id));
}
const copyState = (state: ArrangeState): ArrangeState => JSON.parse(JSON.stringify(state));
const sameValue = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const baseIdentity = (item: ArrangeItem): string => item.occurrenceOf ?? item.id;
const titleMarkup = (title: string, markup: unknown): string =>
	typeof markup === 'string' && plainArrangeTitle(markup).trim() === title.trim() ? markup : title;
const occurrenceIdentity = (item: ArrangeItem): string => item.occurrenceId ?? item.repeatInstance ?? item.id;
export function paneNote(item: ArrangeItem) {
	return item.occurrenceOf ? { owner: item.body, feedback: '' } : delegationNote(item.body);
}
function assignment(title: string, body: string, parent: string | null, instance?: string, discussion?: ArrangeItem['assignmentSource']) {
	return { ai_delegated: true, development_completed: false,
		ai_assignment: { id: createGvid(), title, body: delegationNote(body).owner, parent, repeat_instance: instance ?? null, ...(discussion && { discussion }) } };
}

export function noteBase(item: ArrangeItem): NoteBase {
	return { gvid: baseIdentity(item), occurrenceId: item.occurrenceId, repeatInstance: item.repeatInstance,
		title: (item.titleMarkup ?? item.title).replace(/\r\n?/g, '\n'), body: paneNote(item).owner.replace(/\r\n?/g, '\n') };
}
export class NoteConflict extends Error {
	constructor(readonly disk: NoteText, readonly owner: string) { super('修改冲突'); }
}

function validateConfig(fields: Record<string, unknown>): void {
	if (fields.gvkit_arrange_state !== 1 || !Array.isArray(fields.order) || !fields.order.every(id => typeof id === 'string')
		|| !Array.isArray(fields.achievedDays) || !fields.achievedDays.every(day => typeof day === 'string'))
		throw Error('安排配置格式不正确');
	const uuidLike = (value: unknown) => typeof value === 'string' && /^[0-9a-f]{8}-/i.test(value);
	const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
	if (fields.order.some(id => uuidLike(id) && !uuid.test(id as string))) throw Error('安排排序身份不完整');
	if (fields.childOrders !== undefined && !validSetting('childOrders', fields.childOrders)) throw Error('子事项顺序格式不正确');
	const goal = fields.dailyGoal as ArrangeState['dailyGoal'];
	if (goal && (typeof goal.day !== 'string' || !validDate(goal.day) || !(goal.id === null || typeof goal.id === 'string')
		|| [goal.id].some(id => uuidLike(id) && !uuid.test(id!)))) throw Error('每日目标配置不完整');
}

export class ArrangeCreateError extends Error {
	constructor(message: string, readonly createdId: string) { super(message); }
}

export type ArrangeBatchAction = { kind: 'top' } | { kind: 'pin' | 'developmentCompleted'; value: boolean }
	| { kind: 'date' | 'parent'; value: string | null };
export type ArrangeBatchTarget = Pick<ArrangeItem, 'id' | 'title' | 'occurrenceId' | 'repeatInstance'>;
export interface ArrangeBatchResult {
	applied: string[];
	failed: { id: string; title: string; message: string; uncertain?: boolean }[];
	refreshError?: string;
}

export class ArrangeStore {
	// Includes queued actions and direct loads, which can also repair an original file.
	static pendingOperations = 0;
	items: ArrangeItem[] = [];
	readonly parentIds = new Set<string>();
	rewards: RewardRecord[] = [];
	state = defaultArrangeState();
	archivedDailyGoalCompletedAt: string | null = null;
	private archivedCompletions: string[] = [];
	private queue: Promise<unknown> = Promise.resolve();
	configIssue: ArrangeConfigError | null = null;
	goalIssue: ArrangeGoalIssue | null = null;
	canInitialize = false;
	private notifiedConfig: string | null = null;
	readonly v2: ArrangeV2Store;
	readonly isolatedItems = new Map<string, string>();
	private uncertainParents = new Set<string>();
	private uncertainIds = new Set<string>();
	private links = new Map<string, { id: string; parent: string | null; slot?: PendingSlot }>();
	private unknownRelations = false;
	private history: ArrangeHistory;
	claimConfigNotice(fingerprint: string): boolean {
		if (this.notifiedConfig === fingerprint) return false;
		this.notifiedConfig = fingerprint;
		try { this.storage?.setItem(this.recoveryKey + ':notice', fingerprint); } catch { /* optional */ }
		return true;
	}
	private loadedFields: Record<string, unknown> | null = null;
	private loadedState = copyState(this.state);
	private lastGood: ArrangeState | null = null;
	private readonly recoveryKey: string;
	private readonly storage: Storage | null;
	constructor(private app: App, readonly trace?: ArrangeTrace) {
		this.history = new ArrangeHistory(app);
		this.recoveryKey = 'gvkit:arrange:last-valid:v1:' + (app.vault.getName?.() ?? '');
		let storage: Storage | null = null;
		try { storage = typeof window !== 'undefined' ? window.localStorage : null; } catch { /* optional local recovery */ }
		this.storage = storage;
		this.v2 = new ArrangeV2Store(app, storage, trace);
		if (this.v2.projection) this.state = clone(this.v2.projection.state);
		try { this.links = new Map(JSON.parse(storage?.getItem(this.recoveryKey + ':links') ?? '[]')); } catch { /* optional */ }
		try { this.notifiedConfig = storage?.getItem(this.recoveryKey + ':notice') ?? null; } catch { /* optional */ }
		try {
			const saved = JSON.parse(storage?.getItem(this.recoveryKey) ?? 'null');
			if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
				const childOrders = Object.prototype.hasOwnProperty.call(saved, 'childOrders') ? saved.childOrders : {};
				const restored = { ...defaultArrangeState(), ...saved, childOrders } as ArrangeState;
				validateConfig({ ...restored, gvkit_arrange_state: 1 });
				this.lastGood = restored;
			}
		} catch { /* never restore an invalid local snapshot */ }
	}

	async load(trigger = 'direct', presentation = false, allowRollover = false): Promise<void> {
		const run = this.trace?.nextRun() ?? 0;
		const context = { run, stage: 'start', trigger, presentation, allowRollover };
		this.trace?.record('load.start', { run, trigger });
		ArrangeStore.pendingOperations++;
		try {
			await this.loadInner(context);
			this.trace?.record('load.ok', { run });
		} catch (error) {
			this.trace?.failure('load.fail', error, { run, trigger, stage: context.stage });
			throw error;
		} finally { ArrangeStore.pendingOperations--; }
	}

	private async loadInner(context: { run: number; stage: string; trigger: string; presentation: boolean; allowRollover: boolean }): Promise<void> {
		let state = defaultArrangeState();
		this.canInitialize = false;
		this.configIssue = null;
		this.goalIssue = null;
		const projection = await this.v2.load();
		if (projection) state = clone(projection.state);
		else {
		let source = '';
		const file = this.app.vault.getAbstractFileByPath(ARRANGE_STATE_PATH);
		if (file instanceof TFile) {
			try {
			context.stage = 'read_config';
			this.trace?.record('config.read.start', { run: context.run, mtime: file.stat?.mtime, size: file.stat?.size });
			source = await this.app.vault.read(file);
			this.trace?.record('config.read.ok', { run: context.run, trigger: context.trigger, mtime: file.stat?.mtime,
				size: file.stat?.size, ...configFingerprint(source) });
			context.stage = 'parse_config';
			this.trace?.record('config.parse.start', { run: context.run });
			const { fields } = documentParts(source);
			validateConfig(fields);
			this.loadedFields = JSON.parse(JSON.stringify(fields));
			this.trace?.record('config.parse.ok', { run: context.run });
			context.stage = 'validate_config';
			if (fields.gvkit_arrange_state !== 1) throw Error('安排配置版本不兼容');
			const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(x => typeof x === 'string');
			if (!strings(fields.order) || !strings(fields.achievedDays)) throw Error('安排顺序格式不正确');
			state.order = fields.order;
			if (typeof fields.rewardsEnabledAt === 'string' && Number.isFinite(Date.parse(fields.rewardsEnabledAt))) state.rewardsEnabledAt = fields.rewardsEnabledAt;
			state.achievedDays = fields.achievedDays;
			if (typeof fields.specialReminderDay === 'string') state.specialReminderDay = fields.specialReminderDay;
			const goal = fields.dailyGoal as ArrangeState['dailyGoal'];
			if (goal && typeof goal.day === 'string' && (typeof goal.id === 'string' || goal.id === null)) {
				state.dailyGoal = { day: goal.day, id: goal.id };
				if (unconfirmedReturnedId(goal)) {
					this.goalIssue = new ArrangeGoalIssue(configFingerprint(JSON.stringify(goal)).fingerprint!);
					this.trace?.failure('config.invalid', this.goalIssue, { run: context.run, trigger: context.trigger,
						stage: 'unconfirmed_returned_id', ...configFingerprint(source) });
				} else if (typeof goal.returnedId === 'string') state.dailyGoal.returnedId = goal.returnedId;
			}
			if (typeof fields.tips === 'string') state.tips = fields.tips;
			if (typeof fields.tipsProbability === 'number' && Number.isFinite(fields.tipsProbability))
				state.tipsProbability = Math.max(0, Math.min(100, fields.tipsProbability));
			for (const key of ['tipsTextColor', 'tipsBackgroundColor'] as const) {
				const value = fields[key];
				if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) state[key] = value;
			}
			for (const key of ['tipsScrollSpeed', 'tipsInterval'] as const) {
				const value = fields[key];
				if (typeof value === 'number' && Number.isFinite(value) && value > 0) state[key] = value;
			}
			if (typeof fields.timezone === 'string') { new Intl.DateTimeFormat('en', { timeZone: fields.timezone }); state.timezone = fields.timezone; }
			if (typeof fields.fullscreenThreshold === 'number') state.fullscreenThreshold = Math.max(55, Math.min(95, fields.fullscreenThreshold));
			if (typeof fields.keyboardGap === 'number' && Number.isFinite(fields.keyboardGap))
				state.keyboardGap = Math.max(0, Math.min(40, Math.round(fields.keyboardGap)));
			if (typeof fields.submitArrowSize === 'number' && Number.isFinite(fields.submitArrowSize))
				state.submitArrowSize = Math.max(16, Math.min(32, Math.round(fields.submitArrowSize)));
			if (typeof fields.submitColor === 'string' && Object.keys(SUBMIT_BLUE_COLORS).includes(fields.submitColor))
				state.submitColor = fields.submitColor as ArrangeState['submitColor'];
			if (typeof fields.detailShadow === 'number' && Number.isFinite(fields.detailShadow))
				state.detailShadow = Math.max(0, Math.min(40, Math.round(fields.detailShadow)));
			if (typeof fields.bodyPlaceholder === 'string') state.bodyPlaceholder = fields.bodyPlaceholder;
			for (const key of ['composerMaxRows', 'bodyMinRows'] as const) {
				const value = fields[key];
				if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) state[key] = value;
			}
			if (fields.completedStyle === 'background' || fields.completedStyle === 'text') state.completedStyle = fields.completedStyle;
			if (fields.rootItemStyle === 'background' || fields.rootItemStyle === 'text' || fields.rootItemStyle === 'none') state.rootItemStyle = fields.rootItemStyle;
			if (typeof fields.completionSound === 'string' && Object.keys(COMPLETION_SOUNDS).includes(fields.completionSound))
				state.completionSound = fields.completionSound as ArrangeState['completionSound'];
			for (const key of ['rowActions', 'detailActions'] as const) {
				const value = fields[key];
				if (strings(value)) state[key] = value.filter((a): a is ArrangeState['rowActions'][number] => (ARRANGE_ACTIONS as readonly string[]).includes(a));
			}
			for (const key of ['showCompletedChildren', 'showHeaderFilter', 'showHeaderSearch', 'showHeaderSettings'] as const) {
				if (typeof fields[key] === 'boolean') state[key] = fields[key];
			}
			if (fields.swipeAction === 'none' || (ARRANGE_ACTIONS as readonly unknown[]).includes(fields.swipeAction))
				state.swipeAction = fields.swipeAction as ArrangeState['swipeAction'];
			if (typeof fields.pullDownClose === 'boolean') state.pullDownClose = fields.pullDownClose;
			for (const key of Object.keys(ARRANGE_NUMBER_SETTINGS) as (keyof typeof ARRANGE_NUMBER_SETTINGS)[]) {
				const value = fields[key], [min, max] = ARRANGE_NUMBER_SETTINGS[key];
				if (typeof value === 'number' && Number.isFinite(value)) state[key] = Math.max(min, Math.min(max, Math.round(value)));
			}
			for (const key of Object.keys(ARRANGE_BREATHE_SETTINGS) as (keyof typeof ARRANGE_BREATHE_SETTINGS)[]) {
				const value = fields[key], [min, max] = ARRANGE_BREATHE_SETTINGS[key];
				if (typeof value === 'number' && Number.isFinite(value)) state[key] = Math.max(min, Math.min(max, value));
			}
			for (const key of Object.keys(ARRANGE_FREE_SIZES) as (keyof typeof ARRANGE_FREE_SIZES)[]) {
				const value = fields[key];
				if (typeof value === 'number' && Number.isFinite(value) && value >= 0) state[key] = value;
			}
			if (typeof fields.rowDividers === 'boolean') state.rowDividers = fields.rowDividers;
			if (fields.selectionColor === 'blue' || fields.selectionColor === 'purple' || fields.selectionColor === 'gold') state.selectionColor = fields.selectionColor;
			if (fields.pinColor === 'gold' || fields.pinColor === 'purple' || fields.pinColor === 'blue') state.pinColor = fields.pinColor;
			if (typeof fields.dateHintColor === 'string' && Object.keys(DATE_HINT_COLORS).includes(fields.dateHintColor))
				state.dateHintColor = fields.dateHintColor as ArrangeState['dateHintColor'];
			} catch (error) {
				if (context.stage !== 'parse_config' && context.stage !== 'validate_config') throw error;
				this.loadedFields = null;
				this.configIssue = new ArrangeConfigError(configFingerprint(source).fingerprint!, error);
				this.trace?.failure('config.invalid', error, { run: context.run, trigger: context.trigger, stage: context.stage, ...configFingerprint(source) });
			}
		} else {
			this.loadedFields = null;
			this.configIssue = new ArrangeConfigError('missing', Error('配置尚未到达'));
			this.trace?.record('config.invalid', { run: context.run, trigger: context.trigger, stage: 'config_missing', fingerprint: 'missing' });
		}
		if (this.configIssue) {
			state = copyState(this.lastGood ?? defaultArrangeState());
			// Cached presentation must never guess today's goal or enable/award rewards.
			state.dailyGoal = null;
			state.rewardsEnabledAt = null;
		}
		// Legacy bytes are presentation/recovery only; never reactivated as authority.
		this.configIssue = new ArrangeConfigError('v2_pending', Error('等待 v2 激活同步'));
		}
		context.stage = 'scan_items';
		const items: ArrangeItem[] = [], archivedCompletions: { path: string; completedAt: string }[] = [];
		const identities = new Map<string, string>();
		const seenIds = new Set<string>();
		let linksChanged = false;
		this.isolatedItems.clear(); this.uncertainIds.clear(); this.uncertainParents.clear(); this.unknownRelations = false;
		const claimIdentity = (fields: Record<string, unknown>, path: string): void => {
			const id = fields.gvid as string;
			seenIds.add(id);
			const duplicate = identities.get(id);
			if (duplicate && duplicate !== path) {
				this.isolatedItems.set(duplicate, '重复身份'); this.uncertainIds.add(id);
				const prior = this.links.get(duplicate); if (prior?.parent) this.uncertainParents.add(prior.parent);
				throw Error('重复身份');
			}
			identities.set(id, path);
			const link = { id, parent: typeof fields.parent === 'string' ? fields.parent : null, slot: pendingSlot(fields) };
			if (!sameValue(this.links.get(path), link)) { this.links.set(path, link); linksChanged = true; }
		};
		const rewards: (RewardRecord & { path: string })[] = [];
		let archivedDailyGoal: { path: string; completedAt: string } | null = null;
		const today = dayKey(new Date(), state.timezone);
		// A refresh that can roll over yesterday's goal still reads business facts live.
		const cached = context.presentation && (!state.dailyGoal || state.dailyGoal.day >= today);
		let hasV2SharedRecords = false;
		for (const file of this.app.vault.getMarkdownFiles()) {
			if (file.path.startsWith(V2_ROOT + '/')) hasV2SharedRecords = true;
			if (![TODO, DONE, HISTORY].some(folder => file.path.startsWith(folder + '/'))) continue;
			const startItems = items.length, startRewards = rewards.length, startArchived = archivedCompletions.length;
			let raw = '', parsed: Record<string, unknown> | undefined;
			try {
			if (file.path.startsWith(`${HISTORY}/`)) {
				// The index may lag a just-completed/undone note. Today's modified
				// files need their real fields; mtime selects reads, never counts completions.
				let fields = this.app.metadataCache?.getFileCache(file)?.frontmatter;
				const changedToday = file.stat && dayKey(new Date(file.stat.mtime), state.timezone) === today;
				// A missing index must not hide completion facts in an older folder.
				if (changedToday || !fields) {
					const source = raw = await this.readItemSource(file, cached);
					fields = getFrontMatterInfo(source).frontmatter.includes('gvkit_arrange') ? documentParts(source).fields : undefined;
				}
				if (fields?.gvkit_arrange === true) { parsed = fields; this.validateItem(fields); claimIdentity(fields, file.path); }
				const history = fields?.repeat_history as RepeatCompletion[] | undefined;
				for (const occurrence of history ?? []) {
					rewards.push({path:file.path, id:occurrence.id, completedAt:occurrence.completed_at, points:occurrence.reward_awarded ?? 0});
					if (dayKey(new Date(occurrence.completed_at), state.timezone) === today) {
						archivedCompletions.push({path:file.path, completedAt:occurrence.completed_at});
						if(state.dailyGoal?.day===today && (fields?.gvid===state.dailyGoal.id || occurrence.id===state.dailyGoal.id)) archivedDailyGoal={path:file.path, completedAt:occurrence.completed_at};
					}
				}
				const record = fields && rewardRecord(fields);
				if (record) rewards.push({...record, path:file.path});
				const completed = Array.isArray(fields?.repeat_history) ? null : fields?.completed_at;
				if (fields?.gvkit_arrange === true && typeof completed === 'string' && Number.isFinite(Date.parse(completed))
					&& dayKey(new Date(completed), state.timezone) === today) {
					archivedCompletions.push({path:file.path, completedAt:completed});
					if (state.dailyGoal?.day === today && fields.gvid === state.dailyGoal.id) archivedDailyGoal = {path:file.path, completedAt:completed};
				}
				continue;
			}
			if (!file.path.startsWith(`${TODO}/`) && !file.path.startsWith(`${DONE}/`)) continue;
			const source = raw = await this.readItemSource(file, cached);
			if (!getFrontMatterInfo(source).frontmatter.includes('gvkit_arrange')) continue;
			const { fields, body } = documentParts(source);
			if (fields.gvkit_arrange !== true) continue;
			parsed = fields;
			this.validateItem(fields);
			const record = rewardRecord(fields);
			if (record) rewards.push({...record, path:file.path});
			if (typeof fields.gvid !== 'string') throw Error(`事项缺少 GVID：${file.basename}`);
			seenIds.add(fields.gvid);
			claimIdentity(fields, file.path);
			const history = (fields.repeat_history ?? []) as RepeatCompletion[];
			const rule = repeatRule(fields.repeat);
			const closed = fields.repeat_closed === true;
			const visible = history.filter(value => !value.archived);
			const last = closed ? visible[visible.length-1] : undefined;
			for (const occurrence of history) {
				rewards.push({path:file.path, id:occurrence.id, completedAt:occurrence.completed_at, points:occurrence.reward_awarded ?? 0});
				if (occurrence.archived) { archivedCompletions.push({path:file.path, completedAt:occurrence.completed_at}); continue; }
				items.push({id:occurrence === last ? fields.gvid : occurrence.id, path:file.path,
					title:occurrence.title, titleMarkup:titleMarkup(occurrence.title, occurrence.title_markup), body:occurrence.body, parent:occurrence.parent, date:occurrence.date,
					completedAt:occurrence.completed_at, rewardPoints:occurrence.reward_points, pinned:false,
					occurrenceOf:fields.gvid, occurrenceId:occurrence.id});
			}
			if (closed) continue;
			items.push({ id: fields.gvid, path: file.path, repeat: rule,
				repeatInstance:typeof fields.repeat_instance === 'string' ? fields.repeat_instance : undefined,
				reopened:Array.isArray(fields.repeat_reopened) && fields.repeat_reopened.length > 0,
				title: typeof fields.title === 'string' ? fields.title : file.basename,
				titleMarkup: titleMarkup(typeof fields.title === 'string' ? fields.title : file.basename, fields.title_markup), body,
				parent: typeof fields.parent === 'string' ? fields.parent : null,
				date: typeof fields.date === 'string' ? fields.date : null,
				completedAt: typeof fields.completed_at === 'string' ? fields.completed_at : null,
				rewardPoints: rewardValue(fields.reward_points),
				specialReminderAt: typeof fields.special_reminder_at === 'string' && Number.isFinite(Date.parse(fields.special_reminder_at)) ? fields.special_reminder_at : null,
				pinned: fields.pinned === true, developmentCompleted: fields.development_completed === true,
				aiExcluded: fields.ai_excluded === true || fields.ai_delegated === false && fields.development_completed !== true, aiPaused: fields.ai_paused === true,
				assignmentSource: (fields.ai_assignment as {discussion?: ArrangeItem['assignmentSource']} | undefined)?.discussion,
				assignmentId: (fields.ai_assignment as {id?: string} | undefined)?.id,
				aiDelegated: fields.ai_delegated === true && fields.development_completed !== true && !fields.completed_at
					&& !fields.repeat_closed && (!fields.ai_assignment || (fields.ai_assignment as {repeat_instance?: string}).repeat_instance === (fields.repeat_instance ?? null)),
				developmentProject: fields.development_project === true });
			} catch (error) {
				items.splice(startItems); rewards.splice(startRewards); archivedCompletions.splice(startArchived);
				this.isolatedItems.set(file.path, '事项属性待确认');
				const cached = this.links.get(file.path);
				const scalar = (key: string): string | undefined => {
					const line = raw.split('\n').find(line => line.startsWith(key + ':'));
					const value = line?.slice(key.length + 1).trim().replace(/^['"]|['"]$/g, '');
					return value && /^[0-9a-f-]{36}$/i.test(value) ? value : undefined;
				};
				const id = typeof parsed?.gvid === 'string' ? parsed.gvid : cached?.id ?? scalar('gvid');
				const parent = typeof parsed?.parent === 'string' ? parsed.parent : cached?.parent ?? scalar('parent');
				if (id) this.uncertainIds.add(id);
				if (parent) this.uncertainParents.add(parent);
				if (!cached && !parsed && !parent) this.unknownRelations = true;
				this.trace?.failure('v2.item.invalid', error, { stage: 'scan_item', run: context.run, trigger: context.trigger,
					itemFingerprint: configFingerprint(file.path).fingerprint, ...configFingerprint(raw || file.path) });
			}
		}
		const healthy = items.filter(item => !this.isolatedItems.has(item.path) && !this.uncertainIds.has(item.id));
		items.splice(0, items.length, ...healthy);
		const byId = new Map(items.map(item => [item.id, item]));
		for (const id of this.uncertainParents) { const parent = byId.get(id)?.parent; if (parent) this.uncertainParents.add(parent); }
		// A missing goal may still be in transit; absence is never completion/deletion.
		if (state.dailyGoal?.id && (!seenIds.has(state.dailyGoal.id) || this.uncertainIds.has(state.dailyGoal.id) || this.uncertainParents.has(state.dailyGoal.id))) {
			this.goalIssue = new ArrangeGoalIssue('dependency'); this.goalIssue.message = '目标相关事项待确认；其他事项可正常使用。';
		}
		try { if (linksChanged) this.storage?.setItem(this.recoveryKey + ':links', JSON.stringify([...this.links])); } catch { /* optional */ }
		this.rewards = rewards.filter(reward => !this.isolatedItems.has(reward.path) && !this.uncertainIds.has(reward.id))
			.map(({path, ...reward}) => reward);
		state.order = pendingOrder(items, state.order);
		// A live ancestor alone never enrolls children. Only display inheritance
		// for a pre-upgrade assignment the director was already following.
		const overview = await readOverview(this.app).catch(() => null);
		for (const item of items) {
			if (item.completedAt || item.developmentCompleted || item.occurrenceOf) continue;
			item.aiHeld = overview?.holds?.[item.id] === (item.assignmentId ?? null);
			const inherited = !item.aiDelegated && !item.aiExcluded && item.parent && overview?.inherited?.[item.id] === item.parent;
			if (!item.aiDelegated && !inherited) continue;
			const seen = new Set([item.id]);
			let parent = item.parent;
			let paused: string | undefined;
			while (parent && !seen.has(parent)) {
				seen.add(parent);
				const ancestor = byId.get(parent);
				if (ancestor?.aiExcluded && !ancestor.aiDelegated) break;
				if (inherited && (ancestor?.aiDelegated || ancestor?.developmentCompleted)) item.aiInherited = true;
				if (ancestor?.aiPaused) paused = ancestor.id;
				if (ancestor?.aiDelegated) item.pausedBy = paused;
				parent = ancestor?.parent ?? null;
			}
		}
		this.items = items;
		this.parentIds.clear();
		for (const item of items) if (item.parent) this.parentIds.add(item.parent);
		this.state = state;
		this.loadedState = copyState(state);
		this.canInitialize = !this.v2.hasLocalData && !this.hasLocalLegacyData()
			&& !this.app.vault.getAbstractFileByPath(ARRANGE_STATE_PATH)
			&& !this.app.vault.getAbstractFileByPath(V2_ACTIVATION)
			&& !hasV2SharedRecords && seenIds.size === 0 && items.length === 0
			&& this.isolatedItems.size === 0 && this.uncertainIds.size === 0
			&& this.uncertainParents.size === 0 && !this.unknownRelations;
		if (!this.configIssue && !this.goalIssue) {
			this.notifiedConfig = null;
			try { this.storage?.removeItem(this.recoveryKey + ':notice'); } catch { /* optional */ }

		}
		this.archivedCompletions = archivedCompletions.filter(value => !this.isolatedItems.has(value.path)).map(value => value.completedAt);
		this.archivedDailyGoalCompletedAt = archivedDailyGoal && !this.isolatedItems.has(archivedDailyGoal.path) ? archivedDailyGoal.completedAt : null;
		if (context.allowRollover && !this.configIssue && !this.goalIssue && state.dailyGoal && state.dailyGoal.day < today) {
			context.stage = 'day_rollover';
			this.trace?.record('day_rollover.start', { run: context.run, trigger: 'dailyGoal_day_changed' });
			const previous = items.find(item => item.occurrenceOf === state.dailyGoal!.id && item.completedAt && dayKey(new Date(item.completedAt),state.timezone)===state.dailyGoal!.day) ?? items.find(item => item.id === state.dailyGoal!.id);
			if (previous && !previous.completedAt) {
				// This explicit daily return is an insertion at the very front, not
				// ordinary top. All other items keep their relative order and pins;
				// subsequent ordinary moves protect their resulting global slots.
				this.materializeCompatibilityParents([previous]);
				state.order = [previous.id, ...state.order.filter(id => id !== previous.id)];
				state.dailyGoal = { day: today, id: null, returnedId: previous.id };
			} else state.dailyGoal = null;
			await this.saveState('day_rollover', previous && !previous.completedAt ? { kind: 'front', ids: [previous.id], pins: [] } : undefined);
			this.trace?.record('day_rollover.ok', { run: context.run });
		}
		context.stage = 'done';
	}
	/** Only already-queued local configuration writes, not remote requests or UI idleness. */
	whenIdle(): Promise<void> { return this.queue.then(() => undefined); }
	refresh(trigger = 'view_reload'): Promise<void> { return this.serial(trigger, async () => {}, true); }
	/** Mapping reads the existing projection without rolling over daily goals. */
	refreshDocument(): Promise<void> { return this.serial('item_document', async () => {}, false, false); }
	facts() { return todayFacts(this.items, this.state, new Date(), this.archivedCompletions); }
	private childSiblings(parentId: string): ArrangeItem[] {
		return this.items.filter(item => item.parent === parentId);
	}
	private defaultChildSlots(parentId: string, order = this.state.order): string[] {
		const siblings = this.childSiblings(parentId);
		const bases = [...new Set(siblings.map(baseIdentity))];
		if (bases.every(id => isUuidV7(id))) return bases.sort((a, b) => a.localeCompare(b));
		const itemBases = new Map(siblings.map(item => [item.id, baseIdentity(item)]));
		const known = new Set<string>();
		const ordered = order.flatMap(id => {
			const base = itemBases.get(id);
			if (!base || known.has(base)) return [];
			known.add(base);
			return [base];
		}).reverse();
		return [...ordered, ...bases.filter(id => !known.has(id)).sort((a, b) => a.localeCompare(b))];
	}
	private childSlots(parentId: string, order = this.state.order): string[] {
		const fallback = this.defaultChildSlots(parentId, order);
		const current = new Set(fallback);
		const saved = this.state.childOrders[parentId];
		if (!saved) return fallback;
		const seen = new Set<string>();
		const kept = saved.filter(id => current.has(id) && !seen.has(id) && !!seen.add(id));
		return [...kept, ...fallback.filter(id => !seen.has(id))];
	}
	private childSlotItems(parentId: string): ArrangeItem[] {
		const siblings = this.childSiblings(parentId);
		return this.childSlots(parentId).map(id => {
			const group = siblings.filter(item => baseIdentity(item) === id);
			const representative = group.find(item => item.id === id) ?? group[0]!;
			return { ...representative, id, pinned: group.some(item => item.pinned && !item.completedAt), completedAt: null };
		});
	}
	/** Complete logical siblings first; completion visibility is the final step. */
	directChildren(parentId: string, includeCompleted = this.state.showCompletedChildren): ArrangeItem[] {
		const siblings = this.childSiblings(parentId);
		const groups = new Map<string, ArrangeItem[]>();
		for (const item of siblings) {
			const base = baseIdentity(item), group = groups.get(base) ?? [];
			group.push(item); groups.set(base, group);
		}
		const expanded = this.childSlots(parentId).flatMap(id =>
			(groups.get(id) ?? []).sort((a, b) => occurrenceIdentity(a).localeCompare(occurrenceIdentity(b))));
		return includeCompleted ? expanded : expanded.filter(item => !item.completedAt);
	}
	private materializeChildOrder(parentId: string): string[] {
		const slots = this.childSlots(parentId);
		this.state.childOrders = { ...this.state.childOrders, [parentId]: slots };
		return slots;
	}
	private hasCompatibilityChildren(parentId: string): boolean {
		return this.childSiblings(parentId).some(item => !isUuidV7(baseIdentity(item)));
	}
	private materializeChangedCompatibilityBaselines(before: string[], after: string[]): void {
		for (const parentId of new Set(this.items.flatMap(item => item.parent ? [item.parent] : []))) {
			if (Object.prototype.hasOwnProperty.call(this.state.childOrders, parentId) || !this.hasCompatibilityChildren(parentId)) continue;
			if (!sameValue(this.defaultChildSlots(parentId, before), this.defaultChildSlots(parentId, after)))
				this.state.childOrders = { ...this.state.childOrders, [parentId]: this.defaultChildSlots(parentId, before) };
		}
	}
	private materializeCompatibilityParents(items: readonly ArrangeItem[]): string[] {
		const changed: string[] = [];
		for (const parentId of new Set(items.flatMap(item => item.parent ? [item.parent] : []))) {
			if (Object.prototype.hasOwnProperty.call(this.state.childOrders, parentId) || !this.hasCompatibilityChildren(parentId)) continue;
			this.state.childOrders = { ...this.state.childOrders, [parentId]: this.defaultChildSlots(parentId) };
			changed.push(parentId);
		}
		return changed;
	}
	private async persistCompatibilityBaselines(items: readonly ArrangeItem[], trigger: string): Promise<void> {
		if (!this.materializeCompatibilityParents(items).length) return;
		// This is display-order metadata, not a prerequisite for completing or
		// editing the item itself. Keep the business action usable if it cannot save.
		try { await this.saveState(trigger); }
		catch { this.state = copyState(this.loadedState); }
	}

	private serial<T>(trigger: string, action: () => Promise<T>, presentation = false, allowRollover = false): Promise<T> {
		ArrangeStore.pendingOperations++;
		const next = this.queue.then(async () => {
			await this.load('before_' + trigger, presentation, allowRollover);
			if (this.goalIssue && trigger === 'setDailyGoal') throw this.goalIssue;
			return await action();
		}).finally(() => { ArrangeStore.pendingOperations--; });
		this.queue = next.catch(() => {});
		return next;
	}
	private hasLocalLegacyData(): boolean {
		if (!this.storage) return true;
		try {
			return this.storage.getItem(this.recoveryKey) !== null
				|| this.storage.getItem(this.recoveryKey + ':links') !== null;
		} catch { return true; }
	}
	private async ensureFolder(path: string): Promise<void> {
		const existing = this.app.vault.getAbstractFileByPath(path);
		if (existing instanceof TFolder) return;
		if (existing) throw Error(`无法初始化：路径「${path}」已存在但不是文件夹`);
		const parent = path.slice(0, path.lastIndexOf('/'));
		if (parent) await this.ensureFolder(parent);
		try { await this.app.vault.createFolder(path); }
		catch (error) {
			if (this.app.vault.getAbstractFileByPath(path) instanceof TFolder) return;
			throw error;
		}
	}
	initialize(): Promise<void> {
		return this.serial('initialize', async () => {
			if (this.v2.projection) return;
			if (!this.canInitialize) throw Error('检测到已有自御数据或配置，不能重新初始化；请等待同步或恢复现有配置');
			for (const path of [TODO, DONE, HISTORY, V2_ROOT, `${V2_ROOT}/ops`]) await this.ensureFolder(path);
			await this.load('initialize_preflight');
			if (this.v2.projection) return;
			if (!this.canInitialize) throw Error('检测到已有自御数据或配置，不能重新初始化；请等待同步或恢复现有配置');
			await this.v2.initialize();
			await this.load('initialize');
			if (!this.v2.projection || this.configIssue) throw Error('初始化未完成，原有文件已保留，请刷新后重试');
		});
	}
	private async requireFolder(path: string): Promise<void> {
		if (!(this.app.vault.getAbstractFileByPath(path) instanceof TFolder))
			throw Error(`自御所需目录「${path}」不存在；首次使用请先初始化自御系统，已有系统请检查同步状态`);
	}
	private pins(): string[] { return this.items.filter(item => item.pinned && !item.completedAt).map(item => item.id); }
	private async saveState(trigger = 'internal', order?: OrderIntent): Promise<void> {
		const changes: Record<string, unknown> = {};
		for (const key of Object.keys(this.state) as (keyof ArrangeState)[]) {
			if (key === 'order' || key === 'achievedDays' || sameValue(this.state[key], this.loadedState[key])) continue;
			if (key === 'childOrders') {
				const before = this.loadedState.childOrders ?? {}, after = this.state.childOrders ?? {};
				for (const parent of new Set([...Object.keys(before), ...Object.keys(after)])) {
					if (!sameValue(before[parent] ?? null, after[parent] ?? null)) changes['childOrder:' + parent] = after[parent] ?? null;
				}
				continue;
			}
			changes[key] = this.state[key];
		}
		for (const day of new Set([...this.state.achievedDays, ...this.loadedState.achievedDays])) {
			if (this.state.achievedDays.includes(day) !== this.loadedState.achievedDays.includes(day)) changes['achieved:' + day] = this.state.achievedDays.includes(day);
		}
		if (this.goalIssue && 'dailyGoal' in changes) throw this.goalIssue;
		// Reconcile only newly observed/restored or now-completed IDs; never a global order snapshot.
		const shared = this.v2.projection?.state.order ?? [], known = new Set(shared);
		const added = this.loadedState.order.flatMap((id, index) => known.has(id) ? [] : [{ id, before: this.loadedState.order[index + 1] }]).reverse();
		const active = new Map(this.items.map(item => [item.id, item]));
		const removed = shared.filter(id => active.get(id)?.completedAt);
		if (!order && (added.length || removed.length) && ['toggle_pin', 'batch_pin_slots'].includes(trigger)) order = {kind:'remove',ids:[],pins:[]};
		if (order) order = { ...order, ...(added.length ? { added } : {}), ...(removed.length ? { removed } : {}) };
		if (!Object.keys(changes).length && !order) return;
		const automatic = trigger === 'day_rollover' || trigger === 'special_reminders'
			? { kind: trigger === 'day_rollover' ? 'rollover' as const : 'reminder' as const, day: dayKey(new Date(), this.state.timezone) } : undefined;
		let projected;
		try { projected = await this.v2.commit(changes, order, automatic); }
		catch (error) { this.state = copyState(this.loadedState); throw error; }
		this.state = clone(projected.state);
		this.state.order = pendingOrder(this.items, this.state.order);
		this.loadedState = copyState(this.state);
	}

	private async readItemSource(file: TFile, cached = false): Promise<string> {
		const raw = cached && typeof this.app.vault.cachedRead === 'function'
			? await this.app.vault.cachedRead(file) : await this.app.vault.read(file);
		if (!getFrontMatterInfo(raw).frontmatter.includes('gvkit_arrange')) return raw;
		try {
			const { fields } = documentParts(raw);
			if (fields.gvkit_arrange !== true) return raw;
			this.validateItem(fields);
			this.history.forget(file.path);
			return raw;
		} catch (error) {
			if (!cached && error instanceof DuplicateCompletion) return this.recoverRepeat(file, raw, documentParts(raw).fields);
			// Other damaged records may still have a recoverable identity.
		}
		// Confirm damaged cached bytes from disk before attempting any repair.
		if (cached) return this.readItemSource(file);
		const repairIdentity = (id: string): string | null => {
			// Identity is stable; title, body, parent, dates and rewards are not.
			if (file.basename !== id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
			const info = getFrontMatterInfo(raw);
			const ids = info.frontmatter.split('\n').filter(line => line.startsWith('gvid:'));
			if (ids.length !== 1) return null;
			const line = ids[0]!;
			const damagedId = line.slice(5).trim().replace(/^['"]|['"]$/g, '');
			if (damagedId.length < 9 || damagedId.length >= id.length || !id.startsWith(damagedId)) return null;
			const start = raw.indexOf(line);
			const candidate = raw.slice(0, start) + 'gvid: ' + id + raw.slice(start + line.length);
			try {
				const { fields } = documentParts(candidate);
				if (fields.gvkit_arrange !== true || fields.gvid !== id) return null;
				this.validateItem(fields);
			} catch { return null; }
			return candidate;
		};
		const known = this.links.get(file.path);
		const candidate = known && repairIdentity(known.id);
		if (candidate) return repairOriginal(this.app, file, raw, candidate);
		return this.history.recover(file, raw, sources => {
			const ids = new Set<string>();
			for (const source of sources) {
				try {
					const { fields } = documentParts(source);
					if (fields.gvkit_arrange !== true) continue;
					this.validateItem(fields); ids.add(fields.gvid as string);
				} catch { /* an invalid snapshot cannot prove identity */ }
			}
			return ids.size === 1 ? repairIdentity([...ids][0]!) : null;
		});
	}

	private async recoverRepeat(file: TFile, raw: string, fields: Record<string, unknown>): Promise<string> {
		const replay = replayedHistory(fields);
		const detail = { itemFingerprint: configFingerprint(file.path).fingerprint, ...configFingerprint(raw),
			occurrenceFingerprint: replay && configFingerprint(replay.occurrence).fingerprint,
			kind: replay ? 'identical' : 'ambiguous', origin: 'unknown', copies: replay?.count, mtime: file.stat?.mtime };
		this.trace?.record('v2.repeat.conflict', detail);
		if (!replay) return raw;
		this.validateItem(replay.unique);
		const select = (date: string): string | null => {
			const restored = replay.recover(raw, date);
			if (!restored) return null;
			const check = documentParts(restored);
			if (check.body !== documentParts(raw).body || !sameValue(check.fields, {...replay.unique, date})) return null;
			this.validateItem(check.fields);
			return restored;
		};
		const apply = async (restored: string, origin: string): Promise<string> => {
			const candidateFingerprint = configFingerprint(restored).fingerprint;
			try {
				const saved = await repairOriginal(this.app, file, raw, restored);
				this.trace?.record(saved === restored ? 'v2.repeat.repair.ok' : 'v2.repeat.repair.mismatch',
					{ ...detail, origin, candidateFingerprint, readbackFingerprint: configFingerprint(saved).fingerprint });
				return saved;
			} catch (error) {
				this.trace?.failure('v2.repeat.repair.fail', error, { ...detail, origin, candidateFingerprint });
				throw error;
			}
		};
		const known = this.links.get(file.path);
		if (known && known.id === fields.gvid && replay.matches(known.slot)) {
			const restored = select(known.slot.date);
			if (restored) return apply(restored, 'last_valid');
		}
		return this.history.recover(file, raw, sources => {
			const dates = new Set<string>();
			for (const source of sources) {
				try {
					const prior = documentParts(source).fields;
					if (prior.gvkit_arrange !== true || prior.gvid !== fields.gvid) continue;
					this.validateItem(prior);
					const slot = pendingSlot(prior);
					if (replay.matches(slot)) dates.add(slot.date);
				} catch { /* A damaged version cannot establish a pending date. */ }
			}
			return dates.size === 1 ? select([...dates][0]!) : null;
		}, restored => apply(restored, 'history'));
	}

	private validateItem(fields: Record<string, unknown>): void {
		if (typeof fields.gvid !== 'string' || !fields.gvid) throw Error('事项身份缺失');
		if (/^[0-9a-f]{8}-/i.test(fields.gvid) && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(fields.gvid)) throw Error('事项身份不完整');
		for (const key of ['parent', 'completed_at', 'date'] as const) if (fields[key] != null && typeof fields[key] !== 'string') throw Error('事项属性类型错误');
		if (fields.completed_at && !Number.isFinite(Date.parse(String(fields.completed_at)))) throw Error('完成时间无效');
		if (fields.date && !validDate(fields.date)) throw Error('事项日期无效');
		if (fields.title_markup !== undefined && typeof fields.title_markup !== 'string') throw Error('事项标题标色无效');
		for (const key of ['repeat_history', 'repeat_reopened'] as const) {
			const records = fields[key]; if (records === undefined) continue;
			if (!Array.isArray(records)) throw Error('重复记录无效');
			const ids = new Set<string>();
			for (const value of records) {
				if (ids.has(value?.id)) {
					if (key === 'repeat_history') throw new DuplicateCompletion('重复记录不完整');
					throw Error('重复记录不完整');
				}
				if (!value || typeof value !== 'object' || typeof value.id !== 'string'
					|| typeof value.completed_at !== 'string' || !Number.isFinite(Date.parse(value.completed_at))
					|| typeof value.title !== 'string' || typeof value.body !== 'string'
					|| (value.title_markup !== undefined && typeof value.title_markup !== 'string')
					|| (value.parent !== null && typeof value.parent !== 'string')
					|| (value.date !== null && !validDate(value.date))
					|| (value.reward_awarded !== undefined && (typeof value.reward_awarded !== 'number' || !Number.isFinite(value.reward_awarded)))) throw Error('重复记录不完整');
				ids.add(value.id);
			}
		}
		repeatRule(fields.repeat);
	}
	sheetSourceReady(root: string): boolean {
		return !this.unknownRelations && !this.uncertainIds.has(root) && !this.uncertainParents.has(root);
	}
	private sheetFile(id: string): TFile {
		const item = this.items.find(value => value.id === id && !value.occurrenceId);
		const file = item && this.app.vault.getAbstractFileByPath(item.path);
		if (!(file instanceof TFile)) throw Error('事项已移动或删除，请刷新后重试');
		return file;
	}
	async getSheetColor(): Promise<SheetColor> {
		await this.whenIdle();
		const file = this.app.vault.getAbstractFileByPath(V2_ROOT + '/' + SHEET_COLOR_FILE);
		return sheetColor(file instanceof TFile ? await this.app.vault.read(file) : undefined);
	}
	setSheetColor(value: SheetColor): Promise<void> {
		return this.serial('setSheetColor', async () => {
			await this.requireFolder(V2_ROOT);
			const path = V2_ROOT + '/' + SHEET_COLOR_FILE;
			const file = this.app.vault.getAbstractFileByPath(path);
			const raw = value + '\n';
			if (file instanceof TFile) {
				await this.app.vault.process(file, current => {
					if (!/^(gold|purple)$/.test(current.trim())) throw Error('钉钉底色配置已变化，请核对后重试');
					return raw;
				});
			} else await this.app.vault.create(path, raw);
		});
	}

	async getSheetPublication(id: string): Promise<{ url: string; noteIndent: number }> {
		const { settings: value } = sheetDocument(await this.app.vault.read(this.sheetFile(id)), id);
		const indent = value.note_indent;
		return {
			url: typeof value.url === 'string' ? value.url : '',
			noteIndent: typeof indent === 'number' && Number.isInteger(indent) && indent >= 1 && indent <= 20 ? indent : 2,
		};
	}
	setSheetPublication(id: string, url: string, noteIndent: number): Promise<void> {
		return this.serial('setSheetPublication', async () => {
			if (!Number.isInteger(noteIndent) || noteIndent < 1 || noteIndent > 20) throw Error('附注缩进请输入 1–20 个全角空格');
			if (!this.sheetSourceReady(id)) throw Error('等待原件同步，请核对事项标题和层级。');
			const file = this.sheetFile(id);
			const source = await this.app.vault.read(file);
			const next = withSheetPublication(source, id, url, noteIndent);
			if (next === source) return;
			await this.app.vault.process(file, latest =>
				latest === source ? next : withSheetPublication(latest, id, url, noteIndent));
		});
	}

	private requireDependencies(id: string): void {
		if (this.uncertainIds.has(id) || this.uncertainParents.has(id)
			|| (this.unknownRelations && this.items.some(item => item.parent === id))) throw Error('相关事项待确认，请先修正异常事项后重试');
	}

	private file(id: string): TFile {
		const item = this.items.find(item => item.id === id);
		const file = item && this.app.vault.getAbstractFileByPath(item.path);
		if (!(file instanceof TFile)) throw Error('事项已移动或删除，请刷新后重试');
		return file;
	}
	/** Resolve the same visible occurrence as the item view without opening or loading other items. */
	discussionSource(file: TFile, fields: Record<string, unknown>, body: string) {
		if (![TODO, DONE, HISTORY].some(folder => file.path.startsWith(folder + '/')) || fields.gvkit_arrange !== true) return;
		this.validateItem(fields);
		const id = String(fields.gvid);
		if (this.isolatedItems.has(file.path) || this.items.some(m => m.id === id && m.path !== file.path)) throw Error();
		const history = (fields.repeat_history ?? []) as RepeatCompletion[];
		const last = fields.repeat_closed ? [...history].reverse().find(record => !record.archived) ?? history[history.length - 1] : undefined;
		if (fields.repeat_closed && !last) throw Error();
		const instance = last?.id ?? (typeof fields.repeat_instance === 'string' ? fields.repeat_instance : undefined);
		return { identity: { item: id, instance }, title: last?.title ?? String(fields.title ?? ''), itemNote: last?.body ?? body };
	}
	/** Read only the saved item or occurrence, never the live editor draft. */
	async discussionMaterial(item: ArrangeItem, mode: 'chat' | 'assign') {
		const { fields, body } = documentParts(await this.app.vault.read(this.file(item.id)));
		if (fields.gvkit_arrange !== true || fields.gvid !== (item.occurrenceOf ?? item.id)) throw Error();
		const record = item.occurrenceId
			? (fields.repeat_history as RepeatCompletion[] | undefined)?.find(r => r.id === item.occurrenceId)
			: fields;
		if (!record || typeof record.title !== 'string' || (!item.occurrenceId &&
			(fields.repeat_closed || (fields.repeat_instance ?? undefined) !== item.repeatInstance))) throw Error();
		const note = item.occurrenceId ? String(record.body ?? '') : body;
		return mode === 'chat' ? { title: record.title, itemNote: note }
			: { title: record.title, ownerNote: delegationNote(note).owner };
	}

	/** Append the document link to the latest ordinary item's note. */
	appendDocumentLink(id: string, link: string): Promise<void> {
		return this.serial('appendDocumentLink', async () => {
			const item = this.items.find(value => value.id === id);
			if (!item || item.repeat || item.occurrenceOf) throw Error('重复事项不能发布到外置信息库');
			await this.app.vault.process(this.file(id), source => {
				const { fields, body } = documentParts(source);
				if (repeatRule(fields.repeat)) throw Error('重复事项不能发布到外置信息库');
				if (body.split(/\r?\n/).includes(link)) return source;
				return markdown(fields, body + (body && !body.endsWith('\n\n') ? (body.endsWith('\n') ? '\n' : '\n\n') : '') + link + '\n');
			});
			await this.load();
		});
	}
	private async patch(id: string, changes: Record<string, unknown>, edit?: { base: NoteBase; local: NoteText }): Promise<NoteText | undefined> {
		let written: NoteText | undefined;
		const file = this.file(id);
		await this.app.vault.process(file, source => {
			const { fields, body } = documentParts(source);
			const item = this.items.find(value => value.id === id)!;
			const occurrence = item.occurrenceId ? (fields.repeat_history as RepeatCompletion[] | undefined)?.find(value => value.id === item.occurrenceId) : undefined;
			if (item.occurrenceId && !occurrence) throw Error('这次完成已被撤销，请刷新');
			let nextBody = body;
			if (edit) {
				const { base, local } = edit;
				if (fields.gvkit_arrange !== true || fields.gvid !== base.gvid || item.occurrenceId !== base.occurrenceId
					|| (!occurrence && (fields.repeat_closed === true || (fields.repeat_instance ?? undefined) !== base.repeatInstance)))
					throw Error('事项已变化，请刷新后重试');
				const record = occurrence ?? fields;
				const raw = occurrence?.body ?? body;
				const { owner, feedback } = paneNote({ ...item, body: raw });
				const diskTitle = titleMarkup(typeof record.title === 'string' ? record.title : file.basename, record.title_markup).replace(/\r\n?/g, '\n');
				const diskBody = owner.replace(/\r\n?/g, '\n');
				const title = mergeNoteText(base.title, local.title, diskTitle);
				const merged = mergeNoteText(base.body, local.body, diskBody);
				if (title === null || merged === null) throw new NoteConflict({ title: diskTitle, body: raw }, diskBody);
				if (title !== diskTitle) {
					const plain = plainArrangeTitle(title).trim();
					if (!plain) throw Error('标题不能为空');
					Object.assign(changes, { title: plain, title_markup: title.trim() });
				}
				if (merged !== diskBody) {
					if (occurrence) occurrence.body = merged;
					else nextBody = feedback ? merged + '\n\n' + feedback : merged;
				}
				written = { title: title === diskTitle ? title : title.trim(), body: merged };
			}
			if (occurrence) Object.assign(occurrence, changes);
			else {
				// Single and batch mark changes cannot revive an old grant.
				if ('development_completed' in changes && (fields.ai_delegated === true || item.aiInherited || fields.ai_paused === true)) {
					fields.ai_delegated = false;
					fields.ai_excluded = true;
					delete fields.ai_paused;
				}
				if ('parent' in changes && fields.ai_delegated !== true) fields.ai_excluded = true;
				Object.assign(fields, changes);
				const reopened = (fields.repeat_reopened as RepeatCompletion[] | undefined)?.find(value => value.id === fields.repeat_instance);
				if (reopened) {
					for (const key of ['title', 'title_markup', 'parent'] as const) if (key in changes) Object.assign(reopened, {[key]:changes[key]});
					if (nextBody !== body) reopened.body = nextBody;
				}
			}
			return markdown(fields, nextBody);
		});
		return written;
	}

	private checkDiscussion(item: ArrangeItem | undefined, source: ArrangeItem['assignmentSource'], expected?: ArrangeItem) {
		if (!item || !expected || (item.occurrenceOf ?? item.id) !== (expected.occurrenceOf ?? expected.id)
			|| item.occurrenceId !== expected.occurrenceId || item.repeatInstance !== expected.repeatInstance
			|| item.assignmentId !== expected.assignmentId || item.completedAt !== expected.completedAt
			|| item.title !== expected.title || item.parent !== expected.parent || item.aiPaused !== expected.aiPaused)
			throw Error('事项已变化，请重新确认');
		if (source && (source.item !== item.id || this.items.some(other => other.assignmentSource?.item === source.item
			&& (other.assignmentSource.message === source.message || source.round && other.assignmentSource.round === source.round)))) throw Error('请核对已有交办');
	}

	create(title: string, parent: string | null, date: string | null = null, onParentRestored?: () => void, repeat: RepeatRule | null = null, delegate = false,
		fromTalk?: { expected: ArrangeItem; body: string; discussion?: ArrangeItem['assignmentSource'] }): Promise<string> {
		return this.serial('create', async () => {
			if (this.canInitialize) throw Error('请先初始化自御系统');
			if (!title.trim()) throw Error('请填写事项');
			const chosenParent = this.items.find(value => value.id === parent);
			if (fromTalk) this.checkDiscussion(chosenParent, fromTalk.discussion, fromTalk.expected);
			if (delegate && !canAssignChild(chosenParent)) throw Error('上级交办已变化，输入已保留');
			if (chosenParent?.occurrenceOf) parent = chosenParent.occurrenceOf;
			await this.requireFolder(TODO);
			await this.requireFolder('settings/gvkit');
			repeat=repeatRule(repeat);
			if (repeat) {if(!validDate(date)) throw Error('请选择重复日期');nextRepeatDate(date,repeat);}
			const id = createGvid();
			if (!validParent(this.items, id, parent)) throw Error('上级事项已不存在');
			const completedParent = chosenParent?.completedAt ? chosenParent : this.items.find(item => item.id === parent && item.completedAt);
			// Only the direct parent follows the existing manual undo contract.
			const parentFile = completedParent ? this.file(completedParent.id) : null;
			let parentUndo: { before: string; after: string } | undefined;
			const oldOrder = [...this.state.order];
			const path = `${TODO}/${id}.md`;
			try {
				if (completedParent) await this.changeCompletion(completedParent.id, false, undefined, (before, after) => { parentUndo = {before, after}; });
				// The Markdown item is the durable source of truth. Save it before
				// the optional global-order update so an order conflict cannot block creation.
				const instance = repeat ? createGvid() : undefined;
				await this.app.vault.create(path, markdown({ gvid: id, gvkit_arrange: true,
					title: title.trim(), parent, date, completed_at: null, pinned: false,
					...(repeat ? { repeat, repeat_instance: instance } : {}),
					...(delegate ? assignment(title.trim(), fromTalk?.body ?? '', parent, instance, fromTalk?.discussion) : { ai_excluded: true }) }, fromTalk?.body ?? ''));
				if (!this.configIssue) {
					this.state.order = moveInOrder(this.state.order, this.items, id);
					await this.saveState('create', { kind: 'move', ids: [id], pins: this.pins() });
				}
				// When order is awaiting confirmation, load() appends the new ID
				// through pendingOrder(); the item remains usable on every device.
				await this.load();
			} catch (error) {
				if (this.app.vault.getAbstractFileByPath(path) instanceof TFile)
					throw new ArrangeCreateError(completedParent
						? '下级已保存，上级已恢复未完成；刷新查看，勿重复提交'
						: '事项已保存，但刷新或顺序同步未完成；刷新查看，勿重复提交', id);
				if (!completedParent) throw error;
				// Roll back only this undo, never later content or a newer completion.
				try {
					if (parentFile && parentUndo) {
						const undo = parentUndo, before = documentParts(undo.before), after = documentParts(undo.after);
						const keys = [...new Set([...Object.keys(before.fields), ...Object.keys(after.fields)])]
							.filter(key => !sameValue(before.fields[key], after.fields[key]));
						if (parentFile.path !== completedParent.path && this.app.vault.getAbstractFileByPath(completedParent.path)) throw Error('原路径已占用');
						await this.app.vault.process(parentFile, source => {
							if (source === undo.after) return undo.before;
							const current = documentParts(source);
							if (current.fields.gvid !== after.fields.gvid || current.fields.gvkit_arrange !== true
								|| keys.some(key => !sameValue(current.fields[key], after.fields[key]))) throw Error('上级状态已有后续变更');
							for (const key of keys) {
								if (key in before.fields) current.fields[key] = before.fields[key];
								else delete current.fields[key];
							}
							return markdown(current.fields, current.body);
						});
						if (parentFile.path !== completedParent.path) await this.app.fileManager.renameFile(parentFile, completedParent.path);
					}
					this.state.order = oldOrder;
					if (!this.configIssue)
						await this.saveState('create_restore', { kind: 'remove', ids: [id], pins: [] });
					await this.load();
				} catch {
					throw Error('新增出错，未创建下级；上级状态恢复出错，请刷新检查；输入已保留');
				}
				throw error;
			}
			if (completedParent) onParentRestored?.();
			return id;
		});
	}
	edit(id: string, styledTitle: string, body: string, parent?: string | null, base?: NoteBase): Promise<NoteText> {
		const original = this.items.find(item => item.id === id);
		const start = base ?? (original && noteBase(original));
		return this.serial('edit', async () => {
			if (!start) throw Error('事项已变化，请刷新后重试');
			const changes: Record<string, unknown> = {};
			if (parent !== undefined && parent !== original?.parent) {
				const target = this.items.find(value => value.id === parent)?.occurrenceOf ?? parent;
				if (!validParent(this.items, id, target)) throw Error('不能将自己或自己的下级设为上级');
				changes.parent = target;
			}
			try {
				const written = await this.patch(id, changes, { base: start, local: { title: styledTitle, body } });
				await this.load();
				return written!;
			} catch (error) {
				if (error instanceof NoteConflict) await this.load();
				throw error;
			}
		});
	}
	setParent(id: string, parent: string | null): Promise<void> {
		return this.serial('setParent', async () => {
			parent=this.items.find(value=>value.id===parent)?.occurrenceOf ?? parent;
			if (!validParent(this.items, id, parent)) throw Error('不能将自己或自己的下级设为上级');
			await this.patch(id, { parent });
			await this.load();
		});
	}
	complete(id: string, done: boolean): Promise<boolean> {
		const expected = this.items.find(item => item.id === id);
		return this.serial('complete', () => this.changeCompletion(id, done, expected));
	}
	private async changeCompletion(id: string, done: boolean, expected?: ArrangeItem, onWrite?: (before: string, after: string) => void): Promise<boolean> {
		const folder = done ? DONE : TODO;
		await this.requireFolder(folder);
		const item = this.items.find(item => item.id === id);
		if (!item || Boolean(item.completedAt) === done) return false;
		if (expected && (expected.date !== item.date || expected.occurrenceId !== item.occurrenceId || expected.repeatInstance !== item.repeatInstance)) return false;
		if (done) {
			this.requireDependencies(id);
			const parents = [id], visited = new Set(parents);
			for (const parent of parents) {
				for (const child of this.items.filter(value => value.parent === parent)) {
					if (visited.has(child.id)) continue;
					if (!child.completedAt) throw Error('需先完成所有下级事项');
					visited.add(child.id); parents.push(child.id);
				}
			}
		}
		const sourceFields = documentParts(await this.app.vault.read(this.file(id))).fields;
		await this.persistCompatibilityBaselines(
			this.items.filter(candidate => baseIdentity(candidate) === baseIdentity(item)), 'completion_child_order');
		if (item.repeat || item.occurrenceId || Array.isArray(sourceFields.repeat_history)) {
			return this.changeRepeatCompletion(item, done, onWrite);
		}
		const destination = `${folder}/${this.file(id).name}`;
		if (destination !== item.path && this.app.vault.getAbstractFileByPath(destination)) throw Error('目标目录已有同名文件，事项未改动');
		if (done && !this.state.rewardsEnabledAt && !this.configIssue) {
			this.state.rewardsEnabledAt = new Date().toISOString();
			await this.saveState('complete_enable_rewards');
		}
		const completedAt = done ? new Date().toISOString() : null;
		let changed = false;
		await this.app.vault.process(this.file(id), source => {
			const {fields, body} = documentParts(source);
			this.validateItem(fields);
			if (fields.gvkit_arrange !== true || fields.gvid !== item.id || (fields.date ?? null) !== item.date
				|| (fields.completed_at ?? null) !== item.completedAt || fields.repeat || Array.isArray(fields.repeat_history)) return source;
			const next = markdown({...fields, completed_at:completedAt, pinned:false,
				reward_completed_at:completedAt, reward_awarded:done ? rewardValue(fields.reward_points) : null}, body);
			onWrite?.(source, next);
			changed = true;
			return next;
		});
		if (!changed) { await this.load(); return false; }
		const file = this.file(id);
		await this.app.fileManager.renameFile(file, `${folder}/${file.name}`);
		await this.load();
		if (!this.configIssue) await this.saveState('complete', { kind: done ? 'remove' : 'move', ids: [id], pins: this.pins() });
		return true;
	}

	/** One atomic Markdown process commits both the completion and its successor. */
	private async changeRepeatCompletion(item: ArrangeItem, done: boolean, onWrite?: (before: string, after: string) => void): Promise<boolean> {
		if (done && !this.state.rewardsEnabledAt && !this.configIssue) {
			this.state.rewardsEnabledAt = new Date().toISOString();
			await this.saveState('complete_enable_rewards');
		}
		let changed = false, candidate = '';
		const target = this.file(item.id);
		const detail: ArrangeTraceDetail = { origin: 'local', trigger: done ? 'complete' : 'undo',
			itemFingerprint: configFingerprint(target.path).fingerprint,
			occurrenceFingerprint: configFingerprint(item.occurrenceId ?? item.repeatInstance ?? '').fingerprint };
		await this.app.vault.process(target, source => {
			detail.sourceFingerprint = configFingerprint(source).fingerprint;
			const {fields, body} = documentParts(source);
			this.validateItem(fields);
			if (fields.gvkit_arrange !== true || fields.gvid !== (item.occurrenceOf ?? item.id)) return source;
			const history = (fields.repeat_history ?? []) as RepeatCompletion[];
			const reopened = (fields.repeat_reopened ?? []) as RepeatCompletion[];
			if (!done) {
				const index = history.findIndex(value => value.id === item.occurrenceId);
				if (index < 0) return source;
				if (!reopened.length && fields.repeat_closed !== true) {
					fields.repeat_resume = fields.date ?? null;
					fields.repeat_resume_instance=fields.repeat_instance ?? createGvid();
				}
				reopened.push(history.splice(index,1)[0]!);
				reopened.sort((a,b)=>(a.date ?? '').localeCompare(b.date ?? ''));
				fields.date = reopened[0]!.date;
				fields.repeat_instance=reopened[0]!.id;
				fields.repeat_closed = false;
			} else {
				if (fields.repeat_closed || fields.date !== item.date || fields.repeat_instance !== item.repeatInstance) return source;
				const rule = repeatRule(fields.repeat);
				const prior = reopened.shift();
				const completedAt = new Date().toISOString();
				const styled = prior?.title_markup ?? (typeof fields.title_markup === 'string' ? fields.title_markup : undefined);
				const occurrence: RepeatCompletion = {id:prior?.id ?? (typeof fields.repeat_instance === 'string' ? fields.repeat_instance : createGvid()), date:item.date,
					title:prior?.title ?? String(fields.title ?? item.title), ...(styled ? { title_markup: styled } : {}), body:prior?.body ?? body, parent:prior ? prior.parent : (typeof fields.parent === 'string' ? fields.parent : null), completed_at:completedAt,
					reward_points:prior?.reward_points ?? rewardValue(fields.reward_points), reward_awarded:prior?.reward_awarded ?? rewardValue(fields.reward_points)};
				if (history.some(value => value.id === occurrence.id)) throw Error('这次完成已存在，请刷新后检查完成记录');
				history.push(occurrence);
				if (prior) {
					if (reopened.length) {fields.date = reopened[0]!.date;fields.repeat_instance=reopened[0]!.id;}
					else if (Object.prototype.hasOwnProperty.call(fields,'repeat_resume')) {
						fields.date=fields.repeat_resume;
						fields.repeat_instance=fields.repeat_resume_instance ?? createGvid();
						delete fields.repeat_resume; delete fields.repeat_resume_instance;
					} else fields.repeat_closed=true;
				} else if (rule && validDate(item.date)) {fields.date=nextRepeatDate(item.date,rule);fields.repeat_instance=createGvid();}
				else fields.repeat_closed=true;
			}
			fields.repeat_history=history;
			fields.repeat_reopened=reopened;
			fields.completed_at=fields.repeat_closed ? history[history.length-1]?.completed_at ?? null : null;
			if(fields.repeat_closed) {fields.date=history[history.length-1]?.date ?? null;fields.pinned=false;delete fields.repeat_instance;}
			fields.reward_completed_at=null; fields.reward_awarded=null;
			const file=this.file(item.id), destination=`${fields.repeat_closed ? DONE : TODO}/${file.name}`;
			if(destination!==file.path && this.app.vault.getAbstractFileByPath(destination)) throw Error('目标目录已有同名文件，事项未改动');
			const next = markdown(fields,body);
			candidate = next;
			detail.candidateFingerprint = configFingerprint(next).fingerprint;
			onWrite?.(source, next);
			changed=true;
			return next;
		}).catch(error => {
			this.trace?.failure('v2.repeat.write.fail', error, detail);
			throw error;
		});
		if(changed) {
			const file=this.file(item.id);
			const saved = await this.app.vault.read(file).catch(error => {
				this.trace?.failure('v2.repeat.readback.fail', error, detail);
				throw error;
			});
			this.trace?.record(saved === candidate ? 'v2.repeat.write.ok' : 'v2.repeat.write.mismatch',
				{ ...detail, readbackFingerprint: configFingerprint(saved).fingerprint });
			const fields=documentParts(saved).fields;
			const destination=`${fields.repeat_closed ? DONE : TODO}/${file.name}`;
			if(file.path!==destination) await this.app.fileManager.renameFile(file,destination);
		}
		await this.load();
		return changed;
	}
	/** Explicit edits replace future cadence, while real undone occurrences remain to be corrected. */
	private reschedule(fields: Record<string, unknown>, date: string | null, rule: RepeatRule | null): boolean {
		const previous=repeatRule(fields.repeat);
		if (fields.date===date && sameRepeatCadence(previous,rule)) return false;
		fields.date=date;
		if (rule || previous || 'repeat' in fields) fields.repeat=rule ? {...rule,anchor:date!} : null;
		const reopened=(fields.repeat_reopened ?? []) as RepeatCompletion[];
		if (reopened.length) {
			reopened[0]!.date=date;
			if (rule && validDate(date)) {
				fields.repeat_resume=nextRepeatDate(date,fields.repeat as RepeatRule);
				fields.repeat_resume_instance ??=createGvid();
			} else {delete fields.repeat_resume;delete fields.repeat_resume_instance;}
		}
		if (rule) fields.repeat_instance ??=createGvid();
		return true;
	}
	setRepeat(id: string, value: RepeatRule | null, date: string | null): Promise<void> {
		return this.serial('setRepeat', async () => {
			const rule=repeatRule(value);
			if (rule && !validDate(date)) throw Error('请先选择日期');
			if (rule) nextRepeatDate(date!,rule);
			const item=this.items.find(item=>item.id===id);
			if (!item || item.completedAt) throw Error('请在待执行事项上设置重复');
			await this.app.vault.process(this.file(id),source=>{
				const {fields,body}=documentParts(source);
				return this.reschedule(fields,date,rule) ? markdown(fields,body) : source;
			});
			await this.load();
		});
	}

 enableRewards(): Promise<void> {
  return this.serial('enableRewards', async () => {
   if (!this.state.rewardsEnabledAt) { this.state.rewardsEnabledAt = new Date().toISOString(); await this.saveState('enable_rewards'); }
  });
 }
 setReward(id: string, points: number): Promise<void> {
  return this.serial('setReward', async () => {
   if (![0, 1, 2, 3, 5, 8].includes(points)) throw Error('请选择奖励点数');
   await this.app.vault.process(this.file(id), source => {
    const { fields, body } = documentParts(source);
    const item=this.items.find(value=>value.id===id);
    if (item?.occurrenceId) {
     const occurrence=(fields.repeat_history as RepeatCompletion[]).find(value=>value.id===item.occurrenceId);
     if (!occurrence) throw Error('这次完成已被撤销，请刷新');
     occurrence.reward_points=points; occurrence.reward_awarded=points;
     return markdown(fields,body);
    }
    const reopened=(fields.repeat_reopened as RepeatCompletion[] | undefined)?.find(value=>value.id===fields.repeat_instance);
    if (reopened) { reopened.reward_points=points; reopened.reward_awarded=points; }
    // Correct only this explicit award. Old completed notes are never backfilled.
    const changes = rewardRecord(fields) ? { reward_awarded: points } : {};
    return markdown({ ...fields, reward_points: points, ...changes }, body);
   });
   await this.load();
  });
 }

	private async writeDate(id: string, date: string | null): Promise<void> {
		if (date!==null && !validDate(date)) throw Error('请选择有效日期');
		const item=this.items.find(value=>value.id===id);
		if (item?.occurrenceId) await this.patch(id,{date});
		else await this.app.vault.process(this.file(id),source=>{
			const {fields,body}=documentParts(source);
			const rule=date ? repeatRule(fields.repeat) : null;
			return this.reschedule(fields,date,rule) ? markdown(fields,body) : source;
		});
	}
	private async changeDate(id: string, date: string | null): Promise<void> {
		await this.writeDate(id, date);
		await this.load();
	}
	setDate(id: string, date: string | null): Promise<void> {
		return this.serial('setDate',()=>this.changeDate(id,date));
	}
	setDailyGoal(id: string): Promise<void> {
		return this.serial('setDailyGoal', async () => {
			this.requireDependencies(id);
			const item = this.items.find(item => item.id === id);
			const day = dayKey(new Date(), this.state.timezone);
			if (!item || (item.completedAt && dayKey(new Date(item.completedAt), this.state.timezone) !== day))
				throw Error('请选择未完成或今天完成的事项');
			const completedOccurrence=item.occurrenceId ? item : this.items.find(value=>value.occurrenceOf===id && value.completedAt && dayKey(new Date(value.completedAt),this.state.timezone)===day);
			if (!completedOccurrence) await this.changeDate(id,day);
			this.state.dailyGoal = { ...this.state.dailyGoal, day, id:item.occurrenceOf ?? id };
			await this.saveState('set_daily_goal');
			await this.load();
		});
	}
	archive(id: string): Promise<void> {
		return this.serial('archive', async () => {
			const item=this.items.find(value=>value.id===id);
			if (item?.occurrenceId) { await this.patch(id,{archived:true}); await this.load(); return; }
			const file = this.file(id);
			const day = dayKey(new Date(), this.state.timezone);
			const year = `${HISTORY}/${day.slice(0, 4)}`, month = `${year}/${day.slice(5, 7)}`;
			const destination = `${month}/${file.name}`;
			if (this.app.vault.getAbstractFileByPath(destination)) throw Error('历史目录已有同名文件，事项未归档');
			await this.requireFolder(HISTORY);
			for (const path of [year, month]) {
				if (!this.app.vault.getAbstractFileByPath(path)) await this.app.vault.createFolder(path);
				await this.requireFolder(path);
			}
			// A move preserves the original Markdown and every completion fact.
			await this.app.fileManager.renameFile(file, destination);
			await this.load();
			if (!this.configIssue) await this.saveState('archive', { kind: 'remove', ids: [id], pins: [] });
		});
	}
	/** Called only on actual presentation, never on background load/refresh. */
	enter(trigger = 'enter'): Promise<void> {
		// Only a real presentation performs daily rollover; loads and ordinary
		// item actions must remain read-only with respect to business-day state.
		return this.serial(trigger, async () => {
			if (this.configIssue) return;
			if (!this.state.rewardsEnabledAt) { this.state.rewardsEnabledAt = new Date().toISOString(); await this.saveState('enable_rewards'); }
			const day = dayKey(new Date(), this.state.timezone);
			if (this.state.specialReminderDay === day) return;
			const previous = copyState(this.state);
			const nextOrder = reminderTopInOrder(previous.order, this.items);
			this.trace?.record('special_reminders.start', { trigger });
			this.materializeChangedCompatibilityBaselines(previous.order, nextOrder);
			this.state = { ...this.state, order: nextOrder, specialReminderDay: day };
			try {
				await this.saveState('special_reminders', sameValue(previous.order, this.state.order) ? undefined : { kind: 'top', ids: this.state.order.filter(id => this.items.some(item => item.id === id && item.specialReminderAt && !item.completedAt)), pins: this.pins() });
				this.trace?.record('special_reminders.ok', { trigger });
			}
			catch {
				this.state = previous;
				throw Error('特别提醒置顶未保存，请重新进入自御重试');
			}
		}, false, true);
	}
	toggleSpecialReminder(id: string): Promise<void> {
		return this.serial('toggleSpecialReminder', async () => {
			const item = this.items.find(item => item.id === id);
			if (!item || item.completedAt || item.occurrenceId) return;
			await this.patch(id, { special_reminder_at: item.specialReminderAt ? null : new Date().toISOString() });
			await this.load();
		});
	}

	private togglePinInScope(id: string, parentScope?: string): Promise<void> {
		return this.serial(parentScope ? 'togglePinChild' : 'togglePin', async () => {
			const item = this.items.find(item => item.id === id);
			if (!item || item.completedAt || (parentScope !== undefined && item.parent !== parentScope)) return;
			const previous = JSON.stringify(this.state.childOrders);
			if (parentScope !== undefined) this.materializeChildOrder(parentScope);
			else this.materializeCompatibilityParents([item]);
			if (JSON.stringify(this.state.childOrders) !== previous) {
				try { await this.saveState('toggle_pin'); }
				catch { this.state = copyState(this.loadedState); }
			}
			await this.patch(id, { pinned: !item.pinned }); await this.load();
			await this.saveState('toggle_pin');
		});
	}
	togglePin(id: string): Promise<void> { return this.togglePinInScope(id); }
	togglePinChild(parentId: string, id: string): Promise<void> { return this.togglePinInScope(id, parentId); }
	toggleDevelopmentCompleted(id: string): Promise<void> {
		return this.serial('toggleDevelopmentCompleted', async () => {
			const item = this.items.find(item => item.id === id);
			if (!item || item.completedAt) return;
			await this.patch(id, { development_completed: !item.developmentCompleted });
			await this.load();
		});
	}
	setDelegation(id: string, delegated: boolean | null, paused = false, input?: NoteText,
		fromTalk?: { expected: ArrangeItem; discussion: NonNullable<ArrangeItem['assignmentSource']> }): Promise<void> {
		return this.serial('setDelegation', async () => {
			try {
				await this.app.vault.process(this.file(id), source => {
					const { fields, body } = documentParts(source);
					if (fields.gvid !== id || fields.gvkit_arrange !== true) throw Error();
					if (delegated) {
						const item = this.items.find(i => i.id === id);
						if (!item || fields.completed_at || fields.repeat_closed || item.occurrenceOf) throw Error();
						if (fromTalk) {
							this.checkDiscussion(item, fromTalk.discussion, fromTalk.expected);
							if (fields.title !== item.title || (fields.parent ?? null) !== item.parent
								|| (fields.repeat_instance ?? undefined) !== item.repeatInstance
								|| (fields.ai_assignment as {id?: string} | undefined)?.id !== item.assignmentId
								|| (fields.ai_delegated === true && fields.development_completed !== true)
								|| item.aiInherited || item.aiHeld || item.pausedBy) throw Error();
						}
						const title = input ? (fromTalk ? input.title : plainArrangeTitle(input.title)).trim() : item.title;
						if (!title) throw Error();
						Object.assign(fields, assignment(title, input?.body ?? body, item.parent, item.repeatInstance, fromTalk?.discussion));
						delete fields.ai_excluded;
					} else if (delegated === false) {
						fields.ai_delegated = false;
						fields.ai_excluded = true;
					}
					if (delegated === null || !delegated || fields.ai_paused === true) fields.ai_paused = paused;
					return markdown(fields, body);
				});
				await this.load();
				const updated = this.items.find(item => item.id === id);
				if (!updated || updated.aiPaused !== paused || (delegated !== null && updated.aiDelegated !== delegated)) throw Error();
			} catch { throw Error('交办状态保存出错，请刷新后重试'); }
		});
	}
	toggleDevelopmentProject(id: string): Promise<void> {
		return this.serial('toggleDevelopmentProject', async () => {
			const item = this.items.find(item => item.id === id);
			if (!item) return;
			await this.patch(id, { development_project: !item.developmentProject });
			await this.load();
		});
	}
	move(id: string, before?: string, after = false): Promise<void> {
		return this.serial('move', async () => {
			if (!this.state.order.includes(id)) return;
			const previous = this.state.order;
			const next = moveInOrder(previous, this.items, id, before, after);
			this.materializeChangedCompatibilityBaselines(previous, next);
			this.state.order = next;
			await this.saveState('move', { kind: 'move', ids: [id], before, after, pins: this.pins() });
		});
	}
	moveChild(parentId: string, id: string, before?: string, after = false): Promise<void> {
		return this.serial('moveChild', async () => {
			const item = this.items.find(candidate => candidate.id === id);
			const target = before ? this.items.find(candidate => candidate.id === before) : undefined;
			if (!item || item.parent !== parentId || item.pinned || (before && target?.parent !== parentId)) return;
			const slots = this.materializeChildOrder(parentId);
			const nextSlots = moveInOrder(slots, this.childSlotItems(parentId), baseIdentity(item), target && baseIdentity(target), after);
			this.state.childOrders = { ...this.state.childOrders, [parentId]: nextSlots };
			const previous = this.state.order;
			// Completed rows have a child slot but no position in the active main list.
			const next = previous.includes(id) && !item.completedAt && !target?.completedAt
				? moveInOrder(previous, this.items, id, before, after) : previous;
			this.state.order = next;
			const changed = !sameValue(previous, next);
			await this.saveState('move_child', changed ? { kind: 'move', ids: [id], before, after, pins: this.pins() } : undefined);
			if (!sameValue(this.state.childOrders[parentId], nextSlots)) throw Error('子事项顺序未能保存，请刷新后重试');
		});
	}
	/** Top releases only the target pin slot; all other pinned ranks stay fixed. */
	top(id: string): Promise<void> {
		return this.serial('top', async () => {
			if (!this.state.order.includes(id) || this.state.order[0] === id) return;
			const previous = this.state.order;
			const next = topInOrder(previous, this.items, [id]);
			if (next.every((value, index) => value === previous[index])) return;
			this.materializeChangedCompatibilityBaselines(previous, next);
			this.state.order = next;
			try { await this.saveState('top', { kind: 'top', ids: [id], pins: this.pins() }); }
			catch (error) { this.state.order = previous; throw error; }
		});
	}
	topChild(parentId: string, id: string): Promise<void> {
		return this.serial('topChild', async () => {
			const item = this.items.find(candidate => candidate.id === id);
			if (!item || item.parent !== parentId || item.completedAt) return;
			const slots = this.materializeChildOrder(parentId);
			const nextSlots = topInOrder(slots, this.childSlotItems(parentId), [baseIdentity(item)]);
			this.state.childOrders = { ...this.state.childOrders, [parentId]: nextSlots };
			const previous = this.state.order;
			const next = topInOrder(previous, this.items, [id]);
			this.state.order = next;
			const changed = !sameValue(previous, next);
			await this.saveState('top_child', changed ? { kind: 'top', ids: next.filter(value => value === id), pins: this.pins() } : undefined);
			if (!sameValue(this.state.childOrders[parentId], nextSlots)) throw Error('子事项顺序未能保存，请刷新后重试');
		});
	}
	private async batchSaved(item: ArrangeItem, action: ArrangeBatchAction, order?: string[], parentScope?: string, childOrder?: string[]): Promise<boolean> {
		if(action.kind==='top'){
			const projection = await this.v2.load();
			return !!projection && sameValue(pendingOrder(this.items, projection.state.order), order)
				&& (parentScope === undefined || sameValue(projection.state.childOrders[parentScope], childOrder));
		}
		const fields=documentParts(await this.app.vault.read(this.file(item.id))).fields;
		if(fields.gvid!==(item.occurrenceOf??item.id))return false;
		const record=item.occurrenceId?(fields.repeat_history as RepeatCompletion[]).find(value=>value.id===item.occurrenceId):fields;
		if(!record)return false;
		const key=action.kind==='pin'?'pinned':action.kind==='developmentCompleted'?'development_completed':action.kind;
		const value=(record as Record<string,unknown>)[key];
		return action.kind==='pin'||action.kind==='developmentCompleted'?(value===true)===action.value:(value??null)===action.value;
	}
	/** One user-selected batch, on the same serial queue and Markdown truth as single actions. */
	applyBatch(targets: readonly ArrangeBatchTarget[], action: ArrangeBatchAction,
		progress?: (done: number, total: number) => void, parentScope?: string): Promise<ArrangeBatchResult> {
		return this.serial('batch_' + action.kind, async () => {
			const unique = [...new Map(targets.map(item => [item.id, item])).values()];
			const current = unique.map(expected => {
				const item = this.items.find(item => item.id === expected.id);
				if (!item || item.occurrenceId !== expected.occurrenceId || item.repeatInstance !== expected.repeatInstance)
					throw Error('事项已变化，请重新选择');
				return item;
			});
			if (!current.length) throw Error('请先选择事项');
			if (parentScope !== undefined && current.some(item => item.parent !== parentScope)) throw Error('子事项已变化，请重新选择');
			if (['top', 'pin', 'developmentCompleted'].includes(action.kind) && current.some(item => item.completedAt))
				throw Error('含已完成事项，请先取消选择');
			if (action.kind === 'top' && this.state.dailyGoal?.day === this.facts().day) {
				const goal=this.items.find(item=>item.occurrenceOf===this.state.dailyGoal!.id&&item.completedAt
					&&dayKey(new Date(item.completedAt),this.state.timezone)===this.state.dailyGoal!.day)
					??this.items.find(item=>item.id===this.state.dailyGoal!.id);
				if(current.some(item=>item.id===goal?.id))throw Error('今天特产事项固定显示，不能置顶');
			}
			if (action.kind === 'date') {
				if (action.value !== null && !validDate(action.value)) throw Error('请选择有效日期');
				if (action.value === null && current.some(item => !item.occurrenceId && item.repeat))
					throw Error('重复事项需单独清除日期');
			}
			if (action.kind === 'parent') {
				const value=action.value;
				const parent = this.items.find(item => item.id === value)?.occurrenceOf ?? value;
				action = { kind: 'parent', value: parent };
				if (current.some(item => !validParent(this.items, item.id, parent)))
					throw Error('不能将自己或自己的下级设为上级');
			}
			const result: ArrangeBatchResult = { applied: [], failed: [] };
			let expectedOrder:string[]|undefined, expectedChildOrder:string[]|undefined;
			if (action.kind === 'top') {
				const previous = this.state.order, next = topInOrder(previous, this.items, current.map(item => item.id));
				expectedOrder=next;
				try {
					if (parentScope !== undefined) {
						const slots = this.materializeChildOrder(parentScope);
						expectedChildOrder = topInOrder(slots, this.childSlotItems(parentScope), current.map(baseIdentity));
						this.state.childOrders = { ...this.state.childOrders, [parentScope]: expectedChildOrder };
					} else this.materializeChangedCompatibilityBaselines(previous, next);
					this.state.order = next;
					const orderChanged = next.some((id, index) => id !== previous[index]);
					await this.saveState('batch_top', orderChanged
						? { kind: 'top', ids: next.filter(id => current.some(item => item.id === id)), pins: this.pins() } : undefined);
					if (parentScope !== undefined && !sameValue(this.state.childOrders[parentScope], expectedChildOrder))
						throw Error('子事项顺序未能保存，请刷新后重试');
					result.applied = current.map(item => item.id);
				} catch (error) {
					this.state.order = previous;
					let saved = false, uncertain = false;
					try {
						saved = await this.batchSaved(current[0]!,action,next,parentScope,expectedChildOrder);
					} catch { uncertain = true; }
					if (saved) { this.state.order = next; result.applied = current.map(item => item.id); }
					else result.failed = current.map(item => ({ id: item.id, title: item.title,
						message: error instanceof Error ? error.message : '保存出错', uncertain }));
				}
			} else {
				if (action.kind === 'pin') {
					const previous = JSON.stringify(this.state.childOrders);
					if (parentScope !== undefined) this.materializeChildOrder(parentScope);
					else this.materializeCompatibilityParents(current);
					const childChanged = JSON.stringify(this.state.childOrders) !== previous;
				// Pin state is item data. Its optional order baseline must not block it.
					if (childChanged || action.value && current.some(item => !item.pinned)) {
						try { await this.saveState('batch_pin_slots'); }
						catch { this.state = copyState(this.loadedState); }
					}
				}
				const wanted=action.value;
				const field = action.kind === 'pin' ? 'pinned' : action.kind === 'developmentCompleted' ? 'development_completed' : action.kind;
				for (const item of current) {
					const matches = (value: unknown) => action.kind === 'pin' || action.kind === 'developmentCompleted'
						? (value === true) === wanted : (value ?? null) === wanted;
					const value = action.kind === 'developmentCompleted' ? item.developmentCompleted : action.kind === 'pin' ? item.pinned : action.kind === 'date' ? item.date : item.parent;
					try {
						if (!matches(value)) {
							if (action.kind === 'date') await this.writeDate(item.id, action.value);
							else await this.patch(item.id, { [field]: action.value });
						}
						result.applied.push(item.id);
					} catch (error) {
						let saved = false, uncertain = false;
						try {
							saved = await this.batchSaved(item,action);
						} catch { uncertain = true; }
						if (saved) result.applied.push(item.id);
						else result.failed.push({ id: item.id, title: item.title, message: error instanceof Error ? error.message : '保存出错', uncertain });
					}
					progress?.(result.applied.length + result.failed.length, current.length);
				}
			}
			try { await this.load(); } catch (error) {
				result.refreshError = error instanceof Error ? error.message : '刷新出错';
				const committed=result.applied;result.applied=[];
				for(const id of committed){
					const item=current.find(item=>item.id===id)!;let saved=false,uncertain=false;
					try{saved=await this.batchSaved(item,action,expectedOrder,parentScope,expectedChildOrder);}catch{uncertain=true;}
					if(saved)result.applied.push(id);
					else result.failed.push({id,title:item.title,message:uncertain?'结果待确认，请重试读回':'目标值尚未保存',uncertain});
				}
			}
			return result;
		});
	}
	configure(changes: Partial<Omit<ArrangeState, 'order' | 'childOrders' | 'achievedDays'>>): Promise<void> {
		return this.serial('configure', async () => {
			if ('order' in changes || 'childOrders' in changes) throw Error('请通过移动事项调整顺序');
			Object.assign(this.state, changes); await this.saveState('configure');
		});
	}
	setAchieved(day: string, achieved: boolean): Promise<void> {
		return this.serial('setAchieved', async () => {
			if (achieved && this.isolatedItems.size) throw Error('部分事项待确认，暂不能确认全部达成');
			this.state.achievedDays = this.state.achievedDays.filter(value => value !== day);
			if (achieved) this.state.achievedDays.push(day);
			await this.saveState('set_achieved');
		});
	}
}
