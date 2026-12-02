# 钉钉表格发布架构纠偏｜2026-11-28

GVKIT_DINGTALK_SHEET_SIMPLIFY_20261128_R2

制作人明确委托你接任 GVKit 唯一项目主控，推进「支持发布事项到钉钉文档表格并自动同步」的架构纠偏至正式发布及真实联调。原 0.7.16 已发布，原主控已不存在，GVKit 与协作板均未发现活动项目会话，现有 tracked 工作区干净。正式事项 GVID a98cf64d-68ad-4dae-9d31-c53775e8a6f2，Vault 安排/待执行/a98cf64d-68ad-4dae-9d31-c53775e8a6f2.md，已追加 2026-11-28 最新意图，development_completed:false。详细工程记录 dev/20261128-dingtalk-sheet-simplification.md。

最高意图：选事项、粘贴准确钉钉表格页签链接、点击发布，以后自动同步 A/B 两层标题，C/D 勾选由团队维护，按稳定事项身份保持对应，不覆盖无关数据。手机、电脑、iPad 只是入口；服务端统一管理绑定、钉钉授权与同步；复用现有身份认证，不让制作人每设备签发或手填专用发布凭据；不要求手工预设结构保护、特殊协作者角色或限制日常编辑。所谓保护仅是勾选正确对应、不误写其他页签或无关数据，不能借此做通用防御体系。真实不可解的官方接口限制才据证据找最简替代；不凭假设让整个功能受阻。后台不依赖客户端在线或 AI 每次同步。制作人提供文档链接见正式事项；先核实准确页签，未知目标不写，真实联调按明确授权执行；若需要制作人扫码、选页或真实审批，仅最小请求，其他工作继续。凭据不出现在对话、日志、源码或 Vault。

先独立从原始意图确定合理架构，再看旧实现可复用哪些正确成果；禁止让既有 GPT-6.2 方案、审核结论、错误旧代码牵引新方案。用独立 GPT-5.6 SOL High 专业方案会话，另用独立非六代专业会话进行必要对抗审核，再安排最小实现、独立代码审核、精确提交、正式发布及实际关键行为验证。不得选 GPT-6、6.1、6.2 任何变体或档位，包括所有子智能体、诊断、方案和审核；专业任务优先 GPT-5.6 SOL High，必要时 Gemini 4 Hydrogen。按正式 codex.web_console.session.create 路由显式选模，核对实际模型；不另建 GVKit 主控或并发写同一项目，不为旧实现叠加兼容架构，不做无关测试/回归、全库审计、额外功能。既有正确功能和数据保留。不要把“发布安装包成功”当作真实钉钉联调已完成。若有其他项目的必要配合，先核对唯一写入者，再协调。保存成果及证据到实际工程目录，简洁更新正式事项。此次主控只需协调专业工作，不代做专业设计或实现。持续推进至真正可用，不等待额外许可。通知仅真实制作人介入，且北京时间08:00–20:00。

## 06:14 实际主控接收

- 正式控制台 target `ct_88d33854d83bc487761d0318ddccd445`，tmux `codex-20261128-061431`，thread `01a21f13-1d58-71c2-8378-3447fa500751`，turn `01a21f13-38ae-7ae2-8586-9eaeb5d84956`。
- 原生 user transcript 已读回唯一标记 `GVKIT_DINGTALK_SHEET_SIMPLIFY_20261128_R2`，turn_context model=`gpt-5.6-sol`、effort=`medium`，active/Working。禁止重复投递或新建第二主控。

## 06:29 独立简化方案交付

- 方案会话 target=`ct_1a192c98db71c959aef52ea54394d8f1`，tmux=`codex-20261128-062912`，thread=`01a21f20-896f-71a1-82c9-54eef56eba6c`。
- 原生 rollout `session_meta.model.model` 与本轮 `turn_context` 均为 `gpt-5.6-sol`，`turn_context.effort=high`，实际模型证据符合 GPT-5.6 SOL High。
- 完整方案已落盘：`dev/20261128-dingtalk-sheet-simplification-solution.md`。
- 结论：客户端只提交事项、链接和明确页签，并复用现有 `publication_device` Key；中心原件直接提供有序两层标题；服务端后台在客户端离线时持续同步；官方表格读回是唯一成功事实。稳定 GVID 置于服务端自动创建的隐藏技术列，C/D 由官方页签读回并按 GVID 携带。删除专用设备凭据、保护页/特殊角色、指定设备排序确认、客户端轮询和逐行移动/整页重排。
- 未决阻塞：正式 `get_all_sheets` 已只读确认「设计案」=`kgqie6hm`、「调优」=`st-34423128-36208`、「检查项和关联系统」=`st-34423128-36209`，但制作人尚未选择目标页签。仅正式钉钉写入与真实联调 `BLOCKED`；实现、聚焦验证、项目整体提交和整体发布不受阻。

## 06:46 独立简化方案对抗审核

- 审核会话 thread=`01a21f2a-ce7e-7113-8735-0f11e96e5ed0`；原生 rollout `turn_context` 为 model=`gpt-5.6-sol`、effort=`high`。
- 完整审核：`dev/20261128-dingtalk-sheet-simplification-review.md`。
- 裁决：`FAIL`。
- 阻断摘要：现有正式 source sidecar 仅按 GVID 排序，方案尚未给出服务端可取得的“自御实际顺序”事实源；仅保存 `start_row`/技术列坐标无法在页签插行插列或块后新增数据后证明仍只写受管块；按槽位重写 A/B/C/D/身份会把官方读后由团队新勾选的 C/D 用旧快照覆盖，unknown 读回也无法发现。须补齐权威顺序、页签内唯一标记与每轮重新定位/安全扩容、C/D 最小写集合及经验证的原子或条件写语义后再审。

## 06:59 简化方案 R2 修订

- 标记：`GVKIT_DINGTALK_SHEET_SIMPLIFY_SOLUTION_REVISION_20261128_R2`。
- 依据独立审核的三个阻断点，只修订原方案 `dev/20261128-dingtalk-sheet-simplification-solution.md`；未编码、未提交、未发布、未写正式钉钉表格。
- 权威顺序：确认当前 sidecar 的 Python `sorted(GVID)` 不是已定义产品语义，GVKit 的 legacy 加载顺序也没有服务端可恢复事实；R2 正式定义客户端与 sidecar 共用的 `gvkit-gvid-order-v1`（legacy 在前、UUIDv7 在后、同类按原始 GVID UTF-8 字节升序），输出 `order_semantics` 与每个 parent 的 `ordered_child_gvids`，删除设备排序和扫描顺序决定权。
- 受管块：加入页签内唯一首尾标记、带 binding 前缀的行身份和排序键；数据库坐标仅作缓存，每轮必须用官方隐藏单元格精确查找重新定位并完整验证。首次创建和新增身份只使用严格原子 `batch_update` 在工作表末尾追加、调用前不存在的新行列；新增时复制执行时当前受管矩形、创建新身份并清旧址，不复用旧空槽；unknown 通过唯一标记在旧址/新址读回归类。
- C/D 与并发：核实当前官方接口有 `sort_range`、严格原子批次、revision/changeset 只读锚点，但没有 revision 条件写/CAS；因此所有存活 GVID 的既有 C/D 永不进入写 payload。改名只写 A/B，排序由官方整行重排，搬迁由官方复制当前矩形，新增只在调用前不存在的新行创建 `false/false`；删除已移除身份的整行不把缓存值写给其他 GVID。请求 unknown 一律先按唯一标记/GVID/排序键/A/B 读回，不盲重放。
- 官方语义与聚焦验收契约已写入原方案：覆盖 UUIDv7 + legacy 两层共同顺序、插行插列后的唯一重定位、技术列变化 fail closed、安全扩容、读后写前团队改变 C/D、unknown 已执行/未执行以及实际写集不含存活 GVID 的既有 C/D。

## 07:08 R2 独立对抗审核

- 审核会话：agent=`/root/simplification_r2_audit`，thread=`01a21f3e-0845-7b53-a965-5b417f38ddb2`，model=`GPT-5.6 SOL High`；未参与 R2 制作。
- 完整报告：`dev/20261128-dingtalk-sheet-simplification-r2-review.md`（SHA-256 `66ab8c03761ab17d16fb379c5e82cfe7f07e0468017d4a251c7292d4d451a273`）。
- 裁决：`FAIL`。共同顺序比较器事实源方向已补齐，但排序只移动整行会让 A 组标题停在旧首个 B 的行；严格 batch 不提供 revision/CAS，无法证明批次外预读的末尾固定坐标在执行时仍为新行列；每次新增搬迁整块既把当前候选页签的表推到第 201 行以后，也未证明在途 C/D 勾选会随 GVID 改到新坐标。
- 未决阻塞：先按报告三个聚焦反例修订方案，删除每次新增都搬整块的新复杂度；正式钉钉写入仍因目标页签未选保持 `BLOCKED`。本审核未写钉钉表格、Vault 或业务系统。

## 07:23 简化方案 R3 修订交付

- 标记：`GVKIT_DINGTALK_SHEET_SIMPLIFY_SOLUTION_REVISION_20261128_R3`；完整方案仍为 `dev/20261128-dingtalk-sheet-simplification-solution.md`，交付时 SHA-256 `50bdb7d0f231790b89beabd1308fdb37e676356a86486bb686bcc6308062ba16`。
- R2 三项已实质改写：目标组首 B 的 GVID 行在排序前先得到 A 标题，排序同轮得到正确 A/B；首次创建改用执行时动态 `append_rows`，新增改用单行 `table_put(allowOverwrite=false)`，删除第 201 行和整块搬迁；既有 C/D 从不进入值写 payload。
- 当前官方写接口没有 revision/CAS、逻辑行 ID、编辑锁或同事务 `sort_range`，服务端无法证明排序瞬间仍在途的旧坐标 C/D 编辑属于哪个 GVID，写后读回也不能恢复用户意图。R3 未伪造并发保证，收敛为唯一安全取舍：改名自动同步；新增/删除/重排进入 `needs_restructure`，用户确认短暂暂停勾选并点一次「整理同步」后再调整物理行。
- 实施门禁为 `BLOCKED_PRODUCT_DECISION`：制作人需接受上述短维护窗口，才能声称方案满足修订后的产品边界并进入实现；若坚持全自动且任意瞬间可勾选，当前能力不能同时保证 C/D 零错配。正式写入另因目标页签未选继续 `BLOCKED_TARGET_SHEET`。
- 已补齐逐单元格写集合、unknown 四阶段归类、结构冲突状态、三个 R2 反例及 external_tool_interaction_gate。未编码、未提交、未发布，未写钉钉表格或 Vault 业务数据。

## 07:29 R3 独立对抗审核

