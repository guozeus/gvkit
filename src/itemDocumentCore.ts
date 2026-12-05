import type { ArrangeItem } from './arrangeCore';
import type { MarkdownPostProcessorContext } from 'obsidian';
import { parser, GFM, type MarkdownExtension } from '@lezer/markdown';
import { escapeGvkitStyledMarkdown, removeGvkitStyleMarkup } from './formatting';

export const ITEM_DOCUMENT_ROOT = 'gvkit_item_document';
export const ITEM_DOCUMENT_BLUE = 'gvkit_item_document_completed';
export type LineRange = [number, number];

export function isItemDocumentEligible(item: ArrangeItem): boolean {
	return !item.repeat && !item.occurrenceOf;
}

export function itemDocumentRoot(fields: Record<string, unknown> | undefined | null): string | null {
	const root = fields?.[ITEM_DOCUMENT_ROOT];
	return typeof root === 'string' && root ? root : null;
}

export function itemDocumentRanges(value: unknown): LineRange[] {
	return Array.isArray(value) ? value.filter((range): range is LineRange =>
		Array.isArray(range) && range.length === 2 && range.every(Number.isSafeInteger)
		&& range[0] >= 0 && range[1] >= range[0]) : [];
}

/** Apply the existing blue background to each rendered block, never to the next item. */
export function decorateItemDocumentSection(element: HTMLElement, context: MarkdownPostProcessorContext): void {
	if (!itemDocumentRoot(context.frontmatter)) return;
	const ranges = itemDocumentRanges(context.frontmatter[ITEM_DOCUMENT_BLUE]);
	// Lists are rendered as one shared <ul>, so decorate their individual blocks
	// by source range instead of coloring the entire list and its unfinished siblings.
	const blocks = [element, ...Array.from(element.querySelectorAll<HTMLElement>(
		'li, p, blockquote, pre, table, h1, h2, h3, h4, h5, h6'
	))];
	for (const block of blocks) {
		const section = context.getSectionInfo(block);
		if (!section) continue;
		block.classList.toggle('gvkit-bg-blue', ranges.some(([start, end]) =>
			section.lineStart >= start && section.lineStart <= end && section.lineEnd <= end + 1));
	}
}

export function itemDocumentLink(path: string): string {
	return '[[' + path.replace(/\.md$/i, '') + '|打开映射文档]]';
}

/** Parse Obsidian links as inline nodes, alongside real Markdown links and code. */
const wikiLinks: MarkdownExtension = {
	defineNodes: ['ItemWikiLink'],
	parseInline: [{ name: 'ItemWikiLink', before: 'Emphasis', parse(cx, next, pos) {
		const start = next === 33 && cx.char(pos + 1) === 91 ? pos + 1 : pos;
		if (cx.char(start) !== 91 || cx.char(start + 1) !== 91) return -1;
		const end = cx.text.indexOf(']]', start + 2 - cx.offset);
		if (end < 0 || cx.text.slice(start + 2 - cx.offset, end).includes('\n')) return -1;
		return cx.addElement(cx.elt('ItemWikiLink', pos, end + cx.offset + 2));
	} }],
};
const noteMarkdown = parser.configure([GFM, wikiLinks]);
type LinkResolver = (link: string, sourcePath: string) => string | undefined;

function relativePath(from: string, to: string): string {
	const a = from.split('/').slice(0, -1), b = to.split('/');
	while (a.length && b.length > 1 && a[0] === b[0]) { a.shift(); b.shift(); }
	return (a.length ? '../'.repeat(a.length) : './') + b.join('/');
}

function absolutePath(sourcePath: string, path: string): string {
	const parts = path.startsWith('/') ? [] : sourcePath.split('/').slice(0, -1);
	for (const part of path.split('/')) {
		if (part === '..') parts.pop();
		else if (part && part !== '.') parts.push(part);
	}
	return parts.join('/');
}

/** Rewrite only real local link destinations in the generated copy. Reference
 * labels are scoped per note, so identical labels in separate notes cannot bind
 * to another note's attachment after concatenation. */
