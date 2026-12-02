# GVKit 子事项顺序交互修复｜独立代码审核任务

任务标记：`GVKIT_CHILD_ORDER_CODE_REVIEW_20261130_R1`

你是未参与本项源码制作的独立代码审核者，GPT-5.6 SOL High。只做只读代码审核，不修改源码、方案、Vault、Git、版本或 Release，不运行测试、构建或浏览器 QA。

## 审核基线

- 仓库：`/root/gvkit`，`master` / `6ae4c241cdced224c492d32eb960a6b16345b966` / 0.7.20。
- 置顶任务：`dev/20261130-followup-optimizations-master-task.md` 中事项1。
- 冻结方案：`dev/20261130-arrange-child-order-followup.md` 的 R1–R4 及实施记录；当前 SHA-256 `afd2d71a987837c1a08a881ef1565d54f4ac2127a8686e6f317c0113d216b118`。
- 方案审核：`dev/20261130-arrange-child-order-solution-review.md`，最终 R4 `PASS（仅方案层）`。
- UE 原则：`/root/.codex/skills/ue-design-principles/references/UE设计最高置顶原则与逐项优化验收.md`，只用于审核本项拖动、置顶、钉住、触屏与焦点反馈，不扩项。
- 当前未提交差异：`src/arrangeCore.ts`、`src/arrangeV2.ts`、`src/arrangeConflictView.ts`、`src/arrangeStore.ts`、`src/arrangeView.ts`、`src/dingtalkSheet.ts`。TypeScript 与 `git diff --check` 已由制作者通过。

## 审核重点

独立从真实差异判断是否完整实现 R1–R4，尤其核对：

1. `childOrders` 是按 parent 保存去重的基础事项槽位，完整槽位先于完成项可见性过滤；occurrence 稳定展开且完成/撤销不漂移。
2. 全 UUIDv7 默认升序；含非 v7 时反向 `state.order` 仅作同步兼容输入；R3/R4 的动作前一次性物化时机正确，pin/unpin 无条件例外闭合。
3. 子列表 move/top/pin 的局部结果与原全局主列表语义同次提交；左侧主列表自身操作不误写局部顺序；改 parent、批量 scope 与 pinned 槽位正确。
4. current pane 与 parent pane 同父兄弟拖动、手机长按转拖动、parent pane 不扩张侧滑/多选、reveal/反馈容器正确。
5. DingTalk 与 View 复用 Store 唯一顺序，且不改变钉钉协议、绑定、内容与时序。
6. Arrange V2 校验、默认值、冲突摘要与现有提交/读回/冲突机制兼容；无迁移、新设置、通用系统或范围外体验改变。

只报告会真实违反本轮意图或必要正确性的实质问题，不为假设风险扩展框架。结论必须为 `PASS` 或 `NEEDS_CORRECTION`。

## 交付

把完整结论写入 `/root/gvkit/dev/20261130-arrange-child-order-code-review.md` 并读回。包含审查版本、关键依据、问题（若有）、未验证边界、必要下一步和最终 SHA-256。若 `NEEDS_CORRECTION`，给出最小可执行修正；若 `PASS`，明确可进入生产构建与发行。
