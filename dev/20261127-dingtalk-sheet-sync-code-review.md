# GVKit 钉钉普通表格同步 R1 · 独立代码审核

2026-11-27，北京时间。审核者为未参与方案、实现、部署与自测的独立 Codex 会话 `/root/dingtalk_code_audit2`，thread `01a21cb1-ccec-7fd1-9278-7e7e291815b4`。本次仅写本报告；没有修改业务代码、生产库、服务、暂存区或 Release，没有调用钉钉业务表格。

**裁决：FAIL。** 发现一项可复现的源语义问题：中心会自动发布被 GVKit 认定为身份损坏、应隔离的事项。需由实现负责人修正侧车源投影并聚焦复核后，才可将本功能作为审核通过的成果公开发布。既有聚焦用例和服务核验通过，不消除这一反例。

## 冻结对象

- 正式事项：`a98cf64d-68ad-4dae-9d31-c53775e8a6f2`。
- 冻结方案 R5：`dev/20261127-dingtalk-sheet-sync-solution.md`，SHA-256 `c58a675aa158ad40a3fc9e952997ecca2ab60ac5aaf4ccea72ab639e23101768`，完整读取，并对照最终 R5 独审、实现任务、实现记录和实际代码。
- 实现记录：`dev/20261127-dingtalk-sheet-sync-implementation.md`，SHA-256 `ff390b9f9597eeee2fe2c5e715c40ddbf61f9bcc0f144f75dce96c77bcfe82f5`。
- GVKit 基线：`0c805a1e7c8b9a2c989007eeefb51580f1584926`；协作板基线：`963c4dcc02a22dee666d4556e2cd7070fc407d16`；侧车仓库 HEAD：`b1f9ba47d1484bc6491670f9f20be5df47c2d8f3`。三个仓库均沿原主线，审核末暂存区均为空。
- 本轮范围是实现记录表中的 GVKit 7 个文件、协作板 15 个文件、侧车 3 个文件或对应 hunk。侧车 `obsidian_service.py` 与部署前保全文件的差异只有 socket 窄操作分派段；没有把该仓库其他改动归给本轮。
- 审核开始记录全部 25 个范围内文件的 SHA，结束逐项断言匹配，无候选漂移。将这些文件的绝对路径按字典序排列，每项编码为 `path + NUL + 文件SHA256 + LF`，拼接后的清单 SHA-256 为 `7e99949b15cc380e831048179164591c17fbae17ba7ac59891fca9f5e7c06e13`。

关键被审文件 SHA-256：

| 文件 | SHA-256 |
| --- | --- |
| GVKit `src/dingtalkSheet.ts` | `502e754a74f7d2e1b560efc7bb20200a699dbb64a8ba6807be9f861f69a40aea` |
| GVKit `src/arrangeStore.ts` | `35dbd71ae9a830bce859327da91c853e7ad930dc3a18b9235ba770801822790d` |
| 协作板 `sheet_sync.py` | `dc41a87315be0c65af12b744e33c8c9e2251bcfd02b7e9d429ee5735d50c049a` |
| 协作板 `sheet_layout.py` | `3c43a54d6e520b3d80da2019b1d4e1f2f4ce09fbf0efc2d87315d0896585734d` |
| 协作板 `sheet_axls.py` | `5ad71f1b80eaf8dd333b9be49f5ebfb55a2d8f0c86d83ab77b53ca8802d127e1` |
| 正式侧车 `obsidian_sheet_tree.py` | `21d990772f1fcc48bcaf8a3e1dd50b601aad345cd71fb3ac97ae6cd4e7dce2d8` |
| 正式侧车 `obsidian_service.py` | `0c316eacf908d631141584f13b517d0be432acc726dfca51f15dcbeaf3eb76aa` |

## 实质发现

### F1 · P2 · 中心接受 GVKit 已隔离的残缺 UUID，后续自动发布其标题

**位置：** `/opt/chatgpt-dev-mcp/obsidian_sheet_tree.py:142`–143（GVID 准入），同文件 `valid_item()` 与 `project()`；参照 `/root/gvkit/src/arrangeStore.ts:502`–504 的既有真实校验。

`effective()` 仅用 `identifier()` 判断 GVID。它检查字符串长度、空白和控制字符，但没有 GVKit 的规则：若身份以八位十六进制和连字符开头，就必须是完整 UUID。`12345678-truncated` 因而被侧车认定为有效身份。GVKit 实际 `ArrangeStore.validateItem()` 对同一个字段对象明确抛出“事项身份不完整”，加载时会隔离该原件。

**复现：** 复用 `tests/test_sheet_sync.py` 的隔离 Vault、SQLite 和 Page，执行真实 `SheetSync.process()`：