- 审核身份：agent=`/root/simplification_r3_audit`，thread=`01a21f53-e718-7b80-a249-013b939265b2`；未参与 R3 制作。冻结方案 SHA-256=`50bdb7d0f231790b89beabd1308fdb37e676356a86486bb686bcc6308062ba16`。
- 完整报告：`dev/20261128-dingtalk-sheet-simplification-r3-review.md`。
- 裁决：`PASS_WITH_PRODUCT_DECISION`。R3 已解决前两轮顺序事实源、唯一定位、C/D 最小写集、A/B 组首行、动态空槽和整块搬迁阻断；当前官方工具没有 revision/CAS、逻辑行身份、编辑锁或能把在途协作者旧坐标编辑纳入结构事务的更简单组合。
- 阻断：推荐的“结构变化时暂停勾选并点一次整理同步”虽是最小安全折中，但改变了“首次发布后持续自动同步”的最新产品工作流，必须由制作人决定；正式写入另继续受目标页签未选阻挡。
- 下一责任：主控向制作人提出一次最小三选一产品决定。决定前整体等待，不派实现、不提交、不发布“不含结构重排”的子集；若接受推荐项，再按冻结 R3 一次进入最小实现，目标页签明确后才进行正式写入。

## 08:51 GPT 网页监督纠偏

- 原意无需再选择手工「整理同步」。R3 审核未证明真实钉钉整行排序时有勾选错配，仅证明缺少外部未提交旧坐标编辑的形式化原子保证；不能以假设性风险整体停工。按正常官方整行操作、稳定 GVID、已有 C/D 不回写的自动同步路径继续。实际可复现且无法修正的错配才另行请制作人决定，不接受已知数据损坏，不承诺绝对零竞态。确认真实事项顺序，不为服务端便利改变现有 GVKit 顺序。页签未选仅阻塞该实表写入，不阻塞制作与发布。
- 已向原 target ct_88d33854d83bc487761d0318ddccd445 尝试正式续办指令 `GVKIT_DINGTALK_SHEET_SIMPLIFY_CONTINUE_20261128_0851`，CPU Guard 回执 `cpu_admission_denied`，accepted=false、mutation_started=false、accepted_chars=0，原主控仍 Ready；此次续办未进入会话。沿原身份恢复，禁止重复创建主控或绕开机制；有既有监督任务。

## 08:55 制作人最终裁决与制作已启动

- 最新裁决已保存到正式 Vault 事项（同一 GVID）：小团队私用，普通并发按处理顺序或任一结果生效，不要求精确点击时间、绝对原子性、零竞态；不暂停自动同步、不增加手工流程。目标为设计案 sheetId=kgqie6hm。
- 原项目主控 Ready/stalled，旧 CPU 预留仍阻塞。未创建第二主控、未绕过准入。GPT 网页监督直接将实现委托给已有空闲专业会话 `ct_cc7715b3dfeefd5d886032b80781b83e` / `codex-20261128-064025`，原 thread `01a21f2a-ce7e-7113-8735-0f11e96e5ed0`，turn `01a21fa6-5fb1-73e2-9a62-815f612cab00`，原生 user transcript 唯一标记 `GVKIT_DINGTALK_SHEET_IMPLEMENT_20261128_0855` 已确认，实际模型 GPT-5.6 SOL High。此会话是本轮唯一制作执行者，不是第二主控。既有审核 R3 的产品取舍已由制作人明确，不再循环方案审核。现有定时监督以本条为最新执行身份，跟进该会话而非重新派工。

## 制作人进一步澄清判断原则

同一标记的多端操作任一生效均为合法结果，本身不是风险，完全不需要仲裁或停工；真正违反意图的严重问题即使概率极低也必须解决。正式事项及全局开发原则已补充。保持既定功能范围和事项数据归属，不因例子额外开发反向同步。

## 09:13 会话协调核查

- 原项目主控 ct_88d33854d83bc487761d0318ddccd445 仍为 Ready/Goal stalled，未接收续办指令；专业制作会话 ct_cc7715b3dfeefd5d886032b80781b83e 为 Working，正在核查设计案实际页签，其他 GVKit 会话 Ready。当前未发现两个执行者同时制作。后续按制作人最新意图推进，不因普通会话之间的改动、可逆缺陷或提交部署归属问题停工，不另行恢复旧方案。
- 控制台 CPU Guard 修复已于 06:10 正式部署，但 08:51 原主控仍收到 cpu_admission_denied；09:12 原主控仍留有 execute reservation。此为控制台修复的剩余实际问题，不阻塞本轮专业会话制作。

## 09:43 专业实现候选冻结

- 本轮唯一实现 owner 已完成代码候选，未提交、未部署、未发布、未写 Vault，也未向正式钉钉发起任何写操作。`external_tool_interaction_gate` 在本候选阶段为 `NOT_REQUIRED`：只执行本地静态、mock 与生产代码路径 + mock API 验证；真实外部写及读回留给后续明确联调阶段。
- GVKit：发布弹窗只保留「选事项 → 粘贴带唯一 `sheetId` 的准确页签链接 → 核对 → 发布」及绑定后的状态、打开表格、停止同步、解除绑定；复用现有 `PublishSettings.getCollabSecretRef()` 对应的 `publication_device` Key，删除专用钉钉凭据配置、轮询排序、手工移除/整理确认与恢复预览决策链。客户端预览继续以首次加载顺序保存 legacy，同层 UUIDv7 按 ID 顺序；发布前内容变化会要求重新确认。
- 服务端：`/api/machine/sheets` 改为只接受 `publication_device` + `publication:first`；链接必须唯一、准确包含目标 `sheetId`，服务端再次核对链接页签与提交页签一致。旧 `dingtalk_sheet_device` 不再签发、不再认证，也不再出现在凭据列表；历史数据库仍可装载其惰性旧行以避免为本轮引入 schema 迁移，但该值没有任何调用或决策入口。
- 同步布局：新绑定状态不再含 `device/orders/requests/removals/order_version`；legacy 顺序只取首次客户端预览，UUIDv7 由服务端按 ID 排序。E 列改存稳定 GVID；已有身份的结构移动使用整行移动，保留该 GVID 的 C/D；标题更新只写 A/B；新身份才创建 `false/false`；消失身份隐藏并保留 C/D，恢复时按同一 GVID 复用。每次写前仍从中心原件复核，并在钉钉读回确认后才结算。
- 目标页安全：只接受空白页，或「设计案」当前已核实的简单示例形态（A1:C3：`事项/描述/已实现`，两行空白且 C 为未勾选复选框，D/E 为空）。只有完整匹配时才原子清理 A1:E3 并接管；任何无关值、额外结构、筛选、合并、图表、图片、透视表、条件格式、技术列或受管范围变化均 fail closed，不覆盖。之后受管范围为准确页签 A:E，E 隐藏且保存 GVID。
- 共享工作树冻结文件：GVKit `src/dingtalkSheet.ts`、`src/main.ts`、`tests/dingtalkSheet.test.ts`；协作板 `/root/collab-board/identity.py`、`sheet_api.py`、`sheet_axls.py`、`sheet_layout.py`、`sheet_sync.py`、`static/app.js`、`tests/test_sheet_sync.py`。GVKit diff：135 insertions / 212 deletions，SHA-256 `2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`；协作板 diff：183 insertions / 204 deletions，SHA-256 `cbfbdc38c78e1584989f47cc051c2efb11fa0aa6387590e7f201bc51c8e22f4f`。

### 验证证据

- 协作板聚焦测试：`PYTHONPATH=/opt/chatgpt-dev-mcp /opt/collab-board/venv/bin/python -m unittest tests.test_sheet_sync` → 21/21 PASS。覆盖准确页签链接、简单示例安全接管、稳定 GVID、C/D 随整行保持、legacy/UUIDv7 顺序、离线新增/删除/移动/改名、失败回滚、unknown 读回、停止/解除、共享 Key 与旧专用凭据拒绝/隐藏。
- GVKit 钉钉 + 原 `publication_device` 发布主路径：`node --experimental-strip-types --test tests/dingtalkSheet.test.ts tests/publishBindings.test.ts tests/publishDialog.test.ts tests/publishSecretSettings.test.ts tests/publishSettings.test.ts tests/publishWorkflow.test.ts tests/collabBoardCore.test.ts` → 108/108 PASS。
- 生产构建：`npm run build` → PASS（TypeScript noEmit + production esbuild）。
- 静态检查：两仓 `git diff --check` PASS；`node --check static/app.js` PASS。

### 尚未执行

- 按本会话边界，未 commit、未部署协作板、未升级 GVKit 版本、未发布 GitHub Release。
- 验证等级已达到 `static`、`mock`、`production_bytes_mock_api`；尚未达到 `live_single_turn`、`physical_device_user`。因此当前不能声称正式「设计案」页签已真实写入或自动同步已在线运行。
- 下一步应由主控接收本冻结候选，按项目整体规则完成必要代码核对、两项目提交/部署与 GVKit 发布，再在已明确授权的「设计案」`kgqie6hm` 上执行一次真实发布、官方读回和后台二次自动同步验证；正式写后再更新事项状态。

## 10:04 F1 两项独审阻断修正候选

- 唯一实现 owner 只修复独立代码审核的两项高严重度问题，保留两仓现有候选的其他正确成果；未提交、未部署、未发布、未写 Vault 或正式钉钉。`external_tool_interaction_gate` 仍为 `NOT_REQUIRED`：本轮只有本地源码、mock、生产代码路径测试和构建。
- 首次同步门禁：新绑定在创建时只持久化已核准的 legacy 顺序和根事项边界；后台首次推进不再以旧 `initial` 的标题或 UUIDv7 成员集合比较当前原件。兼容候选旧状态时，`initial.rows` 也只用于提取一次 legacy 顺序，当前标题、UUIDv7 新增/删除和结构变化均由最新中心快照决定；首次结算后删除 `initial`。根 GVID 和首次核准的根 parent 仍 fail closed。
- 示例接管预检：首次观察现在要求 `lastNonEmptyRow/Column` 精确为 `0/0` 或获准示例的 `3/3`，初始 `hiddenRows/hiddenCols` 为空、冻结行列为 0，并对 `A1:E3` 同时读取 raw/formula 视图。只有三列表头、两行空白、C2/C3 精确未勾选 checkbox、D/E 空白且无公式、链接/富文本等额外字段时才接管；第 4 行/列、隐藏/冻结、公式、链接或未知结构一律在写请求前阻断。
- 原子性：示例 `clear_range(A1:E3, all)` 与正式表头、技术列及首批内容初始化仍在同一次 `batch_update(continueOnError=false)`；发送前再次完整观察相同准入形态。模拟严格 batch 回滚时，页面值、隐藏状态及绑定结算均保持未写状态。

### F1 聚焦证据

