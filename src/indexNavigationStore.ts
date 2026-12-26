import { App, TFile, TFolder } from 'obsidian';
import {
  AUTO_FILES, freshGvid, indexPathForFolder, mergeIndexNavigation, navigationMarkdown,
  type NavFolder, type NavItem,
} from './indexNavigationCore';

function visible(entry: TFile | TFolder, attachments: boolean): boolean {
  if (entry.name.startsWith('.')) return false;
  if (entry.path === 'settings/gvkit' || entry.path.startsWith('settings/gvkit/')) return false;
  if (entry instanceof TFile) return (attachments || entry.extension === 'md') && entry.name.toLowerCase() !== 'index.md';
  return true;
}

export function directorySnapshot(folder: TFolder, automatic = false): NavFolder {
  const depth = folder.path && folder.path !== '/' ? folder.path.split('/').length : 0;
  const items = (dir: TFolder, preview: boolean): NavItem[] =>
    dir.children.filter((entry): entry is TFile | TFolder => entry instanceof TFile || entry instanceof TFolder)
      .filter(entry => visible(entry, automatic && dir === folder)).map(entry => entry instanceof TFolder ? {
        kind: 'folder' as const, name: entry.name, path: entry.path,
        ...(preview ? { children: items(entry, false) } : {}),
      } : { kind: 'file' as const, name: entry.name, path: entry.path });
  return { path: folder.path === '/' ? '' : folder.path, name: folder.name, children: items(folder, depth <= 1) };
}

export type IndexChange = 'new-folder' | 'new-file' | 'index-open' | 'refresh';

export class IndexNavigationStore {
  private pending = new Map<string, Promise<{ file: TFile; source: string }>>();
  constructor(private app: App) {}

  getFolder(path: string): TFolder | null {
    if (!path || path === '/') return this.app.vault.getRoot();
    const file = this.app.vault.getAbstractFileByPath(path);
    return file instanceof TFolder ? file : null;
  }

  private findIndex(folder: TFolder) {
    return this.app.vault.getAbstractFileByPath(indexPathForFolder(folder.path))
      ?? folder.children.find(entry => entry instanceof TFile && /^index\.md$/i.test(entry.name))
      ?? null;
  }

  async update(folder: TFolder, trigger: IndexChange): Promise<void> {
    if (folder.path.split('/').some(part => part.startsWith('.')) ||
        /^(安排|settings\/(gvkit|模板))(\/|$)/.test(folder.path)) return;
    // A file can arrive while the initial empty index is still being written.
    const pending = this.pending.get(folder.path);
    if (pending) await pending;
    if (this.getFolder(folder.path) !== folder) return;
    const index = this.findIndex(folder);
    if (!index && trigger !== 'new-folder') return;
    await this.open(folder.path, trigger);
  }

  async open(path: string, trigger: 'view' | IndexChange = 'view'): Promise<{ file: TFile; source: string }> {
    const folder = this.getFolder(path);
    if (!folder) throw new Error('目录不存在：' + path);
    const key = folder.path;
    const existing = this.pending.get(key);
    if (existing) return existing;
    const task = this.ensure(folder, trigger);
    this.pending.set(key, task);
    try { return await task; }
    finally { if (this.pending.get(key) === task) this.pending.delete(key); }
  }

  private async ensure(folder: TFolder, trigger: 'view' | IndexChange): Promise<{ file: TFile; source: string }> {
    const indexPath = indexPathForFolder(folder.path);
    const render = (auto: boolean) => navigationMarkdown(directorySnapshot(folder, auto), auto);
    const id = freshGvid();
    let abstract = this.findIndex(folder);
    if (abstract === null) {
      try {
        const file = await this.app.vault.create(indexPath, mergeIndexNavigation('', render(trigger !== 'view'), id));
        return { file, source: await this.app.vault.read(file) };
      } catch (error) {
        // A simultaneous Obsidian Sync / other action may have just created it.
        abstract = this.findIndex(folder);
        if (!(abstract instanceof TFile)) throw error;
      }
    }
    if (!(abstract instanceof TFile)) throw new Error('Index 路径不是 Markdown 文件：' + indexPath);
    const original = await this.app.vault.read(abstract);
    const marked = original.includes(AUTO_FILES);
    const auto = marked || trigger === 'new-file' || trigger === 'index-open';
    if (trigger !== 'view' && !auto) return { file: abstract, source: original };
    const markdown = render(auto);
    const merge = (source: string) => {
      if (marked && !source.includes(AUTO_FILES)) return source;
      return mergeIndexNavigation(source, markdown, id);
    };
    if (merge(original) !== original) {
      await this.app.vault.process(abstract, merge);
    }
    return { file: abstract, source: await this.app.vault.read(abstract) };
  }
}
