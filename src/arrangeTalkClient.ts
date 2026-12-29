import { requestUrl, type App } from 'obsidian';
import { V2_ACTIVATION } from './arrangeV2';
import type { ArrangeItem } from './arrangeCore';

const consoleRoot = 'https://grealm.net/codex-console/';
export const devicePage = consoleRoot + 'arrange-connect';
const issued = /^gvd_[a-zA-Z0-9_-]{43}$/;
const deviceId = 'gvkit-talk-device';

export interface TalkSession {
	targetId: string;
	title: string;
	project: string;
	url: string;
	model?: string;
	effort?: string;
	threadId?: string;
}
export function sessionName(s: TalkSession) {
	return [s.title, s.model, s.effort].filter(Boolean).join(' · ');
}
export interface Roster {
	revision: number;
	members: { id: number; profile: string }[];
	models: { key: string; label: string }[];
}
export interface Change {
	action: 'add' | 'select' | 'remove';
	revision: number;
	seat?: number;
	profile?: string;
}
export interface Mention {
	seat: number;
	profile: string;
	label: string;
}
export interface FileContext {
	kind: 'text' | 'image' | 'pdf' | 'name';
	text?: string;
	image?: string;
	notice?: string;
}
export type TalkIdentity = ReturnType<typeof talkIdentity> | { file: string };
export interface FileTalkSource {
	identity: TalkIdentity;
	name(): string;
	link(): string;
	material(): Promise<{ title: string; fileContext: FileContext } | { title: string; itemNote: string }>;
}
export interface TalkMessage {
	mention?: Mention;
	fileNotice?: string;
	author?: string;
	seat?: number;
	profile?: string;
	round?: string;
	binding?: string;
	receipts?: { seat: number; status: string; error?: string }[];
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
export interface ExecutionState {
	binding: string;
	blocked?: boolean;
	controller?: TalkSession;
	worker?: TalkSession;
	history?: TalkSession[];
	notice?: string;
}
export interface Snapshot extends Roster, ExecutionState {
	active?: string;
	messages: TalkMessage[];
	busy: boolean;
}
export type TalkMode = 'chat' | 'organize' | 'assign' | 'document';
export interface Entry {
	mention?: Mention;
	text: string;
	images: string[];
	quote: string[];
}
export interface Outgoing extends Entry {
	fileContext?: FileContext;
	revision?: number;
	binding?: string;
	title: string;
	attempt: string;
	targetId?: string;
	mode: TalkMode;
	itemNote?: string;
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
const enrolling = new WeakMap<App, Promise<string>>();
function hex(bytes: Uint8Array) {
	return Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
}
async function prepareDevice(app: App) {
	// SecretStorage holds the high-entropy bearer. Only a digest is synced in the current vault.
	if (!app.vault.getAbstractFileByPath(V2_ACTIVATION)) throw new TalkError('正在等待个人库同步', 401);
	const saved = app.loadLocalStorage(deviceId);
	const slot = typeof saved === 'string' && /^[a-f0-9]{24}$/.test(saved) ? saved : hex(crypto.getRandomValues(new Uint8Array(12)));
	const name = deviceId + '-' + slot;
	let key = app.secretStorage.getSecret(name);
	if (key && issued.test(key)) return key;
	const known = Boolean(key && /^gva_[a-f0-9]{64}$/.test(key));
	if (!known || !key) key = 'gva_' + hex(crypto.getRandomValues(new Uint8Array(32)));
	const hash = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))));
	const proof = 'settings/gvkit/talk-' + hash + '.md';
	if (known) {
		if (!app.vault.getAbstractFileByPath(proof)) throw new TalkError('未找到本机验证记录，请检查个人库同步', 401);
		return key;
	}
	app.secretStorage.setSecret(name, key);
	if (app.secretStorage.getSecret(name) !== key) throw new TalkError('本机身份保存出错');
	await app.vault.create(proof, '<!-- gvkit-talk-v1 ' + hash + ' -->\n');
	app.saveLocalStorage(deviceId, slot);
	return key;
}
function device(app: App) {
	let ready = enrolling.get(app);
	if (!ready) {
		ready = prepareDevice(app).finally(() => enrolling.delete(app));
		enrolling.set(app, ready);
	}
	return ready;
}
export async function talkRequest<T = Snapshot>(app: App, identity: TalkIdentity | undefined,
	method: 'execution' | 'open' | 'send' | 'bind' | 'projects' | 'sessions' | 'members' | 'defaults' | 'stop', data: object = {}): Promise<T> {
	return request<T>(await device(app), method, { ...data, ...identity });
}

// Only after explicit revocation or refusal. Never reactivate automatic enrollment.
export async function recoverDevice(app: App, key: string) {
	const slot = app.loadLocalStorage(deviceId);
	if (!slot || !/^[a-f0-9]{24}$/.test(slot) || !issued.test(key)) throw new TalkError('请核对本机与新设备密钥');
	await request(key, 'defaults', {});
	const name = deviceId + '-' + slot;
	app.secretStorage.setSecret(name, key);
	if (app.secretStorage.getSecret(name) !== key) throw new TalkError('本机身份保存出错');
}
async function request<T>(key: string, method: string, data: object): Promise<T> {
	const response = await requestUrl({
		url: consoleRoot + 'api/arrange/' + method, method: 'POST', contentType: 'application/json',
		headers: { Authorization: 'Bearer ' + key },
		body: JSON.stringify(data), throw: false,
	});
	if (response.status === 401) throw new TalkError(issued.test(key) ? '本机授权已失效' : '正在核实本人设备，等待个人库同步…', 401);
	if (response.status < 200 || response.status >= 300) {
		let reason: string | undefined;
		try { reason = response.json?.error; } catch { /* Non-JSON gateway response. */ }
		throw new TalkError(reason || (response.status === 413 ? '本次内容过大，未发送' : '讨论连接出错'), response.status);
	}
	return response.json as T;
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
