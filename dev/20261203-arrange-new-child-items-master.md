# 2026-12-03 安排新增两条子事项｜主控记录

## 置顶范围与顺序

仅处理父事项 `01a1757c-ebff-768c-b1c4-209b3f4c126c` 下两条直接未完成子事项，严格串行：

1. `01a2397c-51b7-77e7-be6c-46505e902c03`：新增事项输入框未提交草稿跨插件更新及 Obsidian 退出/重开持久恢复；只在创建明确成功后清除，失败或结果不确定时保留，绝不自动创建事项。
2. `01a2397b-6c6b-7179-9c9b-b54577e4587a`：保持既有子事项创建顺序，只改变详情首次打开定位，使最新创建子事项初始可见；不破坏手工滚动、两个详情 pane 独立滚动/恢复及桌面/手机体验。

不处理父项其他子项，不重复已发布功能。第一批正式发布并回写收口后才启动第二批。

## 接任核对（2026-12-03）

- 唯一主线：`master`；接任提交 `529c177`，与 `origin/master` 一致；工作树接任时干净。
- 当前版本：`0.7.32`（`manifest.json`、`package.json`）；当前正式功能 tag `0.7.32` 为 `119c2bd`，其后两笔为发布/复盘工程记录。
- 发布约束：生产构建后升级版本并提交当前全部应版本化修改；公开 GitHub Release 上传 `main.js`、`manifest.json`、`styles.css`，匿名 HTTP 200 且逐字节回读一致；保留公开安全主线和隐私扫描。
- 会话核对：控制台当前 `/root/gvkit` 可写 target `ct_f5d8096ac25531475424b991f5e5a44b` / session `codex-20261203-121208` / thread `01a23a1a-4fe8-71e3-b8d2-fabcd8d9c6ff` 是本唯一主控本身。历史日志中的旧 active 标记最后活动早于已完成并发布的 0.7.31/0.7.32 工作，不是当前业务文件活动写入者；接任时无另一真实同文件写入者。
- 正式 Vault 已读回：父项与两条子项均 `gvkit_arrange:true`；两条子项的 `parent` 均精确指向上述父项，`completed_at` 为空，事项正文无附注；父项约束桌面与手机体验一致。
- 行动路由：`arrange.execute_direct_children` 与 `codex.web_console.session.create` 均从 `/opt/chatgpt-dev-mcp/action-routes.json` 读回，source SHA-256 `bf51cbab9f2796d9813470c61bd9d997c481a60cd46a883015a303d933c8c704`。
- 开发日志 work：`work_6c3907be4d1443af9d5b2d02b99ae667`。

## 第一批｜唯一制作会话任务

### 权威意图

实现新增事项输入框草稿的本地持久保存：输入过程中及时写入现有插件本地持久化；GVKit 更新、插件重载、Obsidian 退出并重新打开后恢复为仍可编辑的未提交草稿。草稿不自动创建事项；仅事项创建明确成功后清除，失败或结果不确定时保留。更新流程与用户输入解耦。桌面与手机同一正确语义。优先复用现有、最直接的本地持久化能力，不新增云同步协议、通用草稿框架或无关机制。

### 制作者必须完成

- 实读 `/root/AGENTS.md`、`/root/gvkit/AGENTS.md`、本记录、`dev/20261126-auto-update-decoupling.md` 中与新增事项草稿/更新交接相关部分，以及实际源码与直接/隐藏调用。
- 实读 `/root/.codex/skills/ue-design-principles/references/UE设计最高置顶原则与逐项优化验收.md`；本次不新增不必要界面或文字，保留必要状态/反馈，确保桌面与手机体验正确。
- 在修改前明确输入事件、持久化时机、恢复时机、创建成功/失败/不确定分支和受影响的既有正确路径；只做第一批必需修改。
- 负责第一批业务源码、必要聚焦检查、TypeScript 检查、生产构建、版本升级、项目整体提交、正式 GitHub Release、公开三资产匿名逐字节读回，以及把准确结果持续写回本记录。不得运行测试套件、大规模回归或额外浏览器 QA；不得改 Vault 事项状态，Vault 由主控收口。
- 不创建 branch/worktree/候选状态；不修改 Codex 本体、官方安装、全局配置或基础环境；同一业务文件由本会话独占写入。
- 交付需包含：完整成果、关键依据/聚焦验证、提交/tag/Release/资产核验、未验证项与必要下一步。制作人真机体验明确保留为未验。

### 制作人特别提醒（首次任务必须实际读取并逐字遵守）

