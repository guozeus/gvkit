import { Modal, Notice, TFile, type App, type MarkdownView, type WorkspaceLeaf } from 'obsidian';
import type { ReadAloudPreferences } from './publishSettings';
import { ArrangeStore } from './arrangeStore';
import { renderArrangeTipsSettings } from './arrangeTips';

export interface SpeechPreferencesStore {
	getReadAloudPreferences(): ReadAloudPreferences;
	setReadAloudPreferences(value: ReadAloudPreferences): Promise<void>;
}

/** Returns the listener cleanup used when the native modal closes. */
export function renderQuickSettings(root: HTMLElement, synth: SpeechSynthesis | undefined, store: SpeechPreferencesStore): () => void {
	const doc = root.ownerDocument;
	root.classList.add('gvkit-quick-settings');
	let choice = store.getReadAloudPreferences();
	let revision = 0, closed = false;
	const heading = doc.createElement('div'); heading.className = 'gvkit-quick-speech-heading';
	heading.textContent = '朗读'; root.append(heading);
	const controls = doc.createElement('div'); controls.className = 'gvkit-quick-settings-controls'; root.append(controls);
	const voiceWrap = doc.createElement('label'); voiceWrap.className = 'gvkit-quick-voice'; controls.append(voiceWrap);
	const voiceCaption = doc.createElement('span'); voiceCaption.setAttribute('aria-hidden', 'true'); voiceWrap.append(voiceCaption);
	const voice = doc.createElement('select');
	voice.setAttribute('aria-label', '朗读音色'); voiceWrap.append(voice);
	const voiceStatus = doc.createElement('p'); voiceStatus.className = 'setting-item-description'; root.append(voiceStatus);
	const slider = (key: 'rate' | 'pitch', name: string, min: string, suffix: string) => {
		const wrap = doc.createElement('label'); wrap.className = 'gvkit-quick-slider'; controls.append(wrap);
		const hint = doc.createElement('span'); hint.className = 'gvkit-quick-slider-hint'; hint.hidden = true;
		const input = doc.createElement('input');
		input.type = 'range'; input.min = min; input.max = '2'; input.step = '0.1'; input.value = String(choice[key]);
		input.setAttribute('aria-label', '朗读' + name);
		const value = doc.createElement('span'); value.className = 'gvkit-quick-slider-value'; value.setAttribute('aria-hidden', 'true');
		wrap.append(hint, input, value);
		const update = () => {
			const text = Number(input.value).toFixed(1) + suffix;
			value.textContent = text; hint.textContent = name + ' ' + text; input.setAttribute('aria-valuetext', text);
			// Keep the inline value on the opposite half from the native thumb.
			const left = Number(input.value) > (Number(input.min) + Number(input.max)) / 2;
			value.style.insetInlineStart = left ? '8px' : 'auto';
			value.style.insetInlineEnd = left ? 'auto' : '8px';
		};
		const show = () => { hint.hidden = false; value.hidden = true; };
		const hide = () => { hint.hidden = true; value.hidden = false; };
		input.addEventListener('pointerdown', show);
		input.addEventListener('input', () => { update(); show(); });
		input.addEventListener('pointerup', hide);
		input.addEventListener('pointercancel', hide);
		input.addEventListener('keyup', hide);
		input.addEventListener('blur', hide);
		input.addEventListener('change', () => { choice[key] = Number(input.value); hide(); save(); });
		update();
		return { input, update };
	};
	const rate = slider('rate', '语速', '0.5', '×');
	const pitch = slider('pitch', '音高', '0', '');
	const status = doc.createElement('p'); status.setAttribute('role', 'status'); root.append(status);
	const refreshVoices = () => {
		voice.replaceChildren();
		const group = doc.createElement('optgroup'); group.label = '朗读音色'; voice.append(group);
		const add = (value: string, title: string) => {
			const option = doc.createElement('option'); option.value = value; option.textContent = title; group.append(option);
		};
		add('', '自动（沿用默认朗读）');
		const available = synth?.getVoices() ?? [];
		const voices = available.filter(item => /^zh(?:[-_]|$)/i.test(item.lang));
		for (const item of voices) add(item.voiceURI, item.name + ' · ' + item.lang);
		const selected = available.find(item => item.voiceURI === choice.voiceURI);
		const missing = choice.voiceURI && !selected;
		voice.value = voices.some(item => item.voiceURI === choice.voiceURI) ? choice.voiceURI : '';
		const name = voices.find(item => item.voiceURI === voice.value)?.name ?? '自动';
		voiceCaption.textContent = [...name].slice(0, 2).join('');
		voice.title = '朗读音色：' + name;
		voiceStatus.textContent = !synth ? '当前设备未提供朗读能力。' : missing
			? '已保存的音色当前不可用，暂用自动音色；声库更新后会重新匹配。'
			: selected && !voices.includes(selected) ? '已保存的其他语言音色继续保留；可改选中文音色。'
			: !available.length ? '系统尚未返回音色列表，仍可用默认音色朗读。'
			: !voices.length ? '设备暂无中文音色，可使用自动朗读。' : '';
		voiceStatus.hidden = !voiceStatus.textContent;
	};
	const save = () => {
		const current = ++revision;
		status.textContent = '正在保存…';
		void store.setReadAloudPreferences({ ...choice }).then(() => {
			if (!closed && current === revision) status.textContent = '已保存，下次朗读生效。';
		}).catch(() => {
			if (closed || current !== revision) return;
			choice = store.getReadAloudPreferences();
			rate.input.value = String(choice.rate); pitch.input.value = String(choice.pitch);
			rate.update(); pitch.update(); refreshVoices(); status.textContent = '未能保存，请重新调整后重试。';
		});
	};
	voice.addEventListener('change', () => { choice.voiceURI = voice.value; refreshVoices(); save(); });
	synth?.addEventListener('voiceschanged', refreshVoices);
	refreshVoices();
	return () => { closed = true; synth?.removeEventListener('voiceschanged', refreshVoices); };
}

