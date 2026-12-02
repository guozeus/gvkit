# GVKit 子事项默认顺序与手工重排体验修复

任务标记：`GVKIT_FOLLOWUP_OPTIMIZATIONS_MASTER_20261130_R1_ITEM1`

事项 GVID：`01a22a75-8280-7203-a136-c1ecb515b692`

## 置顶意图

保留子事项默认按可靠创建时间从早到晚排列、新建项默认出现在最下方，同时恢复 0.7.12 已有且制作人明确要求保留的子事项拖动、置顶和钉住真实效果；修复近期 UUIDv4 事项被错误排到最前的问题。默认顺序不得覆盖用户手工调整，子列表操作也不得仅在主列表产生不可见效果。

## 范围与边界

- 只处理子事项默认排序、手工拖动、置顶/钉住及非 UUIDv7 创建时间兼容。
- 保持左侧主列表既有排序及全局置顶/钉住语义、完成状态、父子关系、同步和其它已验收体验。
- 不迁移全库，不新增通用时间系统，不运行测试套件、大规模回归或浏览器 QA。
- 沿现有 `master`；一个业务文件同一时刻仅一个写入者。

## 当前基线

- 开工核实：`master` / `6ae4c241cdced224c492d32eb960a6b16345b966` / GVKit `0.7.20`。
- 正式 Vault 事项路径：`安排/待执行/01a22a75-8280-7203-a136-c1ecb515b692.md`。
- 监督会话于 2026-11-30 通过正式 Grealm Obsidian Vault 工具读回本事项：`parent: 01a1757c-ebff-768c-b1c4-209b3f4c126c`、`completed_at` 为空、无 `development_completed:true`，事项 SHA-256 `7c109ee6935ed90c0c529492a38f2731b9804178f0f0d75d1516119d6885d0b0`；原文与本轮主控任务一致。
- 当前主控自身 Obsidian MCP 暂时失联，不代表 Vault 整体不可用；开始短附注已交监督会话按上述 SHA 写入。尚未修改业务源码。

## 执行清单

1. [进行中] 精炼方案校准：核对实时源码、0.7.12 行为、真实创建时间证据与最小一致规则。
2. [待办] 未参与制定者独立只读方案审核。
3. [待办] 唯一 GPT-5.6 SOL High 制作者实施并做必要 TypeScript/代码检查。
4. [待办] 未参与制作的独立代码审核。
5. [待办] 生产构建、项目级提交、正式 Release、三资产匿名读回。
6. [待办] 正式 Vault 短附注及 `development_completed:true` 回写（保留 `completed_at` 为空）。

## 会话与结果台账

- 主控：当前会话 `/root`，仅协调、回收和收口。
- 方案会话：正式控制台 target `ct_442f0af13415d528e1dccc858338d6b9`，session `codex-20261130-113249`，实际界面读回 `GPT-5.6-Sol high`、`/root/gvkit`、Working；任务标记 `GVKIT_CHILD_ORDER_SOLUTION_20261130_R1`。首次任务已沿原 target 完成注入与提交，未重复发送。
- 独立方案审核：待创建。
- 唯一制作者：方案审核通过后创建。
- 独立代码审核：实施完成后创建。

## 当前状态

正式事项身份与状态已由监督会话读回；方案校准进行中，代码写入须等独立方案审核通过后开始。

## 主控接续检查点（2026-11-30 11:43）

- 方案会话 thread `01a22a83-3e11-7db0-9650-acfa5644c0f4`、turn `01a22a84-5347-7e70-83f4-d294960247cb`，当前仍在正式 session `codex-20261130-113249` 工作，约 80% 上下文；首次任务与监督补充均已真实送达。
- 已收敛候选：未手调父项使用可靠创建证据；UUIDv4/无时间项不用本地 `FileStats.ctime`，以已同步 `state.order` 中该父项子序列的反向顺序作兼容基线；首次拖动/置顶/钉住时生成按父项分组的窄范围显式子顺序，之后持久保留。
- 下一责任：等待方案会话追加完整方案并读回，冻结文档 SHA；随后创建未参与制定的 GPT-5.6 SOL High 独立只读方案审核，只审默认排序、手工拖动、置顶/钉住和 UUIDv4 兼容，不改源码。

## 精炼实施方案 R1｜GVKIT_CHILD_ORDER_SOLUTION_20261130_R1

唯一方案会话：thread `01a22a83-3e11-7db0-9650-acfa5644c0f4`，turn `01a22a84-5347-7e70-83f4-d294960247cb`，target `ct_442f0af13415d528e1dccc858338d6b9`，session `codex-20261130-113249`。

### 方案结论

