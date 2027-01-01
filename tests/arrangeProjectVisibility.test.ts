import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundle, fields, fixture } from './helpers/arrangeV2Fixture.ts';

const shim = `
export class ItemView { constructor(leaf) { Object.assign(this, leaf); } }
export const Platform={isMobileApp:false,isIosApp:false,isTablet:false};
export class Scope { register() {} }
export class Modal {} export class Menu {} export class Notice {}
export class Setting {} export class TFile {} export class TFolder {}
export const setIcon=()=>{};
export const MarkdownRenderer={render:async()=>{}};
export const requestUrl = req => window.talkRequest(req); export function sanitizeHTMLToDom(){return document.createDocumentFragment();}
export function getFrontMatterInfo(s){const end=s.indexOf('\\n---',4);return s.startsWith('---\\n')&&end>=0?{exists:true,frontmatter:s.slice(4,end),contentStart:end+5}:{exists:false,frontmatter:'',contentStart:0};}
export const parseYaml=JSON.parse;
export const stringifyYaml=value=>JSON.stringify(value)+'\\n';
`;

test('real YAML frontmatter maps development-project ancestry into the default rendered list', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'gvkit-project-visibility-'));
	const model = await bundle();
	try {
		await build({
			stdin: { contents: `export {ArrangeView} from './src/arrangeView';`, resolveDir: process.cwd() },
			bundle: true, platform: 'node', format: 'esm', outfile: join(dir, 'view.mjs'),
			plugins: [{ name: 'obsidian', setup(plugin) {
				plugin.onResolve({ filter: /^obsidian$/ }, () => ({ path: 'obsidian', namespace: 'shim' }));
				plugin.onLoad({ filter: /.*/, namespace: 'shim' }, () => ({ contents: shim, loader: 'js', resolveDir: process.cwd() }));
			} }],
		});
		const { ArrangeView } = await import(pathToFileURL(join(dir, 'view.mjs')).href);
		const project = '01a1757c-ebff-768c-b1c4-209b3f4c126c';
		const direct = '01a22f1f-edb3-72b1-bc73-7cbda1ea579e';
		const otherDirect = '01a25db3-619a-7451-aa53-9444591cba6b';
		const grand = '01a25db3-619a-7451-aa53-9444591cba6c';
		const deep = '01a25db3-619a-7451-aa53-9444591cba6d';
		const other = '01a25db3-619a-7451-aa53-9444591cba6e';
		const order = [project, direct, otherDirect, grand, deep, other];
		const data = fixture(model, { order, dailyGoal: null, timezone: 'Asia/Shanghai' });
		data.put('安排/待执行/' + project + '.md', `---
gvid: ${project}
gvkit_arrange: true
title: "@ 自御系统完善迭代"
parent:
date:
completed_at:
pinned: false
development_project: true
development_completed: false
---
`);
		data.put('安排/待执行/' + direct + '.md', `---
gvid: ${direct}
gvkit_arrange: true
title: 开发工程子事项反馈
parent: ${project}
date:
completed_at:
pinned: false
---
`);
		data.put('安排/待执行/' + otherDirect + '.md', `---
gvid: ${otherDirect}
gvkit_arrange: true
title: 开发工程孙级反馈
parent: ${project}
date:
completed_at:
pinned: false
---
`);
		data.put('安排/待执行/' + grand + '.md', `---
gvid: ${grand}
gvkit_arrange: true
title: 孙级下级
parent: ${direct}
date: 2026-12-10
completed_at:
pinned: false
---
附注中的独有短语。
`);
		data.put('安排/待执行/' + deep + '.md', `---
gvid: ${deep}
gvkit_arrange: true
title: 更深下级
parent: ${grand}
date: 2026-12-10
completed_at:
pinned: false
---
`);
		data.put('安排/待执行/' + other + '.md', `---
gvid: ${other}
gvkit_arrange: true
title: 其它根事项
parent:
date:
completed_at:
pinned: false
---
`);

		const store: any = data.store();
		await store.load();
		const loadedProject = store.items.find((item: any) => item.id === project);
		assert.equal(loadedProject.developmentProject, true, 'development_project:true maps to the runtime flag');
		assert.equal(store.items.find((item: any) => item.id === direct).parent, project);
		assert.equal(store.items.find((item: any) => item.id === otherDirect).parent, project, 'both current feedback items are direct children');
		assert.equal(store.items.find((item: any) => item.id === grand).parent, direct);
		assert.equal(store.items.find((item: any) => item.id === deep).parent, grand);

		await store.toggleDevelopmentProject(project);
		assert.equal(fields(data.data.get('安排/待执行/' + project + '.md')!).development_project, false, 'save writes the YAML key');
		assert.equal(store.items.find((item: any) => item.id === project).developmentProject, false, 'reload maps the saved false value');
		await store.toggleDevelopmentProject(project);
		assert.equal(fields(data.data.get('安排/待执行/' + project + '.md')!).development_project, true);
		assert.equal(store.items.find((item: any) => item.id === project).developmentProject, true);

		const view: any = Object.create(ArrangeView.prototype);
		view.store = store;
		view.choosingParent = null;
		view.searchOpen = false;
		view.filter = 'all';
		view.hierarchyFilter = view.searchHierarchy = 'all';
		view.includeCompleted = false;
		view.searchInput = { value: '' };
		view.searchDate = null;
		view.dailyGoalItem = () => undefined;
		const visibleIds = () => view.mainListItems(null).map((item: any) => item.id);
		assert.deepEqual(visibleIds(), [project, other], 'loaded direct, sibling, grandchild and deeper descendants are folded');

		const node = () => ({ dataset: {} as Record<string, string>, disabled: false, hidden: false,
			empty() {}, createSpan() { return node(); }, createEl() { return node(); }, addClass() {}, setAttribute() {} });
		const list: any = { rows: [], scrollTop: 0, empty() { this.rows = []; }, createDiv() { return node(); } };
		view.list = list;
		view.directorBar = node(); view.settingsButton = node(); view.headline = node(); view.arrangeMoreButton = node(); view.hierarchyButton = node(); view.searchButton = node();
		view.contentEl = { dataset: {} };
		view.row = (_parent: unknown, item: any, _source: string, dailyGoal = false) => list.rows.push({ id: item.id, dailyGoal });
		view.panes = () => []; view.pruneMulti = () => {}; view.syncMulti = () => {};
		view.paintLists();
		assert.deepEqual(list.rows.map((row: any) => row.id), [project, other], 'paintLists final default DOM uses the mapped ancestry');

		view.searchOpen = true;
		view.searchInput.value = '更深';
		assert.deepEqual(visibleIds(), [deep], 'search semantics remain outside default folding');
		const goal = store.items.find((item: any) => item.id === other);
		view.dailyGoalItem = () => goal;
		view.hierarchyFilter = 'roots';
		let empty = false;
		list.createDiv = (options: any) => {
			if (options.cls === 'gvkit-arrange-empty') empty = true;
			return node();
		};
		view.searchInput.value = '独有短语';
		view.paintLists();
		assert.deepEqual({ rows: list.rows, empty }, { rows: [{ id: grand, dailyGoal: false }], empty: false });
		view.searchHierarchy = 'roots';
		assert.deepEqual(visibleIds(), [], 'explicit search hierarchy still applies');
		view.searchHierarchy = 'all';
		view.searchInput.value = '其它根事项';
		view.paintLists();
		assert.deepEqual(visibleIds(), [other]);
		assert.equal(list.rows.length, 1);
		assert.equal(empty, false);
		view.searchInput.value = '无命中内容';
		view.paintLists();
		assert.deepEqual(list.rows, []);
		assert.equal(empty, true);
		view.searchOpen = false;
		view.paintLists();
		assert.deepEqual(list.rows[0], { id: other, dailyGoal: true });
		assert.equal(view.hierarchyFilter, 'roots');
		view.dailyGoalItem = () => undefined;
		view.hierarchyFilter = 'all';
		view.searchOpen = false; view.searchInput.value = ''; view.filter = 'today';
		assert.deepEqual(visibleIds(), [grand, deep], 'today semantics remain outside default folding');
		view.filter = 'all';
		await store.configure({ dailyGoal: { day: '2000-01-01', id: grand } });
		await store.enter();
		assert.equal(store.state.dailyGoal.id, null);
		assert.equal(store.state.dailyGoal.returnedId, grand);
		assert.deepEqual(visibleIds(), [project, other], 'yesterday’s unfinished grandchild stays folded');
		view.choosingParent = { id: null };
		assert.deepEqual(visibleIds(), [project, other], 'the daily goal picker uses the same folding rule');
		view.choosingParent = null;
		view.searchOpen = true;
		view.searchInput.value = '孙级下级';
		assert.deepEqual(visibleIds(), [grand], 'the original goal is still searchable');
	} finally {
		await model.close();
		await rm(dir, { recursive: true, force: true });
		delete (globalThis as any).window;
	}
});
