import { Modal, Notice, requestUrl, type App } from 'obsidian';
import type { ArrangeItem } from './arrangeCore';

const consoleRoot = 'https://grealm.net/codex-console/';
const secret = 'gvkit-arrange-discussion';

export interface TalkSession {
	targetId: string;
	title: string;
	project: string;
	url: string;
	model?: string;
	effort?: string;
	threadId?: string;
}
export interface TalkMessage {
	id: string;
	role: 'user' | 'assistant';
	text: string;
	source: string;
	at: number;
	status?: string;
	attempt?: string;
	images?: string[];
	quote?: string[];
	proposal?: { title?: string; note?: string; children?: string[]; assignment?: string; done?: boolean };
}
export interface Snapshot {
	messages: TalkMessage[];
	controller?: TalkSession;
	worker?: TalkSession;
	history?: TalkSession[];
	busy: boolean;
	notice?: string;
}
export type TalkMode = 'chat' | 'organize' | 'assign' | 'document';
export interface Entry {
	text: string;
	images: string[];
	quote: string[];
}
export interface Outgoing extends Entry {
	title: string;
	attempt: string;
	targetId?: string;
	mode: TalkMode;
	ownerNote?: string;
}
export interface TalkDraft extends Entry {
	pending: Outgoing[];
}
export function talkIdentity(item: ArrangeItem) {
	return { item: item.occurrenceOf ?? item.id, instance: item.occurrenceId ?? item.repeatInstance };
}
export function talkLink(item: ArrangeItem, message: string) {
	const {item: id, instance} = talkIdentity(item);
	return '[讨论原文](obsidian://gvkit-arrange?item=' + encodeURIComponent(id)
		+ (instance ? '&instance=' + encodeURIComponent(instance) : '') + '&message=' + encodeURIComponent(message) + ')';
}
export function consoleLink(url: string) {
	try {
		const link = new URL(url);
		return link.href.startsWith(consoleRoot) ? link.href : '';
	} catch { return ''; }
}
export class TalkError extends Error {
	constructor(message: string, readonly status = 0) { super(message); }
}
export async function talkRequest<T = Snapshot>(app: App, identity: ReturnType<typeof talkIdentity>,
	method: 'open' | 'send' | 'bind' | 'projects' | 'sessions', data: object = {}): Promise<T> {
	const key = app.secretStorage?.getSecret(secret);
	const response = await requestUrl({
		url: consoleRoot + 'api/arrange/' + method, method: 'POST', contentType: 'application/json',
		headers: key ? { Authorization: 'Bearer ' + key } : {},
		body: JSON.stringify({ ...data, ...identity }), throw: false,
	});
	if (response.status === 401) throw new TalkError(key ? '设备密钥已失效，请重新连接' : '请连接控制台', 401);
	if (response.status < 200 || response.status >= 300) {
		let reason: string | undefined;
		try { reason = response.json?.error; } catch { /* Non-JSON gateway response. */ }
		throw new TalkError(reason || '控制台连接出错', response.status);
	}
	return response.json as T;
}

export function connectTalk(app: App, connected?: () => void) {
	const dialog = new Modal(app);
	dialog.setTitle('连接事项讨论');
	const root = dialog.contentEl;
	root.addClass('gvkit-talk-dialog');
	root.createEl('a', { text: '在控制台生成设备密钥', attr: { href: consoleRoot + 'arrange-connect', target: '_blank', rel: 'noopener noreferrer' } });
	const input = root.createEl('input', { type: 'password', attr: { placeholder: '粘贴设备密钥', autocomplete: 'off' } });
	root.createEl('button', { text: '保存到本机', cls: 'mod-cta' }).onclick = () => {
		if (!input.value.trim()) { input.focus(); return; }
		try {
			app.secretStorage.setSecret(secret, input.value.trim());
			input.value = '';
			dialog.close();
			new Notice('设备密钥已保存');
			connected?.();
		} catch { new Notice('密钥保存出错，请检查 Obsidian 密钥存储'); }
	};
	dialog.open();
}

// Image drafts may exceed Web Storage's quota. Keep them on this device, outside the Vault.
let database: Promise<IDBDatabase> | undefined;
export async function localDraft(key: string, value?: TalkDraft): Promise<TalkDraft | undefined> {
	if (!window.indexedDB) {
		if (value) window.localStorage.setItem(key, JSON.stringify(value));
		else return JSON.parse(window.localStorage.getItem(key) ?? 'null');
		return;
	}
	database ??= new Promise((resolve, reject) => {
		const open = window.indexedDB.open('gvkit-arrange-talk', 1);
		open.onupgradeneeded = () => open.result.createObjectStore('drafts');
		open.onsuccess = () => resolve(open.result);
		open.onerror = () => reject(open.error);
	});
	const db = await database;
	return new Promise((resolve, reject) => {
		const tx = db.transaction('drafts', value ? 'readwrite' : 'readonly');
		const store = tx.objectStore('drafts');
		const read = value ? undefined : store.get(key);
		if (value) store.put(value, key);
		tx.oncomplete = () => resolve(read?.result);
		tx.onabort = () => reject(tx.error);
	});
}
