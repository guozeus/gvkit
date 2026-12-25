import type { App } from 'obsidian';
import type { ArrangeItem } from './arrangeCore';

export const STATUS_PATH = 'settings/gvkit/director-status.md';
export const stages = {
	owner: '需要我处理', review: '等待我验收', running: '正在执行', waiting: '等待执行', paused: '已暂停',
} as const;
type Stage = keyof typeof stages;
export type Wake = { id: string; at: number; round: number; why: string };
export type Overview = { checked: number; errors: number; states: Record<string, Stage>; wakes?: Wake[] };

const reasons = new Map(Object.entries({
	new: '新交办，先核对是否已有人在办',
	check: '再次核对是否已有承办',
	change: '事项要求有更新',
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
export function recentWakes(data: Overview | null | undefined, now = Date.now()) {
	if (!Array.isArray(data?.wakes)) return null;
	const seen = new Set<string>();
	const byId = new Map<string, Wake[]>();
	for (const w of data.wakes) {
		if (!w || typeof w.id !== 'string' || !w.id || !Number.isSafeInteger(w.at) || w.at <= 0 ||
			!Number.isSafeInteger(w.round) || w.round < 1 || typeof w.why !== 'string') return null;
		const age = now - w.at * 1000;
		const key = w.id + '/' + w.round;
		if (age < 0 || age >= 86400000 || seen.has(key)) continue;
		seen.add(key);
		if (!byId.has(w.id)) byId.set(w.id, []);
		byId.get(w.id)!.push(w);
	}
	const groups = Array.from(byId, ([id, rows]) => ({ id, rows: rows.sort((a,b) => b.at-a.at || b.round-a.round) }));
	groups.sort((a,b) => b.rows.length-a.rows.length || b.rows[0]!.at-a.rows[0]!.at);
	return { total: seen.size, groups };
}

export async function readOverview(app: App): Promise<Overview | null> {
	const file = app.vault.getFileByPath(STATUS_PATH);
	if (!file) return null;
	const raw = await app.vault.read(file);
	const marker = '<!-- gvkit-director-status -->\n';
	if (!raw.startsWith(marker)) throw Error('主任状态格式出错');
	const value = JSON.parse(raw.slice(marker.length));
	if (!Number.isSafeInteger(value?.checked) || value.checked <= 0 || !Number.isSafeInteger(value.errors) ||
		value.errors < 0 || !value.states || typeof value.states !== 'object' || Array.isArray(value.states) ||
		Object.values(value.states).some(s => typeof s !== 'string' || !Object.prototype.hasOwnProperty.call(stages, s)))
		throw Error('主任状态数据不完整');
	return value;
}
export function stale(data: Overview) {
	const age = Date.now() - data.checked * 1000;
	return age > 15 * 60_000 || age < -60_000;
}
export function checkLabel(data: Overview | null | undefined) {
	if (data === undefined) return '读取检查时间出错，请检查同步';
	if (!data) return '尚未收到检查记录';
	const last = new Date(data.checked * 1000).toLocaleString('zh-CN', { month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hour12:false });
	const health = data.errors ? data.errors + ' 项检查出错' : stale(data) ? '检查记录未更新' : '运行正常';
	return health + ' · 上次检查 ' + last;
}
export function stageOf(item: ArrangeItem, data?: Overview | null): Stage {
	if (item.aiPaused || item.pausedBy) return 'paused';
	const status = data?.states[item.id];
	if (status === 'paused' || status === 'owner') return status;
	if (item.developmentCompleted && status !== 'running') return 'review';
	return status ?? 'waiting';
}
