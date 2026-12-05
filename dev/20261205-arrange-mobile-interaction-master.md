# 2026-12-05 自御系统移动端交互修复｜主控任务

任务标记：GVKIT_ARRANGE_MOBILE_INTERACTION_20261205

## 置顶意图与范围

制作人已验收此前修复，要求按既有方法继续安排和监督新增需求及 Bug 修复。项目 /root/gvkit；唯一主控 GPT-5.6 SOL Medium，负责意图、分批派工、监督、核验、提交发布及事项收口。具体制作交专业会话 GPT-5.6 SOL High；Codex 禁用 GPT 六代。主控不得兼任业务源码制作或独立审核。

正式父事项「@ 自御系统完善迭代」GVID 01a1757c-ebff-768c-b1c4-209b3f4c126c。当前已从正式 Vault 核实的两项新增直接子项：

### A. 修复子事项长按拖动失效
- GVID 01a2453b-1def-7147-935e-2e88035246dc
- Vault：安排/待执行/01a2453b-1def-7147-935e-2e88035246dc.md
- 原文：有个操作上的bug，现在打开事项详情之后，如果想按住拖动子事项，就会导致整个事项列表一起滑动，没法拖动。
- 成功标准：详情子事项的原有长按拖动排序真实可用；正常滑动仍自然，拖动手势不被列表滚动抢占，不影响原有长按多选、左滑、点击、钉住、置顶及排序持久化。先根据实际调用链、必要最小复现确认原因，不全局禁滚、不重新改造排序系统。

### B. 修复手机输入子事项时定位异常
- GVID 01a2453b-d9dc-74d2-8463-f9a36395c26b
- Vault：安排/待执行/01a2453b-d9dc-74d2-8463-f9a36395c26b.md
- 原文：还有一个bug就是，现在打开一个事项详情，确实会自动定位到最新的。但如果我开始输入，我说的是手机上，我开始输入的时候，上方还是显示的事项标题和附注那一块。
- 成功标准：手机打开详情定位最新子事项后，聚焦新增子事项输入框、键盘弹出和输入过程中，上方仍显示最新子事项区域，不跳回标题附注。保留正常手工滚动、关闭键盘、详情切换、草稿持久化及桌面体验；按真实焦点、viewport、滚动容器及调用链查因，不全局锁滚动、不造额外框架。

只做本轮明确新增事项。主控正式读回上述原文及 parent、状态。若发现同一轮尚在同步的其它新增直接子项，先核对新增时间、明确授权和现有执行记录，再纳入并记录；历史未完成项及“考虑”类不自动执行。制作人已明确验收上一轮 Tips、附注编辑跳动修复，不重复制作，不代勾旧事项。

## 基线
- 开工前：0.7.36，master/origin/master=53d50de；钉钉链接页签功能已发布。
- 既有未跟踪记录 dev/20261203-new-vault-initialization.md、dev/20261204-dingtalk-sheet-link-resolution.md、dev/20261205-dingtalk-sheet-link-master.md，不删、不覆盖、不 stash；项目级提交时按既有记录与公开发布隐私边界核实应版本化成果。
- 已核实两个旧 GVKit 会话 Ready，target ct_526d5411000f87ca49a4243635232775、ct_19c17eb737269058f8898ca201121f93；核对是否已结束钉钉工作，不干扰。
- 现有 0.7.21 手工排序、0.7.33 草稿保存、0.7.34 自动定位、0.7.35 初始化、0.7.36 钉钉页签，必须保护正确成果。以实时代码及正式需求为准。按需读取 AGENTS、UE 原则、正式行动路由、相关工程记录（尤其 dev/20261203-arrange-new-child-items-master.md 与子项排序历史）及源码，不全量加载无关资料。

## 执行顺序与交付
先 A，必要验证、项目级提交、发布并回写后再 B；如实证两项必须共用不可分修改，记录理由可同批发布。每批唯一源码写入者，必要独立审核与制作分离；简单项不为流程而流程。必要直接验证、TypeScript 检查、生产构建后立即提交并正式发布，非核心细节不阻断，不等待制作人验收。沿 master 单主线，不创建分支/worktree/候选，不强推、不泄露凭据、不修改 Codex 本体及全局环境。保留原来正确功能体验，不保护错误旧代码。核对公开 tag/Release、三个安装资产和真实 Git。涉及发布必须沿项目既有发布与隐私边界。

