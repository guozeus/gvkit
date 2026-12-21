import { Modal, Notice, Plugin } from 'obsidian';
import type { ArrangeStore } from './arrangeStore';

export type SheetTarget = { root: string; current(): boolean };

const checkReasons: Record<string, string> = {
    query_unavailable: '暂时无法取得钉钉结果，请稍后重试。',
    stopped: '此页签已停止同步。',
    binding_exists: '此页签已绑定其他事项。',
    unbound: '页签尚未绑定，请稍后重新核对。',
    settings_changed: '发布设置尚未同步，请稍后重新核对。',
    waiting_source: '正在等待自御原件或发布设置同步。',
    connection_required: '钉钉连接需要重新授权。',
    permission_required: '当前账号无权同步。',
    choose_sheet: '请重新选择目标页签。',
    target_changed: '目标页签已变化。',
    rate_limited: '钉钉限流，请稍后再试。',
};
type ParsedLink = { link: string; url: URL; sheet: string | null };
type SheetChoice = { id: string; name: string };

const parseLink = (value: string): ParsedLink => {
    const link = value.trim();
    let url: URL;
    try { url = new URL(link); } catch {
        throw Error('这不是有效的钉钉文档链接。请在钉钉文档中重新复制链接后重试。');
    }
    if (url.origin !== 'https://alidocs.dingtalk.com'
        || !/^\/i\/nodes\/[a-zA-Z0-9]{32}$/.test(url.pathname))
        throw Error('这不是有效的钉钉文档链接。请在钉钉文档中重新复制链接后重试。');
    const sheets = url.searchParams.getAll('sheetId');
    if (sheets.length > 1 || sheets.length === 1
        && (!sheets[0] || sheets[0].length > 128 || /\s/.test(sheets[0])))
        throw Error('这个钉钉文档链接中的表格页签信息无效。请重新复制链接后重试。');
    return { link, url, sheet: sheets[0] ?? null };
};

const exactLink = (source: URL, sheet: string): string => {
    const url = new URL(source.toString());
    url.search = '';
    url.hash = '';
    url.searchParams.set('sheetId', sheet);
    return url.toString();
};

const sameTarget = (left: string, right: string): boolean => {
    try {
        const a = parseLink(left), b = parseLink(right);
        return a.url.pathname === b.url.pathname && a.sheet !== null && a.sheet === b.sheet;
    } catch { return false; }
};

export class DingTalkSheets {
    private panel?: Modal;
    constructor(private plugin: Plugin, private store: ArrangeStore) {}