特别提醒注意：
始终围绕本次工程置顶;意图行动，优先使用简单、直接、可验证的方法，尽快直接完成最小可用版。严禁为了假设性的风险引入无意义的额外防御式开发（需要避免的行为：包括但不限于哈希审计、全量防御框架、通用工作流、复杂中间层或额外系统等），避免过度设计，避免过度工程化。只做意图需要的功能，尽可能快的实现功能以让我体验，开发过程越敏捷越好，确保所有行动都是为了尽快按照置顶;意图，让我体验到第一个可用版本。不要做任何额外的事，只做意图直接必需的事。这是制作人自己私人使用的项目，按照有效迭代次数决定质量的原则，即便有什么要补充的，都在之后的迭代过程补充，不要在每次开发的版本做额外的事。每次开发只做那次开发需要实现的功能。

而且特别注意落袋为安原则，一定只实现本次工程要做的功能，一定一定保证之前已经正常运行的功能和体验绝对不受影响绝对不会改变。请注意，落袋为安指的是不属于本次工程的已实现功能和体验不要变，不是指代码不要变。

### 单主线短契约

制作人是唯一开发者，所有 AI 会话都是工具。只沿现有 `master`，禁止 branch/worktree/候选版本。第一批核心成功标准达成且必要聚焦验证通过后，立即统一提交项目全部应版本化修改并发布当前整体状态；缓存、构建产物、凭据和运行数据不入库。独立审核不是默认阶段，也不阻挡提交发布；只有核心目标未达成、已证破坏必须保留的功能/数据、真实重大数据/安全/权限/不可逆风险或明确强制发布条件才阻断。

## 会话台账与进度

| 批次 | 责任 | 正式身份 | 状态 | 结果处置 |
| --- | --- | --- | --- | --- |
| 主控 | 意图、排队、监督、回收、Vault/最终收口 | target `ct_f5d8096ac25531475424b991f5e5a44b`; thread `01a23a1a-4fe8-71e3-b8d2-fabcd8d9c6ff` | 进行中 | 已完成接任核对；准备派发第一批 |
| 第一批 | 唯一制作与发布 | target `ct_5313f18cdbceac97d9df0ec2f08f5af5`; session `codex-20261203-121712`; thread `01a23a1e-eff5-77f3-9555-e88fd889ae7e`; profile `gpt-5.6-sol-high` | 已制作、提交、正式发布并匿名验收 | `0.7.33` / `62a8eac` / Release `467254754`；待主控按下方边界回写第一批事项，第一批收口前不启动第二批 |
| 第二批 | 唯一制作与发布 | 待创建 | 排队中 | 第一批发布及事项回写后启动 |

### 第一批执行进展

- 2026-12-03 12:17 起：唯一制作者已确认 `master`/`origin/master` 同在 `529c177`，版本 `0.7.32`；工作树仅有本主控记录这一应版本化新文件，无另一真实同文件写入者。
- 已核清现状：新增事项标题、日期与重复设置只由 `ArrangeView` 内存持有；自动更新时 `rememberForUpdate()` 仅通过当前 leaf 的瞬态回调恢复，不能跨 Obsidian 退出/重开；插件现有 `PublishSettings` 已统一承载 `loadData()`/`saveData()` 与顺序写入队列，可直接复用而无需新协议或通用草稿框架。
- 第一批最小语义已确定：输入、日期或重复设置变化后及时写入现有插件本地数据；视图打开时恢复为未提交输入；热更新瞬态快照仍优先覆盖持久快照且不成为更新门槛；创建真正失败保留草稿，`ArrangeCreateError.createdId` 已由 Store 通过实际文件存在确认“事项已落盘”，属于明确创建成功；只有明确成功且当前输入仍是本次提交快照时才清除本地草稿，提交期间的新输入不得被清除。
- UE 边界：不新增常驻元素或说明文字；正常恢复静默发生，沿用现有输入框、日期按钮与创建反馈；仅本地草稿写入真实失败时使用现有创建状态区给出必要错误反馈。桌面与手机复用同一数据和交互路径。
- 实现完成：`PublishSettings` 新增 `arrangeComposerDraft` 的读取/顺序写入/删除；插件启动时即建立同一个 settings 实例并同时供 Arrange 与原有设置使用；`ArrangeView` 对标题、日期、重复设置做 180ms 本地保存，普通关闭时落盘，更新切换只异步落盘且继续使用 leaf 瞬态恢复，不把用户活动变成更新门槛。提交前先确认草稿已写入；真正失败/未知结果不清除，Store 已用实际文件存在确认的 `ArrangeCreateError.createdId` 与普通成功均作为明确创建成功；只有当前输入仍等于本次提交快照时才清除，提交期间新输入不会被旧提交清掉。
- 聚焦验证：`npx tsc --noEmit --skipLibCheck` 通过；新增单项 `tests/arrangeDraftPersistence.test.ts` 通过，覆盖现有插件数据队列写入、调用方对象隔离、重新实例化读取恢复与明确清除；`git diff --check` 通过。未运行测试套件、大规模回归或浏览器 QA，符合本批边界。
- 版本已升级为 `0.7.33`；`npm run build`（TypeScript 检查 + 正式生产构建）通过。发布资产本地 SHA-256/字节：`main.js` `48acf7df49f2cdbd2658a0d8567a6757587c9e04181c5470703325c08b294d2c` / 595964；`manifest.json` `804a3c5abacbc4a25ab359e5a1ac997a9b0ee1e920d702f378d6eeea5181b1ea` / 277；`styles.css` `e7d8e394f8f55cacbfd7d0a788309b64c6aa785707c9d276c720d027a1244d5c` / 52223。
- 公开准入检查通过：源码、测试、README 与三生产资产未发现私钥、GitHub token 等真实凭据标记；生产代码完整主机仅为既有公开 `api.github.com`、`github.com`、`grealm.net`、`alidocs.dingtalk.com`，通用同步 URL 仍由用户本机配置、Bearer 值仍只来自设备 SecretStorage。共享行动路由 `github.release.publish` 查询结果 `not_found`，source SHA-256 `bf51cbab9f2796d9813470c61bd9d997c481a60cd46a883015a303d933c8c704`；沿项目既有 GitHub CLI/准确 ref 发布路径继续，不改变防误推 pushurl。

