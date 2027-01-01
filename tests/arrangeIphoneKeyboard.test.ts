import assert from 'node:assert/strict';
import test from 'node:test';
import { iphoneKeyboardButton } from '../src/arrangeIphoneKeyboard.ts';

test('only the native keyboard button is detached, restores current commands without reverting edits', () => {
	const keyboardButton = { role: 'keyboard' }, link = { role: 'link' }, attach = { role: 'attach' };
	const writes: unknown[][] = [];
	const buttons = { slot: 'toolbar', buttons: [link, keyboardButton],
		setButtons(list: {role: string}[]) { writes.push(list); this.buttons = list; } };
	const toggle = iphoneKeyboardButton({ mobileToolbar: { buttons, keyboardButton } } as any);
	assert.equal(toggle(true), true);
	assert.deepEqual(buttons.buttons, [link]);
	assert.equal(toggle(true), true);
	assert.equal(writes.length, 1);
	buttons.buttons = [attach, link, keyboardButton]; // Host recompiles the toolbar.
	assert.equal(toggle(true), true);
	assert.deepEqual(buttons.buttons, [attach, link]);
	toggle(false);
	assert.deepEqual(buttons.buttons, [attach, link, keyboardButton]);
	assert.equal(buttons.buttons[2], keyboardButton);
	toggle(false);
	assert.equal(writes.length, 3);
});

test('a replacement keyboard from Obsidian is neither removed nor duplicated on exit', () => {
	const key = { role: 'keyboard' }, other = { role: 'keyboard' };
	const buttons = { slot: 'toolbar', buttons: [key], setButtons(list: { role: string }[]) { this.buttons = list; } };
	const toggle = iphoneKeyboardButton({ mobileToolbar: { buttons, keyboardButton: key } } as any);
	toggle(true);
	buttons.buttons.push(other);
	toggle(false);
	assert.deepEqual(buttons.buttons, [other]);
	assert.equal(buttons.buttons[0], other);
	assert.equal(toggle(true), false);
});

test('unsupported toolbar is left intact', () => {
	for (const app of [{}, { mobileToolbar: { keyboardButton: { role: 'keyboard' }, buttons: { slot: 'toolbar' } } }]) {
		const before = structuredClone(app);
		const toggle = iphoneKeyboardButton(app as any);
		assert.equal(toggle(true), false);
		toggle(false);
		assert.deepEqual(app, before);
	}
});