在本文持续记录置顶意图、实际专业会话身份、执行进展、验证、发布版本/提交/Release、阻塞及收口；首次专业制作会话必须实际读到下列两段制作人提醒原文。事项附注仅留简短交付说明、项目记录路径。写 Vault 前查询 arrange.execute_direct_children / arrange.ai_execution_handoff 正式路由，通过正式 Obsidian MCP 仅对真实交付的未完成事项设置 development_completed:true；不改 completed_at、父项或其他兄弟项，写后读回。主控每次派工后核对真实送达、状态、结果和记录，受阻自主处理，未知投递按原身份对账不盲重发。交付时区分代码/发布验证与用户真机体验。

## 制作人特别提醒（首次制作会话必须实际读取逐字原文）
特别提醒注意：
始终围绕本次工程置顶;意图行动，优先使用简单、直接、可验证的方法，尽快直接完成最小可用版。严禁为了假设性的风险引入无意义的额外防御式开发（需要避免的行为：包括但不限于哈希审计、全量防御框架、通用工作流、复杂中间层或额外系统等），避免过度设计，避免过度工程化。只做意图需要的功能，尽可能快的实现功能以让我体验，开发过程越敏捷越好，确保所有行动都是为了尽快按照置顶;意图，让我体验到第一个可用版本。不要做任何额外的事，只做意图直接必需的事。这是制作人自己私人使用的项目，按照有效迭代次数决定质量的原则，即便有什么要补充的，都在之后的迭代过程补充，不要在每次开发的版本做额外的事。每次开发只做那次开发需要实现的功能。

而且特别注意落袋为安原则，一定只实现本次工程要做的功能，一定一定保证之前已经正常运行的功能和体验绝对不受影响绝对不会改变。请注意，落袋为安指的是不属于本次工程的已实现功能和体验不要变，不是指代码不要变。

## 主控会话
- target ct_01d197b89393c9f4dc21f65b8a6acc46
- session codex-20261205-160601
- thread 01a2453d-2783-7ce1-8b15-6b6b6d22555d（原生界面读回）
- GPT-5.6 SOL Medium；任务投递前已核对输入框确为空。控制台适配器错误识别 Codex v0.174.0 输入框新增分隔线为草稿，两次拒绝均 mutation_started:false；不另起重复主控，不修改控制台或 Codex 本体。若专业会话同样受阻，优先使用正式入口；只有在同一新建目标、原生界面真实空输入、身份准确且不存在用户草稿时，才使用该会话原生交互入口完成一次投递，并读回真实任务。不绕开真实权限、草稿保护或其他限制。

## 执行台账

