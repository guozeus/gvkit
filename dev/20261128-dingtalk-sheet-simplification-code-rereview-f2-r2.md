# 钉钉表格简化实现 F2 二次独立复审｜2026-11-28

事项：`a98cf64d-68ad-4dae-9d31-c53775e8a6f2`  
目标页签：`设计案`（`kgqie6hm`）  
复审身份：未参与制作的独立只读审核者。

## 冻结身份

复审开始、完整测试后及报告写入前均核对：

- GVKit tracked diff：`2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`
- collab-board tracked diff：`c27dd4e6316506819698b7500ab84794411c5ceeacfe0a22ae3a75798bb0a21a`
- 派工时工程台账：当前文件前 147 行精确复原 SHA-256 `d431aa633af827451286c0578cdb706c443f8fd0dcdf5b559c2705fe3baacdb1`
- F1 复审报告：`0fae3cdb46239a2a34c6747e369ac35ea88121a34a56679bcc552e0b9b59d169`
- 已存在的首份 F2 报告：`f0dcec9be644293268f42074fa06ae0f4f20bbb5614ae450feecc8dec15c9e75`；本报告未覆盖它，且结论由 fresh 审查独立得出。

当前台账在派工冻结内容之后仅追加了首份 F2 回执；两仓业务候选 diff 哈希未漂移。本报告行号指上述冻结候选。

`external_tool_interaction_gate=NOT_REQUIRED`：本轮只读取本地源码、现行正式工具 schema，运行隔离 mock、静态检查与生产构建；没有调用正式钉钉读写，没有读取或传递凭据，也没有写 Vault。验证等级最高为 `production_bytes_mock_api`。

## 裁决

**FAIL**。

F1 的两个指定阻断均已按任务要求消除：示例 A1:C3 保留，D2 晚到值存活，D4 竞争值由 `table_put(allowOverwrite=false)` 拒绝且零覆盖，partial 块可按 mark/GVID 恢复格式；稳定根 GVID 合法改父后，离线改名与 UUIDv7 新增继续推进。

但 F2 新增的条件预留破坏了原有“行容量不足时先扩容”的合法首次发布路径：当首批受管块超过当前工作表 `rowCount` 时，生产 planner 把 `add_dimension` 放在 `table_put` 前，生产 sender 因此不再把 `table_put` 拆成独立条件 RPC，而是把它塞入官方 `batch_update`。现行 `batch_update` 支持的子操作列表不含 `table_put`，该首次发布会稳定失败。当前冻结候选不能进入提交、部署、发布或正式页签联调。

## Finding

### 高：首次受管块需要扩容时，`table_put` 被错误发送到 `batch_update`

- `/root/collab-board/sheet_layout.py:117-127` 在 `last_row > capacity` 时先生成 `add_dimension`，随后才生成 `table_put(allowOverwrite=false)`。
- `/root/collab-board/sheet_axls.py:133-144` 仅当 `ops[0].toolName == "table_put"` 时才把条件预留拆为独立 `table_put` RPC；否则整组操作直接发送给 `batch_update`。
- 现行正式工具 schema 明确列出的 `batch_update` 子操作为 `clear_range / set_cell_range / merge_range / unmerge_range / fill_range / copy_range / add_dimension / delete_dimension / move_dimension / insert_dropdown_lists / delete_dropdown_lists / set_range_from_csv / delete_float_image / update_dimension / group_dimension / ungroup_dimension`，不包含 `table_put`。
- `/root/collab-board/sheet_api.py:43-46` 接受最多 5000 行预览；`get_sheet.rowCount` 可能小于合法首批所需行数，且 planner 本身保留扩容分支，故这不是无效输入或纯理论死代码。

直接使用冻结生产 planner 构造 `start=1`、`capacity=2`、3 个首批数据行，得到：

```text
['add_dimension', 'table_put', 'set_cell_range', 'update_dimension']
table_put_index 1
```

再把同一操作列表交给冻结生产 `OfficialSession.write`，实际路由为：

```text
rpc_tool batch_update
batch_tools ['add_dimension', 'table_put', 'set_cell_range', 'update_dimension']
```

因此本应独立执行的条件预留没有发生。若正式批处理按 schema 拒绝，严格回滚结果会清掉 pending 后周期性重试；若返回普通未确认错误，则 pending 留在未决状态。两种结果都不能完成首次发布。现有 mock `Page.capacity=500`，聚焦用例首批规模很小；36 行批次测试还显式传入 `capacity=200`，所以 28/28 PASS 没有覆盖该分支。

