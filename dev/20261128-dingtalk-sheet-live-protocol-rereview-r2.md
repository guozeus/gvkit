# 2026-11-28 钉钉表格正式返回协议第二轮修正版独立复审

## 裁决

**FAIL（继续阻断提交、部署、创建绑定与正式写重试）。**

第二轮候选已经修复上次报告的 3 项直接问题：live 返回强制完整 `totalCount`/当前列表与 `nonEmptyRange`，plain/styled 示例身份也能贯穿 pending、结算 state、重启恢复和旧 `start=4` 兼容。此前所有 fail-open、写集、失败回滚、停止/解除及后台推进回归均通过。

但 fresh 反例证明，同一工具回执内同时出现 live 与 legacy 的空键时仍会被归类为 live 并完整通过 `OfficialSession.observe()`。这与本轮“live/legacy schema 必须明确禁止混搭”的成功标准直接冲突，故不能放行。

本轮未修改 collab-board 或 GVKit 业务代码，未提交、部署、创建正式绑定、调用正式钉钉、修改 Vault 或发送通知。

## 冻结身份

- collab-board：`HEAD=28f172ba5bcd7ee6bc01edee46e11a23aeaaf54b`。
- tracked diff：仅 `sheet_axls.py`、`sheet_sync.py`、`tests/test_sheet_sync.py`，414 insertions / 31 deletions。
- diff SHA-256：`cb35487d798925ec372902c19bba5e170fed9fa4774370c632aa9df3b73a9aa9`。
- GVKit：`HEAD=c0a1ecdc3d10770c58e6830b4102fed778ba761c`，tracked diff 为空。
- 派工时工程台账 SHA-256：`f85d8559df135683c2c0fb357f8f622bdbfc7fbf9683a3e0f74965977767d9db`。
- 上轮 FAIL 报告：`dev/20261128-dingtalk-sheet-live-protocol-rereview.md`，SHA-256 `5a439d717fe2c8f94f32affa8a88b74b6362d98d40f1db3f96b075329420e5af`。

## 阻断 finding

### P1：同一回执中的 live/legacy 空键混搭仍被放行

位置：`/root/collab-board/sheet_axls.py:162-186`，组合判断位于 `:315-329`。

`_empty_collection()` 在 live 分支中只在 legacy 键非空时拒绝；legacy 键存在但等于空列表时仍返回 `"live"`。`_filter_mode()` 同样在 `criteria:{}` 与 `filter:null` 同时存在时返回 `"live"`。外层只比较各工具返回的 mode 是否一致，因此无法发现单个回执本身已经混搭了两套协议。

独立生产代码路径 mock 使用同一正常 styled `start=4` fixture，得到：

```text
正常 live 回执                                      observe=True
{totalCount:0, floatCharts:[], charts:[]}           observe=True
{criteria:{}, filter:null}                          observe=True
```

后两项均包含当前 live 键和 legacy 键，不是“某一套协议的精确形态”。即使值都表示空，候选也无法证明该回执来自哪套已核实 schema；本轮成功标准已明确要求混搭 fail closed，因此这是实质阻断，而非风格偏好。

最小修正方向：

- live 图表/图片返回出现对应 legacy 别名键时直接拒绝，而不是只在其非空时拒绝；
- live `criteria` 返回同时出现 `filter` 时直接拒绝；
- 为上述两个“双方都为空”的直接反例补测试，并保留现有跨工具 mode 一致性检查；
- legacy 单形态与正式 live 单形态继续分别通过，不需要新增状态、迁移或仲裁机制。

## 上轮 3 项修正复核

### 1. live 完整性：通过

- 当前 `floatCharts`、`floatImages` 或正式透视空占位缺少 `totalCount` 均被拒绝。
- live 协议缺 `nonEmptyRange` 时被拒绝；完整范围还必须与 0-based `lastNonEmpty*`、`range`、`lastCell`、末行末列一致。
- 真实对象、非零计数、列表缺失、范围字段缺失、范围冲突及额外非空行列继续拒绝。

### 2. plain/styled 身份生命周期：通过

- 首次三行示例分别产出 `plain_example` 或 `styled_example`；身份在发送前写入 pending，确认后只允许这两个值进入 state。
- plain 示例可从首次观察、`start=4` 写后读回走到结算，不再永久 pending。
- styled 身份必须继续匹配首行冻结和唯一获准条件格式；冻结/规则分别变化、同时消失或伪装成 plain 都拒绝。
- 重启/unknown 使用持久化 pending 身份重走正式观察；generic unknown、partial、回滚、停止 pending 恢复测试均通过。
- 已部署 pre-identity `start=4` 只按 plain 示例兼容，下一次成功同步写回 `plain_example`；未知身份和 `start=1` 携带示例身份均不能放宽正式观察。

### 3. 写集及状态机回归：通过

- 首次示例写计划仍为 `table_put(A4) → set_cell_range(C5:D5) → update_dimension(E hidden)`；容量不足时仍按实际索引拆前置 batch、独立 `table_put`、后置 batch。
- 写集不修改 A1:C3、冻结或条件格式，也不创建、更新或删除条件规则；受管区仍为 A:E，C/D checkbox，E 隐藏身份列。
- 前置回滚、条件预留拒绝、后置 partial 恢复、最终读回结算、停止/解除、后台自动推进和稳定根合法改父均未见回归。

## 验证证据

- collab-board 全套：**30/30 PASS**。
- 协议/身份/回滚/停止/后台推进聚焦：**8/8 PASS**。
- GVKit 指定 7 文件：**108/108 PASS**。
- GVKit `npm run build`：**PASS**。
- collab-board Python 编译、`node --check static/app.js`、两仓 `git diff --check`：**PASS**。
- 冻结 diff 与 HEAD 在验证后未漂移。
- fresh 独立反例：正常 live 通过；live+legacy 空图表别名、live+legacy 空筛选别名均错误通过。

全套测试绿色不能消除 finding，因为现有测试只覆盖 legacy 别名非空冲突以及两套工具响应之间的 mode 混用，没有覆盖同一回执中 legacy 别名也为空的混搭。

## 外部交互与验证边界

- `external_tool_interaction_gate=NOT_REQUIRED`：本轮仅本地源码、内存 mock、生产代码路径测试、构建和工程文档；无凭据、无正式 API 或外部副作用。
- 已验证等级：`static`、`mock`、`production_bytes_mock_api`。
- 继承事实：此前已对目标正式页签做过 `production_readonly`；本轮未重复访问。
- 未验证：修正后的 `production_readonly`、`live_single_turn`、客户端离线后的 `live_multi_turn`、`physical_device_user`。
- 本次不能证明正式「设计案」已写入、绑定已结算、后台二次同步在线可用或真机体验通过。

## 收口要求

修复同一回执的两种空键混搭、补直接反例并重新冻结 fresh 复审 PASS 前，不得提交、部署、创建绑定或重试正式写。修正只需收紧协议识别，不应改变已通过的展示身份、写计划、回滚/恢复、停止/解除或后台推进语义。
