# GVKit 子事项顺序交互修复｜独立只读代码审核 R1

任务标记：`GVKIT_CHILD_ORDER_CODE_REVIEW_20261130_R1`

## 裁决

**NEEDS_CORRECTION**

审核对象为 `/root/gvkit` 当前 `master`（`6ae4c241cdced224c492d32eb960a6b16345b966`，GVKit 0.7.20）工作树相对 `HEAD` 的六个未提交源码差异：

- `src/arrangeCore.ts`
- `src/arrangeV2.ts`
- `src/arrangeConflictView.ts`
- `src/arrangeStore.ts`
- `src/arrangeView.ts`
- `src/dingtalkSheet.ts`

冻结差异 SHA-256：`1e753de8666acb3b3134398bf2c4ad6fd63663d3bbfb4a38d1a58fb3784beda7`。

所审方案为 `dev/20261130-arrange-child-order-followup.md` 当前 SHA-256 `afd2d71a987837c1a08a881ef1565d54f4ac2127a8686e6f317c0113d216b118` 中的 R1–R4 与实施记录；方案审核最终 R4 为 `PASS（仅方案层）`。本轮从真实差异重新判断，没有以方案或制作者结论代替代码审核。

主体实现方向成立，但发现以下两个会真实违反本轮意图或现有恢复契约的问题，因此当前代码不能进入生产构建与发行。

## 实质问题

### 1. 非 UUIDv7 兼容顺序仍会被完成/撤销和自动全局重排改写

`src/arrangeStore.ts:416-428` 在父项尚无 `childOrders[parent]` 时，每次读取都从**当前** `state.order` 过滤同父兄弟并反向；`src/arrangeStore.ts:467-480` 只在主列表 move/top/批量 top 和 pin/unpin 的特定入口物化基线。完成/撤销（`:721-766`）、重复事项关闭/重开（`:770-834`）、每日目标 rollover（`:386-397`）和特别提醒自动置顶（`:947-963`）都可能移除、重插或重排全局 order，却没有先固定受影响的混合/非 UUIDv7 父项。

这会产生确定性错误，而不是假设风险。例：混合身份父项无 entry，完整创建顺序为 `A、B、C`，同步全局顺序为 `C、B、A`。完成 B 后，`pendingOrder()` 把 B 从全局顺序移除，默认槽位变为反向的 `A、C` 再追加缺失 B，即 `A、C、B`；显示完成项时 B 立即漂到末尾，撤销完成后 B 也仍从 fresh order 落到末尾，不能回到 `A、B、C`。同理，特别提醒把 A 全局置顶为 `A、C、B` 时，子列表会被实时反向为 `B、C、A`，尽管用户没有调整子列表。

这违反冻结语义中的“反向 `state.order` 只作一次性兼容输入”“完成/撤销不漂移”“左侧主列表语义不回灌子顺序”，也会让 View 与钉钉共同读取到同一个错误顺序。

**最小修正：**继续使用现有唯一 `childOrders` 字段和现有 helper，不新增迁移或系统；在所有会改变混合/非 UUIDv7 父项过滤后全局顺序的真实动作前，以动作前完整基础槽位固定该 parent。至少覆盖普通与重复事项的完成/撤销、特别提醒自动 top、每日目标 rollover；move/top/批量 top 保持现有窄判断，pin/unpin 保持 R4 无条件例外。也可用同等简单的集中实现保证 fallback 不再从变化后的 live order 重算，但不能靠 load/refresh 普遍写入。

### 2. 旧版本机恢复快照没有 `childOrders`，V2 待同步展示会崩溃

`src/arrangeCore.ts` 把 `childOrders` 新增为必需状态字段，但 `src/arrangeStore.ts:113-116` 仍原样接收旧 `gvkit:arrange:last-valid:v1:*` 快照，`validateConfig()` 不要求该新字段；V2 activation 暂缺或不可读时，`:238-243` 又直接用这份 `lastGood` 替换默认状态。0.7.20 及更早版本保存的恢复快照必然没有 `childOrders`。随后 `childSlots()` 在 `:430-434` 读取 `this.state.childOrders[parentId]`，会对 `undefined` 解引用，导致本应“保留本机设置、普通事项可继续使用”的恢复展示路径失败。