采用“默认顺序 + 父项级显式覆盖”两层规则：

- 左侧主列表继续只由现有全局 `state.order`、`moveInOrder()`、`topInOrder()` 和事项 `pinned` 控制，原语义不改。
- 尚未手工调整的父项使用默认子顺序；第一次在该父项子列表拖动、置顶或钉住时，才生成该父项的显式子顺序覆盖。此后渲染优先使用覆盖，不能再被默认排序重算。
- 不新增 `created_at`，不迁移全库，不使用本地 `FileStats.ctime` 作为跨设备创建时间，不造通用时间或排序系统。
- 无需制作人补充决定，可直接交独立方案审核。

### 已核实依据

- 当前 `ArrangeView.directChildren()` 将全部非 UUIDv7 排在 UUIDv7 前，直接造成近期 UUIDv4 示例被放到最上方。
- current pane 子项虽绑定 `rowGesture()`，但 `beginDrag()` 要求行属于主列表；parent pane 的 `parent-children` 行更没有绑定 `rowGesture()`，所以两个详情 pane 都无法拖动子项。
- 当前子项置顶/钉住仍修改全局 Store，但子列表随后强制按身份重排，界面只提示“主列表置顶/钉住、子事项顺序不变”，操作在当前焦点没有真实效果。
- `0.7.11` / `37f9686` 的子列表来自 `this.ordered()`，子项拖动调用现有 `store.move()`，置顶和钉住也通过同一全局顺序生效。`9046a20` 和 `eab92a4` 在 0.7.12 改成固定身份排序并禁用子项拖动；本轮明确纠正这一错误取舍。
- 正式 Vault 已读回示例 `a98cf64d-68ad-4dae-9d31-c53775e8a6f2`：UUIDv4、同一目标 parent、未完成、未钉住、无 `created_at`。它没有可从身份或 frontmatter 还原的绝对创建时间。
- Obsidian typings 只证明 `FileStats.ctime` 存在，不能证明 Sync 会把它跨设备保留为事项最初创建时间；复制、下载或本地重建可能产生本地文件创建时间。因此不得用 `ctime` 冒充全库事实。
- `ArrangeStore` 已有串行队列、全局 move/top/pin、Arrange V2 提交与冲突处理，足以承载本轮一个窄字段，无需新系统。

### 默认子顺序

Store 提供唯一的直接子项顺序读取入口，View 和钉钉表格发布都复用，不再各写一份比较器。

1. 先按 `parent` 取全部直接子项，保持现有 `showCompletedChildren` 可见性规则。
2. 若该父项全部基础身份 `occurrenceOf ?? id` 都是 UUIDv7，则按 UUIDv7 升序；相同重复事项继续以 `occurrenceId ?? repeatInstance ?? id` 作稳定次序。GVKit 当前创建流程生成 UUIDv7，因此正常新项自然在最下方。
3. 若该父项含任何 UUIDv4/非 UUIDv7，则不混算虚假时间：未完成子项按同步的 `state.order` 过滤出同一 parent 后**反向**，作为稳定兼容基线。依据是现有全局创建/首次发现语义把新项放在前部，反向后就是旧项在前、新项在后。
4. 不在 `state.order` 内的显示项只按现有稳定身份/路径追加；已完成及重复历史保留现有稳定身份次序，不把完成时间当创建时间。
5. 上述非 UUIDv7 规则只称“同步既有顺序兼容”，不声称恢复了绝对创建时间。它解决当前 UUIDv4 被一律当最老的问题，也保证不同设备读到同一 V2 顺序时结果一致。

### 持久化字段与规范化

在现有 `ArrangeState` 增加唯一窄字段：

```ts
childOrders: Record<string, string[]>
```

- key 是 parent GVID，value 是该 parent 的直接子项身份顺序；默认 `{}`。
- 只在该父项第一次发生子列表拖动、子项置顶或子项钉住时物化，不在 load/refresh 时自动写，不回写事项 Markdown。
- 读取覆盖时去重并忽略已不存在或已移出该 parent 的 ID；仍属该 parent 的已有 ID 保持保存顺序；后来新建/移入但未列入的 ID 按默认规则追加末尾。因此自定义顺序不变，新项仍在最下方。
- 完成/隐藏不删除覆盖身份；撤销完成后回到原位置。重复事项继续按基础身份及发生身份稳定展开。
- 下一次该父项真实排序动作可顺带规范化该一个 entry；不做全库清理或迁移。
- `ArrangeV2.validSetting()` 只增加 `Record<identity, unique identity[]>` 严格校验，复用现有 field-level commit、读回、outbox 和冲突确认。冲突界面只补“子事项顺序”及简短摘要，不增加新的仲裁机制。

