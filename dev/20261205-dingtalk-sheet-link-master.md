# 钉钉正常链接发布｜事项主控｜2026-12-05

## 主控执行记录

### 2026-12-05 10:02 CST｜接任与门禁
- 唯一主控 Codex thread：`01a243ed-f166-7fd0-9c6b-6fad7a7f0de3`；原生 Goal 已创建并保持 active；开发会话日志 work：`work_b7ac4afb9c444fa2b1a68fba6bd292c3`。
- 已完整实读本文件与 `dev/20261204-dingtalk-sheet-link-resolution.md`，并核对工作区当前为 `master...origin/master`；已有三份 untracked dev 记录均保留，不删除、不覆盖。
- 当前阶段清单：①读取与现状核对（进行中）→②唯一专业制作与聚焦验证→③必要独立收尾审核→④项目整体提交、部署与 GVKit Release→⑤匿名读回与收口。
- 外部工具交互门禁：目标工具为钉钉文档表格官方只读页签查询及既有发布链路；允许范围仅为两组样本文档的只读元数据核查、mock/隔离验证和本轮最终产品发布，不向真实样本表格写测试内容；权威事实来源为钉钉官方接口真实返回与正式构建/发布读回，UI 展示、按钮点击、accepted 或本地推断均不能冒充外部成功；凭据仅复用既有服务端身份与 SecretStorage，不新增、不输出；记录落点为本主控文档及两个真实项目既有工程记录。按制作人已批准边界判定 `PASS/AUTHORIZED`，若官方无可靠 anchor 映射立即采用真实页签选择，不开展复杂逆向。
- 已沿 `codex.web_console.session.create`（source SHA `bf51cbab9f2796d9813470c61bd9d997c481a60cd46a883015a303d933c8c704`）正式创建唯一专业制作会话：target `ct_526d5411000f87ca49a4243635232775`，resolved session `codex-20261205-100409`；请求 profile `gpt-5.6-sol-high`，启动回执实际模型 `gpt-5.6-sol`，待首句后继续读回 thread/effort 与送达状态。

### 2026-12-05 10:10 CST｜唯一专业制作会话接任
- 正式身份已读回：target `ct_526d5411000f87ca49a4243635232775`，resolved session `codex-20261205-100409`，thread `01a243f1-dbb7-7e41-9763-585bcabf9416`；实际模型 `gpt-5.6-sol`，reasoning effort `high`，符合本轮专业制作选模要求。
- 已创建原生 Goal 并绑定开发日志 work `work_b7ac4afb9c444fa2b1a68fba6bd292c3`；本轮由该唯一专业制作会话连续负责实现、聚焦验证、两个项目整体提交、collab-board 正式部署、GVKit 正式 Release 与匿名逐字节读回，不另派重复制作会话。
- 已完整实读两工程 `AGENTS.md`、本文件、`dev/20261204-dingtalk-sheet-link-resolution.md`、`dev/20261203-arrange-new-child-items-master.md` 中完整逐字制作人特别提醒、`/etc/grealm-development-principles.json` 现行原则/默认单线开发，以及现行 UE 七原则全文。最新明确任务覆盖 collab-board 旧记录中“实现 owner 不提交/不发布”和“禁止测试”的冲突旧边界；仍保留单一 `master`、逐目标文件 guard、最小聚焦验证、零真实样本写入等有效约束。
- 当前短行动清单（严格一项进行中）：①完整规则/现状/发布路径核对（进行中）；②官方只读页签元数据与最小改动面；③两工程实现与 mock 聚焦验证；④构建/隐私扫描/强制检查；⑤两工程整体提交、部署与 Release；⑥匿名 HTTP 200、逐字节读回和收口。
- 外部交互契约继续判定 `PASS/AUTHORIZED`：钉钉只允许官方 `get_all_sheets` 等非秘密元数据只读，不向两组真实样本或任何真实业务表写测试内容；隔离验证只用 mock；保存状态来自本地/服务端持久化回执，权威同步状态只来自 collab-board/钉钉真实结果，UI 点击、请求 accepted 或本地推断不得冒充已同步；部署与 Release 只以正式服务读回、GitHub Release/API、匿名资产 HTTP 200 与本地生产字节一致为成功。
- UE 置顶意图：首次轻用户只需“粘贴链接→确定”；仅当官方事实不能唯一确定目标时显示真实页签名称并让用户一次点选；选择后保存，随后独立呈现权威同步结果。不新增研究 ID、anchorId/sheetId 概念、额外确认、预览或说明文字。手机可编辑控件沿现有 Obsidian 原生交互，不新增网页 viewport 或全局缩放机制。

