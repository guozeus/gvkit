import assert from 'node:assert/strict';
import test from 'node:test';
import { EditorView } from '@codemirror/view';
import { Window } from 'happy-dom';
import { caretScroll, iphoneDocumentViewport } from '../src/iphoneDocumentViewport.ts';

test('a visible caret stays put even at the toolbar edge, including on a new line', () => {
	for (const bottom of [100, 252, 278, 450, 456]) {
		assert.equal(caretScroll(80, 456, bottom - 20, bottom, 26), 0);
	}
	assert.equal(caretScroll(80, 456, 76, 96, 26), -4);
});

test('keyboard rise keeps the upper caret and moves covered lines proportionally with three lines below', () => {
	const landed = (y: number) => y - caretScroll(80, 456, y - 20, y, 26, 844);
	assert.equal(landed(180), 180);
	assert.ok(Math.abs(landed(460) - 267) <= 1);
	assert.ok(Math.abs(landed(610) - 341) <= 1);
	assert.ok(landed(785) > landed(610) && landed(785) <= 456 - 3 * 26);
});

test('after obstruction use the current line height, limited only by the space for the caret', () => {
	for (const height of [22, 26, 31.5, 37]) {
		const y = 476 - caretScroll(80, 455.98, 456, 476, height);
		assert.ok(455.98 - y >= 3 * height && 455.98 - y < 3 * height + 2);
	}
	assert.equal(180 - caretScroll(80, 142, 160, 180, 26), 100);
});

test('input cancels repeated external scrolling and immediately respects the next touch and keyboard dismissal', async () => {
	const win = new Window({ width: 390, height: 844 });
	const { document, Node, Element, Event, InputEvent } = win;
	Object.assign(globalThis, { window: win, document, Node, Element,
		getComputedStyle: win.getComputedStyle.bind(win), MutationObserver: win.MutationObserver });
	document.body.innerHTML = '<div class="workspace-leaf-content" data-type="markdown"><div class="view-content"><div class="markdown-source-view mod-cm6"></div></div></div>';
	document.documentElement.style.setProperty('--keyboard-height', '336px');
	const view = new EditorView({ doc: '正文', parent: document.querySelector('.markdown-source-view')!,
		extensions: [iphoneDocumentViewport()] });
	try {
		view.focus();
		const sc = view.scrollDOM;
		sc.scrollTop = 400;
		sc.getBoundingClientRect = () => new win.DOMRect(0, 80, 390, 376);
		document.getSelection().getRangeAt(0).getBoundingClientRect = () => new win.DOMRect(60, 632 - sc.scrollTop, 0, 20);
		const input = (inputType: string) => view.contentDOM.dispatchEvent(new InputEvent('beforeinput', { inputType, bubbles: true }));
		const move = (to: number) => {
			sc.scrollTop = to;
			sc.dispatchEvent(new Event('scroll'));
			return sc.scrollTop;
		};
		for (const kind of ['insertCompositionText', 'insertText', 'deleteContentBackward', 'insertParagraph']) {
			input(kind);
			assert.equal(move(216), 400);
			assert.equal(move(216), 400);
		}
		sc.dispatchEvent(new Event('touchstart', { bubbles: true }));
		assert.equal(move(202), 202); // 6px above the toolbar
		// A delayed host resize requests zero-margin scrolling even when the
		// input guard has ended. Keep the latest visible line, then let go.
		const reveal = (yMargin: number) => view.state.facet(EditorView.scrollHandler).some(handler =>
			handler(view, view.state.selection.main, { x: 'nearest', y: 'nearest', xMargin: 5, yMargin }));
		assert.equal(reveal(0), true);
		assert.equal(sc.scrollTop, 202);
		assert.equal(reveal(5), false);
		assert.equal(move(230), 230);
		assert.equal(move(202), 202);
		input('insertText');
		assert.equal(move(216), 202);
		win.dispatchEvent(new Event('keyboardWillHide'));
		assert.equal(reveal(0), false);
		input('insertText');
		assert.equal(move(216), 216);
	} finally {
		view.destroy();
		await win.happyDOM.close();
	}
});
