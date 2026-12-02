# 钉钉表格简化实现 F2 独立复审｜2026-11-28

事项：`a98cf64d-68ad-4dae-9d31-c53775e8a6f2`  
目标页签：`设计案`（`kgqie6hm`）  
复审身份：原独立代码审核者，未参与 F2 制作。

## 冻结身份

复审开始、聚焦验证后及报告写入前均核对：

- GVKit tracked diff：`2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`
- collab-board tracked diff：`c27dd4e6316506819698b7500ab84794411c5ceeacfe0a22ae3a75798bb0a21a`
- F2 工程台账：`d431aa633af827451286c0578cdb706c443f8fd0dcdf5b559c2705fe3baacdb1`
- F1 复审报告：`0fae3cdb46239a2a34c6747e369ac35ea88121a34a56679bcc552e0b9b59d169`

本报告行号指上述冻结候选。

外部工具交互门禁结论为 `NOT_REQUIRED`：目标工具虽为钉钉官方表格 API，但本复审允许范围仅本地源码、隔离 mock、正式工具 schema 和生产代码路径；没有外部读写副作用，没有读取或传递凭据。门禁产物即本报告，验证等级最高为 `production_bytes_mock_api`，不能替代正式页签真实读写。

## 裁决

**PASS**。

F1 的两个阻断均已按当前意图实质消除：首次接管不再清理或写入示例 A1:C3，执行时由 `table_put(allowOverwrite=false)` 对新受管块做条件预留；稳定根 GVID 合法改父不再触发生命周期门禁。指定竞争、partial 恢复和离线自动同步反例均通过，未发现 F2 引入新的人工步骤、永久恢复机制或对原有正确路径的实质破坏。

本结论允许主控继续两项目整体提交、部署和 GVKit 正式发布；它不等同于正式 `设计案` 已完成真实联调。

## F1 阻断复核

### 1. 示例接管与最终观察后的无关数据：已解决

- `/root/collab-board/sheet_layout.py:111-131` 首次计划不再包含 `clear_range`。获准示例保留在第 1～3 行，受管块从第 4 行开始；空白页从第 1 行开始。
- `/root/collab-board/sheet_layout.py:124-127` 将表头、mark、A/B 标题和稳定 GVID 一次放入 `table_put`，并显式使用 `allowOverwrite=false`。本复审读取的正式工具 schema 明确：目标范围存在任一非空单元格时该调用报错，不覆盖目标。
- `/root/collab-board/sheet_axls.py:133-149` 先执行条件预留；只有预留成功后才执行严格格式批次。终止性预留拒绝返回 `rolled_back`，不会继续格式写入。
- `/root/collab-board/sheet_sync.py:232-245` 持久化本绑定的实际 `start`、mark、GVID 行和必要的 `finish` 格式操作；`/root/collab-board/sheet_sync.py:200-210` 仅在正式读回未完成、但同一 mark/GVID 的 provisional 块精确存在时继续格式化。
- `/root/collab-board/sheet_axls.py:229-255` 的 provisional 读回要求准确范围、mark、A/B、GVID、空 C/D、无隐藏状态；未知或被改过的 provisional 块不会被盲目续写。

独立隔离复现结果：

- 最终观察后 D2 写入 `UNRELATED`：首批工具为 `table_put → set_cell_range → update_dimension`，`startCell=A4`、`allowOverwrite=false`；D2 最终仍为 `UNRELATED`，示例三行逐值不变，绑定结算 `start=4`。
- 最终观察后受管首行 D4 写入 `UNRELATED`：条件预留拒绝；D4 原值保留，受管 rows 仍为空，pending 已清，技术列未隐藏，未执行格式副作用。
- 预留成功但格式批次回滚：同一 provisional mark/GVID 被识别，格式批次重试后 C/D 成为复选框、E 隐藏，pending 清除并正式结算；没有再次预留或清理用户区域。

