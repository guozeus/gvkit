# 钉钉发布独立入口纠偏｜2026-11-29

GVKIT_DINGTALK_INDEPENDENT_PUBLISH_20261129_R3

制作人真机验收发现 GVKit 0.7.17 点击「发布到钉钉文档表格」提示先保存协作板发布 Key，明确否决这种功能耦合。你负责本轮唯一专业制作执行，GPT-5.6 SOL High；网页 GPT 监督协调。正式事项 安排/待执行/a98cf64d-68ad-4dae-9d31-c53775e8a6f2.md，读最后一节最新意图，覆盖旧方案。现已核实 GVKit、collab-board 均无活动项目会话，两个 repo tracked clean，设计案测试绑定已清理，生产 OAuth 与自动同步已通过真实多轮验证。

成功标准：任意事项点发布→输入准确钉钉文档链接→确定即完成绑定。无子事项也可正常绑定，后续新增/编辑/删除/重排自动同步。钉钉功能不依赖协作板功能、发布 Key、专用 Key、逐设备认证或配置；不额外确认预览、选择已由链接确定的页签、增加审批/保护流程。服务端已有官方长期 OAuth 和已证正确的同步能力全部保留。建议优先考虑在现有私有同步 Vault 中把非秘密目标链接随事项/已有共享配置保存，由已有服务读取并自动处理，利用原本可信的源同步路径，不需要客户端额外调用公网写接口。先检查真实现有代码，采用最简单的可行实现；功能职责独立不意味着必须新建微服务或重复基础设施。绝不开放未认证的公网写入、复制密钥到 Vault 或破坏无关数据。真实目标链接解析以实际打开页签为准，不猜未知页签。保留既有正确顺序和 C/D 状态，不增加反向同步。禁止继续旧专用/协作板凭据思路。

只做必要修改，现有代码可删改，避免额外状态机、通用框架、防御式工程及循环审核。按照明确意图完成制作、必要的一次独立非六代代码审核、及时项目级 Git 提交及正式发布，用户真机验收。无需全量回归、哈希审计或再设计 OAuth。仅关键行为验证：没有协作板 Key 的实际发布路径、空事项先绑定后新增的后台同步、准确页签。获准测试文档设计案不猜其他页，首次真实试用根由制作人选择；必要隔离验证不覆盖无关业务数据。所有 Codex 派工/子智能体禁止整个 GPT 六代，优先5.6 SOL High 或 Gemini Hydrogen。完成直接发布，不因普通可逆问题、其他会话改动等停工。记录执行进展与发布证据到 /root/gvkit/dev/20261129-dingtalk-sheet-independent-publish.md，正式事项只留简要交付状态，真实可用后标 AI已执行，用户自行验收。通知仅真实制作人介入且北京时间08:00–20:00。

## 11:02 最小实现与聚焦验证

- 已读取正式事项最后一节，确认本轮覆盖 0.7.17 的协作板发布 Key 方案。`external_tool_interaction_gate=PASS/AUTHORIZED`：只允许把非秘密目标页签链接随指定事项写入正式私有 Vault，并由现有服务端 OAuth 与表格同步链路处理；钉钉官方页签核对、后台 binding 和正式表格读回才是外部事实，客户端提示或保存动作不冒充钉钉写入完成。本轮不读取、复制或新增任何凭据，不开放公网写接口。
- GVKit 删除了钉钉模块对 `COLLAB_API`、`requestUrl`、协作板 SecretStorage 引用和设置页绑定状态的全部依赖。用户路径现在只有：粘贴实际打开页签且含唯一 `sheetId` 的钉钉链接 →「确定」；插件把 `{url, order}` 写入该事项的 `dingtalk_sheet` frontmatter。空事项允许 `order: []`，没有预览、二次发布确认、页签选择或设备凭据。
- collab-board 只在既有私有 Unix socket 源适配器中增加 `list_sheet_publications` 窄读：只返回待执行/已完成事项原件中的 root、非秘密链接和初始两层顺序。现有 `SheetSync` 从已配置的唯一 OAuth owner 发现新绑定，使用链接里的 node/sheetId 调钉钉官方页签列表核对准确页签，再复用原 `create`、SQLite binding、OAuth、C/D 保持和后续同步状态机；没有新增公网路由、数据库表、凭据或服务。
- 并发文件保护事务 `20261129t025552z-6f58582134c5` 已发布并验证：`source_adapter.py`、`sheet_sync.py`、`tests/test_sheet_sync.py` 三文件稳定读回；两项聚焦 Python 测试 2/2 PASS，覆盖私有 Vault 绑定发现、准确页签、空树首次绑定以及随后新增子事项自动同步。GVKit TypeScript 生产构建 PASS；客户端聚焦测试 1/1 PASS，明确在没有 SecretStorage/协作板 Key 时保存准确页签，缺少 `sheetId` 时只提示复制实际打开页签链接。
- 首次独立审核角色因当前账号不支持其预设 GPT-5.5 在启动阶段被平台拒绝，未读代码、未改文件、不计为审核。已改用明确非六代的 GPT-5.6 SOL High 发起唯一实际独立审核，等待结论；尚未提交、部署、升版或发布。

