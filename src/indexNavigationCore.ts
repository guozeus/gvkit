import { parser } from '@lezer/markdown';
import { createGvid, insertGvidPreservingSource } from './fileIdCore';

export const INDEX_NAV_START = '<!-- GVKit:INDEX-NAV:START -->';
export const INDEX_NAV_END = '<!-- GVKit:INDEX-NAV:END -->';

export interface NavItem {
  name: string;
  path: string;
  kind: 'folder' | 'file';
  children?: NavItem[];
}
export interface NavFolder {
  path: string;
  name: string;
  children: NavItem[];
}

export function indexPathForFolder(folderPath: string): string {
  return !folderPath || folderPath === '/' ? 'index.md' : folderPath.replace(/\/$/, '') + '/index.md';
}

export function displayFolderName(name: string): string {
  return ({ storage: '归档', knowledge: '知识', inbox: '收件箱', settings: '设置' } as Record<string, string>)[name] ?? name;
}

function labelFor(entry: NavItem): string {
  return entry.kind === 'folder' ? displayFolderName(entry.name) : entry.name.replace(/\.md$/i, '');
}

function wikiLink(item: NavItem): string {
  const link = item.kind === 'folder' ? indexPathForFolder(item.path) : item.path;
  // In Obsidian wikilinks, a pipe separates the display alias.
  return '[[' + link.replace(/\|/g, '\\|') + '|' + labelFor(item).replace(/\|/g, '\\|').replace(/\]/g, '\\]') + ']]';
}

function sortItems(items: NavItem[]): NavItem[] {
  return [...items].sort((a, b) => a.kind === b.kind
    ? a.name.localeCompare(b.name, 'zh-CN', { numeric: true })
    : a.kind === 'folder' ? -1 : 1);
}

export const AUTO_FILES = '<!-- GVKit:AUTO-FILES -->';

export function navigationMarkdown(folder: NavFolder, automatic = false): string {
  const children = sortItems(folder.children.filter(item =>
    automatic || item.kind === 'folder' || /\.md$/i.test(item.name)));
  const directories = children.filter(child => child.kind === 'folder');
  const files = children.filter(child => child.kind === 'file');
  const depth = folder.path && folder.path !== '/' ? folder.path.split('/').length : 0;
  const lines = [INDEX_NAV_START];
  if (automatic) lines.push(AUTO_FILES);
  if (automatic && !children.length) lines.push('', '此目录暂无文件。');
  else if (!children.length) lines.push('', '此目录暂无子目录或 Markdown 文件。');
  if (directories.length) {
    lines.push('', '### 子目录');
    for (const dir of directories) {
      lines.push('- ' + wikiLink(dir));
      // Root shows second-level section links; first-level pages also show
      // their second-level sections' immediate projects / files.
      if (depth <= 1 && dir.children?.length) {
        const listed = sortItems(dir.children);
        const preview = depth === 0 ? listed.filter(x => x.kind === 'folder') : listed;
        for (const child of preview.slice(0, 40)) lines.push('  - ' + wikiLink(child));
        if (preview.length > 40) lines.push('  - 更多内容：' + wikiLink(dir));
      }
    }
  }
  if (automatic) {
    for (let i = 0; i < files.length; i += 3) {
      lines.push('', files.slice(i, i + 3).map(wikiLink).join('　'));
    }
    lines.push('');
  } else if (files.length) lines.push('', '### 文档', ...files.map(file => '- ' + wikiLink(file)));
  return lines.concat(INDEX_NAV_END).join('\n');
}

export class IndexBoundaryError extends Error {}

const frontmatter = /^(?:\uFEFF)?---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)??---[ \t]*(?:\r?\n|$)/;

interface Region { begin: number; finish: number; automatic: boolean }

