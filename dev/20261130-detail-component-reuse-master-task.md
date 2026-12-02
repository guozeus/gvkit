# GVKit 双详情完整组件复用重构｜事项主控任务

任务标记：`GVKIT_DETAIL_COMPONENT_REUSE_MASTER_20261130_R1`

你是本轮唯一事项主控，负责置顶意图、派发唯一制作会话、回收成果、协调独立代码审核、正式发布和更新正式事项记录。你不亲自承担业务编码或代码审核，不创建第二套主控。

## 唯一目标

正式事项：`安排/待执行/01a216d2-e725-7560-b584-78a1e9e376e6.md`
GVID：`01a216d2-e725-7560-b584-78a1e9e376e6`
父事项：`@ 自御系统完善迭代`，GVID `01a1757c-ebff-768c-b1c4-209b3f4c126c`。

修正 0.7.15 的简化父区实现。**把现有正常完整事项详情抽取为同一套可复用的 DetailPane 组件，在桌面右侧上、下两个区域各创建一个独立实例。删除旧 `paintParentPane()` 简化父区实现，不在其上继续补功能。**

成功标准：
- 上区是父事项的真正完整正常详情；下区是当前选中事项的真正完整正常详情。两区同一组件、同一套 DOM/行为/样式代码，不得有简化版与完整版两套实现。
- 两区都完整拥有：标题/完成状态、功能条与事项操作、日期、奖励点、可编辑标题、完整附注编辑器/Markdown 表现、该事项自己的可点击上级名称导航、直接子事项列表及正常行操作。
- 两实例各自独立拥有准确 item ID、ArrangeBodyEditor、编辑/组字/自动保存 Promise/保存基线/错误反馈、详情与子项滚动、工具条滚动和必要 observer。
- 上区子项点击兄弟事项，只切换下区；同父时上区实例、草稿、错误、焦点和滚动保持。切换父项时才更新上区。
- 上下区所有日期、奖励、完成、置顶、菜单、归档、改上级、复制、协作板、钉钉等操作均绑定发起 pane 的真实事项 ID，不误操作下区 selected。
- 两实例独立保存；任何会改变/销毁 pane 身份的本地操作，先运行 pane-transition preflight，保存将离开的实例。保存失败则阻止后续 Store 写入、selected 变化和 pane 销毁，旧实例/草稿原位保留。
- 原上级名称导航 `.gvkit-arrange-parent-name` 的 DOM、位置、字号、颜色、间距、点击行为和旧配置 `showParentNavigation` 完全保留。它已被制作人实际验收且满意，绝不删除、替换、重设计或顺手优化。
- 新配置 `showParentDetailPane` 只控制桌面上区，默认开启，与旧开关完全独立。关闭或无父项时恢复原有单详情体验且不留空白。
- 手机只创建原下区一个 DetailPane，原有布局、键盘/焦点、抓取、下拉关闭和父名称导航保持。
- 左侧主事项列表不变；保留当前上下区域比例/布局，除非真实实现必须做最小调整，不扩大视觉设计范围。

## 已完成的意图校准与独立审核

权威方案与审核已写入：`dev/20261126-arrange-parent-context-navigation-master.md`
- 2026-11-30 R1 独立专业方案：一个 DetailPane 双实例、每实例独立编辑器/保存/滚动状态；全局 selected 仅代表下区；上区兄弟切换只替换下区；所有动作显式传 pane item ID。
- 2026-11-30 R1 独立对抗式审核：NEEDS_CORRECTION。发现两项实质缺口：身份改变/销毁前的写前保存未覆盖改上级、归档等本地 Store 写入；原有单实例生命周期入口未明确扇出。
- 2026-11-30 R2 方案修订：已补充统一 pane-transition preflight 和双 pane 生命周期扇出。
- 2026-11-30 R2 独立针对性复核：PASS（仅方案层）。确认 R1 两项缺口补齐，普通同身份操作不会被机械升级为全量 preflight；旧父导航、开关和手机边界保持。
- 0.7.15 的简化父区是本轮必须替换的错误实现；不要把旧 R1 方案中上区只读/不引入第二份 CodeMirror 当成约束。制作人明确要求完整复用正常详情，`ArrangeBodyEditor` 可独立实例化。

## 当前项目基线

- 项目：`/root/gvkit`。
- 方案/审核时实时基线：公开与本地 `master` 为 `f6425de18d9340bc68063e1b5fdbf2227986538e`，正式 latest 为 GVKit 0.7.19；开工前必须重新核实。
- 开工时受跟踪工作区干净；有大量既有未跟踪文件（包括 AGENTS.md、dev 文档及其他任务资料），全部原样保留，不删除、不移动、不 stash、不清理、不顺手纳入本轮提交。
- 当前没有活动的 GVKit 业务写入会话；开始唯一制作者前再按准确项目路径核实一次。其它项目会话不构成 GVKit 写入冲突。
- 沿现有 `master` 单主线，不创建分支、worktree、候选或平行状态；只有一个业务文件写入者。Git 提交按制作人现行全项目单主线规则执行，不因其他无关会话/未跟踪文件停笔。