- 协作板：`PYTHONPATH=/opt/chatgpt-dev-mcp /opt/collab-board/venv/bin/python -m unittest tests.test_sheet_sync` → **25/25 PASS**。新增直接反例覆盖：客户端离线且首次写前改名 + UUIDv7 新增；候选旧 `initial` 仅恢复 legacy 顺序；根边界变化阻断；额外第 4 行/列、hidden row/column、冻结、formula、hyperlink 阻断；示例清理 batch 失败零页面副作用。
- GVKit 指定 7 个聚焦测试文件 → **108/108 PASS**。
- GVKit `npm run build` → **PASS**（`tsc -noEmit -skipLibCheck` + production esbuild）。
- 两仓 `git diff --check` → **PASS**；协作板 `node --check static/app.js` → **PASS**。

### F1 新冻结身份与边界

- GVKit tracked diff 未改变：135 insertions / 212 deletions，SHA-256 `2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`。
- collab-board tracked diff：338 insertions / 208 deletions，SHA-256 `c702e3eb96a264ab3d6a044f890c5eb8eb81286153a837587139f75e9f35d4e2`。
- 验证等级：`static`、`mock`、`production_bytes_mock_api`。未验证：`production_readonly`、`live_single_turn`、`live_multi_turn`、`physical_device_user`；本候选不能证明正式「设计案」已写入、后台线上同步已运行或真机入口已验收。
- 必要下一步：由原独立审核者按上述冻结哈希复核两项 finding；复核通过后再由主控安排两项目整体提交/部署、GVKit 版本与 Release，以及获准目标 `设计案`（`kgqie6hm`）的真实首次发布、官方读回和客户端离线后的二次后台同步验证。

## 10:12 F1 独立复审回执

- 原独立审核者按 GVKit `2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`、collab-board `c702e3eb96a264ab3d6a044f890c5eb8eb81286153a837587139f75e9f35d4e2` 完成 fresh 复审，裁决 **FAIL**。
- 首轮首次同步卡死 finding 已消除；示例静态准入已加强，但最终观察后出现的无关值仍会被无条件 `clear_range(all)` 删除。另新增永久 `root_parent` 门禁会让同一稳定 GVID 合法改父后持续 `waiting_source`、零写入。
- 聚焦测试仍为 collab-board 25/25、GVKit 108/108，静态检查通过；两个遗漏反例均由隔离 mock 实际复现。未触碰业务代码、提交、部署、发布、正式钉钉或 Vault。
- 完整报告：`dev/20261128-dingtalk-sheet-simplification-code-rereview.md`，SHA-256 `0fae3cdb46239a2a34c6747e369ac35ea88121a34a56679bcc552e0b9b59d169`。须消除无条件示例清理窗口并删除根 parent 永久门禁后重新冻结复审。

## 10:23 F2 两项复审阻断修正候选

- 示例页不再发送 `clear_range`，也不再覆盖 A1:E3。获准的三行示例原样保留，受管表从第 4 行开始；空白页仍从第 1 行开始。首次受管块先用官方 `table_put(allowOverwrite=false)` 预留完整 A:E 区域，因此最终观察后目标区只要新出现任一非空值，官方会在执行时拒绝整次预留且原值不变。示例区 D2 等受管块外的新内容不在写集合内，会原样保留。
- 条件预留成功后，复选框与隐藏技术列由严格格式批次完成；若格式批次回滚或回执不明，pending 会按稳定 mark/GVID 识别只含本次数据的 provisional 块，继续完成格式并以正式读回结算，不重复预留或清理用户内容。受管块实际起始行随绑定持久化，后续改名、新增、移动、隐藏及 mark 更新全部使用该偏移。
- 绑定生命周期只由稳定根 GVID 识别；创建时仍核客户端确认的根和预览一致，后台结算后不再把首次 parent 当不可变身份。同一根事项合法改父、客户端离线时，原绑定继续同步其两层标题和 UUIDv7 新增。
- 直接反例已加入：最终 observe 后 D2 写入 `UNRELATED` 仍保留；受管首行 D4 临时写入 `UNRELATED` 时条件预留被拒绝且零覆盖/零结算；预留成功而格式批次回滚后可安全恢复；首批成功后根 GVID 不变、合法改父并离线改名/新增仍继续同步。

### F2 验证与冻结身份

- collab-board：`PYTHONPATH=/opt/chatgpt-dev-mcp /opt/collab-board/venv/bin/python -m unittest tests.test_sheet_sync` → **28/28 PASS**。
- GVKit 指定 7 个聚焦测试文件 → **108/108 PASS**；`npm run build` → **PASS**。
- 两仓 `git diff --check`、协作板 Python 编译检查及 `node --check static/app.js` → **PASS**。
- GVKit tracked diff 未改变：SHA-256 `2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`。
- collab-board tracked diff：497 insertions / 239 deletions，SHA-256 `c27dd4e6316506819698b7500ab84794411c5ceeacfe0a22ae3a75798bb0a21a`。
- 本轮仍只有本地源码、mock、正式工具 schema 只读核对和生产构建，`external_tool_interaction_gate=NOT_REQUIRED`；未提交、部署、发布，未写正式钉钉或 Vault。验证等级仍为 `static`、`mock`、`production_bytes_mock_api`，正式 `设计案` 写入、线上后台多轮同步和真机体验尚未执行。
- 下一步：原独立审核者按上述两仓冻结哈希 fresh 复审；通过后由主控继续项目整体提交/部署、GVKit Release 与已授权 `设计案`（`kgqie6hm`）真实联调。

## 10:27 F2 独立复审回执

- 原独立审核者按 GVKit `2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`、collab-board `c27dd4e6316506819698b7500ab84794411c5ceeacfe0a22ae3a75798bb0a21a` 完成 fresh 复审，裁决 **PASS**。
- 示例 A1:C3 保留；D2 晚到值存活，D4 竞争值使 `table_put(allowOverwrite=false)` 拒绝且零覆盖，partial 块按稳定 mark/GVID 恢复格式并结算。稳定根合法改父后，离线改名与 UUIDv7 新增继续自动同步。
- collab-board 28/28、GVKit 108/108、类型及静态检查均通过；未发现新增人工步骤、永久恢复机制或其他实质回归。验证仅达 `static`、`mock`、`production_bytes_mock_api`，未触碰业务代码、提交、部署、发布、正式钉钉或 Vault。
- 完整报告：`dev/20261128-dingtalk-sheet-simplification-code-rereview-f2.md`，SHA-256 `f0dcec9be644293268f42074fa06ae0f4f20bbb5614ae450feecc8dec15c9e75`。主控可继续两项目整体提交/部署和 GVKit 发布，随后须以正式 `设计案` 官方读回完成真实联调。

## 10:33 F2 二次独立复审回执

- 二次 fresh 复审按相同冻结哈希核对，裁决 **FAIL**。四个指定 F2 反例均通过，但发现容量不足的首次发布回归：planner 先生成 `add_dimension`，sender 因 `table_put` 不再位于首操作而把它塞入官方 `batch_update`；现行批处理子操作不支持 `table_put`，合法大首批会稳定失败。
- collab-board 28/28、指定 F2 反例 4/4、GVKit 108/108、生产构建与静态检查均通过；独立生产路由反例实际得到 `batch_update` 内含 `add_dimension, table_put, set_cell_range, update_dimension`。两仓冻结 diff 哈希未漂移。
- 完整报告：`dev/20261128-dingtalk-sheet-simplification-code-rereview-f2-r2.md`，SHA-256 `024906a7597248e0021207049dc0be7a67a0b13a689688055bef7acfc0d80362`。只需修正首次扩容与条件预留的 RPC 路由并补直接反例，重新冻结复审；当前不可提交、部署、发布或正式联调。

## 10:40 F3 扩容预留路由修正候选

- `OfficialSession.write` 不再假定 `table_put` 位于首操作；它按实际索引保持计划顺序，依次发送前置严格批次、独立 `table_put(allowOverwrite=false)`、后置严格批次，且拒绝多个条件预留。扩容回滚会停止在首批次，条件预留拒绝会停止后续格式写，预留成功但格式回滚仍保留既有 `partial` 恢复语义。
- 新增容量不足生产路径反例：`start=4`、`capacity=2` 时 planner 仍生成 `add_dimension, table_put, set_cell_range, update_dimension`，sender 实际 RPC 顺序为 `batch_update(add_dimension) → table_put → batch_update(set_cell_range, update_dimension)`；两个 `batch_update.operations` 均断言不含 `table_put`，并以正式读回结构完成结算验证。
- 协作板聚焦套件 **29/29 PASS**；指定 F2 四个反例 **4/4 PASS**；两仓 `git diff --check`、协作板 Python AST 语法检查及 `node --check static/app.js` PASS。GVKit 未改动，未重复运行其 108 个测试或生产构建。
- 新冻结身份：GVKit tracked diff SHA-256 `2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`；collab-board tracked diff 为 597 insertions / 240 deletions，SHA-256 `1c6fe26cbbf781bc49714802f35ac078a15e3843275c1ac0150e4f5a5736793c`。
- `external_tool_interaction_gate=PASS/AUTHORIZED` 仅覆盖本地生产代码路径 + mock API；未使用凭据，未执行正式钉钉读写、部署、发布或 Vault 写入。验证等级为 `static`、`mock`、`production_bytes_mock_api`；`production_readonly`、`live_single_turn`、`live_multi_turn`、`physical_device_user` 均未验证。本候选等待原独审者按新哈希复核。

## 10:43 F3 独立复审回执

- 独立审核者按 GVKit `2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`、collab-board `1c6fe26cbbf781bc49714802f35ac078a15e3843275c1ac0150e4f5a5736793c` 完成 fresh 复审，裁决 **PASS**。
- 容量不足时生产 sender 已保持 `batch_update(add_dimension) → table_put → batch_update(set_cell_range, update_dimension)`；任一批次均不含 `table_put`。前置回滚、预留拒绝、后置回滚后的 partial 恢复与最终正式读回语义均通过，恢复 `finish` 不重复扩容。
- collab-board 29/29、F3 容量反例 + F2 四反例 5/5、GVKit 108/108、生产构建及静态检查均通过；未触碰业务代码、提交、部署、发布、正式钉钉或 Vault。
- 完整报告：`dev/20261128-dingtalk-sheet-simplification-code-rereview-f3.md`，SHA-256 `3205ef5a325eef2aec9f2f14c0fcd95ce49e199fc87346fb0bc68344d6ef637c`。主控可继续两项目整体提交/部署和 GVKit 发布，随后须以正式 `设计案` 官方读回完成真实联调。

## 10:50 项目提交、部署与 0.7.17 正式发布回执

