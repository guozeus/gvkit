import { EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';

// Measure the new caret at the user's scroll position, even if WebKit already
// moved the scroller. The three lines are a landing margin, never a trigger.
export function caretScroll(top: number, bottom: number, caretTop: number, caretBottom: number,
	lineHeight: number, previousBottom?: number): number {
	if (bottom <= top) return 0;
	if (caretTop < top) return Math.floor(caretTop - top);
	if (caretBottom <= bottom) return 0;
	const relativeGap = previousBottom && previousBottom > bottom
		? (previousBottom - caretBottom) / (previousBottom - top) * (bottom - top) : 0;
	// The animated toolbar can settle a fraction of a pixel above its CSS edge.
	return Math.min(Math.floor(caretTop - top), Math.ceil(caretBottom - bottom + Math.max(3 * lineHeight + 1, relativeGap)));
}

type KeyboardEventInfo = Event & { hasPhysicalKeyboard?: boolean; keyboardHeight?: number; screenHeight?: number };

class DocumentViewport {
	private readonly view: EditorView;
	private readonly events = new AbortController();
	private keyboardHeight: number;
	private origin: number | null = null;
	private timer = 0;
	private frame = 0;

	constructor(view: EditorView) {
		this.view = view;
		this.keyboardHeight = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--keyboard-height')) || 0;
		const options = { signal: this.events.signal, capture: true, passive: true };
		window.addEventListener('keyboardWillShow', this.show, options);
		window.addEventListener('keyboardDidShow', this.shown, options);
		for (const event of ['keyboardWillHide', 'keyboardDidHide']) window.addEventListener(event, this.hide, options);
		for (const event of ['touchstart', 'pointerdown', 'wheel']) window.addEventListener(event, this.release, options);
		view.contentDOM.addEventListener('blur', this.release, options);
		view.contentDOM.addEventListener('beforeinput', event => {
			if (/^(insert(Text|CompositionText|FromComposition|ReplacementText|Paragraph|LineBreak)|delete(Content|Composition|Word))/.test(event.inputType))
				this.remember();
			else this.release();
		}, options);
		for (const event of ['compositionstart', 'compositionupdate', 'compositionend'])
			view.contentDOM.addEventListener(event, this.remember, options);
		// Native reveal and host scrolls can bypass CM's scrollHandler entirely.
		window.addEventListener('scroll', event => {
			if (this.origin !== null && event.target instanceof Node && event.target.contains(view.scrollDOM)) this.restore();
		}, options);
		window.visualViewport?.addEventListener('scroll', this.restore, options);
		window.visualViewport?.addEventListener('resize', this.restore, options);
	}

	private active(): boolean {
		const { dom, state, hasFocus } = this.view;
		return this.keyboardHeight > 0 && hasFocus && state.selection.ranges.length === 1 && state.selection.main.empty
			&& dom.matches('.markdown-source-view.mod-cm6 > .cm-editor')
			&& dom.closest('.workspace-leaf-content, .markdown-embed')?.matches('.workspace-leaf-content[data-type="markdown"]') === true;
	}

	private show = (event: KeyboardEventInfo) => {
		if (event.hasPhysicalKeyboard) return this.hide();
		const first = !this.keyboardHeight;
		this.keyboardHeight = event.keyboardHeight || 0;
		if (!this.active()) return;
		this.remember();
		// Capture before the host starts its own keyboard-rise animation.
		const screen = event.screenHeight || window.innerHeight;
		const toolbar = parseFloat(getComputedStyle(document.body).getPropertyValue('--mobile-toolbar-height')) || 0;
		this.adjust(screen - this.keyboardHeight - toolbar, first ? screen : undefined);
	};

	private shown = (event: KeyboardEventInfo) => {
		if (event.hasPhysicalKeyboard) return this.hide();
		this.keyboardHeight = event.keyboardHeight ?? this.keyboardHeight;
		this.restore();
	};

	private hide = () => {
		this.keyboardHeight = 0;
		this.release();
	};

	private release = () => {
		this.origin = null;
		window.clearTimeout(this.timer);
		window.cancelAnimationFrame(this.frame);
		this.frame = 0;
	};

	private remember = () => {
		if (!this.active()) return this.release();
		const sc = this.view.scrollDOM;
		// Preserve the document's screen origin, not a fixed caret Y. A wrap
		// or a newline must still move the caret down naturally.
		this.origin ??= sc.scrollTop - sc.getBoundingClientRect().top + (window.visualViewport?.offsetTop ?? 0);
		window.clearTimeout(this.timer);
		// Cover the host's 150ms reveal and 300ms toolbar transition. A touch,
		// navigation or blur releases immediately, even inside this interval.
		this.timer = window.setTimeout(this.release, 320);
		if (!this.frame) this.frame = window.requestAnimationFrame(() => {
			this.frame = 0;
			this.restore();
		});
	};

	update(update: ViewUpdate): void {
		if (update.transactions.some(tr => tr.docChanged && (tr.isUserEvent('input.type') || tr.isUserEvent('delete')))) {
			if (update.startState.selection.main.empty) this.remember();
			else this.release();
		} else if (update.docChanged || (update.selectionSet && !update.state.selection.eq(update.startState.selection))) {
			this.release();
		}
	}

	private restore = () => this.origin !== null && this.adjust();

	private adjust(keyboardTop?: number, previousBottom?: number): boolean {
		if (!this.active()) return false;
		const sel = document.getSelection();
		if (!sel?.rangeCount || !sel.isCollapsed || !this.view.contentDOM.contains(sel.anchorNode)) return false;
		const node = sel.anchorNode;
		const line = (node instanceof Element ? node : node?.parentElement)?.closest('.cm-line');
		let caret = sel.getRangeAt(0).getBoundingClientRect();
		if (!caret.height && line) caret = line.getBoundingClientRect();
		if (!caret.height) return false;
		const sc = this.view.scrollDOM, box = sc.getBoundingClientRect(), viewport = window.visualViewport;
		const offset = viewport?.offsetTop ?? 0;
		const header = sc.closest('.workspace-leaf-content')?.querySelector(':scope > .view-header');
		const toolbar = document.querySelector('.mobile-toolbar')?.getBoundingClientRect();
		const top = Math.max(box.top, offset, header?.getBoundingClientRect().bottom ?? 0);
		const bottom = Math.min(box.bottom, offset + (viewport?.height ?? window.innerHeight),
			keyboardTop ?? Math.min(window.innerHeight - this.keyboardHeight, toolbar?.height ? toolbar.top : Infinity));
		const height = (line && parseFloat(getComputedStyle(line).lineHeight)) || this.view.defaultLineHeight;
		const target = this.origin === null ? sc.scrollTop : this.origin + box.top - offset;
		const moved = sc.scrollTop - target;
		const delta = caretScroll(top, bottom, caret.top + moved, caret.bottom + moved, height, previousBottom);
		if (this.origin !== null) this.origin += delta;
		if (Math.abs(moved - delta) >= 0.5) sc.scrollTop = target + delta;
		return true;
	}

	scroll(head: number, nearest: boolean, yMargin: number): boolean {
		if (!nearest || head !== this.view.state.selection.main.head) {
			this.release();
			return false;
		}
		// Obsidian rechecks the current caret with zero margin on resize, even
		// long after typing. Use the current position without rearming the guard.
		return yMargin === 0 ? this.adjust() : this.restore();
	}

	destroy(): void {
		this.release();
		this.events.abort();
	}
}

export function iphoneDocumentViewport() {
	return ViewPlugin.fromClass(DocumentViewport, {
		provide: plugin => EditorView.scrollHandler.of((view, range, options) =>
			view.plugin(plugin)?.scroll(range.head, range.empty && options.x === 'nearest' && options.y === 'nearest', options.yMargin) ?? false),
	});
}