### Store 最小入口

建议由 `ArrangeStore` 收口以下窄能力，避免 View 自行拼数据：

- `directChildren(parentId, includeCompleted)`：实现“显式覆盖优先，否则默认规则”，成为唯一读取入口。
- `moveChild(parentId, id, before?, after?)`：先按当前屏幕顺序物化/规范化 `childOrders[parentId]`，复用 `moveInOrder()` 更新局部顺序，同时保留现有全局 move order intent；两项在同一次 V2 commit 中提交。
- `topChild(parentId, ids)`：复用 `topInOrder()` 更新局部第一可用槽，同时继续执行现有全局 top；单项和批量共用。
- `togglePinChild(parentId, ids, value)`：先物化当前局部顺序，再复用事项现有 `pinned` 字段和全局 pin 保存；局部顺序本次不跳动，但后续新增、拖动、置顶必须通过现有 move/top 算法保护钉住槽位。
- 左侧主列表自身拖动仍调用现有全局 `move()`，不把跨 parent 的主列表动作误写成局部顺序。

实现时可用可选 `parentScope` 参数合并上述入口，但语义必须保持一致；不能让 View 先写全局、再另起一次局部写入而留下刷新间隙。

### 交互规则

#### 拖动

- current pane 和 parent pane 的直接子项都恢复拖动；落点只能是当前同一子列表容器内的兄弟项，拖动不修改 `parent`。
- 桌面继续用现有纵向移动开始拖动。手机 current pane 保留“原地长按松手进入多选”，长按后移动转成拖动；parent pane 的 sibling 行只恢复拖动，不顺手扩张多选范围。
- 继续复用现有拖动预览、落点高亮、边缘滚动、取消清理和 busy 保护；已完成项、钉住项继续不可直接拖动。
- 松手后调用 `moveChild()`：左侧主列表仍得到原有全局 move 效果，当前子列表同时得到明确覆盖；立即重绘并在 reload、关闭重开、换设备后保持。

#### 置顶

- 对有 parent 的事项从子列表/详情执行置顶时调用 `topChild()`：继续保留全局置顶，同时在该 parent 子顺序中移动到第一个可用位置，其它钉住槽位保持。
- 同一子列表批量置顶只允许一个 parent scope，保持选中项当前相对顺序。
- 删除“主列表置顶（子事项顺序不变）”提示，恢复普通“置顶”标签；成功后当前行立即可见地移动，不增加说明面板。

#### 钉住

- 继续复用现有事项 `pinned`，不新增 `child_pinned`。
- 从子项执行钉住时调用 `togglePinChild()`：先物化该 parent 当前顺序，再切换 `pinned`。行不必立即跳动，现有钉住高亮即时出现；以后新增、拖动、置顶都保护该局部槽位，才算真实生效。
- 取消钉住保持当前位置，只解除后续局部重排的槽位保护，与全局现有语义一致。
- 删除“只钉住主列表位置”提示；单项和同一 parent 批量操作一致。

### 最小源码触点

1. `src/arrangeCore.ts`：`ArrangeState.childOrders` 默认值；必要时只放一个父项覆盖规范化纯函数，继续复用现有 move/top。
2. `src/arrangeV2.ts`、`src/arrangeConflictView.ts`：字段严格校验和现有冲突界面的可读名称/摘要。
3. `src/arrangeStore.ts`：唯一直接子项读取入口及 scoped move/top/pin；全局 order intent 与局部字段同次提交。
4. `src/arrangeView.ts`：`directChildren()` 委托 Store；两个 DetailPane 恢复拖动；传准确 parent scope；修正触屏长按转拖动、批量 scope、成功反馈和 reveal 容器。
5. `src/dingtalkSheet.ts`：移除自己的 UUID 版本排序，复用 Store 的直接子项顺序；不改钉钉协议、绑定或同步时序。

不得修改事项 Markdown schema、`created_at`、`FileStats.ctime`、父子关系字段、完成字段、发布协议或外部服务。

### 必须保留

- 左侧主列表全局 `state.order`、新项置前、拖动、置顶、钉住槽位、每日目标和特别提醒顺序。
- `parent` 是父子关系唯一真相；排序操作不改 parent。
- 完成/撤销完成、重复事项、显示已完成下级开关、搜索、多选、复制顺序。
- 两个 DetailPane 的独立编辑、保存、滚动和切换前保存闭环；手机仍只有一个详情。
- Arrange V2 现有 create-only operation、outbox、读回、冲突确认和恢复机制。
- 钉钉表格发布/自动同步的绑定、内容、时序和失败反馈，只统一其读取顺序。
- 范围外已验收 UI；不新增设置、常驻说明或多余文字，只恢复动作、可见结果和充分反馈。

