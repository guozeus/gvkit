# GVKit 子事项顺序交互修复｜独立方案审核 R1

任务标记：`GVKIT_CHILD_ORDER_SOLUTION_REVIEW_20261130_R1`

## 审核结论

**NEEDS_CORRECTION**

本结论仅代表方案层静态审核。所审方案为 `/root/gvkit/dev/20261130-arrange-child-order-followup.md` 中“精炼实施方案 R1”，审核前文件 SHA-256 为 `25407cfa3cba3a0abfa5943ad4fb61c156289af740d632e382e8fb04b3bc2ffd`，与冻结基线一致。

父项级 `childOrders` 是同时保留“默认创建顺序”和“用户手工顺序”的必要且足够窄的数据方向；不新增 `created_at`、不使用本地 `FileStats.ctime`、不迁移全库也正确。方案的两个详情 pane 拖动、局部 top/pin 同时保留全局语义、现有 pin 槽位算法复用、V2 同次提交及钉钉发布读取统一入口，均没有发现架构性阻断。

但 R1 仍有以下两个会真实违反本轮意图的正确性缺口，不能直接进入实施。

## 实质缺口

### 1. 实时 `state.order` 的反向子序列不是稳定兼容基线

R1 规定：含 UUIDv4/非 UUIDv7 的父项在没有 `childOrders` 覆盖时，每次从同步的 `state.order` 过滤同父子项并反向，且左侧主列表拖动只改全局顺序、不生成局部覆盖。

这两个规则组合后会直接让左侧主列表手工排序改写子列表默认顺序。当前 `ArrangeStore.move()`、`top()` 和批量 top 都会修改并提交全局 `state.order`；`pendingOrder()` 还会按 pinned 槽位补入新项。举例：全局新项置前顺序为 `[B, A]` 时，反向得到子列表 `[A, B]`；用户仅在左侧把 A 移到 B 前，全局变成 `[A, B]`，R1 又会把子列表重算为 `[B, A]`。用户没有在子列表做任何手工调整，默认创建顺序却被左侧排序反转。

这不是假设性风险，而是现有调用链的必然结果，违反以下冻结目标：默认子顺序独立保持早到晚、左侧主列表原语义不影响子列表、兼容结果稳定。钉住槽位参与 `pendingOrder()` 时，简单反向也不能保证后来新建项一定处在子列表末尾。

最小修正：反向 `state.order` 最多只能作为某个受影响父项的**一次性兼容输入**，不能在每次读取时继续充当默认排序源。R2 必须给出父项级稳定落点：例如仅对含无时间身份的父项按需物化一次同步基线到现有 `childOrders`，以后左侧全局 move/top/pin 不再重算该父项，新建或移入身份只追加末尾。无需全库迁移、额外设置或新系统，但必须保证在父项尚无覆盖时，左侧主列表操作也不能改变其子列表顺序。

### 2. “按当前屏幕顺序物化”无法保留隐藏完成项和重复事项身份

R1 一面承诺完成/隐藏不删除覆盖身份、撤销完成回到原位置、重复历史稳定展开；另一面又规定首次 move/top/pin 按“当前屏幕顺序”物化。当前 `state.order` 只保留未完成项，`pendingOrder()` 会移除完成 ID；当 `showCompletedChildren=false` 时，屏幕列表也不含完成项。因此首次操作若直接复制可见行，隐藏完成项不会进入 `childOrders`。以后重新显示或撤销完成时，它只能作为未列入身份按默认规则追加/重算，不能回到原位置。

重复事项还会同时出现多个 occurrence 行，它们共享基础身份 `occurrenceOf`，而 R1 的 `childOrders` 又要求每个 value 数组身份唯一。若实现者存 occurrence 行 ID，完成一次重复事项就会产生新的易变行身份；若只存基础身份，则必须明确如何在一个基础槽位内展开多个 occurrence。当前方案只写“基础身份及发生身份稳定展开”，没有把覆盖表示与操作算法闭合。

