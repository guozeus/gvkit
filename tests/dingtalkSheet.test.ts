import { bundle, fixture } from './helpers/arrangeV2Fixture.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { Window } from 'happy-dom';

test('normal DingTalk links resolve real sheets while exact links keep the existing path', async t => {
    const window = new Window();
    const document = window.document;
    const proto: any = window.HTMLElement.prototype;
    proto.addClass = function(c: string) { this.classList.add(c); };
    proto.empty = function() { this.replaceChildren(); };
    proto.setText = function(text: string) { this.textContent = text; };
    proto.createDiv = function(o: any = {}) { return this.createEl('div', typeof o === 'string' ? { cls: o } : o); };
    proto.createEl = function(tag: string, o: any = {}) {
        const e: any = document.createElement(tag);
        if (o.text) e.textContent = o.text;
        if (o.cls) e.className = o.cls;
        for (const key of ['type', 'value', 'placeholder', 'href']) if (o[key] !== undefined) e[key] = o[key];
        if (o.attr) for (const [key, value] of Object.entries(o.attr)) e.setAttribute(key, String(value));
        this.append(e);
        return e;
    };
    const mock = `
        export class Modal {
            constructor(){this.contentEl=globalThis.sheetHost.document.createElement('div')}
            setTitle(){} open(){globalThis.sheetHost.document.body.append(this.contentEl)}
            close(){this.contentEl.remove();this.onClose?.()}
        }
        export class Notice { constructor(){} }
    `;
    const { outputFiles } = await build({ entryPoints: ['src/dingtalkSheet.ts'], bundle: true, write: false,
        format: 'esm', platform: 'node', plugins: [{ name: 'obsidian', setup(b) {
            b.onResolve({ filter: /^obsidian$/ }, () => ({ path: 'shim', namespace: 'test' }));
            b.onLoad({ filter: /.*/, namespace: 'test' }, () => ({ contents: mock }));
        } }] });
    const g = globalThis as any;
    g.sheetHost = window;
    g.window = window;
    const calls: any[] = [];
    const saved: any[] = [];
    let override: Record<string, unknown> = {};
    let latestRequest: any;
    let multiple = false;
    let pending = false;
    let unavailable = false;
    const files = new Map<string, {path: string; raw: string}>();
    const vault = {
        getAbstractFileByPath: () => null,
        createFolder: async (path: string) => { assert.equal(path, 'settings/gvkit/dingtalk'); },
        getFileByPath: (path: string) => files.get(path),
        create: async (path: string, raw: string) => {
            assert.match(raw, /^<!-- gvkit-dingtalk-request -->\n/);
            const request = JSON.parse(raw.split('\n')[1]!);
            assert.equal(path, 'settings/gvkit/dingtalk/' + request.request_id + '.md');
            assert.equal(files.has(path), false);
            calls.push(request);
            if (request.kind === 'check') latestRequest = request;
            if (unavailable) throw Error('offline');
            files.set(path, {path, raw});
        },
        read: async (file: {path: string; raw: string}) => {
            if (pending || file.raw.startsWith('<!-- gvkit-dingtalk-reply')) return file.raw;
            const request = JSON.parse(file.raw.split('\n')[1]!);
            const result = request.kind === 'tabs'
                ? { sheets: multiple ? [{ id: 'st-first', name: '第一页' }, { id: 'st-template', name: '模板' }]
                    : [{ id: 'st-only', name: '唯一页签' }] }
                : { root: request.root, url: request.link, note_indent: request.note_indent,
                    binding_id: 'binding', status: 'synced', checked: 9, added: 0, corrected: 0, moved: 0, deleted: 0 };
            file.raw = '<!-- gvkit-dingtalk-reply -->\n' + JSON.stringify({ request_id: request.request_id, ...result, ...override });
            return file.raw;
        },
        delete: async (file: {path: string}) => { files.delete(file.path); },
    };
    const { DingTalkSheets } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
    const store = {
        getSheetPublication: async () => ({ url: saved.at(-1)?.[1] ?? '', noteIndent: saved.at(-1)?.[2] ?? 2 }),
        sheetSourceReady: () => true,
        load: async () => {},
        setSheetPublication: async (...args: any[]) => { saved.push(args); },
    };
    const plugin = { app: { vault } };
    const ui = new DingTalkSheets(plugin, store);
    const node = 'a'.repeat(32);
    const open = async () => {
        await ui.open({ root: 'root', current: () => true });
        return {
            input: document.querySelector<HTMLInputElement>('input[type=url]')!,
            confirm: [...document.querySelectorAll('button')].find(b => b.textContent === '确定') as HTMLButtonElement,
        };
    };

    try {
        let view = await open();
        assert.match(document.body.textContent!, /粘贴钉钉表格链接.*确定.*页签列表.*点选要同步的页签/);
        const exact = `https://alidocs.dingtalk.com/i/nodes/${node}?sheetId=st-exact&iframeQuery=anchorId%3D123`;
        view.input.value = exact;
        await view.confirm.onclick!(new window.MouseEvent('click'));
        await Promise.resolve();
        assert.deepEqual(saved, [['root', exact, 2]]);
        assert.deepEqual(calls.map(c => c.kind), ['check']);
        assert.equal(latestRequest.link, exact.split('&')[0]);
        assert.match(document.body.textContent!, /已核对 9 行，内容一致/);

        ui.panel?.close();
        view = await open();
        view.input.value = `https://alidocs.dingtalk.com/i/nodes/${node}`;
        await view.confirm.onclick!(new window.MouseEvent('click'));
        await Promise.resolve();
        assert.deepEqual(saved.at(-1), ['root', `https://alidocs.dingtalk.com/i/nodes/${node}?sheetId=st-only`, 2]);
        assert.match(document.body.textContent!, /已核对 9 行，内容一致/);

        ui.panel?.close();
        view = await open();
        multiple = true;
        view.input.value = `https://alidocs.dingtalk.com/i/nodes/${node}?iframeQuery=anchorId%3D456`;
        await view.confirm.onclick!(new window.MouseEvent('click'));
        assert.match(document.body.textContent!, /选择要同步的页签/);
        assert.match(document.body.textContent!, /第一页/);
        const template = [...document.querySelectorAll('button')].find(b => b.textContent === '模板') as HTMLButtonElement;
        await template.onclick!(new window.MouseEvent('click'));
        await Promise.resolve();
        assert.deepEqual(saved.at(-1), ['root', `https://alidocs.dingtalk.com/i/nodes/${node}?sheetId=st-template`, 2]);
        assert.match(document.body.textContent!, /已核对 9 行，内容一致/);
        ui.panel?.close();
        view = await open();
        view.input.value = exact;
        document.querySelector<HTMLInputElement>('input[type=number]')!.value = '5';
        await view.confirm.onclick!(new window.MouseEvent('click'));
        await Promise.resolve();
        assert.deepEqual(saved.at(-1), ['root', exact, 5]);
        assert.equal(latestRequest.note_indent, 5);
        assert.match(document.body.textContent!, /已核对 9 行，内容一致/);

        const priorId = latestRequest.request_id;
        view = await open();
        assert.equal(view.input.value, exact);
        assert.equal(document.querySelector<HTMLInputElement>('input[type=number]')!.value, '5');
        const count = calls.length;
        pending = true;
        const waiting = view.confirm.onclick!(new window.MouseEvent('click'));
        await view.confirm.onclick!(new window.MouseEvent('click'));
        await new Promise(resolve => setImmediate(resolve));
        assert.equal(calls.length, count + 1);
        assert.match(document.body.textContent!, /正在核对/);
        assert.notEqual(latestRequest.request_id, priorId);
        override = { added: 1, corrected: 2, moved: 3, deleted: 4 };
        pending = false;
        await waiting;
        assert.match(document.body.textContent!, /已核对 9 行，补齐 1 行，修正 2 行，移动 3 行，删除 4 行/);
        for (const [data, expected] of [
            [{ request_id: priorId }, /回执与本次核对不符/],
            [{ note_indent: 2 }, /回执与本次核对不符/],
            [{ url: exact.split('?')[0] + '?sheetId=other' }, /回执与本次核对不符/],
            [{ root: 'other' }, /回执与本次核对不符/],
            [{ checked: null }, /结果不完整/],
            [{ status: 'blocked', reason: 'unbound' }, /页签尚未绑定/],
            [{ status: 'blocked', reason: 'settings_changed' }, /发布设置尚未同步/],
            [{ status: 'blocked', reason: 'synthetic_unknown' }, /本次核对未完成/],
            [{ status: 'blocked', reason: 'waiting_source' }, /等待自御原件或发布设置同步/],
        ] as const) {
            override = data;
            view = await open();
            await view.confirm.onclick!(new window.MouseEvent('click'));
            assert.match(document.body.textContent!, expected);
            assert.doesNotMatch(document.body.textContent!, /已核对|synthetic_unknown/);
            if ('request_id' in data) {
                assert.equal(files.size, 1, 'a different receipt must not be deleted');
                assert.equal(JSON.parse([...files.values()][0]!.raw.split('\n')[1]!).request_id, priorId);
                files.clear();
            }
        }
        override = {};
        assert.equal(saved.length, 4, 'unchanged confirmation never calls the source setter');
        assert.equal(files.size, 0);
        // Simulate a device where the board key is stale. It must never be read.
        let secretReads = 0;
        Object.assign(plugin.app, {secretStorage: { getSecret: () => { secretReads++; return 'stale'; } }});
        multiple = true;
        view = await open();
        view.input.value = exact.split('?')[0]!;
        await view.confirm.onclick!(new window.MouseEvent('click'));
        assert.match(document.body.textContent!, /选择要同步的页签/);
        const other = [...document.querySelectorAll('button')].find(b => b.textContent === '模板') as HTMLButtonElement;
        await other.onclick!(new window.MouseEvent('click'));
        assert.equal(secretReads, 0);
        assert.match(document.body.textContent!, /已核对 9 行，内容一致/);
        assert.equal(files.size, 0);

        pending = true;
        view = await open();
        view.input.value = exact;
        t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() });
        const timeout = view.confirm.onclick!(new window.MouseEvent('click'));
        await new Promise(resolve => setImmediate(resolve));
        assert.match(document.body.textContent!, /设置已保存，正在等待同步/);
        assert.doesNotMatch(document.body.textContent!, /已核对/);
        t.mock.timers.tick(181_000);
        await timeout;
        t.mock.timers.reset();
        assert.match(document.body.textContent!, /设置已保存。等待核对超时/);
        assert.equal(files.size, 0);
        view = await open();
        view.input.value = exact.split('?')[0]!;
        const beforeCancel = saved.length;
        const lookup = view.confirm.onclick!(new window.MouseEvent('click'));
        await new Promise(resolve => setImmediate(resolve));
        ui.panel?.close();
        await lookup;
        assert.equal(files.size, 0);
        assert.equal(saved.length, beforeCancel);
        pending = false;
        unavailable = true;
        view = await open();
        document.querySelector<HTMLInputElement>('input[type=number]')!.value = '6';
        await view.confirm.onclick!(new window.MouseEvent('click'));
        assert.match(document.body.textContent!, /设置已保存。暂时无法核对/);
        assert.doesNotMatch(document.body.textContent!, /复制该页签|无权|已核对/);
        assert.deepEqual(saved.at(-1), ['root', exact, 6]);
        assert.equal(secretReads, 0);
    } finally {
        ui.panel?.close();
        delete g.sheetHost;
        delete g.window;
        await window.happyDOM.close();
    }
});