### 最小验证（实施阶段）

本方案阶段不运行测试。实施阶段按主控约束只做必要 TypeScript 检查和正式生产构建；实现者与独立审核者至少逐项核对：

1. 全 UUIDv7、无覆盖：A、B 后新建 C，显示 A、B、C。
2. 含示例 UUIDv4、无 `created_at`：不读取 `ctime`，不再因 UUID 版本置于最前；按反向同步全局子序列稳定落位。
3. current pane 拖动 B 到 A 前：立即 B、A；reload/重开仍 B、A；新建 C 后 B、A、C。
4. parent pane sibling 拖动同样持久；点击 sibling 导航仍正常。
5. 子项置顶：子列表立即到第一可用槽，左侧仍有原全局效果，刷新不反弹。
6. 子项钉住：高亮立即出现；拖动其它兄弟或新建后槽位不变；取消后当前位置不跳。
7. 左侧主列表拖动有 parent 的事项：只改全局顺序，不误写局部覆盖。
8. 完成/撤销、`showCompletedChildren`、重复事项、改上级后无丢项、重复项或陈旧占位。
9. 同一 parent 批量 top/pin 正确；主列表批量不误写子顺序。
10. 钉钉发布读取顺序与 GVKit 当前子列表一致，协议和内容不变。

编译/构建通过不等于制作人实机验收；桌面/手机手势和跨设备体验仍待正式发布后由制作人确认。

### 未决问题与独立审核冻结范围

未决问题：**无，明确无需制作人补充决定。**

已知边界：UUIDv4 示例没有可靠绝对创建时间。本方案保证不再错误地把它当最老，并以跨设备同步的既有顺序得到稳定兼容结果；不把 `ctime`、本地复制时间或工程记录日期冒充创建时间。

独立方案审核只核对：本节、任务文件、正式 Vault 已读回的 UUIDv4/无 `created_at` 事实、当前 `ArrangeView` / `ArrangeStore` / `ArrangeCore` / `ArrangeV2` / 冲突处理 / `dingtalkSheet`、历史 `37f9686` / `9046a20` / `eab92a4` 和 `dev/20261126-arrange-child-order.md`。重点仅限默认与覆盖边界、两个 pane 拖动、top/pin 双重可见语义、UUIDv4 兼容及是否引入不必要系统，不扩项。

## 独立方案审核 R1｜GVKIT_CHILD_ORDER_SOLUTION_REVIEW_20261130_R1

**结论：NEEDS_CORRECTION。** 本结论仅代表方案层静态审核。所审文件基线 SHA-256 `25407cfa3cba3a0abfa5943ad4fb61c156289af740d632e382e8fb04b3bc2ffd` 已核实一致。

父项级单一 `childOrders` 是必要且最小的方向；不新增 `created_at`、不使用本地 `FileStats.ctime`、不迁移全库正确。V2 现有 `commit(changes, order)` 可让局部字段与全局 order intent 同次提交；两个 DetailPane 的 scoped drag、top/pin 双重可见语义、pin 槽位复用和钉钉发布读取统一入口也都可实现。阻断实施的是以下两个实质缺口：

1. **实时 `state.order` 反向子序列不稳定。** 当前主列表 drag/top/批量 top 会直接修改全局 `state.order`，而 R1 又规定主列表操作不生成局部覆盖。于是含非 UUIDv7 的父项会在用户只调整左侧主列表后被重新反向，子列表默认顺序随之变化；pinned 槽位参与 `pendingOrder()` 时也不能保证新项始终在末尾。这违反默认创建顺序与左侧主列表排序相互独立的冻结意图。最小修正是把反向全局子序列最多作为受影响父项的一次性兼容输入，按父项窄范围稳定物化到现有 `childOrders`（或给出同等稳定的同步证据），以后不得继续从 live `state.order` 重算；新建/移入身份追加末尾，不做全库迁移。
2. **首次按“当前屏幕顺序”物化会丢失隐藏完成项和重复身份语义。** `state.order` 本身排除完成项，`showCompletedChildren=false` 时屏幕也没有这些行；直接复制可见顺序后，重新显示或撤销完成只能追加/重算，不能兑现“回到原位置”。重复事项多个 occurrence 又共享基础身份，与 `childOrders` 的 unique identity 数组缺少明确映射。最小修正是先构造包含隐藏/完成项的完整逻辑兄弟顺序，再应用可见行操作，最后才过滤显示；明确 `childOrders[parent]` 保存去重的基础身份 `occurrenceOf ?? id`，同一基础槽位内以 `occurrenceId ?? repeatInstance ?? id` 稳定展开，完成/隐藏不删除槽位，改 parent 按实际所属关系忽略/追加。