最小修正：首次物化必须先构造**包含隐藏/完成行的完整逻辑兄弟顺序**，再应用可见行的拖动/top/pin，最后才按 `showCompletedChildren` 过滤展示；不能从可见 DOM/屏幕列表直接生成覆盖。`childOrders[parent]` 应明确保存去重后的基础身份 `occurrenceOf ?? id`，同一基础槽位内再用 `occurrenceId ?? repeatInstance ?? id` 稳定展开；完成、隐藏和重复发生不删除基础槽位。改 parent 时源父项忽略不再属于它的基础身份，目标父项把新移入身份追加末尾，下一次真实局部排序再只规范化对应 entry。

## 已通过的方案方向

- 父项级单一 `childOrders: Record<string, string[]>` 比新增事项字段、全库迁移或通用排序系统更小，必要性成立。
- `ArrangeV2Store.commit(changes, order)` 已支持在同一个 V2 operation 中同时提交 `childOrders` 变更与全局 order intent；move/top 不需要拆成两次配置提交。
- 复用 `moveInOrder()` / `topInOrder()` 保护其它 pinned 槽位可行；子项 pin 先稳定物化父项完整顺序、再沿现有 Markdown pin 写入与批量读回流程执行，没有必要新增 `child_pinned`。
- current pane 与 parent pane 都有准确容器和 `RowSource`，可以限定同容器兄弟落点；手机 current pane 的长按多选转拖动、parent pane 只拖动不扩张多选，方案语义可实现。
- 钉钉发布当前在保存绑定时由 `rows()` 生成并写入 order。它可以在保留“只取原件/过滤 occurrence”的前提下，复用 Store 的基础身份顺序后再映射两层行，不需要改协议或同步时序。
- 同一 parent 批量 top/pin、主列表批量不写局部覆盖、改 parent 后按所属关系读取，均可在上述稳定基线和基础身份模型补齐后实现。

## 未决问题与必要下一步

无需制作人补充业务决定。原方案会话只需按上述两项做最小 R2 修订：

1. 把非 UUIDv7 的 live `state.order` 反向读取改成父项级一次性稳定兼容基线，明确其最小物化时机；
2. 明确完整兄弟顺序先于可见性过滤，并闭合基础身份、occurrence 展开、完成/撤销及改 parent 的表示与操作规则。

R2 仍应保持一个 `childOrders` 字段、不引入 `created_at`/`ctime`、不做全库迁移；修订后再做针对性方案复核，通过前不应开始业务源码实施。

## 未验证边界

本轮严格只读审查现行源码、历史提交和冻结方案；未运行测试、构建、浏览器/设备 QA，未修改业务源码、Vault、Git、版本或 Release。桌面/手机真实手势、跨设备同步和发行后体验仍属于实施及制作人实机验收边界。

## R2 定向复核｜GVKIT_CHILD_ORDER_SOLUTION_R2_REVIEW_20261130

**结论：NEEDS_CORRECTION（仅 R2 定向范围）。**

复核对象为 R2 作者在整文件 SHA-256 `894fa13bb3edb7fea0c6b74f09d3b4fd2073abc3899662930a1a7c21127f7a71` 时读回的“定向修订 R2”段。当前 followup 整文件因并发写入 R1 审核文字变为 `9446288dd29779ec46ab58286e7f8ad63e741b7a15630931cdc457b40254f217`，但目标 R2 段内容未变。本复核不重开其他 R1 判断。

R2 已正确补齐基础身份 `occurrenceOf ?? id` 单槽、完整兄弟集合先于完成项过滤、move/top/pin 映射基础槽位、按真实 parent 忽略/追加槽位，以及重复 occurrence 单槽展开。