1. 以合法空根完成首发，取得已结算绑定；第一次写只有表头。
2. 新增根下原件，frontmatter 为 `gvkit_arrange: true`、`gvid: 12345678-truncated`、`parent: root`、`title: 损坏事项标题`。
3. 再执行一轮真实同步。测试客户端写次数从 1 增为 2，A2 出现“损坏事项标题”，绑定没有未决批，已按正常结果结算。
4. 用 esbuild 对当前实际 `arrangeStore.ts` 内存打包，直接调用其真实 `validateItem()`；同一对象被拒绝，结果为“事项身份不完整”。没有用自行重写的校验器代替生产方法。

另独立运行真实 `effective → project → layout`，观察到该身份 `active`、位于 `rows`、进入新增布局，`frozen=False`。所以这不是仅理论上的前后端差异。首发时设备预览比对能挡住它；**首发后的自动推进已不再要求设备预览，不能靠初始校验防止这一问题**。

**影响：** 被 GVKit 识别为损坏、从详情在册数据隔离的原件，仍会经中心后台成为新可见行。这违反冻结方案“同详情有效身份和标题、字段破损按来源待确认”的源契约，也会把该损坏事项的标题外发。生产当前没有绑定和连接，因此未发生真实钉钉泄露。

**最小修正方向：** 在侧车有效事项准入中复用与 `ArrangeStore.validateItem()` 一致的“UUID 形身份必须完整”规则；保留合法旧身份。对损坏身份按现有源待确认机制处理，不能把它当作合法新成员或用缺席清理已核行。增加上述“合法空根已发布 → 残缺 UUID 到达 → 零新增写、标题不出站”的聚焦反例，并核对合法旧身份和完整 UUID 仍可推进。此处不建议扩大成通用校验框架或改动既有 GVKit 隔离语义。

## 已验证及覆盖

| 范围 | 独立核对与结果 |
| --- | --- |
| 同一源观察 | 检查短时 inotify 覆盖、目录替换与读取完成事件作废、完整枚举预算、查重先于标题准入、关闭系列的最后未归档记录、只返回两层投影。聚焦套件的 ABA/替换与超过 2,000 文件冲突副本用例通过。F1 是本项发现的剩余语义缺口。 |
| 源退出、排序 | 检查暂缺保留、明确移除决定与新鲜缺席事实、改父链、旧项/v7 分区、多旧身份请求与认证设备、版本/成员校验。离线手机单枚旧身份改父用例通过。 |
| 行身份与 C/D | 检查按 GVID 复用 E、活动/暂存行恢复、批内整行移动及 A/B、显隐、批标的同批更新。空组转换、同名新行、C/D 保留与独立组分批用例通过。既有行不初始化 C/D。 |
| 未决批与停止 | 检查 prepared/sent 边界、发送前源复读及 SQLite generation 栅栏、原批结算、unknown 原目标只读核对、回滚释放、已写未入账恢复。停止持久化不等待远端结束，迟到回执不重新启用；相关反例通过。 |
| 官方适配 | 逐项核对当前工具声明中的 `batch_update`、`set_cell_range`、`move_dimension`、`update_dimension`、`add_dimension`、`get_sheet`、`get_cell_infos` 等工具名及参数；严格批最多 20 项，固定 node/sheet，无页名前缀坐标，文本显式类型。实际响应字段、控件回读和客户端可见性仍未实表证明。缺必要结构元数据时返回未确认。 |
| 权限隔离 | 专用 purpose/scope、owner、绑定版本和已认证 token_id；旧用途不能进入新接口，新用途不能进入旧发布接口。签发同源、Cookie/Bearer 边界、单设备撤销与另一设备有效用例通过。后台每批重验 owner entitlement；连接和准入缺失时安全受阻。 |
| UI/移动输入 | 读取现行 UE 原则及源码，核对先保存原件、原 view/leaf/事项约束、实际两层预览、内容变化再次确认、单独 SecretStorage、页签点选、设置中的受阻绑定停止入口。设备 DOM 用例通过；新输入/选择控件 16px，操作区使用 manipulation。未做真机视觉或七项逐屏验收。 |
| 迁移与恢复 | 检查独立 v1→v2 事务、原凭据复制及外键、二次执行校验、增量部署入口、成对保全、恢复前拒绝覆盖后续业务写入。现有聚焦迁移用例通过；审核未执行迁移、恢复或服务重启。 |
| 范围及泄密 | 新插件通过既有公开协作板入口派生 URL，设备专用密钥只从本机 SecretStorage 取出，服务端连接从环境配置取出。表格单元格载荷仅 A/B 文本、固定表头、随机 E/批标和新控件，源 GVID/路径/正文不作为单元格。读过本轮源码、测试和发布产物记录，未见新增真实凭据或非公开完整业务主机。正式升级构建后仍须按项目要求重新扫描和匿名校验。 |

