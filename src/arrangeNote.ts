import diff from 'fast-diff';
import { gvkitStyledTextSegments, removeGvkitStyleMarkup, type GvkitStyledTextSegment } from './formatting.ts';

export interface NoteText { title: string; body: string }
export interface NoteBase extends NoteText { gvid: string; occurrenceId?: string; repeatInstance?: string }
export interface NoteCopies { local: NoteText; disk: NoteText }

interface Edit { from: number; to: number; insert: string }

// Keep offsets in the original Markdown, just like CodeMirror.
export function noteChanges(before: string, after: string): Edit[] {
	const changes: Edit[] = [];
	let pos = 0;
	for (const [kind, text] of diff(before, after)) {
		if (kind === 0) { pos += text.length; continue; }
		let change = changes[changes.length - 1];
		if (!change || change.to !== pos) {
			change = { from: pos, to: pos, insert: '' };
			changes.push(change);
		}
		if (kind === 1) change.insert += text;
		else { pos += text.length; change.to = pos; }
	}
	return changes;
}

// At one boundary, close a styled run before an append and open it after a prefix.
function boundaryOrder(text: string): number {
	if (/^(?:=~|=bg~)+$/.test(text)) return text === '=~' ? -2 : -1;
	if (/^(?:~=\{gv-(?:bg-)?(?:blue|purple)\})+$/.test(text)) return text.startsWith('~={gv-bg-') ? 1 : 2;
	return 0;
}

function mergeEdits(base: string, local: string, disk: string): string | null {
	const edits = [...noteChanges(base, local), ...noteChanges(base, disk)]
		.sort((a, b) => a.from - b.from || a.to - b.to || boundaryOrder(a.insert) - boundaryOrder(b.insert));
	let previous: Edit | undefined, result = '', pos = 0;
	for (const edit of edits) {
		if (previous && previous.from === edit.from && previous.to === edit.to) {
			if (previous.insert === edit.insert) continue;
			if (edit.from !== edit.to || boundaryOrder(previous.insert) === boundaryOrder(edit.insert)) return null;
		}
		if (edit.from < pos) return null;
		result += base.slice(pos, edit.from) + edit.insert;
		pos = edit.to;
		previous = edit;
	}
	return result + base.slice(pos);
}

// Map each surviving character to its original color layers, ignoring delimiters.
function stylesAt(source: string, plain: string, merged: string) {
	const styles = gvkitStyledTextSegments(source).flatMap(run => Array<GvkitStyledTextSegment>(run.text.length).fill(run));
	if (plain === merged) return styles;
	const aligned: GvkitStyledTextSegment[] = [];
	let offset = 0;
	for (const [kind, text] of diff(plain, merged)) {
		if (kind === 1) aligned.length += text.length;
		else if (kind === -1) offset += text.length;
		else for (let i = 0; i < text.length; i++) aligned.push(styles[offset++]!);
	}
	return aligned;
}

export function mergeNoteText(base: string, local: string, disk: string): string | null {
	if (local === base || local === disk) return disk;
	if (disk === base) return local;
	const result = mergeEdits(base, local, disk);
	if (result === null) return null;
	// Separate insertions can still cross or share a delimiter on the same layer.
	for (const pattern of [/~=\{gv-(blue|purple)\}|=~/g, /~=\{gv-bg-(blue|purple)\}|=bg~/g]) {
		let open = false;
		for (const marker of result.matchAll(pattern)) {
			if (open === Boolean(marker[1])) return null;
			open = !open;
		}
		if (open) return null;
	}
	// Moving a color boundary can look like deleting and reinserting a word.
	// The same merge without color markup must produce exactly the same text.
	const before = removeGvkitStyleMarkup(base), left = removeGvkitStyleMarkup(local);
	const right = removeGvkitStyleMarkup(disk), plain = removeGvkitStyleMarkup(result);
	if (before === base && left === local && right === disk && plain === result) return result;
	if (mergeEdits(before, left, right) !== plain) return null;

	const original = stylesAt(base, before, plain), a = stylesAt(local, left, plain);
	const b = stylesAt(disk, right, plain), actual = stylesAt(result, plain, plain);
	for (let i = 0; i < plain.length; i++) {
		const mine = a[i], theirs = b[i];
		if (!mine || !theirs) continue;
		for (const layer of ['textColor', 'backgroundColor'] as const) {
			const old = original[i]?.[layer], x = mine[layer], y = theirs[layer];
			if (x !== old && y !== old && x !== y) return null;
			if (actual[i]?.[layer] !== (x === old ? y : x)) return null;
		}
	}
	return result;
}