无需制作人补充决定。请原方案会话只按以上两项形成最小 R2，继续保留单一 `childOrders`、无 `created_at`/`ctime`、无全库迁移；R2 针对性复核通过前不要开始业务源码实施。详细依据与未验证边界见 `dev/20261130-arrange-child-order-solution-review.md`。

## 定向修订 R2｜GVKIT_CHILD_ORDER_SOLUTION_20261130_R2

本节只修正独立审核指出的唯一实质问题。除下述基础事项槽位、完成项过滤时序、重复事项展开及两条验证外，R1 的全部默认排序、UUIDv4 兼容、`ctime` 限制、全局/局部双重效果、手势、V2 提交、触点、保留项和验收边界原样冻结。

### 1. `childOrders` 精确定义为基础事项槽位

`childOrders[parent]` 的 value 保存该 parent 下去重后的**基础事项身份槽位顺序**：

```ts
childOrders: Record<string, string[]> // value slot = occurrenceOf ?? id
```

- 每个槽位一律使用 `occurrenceOf ?? id`。
- 同一基础事项在同一 parent entry 中最多出现一次；历史 occurrence 与当前重复实例不能各占一个槽位。
- V2 校验除原 R1 的 identity、数组和去重要求外，明确校验 value 是去重后的基础身份数组；不新增字段、迁移或 occurrence 级顺序结构。

### 2. 先建立完整槽位顺序，最后才过滤完成项可见性

Store 的 `directChildren(parentId, includeCompleted)` 必须按以下固定顺序处理：

1. 从该 parent 的**全部直接子项**出发，不受 `showCompletedChildren` / `includeCompleted` 影响。
2. 将每个 `ArrangeItem` 映射为基础槽位 `occurrenceOf ?? id`，去重后建立完整基础槽位集合。
3. 若存在 `childOrders[parentId]`，按覆盖顺序保留仍属该 parent 的基础槽位，忽略已移出/不存在的陈旧槽位，再把缺失的新建或移入基础槽位按 R1 默认规则追加末尾；若无覆盖，仍使用 R1 的 UUIDv7 默认顺序或非 UUIDv7 反向 `state.order` 兼容基线。
4. 按完整基础槽位顺序展开实际 `ArrangeItem`；同一基础事项的 occurrence 与当前实例继续使用 R1 已冻结的 `occurrenceId ?? repeatInstance ?? id` 稳定发生身份次序。
5. **展开完成后**才依据 `includeCompleted` 过滤已完成项。

因此，完成项即使当前隐藏，其基础槽位仍始终存在于完整顺序中；撤销完成只恢复可见性，不会被当作新缺失项追加末尾。

### 3. move / top / pin 一律操作基础槽位

- `moveChild(parentId, itemId, before?, after?)`：先把操作项和落点各自从当前 `ArrangeItem` 映射为 `occurrenceOf ?? id`，然后只移动基础槽位。完成 occurrence 仍沿用现有限制，不可作为拖动操作项；可见落点若属于重复事项，落点也是该基础槽位。
- `topChild(parentId, ids)`：先把所选项映射、去重为基础槽位，再按 R1 的局部 `topInOrder()` 语义置于第一可用槽；同一基础事项的多个投影绝不重复置顶。
- `togglePinChild(parentId, ids, value)`：先把项目映射、去重为基础槽位并物化完整顺序，再切换现有基础事项的 `pinned`；pin 保护的是该基础槽位。完成 occurrence 仍不可置顶或钉住。
- 上述动作仍按 R1 要求，把局部 `childOrders[parent]` 变化与现有全局 order intent 经同一次 Arrange V2 commit 提交；只纠正 ID 语义，不改变全局/局部可见效果。

### 4. 改上级的槽位规则

- 真实分组仍只看每个 `ArrangeItem.parent`，不从旧覆盖推断关系。
- 基础事项移出旧 parent 后，旧 entry 中的槽位读取时直接忽略；无需主动清理或迁移。
- 基础事项移入新 parent 后，若新 entry 尚无该基础槽位，则按 R1 缺失项规则追加末尾。
- 同一重复事项的 occurrence 与当前实例随真实 parent 归组，不允许旧 parent 的陈旧槽位把它拉回或制造第二槽位。

### 5. 新增两条确定性验证

在 R1 最小验证第 8 项下明确补充：

