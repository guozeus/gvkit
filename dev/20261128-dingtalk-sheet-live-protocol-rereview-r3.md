# 2026-11-28 钉钉表格正式返回协议最终独立复审

## 裁决

**PASS。**

冻结候选已消除 R2 唯一真实阻断：同一 live 图表、图片或筛选回执只要出现对应 legacy 别名就会 fail closed，不再因两边都表示空而放行。系统性协议矩阵证明 pure live、pure legacy 均正常；跨工具混用、缺计数、缺正式范围、字段冲突及此前全部 fail-open 均拒绝。

展示身份、pending/state 序列化、重启/unknown、旧 `start=4` 兼容、写集、失败回滚、停止/解除及后台推进均未见回归。本结论允许主控继续项目整体提交、部署并重试正式写；它不等于正式页签真实联调或真机体验已经通过。

本轮未修改 collab-board 或 GVKit 业务代码，未提交、部署、创建正式绑定、调用正式钉钉、修改 Vault 或发送通知。

## 冻结身份

- collab-board：`HEAD=28f172ba5bcd7ee6bc01edee46e11a23aeaaf54b`。
- tracked diff：仅 `sheet_axls.py`、`sheet_sync.py`、`tests/test_sheet_sync.py`，416 insertions / 31 deletions。
- diff SHA-256：`fa78b3abaa676b57353732c0c319c1806ffcaf282d5b9577e62b9e68be780d62`。
- GVKit：`HEAD=c0a1ecdc3d10770c58e6830b4102fed778ba761c`，tracked diff 为空。
- 派工时工程台账 SHA-256：`022b581cb10b39831340ae58cadcf7d34c97aa3ff433e087b2325092c4ecd7f5`。
- R2 FAIL 报告：`dev/20261128-dingtalk-sheet-live-protocol-rereview-r2.md`，SHA-256 `8ef08f6e875abb73cd32d23b70e219b71d744de7ad5055005d7ca70e17321b55`。

## R2 阻断复核

位置：`/root/collab-board/sheet_axls.py:162-185`，组合判断位于 `:313-327`。

- live 图表带任何 `charts` legacy 别名：拒绝；
- live 图片带任何 `images` legacy 别名：拒绝；
- live `criteria` 同时带任何 `filter` legacy 别名：拒绝；
- 某个工具返回 live、另一工具返回 legacy：外层 mode 不一致，拒绝；
- live 当前列表缺 `totalCount`、live `get_sheet` 缺完整 `nonEmptyRange`：拒绝；
- pure live 正常 fixture：通过；
- pure legacy 正常 fixture：通过。

独立完整 `OfficialSession.observe()` 矩阵实际结果：

```text
pure_live=True
pure_legacy=True
live_plus_legacy_chart=False
live_plus_legacy_image=False
live_plus_legacy_filter=False
cross_tool_live_legacy=False
live_alias_missing_count=False
live_missing_nonempty_range=False
```

`pivotTables` 在已核实的两套协议中使用同一列表键，不存在另一别名；其协议由 `totalCount` 是否存在和整个观察组合的 mode 一致性区分。live 中的 `nonEmptyRange` 与 0-based `lastNonEmpty*` 也不是相互替代的别名，而是正式返回中必须同时存在并相互校验的两组事实；冲突或缺失均已拒绝。

## `id` / `sheetId` 合法兼容校准

位置：`/root/collab-board/sheet_axls.py:251-267`；最终目标唯一性门禁位于 `sheet_api.py:72-79`、`:94-103`。

系统检查发现 `get_all_sheets` 会兼容旧 `id` 与当前 `sheetId`，但这不会造成错误目标：

- pure `id` 与 pure `sheetId` 都归一为同一内部 `id`；
- 同一条目同时返回两字段时，值不同立即 `choose_sheet`；值相同则解析结果与任一单字段完全相同；
- 列表中不同条目各自使用一种字段，只要 ID 唯一准确，链接仍按精确 `sheetId` 得到唯一匹配；
- 若同一 ID 重复出现，无论字段形态如何，`/targets` 和最终 publish 都因匹配数量不等于 1 而阻断，不会选择任意一项或写错页；
- 名称重复但 ID 不同也不产生歧义，因为绑定和写入始终以链接中的精确 ID 为目标。

因此，同值共存或不同条目使用等价 ID 是合法兼容状态，不违反制作人意图；把它机械视为协议混搭风险反而会拒绝本可准确处理的返回。本轮只把冲突、缺失或重复目标歧义作为问题，现有链路均已阻断。

## 身份与恢复路径复核

- 首次三行示例分别产出 `plain_example` 或 `styled_example`，写前进入 pending，确认后进入 state。
- plain 示例可从首次观察、`start=4` 写后读回完成结算；styled 示例继续强制精确首行冻结和唯一条件格式，降级或结构丢失均拒绝。
- 重启/unknown/partial 使用持久化 pending 身份恢复；失败不会伪结算或重复发送已确认操作。
- deployed pre-identity `start=4` 仅按 plain 示例兼容，并在下一次成功同步写回身份；未知身份或 `start=1` 携带示例身份不放宽观察。
- 停止 pending、解除门禁、后台推进、合法改父与序列化均保持原语义。

## 写集与失败语义复核

- 示例路径仍为 `table_put(A4) → set_cell_range(C5:D5) → update_dimension(E hidden)`；A1:C3、冻结和条件格式不在写集合。
- 容量不足仍按实际 `table_put` 索引拆成前置严格 batch、独立条件写、后置严格 batch；任何 batch 均不包含 `table_put`。
- 前置回滚、条件预留拒绝、后置 partial 恢复、最终官方读回结算及 D2/D4 竞争反例继续通过。

## 验证证据

- collab-board 全套：**30/30 PASS**。
- 协议/身份/回滚/停止/后台推进聚焦：**8/8 PASS**。
- 独立协议与别名矩阵：pure live/legacy 正常，所有真实冲突与不完整形态均按预期拒绝。
- GVKit 指定 7 文件：**108/108 PASS**。
- GVKit `npm run build`：**PASS**。
- collab-board Python 编译、`node --check static/app.js`、两仓 `git diff --check`：**PASS**。
- 验证结束后 collab-board diff SHA 与 GVKit HEAD/clean 状态未漂移。

## 外部交互与验证边界

- `external_tool_interaction_gate=NOT_REQUIRED`：本轮仅本地源码、内存 mock、生产代码路径测试、构建和工程文档；无凭据、无正式 API 或外部副作用。
- 已验证等级：`static`、`mock`、`production_bytes_mock_api`。
- 继承事实：此前已对目标正式页签做过 `production_readonly`；本轮未重复访问。
- 未验证：修正后的 `production_readonly`、`live_single_turn`、客户端离线后的 `live_multi_turn`、`physical_device_user`。
- 下一步可提交部署并沿唯一正式目标重试真实联调；只有钉钉官方读回与生产绑定结算才能证明正式写成功，真机体验仍需后续确认。
