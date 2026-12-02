# GVKit 钉钉表格发布简化方案｜2026-11-28

R3 标记：`GVKIT_DINGTALK_SHEET_SIMPLIFY_SOLUTION_REVISION_20261128_R3`

## R3 结论

保留 R2 已经成立的薄客户端、现有 `publication_device` Key、服务端常驻同步、准确 sheet ID、`gvkit-gvid-order-v1`、稳定 GVID、官方读回结算，以及删除专用设备凭据、保护页、特殊角色、客户端轮询、设备排序的决定。

R2 的“按工作表物理尺寸追加到第 201 行以后、每次新增搬迁整块、用原子批次替代 revision/CAS”全部删除。R3 改为：

1. 首次表块用官方 `append_rows` 在**执行时最后非空行的下一行**创建，不使用预读 `rowCount` 计算固定 A1 地址。
2. 已有表块永不整体搬迁。新增只尝试写表块紧邻的下一空槽，并用 `table_put(allowOverwrite=false)` 让官方在执行时拒绝覆盖；失败就零覆盖并受阻。
3. E 列保存不变的稳定 GVID，F 列保存可变排序键；两列隐藏。C/D 从不进入存活 GVID 的值写入 payload。
4. 重排前把 A/B 布局写到它所对应的 GVID 行：目标组首 B 的行预先得到 A 标题，其余行 A 为空；随后一次 `sort_range(A:F)` 即得到正确的两层树，不再出现 A 跟着旧 B 错位。

但当前官方工具没有 revision 条件写、CAS、逻辑行 ID、编辑者在场/锁定能力，也没有可在同一事务中完成 `sort_range` 的接口。只要排序会改变 C/D 的物理坐标，就无法从服务端证明“另一个协作者在排序瞬间尚未提交的旧坐标编辑”一定仍落到原 GVID；写后读回也无法恢复其主观意图。

因此，**“团队可在任何瞬间继续勾选”与“服务端无人值守自动新增/删除/重排且严格保证 C/D 零错配”在当前官方能力下不能同时成立。** R3 选择最安全、最少额外负担的单一可实现边界：

- 改名继续后台自动同步，团队可照常勾选 C/D。
- 新增、删除或顺序变化进入 `needs_restructure`，零结构写入；GVKit 只在该状态出现一个「整理同步」按钮。用户确认团队此刻暂停勾选后，服务端完成一次通常为数秒的结构整理，再恢复正常勾选。
- 这不是保护页、角色或长期限制；只在确实需要改变 C/D 坐标的短暂整理窗口内暂停 C/D。若制作人不能接受这一个额外动作，则当前接口只能二选一：放弃严格 C/D 保证，或放弃自动物理重排。不得用静默等待、revision 观察、写后读回或“通常不会撞上”冒充已经解决。

**实施门禁：`BLOCKED_PRODUCT_DECISION`。** 推荐接受上述短维护窗口；在制作人接受前，不把 R3 称为已满足原始“全自动结构同步”，也不进入代码实现。正式钉钉写入还继续受“目标页签未选择”门禁阻挡。

## 用户体验与最小产品约束

### 日常体验

- 未绑定：粘贴链接；能唯一识别页签时直接显示页签名，多页时只选一次；主按钮「发布」。
- 已绑定且仅标题变化：后台自动完成，客户端关闭也继续；官方读回吻合后显示「已同步」。
- 新增、删除或重排：显示「事项结构已变化，请暂停勾选后整理」，只出现「整理同步」这一个行动入口。整理结束并经官方读回后回到「已同步」。
- 连接、中心原件或结构受阻：只显示可行动原因，不显示设备、revision、技术列或内部状态机。

### 被管理的最小区域