这满足“无关数据零覆盖”的必要正确性边界，同时没有增加通用 CAS、编辑锁、人工暂停或接管确认流程。条件预留后的 C/D 初始化属于已取得的全新受管块；普通同字段并发仍按制作人已接受的实际处理顺序生效。

### 2. 稳定根合法改父后继续自动同步：已解决

- `/root/collab-board/sheet_sync.py:72-77` 新绑定不再保存 `root_parent`。
- `/root/collab-board/sheet_sync.py:213-218` 后台推进只核 source 返回的稳定根 GVID 等于绑定 `b.root`，不再比较首次 parent。
- `/root/collab-board/sheet_sync.py:102-115` 正式结算时顺带删除旧候选可能遗留的惰性 `root_parent`，但不需要迁移或人工操作。
- 首次创建仍通过 `/root/collab-board/sheet_sync.py:52-69` 比较客户端确认预览与当时中心原件；删除的是绑定生命周期门禁，不是首次发布身份核对。

独立隔离复现先完成首次结算，再保持 `root=root` 仅把根 parent 改为 `outside`，同时离线改名组并新增 UUIDv7：下一次后台推进写入 1 批，新行实际为 `改名组 / 离线新增 / false / false`，状态没有进入 `waiting_source`，持久状态中没有 `root_parent`。

## 无关正确路径与复杂度核对

- 首次写前改名、UUIDv7 新增及候选旧 `initial` 迁移仍通过；legacy 首次顺序与 UUIDv7 确定性顺序未变。
- 既有 C/D 不进入标题更新 payload；移动、隐藏、恢复按稳定 GVID 整行处理，原聚焦用例继续通过。
- 精确 sheetId、共享 `publication_device` Key、旧专用凭据拒绝/隐藏、停止/解除、重复绑定、unknown 读回、严格 batch 回滚及源复读门禁未被 F2 改坏。
- 新增持久字段只有受管块 `start`；它是保留示例后所有后续坐标的必要事实。`first`/`finish` 只存在于未决 pending，用于首次预留后的确定性恢复，不是永久决策链。
- 业务代码已无首次 `clear_range`，也没有恢复专用凭据、保护页、设备排序、手工整理确认、暂停勾选或人工 resume。

## 实际验证

- collab-board `python -m unittest tests.test_sheet_sync`：28/28 PASS。
- GVKit 指定 7 个聚焦测试文件：108/108 PASS。
- GVKit `npx tsc -noEmit -skipLibCheck`：PASS。
- 两仓 `git diff --check`、collab-board `node --check static/app.js`、Python 源码内存编译：PASS。
- 正式工具 schema 只读核对：`table_put.allowOverwrite=false` 在目标范围存在非空单元格时报错；`batch_update(continueOnError=false)` 为失败整批回滚。没有调用正式钉钉工具。
- 四个独立反例：D2 晚到值保留、D4 竞争值拒绝且零覆盖、partial 格式恢复、稳定根改父后离线改名/新增自动同步，均通过。

## 未验边界

- 未对正式 `设计案` 执行 `production_readonly`、`live_single_turn` 或 `live_multi_turn`；没有证明线上官方实现已真实接受相同 payload、后台已跨轮持续同步。
- 未部署 collab-board，未升级或发布 GVKit，未做 GitHub Release 与三个安装资产匿名读回。
- 未进行 `physical_device_user`；手机、电脑、iPad 的真实入口和最终体验仍需发布后验证。
- 本复审未重跑会写生产构建产物的 `npm run build`；台账记录实现 owner 已通过，独立侧重冻结源码、生产代码路径 mock、类型和反例验证。

## 后续准入

主控可按项目整体规则提交并部署当前两仓状态、升级和发布 GVKit；随后必须在已授权 `设计案`（`kgqie6hm`）完成真实首次发布、官方读回，以及客户端离线后的二次后台同步，按实际验证等级报告。若真实联调与 mock 语义不一致，以官方读回为准，不以本地 PASS 冒充线上成功。
