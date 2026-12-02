# 钉钉表格简化实现独立代码审核｜2026-11-28

事项：`a98cf64d-68ad-4dae-9d31-c53775e8a6f2`  
正式联调目标：`设计案`（`sheetId=kgqie6hm`）  
审核身份：未参与本轮方案和实现的独立代码审核者  
审核边界：冻结工作树只读核对与本地聚焦验证；未修改业务代码、测试、配置、Git、部署、Vault 或钉钉。

## 冻结身份

审核开始及本地验证结束后均重新计算；三项与派工冻结值逐字一致：

- GVKit `git diff` SHA-256：`2a55c1bc5d13bd60e51872de27e9a48f329c7a91cbcef5990cd14e2548ef11bc`
- collab-board `git diff` SHA-256：`cbfbdc38c78e1584989f47cc051c2efb11fa0aa6387590e7f201bc51c8e22f4f`
- 权威台账 `dev/20261128-dingtalk-sheet-simplification.md` SHA-256：`c28898a6b0f0b9dcd0a5c97c67b7b19c4934e6af1daf42d8c0571ff1b09ef784`

本报告引用的行号均指上述冻结候选。

## 裁决

**FAIL**。

候选已正确删除大部分废弃机制，并通过现有聚焦测试；但仍有两项会直接违背当前成功标准的实质问题：首次同步可被已删除的“重新确认预览”机制永久卡死，以及首次接管会在未完整证明目标只有获准示例结构时进入破坏性清理。当前候选不能进入两项目整体提交/部署、GVKit 正式发布或 `设计案` 真实写入联调。

## Findings

### 高：首次正式结算前的正常源变化会永久进入 `refresh_preview`，而恢复动作已被删除

位置：

- `/root/collab-board/sheet_sync.py:52-69`：`checked_legacy_order()` 通过 `preview_matches()` 比较根标题、父项及每行完整标题/成员，而不只是首次客户端提供的 legacy 相对顺序。
- `/root/collab-board/sheet_sync.py:72-76`：创建时已经校验预览并持久化 `legacy_order`，同时仍保存旧式 `initial=preview`。
- `/root/collab-board/sheet_sync.py:199-204`：首次批次结算前再次拿当前中心原件与旧 `initial` 做完整预览比较；任一标题或成员变化都会抛出 `refresh_preview`。
- `/root/collab-board/sheet_api.py:55-59`、`/root/gvkit/src/dingtalkSheet.ts:100-114`：服务端命令与客户端绑定界面现在只剩停止/解除；已经没有 `resume`、更新预览或自动清除旧 `initial` 的路径。

可复现因果：

1. 发布 API 接受客户端已确认的预览，`create()` 已以同一次中心快照校验身份、标题和顺序，并保存 `legacy_order`。
2. 在首次钉钉写入成功前，中心原件只做一次合法改名，或新增一个 UUIDv7 事项。网络暂时不可用、限流或服务重启都会自然扩大这个窗口；客户端此时可以已经离线。
3. 下一次后台 `advance()` 不是按持久化 legacy 顺序和当前中心快照收敛，而是要求当前完整内容仍等于旧客户端预览，因而写入 `refresh_preview`。
4. 后续 90 秒后台轮询仍使用同一个旧 `initial`，客户端界面也只有“停止后续同步”；该绑定不会自行恢复。

本审核用纯函数样本只改根标题和子项标题、保持身份及顺序完全不变，`checked_legacy_order()` 即返回 `Blocked("refresh_preview")`。这不是制作人已经接受的“同一合法状态按实际处理顺序生效”，而是正常新版本永远不能同步，直接破坏“客户端离线后服务端持续自动同步”。界面显示“事项内容已变化，请重新确认”却没有可执行的确认入口，也违反等待/受阻时必须给出真实行动路径的 UE 原则。

最小修正要求：创建时既已校验并保存 `legacy_order`，首次后台推进不得再让旧预览的标题、UUIDv7 成员集合或根标题决定能否同步；应使用持久化 legacy 顺序和最新中心快照自动收敛。若为旧绑定保留迁移逻辑，只能提取仍可证明的 legacy 相对顺序，不能恢复人工 `resume` 决策链。增加聚焦用例：发布落库后、首批写入前发生改名及 UUIDv7 新增，客户端离线，后台最终写入最新 A/B 且无需任何设备动作。

### 高：示例页首次接管的准入不完整，破坏性 `clear_range(all)` 可能先改页再失败

位置：

- `/root/collab-board/sheet_axls.py:135-178`：首次接管分支只读取 `A1:E3` 的 raw value；示例分支没有要求 `lastNonEmptyRow==3`、`lastNonEmptyColumn==3`，也没有核初始 `hiddenRows`，没有读取 formula 视图或排除获准复选框以外的单元格结构。
- `/root/collab-board/sheet_layout.py:105-117`：一旦上述宽松观察返回真，首批严格事务会先执行 `clear_range(range="A1:E3", type="all")`，再写正式表头。
- `/root/collab-board/sheet_sync.py:217-251`：目标页只在规划前观察一次；之后会做数据库登记和中心源复读，但传输前不再核目标页。当前官方 `batch_update` 的严格语义只保证子操作失败回滚，不包含“仍等于预读内容”的条件断言。

