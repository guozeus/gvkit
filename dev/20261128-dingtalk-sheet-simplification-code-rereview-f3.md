# 钉钉表格简化实现 F3 独立复审｜2026-11-28

事项：`a98cf64d-68ad-4dae-9d31-c53775e8a6f2`  
目标页签：`设计案`（`kgqie6hm`）  
复审身份：未参与 F3 制作的独立只读审核者。

## 冻结身份

复审开始、完整验证后及报告写入前均核对：

- GVKit tracked diff：`2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`
- collab-board tracked diff：`1c6fe26cbbf781bc49714802f35ac078a15e3843275c1ac0150e4f5a5736793c`
- 派工时工程台账：`2bc64987ff4e6eaf66159ac67f5e1fe9b1d142c5860d10b412b59b08674535b5`
- F2 失败报告：`024906a7597248e0021207049dc0be7a67a0b13a689688055bef7acfc0d80362`

两仓候选和台账均与 F3 任务文件精确一致。本报告行号指上述冻结候选。

`external_tool_interaction_gate=NOT_REQUIRED`：本轮只读取本地源码和现行正式工具 schema，运行隔离 mock、生产代码路径、静态检查与生产构建；没有调用正式钉钉读写，没有读取或传递凭据，也没有写 Vault。验证等级最高为 `production_bytes_mock_api`。

## 裁决

**PASS**。

F2 唯一新阻断已实质消除：容量不足时，生产 sender 按 `table_put` 的实际索引保持原计划顺序，发送“前置严格 batch → 独立条件 `table_put` → 后置严格 batch”；任一 `batch_update.operations` 都不含 `table_put`。前置扩容回滚、条件预留拒绝、后置格式回滚及最终官方读回结算的状态语义均保持 fail closed，且 partial 恢复不重复扩容。

F2 已通过的示例保留、D2 晚到值存活、D4 竞争值零覆盖和稳定根合法改父后自动同步四个反例继续通过。未发现 F3 引入无关调度机制、人工恢复步骤、新凭据或其他实质回归。

本结论允许主控继续两项目整体提交、部署和 GVKit 正式发布；它不等同于正式 `设计案` 已完成真实联调。

## F2 阻断复核

### 1. 生产 sender 按实际索引拆分：通过

- `/root/collab-board/sheet_layout.py:117-131` 在容量不足时仍按业务顺序生成 `add_dimension, table_put, set_cell_range, update_dimension`。
- `/root/collab-board/sheet_axls.py:133-160` 先定位全部 `table_put` 索引；超过一个时在任何外部 RPC 前以 `target_changed` 拒绝。恰有一个时，按其实际索引切出 `before` 和 `after`。
- `before` 仅通过 `batch_update(continueOnError=false)` 发送；条件预留单独调用 `table_put`；`after` 再通过独立严格 `batch_update` 发送。
- 现行正式工具 schema 的 `batch_update` 子操作支持 `add_dimension`、`set_cell_range`、`update_dimension`，不支持 `table_put`；当前拆分与实际工具契约一致。

冻结生产 planner 以 `start=4`、`capacity=2`、3 个首批数据行生成：

```text
add_dimension → table_put → set_cell_range → update_dimension
```

冻结生产 sender 的实际写 RPC 序列为：

```text
batch_update(add_dimension)
→ table_put(allowOverwrite=false)
→ batch_update(set_cell_range, update_dimension)
```

两个批次均由直接断言证明不含 `table_put`，随后正式读回结构核对通过。

### 2. 失败和恢复语义：通过