## 执行验证与运行事实

- `PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=/root/collab-board:/opt/chatgpt-dev-mcp /opt/collab-board/venv/bin/python -m unittest discover -s /root/collab-board/tests -p test_sheet_sync.py -q`：18/18 通过。仅隔离临时数据与假钉钉客户端。
- 使用已有 `/root/.nvm/versions/node/v24.18.0/bin/node --experimental-strip-types --test tests/dingtalkSheet.test.ts tests/collabBoardCore.test.ts`：3/3 通过。默认 `/bin/node` 为 v18，不支持该参数；改用已安装 Node 24 后取得结果。
- 舟游 `first click reads 404`、`auto-sync is opt-in` 两项：2/2 通过。
- `./node_modules/.bin/tsc -noEmit -skipLibCheck`：退出 0。GVKit 和协作板 `git diff --check` 通过。审核不重建 `main.js`，不改变冻结产物。
- 三项服务 `collab-board.service`、`collab-board-source.service`、`chatgpt-obsidian-sidecar.service` 均 `active/running`；实际启动路径与实现记录相符。
- 协作板运行目录中本轮 10 个业务/静态文件与项目候选逐字节一致，source 单元与安装单元一致；`upgrade_sheet.py` 的部署路径与增量入口已静态核对。
- 正式库以只读连接核验：`user_version=2`、`foreign_key_check=[]`；与升级前 `v1.sqlite3` 对照，accounts 6、credentials 10、publications 3、grants 0、operation_receipts 5，逐行值均相同。sheet_bindings 0，pending 0。
- 本机正式 HTTP：`/healthz`、`/static/app.js` 均 200；无凭据的新 sheets 接口和既有 receipt-by-source 接口均 401。未签发生产专用凭据，也没有带凭据正式正向请求。

两项既有失败的独立判定：

- `arrangeIntegration.test.ts:334` 的旧历史正文断言：测试文件与基线逐字节相同；本轮 `ArrangeStore` 唯一变化是新增 `sheetSourceReady()`。确定性比较移除该新增、原测试不调用的方法后，整个文件与基线逐字节相同。因此本轮没有改变该测试实际执行的 Store 代码。该既有断言不能当作本轮新增失败，也不能当作 F1 等新路径的成功证据。审核未额外重跑整个长集成用例。
- `zhouyouSettingsUi.test.ts`：独立运行原测试，确实在打包阶段因替身缺少 `requireApiVersion` 失败。再在内存对当前设置入口与从 `0c805a1` 读取的原 src 进行同样打包，两者都返回完全相同的 missing-export 错误。该失败属于基线替身问题，不证明舟游设置业务回归。没有修改测试、源码或临时补齐后冒称原测试已通过。

当前冻结产物仍为版本 0.7.15：`main.js` SHA `07c305b26f74f39f50de27ea844d45909f32dd6507e957768572e903d548c5c5`，`manifest.json` SHA `132e48a154c21ca3b3ff3282312bd333e60912a8f8c4b4b3a34477822f304162`，`styles.css` SHA `7994187e749c21737dc6daebc070f8fcb787d5237ccd731658353770893ad94c`。均与实现记录相同。

## 验证等级、未验边界与交接

本审核达到 `static`、`mock`，以及本机协作板服务/数据库的 `production_readonly`。直接使用真实同步模块和候选插件代码执行隔离 API，不等于钉钉真实成功。外部业务表格读取、写入和测试页创建均为 0。

尚未验证 `live_single_turn`、`live_multi_turn` 或 `physical_device_user`。生产连接持续授权/到期恢复、官方实际响应字段、复选框初始值与人工点击、受限成员结构保护与新增行继承、旧画面点击和严格批客户端可见性、两端同绑定、实际配额/计费仍待指定获准页和真实身份验证。当前程序在无连接/无准入时受阻是正确边界，不能据此报告正式表格自动同步已可用。

**是否进入精确提交/公开发布：** 本候选不能按“代码审核通过”进入公开发布。F1 修正并聚焦复核后，主控再安排精确提交、升级重建与发布三个安装文件；真实表格及手机/桌面体验按上述等级另行核实。Git 提交本身不代表该问题已关闭或实表验收通过。

**下一责任人：** 实现负责人修正 F1，并报告准确变更、运行侧车新指纹和聚焦反例结果；主控回收后交独立审核者复核该修正及其源投影影响，再推进提交和发布。当前无需制作人处理技术选择，也无需发送钉钉完成通知。
