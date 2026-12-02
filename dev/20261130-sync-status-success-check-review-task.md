# GVKit 同步成功态蓝色勾｜独立代码审核任务

任务标记：`GVKIT_SYNC_SUCCESS_CHECK_CODE_REVIEW_20261130_R1`

你是未参与本项制作的独立代码审核者。工作目录 `/root/gvkit`。只读审核当前未提交候选；不得修改业务源码、样式、版本、Git、Release 或 Vault。唯一允许写入的是审核记录 `/root/gvkit/dev/20261130-sync-status-success-check-review.md`，写后必须读回。

## 权威意图

只把 GVKit 标题栏同步控件的成功态从可见“已同步”文字改成与相邻图标同尺寸、醒目的蓝色勾。正在同步、连接、暂停、错误、未启用、未知等其它状态继续显示原有文字；同步事实判断、刷新时序、点击查看日志/设置、tooltip/aria 和失败反馈必须保持。

## 必读事实

- `/root/gvkit/AGENTS.md`
- `/root/gvkit/dev/20261130-sync-status-success-check-implementation-task.md`
- `/root/.codex/skills/ue-design-principles/references/UE设计最高置顶原则与逐项优化验收.md`
- 当前 `git diff -- styles.css src/syncStatus.ts src/main.ts`
- 同步状态控件在 `src/syncStatus.ts` 的所有状态映射、渲染、title/aria、点击与刷新入口；`styles.css` 当前相关选择器及相邻图标尺寸语义。

基线为 `master` / `0ae32d3006331ac4a4774b0b32ac49f012c87931` / 0.7.23。候选应只有 `styles.css` 的本项目标差异；其它大量未跟踪工程资料不属于候选，不删除、不修改。

## 审核问题

1. `synced` 是否真实只显示一个蓝色勾，尺寸与相邻宿主图标一致且不残留可见“已同步”占位。
2. `title`/`aria-label` 是否继续表达“已同步”，原按钮点击路径是否保持。
3. 所有非成功态的文字、图标、颜色、宽度和错误/等待反馈是否不受成功态选择器影响。
4. CSS 选择器是否准确命中当前 DOM，是否与主题变量/现有规则冲突，是否引入额外布局或移动端回归风险。
5. 从 UE 七原则的静态可证范围判断，方案是否最小、信息克制且反馈充分；没有真实 UI 证据的内容必须标 `未验`。

运行 `npx tsc --noEmit --skipLibCheck`、`git diff --check` 和必要的只读聚焦检查。不要运行测试套件、构建、浏览器/真机 QA、回归或外部写入。

## 交付

在审核记录中给出唯一裁决 `PASS` 或 `NEEDS_CORRECTION`。若有实质问题，写出可观察反例、准确文件/位置和最小修正要求；若无实质问题，不故意挑错。必须列明验证等级、已验证、未验证、本次不能证明、制作人真机需要确认的事项。完成后报告审核记录 SHA-256。