### 2026-12-05 10:25 CST｜只读事实与最小改动面
- 两工程均为现有 `master`；GVKit 基线 `9736539` / tag `0.7.35` / `origin/master`，工作树仅有三份既存 untracked `dev/20261203-new-vault-initialization.md`、本事项实测与主控记录；collab-board 基线 `8426b2d`，工作树干净。未删除、覆盖或回滚任何既有改动。
- 实际链路已核清：GVKit `src/dingtalkSheet.ts` 目前只接受顶层 `sheetId` 并把 `dingtalk_sheet.url` 写回事项原件；collab-board `sheet_sync.discover()` 由中心 Vault 原件发现配置并权威同步；`sheet_api.py /targets` 已复用同一 `publication_device` 发布 Key 和服务端 OAuth，但旧实现只核对精确 `sheetId`。因此最小改动是扩展该既有只读端点对文档链接返回官方页签列表，GVKit 仅在链接无顶层 `sheetId` 时调用；既有准确 ID 路径继续原样保存，不新增凭据、设置、服务或运行时浏览器依赖。
- 正式运行事实：collab-board、source sidecar/socket 与 sheet wake path 均 active，`/healthz` 返回 `ok`；项目源码 `sheet_api.py`、`sheet_axls.py`、`sheet_sync.py` 与 `/opt/collab-board/runtime` 当前逐字 SHA 一致，部署惯例为项目干净提交后执行既有 `scripts/deploy_collab_board.py --refresh-sheet`。
- 已用现有服务端 OAuth 对 node `EpGBa2Lm8ajQrDediR1neY51WgN7R35y` 执行一次官方 `get_all_sheets` 只读调用。原始非秘密元数据只含 `name`、`sheetId`、`tabColor`，没有 anchorId 或其它可靠映射字段：`2026年12月第1周` → `st-cd6f9788-27705`，`模板` → `st-34423128-36208`。两条实测 anchor 均无法由官方元数据自动映射，批准方案应直接显示这两个真实名称供一次点选；不开展 DOM/逆向映射。
- 当前清单更新：①规则/现状/发布路径核对（完成）；②官方只读页签元数据与最小改动面（完成）；③两工程实现与 mock 聚焦验证（进行中）；④构建/隐私扫描/强制检查；⑤整体提交、部署与 Release；⑥匿名读回和收口。

### 2026-12-05 10:45 CST｜实现与聚焦验证
- collab-board 已沿逐目标 file guard 事务 `20261205t021318z-4fd5008930ca` 修改并读回 `sheet_axls.py`、`sheet_api.py`、`tests/test_sheet_sync.py`：新增只读 `sheet_request()`，`sheet_target()` 的精确页签强约束保持；`/api/machine/sheets/targets` 对无顶层 `sheetId` 的正常文档/anchor 链接返回官方真实页签，对既有顶层 `sheetId` 仍只返回唯一匹配页签，重复 ID 或无匹配继续拒绝。认证仍是原 `publication_device` 发布 Key，官方访问仍是服务端既有 OAuth。
- GVKit 已实现三条用户路径：①顶层 `sheetId` 直接按原链接保存，不新增发布 Key 查询门槛；②普通文档单页签由官方结果自动生成准确链接并保存；③普通文档多页签或无法官方映射的 anchor 链接，只显示官方真实页签名称，点选即保存干净的顶层 `sheetId` 链接，不保留可能与选择冲突的 anchor。未向用户显示任何 ID。
- 保存后状态已分层：事项原件写入成功先显示“已保存”；随后只读轮询匹配 node/sheet 的正式 binding，只有服务端权威状态 `synced` 才显示“钉钉表格已同步”；旧 binding、不匹配目标、后台发现中、原件等待、OAuth/权限/限流/目标变化和无法核对均显示各自未同步/未核实状态，不把点击或保存冒充同步成功。
- UE 核对：初见只显示链接、原有附注缩进和“确定”；只有多页签时隐藏原输入/缩进/确定，唯一焦点变为真实页签名称按钮；点选后立即进入保存/同步状态。没有新增 ID、说明页、预览、二次确认或常驻技术信息。Obsidian 输入仍为既有 16px，未引入网页 viewport/缩放副作用。
- 聚焦验证通过：GVKit `npx tsc --noEmit --skipLibCheck`；`tests/dingtalkSheet.test.ts` 真实组件隔离测试覆盖精确 ID 免查询直存、普通单页签自动、anchor 多页签真实名称选择、canonical 链接及权威同步状态；collab-board 正式模块直接隔离调用覆盖文档/anchor 返回全页签、顶层 `sheetId` 只返回匹配与原精确发布解析；`py_compile` 通过；两工程 `git diff --check` 通过。
- collab-board 既有 `tests/test_sheet_sync.py` 当前模块级导入仍引用已从 `sheet_layout.py` 删除的 `LEGACY_HEAD`，因此指定 unittest 无法装载；该问题早于本轮且与本轮页签入口无关，没有扩大修复。新增行为已用同一正式模块的直接隔离调用验证，未运行全量回归。
- GVKit 已升级 `0.7.36`，`npm run build`（TypeScript + production esbuild）通过。本地三资产：`main.js` 605345 字节 / `d0180d33e2585a936e11bd8436e715a5ec3e220ed2fc606c403d82499969ce4e`；`manifest.json` 277 字节 / `34ac7f8a64b661bb539cafaa5409c702f441f9cdb40f5807264ca3207e579bd2`；`styles.css` 52223 字节 / `e7d8e394f8f55cacbfd7d0a788309b64c6aa785707c9d276c720d027a1244d5c`。
- 公开准入扫描通过：项目源码、测试、README、既有工程记录及三生产资产未发现私钥、GitHub token 或符合正式格式的 collab-board Key；生产完整主机仍只有既有公开 `api.github.com`、`github.com`、`grealm.net`、`alidocs.dingtalk.com`，本轮未引入非公开公司主机、设备 token 或 OAuth 内容。共享路由 `dingtalk.sheet.read`、`github.release.publish`、`collab-board.deploy` 均 `not_found`，source SHA-256 `bf51cbab9f2796d9813470c61bd9d997c481a60cd46a883015a303d933c8c704`；继续沿项目既有官方 API、部署脚本和 GitHub CLI 路径。
- 当前清单更新：①②③④完成；⑤两工程整体提交、collab-board 部署与 GVKit Release（进行中）；⑥匿名读回和收口（待处理）。

