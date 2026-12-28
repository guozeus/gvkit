import { getFrontMatterInfo, loadPdfJs, parseYaml, TFile, type Vault } from 'obsidian';
import type { ArrangeStore } from './arrangeStore';
import type { FileContext, FileTalkSource } from './arrangeTalkClient';
import { V2_ACTIVATION } from './arrangeV2';
import { createGvid, GVKIT_CONTROL_PREFIX, isUuidV7 } from './fileIdCore';

const directory = GVKIT_CONTROL_PREFIX + 'file-talk-ids.md';
type Entry = { path: string; id: string; gvid?: string };

/** Only files whose discussion was opened are indexed. The index follows vault sync, never the model. */
export class FileTalkIds {
	private tail = Promise.resolve();
	constructor(private vault: Vault) {}

	private update(change: (entries: Entry[]) => void, create = false) {
		const run = this.tail.then(async () => {
			let file = this.vault.getAbstractFileByPath(directory);
			if (!file && create) {
				if (!this.vault.getAbstractFileByPath(V2_ACTIVATION)) throw Error();
				file = await this.vault.create(directory, '[]\n');
			}
			if (!file) return;
			if (!(file instanceof TFile)) throw Error();
			const process = (raw: string) => {
				const entries: Entry[] = JSON.parse(raw);
				if (!Array.isArray(entries) || entries.some(e => typeof e.path !== 'string' || !isUuidV7(e.id))) throw Error();
				change(entries);
				return JSON.stringify(entries, null, 2) + '\n';
			};
			const saved = await this.vault.read(file);
			if (process(saved) !== saved) await this.vault.process(file, process);
		});
		this.tail = run.catch(() => {});
		return run;
	}

	async resolve(file: TFile, gvid?: string) {
		let id = '';
		await this.update(entries => {
			if (this.vault.getAbstractFileByPath(file.path) !== file) throw Error();
			const prior = entries.find(e => e.path === file.path);
			if (prior && (!gvid || !prior.gvid || prior.gvid === gvid)) {
				if (gvid) prior.gvid = gvid;
				id = prior.id;
				return;
			}
			if (prior) entries.splice(entries.indexOf(prior), 1);
			// A duplicated note may still carry the original gvid. Never join two live paths.
			const moved = gvid && entries.find(e => e.gvid === gvid && !this.vault.getAbstractFileByPath(e.path));
			if (moved) {
				moved.path = file.path;
				id = moved.id;
				return;
			}
			id = gvid && !entries.some(e => e.id === gvid) ? gvid : createGvid();
			entries.push({ path: file.path, id, gvid });
		}, true);
		return id;
	}

	move(old: string, path?: string) {
		if (old === directory || !this.vault.getAbstractFileByPath(directory)) return Promise.resolve();
		return this.update(entries => {
			for (let i = entries.length - 1; i >= 0; i--) {
				const entry = entries[i]!;
				if (entry.path !== old && !entry.path.startsWith(old + '/')) continue;
				if (path) entry.path = path + entry.path.slice(old.length);
				else entries.splice(i, 1);
			}
		});
	}
}

function nameOnly(reason: string): FileContext {
	return { kind: 'name', notice: reason + '，仅提供文件名' };
}

async function pdfContext(bytes: ArrayBuffer): Promise<FileContext> {
	const pdfjs = await loadPdfJs();
	const task = pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false });
	try {
		const pdf = await task.promise;
		const pages: string[] = [];
		for (let page = 1; page <= pdf.numPages; page++) {
			const content = await (await pdf.getPage(page)).getTextContent();
			pages.push(content.items.map((i: { str?: string; hasEOL?: boolean }) =>
				(i.str ?? '') + (i.hasEOL ? '\n' : '')).join(''));
		}
		const count = pages.filter(page => page.trim()).length;
		if (!count) return nameOnly('PDF 未提取到文字');
		return { kind: 'pdf', text: pages.join('\n\n'), notice: 'PDF 仅含提取文字（' + count + '/' + pages.length + ' 页有文字）' };
	} finally { await task.destroy(); }
}

async function attachment(vault: Vault, file: TFile): Promise<FileContext> {
	const ext = file.extension.toLowerCase();
	const image = /^(?:jpe?g|gif|webp|png)$/.test(ext);
	if (image && file.stat.size > 4 * 1024 ** 2) return nameOnly('图片超过 4 MB');
	if (/^(?:mp[34]|mov|webm|m4[av]|ogg|wav|flac|avi|zip|docx?|xlsx?|pptx?|heic|avif|bmp|tiff?)$/.test(ext))
		return nameOnly('暂不能读取此格式的内容');
	const bytes = await vault.readBinary(file);
	if (image) {
		const image = await new Promise<string>((resolve, reject) => {
			const reader = new FileReader();
			reader.onload = () => resolve(String(reader.result));
			reader.onerror = reader.onabort = () => reject(Error());
			reader.readAsDataURL(new Blob([bytes], { type: 'image/' + (ext === 'jpg' ? 'jpeg' : ext) }));
		});
		return { kind: 'image', image };
	}
	if (ext === 'pdf') return pdfContext(bytes).catch(() => nameOnly('PDF 文字读取出错'));
	try {
		const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
		if (!text.includes('\0')) return { kind: 'text', text };
	} catch { /* Not UTF-8 text. */ }
	return nameOnly('暂不能读取此格式的内容');
}

async function markdown(vault: Vault, store: ArrangeStore, file: TFile) {
	const source = await vault.read(file);
	const info = getFrontMatterInfo(source);
	let fields: Record<string, unknown> = {};
	if (info.exists) {
		try { fields = parseYaml(info.frontmatter) ?? {}; } catch { /* Never send frontmatter, even if malformed. */ }
	}
	const body = source.slice(info.contentStart);
	const gvid = isUuidV7(fields.gvid) ? fields.gvid : undefined;
	return { body, gvid, item: store.discussionSource(file, fields, body) };
}

export async function fileTalkSource(vault: Vault, store: ArrangeStore, ids: FileTalkIds,
	file: TFile, current: () => boolean): Promise<FileTalkSource> {
	const read = () => file.extension.toLowerCase() === 'md' ? markdown(vault, store, file) : undefined;
	const initial = await read();
	if (!current()) throw Error();
	const identity = initial?.item?.identity ?? { file: await ids.resolve(file, initial?.gvid) };
	return {
		identity, name: () => file.name, link: () => '[[' + file.path + ']]',
		async material() {
			if (!current()) throw Error();
			const title = file.name;
			const note = await read();
			if (note?.item) {
				if (JSON.stringify(note.item.identity) !== JSON.stringify(identity)) throw Error();
				return { title: note.item.title, itemNote: note.item.itemNote };
			}
			if (!('file' in identity) || await ids.resolve(file, note?.gvid) !== identity.file) throw Error();
			const fileContext: FileContext = file.path.startsWith(GVKIT_CONTROL_PREFIX) ? nameOnly('插件内部配置')
				: note ? { kind: 'text', text: note.body } : await attachment(vault, file);
			return { title, fileContext };
		},
	};
}
