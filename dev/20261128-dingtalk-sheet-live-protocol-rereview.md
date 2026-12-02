# 2026-11-28 钉钉表格正式返回协议修正版独立复审

## 裁决

**FAIL（继续阻断提交、部署与正式写重试）。**

冻结修正版已消除原报告的 5 个直接复现，并保持正式精确 fixture、写计划及既有测试通过；但 fresh 相邻反例发现 3 项新的协议/绑定状态缺口。其中一项会在本地已经认可 plain 三行示例并完成首次写之后，稳定拒绝同一页面的结算，使绑定永久停在 pending。

本轮未修改 collab-board 或 GVKit 业务代码，未提交、部署、创建正式绑定、调用正式钉钉、修改 Vault 或发送通知。

## 冻结身份

- collab-board：`HEAD=28f172ba5bcd7ee6bc01edee46e11a23aeaaf54b`。
- tracked diff：仅 `sheet_axls.py`、`tests/test_sheet_sync.py`，315 insertions / 21 deletions。
- diff SHA-256：`3f8bff5711b7b7dd8ae5c004efdba465ad744411c42c05f092810224450dc2f3`。
- GVKit：`HEAD=c0a1ecdc3d10770c58e6830b4102fed778ba761c`，tracked diff 为空。
- 上轮 FAIL 报告：`dev/20261128-dingtalk-sheet-live-protocol-review.md`，SHA-256 `c4a3adbdf0516848aafc3c4e5849bed56b636f7639a6ff9217ee712871b88d7c`。

## 原 4 项修正复核

原 5 个直接变体现均返回 `False`：

- `totalCount=0` + `floatCharts:[{"id":"real-chart"}]`；
- `nonEmptyRange` 与 0-based `lastNonEmpty*` 冲突；
- `nonEmptyRange.range/lastCell` 与末行末列冲突；
- `filter:null` + 非空 `criteria`；
- 已绑定 `start=4` 同时丢失冻结与条件格式。

新增测试还覆盖了真实对象、列表缺失、同义字段冲突、范围字段缺失、冻结/规则分别变化及同时消失。正式只读精确 fixture 继续通过；`sheetId` 冲突、条件规则范围变化和第二条规则继续被拒绝。

## 新实质 findings

### P1：正式当前列表缺少 `totalCount` 仍被当作合法空结构

位置：`/root/collab-board/sheet_axls.py:162-175`。

`_empty_collection()` 只在 `totalCount` 已存在时要求当前列表键存在，却没有反向要求当前正式键出现时必须同时存在 `totalCount=0`。以下未经核实的“半套正式返回”均被完整 `observe()` 接受：

```text
{"floatCharts": []}
{"floatImages": []}
{"pivotTables": [{"rows": null, "columns": null}]}
```

前两者尤其明确：旧 mock 键分别是 `charts`、`images`，`floatCharts`、`floatImages` 是本次正式形态的当前键，缺失 `totalCount` 不能解释成旧 mock。第三个是仅在正式返回中核实过的透视表空占位，同样在缺少正式计数时被接受。

这不满足“`totalCount` / 列表 / 对象同义字段缺失或冲突继续拒绝”。所需修正是区分精确 legacy 与精确 live 形态：legacy 只接受旧键空列表；live 必须同时具备 `totalCount=0` 和对应当前列表的精确空形态。为上述 3 个缺计数变体增加直接反例。

### P1：缺失 `nonEmptyRange` 的 live 返回会被误走旧 mock 分支

位置：`/root/collab-board/sheet_axls.py:194-217`、`:391-392`。

`_extent()` 只要没有 `nonEmptyRange` 键，就把顶层 `lastNonEmptyRow/Column` 原值当成旧 mock 的 1-based 末行末列；它没有任何上下文证明这真是旧 mock。独立反例保留同一套明确 live 返回（`criteria:{}`、`totalCount=0`、当前浮动列表），仅让 `get_sheet` 缺失 `nonEmptyRange`，并设置：

```text
lastNonEmptyRow=5, lastNonEmptyColumn=5
```

在正式 0-based 语义中这代表最后非空单元格 F6，超出了预期 E5；当前代码却把它解释成旧 mock 的 E5，并让 `observe(start=4)` 返回 `True`。这正是“旧 mock 兼容不得把正式非空/非零结构误判为空或期望范围”的相邻失败。

所需修正：legacy extent 只能在整个响应组合也被证明为精确 legacy 形态时使用；一旦其他工具返回本次 live 当前形态，`nonEmptyRange` 缺失必须 fail closed。补一个“live 伴随字段 + 缺 nonEmptyRange + 0-based 额外行列”的完整反例。