### 2026-12-05 10:27 CST｜整体提交、正式部署、Release 与匿名读回完成
- 两工程均沿现有 `master` 整体提交。GVKit 提交 `53d50deadcc2e0b48b564dc53a25fcbaa6341097`（`Support DingTalk sheet link selection`）；collab-board 功能提交 `cee816cad426e011e23da0450fc0e9602a826f80`（`Expose DingTalk document sheet targets`）。三份本地 `dev/` 内部记录继续保留为未跟踪文件，没有进入公开仓库。
- 首次运行既有 `scripts/deploy_collab_board.py --refresh-sheet` 后，健康端点和服务均正常，但逐字节核对发现刷新白名单漏掉本轮变更的 `sheet_api.py`，因此没有把脚本退出 0 冒充完整部署成功。已将 `sheet_api.py` 纳入同一既有刷新集合并提交 `59ef10875dd09d1406d2b46629e6902db7dee26e`（`Refresh sheet API during deployment`），随后重跑正式部署。
- collab-board 正式部署已完成：`collab-board.service` 与 `collab-board-source.service` 均 `active/running`、`ExecMainStatus=0`；`http://127.0.0.1:8145/healthz` 返回 `{"status":"ok","service":"collab-board"}`。项目与 `/opt/collab-board/runtime` 的 `sheet_api.py`、`sheet_axls.py`、`sheet_sync.py` 已逐字一致，SHA-256 分别为 `82779e9e1bd7a56950349de2ce9ee817db685c5fe3e2ed744736d314021a5153`、`9666210185bc361195ae56a1a8db782e44ea166872200d862b09546d9387b3e3`、`fceecd3e7a335afee13313c2127ba1bf9f35764dcbf1e9a170c2c2eb3ebc902f`。
- GVKit 公开安全主线已精确 fast-forward：远端 `master` 从父提交 `9736539b99e1cbd0b31ce6081c56280ee0499ccf` 推进到 `53d50deadcc2e0b48b564dc53a25fcbaa6341097`；安全祖先仍在、旧私有 `c74a79e` 不是祖先；只推送准确 master 与 `0.7.36` tag，没有 force/all/mirror，也没有改变 origin 的 pushurl 防护。
- 正式 Release 已发布：<https://github.com/guozeus/gvkit/releases/tag/0.7.36>，Release ID `469951770`，名称 `GVKit 0.7.36`，`draft=false`、`prerelease=false`、`target_commitish=53d50deadcc2e0b48b564dc53a25fcbaa6341097`，发布时间 `2026-12-05T02:25:25Z`。
- 匿名读回未携带 GitHub Authorization/Cookie。公开 master ref HTTP 200 且指向准确提交；tag ref HTTP 200，annotated tag object `a60773164716d1b12d89e01620ea6853e4ea0cba` 解引用到准确提交；raw master/tag 的 `manifest.json` 均 HTTP 200、version `0.7.36`，与本地逐字一致。
- 三项 Release 资产名称集合无多无少，均 `state=uploaded`、匿名最终 HTTP 200，并与本地生产构建逐字一致：`main.js` Asset `834907277`，605345 字节，SHA-256 `d0180d33e2585a936e11bd8436e715a5ec3e220ed2fc606c403d82499969ce4e`；`manifest.json` Asset `834907276`，277 字节，SHA-256 `34ac7f8a64b661bb539cafaa5409c702f441f9cdb40f5807264ca3207e579bd2`；`styles.css` Asset `834907279`，52223 字节，SHA-256 `e7d8e394f8f55cacbfd7d0a788309b64c6aa785707c9d276c720d027a1244d5c`。
- 验证等级：既有 `static`、`mock/production_bytes_mock_api`、钉钉官方只读元数据实查，以及本轮 `production_readonly` 正式服务部署与公开发布/匿名字节读回均完成。按批准边界没有向真实钉钉表格写测试内容，因此没有 `live_single_turn/live_multi_turn`；BRAT 更新后的 Obsidian 真机交互与真实业务同步仍需制作人实际体验，发布完成不冒充真机验收。
- 最终清单：①规则/现状/发布路径核对；②官方只读页签元数据；③两工程实现与 mock 聚焦验证；④构建/隐私扫描/强制检查；⑤两工程整体提交、collab-board 正式部署、GVKit Release；⑥匿名 HTTP 200、逐字节读回与主控记录收口——全部完成。

