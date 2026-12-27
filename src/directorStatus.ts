import type { App } from 'obsidian';
import type { ArrangeItem } from './arrangeCore';

export const STATUS_PATH = 'settings/gvkit/director-status.md';
export const WAKE_PATH = 'settings/gvkit/director-wakes.md';
export const SCHEDULE_PATH = 'settings/gvkit/director-schedule.md';
const SCHEDULE_MARK = '<!-- gvkit-director-schedule -->';
export type Schedule = { paused: boolean; revision: string };
export type ScheduleRequest = { base: string; paused: boolean; at: number };

export const stages = {
	owner: '需要我处理', review: '等待我验收', running: '正在执行', waiting: '等待执行', paused: '已暂停',
} as const;
type Stage = keyof typeof stages;
export type Wake = { id: string; at: number; round: number; why: string };
export type Overview = { checked: number; published?: number; schedule?: Schedule; errors: number; states: Record<string, Stage>;
	inherited?: Record<string, string>; holds?: Record<string, string | null>; wakes?: Wake[] };

const reasons = new Map(Object.entries({
	new: '新交办，先核对是否已有人在办',
	check: '再次核对是否已有承办',
	change: '重新交办或确认了新要求',
	family: '子项有变化，复核整体进度',
	work: '确认无人承办，开始推进',
	result: '承办会话交回结果，核实交付',
	verify: '已报告完成，核验交付依据',
	review: '收到新输入，核对要求是否改变',
	handoff: '承办会话请求主任介入',
	resume: '发现未解决的问题，接续原工作',
	due: '到了约定的复查时间',
	incomplete: '回执不完整，核实实际结果',
	interrupted: '继续上次中断的核对',
	repeat_check: '未识别交付依据，再次核对进展',
	repeat_verify: '未识别交付依据，再次复核交付',
	question: '询问进度后触发核对',
	additional: '同轮追加意见后再次核对',
}));
export function wakeReason(why: string) {
	return reasons.get(why) ?? '本次原因未记录';
}

// Keep the overview useful even when an old producer omitted the log or the
// optional log is damaged. Never display missing data as zero activity.
export type WakeLog = { updated: number; wakes: Wake[] };
export function recentWakes(data: Pick<Overview, 'wakes'> | null | undefined, now = Date.now()) {
	if (!Array.isArray(data?.wakes)) return null;
	let partial = false;
	const seen = new Set<string>();
	const byId = new Map<string, Wake[]>();
	for (const w of data.wakes) {
		if (!w || typeof w.id !== 'string' || !w.id || !Number.isSafeInteger(w.at) || w.at <= 0 ||
			!Number.isSafeInteger(w.round) || w.round < 1 || typeof w.why !== 'string') {
			partial = true;
			continue;
		}
		const age = now - w.at * 1000;
		const key = w.id + '/' + w.round;
		if (age < 0 || age >= 86400000 || seen.has(key)) continue;
		seen.add(key);
		if (!byId.has(w.id)) byId.set(w.id, []);
		byId.get(w.id)!.push(w);
	}
	const groups = Array.from(byId, ([id, rows]) => ({ id, rows: rows.sort((a,b) => b.at-a.at || b.round-a.round) }));
	groups.sort((a,b) => b.rows[0]!.at-a.rows[0]!.at);
	return partial && !seen.size ? null : { total: seen.size, groups, partial };
}

// A complete-looking overview can arrive before the independent log or vice versa.
// Compare publication times, not the full inspection time or the number of rows.
export function newestWakeLog(previous: WakeLog | undefined, data: Overview | null | undefined, log: WakeLog | null) {
	const main = data?.wakes && { updated: data.published ?? data.checked, wakes: data.wakes };
	let best = previous;
	for (const candidate of [log, main]) {
		if (!candidate || candidate.updated * 1000 > Date.now() + 60000 || (best && best.updated > candidate.updated)) continue;
		const decoded = recentWakes(candidate);
		if (decoded && !decoded.partial) best = candidate;
	}
	return best;
}

function parseRecord(raw: string, marker: string) {
	const source = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
	if (!source.startsWith(marker + '\n')) throw Error('主任记录格式出错');
	return JSON.parse(source.slice(marker.length + 1));
}

async function readRecord(app: App, path: string, marker: string) {
	const file = app.vault.getFileByPath(path);
	// A newly synced file may be on disk before mobile Vault indexing finishes.
	const raw = file ? await app.vault.read(file)
		: await app.vault.adapter?.exists(path) ? await app.vault.adapter.read(path) : null;
	return raw === null ? null : parseRecord(raw, marker);
}

