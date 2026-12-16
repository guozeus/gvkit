import { Modal, Notice, Plugin, requestUrl } from 'obsidian';
import type { ArrangeStore } from './arrangeStore';
import type { PublishSettings } from './publishSettings';

export type SheetTarget = { root: string; current(): boolean };

const SHEETS_API = 'https://grealm.net/collab-board/api/machine/sheets';
const sheetLinkHint = '请在钉钉中打开目标页签，复制该页签的链接后粘贴。';
const waiting = '设置已保存，等待后台核对。';
type ParsedLink = { link: string; url: URL; sheet: string | null };
type SheetChoice = { id: string; name: string };
type ApiResponse = { status: number; data: any };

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
    constructor(private plugin: Plugin, private store: ArrangeStore, private settings: PublishSettings) {}

    private secret(): string | null {
        return this.plugin.app.secretStorage?.getSecret(this.settings.getCollabSecretRef()) ?? null;
    }

    private async call(method: 'GET' | 'POST', suffix: string, body?: unknown): Promise<ApiResponse> {
        const secret = this.secret();
        if (!secret) throw Error(sheetLinkHint);
        const response = await requestUrl({ url: SHEETS_API + suffix, method,
            headers: { Authorization: 'Bearer ' + secret, ...(body ? { 'Content-Type': 'application/json' } : {}) },
            ...(body ? { body: JSON.stringify(body) } : {}), throw: false });
        let data: any = null;
        try { data = response.json; } catch { /* An HTTP error can have an empty body. */ }
        return { status: response.status, data };
    }

    private apiError(response: ApiResponse): Error {
        const code = response.data?.detail?.code ?? response.data?.detail;
        if (response.status === 401 || response.status === 403)
            return Error(sheetLinkHint);
        if (code === 'connection_required') return Error('钉钉连接需要重新授权。');
        if (code === 'choose_sheet') return Error('暂时无法读取这个文档的页签，请稍后重试。');
        return Error('暂时无法读取钉钉页签，请稍后重试。');
    }

    private async choices(link: string): Promise<SheetChoice[]> {
        let response: ApiResponse;
        try { response = await this.call('POST', '/targets', { link }); }
        catch (error) { throw error instanceof Error ? error : Error('暂时无法读取钉钉页签，请稍后重试。'); }
        if (response.status !== 200) throw this.apiError(response);
        const rows = response.data?.sheets;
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

    private async observe(root: string, link: string, noteIndent: number, status: HTMLElement, current: () => boolean): Promise<void> {
        if (!this.secret()) return;
        for (let attempt = 0; attempt < 14 && current(); attempt++) {
            if (attempt) await new Promise(resolve => setTimeout(resolve, attempt === 1 ? 1500 : 5000));
            if (!current()) return;
            let response: ApiResponse;
            try { response = await this.call('GET', '?root=' + encodeURIComponent(root)); }
            catch { return; }
            if (!current()) return;
            const binding = response.status === 200 ? response.data?.binding : null;
            if (!binding || typeof binding.url !== 'string' || !sameTarget(binding.url, link)) continue;
            if (binding.status === 'synced') {
                if (binding.note_indent !== noteIndent) continue;
                status.setText('已保存，钉钉表格已同步。');
                return;
            }
            const messages: Record<string, string> = {
                connection_required: '设置已保存，钉钉连接需要重新授权。',
                permission_required: '设置已保存，当前账号无权同步。',
                choose_sheet: '设置已保存，页签需要重新选择。',
                target_changed: '设置已保存，钉钉页签内容已变化，暂未同步。',
                rate_limited: '设置已保存，钉钉限流，后台稍后自动重试。',
                waiting_source: '设置已保存，正在等待原件同步。',
            };
            const result = typeof binding.status === 'string' ? messages[binding.status] : undefined;
            if (result) {
                status.setText(result);
                return;
            }
        }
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
            message.setText('正在保存…');
            await this.store.load('sheet-bind');
            if (!active || !target.current()) return;
            if (!this.store.sheetSourceReady(target.root)) throw Error('等待原件同步，请核对事项标题和层级。');
            await this.store.setSheetPublication(target.root, link, noteIndent);
            if (!active || !target.current()) return;
            el.empty();
            const status = el.createEl('p', { text: waiting, attr: { role: 'status' } });
            el.createEl('a', { text: '打开表格', href: link, attr: { target: '_blank', rel: 'noopener' } });
            void this.observe(target.root, link, noteIndent, status, () => active && target.current());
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
                const tabs = await this.choices(parsed.link);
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