11. **隐藏完成项撤销复位**：完整槽位初始为 A、B、C；B 完成且 `showCompletedChildren=false` 时屏幕只见 A、C。此时拖动 C 到 A 前并保存，完整覆盖应为 C、B、A，而不是只保存 C、A。随后撤销 B 完成，显示必须为 C、B、A；B 不得因曾隐藏而作为缺失新项追加末尾。
12. **重复事项单槽稳定展开**：重复子事项 R 连续完成产生 occurrence R1、R2，并同时存在当前实例 R 时，`childOrders[parent]` 始终只含一个基础槽位 `R`。渲染在该槽位内按稳定发生身份次序展开 R1、R2、当前 R；再次完成、隐藏/显示已完成或 reload 后，发生记录不得与当前实例分裂成多个槽位，也不得追加到其它兄弟末尾。

### R2 结论

R2 已精确收口 `childOrders` 的身份层级与可见性时序：持久化基础事项槽位，完整规范化后再过滤显示，所有局部排序动作映射到基础槽位，改上级只按真实 parent 忽略旧槽并向新 parent 追加缺失槽。无需制作人补充决定；其余 R1 决策全部保持不变，可交原独立审核者做一次针对性复核。

## 稳定基线修订 R3｜GVKIT_CHILD_ORDER_SOLUTION_20261130_R3

本节只补齐非 UUIDv7 兼容基线的一次性稳定落点；R1/R2 的其余决定全部保持不变。

对尚无 `childOrders[parentId]`、且完整基础槽位中含任一非 UUIDv7 身份的父项，左侧主列表第一次执行会改变该父项直接子项相对次序的手工 `move`、`top`、批量 top 或 pin 顺序动作时，必须在修改 `state.order` **之前**，以动作前快照按 R1 默认规则和 R2 完整基础槽位规则计算该父项的完整逻辑顺序，并一次性写入 `childOrders[parentId]`。该 entry 与本次全局 order intent 由同一次 Arrange V2 commit 提交；本次左侧主列表动作仍只改变全局顺序，不把动作后的 `state.order` 结果回灌到刚物化的局部顺序。

一次性 entry 存在后，该父项永不再从实时 `state.order` 重算基线；后续新建或移入的缺失基础槽位继续按 R1/R2 规则追加末尾，只有真实的子列表 move/top/pin 才能改写该 entry。若一次主列表动作同时影响多个父项，则仅分别物化其中满足上述条件且尚无 entry 的父项。全 UUIDv7 父项继续使用稳定的 UUIDv7 默认顺序，不为此写 entry；load、refresh 和纯读取不触发物化，不做全库迁移。

## R3 定向收口｜GVKIT_CHILD_ORDER_SOLUTION_20261130_R3

本节只最终明确以下两点；除此之外，R1/R2 及前述 R3 的全部决定保持不变。

1. **一次性兼容基线的最小确定触发。** 对完整基础槽位中含任一非 UUIDv7 或其他无可靠时间身份、且尚无 `childOrders[parentId]` entry 的父项，反向 `state.order` 只允许作为一次同步兼容输入。最小触发点是：左侧主列表某次手工 move/top/批量 top/pin 即将使该父项过滤后的直接子项基础槽位相对次序发生变化时，在任何 live `state.order` 修改之前，以动作前同步快照按 R1 默认规则及 R2 完整槽位规则算出完整基线，并在现有唯一 `childOrders` 字段中一次性物化该 parent entry；该 entry 与本次全局 order intent 同次 Arrange V2 commit。若动作不改变该父项过滤后的兄弟相对次序，则无需提前写 entry；一次动作涉及多个父项时逐父项作同一判断。entry 一经存在便不再从 live `state.order` 重算，后续新建或移入的缺失基础槽位只追加末尾，只有真实子列表 move/top/pin 才改写它。不做 load/refresh 写入、全库迁移，也不新增字段或系统。
2. **验证 11 的唯一正确期望。** 完整槽位初始为 A、B、C；B 完成并隐藏后屏幕为 A、C。将 C 移到 A 前时，沿冻结的 `moveInOrder()` 规则，完整覆盖及撤销 B 完成后的显示都必须是 **C、A、B**。B 在整个过程中始终保留为完整槽位；未被移动的 A、B 相对顺序保持不变，B 不是撤销时作为缺失项追加。R2 验证 11 中的 C、B、A 期望仅由本条纠正，其余验证与算法不变。

## Pin/unpin 基线修订 R4｜GVKIT_CHILD_ORDER_SOLUTION_20261130_R4