export function rebaseItemNoteLinks(source: string, sourcePath: string, destinationPath: string,
	resolve: LinkResolver, identity: string): string {
	const edits: { from: number; to: number; text: string }[] = [];
	const references = new Map<string, string>();
	const labelKey = (label: string) => label.slice(1, -1).trim().replace(/\s+/g, ' ').toLowerCase();
	const tree = noteMarkdown.parse(source);
	tree.iterate({ enter(node) {
		if (node.name !== 'LinkReference') return;
		const label = node.node.getChild('LinkLabel');
		if (!label) return false;
		const key = labelKey(source.slice(label.from, label.to));
		if (!references.has(key)) references.set(key, 'gvkit-' + identity + '-' + references.size);
		edits.push({from: label.from, to: label.to, text: '[' + references.get(key) + ']'});
		return undefined;
	} });
	const target = (raw: string, wiki: boolean): string => {
		let value = raw;
		if (!wiki && /&(?:#x?[0-9a-f]+|[a-z][a-z0-9]+);/i.test(value)) {
			const text = document.createElement('textarea');
			text.innerHTML = value;
			value = text.value;
		}
		if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(value)) return raw;
		const split = value.search(wiki ? /#/ : /[?#]/);
		const path = split < 0 ? value : value.slice(0, split), suffix = split < 0 ? '' : value.slice(split);
		let decoded = path;
		if (!wiki) {
			decoded = path.replace(/\\([!-/:-@\[-`{-~])/g, '$1');
			try { decoded = decodeURIComponent(decoded); } catch { /* keep literal percent bytes */ }
		}
		const resolved = decoded ? resolve(decoded, sourcePath) : sourcePath;
		if (!resolved && wiki && !/^(?:\.\.?\/|\/)/.test(decoded)) return raw;
		const absolute = resolved ?? absolutePath(sourcePath, decoded);
		let relative = relativePath(destinationPath, absolute);
		if (wiki) {
			if (!/\.md$/i.test(path)) relative = relative.replace(/\.md$/i, '');
		} else {
			relative = relative.split('/').map(part => encodeURIComponent(part).replace(/[()]/g, c => c === '(' ? '%28' : '%29')).join('/');
		}
		return relative + suffix;
	};
	tree.iterate({ enter(node) {
		if (node.name === 'ItemWikiLink') {
			const raw = source.slice(node.from, node.to);
			const begin = raw.startsWith('!') ? 3 : 2;
			const inner = raw.slice(begin, -2);
			const alias = inner.search(/\\?\|/);
			const link = alias < 0 ? inner : inner.slice(0, alias);
			const next = target(link, true);
			if (next !== link) edits.push({from: node.from + begin, to: node.from + begin + link.length, text: next});
			return false;
		}
		if (node.name === 'URL' && ['Link', 'Image', 'LinkReference'].includes(node.node.parent?.name ?? '')) {
			const raw = source.slice(node.from, node.to), angle = raw.startsWith('<') && raw.endsWith('>');
			const link = angle ? raw.slice(1, -1) : raw;
			const next = target(link, false);
			if (next !== link) edits.push({from: node.from + (angle ? 1 : 0), to: node.to - (angle ? 1 : 0), text: next});
			return false;
		}
		if ((node.name === 'Link' || node.name === 'Image') && !node.node.getChild('URL')) {
			const label = node.node.getChild('LinkLabel');
			const raw = source.slice(node.from + (node.name === 'Image' ? 1 : 0), label?.from ?? node.to);
			const key = label && label.to - label.from > 2 ? labelKey(source.slice(label.from, label.to)) : labelKey(raw);
			const name = references.get(key);
			if (name) edits.push({from: label?.from ?? node.to, to: label?.to ?? node.to, text: '[' + name + ']'});
		}
		return undefined;
	} });
	for (const edit of edits.sort((a, b) => b.from - a.from || b.to - a.to))
		source = source.slice(0, edit.from) + edit.text + source.slice(edit.to);
	return source;
}

/** Render a readable Markdown document. Each nonempty note line is a
 * list item under its owner; completion is separate source-range metadata. */
export function renderItemDocument(root: ArrangeItem, children: (id: string) => readonly ArrangeItem[],
	gvid: string, link: string, ready: (id: string) => boolean,
	mapBody: (body: string, item: ArrangeItem) => string = body => body): string {
	const lines: string[] = [];
	const completed: LineRange[] = [];
	const seen = new Set<string>();
	const escapeTitle = (item: ArrangeItem) => {
		const source = item.titleMarkup && removeGvkitStyleMarkup(item.titleMarkup).trim() === item.title.trim()
			? item.titleMarkup : item.title;
		return escapeGvkitStyledMarkdown(source);
	};
	const visit = (item: ArrangeItem, depth: number): void => {
		if (seen.has(item.id) || !ready(item.id)) throw Error('事项层级或原件待确认，请待同步后重试');
		seen.add(item.id);
		const start = lines.length;
		if (depth === 0) lines.push('###### ' + escapeTitle(item), '');
		else lines.push('  '.repeat(depth - 1) + '- ' + escapeTitle(item), '');
		// Treat each nonempty note line as an item under its owning arrangement.
		const body = (item.id === root.id ? item.body.split(/\r?\n/).filter(line => line !== link).join('\n').replace(/\n+$/, '') : item.body)
			.replace(/\r\n/g, '\n');
		if (body) {
			const indent = '  '.repeat(depth);
			const notes = mapBody(body, item).split('\n').map(line => line.trim().replace(/^[-+*]\s+/, '')).filter(Boolean);
			if (notes.length) lines.push(...notes.map(line => indent + '- ' + line), '');
		}
		if (item.completedAt) completed.push([start, lines.length - 1]);
		children(item.id).filter(isItemDocumentEligible).forEach(child => visit(child, depth + 1));
	};
	if (!isItemDocumentEligible(root)) throw Error('重复事项不能发布到外置信息库');
	visit(root, 0);
	// Fixed five-line header. Ranges are absolute, zero-based source lines;
	// completion changes metadata only, never the document's readable content.
	const absolute = completed.map(([a, b]) => [a + 5, b + 5]);
	return ['---', 'gvid: ' + JSON.stringify(gvid), ITEM_DOCUMENT_ROOT + ': ' + JSON.stringify(root.id),
		ITEM_DOCUMENT_BLUE + ': ' + JSON.stringify(absolute), '---', ...lines].join('\n');
}
/** Live preview uses exactly the same persisted ranges as reading mode. */
export function itemDocumentSourceRanges(source: string): LineRange[] {
	if (!source.startsWith('---\n') && !source.startsWith('---\r\n')) return [];
	const header = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1]?.split(/\r?\n/);
	if (!header?.some(line => line.startsWith(ITEM_DOCUMENT_ROOT + ':'))) return [];
	const value = header.find(line => line.startsWith(ITEM_DOCUMENT_BLUE + ':'));
	if (!value) return [];
	try { return itemDocumentRanges(JSON.parse(value.slice(ITEM_DOCUMENT_BLUE.length + 1))); }
	catch { return []; }
}