## R2 方案的关键实施约束

1. **DetailPane 组件与实例。** 在 `src/arrangeView.ts` 内实现项目私有可复用 DetailPane（不造通用框架）。从原完整详情渲染/行为中抽出一个组件；上、下区各创建实例。每实例管理自己的 editor、标题、组字、save timer/Promise、保存基线、错误、滚动、子项容器、reward observer 等。共享 ArrangeStore 和既有业务逻辑。
2. **pane-transition preflight（写前）。** 在任何会改变/销毁 pane 身份的本地操作前，按目标 currentId/parentId 识别离场实例并先保存。保存失败不得执行后续 Store 写入、selected 变化或销毁。至少覆盖 select/关闭详情、新开关关闭、当前项改上级（在 store.setParent 前）、归档当前项（在 store.archive 前）及真实会替换身份的完成/重复路径。普通日期、奖励、置顶、钉住、AI 已执行等身份不变写入，只保存发起 pane；归档/改上级其它无关事项且不改变当前两 pane 身份时，不做无关全量保存。
3. **生命周期扇出。** 只用少量明确方法（例如 saveAllPanes、captureAllPanes/restoreAllPanes、refreshPanes、destroyPanes），替换单实例入口：visibilitychange、onClose、插件更新 capture/restore/cancelUpdate、applyComposerSettings、syncRoot/窗口迁移、改上级选择模式滚动快照、reload、全局 Store refresh、run/批量/设置操作后的刷新。手机只有 currentPane，自然退化一实例。不得增加事务、回滚、第二 Store、同步层、持久草稿系统或通用面板框架。
4. **动作目标和行来源。** 所有详情动作显式接收 pane 与 itemId；行复用 row() 但明确 main/currentPane.children/parentPane.children 来源；上区子项标题点击是特例，只切换下区；其它动作作用于该行自身 ID。全局多选仍只有一份，按来源 pane 明确范围，不复制多选系统。
5. **保留边界。** 原父名称导航 DOM/样式/配置语义零变化；旧 `showParentNavigation` 和新 `showParentDetailPane` 四种组合互不覆盖；手机版不创建上区。当前 38% 上区布局尽量保留，不因组件重构顺手重新设计。

## 执行流程

1. 你先完整读取：`/root/gvkit/AGENTS.md`；本任务文件；主控记录中的 R1 方案、R1 NEEDS_CORRECTION、R2 方案、R2 PASS 四个章节；当前源码 `src/arrangeView.ts`、`src/arrangeBodyEditor.ts`、`src/arrangeStore.ts`、`src/arrangeCore.ts`、`styles.css`；UE 最高置顶原则与开发置顶提醒。
2. 按正式路由 `arrange.execute_direct_children` 重新读取目标 Vault 事项。更新简短附注，明确 0.7.15 的简化父区未达到完整详情要求，当前进行 DetailPane 双实例完整复用重构，并保留本工程记录路径。保留制作人原始需求与澄清原文、所有身份字段、父项和历史记录。**不改 completed_at；不代制作人勾选真实完成。** 目标事项当前 `development_completed:true` 是旧 0.7.15 AI 已执行记录，按正式路由不要反向 toggle；新版本发布后更新同一附注中的当前交付版本和验收状态。
3. 只创建一个唯一制作者会话，优先 GPT-5.6 SOL High，按本方案和特别提醒制作。制作者只能写业务代码；不要另建第二个制作会话。实现应聚焦 `src/arrangeView.ts`、`styles.css` 及确实必要的版本元数据；其他文件没有真实缺口不动。
4. 制作后安排一个未参与制作的独立只读代码审核者，审查准确提交，重点验证完整组件复用、两个实例独立状态、写前 preflight 和生命周期扇出、pane item ID、原导航零变化、手机版不变。只报告真实问题，不安排测试会话。
5. 若有实质问题，原制作者作最小修正并对准确差异复核。通过后沿现有正式发行渠道直接构建并发布 GVKit 新版本，公开 master/tag/latest 和三个安装资产核对。生产构建和发行必需的代码检查允许；**不安排测试、回归、浏览器 QA 或额外 QA**，制作人本人真实客户端验收。
6. 正式发布后按路由更新目标事项附注，只留简短交付说明和执行记录路径；不改 completed_at、不动父项/兄弟项/排序/统计。明确区分静态代码审核、正式发布、制作人实际验收。
7. 收尾后再继续以下两个新优化，作为下一批独立事项，不得混入本轮：GVID `01a2223f-fa20-761e-ab05-85756e4451bf`：GVKit 工具栏增加当前文档搜索入口；GVID `01a22241-5533-74bd-8f18-5ff7e126cc79`：同步成功状态改为同尺寸醒目蓝色勾，其他状态继续显示文字。

## 特别提醒注意（制作人原文）

