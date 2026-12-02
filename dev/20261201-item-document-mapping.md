# Item document mapping — implementation record (2026-12-01)

Status: implementation and targeted isolated verification complete; awaiting independent review. No commit, version change, release, or real Vault test data. Base: master 0.7.26, dcf4efb.

## Intent and solution

Arrange items remain the sole source of the design. A detail action publishes a new Markdown document to an existing Vault folder and chosen name. A normal existing file is rejected before create; vault.create is also exclusive. The document has its own GVID, a root item identity, and completed source-line ranges; all design text is ordinary Markdown, not a transclusion or a plugin-only view. The link is appended to the latest root note within the existing serialized item write, preserving the original note. An existing mapping of the same root can be used to retry a failed link write without replacing the document in the publish action.

Render the existing directChildren(id, true) projection recursively, preserving existing sibling order and visible completed items. Headings reflect depth (at Markdown's six-heading limit use an explicit numeric path), and original note Markdown remains readable, including tables, lists and code fences. Omit only the generated self-navigation link from the mapped root's body; the original retains it. Completion changes only the generated range metadata, not document body/order; Reading and Live Preview use the existing gvkit-bg-blue CSS class, no additional color or user-facing markup. AI-executed flags are ignored.

Plugin-lifetime Vault create/modify/delete/rename notifications for Arrange files and ordering configuration (including V2 operations), mapped-document metadata changes, layout ready and return to foreground trigger debounced regeneration. Reuse the serialized store's fresh projection without daily-goal rollover; update only byte-different mapped documents, recheck actual target bytes during process. No binding registry, periodic polling, server, or extra configuration. Original task behavior and normal store defaults are unchanged.

## Source scope

- src/itemDocumentCore.ts: recursive Markdown, binding and completion metadata, reading style.
- src/itemDocument.ts: directory/name modal, create-only publication, root link, automatic sync.
- src/arrangeStore.ts: serialized current-note link append and mapping-specific refresh without rollover.
- src/arrangeView.ts: item-detail entry, save before publish, refresh details after link.
- src/main.ts: lifecycle registration and reading processor.
- src/editorDecorations.ts: live preview uses existing background class for completed ranges.

## Actual direct verification

- Production modules bundled against a temporary in-memory Vault and Obsidian event/modal adapter. Real ArrangeStore create/edit/complete/undo/moveChild/setParent and actual ItemDocuments publish/sync paths exercised. No actual Vault modified.
- Confirmed first create, existing same-name normal file unchanged, appended root link, all three tested levels and order, ordinary text/list/table/fenced code, completion/undo byte-identical document body and exact completed range, V2 child order, title/body edit, reparent, add/delete, external file change event, and AI-executed flag not coloring.
- Separate direct check of actual reading-section decorator and CodeMirror live-preview decorations: only the completed title/body line range receives existing gvkit-bg-blue; adjacent item does not; undo removes range.
- Initial temporary ESM test adapter failed to load bundled YAML (Node dynamic require); switched adapter to CommonJS, not production code, then all targeted assertions passed.
- TypeScript and production npm run build passed; tracked diff check passed. New source files additionally checked for whitespace.
- No full regression or native Obsidian GUI/device test performed.

## Limits / independent review and owner acceptance

Native Obsidian Reading/Live Preview section boundaries, folder picker and one-click navigation, actual desktop/mobile Sync arrival order and perceived responsiveness still require real device acceptance; isolated tests are not that acceptance. Existing projection includes visible completed items, not explicitly archived history; archiving follows existing item-tree removal semantics, with an archived/missing root's last mapped document preserved. The original implementation left relative links unrebased and did not yet verify recurring-instance lifecycle; both were corrected in the focused review follow-up below. Multi-device synchronization is eventual after original files/config arrive, not an additional synchronization protocol. The mapping document is generated, not an independent editor; manual document edits are not source changes. No extra source or configuration changes outside this feature.


## Focused review follow-up (2026-12-01, two NEEDS_FIX findings)

Only the two review findings were addressed. Source changes for this follow-up: itemDocumentCore.ts, itemDocument.ts and arrangeStore.ts.

1. Preserve original link targets in the generated copy. Parse Markdown (including links, images and reference definitions) and Obsidian wiki links/embeds; resolve local targets from each item's original file path through the native metadata-cache lookup, then write a relative path from the mapped document. Explicit relative paths have a lexical fallback when the target is not indexed. Keep heading/block fragments, aliases, embed sizes, link titles, and external URL targets. Scope reference labels per item to prevent different notes' identical reference labels from binding to the wrong attachment. Inline, fenced and indented code are not rewritten. The original item note is not changed by rebasing.

2. Bind published recurring items to the existing repeatInstance / occurrenceId instead of the series GVID. Resolve the selected instance, including the original snapshot in repeat_reopened when undone, not the next active instance. The root continues to use the existing series child order while its occurrence identity changes between active and completed projections. Append the navigation link to the selected instance using the existing serialized write. No recurring schedule, completion, ordering, or UI behavior was changed.

### Actual focused verification

A temporary in-memory Vault/Obsidian adapter exercised production ItemDocuments publication, update, and actual ArrangeStore completion, undo and editing. Markdown-it parsed the generated Markdown to check the resolved link/image destinations.

- PASS: root and child each used ./reference.png in different directories; mapped document in a third directory resolved both to their respective original files (including colliding reference labels). Markdown note links, spaces/parentheses in attachment names, headings, wiki alias/embed/size and self-heading links preserved; external URLs and inline/fenced/indented code unchanged; original notes unchanged except the requested root link.
- PASS: publish active repeating root with a completed child; complete it to create successor, modify successor title and body, reject successor publication to the original same-name document, publish successor separately, undo the original instance, then re-complete. Original mapped body and child ordering remained byte-identical, original binding remained stable, completion blue toggled correctly. Successor used its own stable binding.
- PASS: undo two completed instances; mapped original texts and cleared blue states remain correct while undone instances await re-completion. The adapter emitted two existing deferred-update warnings while a suspended successor was not the active instance; its last readable mapping was retained, and the final assertions passed.
- PASS: TypeScript (production build includes tsc), npm run build, git diff --check and new-source whitespace check.
- No full regression, real Vault writes, native Obsidian/device acceptance, commit, version bump or release. Temporary test script removed. Await original independent review.

## 2026-12-02 — latest scope and takeover

Original maker's final visible response is terminal (action group, no Stop button), reports two fixes and explicitly stopped. Managed Run c914e5b1 remains stale generating; no live write was observed. Original review was recovered from its marked turn. The latest formal requirement supersedes the old repeat-instance review: retain the existing relative-link rebasing, remove document-specific occurrence binding and restore the generic ArrangeStore patch to HEAD behavior. Publication menu/modal/fresh root and rendered tree exclude recurring rows and historical occurrences; a repeated subtree is omitted. If a published root later becomes recurring, its document is not updated while recurring. Ordinary GVID is the only binding. No additional writer was dispatched.

Direct focused verification on actual bundled core: two distinct source directories' relative images resolved to their original paths, external link and inline code unchanged, ordinary item retained, repeat root and history rejected, repeated subtree absent, completion toggles only metadata and source note unchanged. TypeScript/production build and diff check passed. Native device acceptance still pending; no full regression or real Vault test writes. Ready for original independent focused review.

## 2026-12-02 — official release

Original independent reviewer returned PASS (marked turn GVKIT_ITEM_DOCUMENT_MAPPING_FINAL_REVIEW_20261202; full final answer observed). Required source/asset privacy checks passed. Version 0.7.27 built, committed on master as 19a756abce321dbb72032e67722730181b3bd287; remote master and tag 0.7.27 both resolve to that commit. Public official Release https://github.com/guozeus/gvkit/releases/tag/0.7.27 published 2026-12-02 12:17 Beijing time. Anonymous latest confirms 0.7.27; main.js, manifest.json, styles.css each HTTP 200 and byte-identical to the actual production build. No physical device acceptance performed; user may update via BRAT and experience immediately.


## 2026-12-02 阅读排版优化（0.7.28）

制作人试用 0.7.27 后指出标题字号与粗体过多，要求正常连续阅读。生成格式调整为：根事项使用 H6；所有层级子事项使用嵌套无序列表；每个事项附注使用缩进 Markdown blockquote 段落。保留附注内原有段落、列表、GFM 表格、链接及围栏代码格式。完成状态范围继续通过源行区间标记，阅读模式处理器现在按区间装饰列表内部各个块，避免整组列表或未完成的兄弟事项被连带染蓝。

聚焦验证：使用实际 `renderItemDocument` 生成三层事项 Markdown；用 MarkdownIt 解析确认 H6、嵌套列表、缩进附注、段落结构；另验证附注内列表、GFM 表格和围栏代码块保持可解析。`npm run build` 通过，`git diff --check` 通过。无全套回归、无新增同步机制或配置。


## 2026-12-02 附注逐行列表（0.7.29）

根据实际使用反馈，保留 0.7.28 事项排版，将附注引用块替换为所属事项下的无序列表：非空行逐条显示，已有无序列表符不重复。原始附注不变；同步与完成状态机制不改。定向验证通过：列表层级、行顺序、内联 Markdown、完成范围及撤销完成时正文不变；生产构建通过。