V2 activation 自身会与 `defaultArrangeState()` 合并，因此正常 V2 路径无此问题；缺口只在既有本机恢复快照水合，但这是现有明确保留的真实故障恢复路径，不是新迁移需求。

**最小修正：**读取或采用 `lastGood` 时与 `defaultArrangeState()` 合并，并把缺失的 `childOrders` 归一为 `{}`；若快照带该字段则继续做现有结构校验。只需内存默认值兼容，不写回旧文件、不迁移全库。

## 已核证通过的实现部分

1. `childOrders[parent]` 保存去重基础身份 `occurrenceOf ?? id`；Store 从全部直接子项建立槽位，按 `occurrenceId ?? repeatInstance ?? id` 展开后才过滤完成可见性。已有 entry 时完成/隐藏不删槽，新建或移入缺失槽追加末尾。
2. 全 UUIDv7 无覆盖时按身份升序；混合身份不使用 `FileStats.ctime`。旧 View 与 DingTalk 的独立 UUID 比较器均已删除，二者复用 `ArrangeStore.directChildren()`。
3. 子列表 `moveChild` / `topChild` 的局部 `childOrders` 变化和原全局 order intent 由同次 V2 commit 提交；完整槽位上的 `moveInOrder()` 能得到隐藏 B 场景要求的 `C、A、B`，并复用现有 pinned 槽位语义。
4. 主列表 move/top/批量 top 已按动作前后过滤顺序变化窄范围物化混合身份父项；单项及批量 pin/unpin 已在 Markdown pin 改变前无条件物化尚无 entry 的相关父项，R4 例外闭合。
5. current pane 与 parent pane 的拖动仅在本容器同父兄弟间取落点；parent pane 未扩张多选和侧滑，手机 current pane 保留长按松手多选并支持长按后移动转拖动。top/pin 标签、reveal 容器与当前焦点反馈已恢复。
6. 子项单项与同父批量 top/pin 传入准确 parent scope；左侧主列表入口仍调用全局方法，不会直接把动作后全局顺序写成局部覆盖。改 parent 仍以事项 `parent` 为真相，旧槽读取时忽略、已有目标 entry 缺槽时追加。
7. `ArrangeState` 默认值、V2 的 `Record<identity, unique identity[]>` 校验及冲突界面名称/摘要已补齐；未改变 V2 operation、outbox、读回或冲突确认协议。
8. 钉钉表格仍保留原件过滤、两层行结构、绑定与发布时序，只把子顺序读取委托给 Store；未发现钉钉协议或内容字段变化。

## 未验证边界

- 严格遵守审核任务约束，本轮未运行测试、TypeScript、`git diff --check`、生产构建、浏览器/Obsidian QA 或真实外部写入；这里只确认制作者记录称 TypeScript 与 `git diff --check` 已通过，未把该声明当成独立复验。
- 未验证桌面/手机真实手势、触屏长按阈值、焦点与滚动体感、跨设备同步、冲突选择、钉钉真实发布顺序或物理设备体验。
- 未检查版本升级、Git commit/push、Release、公开资产或匿名读回；当前也不应进入这些步骤。

## 必要下一步

由原唯一制作者只修正上述两项：

1. 补齐所有会改变 live 兼容输入的动作前基线物化，证明混合身份父项完成/撤销及自动重排不漂移；
2. 归一旧 `lastGood` 恢复状态的 `childOrders: {}` 默认值。

修正后做允许的 TypeScript 与静态代码检查，再交未参与制作的审核者针对这两项和相邻原正确路径复核。复核 `PASS` 后方可进入生产构建与发行。