本节只修正 R3 的物化触发条件；R1–R3 其余规则全部保持不变。对完整基础槽位中含任一非 UUIDv7 或其他无可靠时间身份、且尚无 `childOrders[parentId]` entry 的父项，左侧主列表执行 pin 或 unpin 时，无论本次兄弟相对次序是否立即变化，都必须先以动作前同步快照按 R1/R2 规则计算并成功物化该父项的完整基线到现有 `childOrders[parentId]`，再应用原有 pin/unpin 流程。pin/unpin 是 R3“相对次序不变则不物化”的唯一例外，因为 pinned 槽位会影响后续 `pendingOrder()` 与新项插入位置；无需虚构全局 order intent。move/top/批量 top 仍沿用 R3 的窄判断；已有 entry 不重建，后续新建或移入基础槽位仍只追加末尾，不做全库迁移，也不新增字段或系统。

## 实施结果 R1｜GVKIT_CHILD_ORDER_IMPLEMENTATION_20261130_R1

### 基线与范围

- 在现有 `master`、HEAD `6ae4c241cdced224c492d32eb960a6b16345b966`、GVKit `0.7.20` 上完成；未创建 branch、worktree 或 candidate。
- 严格实现冻结的 R1–R4，只处理子事项默认顺序、父项级手工顺序、拖动、置顶、钉住、非 UUIDv7 兼容和钉钉读取顺序；未新增设置、迁移、`created_at`、`FileStats.ctime`、通用时间/排序系统或说明 UI。
- 保留并接续开工时工作树已有的正确实现字节；并发写入者解除后只在最新字节上补齐 View 手势、作用域与反馈，没有回退或重建既有成果。

### 实际修改文件

1. `src/arrangeCore.ts`：`ArrangeState` 与默认状态增加唯一窄字段 `childOrders: Record<string, string[]>`。
2. `src/arrangeV2.ts`：为 `childOrders` 增加父 identity、子 identity 数组及去重校验，继续复用现有 V2 field commit / conflict 机制。
3. `src/arrangeConflictView.ts`：增加“子事项顺序”字段名称和父项数/槽位数摘要。
4. `src/arrangeStore.ts`：实现 Store 唯一直接子项顺序、完整基础槽位规范化、occurrence 展开、局部 move/top/pin、R3/R4 动作前兼容基线物化及批量 parent scope。
5. `src/arrangeView.ts`：委托 Store 读取顺序；恢复 current/parent 两个 DetailPane 的同级拖动；手机 current pane 长按预览后移动转拖动；parent pane 不扩张多选且不新增侧滑；子项 top/pin 与批量操作传入准确 parent scope，并恢复普通短标签和可感反馈。
6. `src/dingtalkSheet.ts`：移除独立 UUID 版本排序，保留原件过滤与两层结构，复用 Store 的唯一直接子项顺序。

### 关键语义读回

- `childOrders[parent]` 只保存去重基础身份槽位 `occurrenceOf ?? id`。Store 始终从全部直接子项建立完整槽位，先按覆盖或默认规则排序，再按 `occurrenceId ?? repeatInstance ?? id` 展开发生记录，最后才过滤完成项可见性。
- 全 UUIDv7 且无覆盖时按 UUIDv7 升序；混合或无可靠时间身份且无覆盖时仅以同步 `state.order` 的反向同父子序列作兼容输入，不读取本地文件 ctime。已有覆盖保留仍属该 parent 的槽位，陈旧槽位读取时忽略，新建或移入槽位追加末尾。
- 子列表 `moveChild` / `topChild` 先物化完整基础槽位，局部变化与原全局 order intent 经同一次 V2 commit 保存；隐藏 B 的 A、B、C 场景中，把 C 移到 A 前得到 `C、A、B`。重复事项的 occurrence 与当前实例始终共用一个基础槽位。
- 左侧主列表 move/top/批量 top 只有在动作会改变混合身份父项的兄弟兼容顺序时，才以动作前快照物化该父项；左侧 pin/unpin 按 R4 无条件在 Markdown pin 变化前成功物化符合条件的父项。已有 entry 不重建。
- 子项 pin 继续写原 `pinned` 字段；第一次局部 pin/unpin 先保存完整父项槽位。当前高亮即时刷新，后续新增、拖动和置顶继续由原 `moveInOrder()` / `topInOrder()` 的 pinned 槽位语义保护。
- current pane 与 parent pane 的拖动目标都只允许本容器同父兄弟；排序不改 `parent`。parent pane 不加入多选或新增侧滑；手机 current pane 保留长按松手多选，长按后移动改为拖动。
- View 和钉钉表格不再各自维护 UUID 比较器；两者统一读取 `ArrangeStore.directChildren()`。左侧主列表自身仍沿原全局顺序、拖动、置顶、钉住语义运行。

### 允许的检查结果

