# 2026-12-05 新增第三批｜事项标题与附注标色

任务标记：GVKIT_ARRANGE_ITEM_COLOR_C_20261205

## 最新制作人授权
本文件是 dev/20261205-arrange-mobile-interaction-master.md 的本轮最新范围补充，不推翻 A/B 两批。制作人刚明确补充：“如果能实现的话，在自御系统的事项标题和附注也支持标色。（发布到外置信息库后更容易阅读）还有这个事项，看能否支持。”
正式直接子项 GVID 01a23656-2695-766b-8a8f-4572616e4db0，路径 安排/待执行/01a23656-2695-766b-8a8f-4572616e4db0.md。已读回标题与用户消息一致、parent 01a1757c-ebff-768c-b1c4-209b3f4c126c、completed_at 为空。现由制作人明确授权纳入第三批 C，覆盖原“历史考虑项不自动执行”的排除条件。A/B 先完成、各自及时发布，C 不阻断 A/B。

## 置顶意图和可用版成功标准
让制作人能在自御系统直接编辑事项标题及附注，并使用既有 GVKit 标色方式标记所需文字；发布到外置信息库的映射文档时，标题与附注保留对应视觉标色，后续修改/清除也跟随现有自动映射更新。
- 默认复用既有蓝字、紫字、蓝底、紫底、清除标色的操作和格式。优先贴近已有选中文字标色的桌面/手机体验，不新设配色或通用编辑框架。标题需要能标记所选文字、正常显示，不把源语法暴露为标题内容；附注复用当前 Markdown 编辑器。
- 颜色只是文字表现，不改变事项 GVID、标题的业务文本语义、父子关系、完成/AI 已执行状态及原有项目、提醒等配色语义；保留正常输入、搜索命中/高亮、复制、滚动、保存、同步、手工排序等正确体验。主列表/子列表/详情正常呈现，不把内部标色符号泄漏为纯文本标题；对于钉钉等本次未要求支持标色的现有输出，至少保留原有可读纯文本语义，不扩大协议。
- 发布到外置信息库的根标题、子标题及附注按既有层级/顺序映射，保留标色且不破坏已有完成态底板表达、不改变原有根绑定、同步、重复事项排除等语义。复用现有阅读和编辑渲染，不另建发布系统。
- 如最小方案可直接达到上述目标，安排第三批实现并必要验证后立即发布，无需再次请求确认；若确有不可解决或会实质改变体验的产品取舍，先报告具体限制及最简单可行替代方案，不做无效防御开发。

## 已由监督会话实读源码的依据（以实施时最新源码为准）
1. src/formatting.ts 已有 StyleAction、WRAPPERS、removeGvkitStyleMarkup 及既有标色转换函数，蓝/紫字色和背景色均为轻量 GVKit 语法。
2. src/main.ts 的 COLOR_ACTIONS 与已有普通文档工具栏提供蓝字/紫字/蓝底/紫底/清除标色，优先复用既有交互与转换逻辑。
3. src/arrangeBodyEditor.ts 的 colors / arrangeColors 已支持渲染 GVKit 字色和背景色，编辑器保存原 Markdown 字符串，说明附注主要缺少在当前编辑选择中调用标色的操作路径；不重新实现颜色渲染。
4. src/arrangeView.ts 的 DetailPane.title 目前为 textarea，列表 paintTitle 直接展示 textContent 并实现搜索匹配；标题确需支持视觉样式的编辑/呈现，同时避免内部语法破坏标题文本语义。选择简单一致的实现，查清当前实际 title 消费点；不能简单把标签拼进纯文本框造成 raw 标记可见。
5. src/itemDocumentCore.ts renderItemDocument 使用 escapeTitle 转义 {} 等字符，若直接存现有颜色语法需针对性保留有效标色，同时继续转义普通文字；附注经 mapBody 分行生成，核对原有标色能否在对应文档渲染及同步过程中完整保留。检查完成态蓝色范围语义与标色区分。

## 执行边界
C 是独立需求，不提前与 A/B 并行改业务文件。沿原唯一主控监督，专业制作优先 GPT-5.6 SOL High；禁止 Codex 六代。按原主控文件执行单主线、落袋为安、敏捷发布、正式 Vault 回写规则，并要求专业制作会话实读原主控文件中两段制作人特别提醒完整原文。若需要方案校准，重点仅在编辑、呈现和发布三条必要路径，避免重新设计其它交互或大规模回归。只做必要聚焦验证、TypeScript 与生产构建，达成核心目标立即整项目提交/发布，核实正式 Release 和安装资产。真实可供验收后才按正式行动路由回写本准确 GVID，development_completed:true，completed_at 保持空。工程记录及会话身份持久化，附注只留短说明和项目路径。

