import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const shim = [
  'export class TFolder {',
  ' constructor(path="",parent=null){ this.path=path; this.parent=parent; this.name=path.split("/").pop()||"/"; this.children=[]; }',
  '}',
  'export class TFile {',
  ' constructor(path,parent){this.path=path;this.parent=parent;this.name=path.split("/").pop();this.basename=this.name.slice(0,-3);this.extension="md";}',
  '}',
].join('\n');

test('real temporary Vault: missing / blank / human-written Index, lazy child, GVID, incremental & no repeat writes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'gvkit-index-vault-'));
  try {
    await build({
      stdin: {
        contents: "export {IndexNavigationStore} from './src/indexNavigationStore'; export * from './src/indexNavigationCore'; export {TFile,TFolder} from 'obsidian';",
        resolveDir: process.cwd(),
      },
      bundle: true, platform: 'node', format: 'esm', outfile: join(root, 'index.mjs'),
      plugins: [{ name: 'obsidian-test', setup(b) {
        b.onResolve({ filter: /^obsidian$/ }, () => ({ path: 'obsidian', namespace: 'shim' }));
        b.onLoad({ filter: /.*/, namespace: 'shim' }, () => ({ contents: shim, loader: 'js' }));
      } }],
    });
    const { IndexNavigationStore, TFile, TFolder, splitIndexSource, stripFrontmatter } =
      await import(pathToFileURL(join(root, 'index.mjs')).href);
    const rootFolder = new TFolder();
    const entries = new Map<string, any>([['', rootFolder]]);
    let created = 0, processed = 0;
    const makeFolder = async (path: string) => {
      const parent = entries.get(path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '');
      assert.ok(parent instanceof TFolder);
      const folder = new TFolder(path, parent);
      await mkdir(join(root, path), { recursive: true });
      entries.set(path, folder);
      parent.children.push(folder);
      return folder;
    };
    const vault = {
      getRoot: () => rootFolder,
      getAbstractFileByPath: (path: string) => entries.get(path) ?? null,
      read: async (file: any) => readFile(join(root, file.path), 'utf8'),
      create: async (path: string, content: string) => {
        const parent = entries.get(path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '');
        assert.ok(parent instanceof TFolder, path);
        await writeFile(join(root, path), content, { flag: 'wx' });
        const file = new TFile(path, parent);
        entries.set(path, file);
        parent.children.push(file);
        created++;
        return file;
      },
      process: async (file: any, transform: (text: string) => string) => {
        processed++;
        const old = await vault.read(file);
        const updated = transform(old);
        if (old !== updated) await writeFile(join(root, file.path), updated);
        return updated;
      },
    };
    const store = new IndexNavigationStore({ vault } as any);
    await makeFolder('目录A');
    await makeFolder('目录A/子目录B');
    await makeFolder('目录A/子目录B/深层未访问');
    await makeFolder('空白');
    await makeFolder('旧人工');
    await vault.create('index.md', '---\ngvid: root-fixed\n---\n');
    const oldBody = '---\ngvid: 01234567-89ab-7def-8abc-fedcba987654\ntag: [个人, 收藏]\n---\n# 我的人工简介\n\n重要入口：[[其他文档]]\n';
    await vault.create('旧人工/index.md', oldBody);
    await vault.create('旧人工/普通笔记.md', '# 原始文档\n不要改变');
    await vault.create('空白/index.md', '');
    await vault.create('目录A/测试文档.md', '# 测试文件');

    const beforeOther = await vault.read(entries.get('旧人工/普通笔记.md'));
    const home = await store.open('');
    assert.match(home.source, /gvid: root-fixed/);
    assert.match(home.source, /\[\[目录A\/index.md\|目录A\]\]/);
    assert.match(home.source, /\[\[目录A\/子目录B\/index.md\|子目录B\]\]/);
    assert.equal(entries.has('目录A/index.md'), false, 'home does not recursively create child Index');
    assert.equal(entries.has('目录A/子目录B/index.md'), false);

    const folderPage = await store.open('目录A');
    assert.match(folderPage.source, /\[\[目录A\/测试文档.md\|测试文档\]\]/);
    assert.match(folderPage.source, /\[\[目录A\/子目录B\/index.md\|子目录B\]\]/);
    assert.equal(entries.has('目录A/子目录B/index.md'), false, 'unvisited child remains absent');
    await store.open('目录A/子目录B');
    assert.equal(entries.has('目录A/子目录B/index.md'), true);
    assert.equal(entries.has('目录A/子目录B/深层未访问/index.md'), false);

    const blank = await store.open('空白');
    assert.match(blank.source, /gvid: [0-9a-f-]{36}/);
    assert.doesNotMatch(blank.source, /## 目录导航/);
    assert.match(blank.source, /此目录暂无/);
    const human = await store.open('旧人工');
    assert.ok(human.source.startsWith(oldBody), 'original frontmatter / human content is exact prefix');
    const parts = splitIndexSource(human.source);
    assert.match(stripFrontmatter(parts.before), /我的人工简介/);
    assert.match(parts.auto, /普通笔记/);
    assert.equal(await vault.read(entries.get('旧人工/普通笔记.md')), beforeOther);

    const oldCreated = created, oldProcessed = processed;
    for (const folder of ['', '空白', '旧人工', '目录A', '目录A/子目录B']) await store.open(folder);
    assert.equal(created, oldCreated, 'repeat visits do not create files');
    assert.equal(processed, oldProcessed, 'repeat visits do not call Vault.process');

    // Native edit of the manual Index must survive a navigation refresh.
    await writeFile(join(root, '旧人工/index.md'), human.source.replace('# 我的人工简介', '# 更新后的人工介绍'));
    const updated = await store.open('旧人工');
    assert.match(updated.source, /# 更新后的人工介绍/);
    assert.match(updated.source, /gvid: 01234567-89ab-7def-8abc-fedcba987654/);
    await vault.create('旧人工/新增文档.md', '# 新内容');
    const sync = await store.open('旧人工');
    assert.match(sync.source, /新增文档/);
    assert.match(sync.source, /# 更新后的人工介绍/);
    assert.equal(await vault.read(entries.get('旧人工/普通笔记.md')), beforeOther);

    // Opening an old page with only the END comment must repair existing rows
    // in place, including when a missing chapter sorts in the middle.
    const book = await makeFolder('书');
    const header = '\uFEFF---\r\ngvid: fixed\r\ntags: [书]\r\n---\r\n手写前言\r\n\r\n';
    const end = '<!-- GVKit:INDEX-NAV:END -->';
    const footer = '\r\n手写结尾\r\n';
    const link = (n: number) => '[[书/第' + n + '章.md|第' + n + '章]]';
    const damaged = header + link(1) + '　' + link(3) + '\r\n\r\n' + end + footer;
    const index = await vault.create('书/Index.md', damaged);
    for (const n of [1, 3, 2]) await vault.create('书/第' + n + '章.md', '正文');
    await store.update(book, 'index-open', index);
    const repaired = await vault.read(index);
    assert.ok(repaired.startsWith(header));
    assert.ok(repaired.endsWith(end + footer));
    assert.equal(splitIndexSource(repaired).auto, [1, 2, 3].map(link).join('　'));
    const writes = processed;
    await store.update(book, 'index-open', index);
    assert.equal(processed, writes);
    assert.equal(entries.has('书/index.md'), false);

    // An editor deleting the last hidden comment must not cost the next chapter.
    await writeFile(join(root, index.path), repaired.replace(end, ''));
    assert.equal(await store.addChapter(index), '已创建第4章');
    const fourth = await vault.read(index);
    assert.ok(fourth.startsWith(header) && fourth.endsWith(footer));
    assert.equal(splitIndexSource(fourth).auto, [1, 2, 3].map(link).join('　') + '\r\n\r\n' + link(4));
    assert.equal(await vault.read(entries.get('书/第1章.md')), '正文');

    // Even when an index cannot be written, keep the chapter and allow a retry
    // via the original index-open path, without creating another chapter.
    const ambiguous = header + '不能猜这行的归属\r\n' + end + footer;
    await writeFile(join(root, index.path), ambiguous);
    assert.match(await store.addChapter(index), /已创建第5章，索引标记异常/);
    assert.equal(await vault.read(index), ambiguous);
    assert.equal(await vault.read(entries.get('书/第5章.md')), '');
    await writeFile(join(root, index.path), fourth);
    await store.update(book, 'index-open', index);
    assert.ok((await vault.read(index)).includes(link(5)));
    assert.equal(entries.has('书/第6章.md'), false);
    for (const duplicate of [fourth + end, end + '\n' + fourth]) {
      await writeFile(join(root, index.path), duplicate);
      await assert.rejects(store.update(book, 'index-open', index), /标记重复或乱序/);
      assert.equal(await vault.read(index), duplicate);
    }
    const example = '~~~md\n<!-- GVKit:INDEX-NAV:START -->\n保留代码\n' + end + '\n~~~\n';
    await writeFile(join(root, index.path), example);
    await store.update(book, 'index-open', index);
    assert.ok((await vault.read(index)).includes(example));

    for (const path of ['.隐藏', '安排', 'settings', 'settings/gvkit', 'settings/模板']) {
      const dir = await makeFolder(path);
      if (path !== 'settings') await store.update(dir, 'new-folder');
      assert.equal(entries.has(path + '/index.md'), false);
    }

    // A damaged marker must stop the write rather than overwriting manual content.
    const corrupt = sync.source.replace('<!-- GVKit:INDEX-NAV:END -->', '');
    await writeFile(join(root, '旧人工/index.md'), corrupt);
    const processedBeforeError = processed;
    await assert.rejects(store.open('旧人工'), /标记不完整/);
    assert.equal(processed, processedBeforeError);
    assert.equal(await vault.read(entries.get('旧人工/index.md')), corrupt);
  } finally { await rm(root, { recursive: true, force: true }); }
});
