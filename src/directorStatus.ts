import type { App } from 'obsidian';
import type { ArrangeItem } from './arrangeCore';

export const STATUS_PATH = 'settings/gvkit/director-status.md';
export const stages = {
	owner: '需要我处理', review: '等待我验收', running: '正在执行', waiting: '等待执行', paused: '已暂停',
} as const;
type Stage = keyof typeof stages;
export type Overview = { checked: number; errors: number; states: Record<string, Stage> };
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