- 可见 A:D 固定为「子事项 / 下级事项 / 已实现 / 已验收」。A/B 由服务端管理，C/D 由团队维护。
- E:F 是本绑定的隐藏技术列。首次发布前必须由官方读回证明 E:F 全列没有既有值；服务端随后写入并隐藏。若 E:F 已被使用，当前页签不适合这套最小布局，必须选择别的页签；不移动或覆盖既有列。
- 表块从唯一头标记行起，数据行必须紧邻且连续。表块内部不得插删/排序整行、删除或改写 E:F 标记，也不得在其 A:F 空槽放无关数据；检测到这些结构变化即 `blocked_structure_changed` 且零后续写入。
- 团队的正常编辑是 C/D 勾选；A/B 是自动字段，E/F 是隐藏身份字段。表块外、其他页签及其他列不由 GVKit 写入。R3 不创建保护范围、不设特殊角色，也不阻止人工编辑；它只在人工改变受管结构后停止，以免误写。

这项约束是当前接口缺少条件写后的最小真实边界，不是通用防御框架。它保留团队日常 C/D 编辑，只把“改受管表结构”和“结构整理时继续勾选”排除在安全保证外。

## 保留的中心原件与身份契约

中心仍由正式 source adapter 的 `read_sheet_title_tree` 输出：根事项、两层事项的 `gvid` / `parent_gvid` / 标题、每个 parent 的 `ordered_child_gvids`、`order_semantics: gvkit-gvid-order-v1` 与源版本。

`gvkit-gvid-order-v1` 原样保留：legacy 在前、UUIDv7 在后；同类按原始 GVID UTF-8 字节升序。GVKit 与 sidecar 使用同一测试向量；未知版本、非法/重复身份直接 `source_order_unknown`。不再从设备、目录遍历或标题推断顺序。

展平规则原样保留：每个 B 占一行；A 只出现在该组目标顺序的首行；无 B 的 A 单独一行。显示行稳定身份为 B GVID，无 B 时为 A GVID。

## 页签内布局

假设唯一绑定 ID 为 `bid`：

- 表头行 E：`GVKIT_BLOCK_V3:<bid>`
- 表头行 F：`GVKIT_ORDER_V3:<bid>`
- 数据行 E：`GVKIT_ROW_V3:<bid>:<gvid>`，创建后永不改写
- 数据行 F：`GVKIT_RANK_V3:<bid>:<8 位十进制顺位>:<gvid>`
- 待删除行 F：`GVKIT_RETIRED_V3:<bid>:<gvid>`，排序时排在所有存活身份之后

每轮先用 `find_cells(matchEntireCell=true, includeHidden=true)` 找唯一头标记，再读取 A:F。只有以下条件全部成立才允许写：头标记各一个；E/F 仍相邻且隐藏；数据行从头标记下一行开始连续；每行 E 唯一且 binding/GVID 合法；F 的 GVID 与同一行 E 一致；A/B 与该身份可解释；不存在夹入的无 binding 值。数据库坐标只作缓存。

不再设置“尾标记”或搬迁块。当前数据行数就是连续合法 E 身份数；紧邻下一行是唯一扩展候选槽。

## 精确写集合与顺序

### 1. 首次创建

1. 只读确认准确 node/sheet、没有任何 `GVKIT_BLOCK_V3:*` 标记、E:F 全列无值，并取得中心快照。
2. 调用一次 `append_rows`，每行宽度按当前工作表实际数据列数补空字符串；内容为：
   - 表头：A:D 四个表头，E/F 两个完整头标记；
   - 数据：A/B 目标标题，C/D 先为空，E 稳定 GVID 标记，F 目标排序键。
   `append_rows` 在执行时自己定位最后非空行，因此当前工作表即使预分配 200 行，也会紧邻第 3/23 个实际非空行，而不是写第 201 行。
3. 用唯一头标记重新定位新块；若请求结果 unknown，恰好一个完整块表示已执行，零个表示未执行，重复或半块进入 `blocked_ambiguous`，不盲重放。
4. 只对新块 C:D 调用 `set_cell_range` 创建 `checked=false` checkbox；这是新身份第一次创建，未覆盖任何既有团队值。
5. 再读 E:F 全列；确认其中所有非空值都严格属于本绑定的头标记、E 身份或 F 排序键后，才用 `update_dimension` 隐藏 E:F。若出现任何外部值，不隐藏、不继续，进入 `blocked_structure_changed`。
6. 官方读回头标记、A:F、checkbox 与 sheet ID 全部吻合后才 `synced`。

