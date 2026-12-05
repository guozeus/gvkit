# GVKit 新 Vault 首次初始化

任务标记：GVKIT_NEW_VAULT_INITIALIZATION_20261203

## 唯一置顶意图

让同事或普通用户在一个全新的 Obsidian Vault 中安装 GVKit 后，可以直接进入并初始化自御系统；不要求用户手工创建 GVKit 所需目录、手工制作配置文件或理解内部存储结构。

同时保护已有 Vault：缺少 v2 activation 可能只是 Obsidian Sync 尚未传到，不能自动生成第二份配置基线或覆盖已有数据。

## 当前真实基线（2026-12-03）

- 工程：`/root/gvkit`
- 正式版本：`0.7.34`（`manifest.json` 与 `package.json` 已读回）
- Git：`master...origin/master`，工作区干净。
- 最近两批 Codex 制作会话已结束；正式控制台按项目读取的近期会话均为历史只读记录，没有仍可写入的 GVKit Codex 会话。
- 用户提供的真实截图：插件已安装并打开自御安排，但底部提示要求先有 `安排/待执行`，并声明插件不会改变一级、二级目录；顶部同时显示「配置等待同步」。

## 已核实的源码事实

- `src/arrangeStore.ts` 定义事项目录：`安排/待执行`、`安排/已完成`、`安排/历史`；配置路径为 `settings/gvkit/arrange.md`。
- `ArrangeStore.create()` 在创建前强制要求 `安排/待执行` 与 `settings/gvkit` 已存在；完成/撤销要求相应待执行或已完成目录；归档要求历史目录。
- `src/arrangeV2.ts` 定义共享激活文件 `settings/gvkit/arrange-v2/activation.md`，v2 操作目录为 `settings/gvkit/arrange-v2/ops`。
- `ArrangeV2Store.load()` 只读取激活文件；没有激活文件时返回无投影。当前 `ArrangeStore.loadInner()` 将其表现为「配置等待同步」。
- `tools/arrange-v2-activation.mjs` 是从已验证旧配置生成私有激活文件的开发/迁移工具，不是面向普通用户的首次安装流程。
- 当前代码没有面向空白 Vault 的完整首次初始化入口。

## 成功标准

1. **全新 Vault**：安装并打开自御后，无需手工创建目录或配置文件；通过清晰、简单的一次初始化操作（或经源码证明安全的等价自动流程），即可创建 GVKit 必需目录和一份独立的 v2 默认激活基线，随后正常使用。
2. 初始化完成后不再显示「配置等待同步」，能够正常创建事项、完成/撤销事项、归档事项；重开后仍正常。
3. **已有 Vault**：已有 activation 时完全保持现有行为，不重复初始化、不覆盖设置。
4. **同步未到齐/已有数据的 Vault**：缺少 activation 但已经存在 GVKit 事项、旧配置、v2 操作记录或其他足以证明不是空白新库的数据时，不得擅自创建第二份基线；保留现有等待/恢复语义。
5. 不修改制作人的正式 Vault 或其他用户数据；使用现有测试和隔离 Vault 验证。
6. 不改变既有事项 Markdown 真源、GVID、排序、完成/奖励、重复事项、同步协议和已有设备的正常使用体验。

## 设计边界

- 目录保护的正确含义是：不擅自改造用户已有一级、二级目录；不应阻止 GVKit 创建自己正常运行必需的目录。
- 初始化必须同时解决目录准备与 v2 activation 缺失，不能只创建目录后仍停在「配置等待同步」。
- 不能仅凭“当前没读到 activation”就断定是新 Vault；这也可能是 Sync 延迟或数据尚未到达。优先考虑由用户明确触发的一次初始化，且只在确认为空白 GVKit 数据空间时允许创建基线；避免多设备各自生成不同基线。
- 不做通用安装向导、账户系统、云端初始化服务、新同步协议、迁移平台或其他未要求功能。
- 不修改正式 Vault，不为本轮创建测试项目/分支/worktree，不改 Codex 本体或全局基础设施。

## 执行与发布

