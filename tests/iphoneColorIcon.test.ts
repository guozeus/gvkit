import assert from 'node:assert/strict';
import test from 'node:test';
import { iphoneColorIcon } from '../src/iphoneColorIcon.ts';

test('iPhone text and background marks keep distinct silhouettes without a theme or tint', () => {
	const shapes = new Set<string>();
	for (const color of ['blue', 'purple'] as const) {
		const shape = (kind: 'text' | 'bg') => {
			const icon = iphoneColorIcon(`${kind}-${color}`);
			assert.ok(icon.includes(`var(--color-${color}, #`));
			if (kind === 'bg') assert.match(icon, /fill-rule="evenodd"/);
			const path = icon.match(/ d="([^"]+)"/)?.[1];
			assert.ok(path);
			shapes.add(path);
			return path;
		};
		const text = shape('text');
		assert.ok(shape('bg').includes(text));
	}
	assert.equal(shapes.size, 4);
});