首次创建期间绑定尚未显示为可用，团队不得把未完成初始化的 C/D 当正式输入；失败只会留下可由唯一标记识别的本绑定候选，不会覆盖已有单元格。

### 2. 普通改名（自动）

1. 重新定位并验证每个 E 身份。
2. 只对标题发生变化的具体 A 或 B 单元格调用 `set_cell_range`；请求中不包含 C、D、E、F。
3. unknown 时按 E 身份读回对应 A/B；已达到目标不重发，未达到则基于当前身份重新计划，身份不再唯一则受阻。
4. 官方读回吻合后 `synced`。

### 3. 新增空槽（仅已确认的结构整理窗口）

对每个新 GVID 逐行执行，不批量猜坐标：

1. 重新验证块末行，候选为紧邻下一行 `A{r}:F{r}`。
2. 调用 `table_put`，单行请求固定为 `sheets=[{sheetId, mode:"overwrite", startCell:"A{r}", header:false, allowOverwrite:false, columns:["a","b","c","d","e","f"], data:[[a,b,null,null,e,f]]}]`。它只写这一行的 A/B、空 C/D、E 稳定身份和 F 排序键；目标 A:F 在执行时任一非空都会由官方拒绝，不覆盖。
3. 以完整 E 身份重新查找；恰好一个即定位成功，零个才允许重新读块后重试，重复或不连续则 `blocked_ambiguous`。
4. 只给该新行 C:D 创建默认未勾选 checkbox。既有行的 C/D 地址从未进入请求。

不调用 `add_dimension`、`copy_range`、`move_range` 或整块清空；既有 GVID 的物理槽位在排序前完全不变。

### 4. 重排与 A 组首行（仅已确认的结构整理窗口）

1. 读取当前合法行和中心目标顺序。对每个存活身份计算**附着于该身份**的目标 A/B：目标组首 B 的身份行得到 A 标题，其他 B 行 A 为空；无 B 的 A 行得到 A 标题、B 为空。
2. 严格 `batch_update(continueOnError=false)` 固定为至多两个 `set_cell_range` 子操作：
   - `A{first}:B{last}`：二维矩阵中只有确实变化的标题或待删除行的空文本是写单元，未变化位置传 `{}` 跳过；
   - `F{first}:F{last}`：逐行写入目标排序键或 retired 键。
   请求范围完全不包含 C/D/E；不存在把 C/D 作为 `{}` 混入矩阵的做法。
3. 官方读回逐行验证 `E.gvid == F.gvid`，并验证当前 A/B 正是附着于该 E 身份的目标值。任一不一致时不排序。
4. 调用一次 `sort_range`，范围严格为当前数据行 `A{first}:F{last}`，按 F 升序。排序的是官方执行时当前整行，C/D、E 与标题共同移动；服务端没有 C/D 快照 payload。
5. 排序后立即按 E 身份读回。目标顺序必须一次得到，例如旧行 `A/B1`、`空/B2` 在目标 B2、B1 时，准备阶段成为 `空/B1`、`A/B2`，排序结果必为 `A/B2`、`空/B1`。
6. 待删除身份必须位于尾部；只对这些已删除身份的尾行调用 `clear_range(type="all", A:F)`。这会删除已不存在事项自身的 C/D，不会写或清除任何存活身份的 C/D，也不删除工作表整行。
7. 最终读回 A/B 顺序、E/F 身份和 C/D 后才结束维护窗口并 `synced`。

### 5. unknown 与失败状态

- `append_rows` / `table_put` unknown：只按完整头标记或 E 身份归类；零个、一个、重复分别表示未执行候选、已执行候选、歧义受阻。
- 准备批次 unknown：读回 A/B/E/F；全为旧态可重新计划，全为准备态可继续，混合态 `blocked_ambiguous`。严格批次成功/回滚不代替读回。
- `sort_range` unknown：最终 E 顺序与 A/B 均吻合表示已执行；仍为完整准备态表示未执行；其他顺序受阻，绝不再次盲排。
- 尾部清理 unknown：指定 retired 行全部为空表示已执行，仍完整表示未执行，部分状态受阻。
- `get_sheet_revision` / `get_sheet_changeset` 只记录观察证据，不授权写入。维护窗口内发现非本服务变更即 `maintenance_conflict`；不得把当前读回值称为已证明保留了在途编辑的原 GVID 意图。