### A 批次｜修复子事项长按拖动失效
- 状态：首次任务已从原生 thread 精确读回，专业会话正在执行 A。
- 唯一源码写入者：target `ct_8b8523d3ccc4f67997b26283a4af9812`；session `codex-20261205-161117`。
- 原生 thread：`01a24541-f633-74b3-b4c6-31470f47874a`；首轮 turn：`01a24543-654b-70e0-8702-6860e298ed04`。
- 请求模型：`gpt-5.6-sol-high`；原生界面实际读回 `GPT-5.6-Sol high`，项目 `/root/gvkit`，状态 Working。
- 创建路由：`codex.web_console.session.create`，source SHA-256 `bf51cbab9f2796d9813470c61bd9d997c481a60cd46a883015a303d933c8c704`。
- 首次任务标记：`GVKIT_ARRANGE_MOBILE_DRAG_A_20261205_R1`。正式后端因 Codex v0.174.0 分隔线误判草稿而拒绝且 `mutation_started:false`；核验同一新建目标的原生输入为空后，按本文既定兜底从原生交互入口投递一次。原生 transcript 已读回唯一 user 消息与专业会话开始执行的 assistant 回执，送达已确认。
- 责任边界：只完成 A 的查因、实现、聚焦验证、项目级提交、公开发布、匿名资产校验和准确事项回写；B 不在本会话本批次修改范围。
- 当前专业线程已绑定开发台账 work `work_33e79c10eed64c1582b8d0b461c7d16c`。首次任务中已完整实读本文两段制作人提醒、项目 `AGENTS.md`、运行工程原则及现行 UE 原则；未修改 Codex 本体或全局环境。
- A 短清单：①核对现状/真实手势调用链（已完成）；②最小修复并持续记实（进行中）；③聚焦测试、TypeScript、生产构建及公开准入（待办）；④项目级提交、正式 Release、三个资产匿名逐字节校验（待办）；⑤仅回写 A 并读回收口（待办）。
- 开工基线读回：`master` / `origin/master` 均为 `53d50de`，正式版本 `0.7.36`。工作树既有五份未跟踪 `dev/` 记录，不删除、不 stash、不覆盖，项目级提交时按项目整体规则核实纳入。未发现其它 `AGENTS.md`。
- 实际调用链与根因：`DetailPane.children` 中子项仍复用 `ArrangeView.rowGesture()`；触摸开始时保留原生滚动，380ms 原地长按进入既有多选预览，移动超过 8px 后切换既有拖动预览，放下调用 `ArrangeStore.moveChild()` 并沿现有 `childOrders` 持久化。当前 `touchmove` 只有在拖动预览建立后才阻止默认滚动，长按已经成立到预览建立之间的第一下移动仍先暴露给手机嵌套滚动容器，真实设备会由列表滚动抢占并取消拖动。现有 happy-dom 用例只证明大幅移动最终可生成预览，未覆盖长按一成立即由行手势接管本次触摸，也未对详情子项做真实放下/持久化断言。
- 最小修复边界：不加 UI/文字、不全局禁滚、不改排序系统；仅在本次触摸已达到原 380ms 长按阈值后，先阻止该触摸后续默认滚动，再继续沿原 8px 阈值、多选预览、拖动预览、落点与 `moveChild()` 路径。长按前移动仍保持原生自然滚动，原地长按松手仍进入多选，既有左滑、点击、钉住、置顶及排序语义不变。
- 实现已完成：`src/arrangeView.ts` 将原拖动资格条件收口为同一个 `canDrag()`，仅当本次触摸已经长按成立且该行确实可拖时，在 `touchmove` 入口立即阻止嵌套列表默认滚动；原阈值、预览、落点、自动边缘滚动及 Store 保存调用均未改变。`tests/arrangeListInteraction.test.ts` 更新已重构后的真实 `currentPane.children` 测试入口，并补详情双子项长按微移先接管、超过阈值生成预览、放下排序与新 Store 重载保持的聚焦证据。
- 聚焦验证：`node --experimental-strip-types --test tests/arrangeListInteraction.test.ts` PASS（1/1）；覆盖长按前普通移动仍不 `preventDefault`、原地长按松手仍进入多选、左滑仍生效、详情子项长按后第一下微移即阻止列表滚动、8px 阈值仍保留、拖动放下及排序持久化；`npx tsc --noEmit --skipLibCheck` PASS；`git diff --check` PASS。首次运行暴露该旧测试仍访问详情重构前的 `view.children`，已只改为现行真实 `view.currentPane.children` 后通过，不改变产品行为。
- 清单状态：①调用链已完成；②最小修复已完成；③聚焦测试/TypeScript 已完成，版本升级、生产构建与公开准入进行中；④提交发布待办；⑤A 回写待办。B 仍未开始。
- 版本已升级为 `0.7.37`；`npm run build`（TypeScript + production esbuild）PASS。本地发布资产：`main.js` 605394 字节 / SHA-256 `99bd924c40f3dc2f3473d7d46ccd5db45e90337c99f4760d44d9daa0e80bbe35`；`manifest.json` 277 字节 / `ac677b9a42fe9226ca06879c6280e12cdd937ed01035b0a096068f00c5c4a4e7`；`styles.css` 52223 字节 / `e7d8e394f8f55cacbfd7d0a788309b64c6aa785707c9d276c720d027a1244d5c`。
- 公开准入：源码、测试、README 与三生产资产固定凭据标记扫描未发现私钥或 GitHub token；命中仅为既有测试假值及运行时从设备 SecretStorage 取值后的 Bearer 拼接。本轮差异未新增任何 URL、凭据、同步配置或外部服务，既有生产完整主机范围未扩大。`github.release.publish` 共享路由查询 `not_found`，source SHA-256 `bf51cbab9f2796d9813470c61bd9d997c481a60cd46a883015a303d933c8c704`，继续沿项目既有 GitHub CLI/准确 ref 路径。
- 发布前外部事实读回：专用 GitHub CLI 登录账号 `guozeus`，仓库 `guozeus/gvkit` 为 `PUBLIC`，默认分支 `master`；远端 `master` 精确为开工基线 `53d50de`，且仍是本地 HEAD 祖先；本地 `origin` 防误推 pushurl 保持封锁未改变。远端 tag `0.7.37` 和 Release `0.7.37` 均不存在。下一步按准确 HTTPS ref 快进推送项目整体提交与唯一 tag，不使用 force/all/mirror。
- 项目级功能提交 `08b22fbc689f1c1a42b54bba2ffd72f272964f1a`（`Fix mobile child dragging in GVKit 0.7.37`），父提交精确为开工基线 `53d50deadcc2e0b48b564dc53a25fcbaa6341097`。按项目整体规则同时纳入当时全部应版本化成果：本轮源码、聚焦测试、版本文件及五份已保存工程记录；生产构建产物、缓存、临时下载和凭据未入 Git。
- 已用准确 HTTPS ref 将公开 `master` 从 `53d50de` 快进到 `08b22fb`，并只推送 annotated tag `0.7.37`；无 force/all/mirror，未改变本地防误推 pushurl，未接入旧私有历史。正式 Release `0.7.37` 已创建：ID `470147986`，`draft=false`、`prerelease=false`、`target_commitish=08b22fbc689f1c1a42b54bba2ffd72f272964f1a`，链接 <https://github.com/guozeus/gvkit/releases/tag/0.7.37>。
- 发布后全程匿名读回：公开仓库仍为 public，远端 `master` 与 tag `0.7.37`（tag object `4bff62e3415e328dde6d928afc59d50ff8626b16`）均解引用到 `08b22fb`；latest Release 三个资产名称精确为 `main.js`、`manifest.json`、`styles.css`。三资产匿名下载均 HTTP 200，字节数与 SHA-256 分别为 605394 / `99bd924c40f3dc2f3473d7d46ccd5db45e90337c99f4760d44d9daa0e80bbe35`、277 / `ac677b9a42fe9226ca06879c6280e12cdd937ed01035b0a096068f00c5c4a4e7`、52223 / `e7d8e394f8f55cacbfd7d0a788309b64c6aa785707c9d276c720d027a1244d5c`，与本次真实生产构建逐字节一致。
- A 代码、聚焦验证、项目提交、正式发布和匿名资产验收均完成。验证等级：`static`（真实调用链、影响路径、TypeScript、diff）、聚焦生产代码路径 DOM/Store 测试、`production_build`、`production_readonly`（公开 Git/Release/API/资产匿名读回）。未验证且不冒充：真实 iPhone/Obsidian/BRAT 的长按手感与列表滚动竞争仍需制作人更新后体验；提交发布不等于真机验收。清单仅剩按正式共享路由回写 A 并读回，B 仍未开始。
- A 事项已按正式 `arrange.ai_execution_handoff` 路由（canonical `arrange.execute_direct_children`，source SHA-256 `bf51cbab9f2796d9813470c61bd9d997c481a60cd46a883015a303d933c8c704`）准确回写：保留原业务标题与 parent，仅追加 0.7.37 简短交付说明、本项目记录路径并设置 `development_completed: true`。读回 A SHA-256 `e47761c4cb8df2b44ef5bd50e5c8d2ef9bd46cb40a22c50e8457d55a2ab0c3b1`，`completed_at` 仍为空；B SHA-256 `abd2a251764e887388357946bdf0ee639886ec97f6a55654608f2327e1bcb74c` 未改且无 AI 完成标记；父事项 SHA-256 `4079322dc30e243dc42fa65d54a92e461191725ee992dfe290628b2d9720dcc3` 未改。A 清单全部完成，B 未开始。

