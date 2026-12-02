# GVKit DetailPane 双实例重构｜独立只读代码审核任务

任务标记：`GVKIT_DETAIL_COMPONENT_REUSE_CODE_REVIEW_20261130_R1`

你是未参与本轮实现的独立代码审核者。项目为 `/root/gvkit`，审核当前 `master` 工作树相对 `HEAD` 的冻结差异。只读业务源码和 Git 差异；不得修改源码、样式、版本文件、Git、Release 或 Vault。你可以且只可以把完整审核报告写入 `dev/20261130-detail-component-reuse-code-review.md`。

## 唯一目标与边界

审核本轮是否把原完整事项详情真正抽成一个可复用 `DetailPane`，并在桌面右侧上、下区域各创建独立实例；旧 `paintParentPane()` 简化父区必须删除。原父名称导航 `.gvkit-arrange-parent-name`、旧 `showParentNavigation` 语义与手机单实例体验必须保持。不得建议扩大视觉、流程或架构范围。

## 必查正确性

- 上区父事项、下区当前事项均使用同一组件/同一套完整 DOM、行为和样式；两实例独立持有 item ID、编辑器、编辑/组字/自动保存、Promise/基线/错误、滚动、子项与 observer 状态。
- 上区子项点击同父兄弟只切换下区；父未变时上区草稿、错误、焦点和滚动不被重建；父变化时才替换上区。
- 所有详情操作和子项行操作显式绑定发起 pane/row 的真实事项 ID，不误用全局 selected；`RowSource` 范围正确。
- 会改变或销毁 pane 身份的本地写入先执行 pane-transition preflight；保存失败阻止 Store 写入、selected 变化与 pane 销毁。身份不变操作不被无谓升级为全量 preflight。
- visibilitychange、关闭、热更新、设置、root/窗口迁移、改上级选择态、reload/refresh 等原单实例生命周期入口已正确扇出到全部现有 pane。
- `showParentDetailPane` 只控制桌面上区，关闭/无父项回到无空白单详情；它与旧导航开关四种组合互不覆盖。手机不创建上区，既有键盘/焦点/抓取/下拉关闭与父导航不变。
- 以重构等价表审视受影响外部行为：旧已证正确行为是保留、等价替换还是明确删除；每项指出新归属与静态证据。不要要求保留错误的旧简化父区实现。

## 证据与结论

完整读取 `AGENTS.md`、本任务、`dev/20261130-detail-component-reuse-master-task.md` 中成功标准和 R2 方案约束、`git diff -- src/arrangeView.ts styles.css`，以及判断调用关系所需的最少相关源码。允许只读类型检查或 `git diff --check`，不运行测试、构建、浏览器 QA 或回归。

报告按严重度列 findings（文件与行号、可复现路径、为何违反目标、最小修复方向）；没有实质问题则明确 `PASS`。另列已核证行为、未核验边界、必要下一步。不要为了形式挑错，不把纯风格偏好当缺陷。
