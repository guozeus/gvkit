# GVKit 显示所有事项日期｜实现记录

- 标记：`GVKIT_SHOW_ALL_ITEM_DATES_IMPL_20261201`
- GVID：`01a22f18-75ce-71f2-9052-974a1e968c60`
- 工程：`/root/gvkit`
- 基线：`master`，manifest/package `0.7.24`
- 当前阶段：原独立审核会话聚焦复核已 `PASS`；正式 `0.7.25` 已提交、推送、发布并完成公开匿名读回。正式事项状态尚待本记录读回后按 live route 收口。

## 目标

在放大镜展开后的搜索框右侧增加“显示所有事项日期”临时开关。默认关闭；开启后同一 Arrange 视图内的主事项列表，以及当前事项/上级事项详情中的所有子事项列表，对所有已设置日期的事项显示日期；关闭恢复原规则。开关仅控制显示，不改变日期数据、排序、筛选、父子关系、完成状态、奖励或同步数据。

## 实际实现

仅修改 `src/arrangeView.ts`：

1. 在 `ArrangeView` 增加视图级临时状态 `showAllItemDates = false`，不写入任何持久化状态。关闭并重新打开 Arrange 视图会恢复默认关闭；自动插件更新的同一视图恢复流程会沿用该临时值，避免更新过程无故改变当前显示。
2. 在现有搜索输入框之后直接加入 `calendar-days` 图标按钮“显示所有事项日期”。现有搜索栏 `aria-pressed=true` 样式已统一提供蓝色激活态，因此未新增 CSS。
3. 点击按钮仅切换该临时状态、同步按钮激活态并调用现有 `paintLists()`。
4. 主列表与所有详情子列表本来就统一走 `ArrangeView.row()`。日期渲染仍只在该共享入口处理，没有新建第二套列表或日期判断：
   - 默认关闭时继续原样使用 `rowDateLabel(item, today)`，所以当天/逾期原显示文本与行为不变。
   - 开启时，仅当原规则没有输出但事项确有日期时，使用现有 `relativeDate()` 格式补充日期。
   - 已存在的 occurrence 日期显示规则保持原样。
5. `paintLists()` 本身会刷新当前和上级两个 `DetailPane`，因此同一开关自然同时覆盖主列表、当前详情子列表和桌面并列的上级详情子列表。

## 写入前边界核对

首次写业务源码前再次确认：
- tracked working tree 无既有修改；
- `src/arrangeView.ts` 无 tracked diff；
- 当前主机未发现另一个 cwd 为 `/root/gvkit` 的活动写入进程（仅本次瞬时核对 shell 自身）；
- 历史未跟踪记录文件保持原样，未整理、删除或纳入本轮。

## 直接验证

已通过：
- `npx tsc --noEmit --skipLibCheck`
- `npm run build`（生产构建，package 仍为 `0.7.24`）
- `git diff --check`

最终 tracked 业务差异仅为 `src/arrangeView.ts`。未运行全套测试、浏览器 QA 或大规模回归。

## 独立代码审核修正

原独立代码审核结论：`NEEDS_FIX`，仅 1 个问题，其余部分通过。问题为开启“显示所有事项日期”后，已完成且日期早于 today 的事项虽然日期文字已由 `relativeDate(..., Boolean(item.completedAt))` 正确处理，但日期 hint 的 `is-overdue` 样式仍只判断 `item.date < today`，会把已完成事项错误染成逾期红色。

按审核结论仅做一处最小修正：

```ts
hint.toggleClass('is-overdue', !item.completedAt && item.date! < this.today);
```

未改 `relativeDate(...)`、日期文字逻辑或任何其他行为。

## 修正后验证

独审修正后重新运行并全部通过：
- `npx tsc --noEmit --skipLibCheck`
- `npm run build`（生产构建，package 仍为 `0.7.24`）
- `git diff --check`

最终核对：本次复核修正仅把日期 hint 的逾期样式判断补充为“未完成且早于 today”；`relativeDate(...)` 与其余实现未改。当前未 commit、未 bump、未发布，未修改 Vault `development_completed`。

## 独立复核