- 前置扩容严格批次回滚：`write` 立即返回 `rolled_back`，实际 RPC 只有首个 `batch_update`；不会发送条件预留或格式写。
- 前置扩容成功、条件预留确认拒绝：返回 `rolled_back`，实际 RPC 只有前置 `batch_update` 和独立 `table_put`；不会发送后置格式写。已扩出的空白容量不覆盖单元格内容，后续仍由相同条件预留重新判定目标区。
- 条件预留成功、后置严格批次回滚：返回 `partial`；`/root/collab-board/sheet_sync.py:242-247` 保存的 `finish` 只取 `table_put` 之后的操作，不包含已经成功的 `add_dimension`。
- 独立失败矩阵实际得到 `post_failure_outcome=partial`，原 RPC 序列为 `batch_update, table_put, batch_update`，恢复批次仅含 `set_cell_range, update_dimension`，没有重复扩容或重复条件预留。
- `/root/collab-board/sheet_sync.py:200-210` 仅在同一 mark/GVID provisional 块精确存在时执行 `finish`，之后仍以正式观察结果结算；任何 accepted/success-like 返回本身都不直接写入绑定已完成状态。

网络或工具返回未知而不能确认具体阶段时，现有 pending 保持未决，不会假报成功；本轮没有把 unknown 放宽为成功或自动重放未知条件写。

### 3. F2 四个反例：继续通过

- 示例 A1:C3 原样保留，受管块从第 4 行开始；首次计划没有 `clear_range`。
- 最终观察后 D2 写入 `UNRELATED` 仍存活。
- 最终观察后 D4 出现竞争值时，`table_put(allowOverwrite=false)` 拒绝，D4 原值、绑定 rows 和格式状态零覆盖。
- 首批成功后保持稳定根 GVID、合法改变根 parent，客户端离线时改名组并新增 UUIDv7 仍自动同步，状态不进入 `waiting_source`。

上述容量反例加四个 F2 反例在正确项目目录单独运行 5/5 PASS。

## 无关正确路径与复杂度核对

- 精确 sheetId、共享 `publication_device` Key、旧专用凭据拒绝/隐藏、legacy/UUIDv7 顺序、既有 C/D 随稳定 GVID 保持、停止/解除、unknown 读回和首次 source 复读仍由聚焦套件覆盖。
- F3 只在既有 sender 中按一个条件预留点拆分顺序，并把 pending `finish` 收窄为预留后操作；没有新增后台调度器、人工整理、暂停勾选、人工 resume、专用凭据或通用并发体系。
- 非首次普通批次没有 `table_put`，仍走单个严格 `batch_update`，原路径未被改写。

## 实际验证

- collab-board `PYTHONPATH=/opt/chatgpt-dev-mcp /opt/collab-board/venv/bin/python -m unittest tests.test_sheet_sync`：29/29 PASS。
- F3 容量反例 + F2 指定四反例：5/5 PASS。
- GVKit 指定 7 个聚焦测试文件：108/108 PASS。
- GVKit `npm run build`：PASS（`tsc -noEmit -skipLibCheck` + production esbuild）。
- 两仓 `git diff --check`、collab-board Python 编译检查、`node --check static/app.js`：PASS。
- 独立后置失败矩阵：`partial`；恢复 `finish` 仅为 `set_cell_range, update_dimension`；恢复批次成功返回后仍由正式观察决定结算。
- 全部验证后两仓 tracked diff SHA-256 仍分别为 `2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`、`1c6fe26cbbf781bc49714802f35ac078a15e3843275c1ac0150e4f5a5736793c`。

## 未验边界

- 未执行正式 `设计案` 的 `production_readonly`、`live_single_turn` 或 `live_multi_turn`；没有证明线上官方服务已真实接受相同三段 RPC、后台已跨轮持续同步。
- 未部署 collab-board，未升级或发布 GVKit，未做 GitHub Release 与三个安装资产匿名读回。
- 未进行 `physical_device_user`；手机、电脑、iPad 的真实入口和最终体验仍需发布后验证。
- 本地 mock 和正式工具 schema 不能替代真实页签官方读回；若真实联调与 schema/mock 不一致，以正式观察为准。

## 后续准入

主控可按项目整体规则提交并部署当前两仓状态、升级和发布 GVKit；随后必须在已授权 `设计案`（`kgqie6hm`）完成真实首次发布、官方读回，以及客户端离线后的二次后台自动同步，并按实际验证等级报告。
