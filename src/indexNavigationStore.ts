import { type App, type MarkdownView, TFile, TFolder } from 'obsidian';
import {
  freshGvid, IndexBoundaryError, indexPathForFolder, mergeIndexNavigation, type IndexMode,
  type NavFolder, type NavItem,
} from './indexNavigationCore';

function visible(entry: TFile | TFolder, attachments: boolean): boolean {
  if (entry.name.startsWith('.')) return false;
  if (entry.path === 'settings/gvkit' || entry.path.startsWith('settings/gvkit/')) return false;
  if (entry instanceof TFile) return (attachments || entry.extension === 'md') && entry.name.toLowerCase() !== 'index.md';
  return true;
}

function directorySnapshot(folder: TFolder): NavFolder {
  const depth = folder.path && folder.path !== '/' ? folder.path.split('/').length : 0;
  const items = (dir: TFolder, preview: boolean): NavItem[] =>
    dir.children.filter((entry): entry is TFile | TFolder => entry instanceof TFile || entry instanceof TFolder)
      .filter(entry => visible(entry, dir === folder)).map(entry => entry instanceof TFolder ? {
        kind: 'folder' as const, name: entry.name, path: entry.path,
        ...(preview ? { children: items(entry, false) } : {}),
      } : { kind: 'file' as const, name: entry.name, path: entry.path });
  return { path: folder.path === '/' ? '' : folder.path, name: folder.name, children: items(folder, depth <= 1) };
}

export type IndexChange = 'new-folder' | 'new-file' | 'index-open' | 'refresh';
interface IndexPage { file: TFile; source: string }

function automaticFolder(folder: TFolder): boolean {
  return !folder.path.split('/').some(part => part.startsWith('.')) &&
    !/^(安排|settings\/(gvkit|模板))(\/|$)/.test(folder.path);
}

export function indexProblem(trigger: IndexChange | 'chapter' | 'view', error: unknown): string {
  const boundary = error instanceof IndexBoundaryError;
  console.error('gvkit: index', trigger, boundary ? 'boundaries' : 'read/write');
  return boundary ? '索引标记异常，原文已保留，请检查源码' : '索引更新出错，请重新打开 Index';
}

function nextChapter(folder: TFolder): string {
  let first = false, highest = 0;
  for (const file of folder.children) {
    if (!(file instanceof TFile)) continue;
    const match = /^第([1-9]\d*)章\.md$/i.exec(file.name);
    if (!match) continue;
    const number = Number(match[1]);
    if (number === 1) first = true;
    highest = Math.max(highest, number);
  }
  return '第' + (first ? highest + 1 : 1) + '章';
}

export class IndexNavigationStore {
  private pending = new WeakMap<TFolder, Promise<void>>();
  private creatingChapters = new Set<string>();
  constructor(private app: App) {}

  getFolder(path: string): TFolder | null {
    if (!path || path === '/') return this.app.vault.getRoot();
    const file = this.app.vault.getAbstractFileByPath(path);
    return file instanceof TFolder ? file : null;
  }

  private findIndex(folder: TFolder): TFile | null {
    const index = this.app.vault.getAbstractFileByPath(indexPathForFolder(folder.path));
    if (index instanceof TFile) return index;
    return folder.children.find((entry): entry is TFile => entry instanceof TFile && /^index\.md$/i.test(entry.name)) ?? null;
  }

  // Each event must see the directory after the preceding write, including
  // events arriving while an empty Index is being created. Errors do not stick.
  private serial<T>(folder: TFolder, work: () => Promise<T>): Promise<T> {
    const task = (this.pending.get(folder) ?? Promise.resolve()).then(work);
    this.pending.set(folder, task.then(() => {}, () => {}));
    return task;
  }

  async open(path: string): Promise<IndexPage> {
    const folder = this.getFolder(path);
    if (!folder) throw new Error('目录不存在');
    return this.serial(folder, () => this.sync(folder, this.findIndex(folder), 'view'));
  }