## 为什么短维护窗口不可再删除

当前契约能解决“空槽在执行时是否仍为空”：`append_rows` 动态选末尾，`table_put(allowOverwrite=false)` 对目标非空直接报错。它不能解决“协作者尚未提交的编辑属于排序前哪个逻辑行”：

1. `sort_range` 不在 `batch_update` 支持清单内；准备与排序至少是两个 RPC。
2. 所有写工具都没有 `ifRevision` / CAS；revision 与 changeset 只读。
3. changeset 没有旧值，也没有用户点击时所见的 GVID。
4. 写后读回只能知道编辑最终落在哪个物理单元格，不能知道用户原本想勾哪一个事项。

所以“读到 D=false -> 排序 -> 用户旧坐标点击提交 true”无法由服务端无损还原。双块、长期双写、修订锁服务或通用事务框架仍不能得到用户主观目标，只会增加复杂度；R3 不采用。

## 身份、服务与旧机制退出

- 客户端继续复用 `PublishSettings.getCollabSecretRef()` 的现有 `publication_device` Key；现有有效 credential 只做 scope 并集迁移，保留原 scopes。
- 服务端继续持有唯一钉钉官方连接；凭据不进入客户端、Vault、源码、文档或日志。
- 后台常驻扫描、服务启动与首次绑定唤醒保留；客户端在线不是改名同步和状态读回前提。
- 删除/替换 0.7.16 的 `dingtalk_sheet_device`、设置区、设备 orders/requests、客户端预览/轮询、保护页/角色、整页准入、逐行 `move_dimension`、R2 末尾 add/copy/clear 整块搬迁。
- `needs_restructure` 与一次「整理同步」是唯一新增产品状态，不扩展成审批、租约、队列或通用锁系统。

## 聚焦验证反例

### 发布前 `static + mock + production_bytes_mock_api`

1. **A 首行反例**：两行从 `A/B1, 空/B2` 改为 B2、B1；断言准备写集只含变化 A/B 与 F，排序后同轮得到 `A/B2, 空/B1`，C/D/E 均未值写。
2. **第 201 行反例**：`rowCount=200`、`lastNonEmptyRow=3`；首次 `append_rows` 返回从第 4 行开始，不存在 `A201` 固定地址、`add_dimension` 或整块复制。
3. **空槽竞争**：预读末行为 10，团队在执行前写入 A11；`table_put(allowOverwrite=false)` 必须失败，A11 原值不变、无第二块。团队在块上插行后，旧固定地址非空或块不连续，必须受阻。
4. **新增不搬旧行**：新增一个 GVID 后，在进入维护排序前所有旧 E/GVID 的行号及 C/D 完全不变；操作日志中无 `copy_range`、`move_range`、`move_dimension`、`add_dimension`。
5. **改名并发勾选**：官方读后团队把 D 改为 true；改名请求只有 A/B，最终同 GVID 的 D 仍为 true。
6. **结构变化零写门禁**：无整理确认时，新增、删除、重排只产生 `needs_restructure`，官方写调用数为零。
7. **维护窗口边界**：确认窗口内正常执行能按 GVID 保留开始前已经提交的 C/D；窗口内已经提交并被 changeset 观察到的外部编辑必须进入 `maintenance_conflict`。另用“旧坐标编辑一直在途、到窗口结束后才提交”的反例证明当前工具无法检测或保证其 GVID 归属；该行为明确在产品约束外，测试不得把最终碰巧正确写成并发保护通过。
8. **unknown 四支**：新增、准备、排序、尾清理分别覆盖已执行/未执行；重复标记、部分状态均 fail closed，不盲重放。
9. **结构约束**：E/F 已有值、标记重复/缺失、插行造成间隙、技术列取消隐藏或改写时零写入；块外和其他页签逐字不变。
10. **旧机制退出**：没有专用凭据、设备排序、保护页、客户端轮询、每次新增整块搬迁；现有协作板发布 Key 与原发布接口保持可用。

