import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ArrangeComposerDraft } from '../src/publishSettings.ts';

test('arrange composer draft uses the existing ordered plugin-data store', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'gvkit-draft-test-'));
	try {
		const output = join(dir, 'publishSettings.mjs');
		await build({ entryPoints: ['src/publishSettings.ts'], bundle: true, platform: 'node', format: 'esm', outfile: output });
		const { PublishSettings } = await import(pathToFileURL(output).href);
		let data: Record<string, unknown> = {};
		const writes: Record<string, unknown>[] = [];
		const settings = new PublishSettings({
			loadData: async () => data,
			saveData: async (next: Record<string, unknown>) => { data = JSON.parse(JSON.stringify(next)); writes.push(data); },
		});
		await settings.load();
		assert.equal(settings.getArrangeDraft(), null);

		const draft: ArrangeComposerDraft = {
			text: '尚未提交的事项', date: '2026-12-03',
			repeat: { unit: 'day', interval: 2, anchor: '2026-12-03' },
		};
		await settings.setArrangeDraft(draft);
		draft.text = '调用方后续改动';

		const reopened = new PublishSettings({ loadData: async () => data, saveData: async (next: Record<string, unknown>) => { data = next; } });
		await reopened.load();
		assert.deepEqual(reopened.getArrangeDraft(), {
			text: '尚未提交的事项', date: '2026-12-03',
			repeat: { unit: 'day', interval: 2, anchor: '2026-12-03' },
		});

		await reopened.setArrangeDraft(null);
		assert.equal(reopened.getArrangeDraft(), null);
		assert.equal(Object.prototype.hasOwnProperty.call(data, 'arrangeComposerDraft'), false);
		assert.equal(writes.length, 1);
	} finally { await rm(dir, { recursive: true, force: true }); }
});