## 11:16 审核修正、正式部署与 0.7.18 发布

- 唯一实际独立审核确认两项真实问题：中心 Vault 快照尚未包含客户端保存的旧身份时可能固化错误 legacy 顺序；已停止或重绑事项可能被后台静默跳过，而客户端提示过强。已按原范围一次修正：旧身份集合未一致时等待、UUIDv7 增量仍可自然进入；同根同页签重新发布会恢复已停止同步，换页签会在无在途写时替换绑定；客户端只确认“已保存，后台将自动核对并同步”，不把钉钉侧尚未核实的结果冒充完成。目标页已被其他事项占用时保持原绑定，不覆盖其他事项。
- 修正后聚焦验证：collab-board 四项通过，覆盖私有 Vault 发现、准确页签、空事项后续新增、链接变更重绑、legacy 等待与停止后恢复；GVKit 入口测试 1/1 通过；0.7.18 TypeScript 检查与生产构建通过。没有创建正式业务绑定或改动钉钉页面，制作人首次真实事项仍由本人选择。
- collab-board 项目级提交 `78b44e4d33e1ae7e0be852fa83666fa3871f7aec`。正式 runtime 原子更新 `source_adapter.py`、`sheet_sync.py`，source 与 Web 服务重启后连同 socket 均 active；loopback health 返回 200，两个运行文件与提交逐字一致，SQLite `foreign_key_check=0`、正式绑定数为 0。
- GVKit 项目级提交 `61543894450a67593126b36c9d8763bb078f3296`，版本 0.7.18。公开 `master` 与 `0.7.18` 标签均指向该提交；GitHub Release ID `462037259`，`draft=false`、`prerelease=false`，仓库保持 public，仅有 `main.js`、`manifest.json`、`styles.css` 三件资产。
- 三件资产匿名下载均 HTTP 200，并与本次生产构建逐字节一致：`main.js` SHA-256 `f7edc545bb279d2654a1a5aadcf72a1738c50416fc30901310c60615bbb90e04`；`manifest.json` `d96058cb4256f383667df8068e04a854ae2db825220ba488408d7736535b408e`；`styles.css` `7994187e749c21737dc6daebc070f8fcb787d5237ccd731658353770893ad94c`。正式发行：https://github.com/guozeus/gvkit/releases/tag/0.7.18 。
- 当前验证等级为 `static + focused_mock + production_build + production_service_health + public_release_readback`。未代做 `physical_device_user`；制作人通过 BRAT 更新到 0.7.18 后，在任意实际事项粘贴准确钉钉页签链接体验即可。本轮不发送钉钉完成通知。

## 15:32 普通分享链接入口纠偏

GVKIT_DINGTALK_LINK_FEEDBACK_20261129_1532
制作人0.7.18真机反馈：粘贴 https://alidocs.dingtalk.com/i/nodes/MNDoBb60VL92ewGZunaa1oGbJlemrZQ3?utm_scene=person_space，点确定提示“请复制打开目标页签后的钉钉文档链接”，不知道是什么意思/看似无反应。实查 preciseLink 强制 sheetId 拒绝正常文档分享链接。已给制作人当前可用的明确设计案链接 ?sheetId=kgqie6hm。请继续本事项，只修正常分享链接解析和清晰反馈，不重做 OAuth、绑定或同步，不增加凭据/系统。读正式事项最后一节：安排/待执行/a98cf64d-68ad-4dae-9d31-c53775e8a6f2.md。优先利用官方可靠的默认/实际页签解析，普通链接若可唯一确定目标就直接绑定；无法确定才明确告知“这个链接只指向整个文档，未指定要同步的表格页签”，提供最简单可执行方式（必要时选页签）。不得猜测多页签目标、硬编码特例、假报绑定完成。带 sheetId 的链接仍一次确定完成保存。无效格式和缺失页签分别明确反馈、用户知道下一步；不要无反应。既有私有 Vault、长期 OAuth、后台自动同步和正确数据保持不变。只做最小必要改动、关键验证与必要一次非六代独审，及时项目级 Git 提交并正式发布，禁止扩大范围、循环审核、全量回归；若制作人试用期间已绑定真实事项，不得清理/重绑/写其文档进行测试。工程记录追加 /root/gvkit/dev/20261129-dingtalk-sheet-independent-publish.md，真实交付后更新正式事项。