### 第一批正式提交与发布结果

- 项目级提交：`62a8eaccbdd928026c6726fdc64a7f31a6541684`（`Persist unsubmitted arrange drafts`），父提交精确为接任基线 `529c177ded940e7825c4d2aa155a52290debee26`。提交纳入当时项目全部应版本化修改：业务源码、版本文件、本单项聚焦测试及本主控记录；构建产物未纳入 Git。
- 远端在推送前再次核对为 public，`master` 精确等于父提交；保留原防误推 pushurl，使用已核实的 `guozeus` GitHub CLI 登录态与准确公开仓库 ref 快进推送。Release 创建与三资产验收时，正式 tag `0.7.33` 与远端 `master` 均指向上述完整提交；随后本发布结果记录沿同一主线另行提交并推进 `master`，tag 仍固定指向正式功能提交。全程未推其它引用、未强推、未接入旧 0.5.0 历史。
- 正式 GitHub Release：`0.7.33`，ID `467254754`，`draft=false`、`prerelease=false`，target commit 精确为 `62a8eaccbdd928026c6726fdc64a7f31a6541684`，链接 <https://github.com/guozeus/gvkit/releases/tag/0.7.33>；匿名 latest API 读回仓库仍为 public，三 assets 名称精确为 `main.js`、`manifest.json`、`styles.css`。
- 三资产匿名下载均 HTTP 200 且与本次生产构建逐字节一致：`main.js` 595964 字节 / `48acf7df49f2cdbd2658a0d8567a6757587c9e04181c5470703325c08b294d2c`；`manifest.json` 277 字节 / `804a3c5abacbc4a25ab359e5a1ac997a9b0ee1e920d702f378d6eeea5181b1ea`；`styles.css` 52223 字节 / `e7d8e394f8f55cacbfd7d0a788309b64c6aa785707c9d276c720d027a1244d5c`。
- 已验证等级：`static`（代码/影响路径核对、TypeScript、diff）、聚焦 `production_bytes_mock_api` 等价的插件数据持久化单测、正式生产构建、`production_readonly` 公开 Release/API/三资产匿名读回。未验证：未运行全套测试、大规模回归、浏览器 QA；未在真实 Obsidian 桌面/手机上执行退出重开、BRAT 更新中的草稿恢复。制作人需通过 BRAT 更新到 `0.7.33` 后在真实桌面与手机体验；提交发布不等于该真机验收。
- 第一批业务、提交、发布与公开资产核验均已完成。本会话不改 Vault 事项、不标 `development_completed`、不碰第二批；主控下一步应先按 `arrange.ai_execution_handoff` 路由读回本文，仅回写第一批事项 `01a2397c-51b7-77e7-be6c-46505e902c03` 的简短交付说明、本文路径与 `development_completed:true`，不改 `completed_at`、父项、兄弟项，再按既定串行约束决定第二批启动。

## Vault 回写边界

每批真实发布与必要核验完成后，主控先执行 `/root/bin/action-route arrange.ai_execution_handoff`，读回本记录，再用正式 Obsidian MCP 按最新 SHA 仅更新该批准确事项：附注只留简短交付说明和 `gvkit/dev/20261203-arrange-new-child-items-master.md`，显式设置 `development_completed: true`；不碰 `completed_at`、父项、兄弟项或另一批未完成事项。写后读回对账。