- collab-board 已在 `master` 提交 `28f172ba5bcd7ee6bc01edee46e11a23aeaaf54b`；该提交相对父提交的完整 diff SHA-256 为 `1c6fe26cbbf781bc49714802f35ac078a15e3843275c1ac0150e4f5a5736793c`，与 F3 冻结候选精确一致，工作区干净。
- 正式 `/opt/collab-board/runtime` 相关运行文件与 `28f172b` 逐字节一致；`collab-board.service`、`collab-board-source.service`、`collab-board-source.socket` 均为 active，loopback `/healthz` HTTP 200。正式库 `user_version=2`、`foreign_key_check=0`，原五表计数仍为 accounts 6、credentials 10、publications 3、grants 0、operation_receipts 5，新增 `sheet_bindings` 为 0。公网 health 匿名请求仍按既有授权边界返回 401。
- GVKit 已在 `master` 提交 `c0a1ecdc3d10770c58e6830b4102fed778ba761c`，业务文件子集 diff SHA-256 为 `2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`，与 F3 冻结候选精确一致；同提交把版本升级为 `0.7.17`。Node 24 生产构建通过。
- 发布前对 `src/`、`tests/`、`README.md` 和实际 `main.js`、`manifest.json`、`styles.css` 共 95 文件、2,010,054 字节做 10 秒/单文件 2 MB/总量 20 MB 有界扫描：凭据格式与私钥命中 0；本轮修改未新增未知完整 URL 主机，生产 bundle 的历史主机集合与已准入 0.7.16 一致。仓库保持 public，公开 `master` 与 `0.7.17` 标签均指向准确提交，原防误推 pushurl 封锁保持不变。
- 正式 Release：<https://github.com/guozeus/gvkit/releases/tag/0.7.17>，Release ID `461253868`，`draft=false`、`prerelease=false`，target 为准确提交。匿名下载三个且仅三个资产均 HTTP 200 并与本次生产构建逐字节一致：`main.js` 581,665 字节、SHA-256 `0b3b12b1e0a098639eade067cbc1f3d69b0b4dae4c0942b98fded277e3f29992`；`manifest.json` 277 字节、SHA-256 `cb4b04c5f7b3f792abcb8c63f83df4db81e91d801e96bbc51184d53647752548`；`styles.css` 52,312 字节、SHA-256 `7994187e749c21737dc6daebc070f8fcb787d5237ccd731658353770893ad94c`。匿名 raw master manifest 也与本地逐字节一致。
- 本发布任务没有写正式「设计案」页签、没有写 Vault 正式事项、没有发送钉钉通知。发布链路和生产部署已验证；`live_single_turn`、客户端离线后的 `live_multi_turn` 及 `physical_device_user` 仍未验证，不能据此声称正式表格自动同步或真机体验已经验收。

## 11:05 正式页签 production_readonly 与最小修正门禁

- `external_tool_interaction_gate=PASS/AUTHORIZED`：目标工具为已部署 collab-board 生产链路、钉钉官方表格服务与最终正式 Vault 事项；允许范围仅为根 GVID `a98cf64d-68ad-4dae-9d31-c53775e8a6f2`、文档 `MNDoBb60VL92ewGZunaa1oGbJlemrZQ3` 的唯一目标页签「设计案」`kgqie6hm`、以及成功后的同一事项短附注和 `development_completed`。凭据只复用既有 `publication_device` 与生产钉钉连接，不读取、输出或复制明文。accepted/queued/本地回显均不是成功；钉钉官方读回和生产绑定结算才是成功事实。共享事项路由已读回 `arrange.execute_direct_children`，source SHA-256 `249e870022c469b9b65a95c42cf36cfcb12bcd1f45738e73c205df0526e736c8`。
- 官方只读确认工作簿仍只有「设计案」`kgqie6hm`、「调优」`st-34423128-36208`、「检查项和关联系统」`st-34423128-36209`，本轮只核对前者。目标页 A1:C3 的 `事项/描述/已实现`、两行空白和 C2/C3 未勾选 checkbox 与获准示例精确一致；D/E 与 A4:E20 为空，无合并、分组、隐藏行列、筛选、筛选视图、浮动图表、浮动图片或透视表。
- 同一官方读回发现此前工程假设遗漏的真实结构：首行冻结 `frozenRowCount=1`；存在唯一条件格式 `cf-rule-34423128-36422`，范围 `B2:C200`、公式 `C2:C200`、样式为浅黄色背景和棕色字体。它是该获准示例的既有呈现规则，覆盖示例数据区并随 C 列状态显示，但不写单元格值，也不妨碍受管区从第 4 行开始；生产同步的 `table_put`、单元格值/checkbox、行移动和 E 列隐藏均无修改或删除条件格式的操作。
- 当前部署的 `OfficialSession.observe` 对任何首次冻结与任何条件格式一律拒绝，因此即使建立绑定也会稳定进入 `target_changed`。生产 SQLite 已再次只读核对：`sheet_bindings=0`、本目标绑定为 0，活跃 `publication_device` 为 1；没有外部写、没有 unknown 请求、没有需要重放的 binding/request 身份。
- 主控已要求继续最小修正：只允许上述已核实示例同时具有首行冻结和这条精确条件格式，并在同步过程中保留二者；空白页规则不变，任何其他冻结、条件格式或额外结构继续 fail closed。本轮先实现本地代码与直接反例，不提交、不部署、不重试正式写、不写 Vault。

## 11:12 正式返回形态兼容候选