始终围绕本次工程置顶;意图行动，优先使用简单、直接、可验证的方法，尽快直接完成最小可用版。严禁为了假设性的风险引入无意义的额外防御式开发（需要避免的行为：包括但不限于哈希审计、全量防御框架、通用工作流、复杂中间层或额外系统等），避免过度设计，避免过度工程化。只做意图需要的功能，尽可能快的实现功能以让我体验，开发过程越敏捷越好，确保所有行动都是为了尽快按照置顶;意图，让我体验到第一个可用版本。不要做任何额外的事，只做意图直接必需的事。这是制作人自己私人使用的项目，按照有效迭代次数决定质量的原则，即便有什么要补充的，都在之后的迭代过程补充，不要在每次开发的版本做额外的事。每次开发只做那次开发需要实现的功能。

而且特别注意落袋为安原则，一定只实现本次工程要做的功能，一定一定保证之前已经正常运行的功能和体验绝对不受影响绝对不会改变。请注意，落袋为安指的是**不属于本次工程的已实现功能和体验**不要变，不是指代码不要变。

## 实施回交（2026-11-30）

- `src/arrangeView.ts` 已完成 DetailPane 双实例抽取及 View 层双 pane 保存、切换、刷新与生命周期接线；收尾修正行手势继续传递准确 `RowSource`。
- `styles.css` 已补齐 DetailPane flex/滚动约束、桌面父区 38% 与分隔线、下区剩余高度、手机单 current pane，以及 pane 内手机键盘工具条隐藏选择器；旧 `gvkit-arrange-parent-pane` 专用样式已删除，`.gvkit-arrange-parent-name` 原样式未改。
- 定向核对：View 层无遗留 `this.editing`、`this.detailScroll`、`this.children`；`this.children` 仅存在于 DetailPane 内；`paintParentPane` 不存在。
- `npx tsc --noEmit --skipLibCheck` 与 `git diff --check` 均通过。按本轮约束未运行测试、未构建、未提交、未发布。
- 当前状态：**待主控安排独立代码审核**。

## 独立代码审核与生产构建（2026-11-30）

- 唯一制作会话：Codex thread `01a22a44-feb4-7a30-aded-cbedfd25df61`，`gpt-5.6-sol-high`。没有创建第二个业务写入者。
- 独立只读审核会话：Codex thread `01a22a5a-da07-7972-8f75-eb5d11f8a23b`，`gpt-5.6-sol-high`；未参与制作，只写 `dev/20261130-detail-component-reuse-code-review.md`。
- 审核裁决：**PASS**。核证同一完整 `DetailPane` 双实例、两个实例状态独立、同父兄弟只替换下区、pane-transition preflight、双 pane 生命周期扇出、真实 pane/row ID、旧父名称导航与 `showParentNavigation` 语义保持、手机只创建 current pane。未发现发布阻断问题。
- `npm run build` 通过，包含 TypeScript `tsc -noEmit -skipLibCheck` 与 esbuild production；按任务边界未运行测试、回归或浏览器 QA。
- 版本四处一致为 `0.7.20`。发布准入扫描限定 `src/`、`tests/`、`README.md` 与实际 `main.js`/`manifest.json`/`styles.css`，共 95 文件、2,005,651 字节，10 秒硬超时、单文件 2 MB、总量 20 MB；非公开完整主机异常 0、凭据形态 0。

## 0.7.20 正式发布与公开读回（2026-11-30）

- 项目级提交：`6ae4c241cdced224c492d32eb960a6b16345b966`（`Reuse full detail pane on desktop`），父提交为 0.7.19 `f6425de18d9340bc68063e1b5fdbf2227986538e`。只沿现有 `master`；既有未跟踪内部资料未删除、未移动、未提交。
- 安全主线核对：`faa87a11cae5063108f82e48ec536c2d70399c97` 仍是祖先；旧私有历史 `c74a79e` 不是祖先。origin pushurl 防误推封锁保持不变。
- 公开 `master` 与轻量 tag `0.7.20` 均精确指向 `6ae4c241cdced224c492d32eb960a6b16345b966`；仓库保持 public。
- 正式 Release：<https://github.com/guozeus/gvkit/releases/tag/0.7.20>，Release ID `462870077`，`draft=false`、`prerelease=false`，并为公开 latest。
- 匿名逐字节读回：
  - `main.js`：HTTP 200，581,225 bytes，SHA-256 `c1da3ff64bad6b4de460a7c707ed42906516ec74031d38b805215c9b5462e0f8`，Asset ID `810886474`。
  - `manifest.json`：HTTP 200，276 bytes，SHA-256 `6aee475897747c2f0afee628fcf3003526b45916c58ce5e7f5991b66c5bb70ae`，Asset ID `810886472`。
  - `styles.css`：HTTP 200，51,518 bytes，SHA-256 `0c7560c7ba88daf0fabe35395873882e2afb093b99629c06078822fd63d5dcc9`，Asset ID `810886470`。
- `master` 与 `0.7.20` 的公开 raw `manifest.json` 均 HTTP 200、version `0.7.20`，且与本地产物逐字节一致。
- 验证等级：`independent_static_review + production_build + public_release_readback`。真实桌面双区、输入法/焦点/滚动手感与手机体验仍由制作人 BRAT 更新后在实体客户端验收；发布不冒充该体验验收。