标记 GVKIT_DINGTALK_LINK_RESOLUTION_20261205

## 置顶唯一意图（制作人已明确同意）
在自御事项的「发布到钉钉文档表格」入口，接受钉钉正常复制的链接，无需用户研究任何 ID。三种路径：
1. 页签右键复制链接（iframeQuery=anchorId%3D...）：有可靠的官方定位/映射方法即自动确定目标，直接保存并自动同步；没有可靠映射则列真实页签让用户点选。
2. 文档普通链接：只有一个真实页签直接确定；多个则显示真实名称供一次点选，不猜默认页签。
3. 已有顶层 sheetId 的链接：保持原一次确定发布流程及既有绑定。

真实证据及两组样例：完整实读 /root/gvkit/dev/20261204-dingtalk-sheet-link-resolution.md。浏览器打开两 anchor 链接已分别确认选中页签真实 UI sheetId；尚未证实官方接口提供 anchor 映射。优先小规模只读实查官方 get_all_sheets 原始非秘密页签元数据及官方可用定位能力；禁止直接把 anchorId 当 sheetId、依赖大厅电脑/浏览器在线作为正式运行依赖或猜目标。若官方无可靠映射，直接用页签选择完成核心目标，不为自动映射做复杂逆向、额外系统或拖延发布。现有明确 sheetId 仍可直接使用。

## 执行边界
你是唯一事项主控，GPT-5.6 SOL Medium，负责校准、安排唯一专业制作、监督、必要审核、收口。实际工程 /root/gvkit 与 /root/collab-board，先实读两边现有源码、部署与发布惯例；沿现有 master，不建分支/worktree，协调两工程同一文件唯一写入。现有长期 OAuth、私有 Vault 源同步、C/D 人工勾选、排序、附注、既有绑定及其他功能完全保留，不重做架构，不额外引入用户凭据/设置/协作板发布 Key。查询页签的必要最简接入须复用现有身份权限，不能开放未授权文档查询、泄露密钥或错绑。真正必要的页面选取流程之外不增加确认、预览或审批。只读查询本轮样本文档，不向它或其他真实表格发布测试内容；隔离验证用 mock 或明确授权的测试资源。保留既有正常链接打开行为，若需要同时保留原 anchor 和明确 sheetId，核对实际定位。
用户操作应为粘贴链接→确定，必要时才弹出真实页签名称→选择→保存。显示实际成功状态，不把后台尚未核实的保存冒充已同步。直接验证三条入口、目标对应、既有准确 ID 路径及必要构建，核心达成即按项目现有方式 Git 整体提交、正式部署与 GVKit Release，供制作人体验，不等用户先验收才发布。非核心细节不阻断。项目私有 dev 记录不推至公开发布仓库。已有其他 untracked dev 记录不得删除或覆盖。

主控先核对目前实际项目会话，避免重复派工；按正式 codex.web_console.session.create 路由创建/接续，Codex 专业任务优先 GPT-5.6 SOL High，全程禁止六代 Codex；网页普通 Chat 不受此限制。安排专业制作时必须让其实际读到完整逐字「制作人特别提醒」（可在 /root/gvkit/dev/20261203-arrange-new-child-items-master.md 查原文，另读 AGENTS 与现行原则）。本轮用户要求同以前方法安排与监督；主控保持围绕意图，必要一次独立聚焦审核，仅实质阻断项修正，不做全量回归或循环审计。
把实际进展、会话身份、真实验证和发布结果持续追加在本文件。主控负责持续推进至真实发布，不假称结果。完成后报告版本、核心体验、真实未验项。通知仅北京时间08:00–20:00。