唯一剩余问题是验证 11 的确定结果与冻结算法矛盾：完整顺序 A、B、C 中隐藏 B 后，将 C 移到 A 前，沿 R1 继续复用的 `moveInOrder()` 应得到 **C、A、B**，因为未被移动的 A、B 必须保持相对顺序；R2 写成 **C、B、A** 会无故颠倒 A、B。最小修正是把验证 11 的完整覆盖及撤销后显示改为 C、A、B，并明确 B 始终存在于完整槽位、不是撤销时作为缺失项追加。若确实要求隐藏 B 固定绝对索引，则必须另行写明不同于 `moveInOrder()` 的合并算法，但这会改变已冻结规则，非首选。

除该验证期望与算法不一致外，本次目标 R2 修订通过。未运行测试或构建，未修改业务源码、Vault、Git、版本或 Release。

## R2/R3 定向复核｜GVKIT_CHILD_ORDER_SOLUTION_REVIEW_20261130_R2R3

**结论：NEEDS_CORRECTION（仅 R2/R3 定向范围）。**

复核对象为 `/root/gvkit/dev/20261130-arrange-child-order-followup.md` 整文件 SHA-256 `72164a64a36574dc68883224aafe55f9c9e96a9429f6ce2ac88e4e2ba87a65ec` 中的 R2/R3 新增段。

R2 已正确闭合 `childOrders[parent]` 的基础身份单槽、完整兄弟集合先于完成项过滤、occurrence 在基础槽内稳定展开及改 parent 规则；R3 也已把验证 11 的唯一正确结果修正为 `C、A、B`，保持未移动的 A、B 相对顺序。这两部分通过。

唯一剩余实质缺口是 R3 将一次性物化限定为“本次手工 move/top/批量 top/pin 会立即改变同父兄弟相对次序”。左侧主列表 pin 通常只改事项 `pinned`，当下不改变 `state.order`，因此按 R3 明文会跳过物化；但 pin 会改变随后 `pendingOrder()` / 新项插入的固定槽位。最小反例：混合/无时间父项尚无 entry，A 位于全局首槽并在左侧被 pin；本次次序不变，R3 不物化。随后新建 N 时 A 的 pinned 槽被保留，live 全局顺序可成为 `[A, N]`，反向 fallback 得到 `[N, A]`，新项 N 反而出现在子列表最前，违反“新项在末尾”和稳定基线要求。

最小修正：对含非 UUIDv7/无可靠时间身份且尚无 entry 的父项，**左侧主列表 pin 必须在切换 `pinned` 前无条件物化动作前完整基线**，不能以“本次相对顺序未变”跳过。move/top/批量 top 仍可按是否会立即改变同父兄弟次序作窄判断；pin 不需要虚构不存在的全局 order intent，沿现有 Markdown pin 流程前先提交该 parent 的 `childOrders` 即可。除此之外未发现新的实质缺口。

无需制作人补充决定。修正上述唯一触发条件后可再做一次极短定向复核。未重新研究其它范围，未运行测试或构建，未修改方案正文、业务源码、Vault、Git、版本或 Release。

## R3 最终复核｜GVKIT_CHILD_ORDER_SOLUTION_REVIEW_20261130_R3_FINAL

**结论：PASS。**

### 所审冻结范围

本次只复核 `/root/gvkit/dev/20261130-arrange-child-order-followup.md` 整文件 SHA-256 `bc528f2cbbd7b632507c36f9043ef3e15a249bae1c546e8f795d56989f77449a` 中 R1、R2、“稳定基线修订 R3”、“R3 定向收口”及其唯一 pin/unpin 触发收口 R4 的合并最终语义，并对照本文件此前两个阻断、验证 11 矛盾和事项 1 成功标准。R4 只补上 R3 已指出的唯一遗漏，不改变其它冻结规则。已通过的 DetailPane 手势范围、局部 top/pin 双重效果、V2 字段方向、钉钉读取统一入口及其它范围不重开。

### 关键依据