最小准入要求：首次条件预留无论是否需要扩容，都必须保持为独立 `table_put` RPC，不能进入 `batch_update`；扩容与预留的先后、失败和 unknown 语义需按正式工具能力明确处理。补一个 `start` 偏移存在且 `last_row > capacity` 的生产 sender 反例，断言发送序列中 `batch_update.operations` 永不含 `table_put`，并证明最终官方读回可结算。

## 指定 F2 阻断复核

### 1. 示例保留、条件预留和 partial 恢复：通过

- `/root/collab-board/sheet_layout.py:120-131` 首次路径已无 `clear_range`；示例页从第 4 行开始，空白页从第 1 行开始。
- `table_put` 显式设置 `allowOverwrite=false`，其目标矩形包含表头、A/B、空 C/D 和稳定 GVID；正式 schema 声明目标范围存在非空单元格时调用报错。
- `/root/collab-board/sheet_sync.py:200-210` 仅在正式读回未完成但同一 mark/GVID provisional 块精确存在时重做格式批次并再次正式读回。
- 四个指定聚焦用例 fresh 运行 4/4 PASS：D2 晚到值保留、D4 竞争值拒绝且零覆盖、partial 格式恢复、稳定根改父后离线同步。

### 2. `root_parent` 生命周期门禁：通过

- 新绑定不再保存 `root_parent`；`/root/collab-board/sheet_sync.py:213-218` 只核 source 返回稳定根 GVID 与绑定一致。
- `/root/collab-board/sheet_sync.py:102-115` 在旧候选成功结算时删除惰性 `root_parent`，不需要人工迁移。
- 首次成功后合法改父、离线改名与新增 UUIDv7 的直接用例通过，状态未进入 `waiting_source`。

### 3. 无关正确路径与复杂度：部分通过，但被扩容回归阻断

- 共享 `publication_device` Key、准确 sheetId、旧专用凭据拒绝/隐藏、legacy/UUIDv7 顺序、既有 C/D 随稳定 GVID 保持、停止/解除、unknown 读回和首次 source 复读仍由现有测试覆盖。
- F2 未引入手工整理、暂停勾选、人工 resume、新凭据或通用并发体系；`start`、`first`、`finish` 仅服务于示例偏移和首次 provisional 恢复。
- 但容量不足的首次发布是原来由 `add_dimension` 支持的正常路径，当前发送器回归足以使整体冻结候选 FAIL。

## 实际验证

- collab-board `PYTHONPATH=/opt/chatgpt-dev-mcp /opt/collab-board/venv/bin/python -m unittest tests.test_sheet_sync`：28/28 PASS。
- 指定四个 F2 反例在正确项目目录单独运行：4/4 PASS。
- GVKit 指定 7 个聚焦测试文件：108/108 PASS。
- GVKit `npm run build`：PASS（`tsc -noEmit -skipLibCheck` + production esbuild）。
- 两仓 `git diff --check`、collab-board Python 编译检查、`node --check static/app.js`：PASS。
- 独立扩容反例：FAIL，生产 sender 实际把 `table_put` 作为 `batch_update` 子操作发送。
- 全部验证后两仓 tracked diff SHA-256 仍分别为 `2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`、`c27dd4e6316506819698b7500ab84794411c5ceeacfe0a22ae3a75798bb0a21a`。

有一组仅为输出四个用例名称的重复命令曾从错误 cwd 启动并产生模块导入错误；已在 `/root/collab-board` 使用相同四个准确测试名重跑为 4/4 PASS，该启动错误不计入候选结论。

## 未验边界

- 未执行正式 `设计案` 的 `production_readonly`、`live_single_turn` 或 `live_multi_turn`；没有证明线上官方实现已接受候选 payload、后台已跨轮持续同步。
- 未部署 collab-board，未升级或发布 GVKit，未做 GitHub Release 与三个安装资产匿名读回。
- 未进行 `physical_device_user`；手机、电脑、iPad 的入口和最终体验尚未验证。
- 未用正式钉钉页制造大于当前 `rowCount` 的首批数据；本次 FAIL 依据冻结生产 RPC 路由与现行正式工具 schema 的确定性不兼容，不需要向真实业务页写入才能成立。

## 再次准入要求

只需修正首次扩容与条件预留的 RPC 路由并补直接反例，不应改回示例清理、`root_parent` 生命周期门禁、专用凭据、手工恢复或额外并发体系。重新冻结 collab-board diff 并 fresh 复审通过后，主控才能继续两项目整体提交/部署、GVKit Release 与正式 `设计案` 联调。