### 目标页签明确后的真实验收

- `production_readonly`：真实中心快照与 GVKit 共同顺序一致；只读确认目标页签 E:F 可用及真实 lastNonEmptyRow，不写表格。
- `live_single_turn`：首次动态追加、checkbox 初始化、隐藏 E:F、官方读回；确认实际起始行紧邻当前内容而非 rowCount+1，块外不变。
- `live_multi_turn`：客户端关闭后自动改名；随后新增、删除、B1/B2 对调分别进入 `needs_restructure`，一次按钮完成整理；整理前已提交的多个 C/D 按 GVID 保留，新身份 false/false，删除身份尾行清空，其他区域不变。
- `live_multi_turn` 必须另做负例：一支在窗口内提交 C/D 并验证可观察冲突不结算，另一支把旧坐标编辑保持在途直至窗口结束后才提交，以实证当前能力缺口。无论碰巧结果如何，都不能扩大 R3 的保证，除非未来官方提供并实证逻辑行/条件写能力后另立新方案。
- `physical_device_user`：制作人确认「发布」和按需出现的「整理同步」是否可接受；未确认前不写“原始全自动体验已验收”。

## external_tool_interaction_gate 更新

### 门禁契约

- 目标工具：正式 source adapter、协作板后台、官方 `dingtalk-sheets`。
- 允许读取：指定根事项两层标题树、制作人给定工作簿页签列表、最终选择页签的 A:F 受管块与必要 revision/changeset。
- 允许写入：首次动态追加的新块；已确认块内的 A/B、E/F；仅新身份 C/D checkbox；结构维护时官方 `sort_range(A:F)`；仅已删除身份的尾行 A:F 清理。
- 禁止写入：存活 GVID 的既有 C/D 值、其他页签、块外单元格、无 binding 身份数据。禁止 add/copy/clear 整块搬迁。
- 外部副作用：创建 A:D 表格、隐藏 E:F、更新标题、在用户确认的短维护窗口内调整 A:F 行顺序并移除已删除身份。
- 凭据：客户端仅现有发布 Key；钉钉凭据仅服务端；任何凭据不落项目文档或日志。
- 输出路径：本方案文档；不新增状态目录。

### 事实来源与状态

- A/B 与目标顺序：正式中心原件 `gvkit-gvid-order-v1` 快照。
- C/D：正式目标页签当前官方单元格，按 E 列稳定 GVID 关联。
- 目标：官方 node/sheet 身份与唯一 binding 头标记。
- 成功：官方写后读回；客户端提示、HTTP 200、accepted、批次 success、数据库状态、revision 或 changeset 均不能单独证明。

状态流：`unbound -> syncing -> verifying -> synced`；结构差异进入 `needs_restructure`；用户确认后 `restructuring -> verifying -> synced`；目标/标记/空槽/连接问题进入相应 `blocked_*`；unknown 留在 `verifying`。任何受阻状态保留官方当前内容，不以客户端缓存重建。

### 当前门禁裁决

- 方案所需工具契约与代码可实施性只读核对：`PASS/AUTHORIZED`，验证等级 `static + production_readonly`；现有 `OfficialSession.call()` 可直接适配 `append_rows`、`table_put`、`sort_range`、`find_cells`，不需新服务或通用事务层。
- 进入实现：`BLOCKED`（`BLOCKED_PRODUCT_DECISION`），只因严格 C/D 保证需要接受一次短维护窗口这一产品取舍。
- 正式钉钉写入：`BLOCKED`（`BLOCKED_TARGET_SHEET`），三个候选页签尚未由制作人选择。
- 本方案没有执行钉钉写入、Vault 写入、提交或发布。

## 实施顺序（取舍被接受后）

1. 在现有 master 最小替换客户端、协作板服务端与 source adapter；完成上述聚焦验证，不写正式钉钉表格。
2. 按项目整体规则提交并发布当前整体状态；缓存、日志、凭据和运行数据不入库。发布不等于真实钉钉验收。
3. 目标页签明确后依次执行 `production_readonly -> live_single_turn -> live_multi_turn`，最后由制作人做真实设备体验。
