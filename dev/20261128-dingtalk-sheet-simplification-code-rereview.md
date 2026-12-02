# 钉钉表格简化实现 F1 独立复审｜2026-11-28

事项：`a98cf64d-68ad-4dae-9d31-c53775e8a6f2`  
目标页签：`设计案`（`kgqie6hm`）  
复审身份：原独立代码审核者，未参与 F1 制作。

## 冻结身份

复审前及验证后均核对：

- GVKit tracked diff：`2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`
- collab-board tracked diff：`c702e3eb96a264ab3d6a044f890c5eb8eb81286153a837587139f75e9f35d4e2`
- F1 实现证据追加后的工程台账：`f525a565a7d2b550a4b2bc7698c07c5b2e1e6965eab94050fb7e70fb46cdae00`
- 首轮独审报告：`f9129ce653d6ee40b9ac0c52c4d0c9d388ff4a2d3b9bd78d10aa3f88032fc7d8`

本报告行号指上述冻结候选。`external_tool_interaction_gate=NOT_REQUIRED`：仅本地源码、mock、测试及现有工具声明核对，没有正式钉钉、Vault、账号或其他外部写入。

## 裁决

**FAIL**。

首轮第一项 finding 已真正消除；第二项的静态准入缺口已修复，但无条件清理与官方写入之间仍没有条件保护，仍可覆盖最终观察后新出现的无关内容。F1 另把根事项首次 parent 永久固化为后台同步门禁，导致同一稳定 GVID 合法改父后永久停止同步。当前不能进入两项目整体提交/部署、GVKit 正式发布或 `设计案` 真实写入联调。

## 首轮 Findings 复核

### 1. 旧 `initial` 预览永久卡住首次同步：已解决

- `/root/collab-board/sheet_sync.py:72-77` 在创建时保存已核准的 `legacy_order`，不再给新绑定保存完整 `initial`。
- `/root/collab-board/sheet_layout.py:56-65` 对旧候选只从 `initial.rows` 提取一次 legacy 顺序；标题和 UUIDv7 集合来自最新中心快照。
- `/root/collab-board/sheet_sync.py:102-113` 首次结算后删除旧 `initial`。
- 新用例覆盖首次写前离线改名、UUIDv7 新增及旧状态迁移，25 项聚焦测试通过。

因此正常新版本不再进入无恢复入口的 `refresh_preview`；没有恢复人工 resume、设备排序或其他废弃决策链。

### 2. 示例接管误覆盖：仅部分解决，仍为阻断

已解决部分：`/root/collab-board/sheet_axls.py:135-211` 现在要求空页 `0/0` 或示例精确 `3/3`，核 hidden/frozen、raw/formula、checkbox、额外字段；第 4 行/列、隐藏/冻结、公式、链接等预存结构会在写前阻断。`/root/collab-board/sheet_sync.py:256-263` 也在其他 awaited 检查完成后第二次完整观察目标。

未解决部分：

- `/root/collab-board/sheet_sync.py:256-275` 的第二次观察仍只是只读 RPC；随后写请求没有携带预期 revision、单元格断言或其他 compare-and-write 条件。
- `/root/collab-board/sheet_layout.py:119-123` 仍把 `clear_range(A1:E3,type=all)` 放入无条件严格 batch。严格 batch 只能在子操作失败时回滚，不会因目标内容已不同而自行失败。
- 从第二次观察返回到官方执行 batch 之间仍存在远程提交窗口。此时若 D2/E2 等位置出现无关内容，`clear_range(all)` 会成功删除它；写后读回只能看到删除后的状态，不能恢复原值。

本复审直接用冻结候选的生产 planner 和现有 `Page` 执行器复现：在“最终观察已通过”后向 D2 加入 `UNRELATED`，再执行当前首批 payload。实际工具序列为 `clear_range → set_cell_range → update_dimension → set_cell_range → set_cell_range`，结果 `unrelated_value_survived=False`，D2 最终变成新复选框值 `False`。

这不是制作人已接受的同一 C/D 合法状态普通并发，而是无关数据被删除；概率窗口再小也属于明确不能接受的结果。再次只读观察缩小了窗口，但没有满足首轮要求的“不能覆盖新出现无关内容”。

最小修正：首次接管不能向未受条件约束的已存在示例区域发送 `clear_range(all)`。若官方接口不能条件替换该示例，就应改为不会覆盖已有内容的落位方式，或在该状态 fail closed；不能继续以增加读次数代替条件写。

## F1 新引入的回归

### 中：永久锁定根 `parent` 会让同一稳定事项合法改父后停止自动同步

- `/root/collab-board/sheet_sync.py:72-77` 新增持久化 `root_parent`。
- `/root/collab-board/sheet_sync.py:204-210` 每次后台推进都要求当前 `root_parent` 等于首次发布值，否则永久 `waiting_source`。
- 新测试 `test_root_identity_boundary_still_fails_closed` 把这一行为固定为预期。

绑定已经由 `b.root` 的稳定 GVID 唯一识别，source 也按该 GVID 精确读取；根事项改父不会把它变成另一个事项，也不改变“发布该根下面两层标题”的授权对象。原候选只在首次预览核准阶段比较 parent，首次结算后正常跟随该稳定根。F1 为修复旧预览卡死而新增永久 parent 门禁，会让合法改父后的改名、增删和重排全部不再自动同步，并且界面仍无恢复动作。

本复审在隔离临时库中先完成一次真实首批结算，再保持 `root_id_stable=True` 仅把根从无父改为 `outside`：第一次推进得到 `waiting_source`、新增写入 0；下一次后台推进仍为 `waiting_source`、新增写入仍为 0。它不是首次发布时身份变化的拒绝，而是已成功绑定后永久停止。

最小修正：保留稳定根 GVID 和 source 返回根一致性检查；不要把首次 parent 作为绑定生命周期内不可变身份。增加“首次成功后根改父，客户端离线，原绑定继续同步其两层标题”的聚焦用例。

## 验证与边界

实际执行：

- collab-board `git diff --check`、`node --check static/app.js`：PASS。
- collab-board `python -m unittest tests.test_sheet_sync`：25/25 PASS。
- GVKit `git diff --check`、`tsc -noEmit`：PASS。
- GVKit 指定 7 个聚焦测试文件：108/108 PASS。
- 独立反例一：最终观察后插入无关值，当前正式 payload 将其清除，D2 从 `UNRELATED` 变为 `False`。
- 独立反例二：首批已成功、根 GVID 不变时合法改父，连续两次后台推进均为 `waiting_source` 且零写入。

已重新核对共享 `publication_device` Key、准确 sheetId、legacy/UUIDv7 顺序、稳定 GVID、C/D 不回写、后台轮询、停止/解除、旧专用凭据失效、重复绑定、unknown 读回及 UI 最短发布路径；未发现 F1 在这些路径引入其他实质回归。

未验证：正式 `设计案` 的 production readonly/live 写入与官方读回、线上后台多轮同步、物理设备体验、部署、GVKit Release 和匿名资产读回。本地测试通过不能证明上述两个问题不存在。

## 再次准入要求

同一实现 owner 只需消除无条件示例清理的覆盖窗口，并删除根 parent 永久门禁，补两个反例测试；不得恢复专用凭据、保护页、设备排序、人工整理确认或暂停勾选。重新冻结并 fresh 复审通过后，才可提交、部署、发布及真实联调。