已向原会话发送并取得 accepted 回执。

## 首次同步实际故障

GVKIT_DINGTALK_EXISTING_CHILDREN_SYNC_20261129
制作人新反馈：用明确页签链接保存成功但已有子事项完全未同步。实查中心 Vault 已存「文明权杖内部试玩设计」根 01a216e0-6493-7403-89f2-e02284798e52 的 dingtalk_sheet（设计案 kgqie6hm，order 5 IDs）；正式 DB 仍零 binding，服务 active。直接调用生产源 socket 的 list_sheet_publications 和针对该根 read_sheet_title_tree 都报 SourceError source_not_ready。list 实现强制刷新 ArrangeIndex 全量逐文件读取后又逐文件解析，疑似生产规模耗时超限；定向 sidecar search dingtalk_sheet 已实测准确命中该事项。请先修实际首次同步故障，定位原因后采用最简单定向查询/读取方式，避免全量逐文件扫描和只延长超时。无需用户新增事项或重新绑定。完成后直接让制作人已经保存的真实绑定正常同步已有子事项，核对正式钉钉读回，只写该目标范围、不改源事项、不造假测试事项。正式事项最后一节已补充。与当前普通链接反馈修正合并一次制作发布，仍只改必要代码，禁止扩项。

原会话已接收补充任务。

## 15:50 首次同步恢复与 0.7.19 正式发布

- 运行事实确认首次同步失败来自生产源适配器的全量 Arrange 扫描：`list_sheet_publications` 与 `read_sheet_title_tree` 均在生产规模下超时并被客户端折叠为 `source_not_ready`。本轮改为复用现有私有 sidecar 的定向 `search + read`：只搜索保存了 `dingtalk_sheet` 的事项、目标根、直接子项、第二层子项和已知旧行身份，不延长超时、不新增重试或服务。
- 唯一非六代独立代码审核发现一项真实问题：冲突副本与模板副本曾被定向搜索过早过滤，可能把重复 GVID 误判为唯一原件。已最小修正为“发布候选只接受安全原件，身份核对保留 unsafe 副本作为冲突证据”；既有绑定遇重复身份也会得到 `root_state=conflict` 并停止同步。collab-board 38/38 测试、Python 编译和 diff-check 通过；提交 `be41867b3e82f00653f2495d38cd27fd32a48eee`。
- 正式 runtime 已原子更新 `source_adapter.py`，与提交文件 SHA-256 同为 `5688e938cca8c4db394b75c55e08dff9395e724ea9bed09d6f2eec5e96ee9f46`；source socket、source service、Web service 均 active，`/healthz` 返回 200。现有根 `01a216e0-6493-7403-89f2-e02284798e52` 无需重新绑定即自动建立正式 binding，目标为设计案 `kgqie6hm`。
- 生产源读回该根 `active`、5 个两层身份、`issues={}`，与保存的 order 5 项一致。正式 binding 为 `enabled=1`、`pending=null`、`status=synced`：服务端已通过钉钉官方 readback 确认 4 个实际数据行（另 1 个身份是拥有子项的分组，不单独占数据行），既有 C/D 状态保持。额外启动的孤立一次性 OAuth 客户端返回 `connection_required`，未被用作证据、未重试写入；权威证据采用正式服务只有在官方读取确认后才持久化的 `synced` 状态。
- GVKit 入口反馈现在明确区分三类：非钉钉/格式错误链接；只指向整个文档、未指定表格页签的分享链接；带唯一 `sheetId` 的准确页签链接。普通分享链接若无法从 URL 唯一确定目标，不猜列表第一项，直接提示先打开要同步的页签再复制浏览器地址栏完整链接。定向入口测试 1/1、TypeScript 检查与生产构建通过。
- GVKit 项目级提交 `f6425de18d9340bc68063e1b5fdbf2227986538e`，版本 0.7.19；公开 `master` 与 `0.7.19` 标签均指向该提交，仓库保持 public。GitHub Release ID `462161405`，`draft=false`、`prerelease=false`，仅含 `main.js`、`manifest.json`、`styles.css`。
- 三件资产匿名下载均 HTTP 200 且与本次构建逐字节一致：`main.js` SHA-256 `cf4839e04a988954b8731e9b3dfb59ffff25b3e56ae2cb466cc4d018d152d435`；`manifest.json` `6f66e0d72078ef1aa3617abcfe9d885513da0ffcccd26e74e840392166edd7b8`；`styles.css` `7994187e749c21737dc6daebc070f8fcb787d5237ccd731658353770893ad94c`。正式发行：https://github.com/guozeus/gvkit/releases/tag/0.7.19 。
- 验证等级：`static + focused_test + production_build + production_service + production_binding + official_service_readback + public_release_readback`。服务端首次同步已真实完成；0.7.19 的手机/桌面提示体验仍由制作人通过 BRAT 更新后确认。本轮不发送钉钉完成通知。

