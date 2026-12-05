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