### B 批次｜修复手机输入子事项时定位异常
- 状态：B 查因、最小修复、聚焦验证、项目级提交、公开发布、匿名资产校验与准确事项回写全部完成。
- 唯一源码写入者：target `ct_2d70aedba6fc6c63dc35baa45f36815b`；session `codex-20261205-162441`。
- 原生 thread：`01a2454e-3c0c-7fb1-b9d7-37a9eba5f701`。
- 请求模型：`gpt-5.6-sol-high`；原生界面实际读回 `GPT-5.6-Sol high`，项目 `/root/gvkit`，状态 Working。
- 创建路由：`codex.web_console.session.create`，source SHA-256 `bf51cbab9f2796d9813470c61bd9d997c481a60cd46a883015a303d933c8c704`。
- 首次任务标记：`GVKIT_ARRANGE_MOBILE_INPUT_B_20261205_R1`。正式后端因 Codex v0.174.0 分隔线误判草稿而拒绝且 `mutation_started:false`；核验同一新建目标的原生输入为空后，按本文既定兜底从原生交互入口投递一次。原生 rollout 已读回唯一任务标题与准确 thread，送达已确认。
- 责任边界：只完成 B 的查因、实现、聚焦验证、项目级提交、公开发布、匿名资产校验和准确事项回写；A 已发布成果必须保留，不重复制作或改写 A 事项。
- 当前专业线程已绑定同一开发台账 work `work_33e79c10eed64c1582b8d0b461c7d16c`。首轮已完整实读本文两段制作人提醒、项目 `AGENTS.md`、`/etc/grealm-development-principles.json` 运行副本、现行 UE 原则与移动端输入保护规则；未修改 Codex 本体或全局环境。
- B 短清单：①真实调用链已完成；②最小修复与持续记实已完成；③聚焦测试、TypeScript、生产构建及公开准入已完成；④项目级提交、正式 Release、三资产匿名逐字节校验已完成；⑤仅回写 B 并读回已完成。
- 开工基线读回：`master` / `origin/master` 均为 `bbc1252`，正式版本 `0.7.37`；工作树仅有主控已写入、本专业会话继续维护的 B 台账差异。A 的源码、发布、事项回写已完成，本批不重复执行。
- 实际调用链与根因：打开详情时 `refreshPanes()` 只对新建的 `DetailPane` 调用 `revealLatestChild()`，正确将真实滚动容器 `.gvkit-arrange-detail-scroll` 定位到最新子事项。聚焦底部新增事项 `textarea` 后，`focusin` 、VisualViewport `resize/scroll` 及宿主 `ResizeObserver` 都进入 `fit()`；它正确计算键盘可见区、补偿 host padding 并临时展开详情，但在首次进入 `gvkit-arrange-composer-keyboard` 前还无条件把同一详情滚动容器 `scrollTop` 强制设为 `0`，直接抹掉了最新子事项定位，故标题/附注回到上方。
- 历史影响核对：该强制回顶来自 2026-11-30 详情面板重构，早于 2026-12-03 `0.7.34` “打开详情显示最新子事项”；后者增加定位时未移除这条冲突分支。键盘几何、VisualViewport 补偿、详情临时展开、输入草稿和手工滚动都不需要改造。
- 最小修复边界：只删除聚焦新增子事项输入框时的错误强制回顶，让键盘弹出、VisualViewport/宿主后续重排和输入过程保留详情当前滚动位置；不锁滚动、不加 UI/文字、不改键盘补偿或草稿/桌面路径。现有聚焦测试中的旧断言将改为保护“最新区域及用户手工滚动位置不被键盘事件重置”。
- 实现已完成：`src/arrangeView.ts` 只删除 `expandDetail` 初次成立时将 `currentPane.scroll.scrollTop` 设为 `0` 的两行错误分支；保留原有键盘可见性判定、VisualViewport/宿主补偿、详情全高展开、caret 拟合与所有草稿路径。`tests/arrangeViewport.test.ts` 将冲突的旧断言改为验证首次聚焦保留最新子事项位置、持续输入与 VisualViewport 变化不重置、关闭/重开键盘保留手工滚动位置；并只补齐当前生产视图早已需要的旧测试 Store 只读夹具字段。
- 首个聚焦验证：`node --experimental-strip-types --test tests/arrangeViewport.test.ts` PASS（2/2）。首次执行先暴露该旧夹具缺少当前视图已使用的 `isolatedItems` / `v2.pending` / `directChildren()`，已只补齐夹具后真正跑到本轮路径并通过；不将夹具初始失败冒充成功。清单状态：①调用链已完成；②最小修复已完成；③其余聚焦验证与构建进行中；④提交发布待办；⑤B 回写待办。
- 其余验证：`npx tsc --noEmit --skipLibCheck` PASS；`git diff --check` PASS；`npm run build` PASS（内含 TypeScript + production esbuild）。`tests/arrangeDetail.test.ts` 的大用例本次在无关的 v2 配置同步夹具上报“配置正在等待同步”，未到达键盘聚焦路径，未将其冒充通过；它与本轮仅删除滚动回顶及已通过的专项生产视图用例无直接关系，依当前聚焦验证足以进入发布。
- UE 核对（本轮只涉及“打开详情后在最新子事项区输入”状态）：不新增任何信息、文字或控件；聚焦输入时保持用户当下唯一关注的最新子事项区域，保留原有输入/关闭键盘/手工滚动行动路径与反馈。七项的产品结构无新变化；位置保留有 DOM/键盘事件模拟证据，真实 iPhone/Obsidian 视觉与手感仍标为待制作人体验，不宣称真机已验。
- 版本已升级为 `0.7.38`。本地生产资产：`main.js` 605277 字节 / SHA-256 `0b3a707b38a022b2a05e9d98550940b6c861c8393224fc1929acefcf88e5272a`；`manifest.json` 277 字节 / `f3e1cf9de0c5e11eaf23608e0bb1df0c02f0c5f30ac3f2aed5daa55d81833c9c`；`styles.css` 52223 字节 / `e7d8e394f8f55cacbfd7d0a788309b64c6aa785707c9d276c720d027a1244d5c`。
- 公开准入：源码、测试、README 与三生产资产的固定凭据标记扫描未发现私钥或 GitHub token；Bearer 命中仅为既有测试假值及运行时从设备 SecretStorage 取值后的拼接。本轮差异未新增 URL、凭据、同步配置或外部服务。`github.release.publish` 实时共享路由查询 `not_found`，source SHA-256 `bf51cbab9f2796d9813470c61bd9d997c481a60cd46a883015a303d933c8c704`，继续沿项目已有 GitHub CLI/准确 ref 路径。
- 发布前外部事实读回：专用 GitHub CLI 登录账号 `guozeus`，仓库 `guozeus/gvkit` 为 `PUBLIC`，默认分支 `master`；远端 `master` 与本地 HEAD 均为 `bbc1252`，本地 `origin` 防误推 pushurl 保持封锁。远端 tag 与 Release `0.7.38` 均不存在。发布外部交互契约：仅将本项目当前 `master` 快进、新建唯一 `0.7.38` tag/Release 及上传三个已校验资产；权威成功事实为远端 ref、Release API 与三资产匿名 HTTP 200/逐字节读回，不以 CLI accepted 代替。
- 项目级功能提交 `64e67ebb421c79112f57b87663cfa67af5be34ab`（`Keep newest child visible while typing in GVKit 0.7.38`），父提交精确为开工基线 `bbc12525f52dd3255b68fe2ace18609b92c925a1`。统一纳入本轮源码、聚焦测试、版本文件及 B 开发台账；生产构建产物、缓存、临时匿名下载和凭据未入 Git。
- 已用准确 HTTPS ref 将公开 `master` 从 `bbc1252` 快进到 `64e67eb`，并只推送 annotated tag `0.7.38`；无 force/all/mirror，未改变本地防误推 pushurl，未接入旧私有历史。正式 Release `0.7.38` 已创建：ID `470154548`，`draft=false`、`prerelease=false`、`target_commitish=64e67ebb421c79112f57b87663cfa67af5be34ab`，链接 <https://github.com/guozeus/gvkit/releases/tag/0.7.38>。
- 发布后全程匿名读回：公开仓库仍为 public，远端 `master` 与 tag `0.7.38`（tag object `d71440859aaaf483ed5274fd083e11ce55679967`）均解引用到 `64e67eb`；latest Release 三个资产名称精确为 `main.js`、`manifest.json`、`styles.css`。三资产匿名下载均 HTTP 200，字节数与 SHA-256 分别为 605277 / `0b3a707b38a022b2a05e9d98550940b6c861c8393224fc1929acefcf88e5272a`、277 / `f3e1cf9de0c5e11eaf23608e0bb1df0c02f0c5f30ac3f2aed5daa55d81833c9c`、52223 / `e7d8e394f8f55cacbfd7d0a788309b64c6aa785707c9d276c720d027a1244d5c`，与本次真实生产构建逐字节一致。
- B 代码、聚焦验证、项目提交、正式发布和匿名资产验收已完成。验证等级：`static`（真实调用链、影响路径、TypeScript、diff）、聚焦生产视图 DOM/VisualViewport/键盘事件测试、`production_build`、`production_readonly`（公开 Git/Release/API/资产匿名读回）。未验且不冒充：真实 iPhone/Obsidian/BRAT 的聚焦、键盘动画及最新子事项可见体验仍需制作人更新后体验；提交发布不等于真机验收。清单仅剩按正式共享路由回写 B 并读回收口。
- B 事项已按正式 `arrange.ai_execution_handoff` 路由（canonical `arrange.execute_direct_children`，source SHA-256 `bf51cbab9f2796d9813470c61bd9d997c481a60cd46a883015a303d933c8c704`）准确回写：保留原业务标题与 parent，仅追加 0.7.38 简短交付说明、本项目记录路径并设置 `development_completed: true`。读回 B SHA-256 `95eb4edbb5085e237eef3dbcf9f6a2925b3d6a81dbff9d4e765ae65b1f1b8643`，`completed_at` 仍为空；A SHA-256 仍为 `e47761c4cb8df2b44ef5bd50e5c8d2ef9bd46cb40a22c50e8457d55a2ab0c3b1`，父事项 SHA-256 仍为 `4079322dc30e243dc42fa65d54a92e461191725ee992dfe290628b2d9720dcc3`，均未改。B 清单全部完成。

