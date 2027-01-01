import type { App } from 'obsidian';

export const WORLD_PATH = 'settings/gvkit/world.md';
const marker = '<!-- gvkit-world-v1 -->\n';
const storage = 'gvkit-world-reading-v1';
const day = 86400000;

type Report = {
	title: string; summary: string; detail: string; source: string; url: string;
	dateOnly?: boolean; status: string; kind: string; observed?: number; at: number; score: number; interest: boolean;
};
type Story = { selected: true; surprise: boolean; id: string; rev: string; change: string; at: number; lead: Report; history: Report[] };
type Digest = { edition: 2; updated: number; checked: number; errors: string[]; events: Story[] };
type Reading = { words: string; following: string[]; less: string[]; seen: string[] };

function strings(value: unknown): value is string[] {
	return Array.isArray(value) && value.every(v => typeof v === 'string');
}

function report(r: Report) {
	return r && strings([r.title, r.summary, r.source, r.url, r.detail, r.status, r.kind])
		&& Number.isFinite(r.at) && Number.isFinite(r.score) && typeof r.interest === 'boolean';
}

export function parseDigest(raw: string): Digest {
	raw = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
	if (!raw.startsWith(marker)) throw Error('格式不符');
	const d: Digest = JSON.parse(raw.slice(marker.length));
	if (d.edition !== 2) throw Error('等待精选同步');
	if (!Number.isFinite(d.updated) || !Number.isFinite(d.checked) || !strings(d.errors)
		|| !Array.isArray(d.events) || !d.events.every(e => e && e.selected === true && typeof e.surprise === 'boolean' && strings([e.id,e.rev,e.change])
			&& /^[a-f0-9]{18}$/.test(e.id) && /^[a-f0-9]{18}$/.test(e.rev) && Number.isFinite(e.at)
			&& report(e.lead) && Array.isArray(e.history) && e.history.length && e.history.every(report))) {
		throw Error('缓存不完整');
	}
	return d;
}

export function isArchive(source: string) {
	return /^(自由微信|CDT·404文库)/.test(source);
}

export function link(url: string) {
	if (url.length > 500 || /[\s\\]|\.\./.test(url)) return '';
	if (/^https:\/\/t\.me\/tnews365\/\d+$/.test(url)) return url.replace('https://t.me/', 'https://t.me/s/');
	const paths = [
		/^www\.zaobao\.com\.sg\/news\/china\/story\d+-\d+$/,
		/^chinadigitaltimes\.net\/chinese\/\d+\.html$/,
		/^freewechat\.com\/a\/[\w=-]+\/\d+\/\d+$/,
		/^huggingface\.co\/blog\/(?:[\w.-]+\/)?[\w.-]+\/?$/,
		/^techcrunch\.com\/\d{4}\/\d\d\/\d\d\/[\w-]+\/$/,
		/^simonwillison\.net\/\d{4}\/[A-Za-z]+\/\d{1,2}\/[\w.-]+\/$/,
		/^www\.v2ex\.com\/t\/\d+$/,
		/^www1\.folha\.uol\.com\.br\/[a-z-]+\/\d{4}\/\d\d\/[a-z0-9-]+\.shtml$/,
		/^victimsofcommunism\.org\/[a-z0-9-]+\/$/,
		/^www\.404media\.co\/[\w-]+\/$/,
		/^arstechnica\.com\/[\w-]+\/\d{4}\/\d\d\/[\w-]+\/$/,
		/^openai\.com\/index\/[\w-]+\/$/,
		/^www\.solidot\.org\/story\?sid=\d+$/,
	];
	return url.startsWith('https://') && paths.some(path => path.test(url.slice(8))) ? url : '';
}

export function rank(d: Digest, p: Reading, now: number) {
	const terms = p.words.toLowerCase().split(/[\s，、,]+/).filter(Boolean);
	const list = d.events.map(e => {
		const r = e.lead;
		const match = terms.some(w => (r.title + r.summary).toLowerCase().includes(w));
		const follow = p.following.includes(e.id);
		const less = p.less.includes(r.kind);
		const age = (now - e.at) / day;
		const fresh = !p.seen.includes(e.rev) && age <= 3;
		const score = r.score - age * 1.6 + (match ? 6 : r.interest ? 1 : 0)
			+ (follow ? 10 : less ? -10 : 0) + (e.change === '更正' ? 20 : e.change ? 3 : 0);
		return { e, fresh, score, outside: e.surprise && !less && !follow && !match && r.score >= 4 };
	}).sort((a,b) => Number(b.fresh)-Number(a.fresh) || b.score-a.score || b.e.at-a.e.at);
	const discovery = list.find(x => x.fresh && x.outside);
	if (discovery && list.indexOf(discovery) > 3) {
		list.splice(list.indexOf(discovery),1);
		list.splice(3,0,discovery);
	}
	return { list, discovery };
}

