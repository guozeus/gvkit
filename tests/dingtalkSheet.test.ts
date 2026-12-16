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
        export const requestUrl = options => globalThis.sheetRequest(options);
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
    let lookupStatus = 200;
    let bindingStatus = 200;
    const earlierBindings: any[] = [];
    let losePostReply = false;
    const receipt = () => ({ root: latestRequest.root, request_id: latestRequest.request_id, url: latestRequest.link,
        note_indent: latestRequest.note_indent, binding_id: 'binding', status: 'synced', checked: 9,
        added: 0, corrected: 0, moved: 0, deleted: 0, ...override });
    g.sheetRequest = async (options: any) => {
        calls.push(options);
        if (options.url.endsWith('/targets')) {
            const link = JSON.parse(options.body).link as string;
            return { status: 200, json: link.includes('iframeQuery')
                ? { sheets: [{ id: 'st-first', name: '第一页' }, { id: 'st-template', name: '模板' }] }
                : { sheets: [{ id: 'st-only', name: '唯一页签' }] } };
        }
        if (options.method === 'GET' && options.url.endsWith('/sheets?root=root')) {
            assert.match(document.body.textContent!, /设置已保存，正在等待同步/);
            assert.doesNotMatch(document.body.textContent!, /内容一致|已核对|核对受阻/);
            const latest = saved.at(-1);
            const binding = earlierBindings.length ? earlierBindings.shift()
                : { root: 'root', url: latest[1], note_indent: latest[2], status: 'synced' };
            return { status: bindingStatus, json: { binding } };
        }
        if (options.method === 'POST') {
            assert.ok(options.url.endsWith('/check'));
            latestRequest = JSON.parse(options.body);
            if (losePostReply) throw Error('test: response lost');
            return { status: 200, json: receipt() };
        }
        const url = new URL(options.url);
        assert.ok(url.pathname.endsWith('/check'));
        assert.equal(url.searchParams.get('root'), latestRequest.root);
        assert.equal(url.searchParams.get('request_id'), latestRequest.request_id);
        return { status: lookupStatus, json: receipt() };
    };
    const { DingTalkSheets } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
    const store = {
        getSheetPublication: async () => ({ url: saved.at(-1)?.[1] ?? '', noteIndent: saved.at(-1)?.[2] ?? 2 }),
        sheetSourceReady: () => true,
        load: async () => {},
        setSheetPublication: async (...args: any[]) => { saved.push(args); },
    };
    const plugin = { app: { secretStorage: { getSecret: () => 'device-key' } } };
    const settings = { getCollabSecretRef: () => 'gvkit-collab-board-device' };
    const ui = new DingTalkSheets(plugin, store, settings);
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
        earlierBindings.push(null);
        view.input.value = exact;
        await view.confirm.onclick!(new window.MouseEvent('click'));
        await Promise.resolve();
        assert.deepEqual(saved, [['root', exact, 2]]);
        assert.deepEqual(calls.map(c => c.method), ['GET', 'GET', 'POST']);
        assert.equal(latestRequest.link, exact);
        assert.match(document.body.textContent!, /已核对 9 行，内容一致/);

        ui.panel?.close();
        view = await open();
        earlierBindings.push({ root: 'root', url: exact, note_indent: 2, status: 'synced' });
        view.input.value = `https://alidocs.dingtalk.com/i/nodes/${node}`;
        await view.confirm.onclick!(new window.MouseEvent('click'));
        await Promise.resolve();
        assert.deepEqual(saved.at(-1), ['root', `https://alidocs.dingtalk.com/i/nodes/${node}?sheetId=st-only`, 2]);
        assert.match(document.body.textContent!, /已核对 9 行，内容一致/);

        ui.panel?.close();
        view = await open();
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
        earlierBindings.push({ root: 'root', url: exact, note_indent: 2, status: 'synced' });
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
        override = { status: 'checking', binding_id: null };
        const pending = view.confirm.onclick!(new window.MouseEvent('click'));
        await view.confirm.onclick!(new window.MouseEvent('click'));
        assert.equal(calls.length, count + 1);
        assert.match(document.body.textContent!, /正在核对/);
        assert.notEqual(latestRequest.request_id, priorId);
        override = { added: 1, corrected: 2, moved: 3, deleted: 4 };
        await pending;
        assert.match(document.body.textContent!, /已核对 9 行，补齐 1 行，修正 2 行，移动 3 行，删除 4 行/);
        for (const [data, expected] of [
            [{ request_id: priorId }, /回执与本次核对不符/],
            [{ note_indent: 2 }, /回执与本次核对不符/],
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
        }
        override = {};
        losePostReply = true;
        lookupStatus = 404;
        view = await open();
        await view.confirm.onclick!(new window.MouseEvent('click'));
        assert.match(document.body.textContent!, /找不到本次核对记录/);
        assert.equal(saved.length, 4, 'unchanged confirmation never calls the source setter');
        ui.panel?.close();
        const checksBefore = calls.filter(c => c.url.endsWith('/check')).length;
        bindingStatus = 503;
        view = await open();
        document.querySelector<HTMLInputElement>('input[type=number]')!.value = '6';
        await view.confirm.onclick!(new window.MouseEvent('click'));
        assert.match(document.body.textContent!, /设置已保存，暂时无法读取同步状态/);
        bindingStatus = 200;
        earlierBindings.push(...Array(14).fill(null));
        view = await open();
        document.querySelector<HTMLInputElement>('input[type=number]')!.value = '7';
        t.mock.timers.enable({ apis: ['setTimeout'] });
        const timeout = view.confirm.onclick!(new window.MouseEvent('click'));
        for (let i = 0; i < 14; i++) {
            await new Promise(resolve => setImmediate(resolve));
            t.mock.timers.tick(5000);
        }
        await timeout;
        t.mock.timers.reset();
        assert.match(document.body.textContent!, /等待同步超时/);
        assert.equal(earlierBindings.length, 0);
        assert.equal(calls.filter(c => c.url.endsWith('/check')).length, checksBefore);
        plugin.app.secretStorage.getSecret = () => '';
        const requestCount = calls.length;
        view = await open();
        view.input.value = exact.split('?')[0]!;
        await view.confirm.onclick!(new window.MouseEvent('click'));
        assert.match(document.body.textContent!, /复制该页签的链接/);
        view.input.value = exact;
        document.querySelector<HTMLInputElement>('input[type=number]')!.value = '2';
        await view.confirm.onclick!(new window.MouseEvent('click'));
        assert.deepEqual(saved.at(-1), ['root', exact, 2]);
        assert.match(document.body.textContent!, /缺少设备认证/);
        assert.equal(calls.length, requestCount);
    } finally {
        ui.panel?.close();
        delete g.sheetRequest;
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
