import { Modal, Notice, Plugin, requestUrl } from 'obsidian';
import type { ArrangeStore } from './arrangeStore';
import type { PublishSettings } from './publishSettings';

export type SheetTarget = { root: string; current(): boolean };

const SHEETS_API = 'https://grealm.net/collab-board/api/machine/sheets';
const sheetLinkHint = '请在钉钉中打开目标页签，复制该页签的链接后粘贴。';
const checkReasons: Record<string, string> = {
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

    private async waitForSettings(root: string, link: string, noteIndent: number, current: () => boolean) {
        for (let attempt = 0; attempt < 14; attempt++) {
            if (attempt) await new Promise(resolve => setTimeout(resolve, attempt === 1 ? 1500 : 5000));
            if (!current()) return;
            const response = await this.call('GET', '?root=' + encodeURIComponent(root)).catch(() => {
                throw Error('设置已保存，暂时无法读取同步状态，请检查连接后重新核对。');
            });
            if (response.status === 401 || response.status === 403) throw Error('设置已保存，当前设备无权读取同步状态。');
            if (response.status !== 200) throw Error('设置已保存，暂时无法读取同步状态，请稍后重新核对。');
            const binding = response.data?.binding;
            if (binding?.root === root && sameTarget(binding.url, link) && binding.note_indent === noteIndent) return;
        }
        throw Error('设置已保存，等待同步超时，请稍后重新核对。');
    }

    private async check(root: string, link: string, noteIndent: number, status: HTMLElement, current: () => boolean) {
        if (!this.secret()) {
            status.setText('发布设置已保留，缺少设备认证，暂时无法核对。');
            return;
        }
        const requestId = crypto.randomUUID();
        const query = '/check?' + new URLSearchParams({ root, request_id: requestId });
        const readReceipt = () => this.call('GET', query).catch(() => {
            throw Error('暂时无法读取本次核对回执，请检查连接后重试。');
        });
        let bindingId: string | null = null;
        let response: ApiResponse;
        try {
            response = await this.call('POST', '/check', { root, link, note_indent: noteIndent, request_id: requestId });
        } catch {
            // The POST may already have reached the service. Look up this same request.
            if (!current()) return;
            response = await readReceipt();
        }
        while (current()) {
            if (response.status === 404) throw Error('找不到本次核对记录，请重新核对。');
            if (response.status === 401 || response.status === 403) throw Error('当前设备无权核对。');
            if (response.status !== 200) throw Error('暂时无法取得本次核对结果，请稍后重试。');
            const result = response.data;
            if (result?.request_id !== requestId || result.root !== root || !sameTarget(result.url, link)
                || result.note_indent !== noteIndent || (bindingId !== null && bindingId !== result.binding_id))
                throw Error('回执与本次核对不符，请重新核对。');
            bindingId = result.binding_id;
            if (result.status === 'blocked') {
                const reason = typeof result.reason === 'string' ? result.reason : '';
                status.setText(Object.prototype.hasOwnProperty.call(checkReasons, reason)
                    ? checkReasons[reason]! : '本次核对未完成，请稍后重试。');
                return;
            }
            if (result.status === 'synced') {
                const counts = [result.checked, result.added, result.corrected, result.moved, result.deleted];
                if (typeof bindingId !== 'string' || !bindingId || !counts.every(n => Number.isSafeInteger(n) && n >= 0))
                    throw Error('本次核对结果不完整，请重新核对。');
                const changes = [[result.added, '补齐'], [result.corrected, '修正'],
                    [result.moved, '移动'], [result.deleted, '删除']]
                    .filter(([n]) => n > 0).map(([n, label]) => label + ' ' + n + ' 行');
                status.setText('已核对 ' + result.checked + ' 行，' + (changes.join('，') || '内容一致') + '。');
                return;
            }
            if (result.status !== 'checking') throw Error('本次核对状态未知，请稍后重试。');
            status.setText(bindingId ? '正在核对…' : '正在核对，等待发布设置同步…');
            await new Promise(resolve => setTimeout(resolve, 1500));
            if (!current()) return;
            response = await readReceipt();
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
            const current = () => active && target.current();
            const changed = link !== saved.url || noteIndent !== saved.noteIndent;
            if (changed) {
                message.setText('正在保存…');
                await this.store.setSheetPublication(target.root, link, noteIndent);
                if (!current()) return;
            }
            el.empty();
            const status = el.createEl('p', { text: changed ? '设置已保存，正在等待同步…' : '正在核对…', attr: { role: 'status' } });
            el.createEl('a', { text: '打开表格', href: link, attr: { target: '_blank', rel: 'noopener' } });
            try {
                if (changed && this.secret()) {
                    await this.waitForSettings(target.root, link, noteIndent, current);
                    if (!current()) return;
                    status.setText('正在核对…');
                }
                await this.check(target.root, link, noteIndent, status, current);
            }
            catch (error) {
                if (current()) status.setText(error instanceof Error ? error.message : '暂时无法取得本次核对结果。');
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