### P1：plain 三行示例会先获准写入，再因 `start=4` 永久无法结算

位置：`/root/collab-board/sheet_axls.py:313-316`、`:322-390`；绑定流 `/root/collab-board/sheet_sync.py:200-210`、`:232-247`。

新规则把 `start=4` 直接等同于 `approved_seed`，但首次准入仍接受 `presentation=plain` 的精确三行示例，并设置 `seed_rows=3`。独立生产路径 mock 的状态序列为：

```text
首次 plain 三行示例：observe(mark=None, start=1) == True，推导 start=4
首次写后同一 plain presentation：observe(mark=<mark>, start=4) == False
```

因此系统会先执行 `table_put` 与格式写，然后在 `reconcile()` 中拒绝同一目标；后续 pending 重试仍以持久化的 `start=4` 观察，永远不能结算。旧 `start=4` plain 绑定也会遇到同一永久 `target_changed`。现有集成测试使用自定义 `Page.observe()`，没有运行 `OfficialSession` 的 presentation 判断，所以 30/30 PASS 未捕获该矛盾。

必须在写前使身份一致，而不是写后卡住。可选的最小正确方向只有两类：

- 若当前意图只允许已核实正式 seed，则首次观察直接拒绝 plain 三行示例，不产生任何写；或
- 显式持久化被准入的 presentation 身份，并在后续按该身份检查，不能仅凭 `start` 猜测；同时必须保持 approved seed 降级为 plain 时 fail closed。

补直接状态序列测试，并覆盖现有/旧绑定 `start=1 plain`、`start=4 approved_seed`、`start=4 plain` 的明确迁移或拒绝语义。

## 写集与正确路径

- 正式精确 live fixture 的首次观察与 `start=4` 写后观察均通过。
- 首次计划仍为 `table_put → set_cell_range → update_dimension`（容量不足时前置 `add_dimension` 独立批次）；不创建、更新或删除冻结/条件格式。
- `table_put.startCell=A4`，示例 A1:C3 不在写集合；受管区为 A:E，C/D checkbox，E 隐藏技术列。
- 获准 approved seed 路径中，pending 保存 `start=4`，确认结算后 `state.start=4`；后续观察继续要求精确冻结和规则，不存在原先的 presentation 降级 fail-open。
- plain 空白页从第 1 行接管的既有路径仍可观察；本次 finding 是 plain **三行示例**在首次/写后使用了互相矛盾的身份。
- 根据同轮既有 `production_readonly` 事实，正式数据库当时 `sheet_bindings=0`，所以没有已知真实旧绑定需要迁移；但候选自身仍可新建上述永久 pending，不能据此放行。

## 验证证据

- collab-board 全套：**30/30 PASS**。
- 新增及相邻协议聚焦：**3/3 PASS**。
- GVKit 指定 7 文件：**108/108 PASS**。
- GVKit `npm run build`：**PASS**。
- collab-board Python AST、`node --check static/app.js`、两仓 `git diff --check`：**PASS**。
- 原 5 个 fail-open：**5/5 已拒绝**。
- fresh 相邻 mock：缺 `totalCount` 的 3 个当前形态均错误通过；缺 `nonEmptyRange` 的 live 0-based 额外范围错误通过；plain 三行示例首次通过但写后拒绝。

测试全绿不能覆盖以上 findings，因为新增测试没有包含当前键缺计数、live/legacy extent 语义混用，也没有让同一个 plain 三行示例真实走完 `OfficialSession` 的首次观察与写后结算。

## 验证边界

- `external_tool_interaction_gate=NOT_REQUIRED`：仅本地源码、内存 mock、测试、构建和工程文档；无凭据、无正式 API 或外部副作用。
- 已验证：`static`、`mock`、`production_bytes_mock_api`。
- 继承的只读事实：目标正式页签此前达到 `production_readonly`；本轮没有重复访问。
- 未验证：修正后的 `production_readonly`、`live_single_turn`、客户端离线后的 `live_multi_turn`、`physical_device_user`。
- 本次不能证明正式页签已写入、绑定已结算、自动同步在线可用或真机体验通过。

## 收口要求

修复以上 3 项、补直接反例、重新冻结并 fresh 复审 PASS 前，不得提交、部署、创建绑定或重试正式写。修正不得改变示例 A1:C3、受管 A:E 起始行、C/D/E 语义或已证正确的 approved seed 写计划。
