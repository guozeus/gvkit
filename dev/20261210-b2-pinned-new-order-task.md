# B2 专业制作任务｜手机钉住三项后新建排序

标记：`GVKIT_ARRANGE_B2_PINNED_NEW_ORDER_20261210_R1`

你是本批唯一专业制作会话。工作目录 `/root/gvkit`，沿现有 `master`，不建分支或 worktree。你不是唯一使用代码库的人，不得回退他人改动；B1 已结束且没有运行代码改动。你负责 B2 相关源码、聚焦测试、必要版本文件/生产构建，以及 `dev/20261210-arrange-iteration-master.md` 的 B2 证据段。不要提交、发布、写 Vault、修改 Codex 或全局环境。

先完整读取并遵守：`AGENTS.md`、`dev/20261210-arrange-iteration-master.md`、`dev/20261206-arrange-five-item-status-reconciliation.md`、`dev/20261205-arrange-mobile-interaction-master.md` 第 36–40 行、`/etc/grealm-development-principles.json`、`/root/.codex/skills/ue-design-principles/references/UE设计最高置顶原则与逐项优化验收.md`。如超过两个实质步骤，建立短清单并如实更新。

## 唯一目标

核验并完成事项 `01a22f1d-d52c-76db-b6cf-9d4d815dc218`：「手机钉住三项后新建事项排在前面」。以当前 HEAD 和实际创建/排序/最终渲染链为准，先证明问题是否存在；不要把已有函数或旧测试当成已修复证据。

成功标准：手机默认主列表已有三个钉住事项时，新建一个普通未钉住事项，三个钉住事项继续位于其既定钉住槽位/顺序，新事项不得越到钉住项之前；创建后的即时界面与必要的 reload/持久化路径一致。不得改变现有钉住/取消钉住语义、非手机排序、父子关系、搜索/日期视图或同步契约。若当前 HEAD 已真实满足，则记录准确链路和聚焦证据，不造代码、版本或发布；若能复现，做最小直接修复。

要求：

1. 从真实用户入口追到 Store order/pinned 与最终 DOM，使用包含三项 pinned + 一项新建普通事项的代表性 fixture；区分纯内存排序、持久化 order 和 UI 渲染。
2. 找到已证根因后才改代码；只补最小回归保护，不建立新框架。
3. 有运行代码修复时，升级下一补丁版本、完成生产构建与项目既有必要发布前隐私检查；无运行修复时不得升版或为测试单独发布。
4. 将已证事实、变更、命令与结果、未验边界、准确会话身份写入 `dev/20261210-arrange-iteration-master.md` B2 段。
5. 完成后回报完整成果、关键依据、命令及确定性结果、未完成问题、下一步建议和修改文件列表。

## 制作人特别提醒（首次制作会话必须实际读取逐字原文）

特别提醒注意：
始终围绕本次工程置顶;意图行动，优先使用简单、直接、可验证的方法，尽快直接完成最小可用版。严禁为了假设性的风险引入无意义的额外防御式开发（需要避免的行为：包括但不限于哈希审计、全量防御框架、通用工作流、复杂中间层或额外系统等），避免过度设计，避免过度工程化。只做意图需要的功能，尽可能快的实现功能以让我体验，开发过程越敏捷越好，确保所有行动都是为了尽快按照置顶;意图，让我体验到第一个可用版本。不要做任何额外的事，只做意图直接必需的事。这是制作人自己私人使用的项目，按照有效迭代次数决定质量的原则，即便有什么要补充的，都在之后的迭代过程补充，不要在每次开发的版本做额外的事。每次开发只做那次开发需要实现的功能。

而且特别注意落袋为安原则，一定只实现本次工程要做的功能，一定一定保证之前已经正常运行的功能和体验绝对不受影响绝对不会改变。请注意，落袋为安指的是不属于本次工程的已实现功能和体验不要变，不是指代码不要变。

## 最终核验结果｜2026-12-10

- 正式执行身份：`codex:01a25de8-763f-7bd0-ac7b-f9c5a343531c`。
- 当前 `7bb65f4` / 0.7.40 已满足本事项，不需要运行代码修复、升版或发布。真实创建链路为 `ArrangeView.create()` → `ArrangeStore.create()` → `moveInOrder()` → v2 order intent → `load()` → `ordered()` → `mainListItems()` → `paintLists()`。
- 代表性隔离 fixture 从 `pinned-1, pinned-2, pinned-3, ordinary-old` 创建 `ordinary-new` 后，即时内存顺序、持久化 intent、默认列表最终 DOM、重新 load 后顺序及 DOM 均为 `pinned-1, pinned-2, pinned-3, ordinary-new, ordinary-old`；三个钉住项的顺序、槽位和 `pinned` 字段均未改变，新事项保持 `pinned:false`。
- 聚焦验证：一次性生产 Store/View fixture 1/1 通过；`tests/arrangeCore.test.ts` 与 `tests/arrangeV2.test.ts` 合计 28/28 通过。实体 iPhone 尚未手工体验，验证等级为生产代码路径 + 隔离 fixture，不冒充真机验收。
- 完整主控证据与命令结果见 `dev/20261210-arrange-iteration-master.md` 的“B2 核验交付记录”。
