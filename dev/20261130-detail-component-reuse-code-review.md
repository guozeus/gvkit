# GVKit DetailPane 双实例重构｜独立只读代码审核

任务标记：`GVKIT_DETAIL_COMPONENT_REUSE_CODE_REVIEW_20261130_R1`

## 裁决

**PASS**

审核对象为 `/root/gvkit` 当前 `master`（`f6425de18d9340bc68063e1b5fdbf2227986538e`）工作树相对 `HEAD` 的冻结差异：`src/arrangeView.ts`、`styles.css`。按“只报告真实发布阻断”的口径，未发现会阻断本轮正式发布的实质正确性问题。

## 已核证行为

1. **同一完整组件双实例成立。** `src/arrangeView.ts:54-359` 只有一份项目私有 `DetailPane`，完整拥有功能条、日期、奖励、事项操作、父名称导航、标题、`ArrangeBodyEditor`、错误反馈和子项列表；`src/arrangeView.ts:1970-1991` 依据实际 current/parent 身份创建上下两个实例。旧 `paintParentPane()`、旧简化 Markdown 父区及其专有状态已删除，没有保留两套详情实现。
2. **实例状态相互独立。** 每个实例独立持有 `itemId`、标题/正文编辑器、组字状态、保存 timer/Promise/基线、错误、详情/子项/操作条滚动及 `ResizeObserver`；慢写入循环继续在写入后复查实例当前值，不吞写入期间新增字符。销毁分别清理 timer、observer、editor 和 DOM。
3. **同父兄弟只替换下区。** 上区子项使用明确的 `parent-children` 来源；点击同父兄弟只调用下区选择，已选中的兄弟不关闭详情（`src/arrangeView.ts:1465-1508`）。preflight 只保存身份将离场的 pane（`:1962-1968`），父 ID 未变时不销毁上区；上区实例、编辑草稿、错误节点和滚动状态继续保留。
4. **动作目标与行来源准确。** `RowSource` 明确区分 `main`、`current-children`、`parent-children`；详情动作经 `paneHost()` 显式携带发起 pane 与事项 ID（`:1921-1936`），行内完成、日期、菜单和快捷动作使用行自身事项 ID。上区子项不误接旧下区多选/拖动手势，置顶后的定位目标按来源 pane 选择。
5. **身份变化写前门槛已覆盖主要本地路径。** 选择/关闭（`:1883-1893`）、归档（`:1771-1781`）、当前项改上级及批量改上级（`:1196-1201`、`:2093-2128`）、重复完成/恢复（`:1895-1920`）以及关闭 `showParentDetailPane`（`:2197-2204`）均在 Store 写入、`selected` 变化或 pane 销毁前保存会离场实例；失败即停止后续动作。日期、奖励、置顶、钉住、AI 已执行等身份不变操作只保存发起 pane，没有机械升级为无关全量 preflight。
6. **双 pane 生命周期扇出成立。** 页面隐藏、关闭、热更新 capture/restore、设置应用、窗口 root 迁移、改上级选择态快照、reload、`run()`、批量与设置写入后的刷新均已改为遍历实际存在 pane；手机自然退化为单 current pane。
7. **旧导航、双开关和手机边界保持。** `.gvkit-arrange-parent-name` 仍由相同 DOM 顺序、文字、chevron 与 `select(parent.id)` 语义生成（`:210-223`）；`styles.css:273-275` 的位置、字号、颜色、间距和旧 `showParentNavigation` 隐藏规则未改。`showParentDetailPane` 只决定桌面上区是否存在，关闭或无父项时 current pane 占满剩余空间；手机在父 pane 计算前返回 null，仍只创建一个 current pane，抓取、键盘适配和下拉关闭路径保持。
8. **静态校验通过。** `npx tsc --noEmit --skipLibCheck` 通过；`git diff --check -- src/arrangeView.ts styles.css` 通过。

## 重构等价表

| 原正确行为或本轮明确目标 | 新归属 | 静态证据与结论 |
| --- | --- | --- |
| 原完整当前事项详情 DOM、编辑与操作 | `DetailPane(current)` | 等价替换；完整 DOM/编辑/保存/动作集中于同一组件 |
| 父事项必须使用相同完整详情 | `DetailPane(parent)` | 新增正确目标；与 current 使用同一构造和行为代码 |
| 0.7.15 简化父区 | 无 | 按制作人明确意图删除；旧 `paintParentPane()` 与专有 CSS 均不存在 |
| 同父兄弟切换保留上区局部状态 | `RowSource.parent-children` + transition preflight | 父身份不变时不销毁 parent pane，只替换 current pane |
| 标题/正文自动保存、组字、失败原位反馈 | 每个 `DetailPane.save()/flush()` | 等价替换且双实例独立 |
| 旧父名称导航及旧开关 | `DetailPane.syncParent()` + 原 CSS/dataset | 保留；DOM、点击和视觉规则未改 |
| 手机单详情、抓取、键盘、下拉关闭 | 单 `currentPane` + 原 detail 外壳 | 等价替换；不创建 parent pane |
| 视图关闭、热更新、刷新与窗口迁移 | `save/capture/restore/refresh/destroy` 扇出方法 | 等价替换；覆盖全部现有 pane |

## 未核验边界

- 按任务边界未运行测试、生产构建、浏览器/Obsidian 实机 QA 或回归。
- 未验证真实桌面窗口中的双区视觉、真实输入法组字、焦点/滚动手感、移动端键盘与下拉关闭体感；这些属于制作人真实客户端体验边界，不改变本次静态代码审核 PASS。
- 未检查版本升级、Git 提交、Release、线上安装资产或匿名读回；这些尚未执行。

## 必要下一步

无代码修正门槛。主控可按既定流程进行项目级版本升级、生产构建、公开发布与安装资产核对；发布后明确区分本次静态代码审核 PASS 与制作人真实客户端验收。