test('publishing settings preserves unrelated frontmatter and note text', async t => {
    const m = await bundle();
    t.after(m.close);
    const f = fixture(m);
    const file = f.item('root', { title: '合成标题', extra: '合成属性' });
    const original = f.data.get(file.path)! + '合成正文\n\n  保留空白\n';
    f.put(file.path, original);
    const store = f.store();
    t.after(() => { delete (globalThis as any).window; });
    await store.load();
    const link = 'https://alidocs.dingtalk.com/i/nodes/' + 'a'.repeat(32) + '?sheetId=st-test';
    for (const indent of [2, 5]) {
        await store.setSheetPublication('root', link, indent);
        const source = f.data.get(file.path)!;
        assert.equal(source.replace(/^dingtalk_sheet:\n  url: .*\n  note_indent: \d+\n/m, ''), original);
        assert.deepEqual(await store.getSheetPublication('root'), { url: link, noteIndent: indent });
        const writes = f.writes.length;
        await store.setSheetPublication('root', link, indent);
        assert.equal(f.writes.length, writes);
    }
});

test('six-hash color syncs across devices without changing item text or the order log', async t => {
    const m = await bundle();
    t.after(() => m.close());
    const f = fixture(m);
    f.item('one', { title: '###### 事项' });
    const a = f.store(), b = f.store();
    await a.refreshDocument();
    assert.equal(await a.getSheetColor(), 'gold');
    const before = new Map(f.data);
    await a.setSheetColor('purple');
    assert.equal(await b.getSheetColor(), 'purple');
    await Promise.all([a.setSheetColor('gold'), a.setSheetColor('purple'), a.setSheetColor('gold')]);
    assert.equal(await b.getSheetColor(), 'gold');
    await b.refreshDocument();
    assert.equal(b.items[0].title, '###### 事项');
    assert.equal(b.configIssue, null);
    for (const [path, raw] of before) assert.equal(f.data.get(path), raw);
    assert.deepEqual([...f.data.keys()].filter(k => !before.has(k)), [m.V2_ROOT + '/dingtalk-six-hash.md']);
});
