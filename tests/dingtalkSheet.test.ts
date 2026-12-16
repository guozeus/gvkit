import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { Window } from 'happy-dom';

test('normal DingTalk links resolve real sheets while exact links keep the existing path', async () => {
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
    const confirmedIndent = 2;
    g.sheetRequest = async (options: any) => {
        calls.push(options);
        if (options.method === 'POST') {
            const link = JSON.parse(options.body).link as string;
            return { status: 200, json: link.includes('iframeQuery')
                ? { sheets: [{ id: 'st-first', name: '第一页' }, { id: 'st-template', name: '模板' }] }
                : { sheets: [{ id: 'st-only', name: '唯一页签' }] } };
        }
        const latest = saved.at(-1)?.[1] ?? '';
        return { status: 200, json: { binding: { url: latest, status: 'synced', note_indent: confirmedIndent } } };
    };
    const { DingTalkSheets } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
    const store = {
        getSheetPublication: async () => ({ url: '', noteIndent: 2 }),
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
        view.input.value = exact;
        await view.confirm.onclick!(new window.MouseEvent('click'));
        await Promise.resolve();
        assert.deepEqual(saved, [['root', exact, 2]]);
        assert.equal(calls.some(call => call.method === 'POST'), false);
        assert.match(document.body.textContent!, /已保存，钉钉表格已同步/);

        ui.panel?.close();
        view = await open();
        view.input.value = `https://alidocs.dingtalk.com/i/nodes/${node}`;
        await view.confirm.onclick!(new window.MouseEvent('click'));
        await Promise.resolve();
        assert.deepEqual(saved.at(-1), ['root', `https://alidocs.dingtalk.com/i/nodes/${node}?sheetId=st-only`, 2]);
        assert.match(document.body.textContent!, /已保存，钉钉表格已同步/);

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
        assert.match(document.body.textContent!, /已保存，钉钉表格已同步/);
        ui.panel?.close();
        view = await open();
        view.input.value = exact;
        document.querySelector<HTMLInputElement>('input[type=number]')!.value = '5';
        await view.confirm.onclick!(new window.MouseEvent('click'));
        await Promise.resolve();
        assert.deepEqual(saved.at(-1), ['root', exact, 5]);
        assert.match(document.body.textContent!, /设置已保存，等待后台核对/);
        assert.doesNotMatch(document.body.textContent!, /已同步/);

        ui.panel?.close();
        plugin.app.secretStorage.getSecret = () => '';
        const requestCount = calls.length;
        view = await open();
        view.input.value = exact.split('?')[0]!;
        await view.confirm.onclick!(new window.MouseEvent('click'));
        assert.match(document.body.textContent!, /复制该页签的链接/);
        view.input.value = exact;
        await view.confirm.onclick!(new window.MouseEvent('click'));
        assert.deepEqual(saved.at(-1), ['root', exact, 2]);
        assert.match(document.body.textContent!, /设置已保存，等待后台核对/);
        assert.equal(calls.length, requestCount);
    } finally {
        ui.panel?.close();
        delete g.sheetRequest;
        delete g.sheetHost;
        delete g.window;
        await window.happyDOM.close();
    }
});
