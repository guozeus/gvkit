# 2026-11-28 钉钉表格正式返回协议兼容独立复审

## 裁决

**FAIL（阻断提交、部署与正式写重试）。**

冻结候选已经兼容本次正式只读观察到的正常返回，并且现有测试、构建与静态检查全部通过；但 4 个独立 mock 反例证明 `OfficialSession.observe()` 仍会把矛盾或非空的正式结构判断为安全。它不满足“仅精确兼容已核实设计案例，任何不同冻结、变化条件格式、筛选、非零浮动结构、冲突或未知形态继续 fail closed”的本轮成功标准。

本轮只读审核业务代码；没有修改 `/root/collab-board` 或 GVKit 业务代码，没有提交、部署、创建绑定、调用正式钉钉写、修改 Vault 或发送钉钉通知。

## 冻结身份

- collab-board：`HEAD=28f172ba5bcd7ee6bc01edee46e11a23aeaaf54b`。
- 审核 diff：仅 `sheet_axls.py`、`tests/test_sheet_sync.py`，140+95 insertions / 18 deletions。
- 审核 diff SHA-256：`6464f73cf577777f7415d66963e16bfac521e735f860cd2f622b9263e4a1a5b2`。
- GVKit：`HEAD=c0a1ecdc3d10770c58e6830b4102fed778ba761c`，tracked diff 为空。
- 权威目标页签仍仅为「设计案」`kgqie6hm`；本轮未读取或写入正式页签。

## 实质 findings

### P1：`totalCount=0` 会无条件掩盖列表中的真实浮动对象

位置：`/root/collab-board/sheet_axls.py:151-158`、`:279-283`。

`_empty_collection()` 只要发现整数 `totalCount`，便直接返回 `count == 0`，不再核对 `floatCharts`、`floatImages` 或 `pivotTables`。因此以下非空结构会被 `observe()` 接受：

```text
{"totalCount": 0, "floatCharts": [{"id": "real-chart"}]}
```

独立生产路径 mock 的结果为 `True`。同一逻辑也会接受 `totalCount=0` 但当前列表键完全缺失的未知形态。获准兼容的是正式返回里的已核实“空占位”，不是任意非空对象；当前行为会把真实浮动结构或矛盾回执误判为空，直接违反本轮 fail-closed 边界。

所需修正：在 `totalCount=0` 时仍必须精确验证对应当前列表键及已核实的空占位语义；缺失列表、可识别的真实对象、非空字段或计数/列表矛盾均拒绝。为图表、图片、透视表分别加入直接反例。

### P1：`nonEmptyRange` 会掩盖相互冲突的范围事实

位置：`/root/collab-board/sheet_axls.py:176-190`、`:298-308`、`:363-365`。

`_extent()` 在出现 `nonEmptyRange` 后只读取 `lastRow` 和 `lastColumn`，忽略同一对象中的 `range`、`lastCell`，也不核对同时返回的 0-based `lastNonEmptyRow/Column`。独立反例均被 `observe()` 接受：

- `nonEmptyRange.lastRow/lastColumn = 5/E`，但 `lastNonEmptyRow/Column = 99/25`；
- `nonEmptyRange.lastRow/lastColumn = 5/E`，但 `range/lastCell = A1:Z100/Z100`。

这会把明确报告了额外非空行列的页面判断成精确受管范围，违反“官方结构归一化不能把非空结构误判为空”和“冲突/未知形态 fail closed”。

所需修正：正式形态必须验证 `range`、`lastCell`、1-based 末行末列和同时存在的 0-based 字段相互一致；只有整个正式 `nonEmptyRange` 块缺失时，才进入已知旧 mock 兼容分支。补齐冲突、缺字段及额外非空行列的反例。

### P1：已接管的 `start=4` 页签可在冻结与条件格式同时消失后继续同步

位置：`/root/collab-board/sheet_axls.py:134-142`、`:286-290`。

当前判断只拒绝“`approved_seed` 但 `start != 4`”，却没有反向要求“已接管的 `start=4` 必须仍是 `approved_seed`”。独立反例从一个正常 `start=4` 绑定状态出发，把 `frozenRowCount` 改为 0、条件格式改为空列表，其余受管数据保持不变；`observe()` 返回 `True`。