## C 批次执行台账

- 唯一专业制作、验证、项目级提交、公开发布与事项回写执行者：本机原生 Codex thread `01a24573-dbd1-78b1-8c8a-dd984be08477`，项目 `/root/gvkit`；开发台账已绑定既有 work `work_113c8c6b596c4ef8ada829700a5e85cf`。任务标记 `GVKIT_ARRANGE_ITEM_COLOR_C_20261205_R1`。不新建分支/worktree，不委派其它源码写入者，不修改 Codex 本体或全局环境。
- 首轮实读：本文、`dev/20261205-arrange-mobile-interaction-master.md` 全文（含其中两段制作人特别提醒逐字原文）、项目 `AGENTS.md`、`/etc/grealm-development-principles.json`、现行 UE 原则完整原文、`external_tool_interaction_gate` 与 `shared-action-routing` 均已完成；最新意图以本文成功标准和制作人本轮任务为准。
- 开工基线：`master`、本地 `origin/master` 与 `HEAD` 均为 `d025219c5b275c6b8600ca2d821307a98f3554ab`（`Release GVKit 0.7.39 project state`），版本及指向 HEAD 的 tag 均为 `0.7.39`；开工时工作树 clean。A/B 已发布成果不重复制作。
- 顺序短清单：①身份、0.7.39 基线、首轮原文与外部契约（已完成）；②实查标题/附注从编辑、存储、列表/详情、搜索/复制、同步到映射文档的真实消费链并确定最小方案（已完成）；③实现必要源码与聚焦测试，完成 TypeScript、生产构建、差异和隐私准入（已完成）；④升级准确版本，项目级提交当前全部应版本化成果，快进公开 `master`，创建唯一 tag/正式 Release 并匿名逐字节校验三资产（进行中）；⑤正式 Obsidian 映射读回、按实时 `arrange.ai_execution_handoff` 路由仅回写准确 GVID 并读回收口（待办）。顺序执行时始终只保留一个进行中步骤。
- 外部交互门禁 `PASS/AUTHORIZED`：目标外部工具仅为现有 Git/GitHub CLI 对公开仓库 `guozeus/gvkit` 的本轮发行、正式 Obsidian 服务对既有映射文档的只读验收及对准确事项 `01a23656-2695-766b-8a8f-4572616e4db0` 的一次授权回写。允许范围仅为：只读核对远端 refs/Release/资产和正式 Vault；核心验证通过后快进既有 `master`、新建本轮唯一版本 tag/Release、上传本次生产 `main.js`/`manifest.json`/`styles.css`；最后保留事项人工业务内容、追加简短版本说明与本文路径、设置 `development_completed:true`。禁止改 `completed_at`、父项/兄弟项、其它 Vault 内容，禁止 force/all/mirror，禁止把凭据写入项目或输出。
- 外部事实与状态契约：本地构建、UI 显示、命令返回 accepted/created、推送客户端回执或候选写入均不代表外部成功。GitHub 发行只以远端 `master`/tag 解引用、正式 Release API 和三个匿名 URL HTTP 200 下载字节与本地生产资产逐字一致为准；正式 Vault 只以 Obsidian 权威服务写后读回的正文、frontmatter 与 SHA 为准。副作用未知时沿准确 ref/tag/Release/GVID 原身份对账，绝不盲目重发。预期验证等级为 `static`、聚焦生产代码路径测试、`production_build`、`production_readonly`；真实 iPhone/Obsidian/BRAT 的选择标色手感与视觉体验属于 `physical_device_user`，未实测时必须明确保留为制作人真机边界。
- 基线外部读回：`github.release.publish` 共享路由查询为 `not_found`，source SHA-256 `bf51cbab9f2796d9813470c61bd9d997c481a60cd46a883015a303d933c8c704`，沿项目既有 GitHub CLI/准确 HTTPS ref 路径继续。GitHub 登录账号为 `guozeus`；公开仓库 `guozeus/gvkit` 的默认分支为 `master`，远端 `master` 与 `0.7.39` tag 均解引用到 `d025219c5b275c6b8600ca2d821307a98f3554ab`。正式 Release `0.7.39` 为非 draft、非 prerelease，target 同为该提交，三个资产已上传。本轮发布前必须再次读回并确认新版本 tag/Release 尚不存在。
- 真实消费链：事项 Markdown frontmatter 的 `title` 经 `ArrangeStore.load()` 成为所有列表、搜索、父子导航、批量结果、钉钉后台原件及其它业务输出的共同纯文本来源；详情标题现为原生 textarea，附注是保存原 Markdown 的现有 CodeMirror `ArrangeBodyEditor`；列表 `paintTitle()` 及单项/批量复制直接消费标题；外置信息库由 `renderItemDocument()` 按原层级顺序生成，附注原标色源码已能原样经过 `mapBody`，但标题目前会把 `{}` 等全部转义。完成态底板由独立行范围 frontmatter 表达，与文字标色可并存。
- 最小实现决定：继续让 frontmatter `title` 和 `ArrangeItem.title` 只保存去除 GVKit 标色层后的纯业务文本，增加可选 `title_markup` / `ArrangeItem.titleMarkup` 保存同一标题的既有 GVKit 标色源码；不改变 GVID、父子/状态/排序、钉钉及其它纯文本消费者。详情标题复用项目现有 CodeMirror 与标色 decoration，附注沿用当前编辑器；两者共用仅在有选择时出现的蓝字、紫字、蓝底、紫底、清除五个图标入口。列表/父导航渲染样式但以纯标题搜索和生成 aria/title，复制只移除内部 GVKit 标色符号。映射文档仅保留有效标色 delimiter、继续转义普通标题 Markdown 字符，附注现有路径不改；重复事项快照同步携带可选标题标色副本。若 `title_markup` 缺失或与纯标题不一致，纯 `title` 仍为权威并安全回退，不引入迁移或修复流程。
- 第③步实施进度（上下文接续点）：已完成标题 CodeMirror、标题/附注共用的“仅有选择时出现”五图标标色条、Store 纯标题与 `title_markup` 双层语义、列表/父导航样式和纯文本搜索高亮/复制、重复事项标色副本、映射文档有效标色保留及不匹配回退、移动端小字号编辑器动态 viewport 防缩放覆盖，并补相邻聚焦测试。`npx tsc -noEmit -skipLibCheck` 已通过。格式解析与映射测试已运行；映射测试初次仅因断言沿用旧元数据键名失败，已按实际 `gvkit_item_document_completed` 修正待复跑。现有 `arrangeDetail` 长夹具在进入本轮断言前即因未建立 0.7.39 已要求的 v2 activation 而报“配置正在等待同步”，下一动作只修正该测试夹具为与 `arrangeListInteraction` 相同的正式 activation 基线，再运行详情/viewport/list 聚焦验证；不改产品运行语义。
- 制作人随后明确收紧准入：不得把 `arrangeDetail` 历史单体夹具中与 C 无关的 A/B 陈旧别名、排序、菜单或异步断言扩张成新门禁。已停止并完整撤回该长夹具约 270 行机械适配，使其恢复 0.7.39 原样；适配版仅运行一次，剩余失败精确停在既有正文预览焦点断言（原长夹具的 A/B 交互），不是 C 标题/附注标色核心失败，故不继续重写。
- C 改由最小聚焦证据覆盖：新增 View 夹具真实走通标题与附注选中文字标色、纯标题保存、列表样式、纯文本搜索高亮与复制；Store 夹具走通 `title` / `title_markup` 持久化及重复事项快照；映射夹具验证根/子标题和附注保留标色、无效标色安全回退；现有 viewport 夹具验证手机 CodeMirror 标题纳入动态 viewport 防缩放且草稿/光标保持。相关 41 项测试全部 PASS，`npx tsc -noEmit -skipLibCheck`、`git diff --check` PASS。真实 iPhone 的选择手感、工具条视觉与 BRAT 更新体验仍保留为 `physical_device_user` 未验边界，不阻断本轮发行。
- 版本已一致推进到 `0.7.40`；`npm run build`（TypeScript + production esbuild）PASS。正式安装资产为：`main.js` 609782 字节 / SHA-256 `70cf1da03c2ac4a9d9b1713022858cd23af20009460bb0268d303d0f2583d813`，`manifest.json` 277 字节 / `eb1c997c996b20ee4a6bca1e97889c491edad861096ccd380b1045535f13a6f3`，`styles.css` 53296 字节 / `42e857e4388cba955bbd86e984f6d7f890a6253e21df44788ce5e48749d66b91`。发布隐私准入在限定的源码、测试、README 与三生产资产内未发现私钥、GitHub token 前缀或静态 Bearer；生产包完整主机仅为既有公开 GitHub、`grealm.net` 与钉钉文档域名。远端公开 `master` 仍为 `d025219`，新 tag/Release `0.7.40` 均不存在，具备唯一发布前置条件。
