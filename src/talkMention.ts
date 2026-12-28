import type { Mention, Roster } from './arrangeTalkClient';

export function mentionText(target: Mention) {
	return '@' + target.seat + '号 · ' + target.label;
}

/** Only an explicit selection addresses a seat. Plain @ characters stay in the message. */
export class TalkMention {
	private popup?: HTMLElement;
	private cursor = 0;
	private waitingAt?: number;
	private composing = false;
	constructor(private input: HTMLTextAreaElement, private roster: () => Roster | undefined,
		private select: (target: Mention) => void) {
		input.addEventListener('compositionstart', () => { this.composing = true; this.hide(); });
		input.addEventListener('compositionend', event => {
			this.composing = false;
			if (event.data === '@') this.open();
		});
		input.addEventListener('input', e => {
			const event = e as InputEvent;
			this.hide();
			if (!this.composing && !event.isComposing && event.data === '@' && event.inputType !== 'insertFromPaste') this.open();
		});
		input.addEventListener('click', () => this.hide());
		input.addEventListener('blur', () => this.hide());
	}

	hide() { this.waitingAt = undefined; this.popup?.remove(); this.popup = undefined; }
	rosterChanged() {
		const { input, waitingAt } = this;
		this.hide();
		if (waitingAt !== undefined && input.ownerDocument.activeElement === input &&
			input.selectionStart === waitingAt && input.selectionEnd === waitingAt) this.open();
	}
	private open() {
		this.hide();
		const { input } = this;
		const roster = this.roster();
		const at = input.selectionStart - 1;
		if (input.value[at] !== '@' || /[a-z0-9._%+-]/i.test(input.value[at - 1] ?? '')) return;
		if (!roster?.members.length) { this.waitingAt = input.selectionStart; return; }
		const menu = this.popup = input.parentElement!.createDiv({ cls: 'gvkit-mention-list',
			attr: { role: 'listbox', 'aria-label': '点名讨论者' } });
		this.cursor = 0;
		for (const { id: seat, profile } of roster.members) {
			const target = { seat, profile, label: roster.models.find(model => model.key === profile)?.label ?? profile };
			const row = menu.createEl('button', { text: mentionText(target), attr: { type: 'button', role: 'option' } });
			row.onmousedown = event => event.preventDefault();
			row.onclick = () => {
				if (this.popup !== menu || input.value[at] !== '@') return;
				this.hide();
				input.value = input.value.slice(0, at) + input.value.slice(at + 1);
				input.focus();
				input.setSelectionRange(at, at);
				this.select(target);
			};
		}
		this.highlight();
	}
	private highlight() {
		Array.from(this.popup!.children).forEach((row, index) => {
			row.setAttribute('aria-selected', String(index === this.cursor));
			if (index === this.cursor) row.scrollIntoView?.({ block: 'nearest' });
		});
	}
	key(event: KeyboardEvent) {
		if (this.composing || event.isComposing || event.keyCode === 229) return true;
		if (!this.popup) {
			if (this.waitingAt !== undefined && !['Control', 'Meta', 'Alt', 'Shift'].includes(event.key)) this.hide();
			return false;
		}
		const { key } = event;
		if (!['Escape', 'ArrowDown', 'ArrowUp', 'Enter', 'Tab'].includes(key)) {
			if (!['Control', 'Meta', 'Alt', 'Shift'].includes(key)) this.hide();
			return false;
		}
		event.preventDefault();
		event.stopPropagation();
		const entries = this.popup.children;
		if (key === 'Escape') this.hide();
		else if (key === 'ArrowDown' || key === 'ArrowUp') {
			this.cursor = (this.cursor + (key === 'ArrowDown' ? 1 : -1) + entries.length) % entries.length;
			this.highlight();
		} else if (!event.repeat) (entries[this.cursor] as HTMLButtonElement).click();
		return true;
	}
}