    // The private Vault already carries the publication settings. Each query uses
    // a separate control note, so an answer cannot overwrite an item or a later click.
    private async query(payload: { kind: 'tabs' | 'check'; link: string; root?: string; note_indent?: number },
                        current: () => boolean) {
        const vault = this.plugin.app.vault;
        const id = crypto.randomUUID();
        const folder = 'settings/gvkit/dingtalk';
        const path = folder + '/' + id + '.md';
        const request = '<!-- gvkit-dingtalk-request -->\n' + JSON.stringify({
            ...payload, request_id: id, created: Math.floor(Date.now() / 1000),
        });
        const reply = '<!-- gvkit-dingtalk-reply -->\n';
        const checking = payload.kind === 'check';
        const readError = checking ? '暂时无法核对，请检查自御同步后重试。' : '暂时无法读取页签，请检查自御同步后重试。';
        try {
            if (!vault.getAbstractFileByPath(folder)) {
                try { await vault.createFolder(folder); }
                catch (error) { if (!vault.getAbstractFileByPath(folder)) throw error; }
            }
            if (!current()) return null;
            await vault.create(path, request);
        } catch (error) {
            console.error('GVKit DingTalk query creation error', error);
            throw Error(readError);
        }
        let received: string | undefined;
        try {
            const until = Date.now() + (checking ? 180_000 : 65_000);
            while (current()) {
                const file = vault.getFileByPath(path);
                const raw = file && await vault.read(file).catch(error => {
                    console.error('GVKit DingTalk reply read error', error);
                    throw Error(readError);
                });
                if (raw?.startsWith(reply)) {
                    let result;
                    try { result = JSON.parse(raw.slice(reply.length)); }
                    catch { throw Error(readError); }
                    if (result?.request_id !== id) throw Error('回执与本次核对不符，请重新核对。');
                    received = raw;
                    if (result.status === 'blocked') {
                        const reason = result.reason;
                        throw Error(typeof reason === 'string' && Object.prototype.hasOwnProperty.call(checkReasons, reason)
                            ? checkReasons[reason]! : checking ? '本次核对未完成，请稍后重试。' : readError);
                    }
                    return result;
                }
                if (Date.now() >= until) throw Error(checking
                    ? '等待核对超时，请稍后重新核对。' : '等待页签超时，请检查自御同步后重试。');
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
            return null;
        } finally {
            try {
                const file = vault.getFileByPath(path);
                if (file) {
                    const raw = await vault.read(file);
                    if ((raw === request || raw === received) && file.path === path) await vault.delete(file);
                }
            } catch (error) { console.warn('GVKit DingTalk query cleanup error', error); }
        }
    }

    private async choices(url: URL, current: () => boolean): Promise<SheetChoice[]> {
        const resultData = await this.query({ kind: 'tabs', link: url.origin + url.pathname }, current);
        if (!current()) return [];
        const rows = resultData?.sheets;
        if (!Array.isArray(rows) || rows.length === 0) throw Error('这个文档中没有可用的表格页签。');
        const result: SheetChoice[] = [];
        const ids = new Set<string>();
        for (const row of rows) {
            if (!row || typeof row.id !== 'string' || !row.id || row.id.length > 128 || /\s/.test(row.id)
                || typeof row.name !== 'string' || !row.name.trim() || ids.has(row.id))
                throw Error('暂时无法确认这个文档的页签，请稍后重试。');
            ids.add(row.id);
            result.push({ id: row.id, name: row.name.trim() });
        }
        return result;
    }

    private async check(root: string, link: string, noteIndent: number, status: HTMLElement, current: () => boolean) {
        const parsed = parseLink(link);
        const result = await this.query({ kind: 'check', root, link: exactLink(parsed.url, parsed.sheet!), note_indent: noteIndent }, current);
        if (!current()) return;
        if (result?.root !== root || !sameTarget(result.url, link) || result.note_indent !== noteIndent)
            throw Error('回执与本次核对不符，请重新核对。');
        if (result.status !== 'synced') throw Error('本次核对未完成，请稍后重试。');
        const counts = [result.checked, result.added, result.corrected, result.moved, result.deleted];
        if (typeof result.binding_id !== 'string' || !result.binding_id || !counts.every(n => Number.isSafeInteger(n) && n >= 0))
            throw Error('本次核对结果不完整，请重新核对。');
        const changes = [[result.added, '补齐'], [result.corrected, '修正'],
            [result.moved, '移动'], [result.deleted, '删除']]
            .filter(([n]) => n > 0).map(([n, label]) => label + ' ' + n + ' 行');
        status.setText('已核对 ' + result.checked + ' 行，' + (changes.join('，') || '内容一致') + '。');
    }

    async open(target: SheetTarget) {
        let saved: Awaited<ReturnType<ArrangeStore['getSheetPublication']>>;
        try { saved = await this.store.getSheetPublication(target.root); }
        catch (error) {
            new Notice(error instanceof Error ? error.message : '暂时无法读取发布配置');
            return;
        }
        if (!target.current()) return;
        this.panel?.close();
        const modal = new Modal(this.plugin.app);
        this.panel = modal;
        modal.setTitle('发布到钉钉文档表格');
        const el = modal.contentEl;
        el.addClass('gvkit-sheet');
        const message = el.createEl('p', { text: '直接粘贴钉钉表格链接并点「确定」，如果出现页签列表，点选要同步的页签即可。' });
        const input = el.createEl('input', { type: 'url', placeholder: '粘贴钉钉表格链接' });
        input.style.fontSize = '16px';
        input.value = saved.url;
        const label = el.createEl('label', { text: '附注缩进（全角空格数）' });
        const indent = label.createEl('input', { type: 'number' });
        indent.min = '1';
        indent.max = '20';
        indent.step = '1';
        indent.value = String(saved.noteIndent);
        indent.style.width = '5em';
        indent.style.fontSize = '16px';
        const confirm = el.createEl('button', { text: '确定' });
        const choices = el.createDiv();
        let active = true;
        modal.onClose = () => { active = false; if (this.panel === modal) this.panel = undefined; };

        const save = async (link: string, noteIndent: number) => {
            const current = () => active && target.current();
            const changed = link !== saved.url || noteIndent !== saved.noteIndent;
            if (changed) {
                message.setText('正在保存…');
                await this.store.setSheetPublication(target.root, link, noteIndent);
                if (!current()) return;
            }
            el.empty();
            const status = el.createEl('p', { text: changed ? '设置已保存，正在等待同步核对…' : '正在核对…', attr: { role: 'status' } });
            el.createEl('a', { text: '打开表格', href: link, attr: { target: '_blank', rel: 'noopener' } });
            try {
                await this.check(target.root, link, noteIndent, status, current);
            }
            catch (error) {
                if (current()) status.setText((changed ? '设置已保存。' : '') + (error instanceof Error ? error.message : '暂时无法取得本次核对结果。'));
            }
        };

        confirm.onclick = async () => {
            if (!active || !target.current() || confirm.disabled) return;
            confirm.disabled = true;
            message.setText('正在读取页签…');
            try {
                const parsed = parseLink(input.value);
                const noteIndent = indent.valueAsNumber;
                if (!Number.isInteger(noteIndent) || noteIndent < 1 || noteIndent > 20)
                    throw Error('附注缩进请输入 1–20 个全角空格。');
                if (parsed.sheet !== null) {
                    await save(parsed.link, noteIndent);
                    return;
                }
                const tabs = await this.choices(parsed.url, () => active && target.current());
                if (!active || !target.current()) return;
                if (tabs.length === 1) {
                    await save(exactLink(parsed.url, tabs[0]!.id), noteIndent);
                    return;
                }
                message.setText('选择要同步的页签');
                input.hidden = true;
                label.hidden = true;
                confirm.hidden = true;
                for (const tab of tabs) {
                    const row = choices.createDiv();
                    const button = row.createEl('button', { text: tab.name });
                    button.onclick = async () => {
                        if (!active || !target.current() || button.disabled) return;
                        choices.querySelectorAll<HTMLButtonElement>('button').forEach(option => { option.disabled = true; });
                        try { await save(exactLink(parsed.url, tab.id), noteIndent); }
                        catch (error) {
                            if (active) {
                                message.setText(error instanceof Error ? error.message : '暂时无法保存，请重试。');
                                choices.querySelectorAll<HTMLButtonElement>('button').forEach(option => { option.disabled = false; });
                            }
                        }
                    };
                }
            } catch (error) {
                if (active) message.setText(error instanceof Error ? error.message : '暂时无法保存，请重试。');
            } finally { if (active) confirm.disabled = false; }
        };
        modal.open();
    }
}
