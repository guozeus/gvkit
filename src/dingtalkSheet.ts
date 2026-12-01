import { Modal, Notice, Plugin } from 'obsidian';
import type { ArrangeStore } from './arrangeStore';

export type SheetTarget = { root: string; current(): boolean };

const preciseLink = (value: string): string => {
    const link = value.trim();
    let parsed: URL;
    try { parsed = new URL(link); } catch {
        throw Error('这不是有效的钉钉文档链接。请在钉钉文档中重新复制链接后重试。');
    }
    if (parsed.origin !== 'https://alidocs.dingtalk.com'
        || !/^\/i\/nodes\/[a-zA-Z0-9]{32}$/.test(parsed.pathname))
        throw Error('这不是有效的钉钉文档链接。请在钉钉文档中重新复制链接后重试。');
    const sheets = parsed.searchParams.getAll('sheetId');
    if (sheets.length === 0)
        throw Error('这个链接只指向整个文档，未指定要同步的表格页签。请先打开要同步的表格页签，再复制浏览器地址栏中的完整链接。');
    if (sheets.length !== 1 || !sheets[0] || sheets[0].length > 128 || /\s/.test(sheets[0]))
        throw Error('这个钉钉文档链接中的表格页签信息无效。请打开要同步的表格页签，复制完整链接后重试。');
    return link;
};

export class DingTalkSheets {
    private panel?: Modal;
    constructor(private plugin: Plugin, private store: ArrangeStore) {}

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
        const message = el.createEl('p', { text: '粘贴钉钉表格页签链接' });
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
        let active = true;
        modal.onClose = () => { active = false; if (this.panel === modal) this.panel = undefined; };
        confirm.onclick = async () => {
            if (!active || !target.current() || confirm.disabled) return;
            confirm.disabled = true;
            message.setText('正在保存…');
            try {
                const link = preciseLink(input.value);
                await this.store.load('sheet-bind');
                if (!active || !target.current()) return;
                if (!this.store.sheetSourceReady(target.root)) throw Error('等待原件同步，请核对事项标题和层级。');
                await this.store.setSheetPublication(target.root, link, indent.valueAsNumber);
                if (!active || !target.current()) return;
                el.empty();
                el.createEl('p', { text: '已保存，后台将自动核对并同步。' });
                el.createEl('a', { text: '打开表格', href: link,
                    attr: { target: '_blank', rel: 'noopener' } });
            } catch (error) {
                if (active) message.setText(error instanceof Error ? error.message : '暂时无法保存，请重试。');
            } finally { if (active) confirm.disabled = false; }
        };
        modal.open();
    }
}