- 继续按同一正式只读事实核对发现：官方 `get_all_sheets` 使用 `sheetId`；`get_sheet` 的 `lastNonEmptyRow/Column` 是 0-based，同时提供可作为一贯事实源的 1-based `nonEmptyRange.lastRow/lastColumn`；无筛选返回 `criteria:{}`；图表、图片、透视表以 `totalCount:0` 表示不存在，其中图表/透视表列表仍可能带空占位对象；示例表头带精确 `cellStyles`，未勾选 checkbox 的 raw/formula value 为字符串 `false`。旧生产读取器对这些真实形态均会 fail closed，发布前测试 fixture 未覆盖。
- 最小候选只改 `/root/collab-board/sheet_axls.py` 与 `tests/test_sheet_sync.py`：兼容 `sheetId` 并拒绝 id 冲突；优先使用 `nonEmptyRange`，缺失时保留既有本地形态；只接受官方明确的无筛选与 `totalCount=0`；只允许已核实示例的精确首行冻结、唯一条件格式非空语义、表头样式和 checkbox 形态。任何不同冻结、额外/变化条件格式、非零浮动结构、筛选、未知字段或其他页签仍拒绝。
- 已核实同步写集不包含任何创建、更新或删除条件格式的操作，也不修改冻结；示例受管区仍从第 4 行开始。直接反例同时证明首次准入与写后 `start=4` 读回接受真实官方形态，且条件格式范围变化、第二条规则、非空筛选、非零图表、冻结行数变化与冲突 sheet id 均被拒绝。
- 验证：collab-board 聚焦套件 **30/30 PASS**；新增/相邻协议反例 **3/3 PASS**；GVKit 指定 7 个聚焦文件 **108/108 PASS**；GVKit `npm run build` PASS；collab-board Python AST、`node --check static/app.js` 与两仓 `git diff --check` PASS。
- 冻结身份：GVKit `HEAD=c0a1ecdc3d10770c58e6830b4102fed778ba761c` 且 tracked diff 为空，SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`；collab-board `HEAD=28f172ba5bcd7ee6bc01edee46e11a23aeaaf54b`，tracked diff 为 2 文件、235 insertions/18 deletions，SHA-256 `6464f73cf577777f7415d66963e16bfac521e735f860cd2f622b9263e4a1a5b2`。
- 当前验证等级新增 `production_readonly`，候选代码验证为 `production_bytes_mock_api`；尚未达到 `live_single_turn`、`live_multi_turn` 或 `physical_device_user`。本轮没有部署候选、创建绑定、调用正式写、修改正式页签或写 Vault；下一步先由主控安排当前候选复核与项目整体提交/部署，之后才可沿原目标重试真实联调。

## 11:18 正式返回协议兼容独立复审回执

- fresh 审核按 collab-board `HEAD=28f172ba5bcd7ee6bc01edee46e11a23aeaaf54b`、冻结 diff SHA-256 `6464f73cf577777f7415d66963e16bfac521e735f860cd2f622b9263e4a1a5b2` 与 GVKit `HEAD=c0a1ecdc3d10770c58e6830b4102fed778ba761c` 完成，裁决 **FAIL**。
- 发现 4 项 fail-open：`totalCount=0` 会掩盖列表中的真实浮动对象；`nonEmptyRange.lastRow/lastColumn` 会掩盖与 `range`、`lastCell` 或 0-based `lastNonEmpty*` 的冲突；已接管 `start=4` 页可在冻结和条件格式同时消失后退化为 plain 并继续同步；旧 `filter:null` 会掩盖同一回执中的非空 `criteria`。
- collab-board 30/30、新增及相邻协议测试 3/3、GVKit 108/108、GVKit 生产构建与静态检查均 PASS；5 个独立内存 mock 变体均错误得到 `observe=True`，说明现有测试未覆盖上述矛盾形态。
- 写计划本身保持正确：示例 A1:C3 不在写集合，受管区仍从第 4 行开始，未生成冻结或条件格式变更，C/D/E 语义未见回归。验证仅为 `static`、`mock`、`production_bytes_mock_api`；本复审没有提交、部署、正式钉钉/Vault 写入或通知。
- 完整报告：`dev/20261128-dingtalk-sheet-live-protocol-review.md`，SHA-256 `c4a3adbdf0516848aafc3c4e5849bed56b636f7639a6ff9217ee712871b88d7c`。须收紧 4 项归一化/状态约束、补直接反例并 fresh 复审 PASS 后，才可提交部署或重试正式写。

## 11:23 正式返回协议 4 项 fail-open 修正候选

- 只改 `/root/collab-board/sheet_axls.py` 与 `tests/test_sheet_sync.py`：`totalCount=0` 现在仍要求对应正式列表存在，且只接受已核实的图表/图片/透视表空列表或精确空占位；旧/新同义列表同时出现时必须都为空。真实对象、缺失列表、非零计数或同义字段冲突均拒绝。
- 正式 `nonEmptyRange` 现在要求 `range`、`lastCell`、`lastRow`、`lastColumn` 四字段完整且相互一致，并与顶层 0-based `lastNonEmptyRow/Column` 一致；只有整个 `nonEmptyRange` 键缺失时才保留既有旧 mock 兼容。字段缺失、坐标冲突或额外非空范围均拒绝。
- 已持久化的受管起始行 `start=4` 直接作为获准示例结构身份；后续每次观察都必须仍为 `frozenRowCount=1` 且保留精确唯一条件格式。冻结变化、规则变化或两者同时消失均进入 `target_changed`。空白页从第 1 行接管的 plain 规则不变，没有新增状态字段或人工恢复流程。
- `filter` 与 `criteria` 同时出现时分别都必须为空；任一非空、缺失全部已知字段或相互冲突均拒绝。写计划保持不变：不写冻结/条件格式/A1:C3，受管区仍从 A4 开始，C/D checkbox 与隐藏 E 列语义不变。
- 直接反例覆盖：图表/图片/透视表的真实对象和列表缺失、旧新列表冲突；范围 0-based 冲突、`range/lastCell` 冲突及字段缺失；冻结/规则分别变化与同时消失；`filter:null` 掩盖非空 `criteria`。原正式只读 fixture 与合法旧 fixture 继续通过。
- 验证：collab-board `tests.test_sheet_sync` **30/30 PASS**；新增/相邻协议聚焦 3/3 PASS；GVKit 指定 7 文件 **108/108 PASS**；GVKit `npm run build` PASS；collab-board Python 编译、`node --check static/app.js` 与两仓 `git diff --check` PASS。
- 冻结身份：collab-board `HEAD=28f172ba5bcd7ee6bc01edee46e11a23aeaaf54b`，tracked diff 仅上述 2 文件、315 insertions/21 deletions，SHA-256 `3f8bff5711b7b7dd8ae5c004efdba465ad744411c42c05f092810224450dc2f3`；GVKit `HEAD=c0a1ecdc3d10770c58e6830b4102fed778ba761c` 且 tracked diff 为空。
- `external_tool_interaction_gate=NOT_REQUIRED`：本轮仅本地源码、mock、生产代码路径测试、构建和工程台账；未使用凭据，未提交、部署、创建绑定、重试正式钉钉写或修改 Vault。验证等级为 `static`、`mock`、`production_bytes_mock_api`；继承此前 `production_readonly` 事实，`live_single_turn`、`live_multi_turn`、`physical_device_user` 仍未验证。下一步为 fresh 独立复审此冻结候选。

## 11:28 4 项修正版 fresh 独立复审回执

- 按 collab-board `HEAD=28f172ba5bcd7ee6bc01edee46e11a23aeaaf54b`、冻结 diff SHA-256 `3f8bff5711b7b7dd8ae5c004efdba465ad744411c42c05f092810224450dc2f3` 与 GVKit `HEAD=c0a1ecdc3d10770c58e6830b4102fed778ba761c` 完成复核，裁决仍为 **FAIL**。
- 原 5 个直接 fail-open 变体现均正确拒绝；正式精确 live fixture、approved seed `start=4` 写后观察与既有写集继续通过。但 fresh 相邻反例发现 3 项阻断：当前 `floatCharts/floatImages` 或正式透视空占位缺少 `totalCount` 时仍被接受；缺 `nonEmptyRange` 的 live 响应会误走旧 mock 1-based 分支，把 0-based F6 误判成期望 E5；plain 三行示例首次获准并推导 `start=4`，首次写后却因 presentation 非 approved 而永久无法结算。
- 绑定状态核对：approved seed 的 pending/state 均会持久化 `start=4`，后续精确规则保持正确；空白页 `start=1 plain` 也未见回归。问题集中在代码仍允许首次 plain 三行示例，却没有持久化 presentation 身份；现有自定义 Page 集成测试绕过 `OfficialSession`，未捕获写后永久 pending。既有 production_readonly 事实显示当时正式库 `sheet_bindings=0`，没有已知真实旧绑定，但候选自身仍可新建该失败状态。
- 验证：collab-board 30/30、协议聚焦 3/3、GVKit 108/108、GVKit 生产构建与静态检查全部 PASS；冻结哈希未漂移。本轮未修改业务代码、提交、部署或触碰正式钉钉/Vault。
- 完整报告：`dev/20261128-dingtalk-sheet-live-protocol-rereview.md`，SHA-256 `5a439d717fe2c8f94f32affa8a88b74b6362d98d40f1db3f96b075329420e5af`。须修复 3 项并补直接状态序列反例后重新冻结复审；当前不得提交、部署或重试正式写。

## 11:34 第二轮 3 项协议与展示身份修正候选

- 外部回执现在必须被整个观察组合证明为同一明确协议：legacy 仅接受旧 `charts:[]`、`images:[]`、`pivotTables:[]` 与 `filter:null`；live 必须同时具备 `totalCount=0`、对应当前列表的精确空形态和 `criteria:{}`。当前列表缺计数、正式透视空占位缺计数、live/legacy 混搭或任一非空/冲突均 fail closed。
- 范围归一化按协议分支：live 必须有完整且自洽的 `nonEmptyRange` 并与 0-based `lastNonEmpty*` 一致；legacy 必须没有 `nonEmptyRange`，才按旧 fixture 的 1-based 坐标解释。直接反例证明 live 缺 `nonEmptyRange` 且顶层为 5/5 时不会再把 F6 误判成 E5。
- 首次三行示例观察会产出 `plain_example` 或 `styled_example` 展示身份；该身份在写前进入 pending、确认后进入 binding state，重试、provisional 恢复和后续同步都按同一身份检查。plain 示例可从首次观察走到 `start=4` 写后结算；styled 示例任何冻结/条件格式降级继续拒绝。
- 已部署旧版本产生的无展示身份 `start=4` 记录只可能来自 plain 示例，下一次成功同步按 `plain_example` 归一化并持久化；未知展示身份、身份与当前页面冲突或 start=1 携带展示身份均拒绝。不新增人工流程、数据库列或迁移任务。
- 直接反例覆盖缺计数的三种当前列表、live 缺 `nonEmptyRange` 的 0-based 越界、plain 首次/写后完整状态序列、styled 身份降级，以及旧 `start=4` plain 绑定无身份后的自动归一化。写计划未改变，仍不触碰冻结、条件格式或 A1:C3。
- 验证：collab-board 全套 **30/30 PASS**；协议/展示身份聚焦 **4/4 PASS**；GVKit 指定 7 文件 **108/108 PASS**；GVKit `npm run build` PASS；collab-board Python 编译、`node --check static/app.js` 与两仓 `git diff --check` PASS。
- 冻结身份：collab-board `HEAD=28f172ba5bcd7ee6bc01edee46e11a23aeaaf54b`，tracked diff 仅 `sheet_axls.py`、`sheet_sync.py`、`tests/test_sheet_sync.py`，414 insertions/31 deletions，SHA-256 `cb35487d798925ec372902c19bba5e170fed9fa4774370c632aa9df3b73a9aa9`；GVKit `HEAD=c0a1ecdc3d10770c58e6830b4102fed778ba761c` 且 tracked diff 为空。
- `external_tool_interaction_gate=NOT_REQUIRED`：本轮仅本地代码、mock、生产代码路径测试、构建和工程台账；未使用凭据，未提交、部署、创建绑定、调用正式钉钉或修改 Vault。验证等级为 `static`、`mock`、`production_bytes_mock_api`，继承已有 `production_readonly` 事实；`live_single_turn`、`live_multi_turn`、`physical_device_user` 仍未验证。下一步为 fresh 独立复审新冻结候选。

## 11:43 第二轮修正版 fresh 独立复审回执

- 按 collab-board `HEAD=28f172ba5bcd7ee6bc01edee46e11a23aeaaf54b`、冻结 diff SHA-256 `cb35487d798925ec372902c19bba5e170fed9fa4774370c632aa9df3b73a9aa9` 与 GVKit `HEAD=c0a1ecdc3d10770c58e6830b4102fed778ba761c` 完成复核，裁决仍为 **FAIL**。
- 上轮 3 项已实质修复：live 强制完整 `totalCount`/当前列表及 `nonEmptyRange`；plain/styled 身份可贯穿 pending、state、重启/unknown 与旧 `start=4` 兼容；写集、回滚/partial、停止/解除和后台推进未见回归。
- 唯一阻断是同一回执中的空键混搭仍会放行：`{totalCount:0,floatCharts:[],charts:[]}` 与 `{criteria:{},filter:null}` 在完整正常 live fixture 中都错误得到 `observe=True`，不满足 live/legacy schema 必须明确禁止混搭的本轮标准。
- collab-board 30/30、聚焦 8/8、GVKit 108/108、GVKit 生产构建与静态检查全部 PASS；独立反例失败说明现有测试缺少“双方均为空”的同回执混搭。未修改业务代码、提交、部署或触碰正式钉钉/Vault。
- 完整报告：`dev/20261128-dingtalk-sheet-live-protocol-rereview-r2.md`，SHA-256 `8ef08f6e875abb73cd32d23b70e219b71d744de7ad5055005d7ca70e17321b55`。只需让 live 形态在 legacy 别名键出现时直接拒绝并补两项反例，重新冻结复审；当前不得提交、部署、创建绑定或重试正式写。

## 11:48 同回执 live/legacy 空键混搭最小修正候选

- 只收紧 `/root/collab-board/sheet_axls.py` 的协议分类：带 `totalCount` 的 live 图表/图片回执只要出现对应 `charts`/`images` legacy 别名键即拒绝，不再因别名值为空而放行；带 `criteria` 的 live 筛选回执只要同时出现 `filter` 即拒绝。`pivotTables` 在两套已核实协议中使用同一键，仍由 `totalCount` 是否存在及全工具 mode 一致性区分。pure live 与 pure legacy 形态继续通过，身份状态机、展示身份、写计划、回滚/恢复、停止/解除及后台推进均未修改。
- `tests/test_sheet_sync.py` 已补两个生产 `OfficialSession.observe()` 路径直接反例：`{totalCount:0,floatCharts:[],charts:[]}` 与 `{criteria:{},filter:null}` 现在均返回 false；同一 fixture 的正常 pure live 继续通过，既有 legacy fixture 继续通过。
- 验证：collab-board 全套 **30/30 PASS**；协议/身份/回滚/停止/后台推进聚焦 **8/8 PASS**；GVKit 指定 7 文件 **108/108 PASS**；GVKit `npm run build` PASS；collab-board Python 编译、`node --check static/app.js` 与两仓 `git diff --check` PASS。
- 冻结身份：collab-board `HEAD=28f172ba5bcd7ee6bc01edee46e11a23aeaaf54b`，tracked diff 仅 `sheet_axls.py`、`sheet_sync.py`、`tests/test_sheet_sync.py`，416 insertions/31 deletions，SHA-256 `fa78b3abaa676b57353732c0c319c1806ffcaf282d5b9577e62b9e68be780d62`；GVKit `HEAD=c0a1ecdc3d10770c58e6830b4102fed778ba761c` 且 tracked diff 为空。
- `external_tool_interaction_gate=NOT_REQUIRED`：本轮只使用本地源码、内存 mock、生产代码路径测试、构建和工程台账；未使用凭据，未提交、部署、创建绑定、调用正式钉钉、修改 Vault 或发送通知。验证等级为 `static`、`mock`、`production_bytes_mock_api`；此前 `production_readonly` 事实仅继承，修正后的 `live_single_turn`、离线后二次自动同步及 `physical_device_user` 仍未验证。下一步仅为 fresh 独立复审此冻结候选。

## 11:51 最终 fresh 独立复审回执

- 按 collab-board `HEAD=28f172ba5bcd7ee6bc01edee46e11a23aeaaf54b`、冻结 diff SHA-256 `fa78b3abaa676b57353732c0c319c1806ffcaf282d5b9577e62b9e68be780d62` 与 GVKit `HEAD=c0a1ecdc3d10770c58e6830b4102fed778ba761c` 完成 final fresh 复审，裁决 **PASS**。
- R2 两个直接反例及系统协议矩阵均通过：live+legacy chart/image/filter、跨工具 mode 混用、缺 `totalCount`、缺 `nonEmptyRange`、范围/结构冲突均拒绝，pure live 与 pure legacy 正常。`pivotTables` 两协议使用同一列表键，由计数和全局 mode 区分。
- `get_all_sheets` 的同值 `id/sheetId` 共存及不同条目使用等价字段经完整目标链路判断为合法兼容：字段值冲突立即拒绝，重复目标在 `/targets` 与 publish 因匹配数不为 1 而拒绝；唯一准确 ID 不会导致错页、冲突吞没或任意选择，因此不把合法状态误称为风险。
- plain/styled 身份、pending/state、重启/unknown、旧 `start=4`、写集、回滚/partial、停止/解除和后台推进均通过；collab-board 30/30、聚焦 8/8、GVKit 108/108、生产构建与静态检查全部 PASS。未修改业务代码、提交、部署或触碰正式钉钉/Vault。
- 完整报告：`dev/20261128-dingtalk-sheet-live-protocol-rereview-r3.md`，SHA-256 `5311df2a94d363dd1f49f8b9470842f69c98fc4cf9696bd92fa4abf61d71f9de`。本候选可继续项目整体提交、部署并沿唯一正式目标重试真实写；正式读回、绑定结算、离线后二次同步和真机体验仍须在后续真实验收中确认。

## 11:55 正式协议兼容修正版提交与部署回执

- 提交前 tracked diff 仍仅为 `sheet_axls.py`、`sheet_sync.py`、`tests/test_sheet_sync.py`，SHA-256 `fa78b3abaa676b57353732c0c319c1806ffcaf282d5b9577e62b9e68be780d62`，与 R3 PASS 冻结候选精确一致；collab-board 已在 `master` 提交 `7d1262f2acd51ad8882da55421f75a1041bd04f6`（`Fix DingTalk sheet protocol compatibility`），工作区干净。
- 沿项目现有增量部署 helper 的原子 `install()` 只更新正式 runtime 的 `sheet_axls.py` 与 `sheet_sync.py`，随后重启唯一加载这两项的 `collab-board.service`；Web owner 于 `2026-11-28 11:54:31 CST` 重新启动。`collab-board.service`、`collab-board-source.service`、`collab-board-source.socket` 均为 loaded/active/running，source owner 与 socket 未改动。
- loopback `http://127.0.0.1:8145/healthz` 返回 HTTP 200 与 `{"status":"ok","service":"collab-board"}`。`/opt/collab-board/runtime` 的全部发行文件与提交逐字节一致；其中 `sheet_axls.py` SHA-256 为 `68c6cffb3d9d8d7d075a5e68a540ab5b16d26d2a47d3143a32928ee7f3e33b4e`，`sheet_sync.py` 为 `6b07228b37f87784b8939aed05a6cd9c08e6b58a97edd85fa749697036939b95`。
- 正式库只读核验：`user_version=2`、`foreign_key_check=0`；accounts 6、credentials 10、publications 3、grants 0、operation_receipts 5，`sheet_bindings=0`，与部署前已知状态一致，无异常绑定或数据迁移。
- 本次没有修改 GVKit、没有造空提交、没有升版或重发 Release，也没有创建正式绑定、调用正式钉钉页签、写 Vault 或发送通知。已验证正式 runtime 部署、服务启动、health 与数据库只读状态；修正后的钉钉 `live_single_turn`、离线后二次同步和 `physical_device_user` 仍留给后续真实联调，不能由本部署回执代替。