### A/B 最终发布独立审核收口
- 审核身份：target `ct_bc6aa44a90ad0d8188f31a83c0221ad3` / session `codex-20261205-163746` / thread `01a2455a-3443-7331-ada7-52e506373502` / `GPT-5.6 SOL High`；未参与 A/B 制作，执行独立只读审核。
- 审核报告：`dev/20261205-arrange-mobile-interaction-audit.md`，SHA-256 `1e35864b5e806d71cd049483037360729f71a665fd6cd6fa67a7620e021c6aee`；最终结论 `PASS`。聚焦复跑：A `1/1 PASS`、B `2/2 PASS`、TypeScript `PASS`。
- 0.7.38 三资产匿名核验均 HTTP 200 且与本地生产资产逐字一致：`main.js` 605277 字节 / `0b3a707b38a022b2a05e9d98550940b6c861c8393224fc1929acefcf88e5272a`；`manifest.json` 277 字节 / `f3e1cf9de0c5e11eaf23608e0bb1df0c02f0c5f30ac3f2aed5daa55d81833c9c`；`styles.css` 52223 字节 / `e7d8e394f8f55cacbfd7d0a788309b64c6aa785707c9d276c720d027a1244d5c`。
- 边界：真实 iPhone / Obsidian / BRAT 的长按手感、系统滚动竞争、键盘动画及最终可见区域尚未经制作人真机体验；提交、测试、构建与公开资产核验不冒充真机验收。