- 第二个原始阻断已经消除：R2 明确 `childOrders[parent]` 只保存去重的基础身份槽位 `occurrenceOf ?? id`，从全部直接子项建立完整槽位、展开 occurrence 后才过滤完成项可见性；完成/隐藏不删槽，改 parent 按真实所属忽略旧槽并向新 parent 追加缺失槽。因此隐藏完成项和重复事项不会因首次局部操作丢失或分裂。
- 验证 11 矛盾已经消除：R3 定向收口把结果唯一纠正为 `C、A、B`，符合冻结的 `moveInOrder()` 规则并保持未移动的 A、B 相对顺序；B 始终在完整槽位中，不是撤销完成时才追加。
- 第一个原始阻断已经消除：R3 规定 move/top/批量 top 在实际改写同父兄弟相对次序前，以动作前快照一次性物化混合/无时间父项；R4 又明确把左侧 pin/unpin 设为唯一无条件例外，在切换 `pinned` 前先成功物化动作前完整基线，不因本次顺序表面未变而跳过。entry 存在后不再从 live `state.order` 重算，新建或移入缺失槽位只追加末尾。因此现行 `pendingOrder()` 的 pinned 固定槽和后续新项插入不再能把反向 fallback 改成“新项在前”。move/top/批量 top 仍保持窄触发，pin/unpin 不伪造全局 order intent，闭环且没有引入额外系统。
- 合并方案现在同时满足默认可靠创建顺序、新项默认最下方、用户局部手调持久覆盖、子列表拖动/置顶/钉住真实效果、左侧原全局语义不回灌子顺序，以及 UUIDv4/无可靠时间身份的稳定兼容；没有发现仍会违反本事项成功标准的方案级缺口。

### 未决问题与必要下一步

未决方案问题：**无。** 无需制作人补充业务决定，也无需继续修订方案。下一步可按该冻结方案交唯一制作者实施，再由未参与制作的审核者核对实际代码是否完整落实：动作前基线物化、完整基础槽位后过滤、验证 11 的 `C、A、B`、重复事项单槽，以及局部/全局双重语义。不得把本次方案 PASS 误称为代码、构建或实机验收通过。

### 未验证边界

本结论是方案层静态复核；按任务约束未运行测试、构建、浏览器或设备 QA，未验证实施代码、桌面/手机真实手势、跨设备同步或正式发行体验。除本审核文档外，未修改业务源码、Vault、Git、版本或 Release。

## R4 最终定向复核｜GVKIT_CHILD_ORDER_SOLUTION_REVIEW_20261130_R4

**结论：PASS（仅方案层）。**

复核对象为 `/root/gvkit/dev/20261130-arrange-child-order-followup.md` 整文件 SHA-256 `bc528f2cbbd7b632507c36f9043ef3e15a249bae1c546e8f795d56989f77449a` 中的 R4 尾段及此前 R1–R3 冻结语义。

R4 已准确闭合唯一剩余缺口：对含非 UUIDv7/无可靠时间基础身份且尚无 `childOrders[parentId]` entry 的父项，左侧主列表 pin 或 unpin 无论当下是否立即改变兄弟相对次序，都先以动作前同步快照成功物化完整基线，再执行原 pin/unpin 流程。这样 pinned 槽位不会再通过后续 `pendingOrder()` / 新项插入污染 live 反向 fallback；已有 entry 不重建，新建/移入槽位仍追加末尾，也不虚构全局 order intent。

该修订保持 R1–R3 其余规则不变：基础身份单槽、完整兄弟集合先于完成项过滤、occurrence 槽内展开、验证 11 的 `C、A、B`、move/top/批量 top 的窄触发及两个 pane 的动作语义均未被改写。未发现新的实质正确性缺口，可进入实施。

本结论不代表代码或实机验收通过。未重新研究其它范围，未运行测试或构建，未修改方案正文、业务源码、Vault、Git、版本或 Release。