  async update(folder: TFolder, trigger: IndexChange, target?: TFile, added?: TFile): Promise<void> {
    if (!automaticFolder(folder)) return;
    await this.serial(folder, async () => {
      if (!automaticFolder(folder) || this.getFolder(folder.path) !== folder) return;
      const file = target ?? this.findIndex(folder);
      if (!file && trigger !== 'new-folder') return;
      const mode = trigger === 'new-file' || trigger === 'index-open' || !file ? 'automatic' : 'refresh';
      await this.sync(folder, file, mode, added);
    });
  }

  isCreatingChapter(path: string): boolean { return this.creatingChapters.has(path); }

  async addChapter(index: TFile): Promise<string> {
    const folder = index.parent;
    if (!folder) return '目录不存在';
    const name = nextChapter(folder);
    const path = index.path.slice(0, -index.name.length) + name + '.md';
    let chapter: TFile;
    this.creatingChapters.add(path);
    try {
      chapter = await this.app.vault.create(path, '');
    } catch {
      return '创建' + name + '出错，请检查目录后重试';
    } finally {
      this.creatingChapters.delete(path);
    }
    if (!automaticFolder(folder)) return '已创建' + name + '，此目录不自动更新索引';
    try {
      await this.update(folder, 'new-file', index, chapter);
      return '已创建' + name;
    } catch (error) {
      return '已创建' + name + '，' + indexProblem('chapter', error);
    }
  }

  private async sync(folder: TFolder, file: TFile | null, mode: IndexMode, added?: TFile): Promise<IndexPage> {
    const vault = this.app.vault;
    const id = freshGvid();
    const merge = (source: string) => {
      // The same TFile can be renamed or moved while a read is pending.
      if (file && (file.parent !== folder || !/^index\.md$/i.test(file.name) ||
          vault.getAbstractFileByPath(file.path) !== file)) throw new Error('index moved');
      const snapshot = directorySnapshot(folder);
      // The create result can arrive before the native folder list is refreshed.
      if (added?.parent === folder && visible(added, true) && !snapshot.children.some(item => item.path === added.path)) {
        snapshot.children.push({ kind: 'file', path: added.path, name: added.name });
      }
      return mergeIndexNavigation(source, snapshot, mode, id);
    };
    if (!file) {
      try {
        const source = merge('');
        const created = await vault.create(indexPathForFolder(folder.path), source);
        return { file: created, source };
      } catch (error) {
        file = this.findIndex(folder);
        if (!file) throw error;
      }
    }

    const original = await vault.read(file);
    const views = this.app.workspace?.getLeavesOfType('markdown')
      .map(leaf => leaf.view as MarkdownView).filter(view => view.file === file);
    const view = views?.find(view => view.getMode() === 'source') ?? views?.[0];
    // An open editor owns unsaved text. Patch only the changed span and save
    // through the native view, keeping its selection and surrounding draft.
    if (view?.getMode() === 'source' && view.data === original) {
      const editor = view.editor;
      const live = editor.getValue();
      const source = merge(live);
      if (source !== live) {
        let from = 0, tail = 0;
        while (live[from] === source[from]) from++;
        while (tail < Math.min(live.length, source.length) - from &&
            live[live.length - tail - 1] === source[source.length - tail - 1]) tail++;
        editor.replaceRange(source.slice(from, source.length - tail),
          editor.offsetToPos(from), editor.offsetToPos(live.length - tail));
        await view.save();
      }
      return { file, source };
    }
    if (merge(original) === original) return { file, source: original };
    // Recompute against the latest disk text inside Obsidian's atomic update.
    const source = await vault.process(file, merge);
    for (const preview of views ?? []) {
      if (preview.file === file && preview.getMode() === 'preview' && preview.getViewData() === original) {
        preview.setViewData(source, false);
      }
    }
    return { file, source };
  }
}