function date(at: number) {
	return new Date(at).toLocaleString('zh-CN', { month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit' });
}

function reportDate(r: Report) {
	return r.dateOnly ? new Date(r.at).toLocaleDateString('zh-CN',{ timeZone:'Asia/Shanghai', month:'numeric', day:'numeric' }) : date(r.at);
}

function add<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text = '') {
	const node = parent.ownerDocument.createElement(tag);
	node.textContent = text;
	parent.appendChild(node);
	return node;
}

function action(parent: HTMLElement, label: string, run: () => void) {
	const b = add(parent,'button',label);
	b.type = 'button';
	b.onclick = run;
	return b;
}

export class WorldPanel {
	private panel?: HTMLElement;
	private observer?: IntersectionObserver;
	private cache?: Digest;
	private generation = 0;
	private entry: HTMLButtonElement;
	private app: App;

	constructor(app: App, entry: HTMLButtonElement) {
		this.app = app;
		this.entry = entry;
		entry.onclick = () => this.panel ? this.close() : void this.open();
		entry.setAttribute('aria-pressed','false');
	}

	close() {
		this.generation++;
		this.observer?.disconnect();
		this.panel?.remove();
		this.panel = undefined;
		this.entry.setAttribute('aria-pressed','false');
	}

	position() {
		const host = this.panel?.parentElement;
		if (!host) return;
		const header = this.entry.closest<HTMLElement>('.view-header') ?? this.entry.closest<HTMLElement>('.gvkit-native-actions');
		if (this.panel && header) {
			this.panel.style.top = Math.max(header.offsetHeight, header.getBoundingClientRect().bottom - host.getBoundingClientRect().top) + 'px';
		}
	}

	private async open() {
		this.close();
		const host = this.app.workspace.getMostRecentLeaf()?.view.containerEl;
		if (!host?.contains(this.entry)) return;
		const token = this.generation;
		const panel = this.panel = add(host,'section');
		panel.className = 'gvkit-world';
		panel.setAttribute('aria-label','看世界');
		this.position();
		this.entry.setAttribute('aria-pressed','true');
		panel.onkeydown = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); this.close(); this.entry.focus(); } };
		const frame = add(panel,'div');
		const bar = add(frame,'header');
		add(bar,'strong','看世界');
		const state = add(bar,'small','读取本地速览…');
		state.setAttribute('role','status');
		const settings = add(frame,'div');
		settings.hidden = true;
		action(bar,'偏好',() => { settings.hidden = !settings.hidden; });
		action(bar,'收起',() => this.close());
		const message = add(frame,'div');
		const body = add(frame,'div');
		const win = panel.ownerDocument.defaultView;
		let data = this.cache;
		let error = '';
		try {
			const raw = await this.app.vault.adapter.read(WORLD_PATH);
			if (token !== this.generation) return;
			const latest = parseDigest(raw);
			if (data && latest.checked < data.checked) error = '同步尚未追上，保留较新缓存';
			else data = this.cache = latest;
		} catch (err) {
			if (token !== this.generation) return;
			error = data ? '读取出错，保留上次速览' : err instanceof Error && err.message === '等待精选同步' ? err.message : '暂时读不到速览，请检查同步';
		}
		if (win?.navigator.onLine === false) add(message,'small','离线 · 仅显示本机内容');
		if (data) {
			state.textContent = data.updated ? date(data.updated) + ' 精选' : '等待精选';
			if (Date.now()-data.checked > 75*60000 || Date.now()-data.updated > 30*3600000) add(message,'small','更新延迟，检查同步或稍后重试');
			if (data.errors.length) add(message,'small','部分更新受限 · '+data.errors.join('、'));
		} else state.textContent = '';
		if (error) add(message,'small',error);
		if (message.childElementCount) action(message,'重读缓存',() => void this.open());
		if (!data) return;
		const feed = data;
		const p: Reading = { words:'', following:[], less:[], seen:[] };
		try {
			const saved = this.app.loadLocalStorage(storage);
			if (saved && typeof saved.words === 'string' && strings(saved.following) && strings(saved.less) && strings(saved.seen)) {
				Object.assign(p,{ words:saved.words, following:saved.following, less:saved.less, seen:saved.seen });
			}
		} catch { add(message,'small','偏好读取出错'); }
		const save = () => {
			try { this.app.saveLocalStorage(storage,p); }
			catch { message.textContent = '本机阅读记录保存出错'; }
		};
		const field = add(settings,'input');
		field.placeholder = '关注词，用空格分开';
		field.setAttribute('aria-label','本机关注词');
		field.value = p.words;
		field.maxLength = 200;
		action(settings,'应用',() => { p.words = field.value.trim(); save(); settings.hidden = true; draw(); });
		const reduced = add(settings,'div');
		function preferences() {
			reduced.replaceChildren();
			for (const name of p.less) action(reduced,'恢复 '+name,() => {
				p.less.splice(p.less.indexOf(name),1); save(); preferences(); draw();
			});
		}
		preferences();
		let mode = '速览';
		const mark = (e: Story) => {
			if (token !== this.generation || p.seen.includes(e.rev)) return;
			p.seen = [e.rev,...p.seen].slice(0,600);
			save();
		};
		const draw = () => {
			this.observer?.disconnect();
			body.replaceChildren();
			const tabs = add(body,'nav');
			for (const name of ['速览','回看','追踪']) {
				action(tabs,name,() => { mode=name; draw(); }).setAttribute('aria-pressed',String(mode===name));
			}
			const { list, discovery } = rank(feed,p,Date.now());
			const rows = mode==='速览' ? list.filter(x => x.fresh) : list.filter(x => mode==='回看' || p.following.includes(x.e.id)).sort((a,b) => b.e.at-a.e.at);
			if (!rows.length) {
				add(body,'p',mode==='追踪' ? '展开条目可追踪此事' : message.childElementCount ? '当前缓存里没有更多条目' : mode==='速览' ? '已看到这里，可回看此前条目' : '缓存中暂无条目');
			}
			const visible = new Map<Element,Story>();
			const Observer = win?.IntersectionObserver;
			if (Observer) this.observer = new Observer(entries => {
				for (const x of entries) {
					const story = visible.get(x.target);
					if (story && x.isIntersecting && x.intersectionRatio >= .65 && !panel.ownerDocument.hidden) mark(story);
				}
			},{ root:panel, threshold:.65 });
			let index = 0;
			const more = () => {
				for (const item of rows.slice(index,index+8)) {
					const e = item.e, r = e.lead;
					const card = add(body,'details');
					const head = add(card,'summary');
					add(head,'strong',(e.change ? e.change+' · ' : '')+r.title);
					add(head,'span',r.summary);
					add(head,'small',(mode==='速览' && item===discovery ? '意外发现 · ' : '')+reportDate(r)+' · '+r.source);
					visible.set(head,e);
					this.observer?.observe(head);
					card.ontoggle = () => { if (card.open) mark(e); };
					const tools = add(card,'div');
					if (e.history.length>1) add(card,'small','来源与历史 · 转载可能来自同一原稿');
					const toggle = (values:string[],value:string,on:string,off:string) => {
						const label = () => values.includes(value) ? off : on;
						const b = action(tools,label(),() => {
							const i = values.indexOf(value);
							if (i<0) values.push(value); else values.splice(i,1);
							b.textContent=label(); save(); preferences();
						});
					};
					toggle(p.following,e.id,'追踪此事','取消追踪');
					toggle(p.less,r.kind,'减少此类 · '+r.kind,'恢复此类 · '+r.kind);
					const star = action(tools,'收藏到笔记',async () => {
						star.disabled=true; star.textContent='保存中…';
						try {
							const path = '看世界-'+e.rev+'.md';
							if (!link(r.url)) throw Error();
							const safe = (s:string) => s.replace(/[\r\n]/g,' ').replace(/[\\<>\[\]!#*_|~{}]/g,'\\$&').replace(/\x60/g,'ˋ');
							const note = '# '+safe(r.title)+'\n\n'+safe(r.summary)+'\n\n'+reportDate(r)+' · '+safe(r.source)+'\n\n'+link(r.url)+'\n';
							const vault=this.app.vault;
							if (!vault.getAbstractFileByPath(path)) await vault.create(path,note);
							else if (!(await vault.adapter.read(path)).includes(link(r.url))) throw Error();
							star.textContent='已收藏';
						} catch { star.disabled=false; star.textContent='保存出错，重试'; }
					});
					for (const h of e.history) {
						const line = add(card,'article');
						add(line,'small',reportDate(h)+' · '+h.source+' · '+h.status);
						if (h.observed && Number.isFinite(h.observed)) add(line,'small',' · '+date(h.observed)+' 发现改稿');
						if (link(h.url)) {
							const a=add(line,'a',isArchive(h.source) ? '存档 ↗' : '原文 ↗');
							a.href=link(h.url); a.target='_blank'; a.rel='noopener noreferrer';
						}
						if (h.title!==r.title) add(line,'strong',h.title);
						if (h.summary!==r.summary) add(line,'p',h.summary);
						if (h.detail) add(line,'p',h.detail);
						if (h.source.startsWith('CDT·404文库') && h===e.history[0]) add(line,'small','据订阅正文 · 存档页可能要求验证');
					}
				}
				index+=8;
				if (index<rows.length) {
					const next = action(body,'再看一些',() => { next.remove(); more(); });
				} else if (mode==='速览') action(body,'回看全部',() => { mode='回看'; panel.scrollTop=0; draw(); });
			};
			more();
		};
		draw();
	}
}