- 唯一 Codex 主控负责置顶意图、核对真实工程与活动写入者、安排唯一制作会话、监督、收口。
- 主控不亲自承担业务源码编码。实现只安排一个制作会话；必要时才安排聚焦、只读独立审核，不为形式增加门槛。
- 同一业务文件同一时刻只由一个会话写入；沿用现有 `master` 主线，不创建分支/worktree/候选版本。
- 只做当前目标所需的源码检查、聚焦测试、TypeScript 检查和生产构建；不默认跑无关全量回归。
- 核心成功标准达成且必要聚焦验证通过后，立即项目整体 Git 提交并正式发布 GitHub Release，核对版本/tag/Release 及 `main.js`、`manifest.json`、`styles.css` 三资产匿名下载与本地构建逐字节一致；不得把提交或 tag 当作正式发布。
- 不因不影响核心使用的边缘细节、假设性风险或可选优化延迟发布。发布后通知制作人通过 BRAT 更新并体验。
- 本文件持续记录准确 Codex target/thread、制作与发布状态、真实验证和未验证项。工程过程只留在本项目目录，不写入正式 Vault 开发日志。

## 2026-12-03 实施结果（待正式发布）

### 执行通道

- 正式 Codex Web Console 创建主控会话被拒绝：当前 tmux server 不存在，适配器无法核实会话数量；没有使用临时 shell 会话、独立 Codex CLI 或其他方式绕过。
- 公司大厅独立 GPT 网页会话入口也无响应；由当前 GPT 网页会话临时接管主控与本轮最小实现，代码仍只通过 Grealm 在 `/root/gvkit` 主线上修改。
- 未创建分支/worktree，未修改 Codex、控制台或全局基础设施；未写入制作人的正式 Vault。

### 实现

- 新增 `ArrangeStore.canInitialize`：只有没有 v2 activation、旧配置、共享 v2 操作记录、GVKit 管理事项/异常事项、设备本地 v2 操作或旧配置恢复数据时，才显示首次初始化入口；单纯的配置提示记录不阻止新 Vault 初始化。
- 新 Vault 的自御安排界面显示「尚未初始化」和一个「初始化自御系统」按钮；提示只在一台设备初始化，其他设备等待 Obsidian Sync 完成。初始化前禁用事项输入，隐藏奖励暂不可确认提示。
- 点击后自动创建 `安排/待执行`、`安排/已完成`、`安排/历史`、`settings/gvkit/arrange-v2/ops` 等必需目录，并创建默认 v2 activation（空 legacy 基线）。
- activation 采用 create-only 和读回校验；如果同步期间已有有效 activation 到达，则读取并使用现有基线，不覆盖。发现旧配置、事项、操作记录或本地恢复数据时不初始化，保留原等待/恢复行为。
- 运行时缺少目录的提示同步改为准确说明首次初始化与已有系统同步两种情形。
- 未修改事项 Markdown 结构、GVID、排序、完成/奖励/重复事项业务规则及同步协议。

### 验证

- `node --experimental-strip-types --test tests/arrangeV2.test.ts tests/arrangeTrace.test.ts`：通过；包含新 Vault 初始化后创建、完成、归档和重开，以及旧配置、现有事项、本地操作、部分同步操作均不触发二次初始化。
- `npm run build`：通过。
- `git diff --check`：通过。
- 一次较宽的组合测试还运行了 `tests/arrangeIntegration.test.ts`，其中既有「旧历史正文不应读取」断言失败；失败位于本轮未改动的历史文件读取路径，本轮不扩展修复。相关新功能测试与构建均通过。
- 发布前安全扫描：97 个源/测试/生产文件，约 2.07 MB，凭据类命中 0；URL 仅包含既有生产公共域名与保留测试域名。

### 发布状态

- 版本已更新为 `0.7.35`（package.json、package-lock.json、manifest.json 一致），生产构建已按该版本重新生成。
- **GVKit 0.7.35 已正式发布**；tag `0.7.35` 与 `master` 指向同一提交，本地 `HEAD` 与 `origin/master` 已同步一致。
- GitHub Release 已公开；`main.js`、`manifest.json`、`styles.css` 三项安装资产均通过匿名下载读回，HTTP 200，逐字节 SHA-256 与本地生产构建一致。
- Release notes：全新 Obsidian Vault 首次使用时可点击「初始化自御系统」，自动创建所需目录和独立配置；已有自御数据、旧配置或同步中的操作不会被重复初始化或覆盖。
- 制作人下一步：阿莹在 BRAT 更新 GVKit 至 `0.7.35`，打开「自御安排」并点击「初始化自御系统」。只在一台设备上初始化，其他设备等 Obsidian Sync 完成后再使用。