export class QuickSettingsModal extends Modal {
	private cleanup: (() => void) | null = null;
	private closed = false;
	constructor(app: App, private synth: SpeechSynthesis | undefined, private store: SpeechPreferencesStore, private arrange: ArrangeStore) { super(app); }
	onOpen(): void {
		this.closed = false;
		this.modalEl.classList.add('gvkit-quick-settings-modal');
		this.setTitle('GVKit 快捷设置');
		this.cleanup = renderQuickSettings(this.contentEl, this.synth, this.store);
		// Reuse the single ArrangeStore and perform a read-only refresh. Opening
		// quick settings must never create a second writer or trigger day rollover.
		void this.arrange.refreshDocument().then(() => { if (!this.closed) renderArrangeTipsSettings(this.contentEl, this.arrange); }).catch(() => {
			if (!this.closed) this.contentEl.createEl('p', { text: '置顶提醒配置暂时无法读取，请关闭后重试。' });
		});
	}
	onClose(): void { this.closed = true; this.cleanup?.(); this.cleanup = null; this.contentEl.replaceChildren(); }
}

async function addChapter(index: TFile): Promise<void> {
	const folder = index.parent;
	if (!folder) return;
	let first = false, highest = 0;
	for (const file of folder.children) {
		if (!(file instanceof TFile)) continue;
		const match = /^第([1-9]\d*)章\.md$/i.exec(file.name);
		if (!match) continue;
		const number = Number(match[1]);
		if (number === 1) first = true;
		highest = Math.max(highest, number);
	}
	const name = `第${first ? highest + 1 : 1}章`;
	try {
		await index.vault.create(index.path.slice(0, -index.name.length) + name + '.md', '');
		new Notice(`已创建${name}`);
	} catch {
		new Notice(`创建${name}出错，请检查目录后重试`);
	}
}

interface Entry { chapter?: HTMLElement; view: MarkdownView; button: HTMLElement; modeButton: HTMLElement | null }

export class DocumentQuickSettings {
	private entries = new Map<WorkspaceLeaf, Entry>();
	private disposed = false;
	constructor(private host: {
		getLeaves(): WorkspaceLeaf[];
		isMobile: boolean;
		openSettings(view: MarkdownView): void;
	}) {}

	refresh(): void {
		if (this.disposed) return;
		const leaves = this.host.getLeaves();
		for (const [leaf, entry] of this.entries) {
			if (!leaves.includes(leaf) || leaf.view !== entry.view || entry.view.file?.extension !== 'md') {
				entry.chapter?.remove(); entry.button.remove(); entry.modeButton?.classList.remove('gvkit-hide-mode-toggle'); this.entries.delete(leaf);
			}
		}
		for (const leaf of leaves) {
			const view = leaf.view as MarkdownView;
			if (view.getViewType() !== 'markdown' || view.file?.extension !== 'md') continue;
			let entry = this.entries.get(leaf);
			if (!entry) {
				const button = view.addAction('settings', 'GVKit 快捷设置', () => {
					if (!this.disposed && this.entries.get(leaf)?.view === view && leaf.view === view && view.file?.extension === 'md') this.host.openSettings(view);
				});
				button.classList.add('gvkit-quick-settings-action');
				entry = { view, button, modeButton: null }; this.entries.set(leaf, entry);
			}
			const isIndex = /^index\.md$/i.test(view.file.name);
			if (isIndex && !entry.chapter) {
				const button = view.addAction('book-plus', '新建下一章', async () => {
					const file = view.file;
					if (this.entries.get(leaf)?.chapter !== button || leaf.view !== view ||
						!file || !/^index\.md$/i.test(file.name) || button.hasAttribute('aria-busy')) return;
					button.setAttribute('aria-busy', 'true');
					try { await addChapter(file); }
					finally { button.removeAttribute('aria-busy'); }
				});
				entry.chapter = button;
			} else if (!isIndex && entry.chapter) {
				entry.chapter.remove();
				delete entry.chapter;
			}
			// Obsidian addAction prepends. Move this button itself to the actual right edge,
			// including after the native more-options button, without replacing any action.
			const actions = entry.button.parentElement;
			if (actions && actions.lastElementChild !== entry.button) actions.append(entry.button);
			// Native MarkdownView's dedicated switcher, verified against Obsidian 1.14.5.
			// No icon-name / translated-label matching and no other view actions touched.
			const modeButton = (view as MarkdownView & { modeButtonEl?: HTMLElement }).modeButtonEl;
			if (entry.modeButton !== modeButton) entry.modeButton?.classList.remove('gvkit-hide-mode-toggle');
			entry.modeButton = this.host.isMobile && modeButton && view.containerEl.contains(modeButton) ? modeButton : null;
			entry.modeButton?.classList.add('gvkit-hide-mode-toggle');
		}
	}

	destroy(): void {
		this.disposed = true;
		for (const entry of this.entries.values()) { entry.chapter?.remove(); entry.button.remove(); entry.modeButton?.classList.remove('gvkit-hide-mode-toggle'); }
		this.entries.clear();
	}
}