- `npx tsc --noEmit --skipLibCheck`：PASS。首次检查发现 `Array.every(isUuidV7)` 的严格类型收窄问题，改为等价显式布尔回调后通过，运行语义未改变。
- `git diff --check`：PASS。
- 聚焦静态核对：旧 View/DingTalk UUID 版本比较器和“子事项顺序不变”反馈已移除；R1–R4 的完整槽位、`C、A、B`、重复单槽、move/top 窄物化、pin/unpin 动作前无条件物化、两个 pane scoped drag、批量 scope 及钉钉唯一读取入口均已逐项对照实际差异。

### 未验证边界与交接

- 按唯一制作者任务约束，未运行测试套件、大规模回归、浏览器 QA、生产构建或真实外部写入验证。
- 桌面/手机真实手势、跨设备同步、冲突确认、钉钉真实发布顺序和物理设备体验仍未验证；本轮静态实现与检查不能替代这些验证。
- 未升版本，未 Git commit/push，未发布 Release，未做匿名资产检查，未写 Vault。下一步仅应交未参与制作的独立代码审核；本实施记录不代表代码审核、构建、发布或制作人验收通过。

## F1 定向修正｜GVKIT_CHILD_ORDER_IMPLEMENTATION_20261130_F1

### 修正范围

- 根据独立代码审核 R1 的两项 `NEEDS_CORRECTION`，本轮仅修改 `src/arrangeStore.ts`，未改动其他五个已保存源码文件。
- 沿用既有 `childOrders` 与基础槽位 helper，未新增字段、迁移、通用排序系统或 load/refresh 普遍写入。

### 实际修正

1. 普通与重复事项的完成/撤销在任何 Markdown 完成状态变化前，先按动作前完整基础槽位持久化该基础事项涉及的尚无 entry 混合/非 UUIDv7 parent；同一重复基础事项在多个真实 parent 中的 occurrence 也一并按当前分组固定。如基线提交或读回未生效，完成动作在修改事项前停止。
2. 每日 rollover 在把昨日未完成目标插回全局最前之前，先为其符合条件的 parent 固定完整兼容基线；特别提醒自动 top 先计算动作后 order，再沿用 R3 窄范围前后比较 helper，只固定本次会被自动重排改写的兼容 parent。原有 move/top/批量 top 窄触发与 pin/unpin R4 无条件例外保持不变。
3. 旧 `gvkit:arrange:last-valid:v1:*` 恢复快照读取时先与 `defaultArrangeState()` 合并；仅在原快照缺失 `childOrders` 时归一为 `{}`。若快照显式带有 `childOrders`，则继续使用现有 V2 `validSetting` 结构校验，无效值不会被默认值掩盖。

### 允许检查与边界

- `npx tsc --noEmit --skipLibCheck`：PASS（退出码 0）。
- `git diff --check`：PASS（退出码 0）。
- 本轮最终 `src/arrangeStore.ts` SHA-256：`9345f9c1e6c8ba18d096c2c3b65d8ba198a776f5e25c3342f14256f679ab39df`。
- 外部交互验收等级仅为 `static`：未运行测试套件、构建、浏览器/Obsidian QA 或真实外部写入，未升版本，未执行 Git/Release/Vault 操作。

## 0.7.21 正式发行

- 独立定向复核 R2 结论为 PASS；审核记录：`dev/20261130-arrange-child-order-code-review-r2.md`，SHA-256 `40b95146bfbc40b2d3fae2b61d2578121a07a76fcd630a10c0f57987fa1b3f46`。
- 项目级提交 `1b3ec4dd20fe5070066087dd780efdb46d5edeaf`，版本与标签 `0.7.21`；公开 `master`、标签和 Release 的目标提交一致，仓库保持 public。
- `npm run build` 通过。发布增量未新增完整 HTTP(S) 地址、令牌、密码或 secret 字样；生产包仅保留项目既有公开 GitHub、钉钉文档与已准入 Grealm 公共地址/通用接口结构。
- 正式 Release：<https://github.com/guozeus/gvkit/releases/tag/0.7.21>，`draft=false`、`prerelease=false`，仅含 `main.js`、`manifest.json`、`styles.css`。
- 三件资产匿名下载成功并与本次生产构建逐字节一致：`main.js` SHA-256 `638d79929619518660243408eee3dfbd7cff73c07c61bf5edff992f2e1267d51`；`manifest.json` `45f0664733405d9fd7c371c55edb374e35f8d245e70ba27ffb4a372c159966fe`；`styles.css` `0c7560c7ba88daf0fabe35395873882e2afb093b99629c06078822fd63d5dcc9`。
- 当前验证等级：`static + independent_code_review + production_build + public_release_readback`。桌面/手机真实拖动、钉住、置顶、跨设备同步及钉钉发布顺序仍由制作人通过 BRAT 更新后体验；提交与发布不等于制作人验收。
