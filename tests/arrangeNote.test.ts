import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeNoteText } from '../src/arrangeNote.ts';

test('note merge keeps independent source edits, deletions and identical changes', () => {
	const blue = '~={gv-blue}甲=~乙丙~={gv-blue}丁=~';
	assert.equal(mergeNoteText('甲乙丙丁', '甲乙新丙丁', blue), blue.replace('乙丙', '乙新丙'));
	assert.equal(mergeNoteText('甲乙丙丁', '甲乙丙丁续写', blue), blue + '续写');
	assert.equal(mergeNoteText('甲乙丙', '乙丙', '甲乙'), '乙');
	assert.equal(mergeNoteText('甲乙丙', '', '甲乙丙'), '');
	assert.equal(mergeNoteText('甲乙丙', '甲乙丙', ''), '');
	assert.equal(mergeNoteText('甲乙丙', '甲新乙丙', '甲新乙丙丁'), '甲新乙丙丁');
	assert.equal(mergeNoteText('甲乙丙', '甲壹丙', '甲贰丙'), null);
});

test('incompatible colors conflict, but foreground and background can coexist', () => {
	const blue = '~={gv-blue}甲乙=~丙';
	for (const purple of ['~={gv-purple}甲乙=~丙', '甲~={gv-purple}乙丙=~']) {
		assert.equal(mergeNoteText('甲乙丙', blue, purple), null);
		assert.equal(mergeNoteText('甲乙丙', purple, blue), null);
	}
	assert.equal(mergeNoteText('甲乙丙', '~={gv-bg-blue}甲乙=bg~丙', '甲~={gv-bg-purple}乙丙=bg~'), null);
	assert.equal(mergeNoteText('甲乙丙', blue, '~={gv-bg-purple}甲乙=bg~丙'), '~={gv-bg-purple}~={gv-blue}甲乙=~=bg~丙');
});

test('moving a color boundary cannot reorder or revive text or erase a competing color', () => {
	const blue = (s: string) => '~={gv-blue}' + s + '=~';
	for (const [base, local, disk] of [
		[blue('甲乙') + '丙', blue('甲乙丙'), blue('甲') + '乙丙'],
		[blue('甲乙') + '丙', blue('甲乙丙'), blue('甲乙') + '新丙'],
		[blue('甲乙') + '丙', blue('甲乙丙'), blue('甲乙')],
		[blue('甲') + '乙丙', blue('甲乙') + '丙', blue('甲') + '~={gv-purple}乙=~丙'],
		[blue('甲乙') + '丙丁戊', blue('甲乙丙') + '丁戊新句', blue('甲乙') + '丁戊'],
		[blue('甲乙') + '丙丁戊', blue('甲乙丙') + '丁戊新句', blue('甲乙') + '增丙丁戊'],
		[blue('甲') + '乙丙', blue('甲乙') + '丙新句', '增' + blue('甲') + '~={gv-purple}乙=~丙'],
	] as const) {
		assert.equal(mergeNoteText(base, local, disk), null);
		assert.equal(mergeNoteText(base, disk, local), null);
	}
	assert.equal(mergeNoteText(blue('甲乙') + '丙丁戊', blue('甲乙丙') + '丁戊新句', blue('甲乙') + '丙丁增戊'),
		blue('甲乙丙') + '丁增戊新句');
	assert.equal(mergeNoteText(blue('甲') + '乙丙丁', blue('甲乙') + '丙丁', blue('甲') + '乙丙~={gv-purple}丁=~'),
		blue('甲乙') + '丙~={gv-purple}丁=~');
});
