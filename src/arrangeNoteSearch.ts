import { StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';

// Same literal, non-overlapping matches as the list title. Query is already folded.
export function searchRanges(text: string, query: string) {
	const matches: { from: number; to: number }[] = [];
	if (!query) return matches;
	const lower = text.toLowerCase();
	for (let from = lower.indexOf(query); from >= 0; from = lower.indexOf(query, from + query.length))
		matches.push({ from, to: from + query.length });
	return matches;
}

const setMarks = StateEffect.define<DecorationSet>();
export const noteMarks = StateField.define<DecorationSet>({
	create: () => Decoration.none,
	update(value, tr) {
		for (const effect of tr.effects) if (effect.is(setMarks)) return effect.value;
		return value.map(tr.changes);
	},
	provide: field => EditorView.decorations.from(field),
});

const hit = 'gvkit-arrange-note-hit';
const active = 'is-current-hit';

// Only wrap rendered reply text. Leave links, handlers and the saved Markdown intact.
function markReplies(root: HTMLElement, query: string) {
	const doc = root.ownerDocument, marks: HTMLElement[] = [];
	for (const mark of Array.from(root.querySelectorAll('.' + hit))) mark.replaceWith(mark.textContent ?? '');
	root.normalize();
	if (!query) return marks;
	const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	const nodes: Text[] = [];
	while (walker.nextNode()) nodes.push(walker.currentNode as Text);
	for (const node of nodes) {
		const text = node.data;
		const ranges = searchRanges(text, query);
		if (!ranges.length) continue;
		const fragment = doc.createDocumentFragment();
		let start = 0;
		for (const { from, to } of ranges) {
			const span = doc.createElement('span');
			span.className = hit;
			span.textContent = text.slice(from, to);
			fragment.append(text.slice(start, from), span);
			marks.push(span);
			start = to;
		}
		fragment.append(text.slice(start));
		node.replaceWith(fragment);
	}
	return marks;
}

export class ArrangeNoteSearch {
	private query = '';
	private index = 0;
	private matches: ReturnType<typeof searchRanges> = [];
	private replies: HTMLElement[] = [];
	constructor(private editor: EditorView, private replyRoot: HTMLElement, private counter: HTMLElement) {}

	setQuery(query: string): void {
		if (this.query === query) return;
		this.query = query;
		this.index = 0;
		this.replies = markReplies(this.replyRoot, query);
		this.matches = query ? searchRanges(this.editor.state.doc.toString(), query) : [];
		this.paint(true);
	}

	repliesChanged(): void {
		if (!this.query) return;
		const first = !this.matches.length && !this.replies.length;
		this.replies = markReplies(this.replyRoot, this.query);
		this.paint(first);
	}

	bodyChanged(): void {
		if (!this.query) return;
		// CodeMirror finishes the edit before accepting a decoration transaction.
		queueMicrotask(() => {
			if (!this.query || !this.editor.dom.isConnected) return;
			this.matches = searchRanges(this.editor.state.doc.toString(), this.query);
			this.paint(false);
		});
	}

	move(step: number): void {
		const count = this.matches.length + this.replies.length;
		if (!count) return;
		this.index = (this.index + step + count) % count;
		this.paint(true);
	}

	private paint(reveal: boolean): void {
		const count = this.matches.length + this.replies.length;
		if (this.index >= count) this.index = 0;
		this.counter.parentElement!.hidden = count < 2;
		this.counter.textContent = count > 1 ? `${this.index + 1}/${count}` : '';
		const marks = this.matches.map(({ from, to }, i) =>
			Decoration.mark({ class: i === this.index ? hit + ' ' + active : hit }).range(from, to));
		const target = this.matches[this.index];
		const effects: StateEffect<unknown>[] = [setMarks.of(Decoration.set(marks))];
		// Scroll even when the line is outside CodeMirror's rendered viewport.
		if (reveal && target) effects.push(EditorView.scrollIntoView(target.from, { y: 'center' }));
		this.editor.dispatch({ effects });
		const reply = this.replies[this.index - this.matches.length];
		for (const mark of this.replies) mark.classList.toggle(active, mark === reply);
		if (reveal) reply?.scrollIntoView({ block: 'center' });
	}
}