## 现有标题与勾选状态纠偏

GVKIT_DINGTALK_EXISTING_HEADER_AND_CHECKBOX_20261129
制作人最新真机反馈：数据终于出现，但从第4行另建了“子事项/下级事项”等表头，且几个已实现被自动勾选，制作人已手工取消。明确要求保留钉钉原第1行标题（事项/描述等），第一个实际事项必须从物理第2行开始，不生成额外表头。A直接子事项，B下一级事项，组内多行A只首行写；C/D由人操作，新事项默认未勾选，后续状态保持，程序绝不自动勾选。实查正式 binding 根 01a216e0-6493-7403-89f2-e02284798e52「文明权杖内部试玩设计」→设计案 kgqie6hm，synced、start=4、4业务行。最新正式事项最后一节已写入。请直接修正布局及实际复选框行为，核对官方真实值和显示，保留原第1行全部标题/样式，将当前绑定迁移至第2行起，按稳定ID保留用户刚取消的勾选及其他实时C/D状态，清除程序自己多生成的表头，不能覆盖无关业务内容，不要求用户解绑/重绑或再手工整理。不猜其他页签。已有 OAuth、私有源同步链路、顺序与正确功能保持。只做必要改动，不额外编辑锁/暂停勾选/人工确认/复杂通用迁移框架，不把合法并发当风险；必要一次非六代独审与实际读回后及时提交、正式部署（无客户端变化则无需升版），直接让这张真实表格达到意图。工程记录追加，实际完成后更新正式事项。

原会话已接收纠偏任务。

## 17:21 现有标题布局、复选框与正式表格迁移完成

- 运行事实确认旧实现把程序表头写在第 4 行、业务写在第 5–8 行；制作人手工取消后，正式表格 C 列四行均为 `false`，D 列四行均为 `true`。迁移按隐藏 E 列稳定身份保存每一行实时 C/D 值，没有用源事项状态推导或重置复选框。
- collab-board 改为保留钉钉原第 1 行标题和样式，把程序标记只放在隐藏 E1，业务从第 2 行开始；A 是直接子事项，B 是下一级事项，同组后续行 A 留空。旧程序表头和旧业务区已清空，行 6–8 官方读回为空。
- 首次正式迁移后发现钉钉 `clear_range(all)` 会把原唯一条件格式应用范围从 `B2:C200` 自动切成 `B2:C5,B10:C200`；物理布局虽已正确，严格 readback 因此仍为 `start=4 / target_changed`。最终前向修复只在完整确认迁移后单元格、隐藏 E、C/D、唯一规则 ID 与除范围外全部批准字段时，将同一规则恢复为 `B2:C200`；不接受多规则、任意范围或其他用户规则。新迁移也在原子移动/清理完成后单独恢复该规则；若中断，下轮按相同严格事实幂等续办。
- 聚焦独立非六代审核最终结论 `PASS`，无必须修正项；聚焦 3 项测试、范围拒绝矩阵、Python 编译和 diff-check 通过。最终 collab-board 提交 `63d73966a2e7873aee61a1373bc9ace6ffd1b816`（`Repair DingTalk header migration settlement`），master 工作树干净。
- 正式 runtime 已更新并重启，`collab-board.service`、source socket 均 active，loopback health 200，运行文件与提交一致，数据库外键检查为空。正式 binding 已由 `target_changed / start=4` 自动结算到 `synced / start=1 / pending=null`。
- 钉钉官方最终读回：设计案 `kgqie6hm` 的非空范围为 `A1:E5`，第 1 行仍是“事项 / 描述 / 已实现 / 空标题”，第 2–5 行是 4 条业务数据；C 四行全为未勾选，D 四行保持勾选，所有公式为空，E 列继续隐藏，条件格式恢复为原 `B2:C200`。没有写其他页签、没有改源事项、没有重绑。
- 本轮只改服务端 collab-board；GVKit 客户端仍为 0.7.19，无需升版或重新发布。验证等级：`static + focused_test + independent_review + production_service + official_service_readback`。制作人可直接刷新已打开的设计案页签体验最终布局。