## 11:58 重试前 production_readonly 发现新官方空占位形态

- 按外部交互门禁先对唯一获准目标文档 `MNDoBb60VL92ewGZunaa1oGbJlemrZQ3` 的「设计案」`kgqie6hm` 再次执行官方只读核对。工作簿仍只有原 3 个页签，目标页业务结构未变化：revision `1`，A1:C3 仍为获准示例和两枚未勾选 checkbox，D/E 与 A4:E20 为空；`nonEmptyRange=A1:C3`、首行冻结、唯一原条件格式 `cf-rule-34423128-36422`、无合并/分组/隐藏/筛选/筛选视图/真实浮动对象。
- 但官方当前的空对象回执比上轮核实形态扩展了 null 占位字段：空图表的唯一占位为 `chart{subCharts:[{series:[{value:null}],category:null}],series:[{value:null}],category:null}`；空透视表占位为 `{columns:null,values:null,filters:null,rows:null}`。空图片仍为 `totalCount:0,floatImages:[]`。所有三项业务 `totalCount` 均为 0，未发现真实图表、图片或透视表；变化是官方响应 schema，不是目标业务数据。
- 已部署 `7d1262f` runtime 的精确 fail-closed 分类器对当前图表和透视表形态都返回 `None`，仅空图片返回 `live`。因此目标观察无法由同一已核实 live schema 证明，若继续发布只会在写前进入 `target_changed`；不能为了完成联调临场放宽或把 null 占位解释成已授权形态。
- 已按 unknown/副作用规则停在只读阶段：没有创建绑定、没有首次同步请求、没有正式钉钉写、没有源标题树变化。正式服务/source/socket 仍 active，health 200；生产 `sheet_bindings=0`，不存在目标绑定、pending 或未知写身份，不需要也不得重放。
- 验证等级本轮仅新增 `production_readonly`；未达到 `live_single_turn`、`live_multi_turn` 或 `physical_device_user`。事项交付尚未完成，因此不写正式 Vault 附注、不设 `development_completed`、不发钉钉通知。下一步只能先将这两种当前官方空占位纳入最小精确协议候选、补直接反例并经 fresh 复审/部署后，再沿同一唯一目标重试。

## 12:00 当前官方空占位精确兼容候选

- 最小候选只改 `/root/collab-board/sheet_axls.py` 与 `tests/test_sheet_sync.py`。图表白名单新增刚才正式只读得到的完整空占位：顶层及 sub-chart 的 category 均精确为 null、series 仍仅含 `value:null`，subCharts 的层级和数量固定；透视白名单新增 `{columns:null,values:null,filters:null,rows:null}`。原先已核实的旧空占位继续兼容，分类器仍按整个原始对象精确相等，不改为压缩 null 或忽略未知键。
- 正式 fixture 已替换为当前官方完整形态，并继续走生产 `OfficialSession.observe()` 的首次示例和 `start=4` 写后观察。相邻反例明确拒绝：图表顶层或 sub-chart category 非 null、sub-chart series 值非 null、未知非空字段；透视 values 为列表、filters 为对象或未知非空字段。既有真实对象、缺字段、`totalCount!=0`、live/legacy 混搭及其他协议反例继续拒绝。
- 身份状态机、展示身份、写计划、回滚/恢复、停止/解除、后台推进、GVKit 和部署配置均未修改。验证：collab-board 全套 **30/30 PASS**；协议/身份/回滚/停止/后台推进聚焦 **8/8 PASS**；GVKit 指定 7 文件 **108/108 PASS**；GVKit `npm run build` PASS；collab-board Python 编译、`node --check static/app.js` 与两仓 `git diff --check` PASS。
- 冻结身份：collab-board `HEAD=7d1262f2acd51ad8882da55421f75a1041bd04f6`，tracked diff 仅 `sheet_axls.py`、`tests/test_sheet_sync.py`，30 insertions/2 deletions，SHA-256 `af0496266d2a8c66b8afa95a09c972bba1f2cf3455186c3a8b51f22dc59aab90`；GVKit `HEAD=c0a1ecdc3d10770c58e6830b4102fed778ba761c` 且 tracked diff 为空。
- `external_tool_interaction_gate=NOT_REQUIRED`：本候选只使用已保存的正式只读事实、本地源码、内存 mock、生产代码路径测试、构建和工程台账；未再次访问实表，未提交、部署、创建绑定、调用正式写、修改 Vault 或发送通知。验证等级为 `static`、`mock`、`production_bytes_mock_api`，继承上一节 `production_readonly`；下一步仅为 fresh 独立复审该冻结候选。

## 12:06 当前官方空占位兼容 fresh 独立复审回执

- 按 collab-board `HEAD=7d1262f2acd51ad8882da55421f75a1041bd04f6`、冻结 diff SHA-256 `af0496266d2a8c66b8afa95a09c972bba1f2cf3455186c3a8b51f22dc59aab90` 与 GVKit `HEAD=c0a1ecdc3d10770c58e6830b4102fed778ba761c` 完成 fresh 复审，裁决 **PASS**。
- 候选只新增本次 `production_readonly` 已核实的完整 chart 与 pivot 空占位，仍由原始 dict/list 整体深度相等白名单识别；字段集合、嵌套层级、数组数量和值必须完全一致。任一新增字段缺失、额外 null/非 null 键、category 或 series value 非 null、pivot 字段非 null、多个占位、`totalCount` 非整数 0、缺列表或 live/legacy 别名混搭均拒绝；原先已核实的旧精确空形态继续合法。
- 独立字段变异矩阵为 chart 20/20 拒绝、pivot 26/26 拒绝；collab-board 全套 30/30、协议/身份/回滚/停止/后台推进聚焦 8/8、GVKit 指定 7 文件 108/108、GVKit 生产构建与 Python/Node/两仓 diff 静态检查全部 PASS。验证后冻结 diff SHA 未漂移。
- 身份状态机、展示身份、写计划、回滚/partial、停止/解除、后台推进与 GVKit 均未修改；本轮没有改业务代码、提交、部署、访问正式钉钉、创建绑定或修改 Vault。验证仍只达 `static`、`mock`、`production_bytes_mock_api`，并继承此前 `production_readonly`；正式写、绑定结算、离线后二次同步和真机体验仍待后续真实验收。
- 完整报告：`dev/20261128-dingtalk-sheet-live-empty-placeholder-review.md`，SHA-256 `f8b5b12816a6339f608883685cd3e3f18b97eb7dbb5df1b75839c0bfa1cd7dc6`。本候选可继续项目整体提交、部署并沿唯一正式目标重试真实写。

## 12:09 当前官方空占位兼容提交与部署回执

