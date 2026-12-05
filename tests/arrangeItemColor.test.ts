import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import type { ArrangeItem } from '../src/arrangeCore.ts';
import { bundle, fields, fixture } from './helpers/arrangeV2Fixture.ts';

const item = (values: Partial<ArrangeItem> & Pick<ArrangeItem, 'id' | 'title'>): ArrangeItem => ({
	path: `安排/待执行/${values.id}.md`, body: '', parent: null, date: null,
	completedAt: null, pinned: false, ...values,
});

test('mapped Arrange document preserves valid styles and falls back to authoritative plain titles', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'gvkit-item-color-'));
	try {
		const outputFile = join(dir, 'item-document.mjs');
		await build({ entryPoints: ['src/itemDocumentCore.ts'], bundle: true, platform: 'node', format: 'esm', outfile: outputFile });
		const { renderItemDocument } = await import(pathToFileURL(outputFile).href);
		const root = item({ id: 'root', title: '根_标题', titleMarkup: '~={gv-blue}根_标题=~',
			body: '~={gv-bg-purple}根附注=bg~', completedAt: '2026-12-05T00:00:00Z' });
		const child = item({ id: 'child', title: '子[标题]', titleMarkup: '~={gv-purple}子[标题]=~',
			body: '~={gv-blue}子附注=~', parent: root.id });
		const output = renderItemDocument(root, (id: string) => id === root.id ? [child] : [], 'doc-gvid', '', () => true);
		assert.match(output, /###### ~=\{gv-blue\}根\\_标题=~/u);
		assert.match(output, /- ~=\{gv-purple\}子\\\[标题\\\]=~/u);
		assert.match(output, /- ~=\{gv-bg-purple\}根附注=bg~/u);
		assert.match(output, /- ~=\{gv-blue\}子附注=~/u);
		assert.match(output, /gvkit_item_document_completed: \[\[5,8\]\]/u);

		const mismatched = item({ id: 'other', title: '真实标题', titleMarkup: '~={gv-blue}错误标题=~' });
		const fallback = renderItemDocument(mismatched, () => [], 'doc-gvid', '', () => true);
		assert.match(fallback, /###### 真实标题/u);
		assert.doesNotMatch(fallback, /错误标题/u);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test('Store persists plain title semantics and carries style markup through repeat snapshots', async () => {
	const module = await bundle();
	try {
		const testVault = fixture(module);
		const store = testVault.store();
		await store.load();
		const id = await store.create('标色标题', null, '2026-12-05', undefined, {
			unit: 'day', interval: 1, anchor: '2026-12-05',
		});
		const styledTitle = '~={gv-blue}标色=~标题';
		const styledBody = '~={gv-bg-purple}附注=bg~内容';
		await store.edit(id, styledTitle, styledBody, null);
		let current = store.items.find((value: any) => value.id === id);
		assert.equal(current.title, '标色标题');
		assert.equal(current.titleMarkup, styledTitle);
		assert.equal(current.body, styledBody);
		let saved = fields(testVault.data.get(current.path)!);
		assert.equal(saved.title, '标色标题');
		assert.equal(saved.title_markup, styledTitle);

		assert.equal(await store.complete(id, true), true);
		current = store.items.find((value: any) => value.id === id);
		const completed = store.items.find((value: any) => value.occurrenceOf === id);
		assert.equal(current.title, '标色标题');
		assert.equal(current.titleMarkup, styledTitle);
		assert.equal(completed.title, '标色标题');
		assert.equal(completed.titleMarkup, styledTitle);
		saved = fields(testVault.data.get(current.path)!);
		assert.equal(saved.repeat_history[0].title, '标色标题');
		assert.equal(saved.repeat_history[0].title_markup, styledTitle);
	} finally {
		await module.close();
	}
});