这意味着首次结算后，只要首行冻结和唯一条件格式一起被删除，页面会退化成 `plain` 并继续被后台写入。它违反“精确保留已核实冻结和唯一条件格式；任何变化继续 fail closed”。

所需修正：受管起始行为 4（即已核实示例接管）时，每次观察都必须要求 `presentation == approved_seed`；空白页从第 1 行接管才允许 `plain`。加入绑定后冻结/规则分别变化及同时消失的直接反例。

### P1：旧 `filter=None` 会掩盖同一回执中的非空 `criteria`

位置：`/root/collab-board/sheet_axls.py:161-164`、`:290`。

`_no_filter()` 只要看到旧键 `filter` 就提前返回，不核对同时存在的正式键 `criteria`。以下矛盾回执被独立 mock 接受：

```text
{"filter": null, "criteria": {"0": {"filterType": "values"}}}
```

这会把明确存在筛选条件的页面判断为无筛选。旧 mock 与正式返回可以分别兼容，但两种事实源同时出现时必须一致或直接拒绝。

所需修正：若两个键同时存在，必须证明二者均为空且语义一致；缺失、未知或任一非空均拒绝，并加入双键冲突反例。

## 已确认保持正确的部分

- `get_all_sheets.sheetId` 正常形态可读取；`id` 与 `sheetId` 冲突会拒绝。
- 已核实的 `frozenRowCount=1`、唯一条件格式语义、表头 `cellStyles`、checkbox 字符串 `false` 在当前正常 fixture 中可通过。
- 条件格式范围变化、第二条规则、非空 `criteria` 单形态、`totalCount=1` 图表、冻结行数变为 2 均被现有新增测试拒绝。
- 示例写计划仍从 `A4:E...` 开始；没有创建、更新或删除条件格式的操作，也没有修改冻结或覆盖 A1:C3。C/D 为 checkbox，E 为隐藏技术列，既有 F3 条件预留与写后读回路径未在本 diff 中回归。
- 空白页旧 mock 兼容路径仍存在；本轮 finding 是矛盾/未知形态被放行，不是否定合法旧 mock 兼容本身。

## 验证证据

- collab-board：`PYTHONPATH=/opt/chatgpt-dev-mcp /opt/collab-board/venv/bin/python -m unittest tests.test_sheet_sync` → **30/30 PASS**。
- 新增及相邻协议测试 3 项 → **3/3 PASS**。
- GVKit 指定 7 个聚焦测试文件 → **108/108 PASS**。
- GVKit `npm run build` → **PASS**。
- collab-board Python AST、`node --check static/app.js`、两仓 `git diff --check` → **PASS**。
- 独立内存 mock：正常正式 fixture 为 `True`；上述 5 次变体（真实浮动对象、两种范围冲突、双过滤器冲突、绑定后 presentation 降级）也全部错误返回 `True`，直接复现 4 个 findings。

现有测试通过并不能消除 findings，因为新增测试只覆盖 `totalCount=1`、单一非空 `criteria`、单字段条件格式/冻结变化，没有覆盖“计数与列表矛盾”“多个范围事实矛盾”“旧/新过滤器事实冲突”和“已绑定页面从 approved_seed 降级为 plain”。

## 外部交互与验证边界

- `external_tool_interaction_gate=NOT_REQUIRED`：本轮仅本地源码审阅、内存 mock、生产代码路径测试、构建及工程文档；无凭据、无正式 API 交互、无外部副作用。
- 已验证等级：`static`、`mock`、`production_bytes_mock_api`。
- 继承的事实证据：主控此前已完成目标页签的 `production_readonly`；本审核没有重复读取正式页签。
- 未验证：修正后的 `production_readonly`、`live_single_turn`、客户端离线后的 `live_multi_turn`、`physical_device_user`。
- 本次验证不能证明：正式「设计案」已经写入、生产绑定已经结算、后台二次同步可用或真机入口已验收。
- 需要用户手动确认：后续候选通过 fresh 复审、提交部署并完成正式读回后，仍需真机体验；本轮不请求制作人介入。

## 收口要求

在以上 4 项全部修正、补直接反例、重新冻结 diff 并 fresh 复审 PASS 前，不允许提交/部署该候选，也不允许创建正式绑定或重试正式写。修正应只收紧协议归一化和 presentation 约束，不改变既有写计划、示例 A1:C3、受管区起始行或 C/D/E 语义。