- 提交前 tracked diff 仍仅为 `sheet_axls.py`、`tests/test_sheet_sync.py`，SHA-256 `af0496266d2a8c66b8afa95a09c972bba1f2cf3455186c3a8b51f22dc59aab90`，与 fresh PASS 冻结候选精确一致；collab-board 已在 `master` 提交 `cfaf8ba3c69d3f4c08a9c562e7ed915bc500b17a`（`Accept verified empty sheet placeholders`），工作区干净。
- 沿项目现有增量部署 helper 的原子 `install()` 只更新正式 runtime 的 `sheet_axls.py`，随后重启唯一加载该模块的 `collab-board.service`；Web owner 于 `2026-11-28 12:08:03 CST` 重新启动。`collab-board.service`、`collab-board-source.service`、`collab-board-source.socket` 均为 loaded/active/running，source owner 与 socket 未改动。
- 同一 Web 进程完成就绪后，loopback `http://127.0.0.1:8145/healthz` 返回 HTTP 200 与 `{"status":"ok","service":"collab-board"}`。`/opt/collab-board/runtime` 的全部发行文件与提交逐字节一致；本次运行模块 `sheet_axls.py` SHA-256 为 `cbbd1a4cdf7d26cb8ed23b4bdf6ab6d6eba07e6fdec6393a368c9d895a0b1c0f`。
- 正式库只读核验：`user_version=2`、`foreign_key_check=0`、`sheet_bindings=0`，无异常绑定或数据迁移。
- 本次没有修改 GVKit、没有造空提交、没有升版或重发 Release，也没有创建正式绑定、调用正式钉钉页签、写 Vault 或发送通知。已验证正式 runtime 部署、服务启动、health 与数据库只读状态；正式写、绑定结算、离线后二次同步和 `physical_device_user` 仍留给后续真实联调，不能由本部署回执代替。

## 12:24 正式联调写前复核与生产连接阻断

- `external_tool_interaction_gate=PASS/AUTHORIZED` 继续严格限定为根 GVID `a98cf64d-68ad-4dae-9d31-c53775e8a6f2`、文档 `MNDoBb60VL92ewGZunaa1oGbJlemrZQ3` 的唯一「设计案」页签 `kgqie6hm`。钉钉官方读回和生产绑定结算才算成功；accepted、本地回显和手工替代写入均不算。
- 通过正式钉钉工具重新只读确认：工作簿仍只有原 3 个页签；目标页仍为获准示例 A1:C3，D/E 与 A4:E20 为空；200 行、40 列、首行冻结、唯一既有条件格式 `cf-rule-34423128-36422`，无合并、分组、隐藏、筛选视图或真实浮动对象。当前空图表、空图片、空透视回执精确匹配已部署 `cfaf8ba` 白名单。中心源快照仍为活跃根、标题未变、直接标题树为空，版本 `896602480895fda7a47f0740e3d60f3944ca56dc6274a621a551f8e34b173e45`。
- 生产服务与数据库本身健康：`collab-board.service`、source service/socket 均 active，health HTTP 200，`sheet_bindings=0`；唯一未撤销、未过期的 `publication_device` 仍存在且有 `publication:first`。
- 但运行中生产 Web 进程的真实环境经同 UID 只读核验，`DINGTALK_SHEET_OWNER`、`DINGTALK_SHEET_ORG`、`DINGTALK_SHEET_MCP_URL` 三项均不存在。当前 `sheet_axls.Axls.config()` 对这三项是强制门禁，`sheet_api.publish()` 在写入绑定前即调用该配置，因此正式发布入口必然返回 `connection_required`，无法创建绑定或启动后台同步。当前可用的会话级钉钉工具连接没有向生产服务暴露可持久复用的 endpoint/credential；不得读取、复制明文或以手工 MCP 写表冒充生产自动同步。
- 已停在只读阶段：未创建绑定，未写目标或其他页签，未改中心标题树，未写正式事项或 `development_completed`，未发送通知。验证等级保持 `production_readonly`；`live_single_turn`、`live_multi_turn`、C/D 保持与 `physical_device_user` 均尚未达到。继续的最小必要条件是给现有生产服务提供已授权、可持久复用且不暴露明文的钉钉连接配置，然后沿原唯一目标继续；不能以人工表格写入或直接数据库结算替代。

## 12:26 生产钉钉连接配置入口只读诊断