可复现因果：

1. mock 页签令 `A1:C3` 保持获准示例，但元数据同时报告 `lastNonEmptyRow=4`，并存在额外隐藏第 4 行。
2. 冻结候选的 `OfficialSession.observe(..., mark=None, rows=[])` 实际返回 `True`，并设置 `seed_rows=3`。也就是说，已有额外非空行和隐藏结构没有触发 fail closed。
3. 随后首批会清除并重建 `A1:E3`。写后读回可能因第 4 行仍在而失败，但页签已经被修改，绑定进入未决/受阻；“发现额外结构就零写入”没有成立。
4. 更直接的数据丢失路径是示例头或看似空白格由公式产生相同 raw value：首次分支从未读取公式视图，`clear_range(type="all")` 会删除该未获准公式。类似地，观察后到传输前出现的无关输入也没有条件写保护。

这不是 C/D 同一合法标记的普通并发结果，而是无关数据/额外结构被漏判后进入清理，属于当前意图明确要求阻止的接管误覆盖。

最小修正要求：示例准入必须完整证明目标恰好是获准结构，包括准确非空边界、无初始隐藏/冻结或其他额外结构、公式视图为空、预期 checkbox 之外没有数据验证/内容；任一未知字段也须零写入。破坏性接管还必须保证从最后一次证明到提交之间不会覆盖新出现的无关内容；若官方操作不能对示例替换提供条件写，就不得自动 `clear all`，应选择不会覆盖既有内容的落位方式或 fail closed。增加两类聚焦用例：示例外存在第 4 行/隐藏结构时写请求为零；示例内存在 raw 值相同的公式时写请求为零。

## 已覆盖的关键路径与验证

- GVKit：发布 Key 复用 `PublishSettings.getCollabSecretRef()`；准确含唯一 `sheetId` 的链接核对；两层预览及发布前变化复核；legacy 保持首次客户端加载顺序、UUIDv7 按 ID 排序；绑定状态、停止与解除；原 `publication_device` 发布合同相关聚焦测试。
- 服务端：`publication_device` + `publication:first` 鉴权；旧专用凭据停止签发/认证并从列表隐藏；链接页签二次一致性核对；绑定唯一约束；中心 source 重读；后台 90 秒常驻推进；稳定 GVID 行身份；新增、移动、隐藏、恢复、改名；既有 C/D 不进入标题写 payload；unknown/回滚/读回结算；准确 sheetId 的官方操作计划。
- 目标安全：空页与 `设计案` 示例分支、合并/筛选/图表/图片/透视/条件格式阻断、受管页 A:E 读回、E 隐藏、额外结构反例。
- UE 静态核对：首见路径已收敛为“粘贴准确页签链接 → 核对页签名与项目数量 → 发布”，文字与控件总体克制；等待、成功、停止反馈存在。上述 `refresh_preview` 无行动路径是实质未通过项。
- `external_tool_interaction_gate`：本轮结论 `NOT_REQUIRED`。仅本地冻结代码、mock 和工具声明元数据核对，没有发起真实钉钉、Vault、账号或其他外部写入。

实际执行结果：

- GVKit `git diff --check`：PASS。
- GVKit `npx tsc -noEmit -skipLibCheck`：PASS。
- GVKit 指定 7 个聚焦测试文件：108/108 PASS。
- collab-board `git diff --check`：PASS。
- collab-board `node --check static/app.js`：PASS。
- collab-board `PYTHONPATH=/opt/chatgpt-dev-mcp /opt/collab-board/venv/bin/python -m unittest tests.test_sheet_sync`：21/21 PASS。
- 两个独立反例：仅标题变化得到 `refresh_preview`；带额外第 4 行和隐藏结构的示例页得到 `accepted=True`。这说明现有 129 项通过不能覆盖本报告 findings。
- 机密/范围静态核对：候选没有把钉钉 MCP URL、真实令牌或专用凭据写入源码/状态；标题载荷仍限定 A/B，C/D 既有值不被值写回。

## 不能证明 / 未验证

- 未对正式 `设计案` 页签执行任何真实读取或写入；未达到 `production_readonly`、`live_single_turn`、`live_multi_turn` 或 `physical_device_user`。
- 未部署 collab-board，未升级 GVKit 版本，未生成或上传正式 Release，未匿名读回安装资产。
- 本独审没有重跑会写生产构建产物的 `npm run build`；权威台账记录实现 owner 已运行通过，但该记录不能消除本报告的代码语义问题。
- 未做全库回归、浏览器验收或普通多人真实并发测试；也没有把“测试通过”当作正确性结论。

## 修正后准入

由同一实现 owner 只修正上述两项并补对应聚焦用例；不要恢复专用凭据、保护页、设备排序、人工移除/整理确认或暂停勾选。重新冻结两仓 diff 并由独立审核确认后，才可进入两项目整体提交/部署、GVKit 正式发布，随后在 `设计案`（`kgqie6hm`）进行真实首次发布、官方读回及客户端离线后的二次自动同步验证。