// Only standalone, non-literal lines can delimit generated content.
function indexRegion(source: string, folder?: NavFolder): Region | null {
  if (!source.includes('<!-- GVKit:')) return null;
  const body = frontmatter.exec(source)?.[0].length ?? 0;
  const code: [number, number][] = [];
  if (/```|~~~/.test(source)) {
    parser.parse(source).iterate({ enter(node) {
      if (node.name === 'FencedCode') code.push([node.from, node.to]);
    } });
  }
  const marks = [...source.matchAll(/^<!-- GVKit:(?:INDEX-NAV:(?:START|END)|AUTO-FILES) -->$/gm)]
    .filter(m => m.index! >= body && !code.some(([from, to]) => from <= m.index! && m.index! < to));
  if (!marks.length) return null;
  const start = marks.find(m => m[0] === INDEX_NAV_START)?.index;
  const auto = marks.find(m => m[0] === AUTO_FILES)?.index;
  const end = marks.find(m => m[0] === INDEX_NAV_END)?.index;
  if (marks.length !== new Set(marks.map(m => m[0])).size ||
      (start !== undefined && marks[0]!.index !== start) ||
      (end !== undefined && marks[marks.length - 1]!.index !== end)) {
    throw new IndexBoundaryError('Index 自动导航标记重复或乱序');
  }
  if (start !== undefined && end !== undefined) {
    return { begin: start, finish: end + INDEX_NAV_END.length, automatic: auto !== undefined };
  }

  // A deleted header can leave just the closing comment. Recover only contiguous
  // rows of exact links we can regenerate from this folder, never a guessed span.
  if (folder) {
    const links = new Set(folder.children.filter(item => item.kind === 'file').map(wikiLink));
    const isRow = (line: string) => {
      const cells = line.split('　');
      return line === '此目录暂无文件。' || (cells.length <= 3 && cells.every(cell => links.has(cell)));
    };
    const from = auto === undefined ? body : auto + AUTO_FILES.length;
    const rows = [...source.slice(from, end).matchAll(/^[^\r\n]+/gm)];
    if (end !== undefined) rows.reverse();
    let edge: number | undefined;
    for (const row of rows) {
      if (!isRow(row[0])) break;
      edge = from + row.index! + (end === undefined ? row[0].length : 0);
    }
    if (edge !== undefined && end !== undefined &&
        (auto === undefined || !source.slice(from, edge).trim())) {
      return { begin: auto ?? edge, finish: end + INDEX_NAV_END.length, automatic: true };
    }
    if (edge !== undefined && end === undefined && auto !== undefined &&
        (start === undefined || !source.slice(start + INDEX_NAV_START.length, auto).trim())) {
      return { begin: start ?? auto, finish: edge, automatic: true };
    }
  }
  throw new IndexBoundaryError('Index 自动导航标记不完整');
}

export type IndexMode = 'automatic' | 'view' | 'refresh';

export function mergeIndexNavigation(source: string, folder: NavFolder, mode: IndexMode, gvid: string): string {
  const marks = indexRegion(source, folder);
  if (mode === 'refresh' && !marks?.automatic) return source;
  const automatic = mode === 'automatic' || Boolean(marks?.automatic);
  const newline = source.includes('\r\n') ? '\r\n' : '\n';
  const block = navigationMarkdown(folder, automatic).replace(/\n/g, newline);
  const separator = !source || source.endsWith(newline + newline) ? '' : source.endsWith(newline) ? newline : newline + newline;
  const updated = marks
    ? source.slice(0, marks.begin) + block + source.slice(marks.finish)
    : source + separator + block + newline;
  const yaml = frontmatter.exec(updated);
  if (yaml && /^(?:gvid|"gvid"|'gvid')[ \t]*:/m.test(yaml[1] ?? '')) return updated;
  return insertGvidPreservingSource(updated, gvid, Boolean(yaml));
}

export function freshGvid(): string { return createGvid(); }

export function splitIndexSource(source: string): { before: string; auto: string; after: string } {
  const marks = indexRegion(source);
  if (!marks) return { before: source, auto: '', after: '' };
  return {
    before: source.slice(0, marks.begin),
    auto: source.slice(marks.begin + INDEX_NAV_START.length, marks.finish - INDEX_NAV_END.length).replace(AUTO_FILES, '').trim(),
    after: source.slice(marks.finish),
  };
}

export function stripFrontmatter(source: string): string {
  return source.replace(frontmatter, '');
}