- 本轮 `external_tool_interaction_gate=PASS/AUTHORIZED (production_readonly)`：只读源码、正式单元/环境文件的键名与权限、正式库身份基数、Codex MCP 配置结构和官方文档；没有读取、输出、复制或散列任何令牌/密钥，没有调用钉钉业务读写、修改服务/数据库/Vault、重启或通知。共享行动路由没有钉钉表格专用项，当前路由源 SHA-256 为 `249e870022c469b9b65a95c42cf36cfcb12bcd1f45738e73c205df0526e736c8`，路由查询不构成授权。
- 三项变量的真实语义已经从当前生产代码确定。`DINGTALK_SHEET_OWNER` 必须等于调用 `publication_device` 解析出的本地 `accounts.local_id`，是“哪个本地 owner 可使用这一条服务器连接”的门禁，不是钉钉凭据。正式库当前恰好有 1 条未撤销、未过期且含 `publication:first` 的 `publication_device`，对应 1 个 owner/账号，因此该值可由部署程序唯一派生，无需制作人提供或在对话中出现。`DINGTALK_SHEET_ORG` 是服务端保存进 binding、后续再与当前配置比较的稳定组织/连接身份标签；它不发送给钉钉，不承担鉴权，本身不是秘密，但取得正式端点时必须确认正确钉钉组织，并在同组织换 key 时维持同一标签、换组织时更换标签。`DINGTALK_SHEET_MCP_URL` 才是远端连接凭据：服务直接以 Streamable HTTP 建连，源码明确把端点视为含凭据的私有 URL并屏蔽相关传输日志。
- 正式 systemd 只加载 `/etc/collab-board/entitlement.env`；该文件为 `0600 root:root`，当前键名只有 `GZS_COLLAB_ENTITLEMENT_TOKEN`。项目单元没有其他钉钉 drop-in，受检 `/etc`、正式 runtime、项目与配置目录也没有含 `?key=` 的钉钉签发 URL。单元 `ProtectHome=true`，正式服务不能也不应读取 `/root/.codex`。生产三个钉钉变量仍全部缺失。
- GVKit `SecretStorage` 不是可复用来源。当前客户端只通过固定引用 `gvkit-collab-board-device` 读取现有 `publication_device` Key，用它向 collab-board 身份接口鉴权；客户端没有保存、读取或向服务传递钉钉 MCP 端点的路径。这个设备 Key 不能作为钉钉远端凭据。
- 当前 Codex 的 `mcp_servers.dingtalk-sheets` 配置确实持久存在于权限为 `0600 root:root` 的 `/root/.codex/config.toml`，但其 URL 是公开 OAuth 资源入口 `/oauth/server/sheet`，没有签发 URL 所需的 `?key=`，不是可给 `Axls` 直接使用的后台凭据。Codex 官方文档只公开 `codex mcp login/logout` 与客户端内部保存、刷新 OAuth 凭据的行为，没有 OAuth 凭据导出或转交给独立 systemd 服务的受支持接口；因此不得读取或复制 Codex OAuth 缓存，也不能把当前工具可用冒充后台已持久连接。参考：[Codex Streamable HTTP MCP 配置](https://learn.chatgpt.com/docs/extend/mcp#streamable-http-servers)、[Codex MCP 命令](https://learn.chatgpt.com/docs/developer-commands#codex-mcp)。
- 钉钉/阿里云当前官方的最短独立生产接入是：在正确组织的钉钉 AI 应用服务市场打开“钉钉表格”，选择“查看/获取 MCP Server 配置”，取得完整 `StreamableHttp URL`；官方示例为 `https://mcp-gw.dingtalk.com/server/...?...` 且必须带 `key`，key 等同密码、自动代表当前用户及组织。该 URL 可供兼容的独立 MCP 客户端使用，不需要把 Codex OAuth 转给后台。参考：[钉钉系列 Connector 官方说明](https://docs.bailian.console.aliyun.com/zh/model-studio/connector/dingtalk)。
- 最小制作人动作仅一项：在正确钉钉组织登录上述市场，打开“钉钉表格”并完成一次开通（若尚未开通）或进入“查看 MCP Server 配置”；不要把完整 URL 粘贴到聊天、Vault、源码或工程日志。若主控能在同一已登录页面安全接管，制作人只需完成登录/组织选择；否则通过受控的本机秘密输入把完整 URL 直接交给部署步骤。
- 收到正式签发 URL 后无需再改业务代码：先只在内存校验 HTTPS、官方允许主机、`/server/...` 与唯一非空 `key`；由正式库唯一派生 `OWNER`，按已确认组织设置稳定的非秘密 `ORG` 标签，把三项以原子方式写入现有 `0600 root:root` 的 `/etc/collab-board/entitlement.env`（不在命令行参数、shell 历史或日志回显），重启唯一 Web 服务。随后先用生产服务对原唯一工作簿/页签执行只读目标核对；只有服务端官方读回成功才继续原发布入口，不能用会话 MCP 手工写表或直接数据库造 binding。正式首次写、绑定结算、客户端离线后的第二次自动同步和真机体验仍分别需要 `live_single_turn`、`live_multi_turn`、`physical_device_user` 证据。

## 12:30 DaTingPC 钉钉市场原页受控接续

- 按已查询的 `datingpc.browser.use` 共享路由（source SHA-256 `249e870022c469b9b65a95c42cf36cfcb12bcd1f45738e73c205df0526e736c8`），本轮只使用公司大厅 Chrome `gpt_profile` 的 `office_browser_*`；未使用 Edge、桌面/RDP/Terra。浏览器通道 `ready=true`、传输 `healthy`。
- 标签列表已有两个钉钉 AI 应用服务市场原页，没有新建、关闭或切换其他标签。当前原标签已经准确位于“钉钉表格”详情（`mcpId=9704`）；为避免回传页面会话参数，后续只使用无秘密定位地址：`https://aihub.dingtalk.com/#/mcp-market/detail?mcpId=9704&detailType=marketMcpDetail`。
- 只读 DOM 结构核对显示页面加载完成、无弹窗，已有登录账号头像迹象，且配置区已可见 `OAuth2.0`、`API Key`、`复制 URL`、`复制 JSON`。没有读取任何输入框或配置值，因此没有读取、复制、回传或记录 key；页面也没有提供足够的非秘密组织名称，不能声称当前组织已经核对正确。
- 由于页面已经进入可能显示/复制含 key URL 的边界，立即停止所有后续浏览器操作；没有点击 `API Key`、`复制 URL` 或任何登录、组织、开通、授权、付费控件，也没有导航或改变账号/组织。
- 制作人的最小下一点击：先确认当前为目标钉钉组织，然后点击 `API Key`（若尚未选中）；接着由本人点击 `复制 URL`。完整 URL 不粘贴到聊天、Vault、源码或日志，只交给受控的本机秘密输入。页面已经在正确服务详情，无需再次搜索或导航。
- 本轮验证等级仍为只读页面定位；未改代码、配置、服务、数据库或 Vault，未创建绑定、未写钉钉业务数据、未发通知。生产接入仍等待上述本人确认/复制动作，之后才能按上一节的安全安装路径继续。

## 14:36 长期授权续办

制作人明确授权直接操作大厅已登录的钉钉后台，要求长期免人工续期。实际 API Key 最长30天，已选择官方 OAuth2.0 自动刷新方向；官方 metadata 确认 refresh_token、PKCE，现有 MCP SDK 具备原生 OAuth 支持。原专业制作会话 ct_cc7715b3dfeefd5d886032b80781b83e 已实际收到 `GVKIT_DINGTALK_PERSISTENT_OAUTH_20261128_1436`，要求只改连接层、直接完成标准官方授权及提交部署，不重复派工、不索取用户复制 key、不泄露凭据。实际授权及自动刷新尚待验证。

## 15:24 监督纠偏

核实14:36长期OAuth授权指令已进入原专业制作会话原生user transcript，但该会话14:38回到已废弃的API Key方案并发送错误介入通知，未实施OAuth。原主控仍存在，原7:32阻断已被后续制作人裁决覆盖。已向唯一原主控发送定向纠偏 GVKIT_DINGTALK_OAUTH_CORRECTION_20261128_1524，原生user transcript确认接收；恢复现有分工，只做服务端标准OAuth自动刷新、公司大厅正式授权、必要发布及真实联调，不新增主控，不重复通知，不要求制作人复制30天密钥。当前正式版本0.7.17/服务端cfaf8ba仍健康，长期授权未完成。

## 15:42 服务端标准 OAuth2 连接层实施中

- 最新纠偏明确否决 API Key/签发 URL 路线，改为服务自身的标准 OAuth2 授权码 + PKCE，并要求 refresh token 自动刷新；继续严禁读取或搬运 Codex OAuth 缓存。此前 12:26 关于“最短独立接入”的诊断结论已被本轮实现目标取代。
- `external_tool_interaction_gate=PASS/AUTHORIZED`：允许范围仍是现有 collab-board 服务、唯一生产钉钉表格连接、获准文档的唯一「设计案」页签，以及既定首次发布和客户端离线后二次自动同步。钉钉官方读回与生产绑定结算是权威事实；浏览器跳转、按钮、HTTP accepted 和本地回显不算成功。凭据仅允许保存在服务私有运行目录，授权码、访问/刷新令牌、客户端 secret 和敏感 URL 不进入源码、工程记录、会话或日志。
- 已核实生产虚拟环境中的 MCP Python SDK 1.26.0 原生包含 OAuth authorization code、S256 PKCE、动态客户端注册、TokenStorage 与 refresh_token 刷新逻辑。候选实现复用该 SDK；新增服务私有原子 JSON TokenStorage（0600）、进程启动后以 refresh token 重建访问令牌、SDK 活跃期按过期时间自动刷新、刷新响应不旋转 refresh token 时保留旧 refresh token、固定 GZS 管理员发起入口和一次性 callback bridge。未引入 API Key、未读取 Codex OAuth 缓存、未改同步状态机、写集、绑定表或目标页 admission。
- 候选由 file guard 事务 `20261128t073709z-26678f6e8a8e` 持有 `sheet_axls.py`、`app.py`、`tests/test_sheet_sync.py`，尚未发布到工作树。三文件 Python 编译通过；新增聚焦测试 3/3 PASS，覆盖私有存储权限、PKCE/refresh 元数据、进程启动强制 refresh、refresh token 保留、owner 绑定、callback state 校验，以及 callback 响应不回显 code/state。代码尚未提交、部署或触碰正式钉钉；生产 `sheet_bindings=0` 的既有事实未改变。

## 16:19 监督只读核验

正式服务端已提交 OAuth 接入 505a462、当前官方隐藏列形态兼容 8663d69，16:11:20 重启后 active、health 正常。私有 OAuth 状态文件权限 0600，已存在正式 access/refresh token 与 client registration（仅核验存在性，未输出凭据），不再依赖手工复制 API Key。生产库出现唯一已启用 binding，根 GVID 与指定「设计案」页签均准确匹配；截至本次查询首次 pending 仍处 sent、attempts=4，尚无结算完成及离线二次同步证据。原主控与专业制作会话均 working，不重复派工、不重放写操作、不通知制作人。继续以正式读回和结算事实判断。

## 17:00 正式 OAuth、多轮自动同步与归档收口

- collab-board 的持久 OAuth refresh 修复已在 `master` 提交并部署为 `79ec20e89ed11117516c2f6f444ec332ef35a355`（`Restore DingTalk OAuth refresh after restart`）。正式 Web 服务于 16:22:28 重启后，私有 OAuth 状态文件仍为 `0600 collab-board:collab-board` 且修改时间前移；生产 access/refresh token、client registration 与正确 OAuth metadata 仅核验存在性，没有读取或输出秘密。三服务持续 active、loopback health HTTP 200，证明独立服务可在进程重启后沿 refresh token 恢复正式钉钉连接。
- 正式 binding `e1c84b29913445359a0f936baaa62271` 始终绑定根 GVID `a98cf64d-68ad-4dae-9d31-c53775e8a6f2`、文档 `MNDoBb60VL92ewGZunaa1oGbJlemrZQ3` 的唯一「设计案」页签 `kgqie6hm`。首次写沿原 request/pending 身份完成结算，没有重发首次写、没有新建 binding、没有直接修改数据库；官方读回确认受管表头和首个业务行，首次链路达到 `live_single_turn`。
- 客户端保持离线期间，测试子事项 `01a22143-12f4-76b8-866c-9ed3788a86d9` 由后台自动新增到 A5/E5；团队随后把 C5/D5 勾为合法 `true/true`。源标题临时改为带 `（联调）` 后由后台自动同步，恢复原标题后再次自动同步；两轮钉钉官方读回均确认标题与源一致，并且 C5/D5 始终保持 `true/true`。这些结果来自生产 binding 结算与钉钉官方读回，不是 accepted、本地回显或手工补写，验证等级达到 `live_multi_turn`。
- 测试子事项随后通过正式 Vault move 从 `安排/待执行/` 归档到 `安排/历史/2026/11/`，没有再次归档或制造替代身份。正式 source adapter 读回 `rows=[]`、`facts[该 GVID]=archived`、`issues={}`、根仍 active，版本为 `a6eb0e2888d4bfbf7d26beb5624eec63dee6134eab19d9961a8280c1aaccdcee`。
- 归档同步实际已把该身份退役为第 5 行隐藏历史槽：A5/B5 为空，第 5 行隐藏，隐藏 E5 仍精确保存原 GVID，C5/D5 仍为 `TRUE/TRUE`；A1:E12 其余值与归档前官方读回一致，E 列仍隐藏。期间发现官方 `hiddenRows` 回执采用 `startRow/endRow`，旧观察器只接受 `startIndex/endIndex`，导致页面虽已正确退役但 pending 无法结算；没有重放外部写，而是按原 pending 身份停在只读对账。
- 最小兼容只改 `/root/collab-board/sheet_axls.py` 与 `tests/test_sheet_sync.py`；冻结 diff SHA-256 `38ff6e832f3df2a73febb98483657fea665537c72c04d04830443586cd25f39d`，fresh 独立复审 PASS，报告 `dev/20261128-dingtalk-sheet-hidden-row-review.md`，SHA-256 `ab95468e8ac6e18551423f44d46ecde0d1fa027791047c66473c0d661485f4d7`。候选已整体提交为 `e1e2c854b5d1c06b3ccca2270448f1290d10d454`（`Accept live DingTalk hidden row shape`）；正式 runtime 仅原子更新 `sheet_axls.py`，Web 于 16:55:16 重启，运行文件 SHA-256 `4c35b7705c5ef32d9789fb67587a290f2e29917cdde724d0ad6b2f82ce80b9e0` 与提交一致，source service/socket 未重启。
- 部署后同一 pending 由后台自然重试并于 16:55 后结算清空；没有新 binding、人工补写、手改状态或重发既有操作。16:57:08 binding 最终 `status=synced`、`pending=NULL`，state source version 与正式 source adapter 一致；随后钉钉官方再次读回上述隐藏行、C/D、GVID 与其余数据均保持准确。collab-board `master` 当前为 `e1e2c854...` 且工作区干净，三服务 active、health 200。
- 最终验证等级：已完成 `static`、`mock`、`production_bytes_mock_api`、`production_readonly`、`live_single_turn`、`live_multi_turn`；已验证首次结算、服务重启后 OAuth refresh、离线新增、两次标题变化、C/D 保持及归档后的自动退役。未完成 `physical_device_user`：本轮不能证明制作人在真实手机/电脑客户端入口的主观操作体验，仍需制作人后续真机体验；这不改变本次工程交付和正式后台联调已完成的事实。本轮不发送钉钉完成通知。

## 17:05 正式事项交接与最终只读核对

- 写正式根事项前已重新查询 `arrange.ai_execution_handoff`，路由源 SHA-256 `249e870022c469b9b65a95c42cf36cfcb12bcd1f45738e73c205df0526e736c8`。`安排/待执行/a98cf64d-68ad-4dae-9d31-c53775e8a6f2.md` 只新增简短交付状态与 `GVKit/dev/20261128-dingtalk-sheet-simplification.md` 路径，原业务正文保留；已显式设置 `development_completed:true`，`completed_at` 仍为空，位置、父项和兄弟项未改。写后读回 SHA-256 `773a8e38d6f80775db20f1a2da612ae9c13a829beef37b1f75f7f83232ca9973`。
- GVKit `HEAD`、本地 tag `0.7.17`、远端 `master` 与远端 tag 均为 `c0a1ecdc3d10770c58e6830b4102fed778ba761c`，tracked worktree 干净。GitHub 最新 Release 为 `0.7.17`，target 为同一提交，非 draft/prerelease；仅 `main.js`、`manifest.json`、`styles.css` 三个资产，匿名 URL 均 HTTP 200。
- collab-board `master` 为 `e1e2c854b5d1c06b3ccca2270448f1290d10d454` 且工作区干净，正式 runtime 全部发行文件与项目逐字节一致；三服务 active、health HTTP 200，SQLite `foreign_key_check=0`。OAuth 私有状态存在且为 `0600 collab-board:collab-board`；binding `e1c84b...` 保持 enabled、`status=synced`、`pending` 空，source version 为 `a6eb0e...`。未创建新 Release、未修改 GVKit、未发送钉钉通知；仅 `physical_device_user` 仍待制作人后续真机体验。

## 2026-11-29 测试数据清理与制作人试用准备

按制作人授权，确认设计案页签原测试绑定 e1c84b29913445359a0f936baaa62271，无在途写入；停止测试同步，清空仅测试生成的 A4:E5，恢复第5行和E列显示。原前三行官方读回完全一致。清空操作使钉钉原有条件格式范围自动分割，已按原规则 ID 恢复 B2:C200，并验证正式首次发布预检通过（seed_rows=3）。测试绑定已解除，目标无剩余绑定；正式服务已恢复 active、health HTTP 200。维护期间短暂停启协作板 Web 服务以避免重复刷新同一 OAuth 凭据，未改变授权或代码。现在制作人可选择实际事项发布，原示例前三行保留。