原独立审核会话对最小修正聚焦复核结论：`PASS`。
- `!item.completedAt && item.date < today` 正确解决已完成事项日期误标逾期红色的问题。
- 当前 diff 未因修正引入无关变化。
- 原审核已通过的其它结论全部仍成立。

## 0.7.25 正式发行

- 发布前真实基线：本地与远端 `master`、最高 tag、公开 latest 均为 `0.7.24`；远端不存在 `0.7.25` tag 或 Release，因此按连续版本规则升级到 `0.7.25`。
- 版本文件：`package.json`、`package-lock.json` 顶层与根包、`manifest.json` 均为 `0.7.25`。
- 发布前必要验证全部通过：`npx tsc --noEmit --skipLibCheck`、`npm run build`、`git diff --check`。
- 最小隐私/凭据准入通过：本次版本化增量未新增 HTTP(S) URL 或凭据类文本；生产 `main.js` 相比公开 `0.7.24` 未新增 URL 主机；`main.js`、`manifest.json`、`styles.css` 未检出私钥、静态 Bearer、JWT 凭据特征。
- 项目级提交：`43084a6b18d9a4e3b2c5f3810c7a953482d21b3c`（`Show all item dates`）。提交仅包含 `src/arrangeView.ts` 与三个版本文件；历史未跟踪工程记录未整理、删除或纳入提交。
- 公开仓库仍为 `PUBLIC`。保留既有 `origin` 防误推 pushurl，不修改；按既有发布方式对准确 commit 一次 fast-forward 推送公开 `master` 并创建 tag `0.7.25`。公开 `master` 与 tag 均读回为上述提交。
- 正式 Release：`https://github.com/guozeus/gvkit/releases/tag/0.7.25`；Release ID `464190542`，`draft=false`、`prerelease=false`，`target_commitish` 为上述提交，公开 latest 为 `0.7.25`，发布时间 `2026-12-01T02:17:11Z`。
- Release 只含三个安装资产，均匿名 HTTP 200、state=`uploaded`，且与本次本地产物逐字节一致：
  - `main.js`：590563 bytes，SHA-256 `abd6f799a41d3ff057f3909f109290b9ef7b6213a5399e86f321b0200b6b9bc3`
  - `manifest.json`：276 bytes，SHA-256 `5f9ba43a4bad15ce812c052b3986485e789969c5e32a0469d73fb7ba9691d904`
  - `styles.css`：52371 bytes，SHA-256 `ef10bae06d6ab91b24144e3477c886bc3cca4533806cf1f5ecc7a0c4bcadbcbe`
- 匿名 raw `master/manifest.json` 与 `0.7.25/manifest.json` 均 HTTP 200、版本 `0.7.25`，字节与本地 `manifest.json` 一致。
- 发布验证等级：`static + independent_code_review + production_build + public_release_readback`。发布已可供制作人通过 BRAT 更新体验，但制作人真机验收尚未发生。

## 正式事项收口与最终核对

- 按最新 `arrange.execute_direct_children` live route 写回唯一正式事项 `安排/待执行/01a22f18-75ce-71f2-9052-974a1e968c60.md`，并读回确认：`development_completed: true`，`completed_at` 仍为空；原 `gvid`、`gvkit_arrange`、title、parent、date、pinned 均保留。
- 事项附注仅保留两行：已发布 `0.7.25`、真机尚未验收，以及 `执行记录：gvkit/dev/20261201-show-all-item-dates.md`。未修改父项、兄弟项、奖励或其它人工正文。
- 最终 Git/公开发布一致性：本地 `HEAD`、本地 tag `0.7.25`、`origin/master`、匿名远端 `master` 与匿名远端 tag 均为 `43084a6b18d9a4e3b2c5f3810c7a953482d21b3c`；tracked 工作树干净。
- 公开 latest 仍为 `0.7.25`，Release target 为同一提交，`draft=false`、`prerelease=false`，资产名称恰为 `main.js`、`manifest.json`、`styles.css`。
- 现有 `origin` 防误推 pushurl 仍保持 `/root/.local/share/gvkit-private-archive/PUSH-BLOCKED-INTERNAL-ADDRESS-CLEANUP`。
- 当前结论：**已正式发布，可供制作人通过 BRAT 更新体验；制作人真机验收尚未发生。**