export async function readWakeLog(app: App): Promise<WakeLog | null> {
	const log = await readRecord(app, WAKE_PATH, '<!-- gvkit-director-wakes -->');
	if (!log) return null;
	if (!Number.isSafeInteger(log.updated) || log.updated <= 0 || log.updated * 1000 > Date.now() + 60000 ||
		!Array.isArray(log.wakes)) throw Error('唤醒明细格式出错');
	return log;
}

function emptySettings(value: unknown) {
	return !!value && value.constructor === Object && Object.keys(value).length === 0;
}

function validRequest(value: Partial<ScheduleRequest> | null): value is ScheduleRequest {
	return !!value && typeof value.paused === 'boolean' && typeof value.base === 'string'
		&& /^[0-9a-f]{32}$/.test(value.base) && Number.isSafeInteger(value.at)
		&& Object.keys(value).length === 3;
}

export async function readScheduleRequest(app: App): Promise<ScheduleRequest | null> {
	const value = await readRecord(app, SCHEDULE_PATH, SCHEDULE_MARK);
	if (emptySettings(value)) return null;
	if (!validRequest(value)) throw Error('定时设置尚未同步');
	return value;
}

export function pendingRequest(request: ScheduleRequest | null, schedule: Schedule) {
	return request?.base === schedule.revision && request.paused !== schedule.paused &&
		Date.now() / 1000 - request.at < 120;
}

export async function requestSchedule(app: App, schedule: Schedule) {
	const file = app.vault.getFileByPath(SCHEDULE_PATH);
	if (!file) throw Error('定时设置尚未同步');
	const request: ScheduleRequest = { base: schedule.revision, paused: !schedule.paused, at: Math.floor(Date.now()/1000) };
	// Never write the status, an entrusted item, or an unrelated note.
	await app.vault.process(file, raw => {
		if (file.path !== SCHEDULE_PATH) throw Error('定时设置位置已变更');
		const prev = parseRecord(raw, SCHEDULE_MARK);
		if (!emptySettings(prev) &&
			(!validRequest(prev) || pendingRequest(prev, schedule) || prev.at > request.at)) throw Error('请等待定时设置同步');
		return SCHEDULE_MARK + '\n' + JSON.stringify(request) + '\n';
	});
	return request;
}

export async function readOverview(app: App): Promise<Overview | null> {
	const value = await readRecord(app, STATUS_PATH, '<!-- gvkit-director-status -->');
	if (value === null) return null;
	if (!Number.isSafeInteger(value?.checked) || value.checked <= 0 || !Number.isSafeInteger(value.errors) ||
		value.errors < 0 || !value.states || typeof value.states !== 'object' || Array.isArray(value.states) ||
		Object.values(value.states).some(s => typeof s !== 'string' || !Object.prototype.hasOwnProperty.call(stages, s)))
		throw Error('主任状态数据不完整');
	if (!Number.isSafeInteger(value.published) || value.published < value.checked) delete value.published;
	if (typeof value.schedule?.paused !== 'boolean' || typeof value.schedule.revision !== 'string'
		|| !/^[0-9a-f]{32}$/.test(value.schedule.revision)) delete value.schedule;
	return value;
}
export function stale(data: Overview) {
	const age = Date.now() - (data.schedule?.paused ? data.published ?? data.checked : data.checked) * 1000;
	return age > 15 * 60_000 || age < -60_000;
}
export function checkLabel(data: Overview | null | undefined) {
	if (data === undefined) return '读取检查时间出错，请检查同步';
	if (!data) return '尚未收到检查记录';
	const last = new Date(data.checked * 1000).toLocaleString('zh-CN', { month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hour12:false });
	const health = stale(data) ? '检查记录未更新' : data.schedule?.paused ? '定时已暂停' : data.errors ? data.errors + ' 项检查出错' : '运行正常';
	return health + ' · 上次检查 ' + last;
}
export function stageOf(item: ArrangeItem, data?: Overview | null): Stage {
	if (item.developmentCompleted) return 'review';
	if (item.aiPaused || item.aiHeld || item.pausedBy) return 'paused';
	const status = data?.states[item.id];
	return status === 'review' && (item.aiDelegated || item.aiInherited) ? 'waiting' : status ?? 'waiting';
}
