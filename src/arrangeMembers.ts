import { Modal, setIcon, type App } from 'obsidian';
import { devicePage, recoverDevice, TalkError, talkRequest, type Change, type Roster } from './arrangeTalkClient';

export function renderMembers(root: HTMLElement, state: Roster, change: (data: Change) => void) {
	root.empty();
	const chips = root.createDiv('gvkit-talk-chips');
	const action = (host: HTMLElement, label: string, icon: string, data: Omit<Change, 'revision'>) => {
		const button = host.createEl('button', { attr: { type: 'button', 'aria-label': label, title: label } });
		setIcon(button, icon);
		button.onclick = () => change({ revision: state.revision, ...data });
	};
	for (const [index, member] of state.members.entries()) {
		const seat = member.id;
		const chip = chips.createDiv('gvkit-talk-chip');
		chip.createSpan({ text: seat + '号' });
		const select = chip.createEl('select', { attr: { 'aria-label': seat + '号讨论者' } });
		for (const { key, label } of state.models) select.createEl('option', { text: label, value: key });
		select.value = member.profile;
		select.onchange = () => change({ action: 'select', seat, revision: state.revision, profile: select.value });
		if (index) action(chip, '移除' + seat + '号讨论者', 'x', { action: 'remove', seat });
	}
	action(root, '添加讨论者', 'plus', { action: 'add' });
}

export function recoveryButton(app: App, host: HTMLElement, refresh: () => void) {
	const open = host.createEl('button', { text: '恢复本机', attr: { 'aria-label': '恢复本机' } });
	open.onclick = () => {
		const modal = new Modal(app);
		modal.setTitle('恢复本机');
		const root = modal.contentEl;
		root.createEl('p', { text: '首次使用请先等个人库同步。若本人已撤销设备，可单独恢复本机，其他设备仍停用。' });
		root.createEl('a', { text: '前往个人控制台生成新密钥', attr: { href: devicePage, target: '_blank', rel: 'noopener noreferrer' } });
		const key = root.createEl('input', { type: 'password', attr: { autocomplete: 'off', placeholder: '粘贴新设备密钥' } });
		const apply = root.createEl('button', { text: '仅恢复本机', cls: 'mod-cta' });
		const status = root.createDiv({ attr: { role: 'status' } });
		apply.onclick = async () => {
			apply.disabled = true;
			status.textContent = '正在核实…';
			try {
				await recoverDevice(app, key.value.trim());
				modal.close();
				refresh();
			} catch (e) {
				status.textContent = e instanceof TalkError ? e.message : '核实出错，请重试';
			} finally { apply.disabled = false; }
		};
		modal.onClose = () => { key.value = ''; };
		modal.open();
	};
}

export function defaultMembers(app: App) {
	const modal = new Modal(app);
	modal.setTitle('新群默认讨论者');
	const root = modal.contentEl.createDiv('gvkit-talk-members is-defaults');
	const status = modal.contentEl.createDiv({ attr: { role: 'status' } });
	let current: Roster | undefined;
	let timer = 0;
	let tries = 0;
	modal.onClose = () => window.clearTimeout(timer);
	const load = async (data?: Change) => {
		status.textContent = data ? '正在保存…' : '正在加载…';
		root.inert = true;
		try {
			current = await talkRequest<Roster>(app, undefined, 'defaults', data);
			status.textContent = data ? '已保存' : '';
		} catch (e) {
			status.textContent = e instanceof Error ? e.message : '加载出错';
			if (e instanceof TalkError && e.status === 401 && (current || tries >= 11)) {
				status.textContent = '请检查个人库同步。若已撤销，可单独恢复本机。';
				recoveryButton(app, status, () => void load());
			}
			if (!data && modal.contentEl.isConnected && ++tries < 12) timer = window.setTimeout(() => void load(), 2200);
			else {
				const refresh = status.createEl('button', { text: '刷新' });
				refresh.onclick = () => void load();
			}
		} finally {
			if (current) renderMembers(root, current, load);
			root.inert = false;
		}
	};
	modal.open();
	void load();
}
