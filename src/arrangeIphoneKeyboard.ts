import type { App } from 'obsidian';

// Obsidian 1.16 renders the keyboard button separately from the configured commands.
// Only detach that exact runtime object while Arrange supplies its own dismiss action.
// Never change the user's toolbar settings, native interface, or document commands.
type Button = { role?: string };
type ButtonGroup = {
	slot: string;
	buttons: Button[];
	setButtons(buttons: Button[]): void;
};
type Host = App & { mobileToolbar?: { buttons?: ButtonGroup; keyboardButton?: Button } };

export function iphoneKeyboardButton(app: App) {
	let held: { group: ButtonGroup; key: Button; index: number } | undefined;
	return (hide: boolean): boolean => {
		const toolbar = (app as Host).mobileToolbar;
		const group = toolbar?.buttons, key = toolbar?.keyboardButton;
		try {
			if (held && (!hide || held.group !== group || held.key !== key)) {
				const saved = held;
				held = undefined;
				if (group === saved.group && key === saved.key && !group.buttons.some(b => b.role === 'keyboard')) {
					const next = group.buttons.slice();
					next.splice(saved.index, 0, saved.key);
					group.setButtons(next);
				}
			}
			if (!hide || !key || key.role !== 'keyboard' || group?.slot !== 'toolbar' ||
				!Array.isArray(group.buttons) || typeof group.setButtons !== 'function') return false;
			const index = group.buttons.indexOf(key);
			if (index >= 0) {
				held = { group, key, index };
				group.setButtons(group.buttons.filter(button => button !== key));
			}
			return !!held && !group.buttons.includes(key);
		} catch (error) {
			// The independent layout inset keeps submit usable on incompatible hosts.
			console.warn('gvkit: could not adjust iPhone keyboard button', error);
			return false;
		}
	};
}