### 最终发布收口
- 最终项目级发布执行身份：本机原生 Codex thread `01a24567-ade7-7663-a18b-f011c16fac8a`，开发台账 work `work_edc337a293c74cc884cfe42e6c2b18bc`；任务标记 `GVKIT_ARRANGE_MOBILE_FINAL_RELEASE_20261205_R1`。本会话只负责核对、记录、版本/构建/隐私准入、项目级提交与正式发行收口，不再修改 A/B 业务逻辑，不重复回写已完成事项。
- 首次实读完成：本文 106 行（读取时 SHA-256 `76def8c3fe6c893d32adf8e18a34341bb904b52a0b9bae92fdf5cc058ff381d0`），含上述两段制作人提醒逐字原文；项目 `AGENTS.md`（SHA-256 `dc6ea5a4fc99db9f2915f581e4a291a14a63eea528da3adf054afda31f1d2e98`）；运行副本 `/etc/grealm-development-principles.json` 的“默认单线开发”完整条款（运行副本读取时 SHA-256 `3e3bb7a2cda60f591bc962b0bc810dfc0f6ba29d1208b3ae0fdf716a38b7fdae`）。规则结论：Git/发布均按项目整体状态；若审计后存在应版本化提交尚未正式发行，则不得把旧 0.7.38 Release 冒充当前整体状态；无有效变化则不造空提交或空发布。
- 外部 GitHub 交互契约 `PASS/AUTHORIZED`：目标工具仅为现有 Git/GitHub CLI 与 GitHub 公开仓库 `guozeus/gvkit`；允许先只读核对 refs、Release 与资产，只有证实整体状态未发行时才快进现有 `master`、创建唯一准确 tag/Release 并上传本次生产三资产。外部副作用限于上述公开发布；凭据只用现有登录，不写入项目；项目记录输出仅为本文。权威成功来源为 GitHub 远端 ref、Release API 和匿名下载字节，CLI accepted、本地 tag 或本地构建不能单独证明发布成功；副作用不明时沿准确 ref/tag/Release 身份读回，禁止盲目重发。验收等级预计为 `static`、`production_build`、`production_readonly`；真实 iPhone/Obsidian/BRAT 体验仍属 `physical_device_user` 未验证边界。
- 实时共享行动路由 `github.release.publish` 查询结果为 `not_found`，source SHA-256 `bf51cbab9f2796d9813470c61bd9d997c481a60cd46a883015a303d933c8c704`；按项目已有 GitHub CLI 与准确 ref 路径继续，不把路由缺失误当作发布完成或阻断。
- 发布关系只读对账：本地及 GitHub 公开 `master` 均为 `a92ec6e287a2703ac2e4a51adc316aee7958f5c0`，工作树在本节写入前为 clean；annotated tag `0.7.38`（object `d71440859aaaf483ed5274fd083e11ce55679967`）解引用到功能提交 `64e67ebb421c79112f57b87663cfa67af5be34ab`。现有正式 Release `0.7.38` 为 ID `470154548`、`draft=false`、`prerelease=false`，target 同为 `64e67eb`，三个资产状态为 uploaded。tag 后的 `422e0d9`、`5806918`、`f84dbbc`、`a92ec6e` 共四个项目级提交只修改本文与新增独立审核报告，没有修改 `src/`、`tests/` 或 0.7.38 安装资产；独立审核报告 SHA-256 `1e35864b5e806d71cd049483037360729f71a665fd6cd6fa67a7620e021c6aee`、结论 `PASS`。
- 最终决定：虽然审计后差异不含业务逻辑，现行“任一项目级提交后整体发布”规则要求公开发行覆盖项目当前整体状态，故旧 `0.7.38` 不能继续作为最终收口；最小准确方式是只将 `package.json`、`package-lock.json`、`manifest.json` 推进到 `0.7.39`，重新生产构建并以本节所在最终项目级提交作为唯一 `0.7.39` tag/Release 目标。不得移动旧 tag、复用版本号、造空提交、补改 A/B 语义或再次回写已完成事项。
- 版本与生产构建：`package.json`、`package-lock.json`、`manifest.json` 已一致推进到 `0.7.39`；`npm run build` PASS（TypeScript noEmit + production esbuild）。本地正式安装资产为：`main.js` 605277 字节 / SHA-256 `a510fbda81131baff334479a0fe9a8ed3c7610efdb1402a1d2a9808e39b98645`；`manifest.json` 277 字节 / `653d13da3893645dbb81986f01de7c82ab24f9beea198d759e0555bf91bff5cd`；`styles.css` 52223 字节 / `e7d8e394f8f55cacbfd7d0a788309b64c6aa785707c9d276c720d027a1244d5c`。`main.js` 与 manifest 均实含 `0.7.39`，本轮只因版本嵌入改变构建字节，不含 A/B 业务逻辑变更。
- 发布前隐私准入：源码、测试、README、最终项目记录与三生产资产的固定标记扫描未发现私钥、`gho_`、`github_pat_` 或静态 `Authorization: Bearer`；生产资产完整 URL 仅为既有 GitHub release、已发布 `grealm.net/collab-board` 与 `alidocs.dingtalk.com` 路径，未新增非公开完整主机、真实令牌、同步配置或外部服务。测试中的 `192.0.2.5` 为保留文档地址，测试/依赖中的 example、localhost、npm registry 与 sponsor URL 不属于生产业务凭据。`git diff --check` PASS。
- 发布前最新外部读回：GitHub CLI 当前账号 `guozeus`，仓库 `guozeus/gvkit` 为 `PUBLIC`、默认分支 `master`；远端 `master` 仍精确为 `a92ec6e287a2703ac2e4a51adc316aee7958f5c0`，`0.7.39` tag 与 Release 均不存在。本地 `origin` 防误推 pushurl 仍保持封锁；发布只允许用明确 HTTPS ref 将 `master` 快进到本节所在提交、创建一个 annotated `0.7.39` tag，并以 `--verify-tag` 创建正式非 draft、非 prerelease Release 和上传上述三资产，不使用 force、all 或 mirror。
- 验证与未验边界：独立审核已复跑 A `1/1 PASS`、B `2/2 PASS`、TypeScript PASS；本会话没有重复改业务逻辑或制造额外产品验收。0.7.39 当前已达到 `static` 与 `production_build`；只有 GitHub 远端 ref、Release API、三个匿名 URL HTTP 200 且下载字节与上述本地资产逐字一致后，才能报告 `production_readonly` 完成。真实 iPhone / Obsidian / BRAT 的长按手感、系统滚动竞争、键盘动画与最新子事项可见体验仍未验证，必须继续标为制作人真机体验边界；发布不等于验收。
