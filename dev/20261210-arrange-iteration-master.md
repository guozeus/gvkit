# GVKit 自御系统完善迭代｜唯一事项主控｜2026-12-10

## 制作人最新意图校准｜2026-12-11｜`GVKIT_INTENT_CORRECTION_20261211`

- 本轮仍仅处理既定六个直接子项，不新增事项。撤销 2026-12-10 03:33 UTC 关于 iPad 日期排序的错误监督指令及其全部方案；该错误指令没有形成源码、测试、版本或 `order` 改动。
- B5 正式事项 `01a24998-f3e8-7256-beca-3e7f483ecf01` 的唯一目标是：iPad 新增事项输入框恢复与手机版一致的日期设置图标。不得修改日期排序、持久化 `order`、手工排序或任何无关行为。
- 继续顺序完成 B3、B4、B5：B3 当前候选仅移除图标按钮重复的原生 `title`，保留 `aria-label` 提供正常 Obsidian tooltip 与可访问名称；0.7.41 已构建未提交，核对后立即正式发布。B4 仅核实桌面附注编辑上下跳动，已正确则不重做。B5 只修复 iPad 图标。
- B1/B2 的隔离 fixture 通过只证明当前代码路径，不能倒推现场反馈已解决。B1 尚未证实现场泄漏对象、真实引入版本与根因，保持未完成并继续在现有证据边界内尽力定位，不造修复；B2 必须区分 0.6.29 起已有的已发布槽位保护与制作人现场反馈，不把本轮核验表述成新修复。
- 每批核心目标与必要聚焦验证完成即在现有 `master` 项目级提交、正式发布并匿名读回；正式事项只按真实交付回写 `development_completed:true`，不改 `completed_at`、不代制作人勾选、不联动父项或兄弟项。
- 主控须逐项对照六项正式原文、已派指令与现有 diff，删除虚构需求、范围扩大和会破坏既有体验的内容；不新增流程、不重复派工。

## 置顶意图与成功标准

父事项：`01a1757c-ebff-768c-b1c4-209b3f4c126c`「@ 自御系统完善迭代」。本轮只处理制作人明确点名的六个直接子项；沿 `/root/gvkit` 现有 `master` 单主线，先核实后修改，按核心目标分批提交并正式发布。不得修改父项、兄弟项、`completed_at`，不得代制作人勾选。只有真实交付、必要验证、正式发布和本文证据齐全的准确子项才设置 `development_completed:true`。

第一优先级是开发工程后代隐藏回归：开发工程的全部层级后代在默认主事项列表隐藏；真实父子关系、层级和排序不改写；搜索、日期等既有不同语义不被扩大过滤。必须追溯真实引入提交/版本、根因和测试缺口，以最小直接回归测试保护认可体验。事项 `01a22f1f-...` 与新增 `01a25db3-...` 先作为同一问题族处理，证据证明不同根因时才拆分。

其余批次：手机钉住后三项时新建排序；桌面双 Tips；桌面附注编辑上下跳动（优先核实，已正确不重做）；iPad 新增事项日期图标缺失。每批核心标准与聚焦验证达成后立即项目级提交、正式发布和线上资产读回，不等待全部批次。

## 权威提醒与行动路由

- 已于 2026-12-10 实际逐字读取 `dev/20261205-arrange-mobile-interaction-master.md` 第 36–40 行完整“制作人特别提醒”；新制作会话首次任务必须实际读到该原文。
- 已读取 `/etc/grealm-development-principles.json` 当前单线开发短契约，以及 Vault `knowledge/toolkit/产品制作上线经验方法/UE设计最高置顶原则与逐项优化验收.md`（SHA-256 `becfe2b4dc3b51e1c54cb6f6e164411c51b10ac72a7ef331643cb53cfbf35c69`）。
- Vault 行动路由：`arrange.execute_direct_children`，source SHA-256 `bf51cbab9f2796d9813470c61bd9d997c481a60cd46a883015a303d933c8c704`。
- GPT 网页路由已查 `chatgpt.web.session.create`；当前主控未暴露对应网页操作工具，故不创建送达不明的网页 Chat，改用明确非六代专业执行代理接续。

## 当前真实基线

- 2026-12-10 读回：本地 `master`、`origin/master` 和公开 tag `0.7.40` 均在 `7bb65f4`。
- 工作树起始仅有未跟踪 `.grealm-release.json` 与 `dev/20261206-arrange-five-item-status-reconciliation.md`；两者均为有效项目配置/记录，必须保留并在项目级提交时判断纳入。
- 旧主控 `ct_04759ae6aae858b1b774670e3f2910f4` 首次投递已明确拒绝且 `mutation_started:false`，现不可用；没有在途 GVKit 主控或待对账写动作。
- 本轮主控 thread/goal：`01a25dbb-289e-75b3-bb2b-6fa2c20d4bbd`；唯一事项主控，状态 active。
- 六项正式 Vault 原文已逐条读回：均 `completed_at` 为空，均未有 `development_completed:true`。授权范围内未发现另一个明确新增反馈；父项历史直接子项很多，截断搜索不作为全量状态证据。

## 批次与会话台账

| task_id | 职责/范围 | 执行身份 | 状态 | 成果处置 | 下游 |
| --- | --- | --- | --- | --- | --- |
| B1-IMPLEMENT | 追溯开发工程全部层级后代在默认主列表泄漏；核验真实 frontmatter→运行时→默认 DOM 链路 | `/root/b1_implement`（中断；只读交接已回收）→ 正式 Web Console `codex:01a25dc9-b2eb-77a1-9b15-9c6a88489cd7`（GPT-5.6 SOL High） | 核验完成；当前 HEAD 行为正确，无运行代码修复 | 保留聚焦证据测试；0.7.41 候选已撤销，B1 未发布 | 取得现场最小复现证据后再定位 |
| B1-AUDIT | 未参与制作的独立只读复核第一批最终候选 | 暂不启动 | 无运行代码候选可审 | 不适用 | 现场证据确认需改代码时再安排 |
| B2-PIN | 手机钉住三项后新建排序 | 正式 Codex `codex:01a25de8-763f-7bd0-ac7b-f9c5a343531c` | 核验完成；当前 HEAD 行为正确，无运行代码修复 | 保留 0.7.40，不升版、不构建、不发布 | 主控按已发布成果回写事项状态后继续 B3 |
| B3-TIPS | 桌面悬停双 Tips | 正式 Codex `codex:01a25df3-1974-70c3-8a02-4b46ad623725` | 制作完成；0.7.41 候选已聚焦验证并生产构建 | 去除共享图标按钮的原生 `title` 重复源；未提交、未发布 | 交主控统一收口 |
| B4-NOTE-JUMP | 桌面附注编辑上下跳动真实核实；仅有问题才修 | 待安排 | 待安排 | 待回收 | 证据/发布或无代码回写 |
| B5-IPAD-DATE | iPad 新增事项日期图标缺失 | 待安排 | 待安排 | 待回收 | 聚焦验证/发布 |

## 正式事项范围

- `01a22f1d-d52c-76db-b6cf-9d4d815dc218`：手机钉住/新建排序。
- `01a22f1f-edb3-72b1-bc73-7cbda1ea579e`：开发工程后代隐藏回归、版本与根因追溯。
- `01a23b05-97c3-7087-9142-a6da76eb7f01`：桌面双 Tips。
- `01a23b51-1ec4-728c-8d53-28e6d0d032c0`：桌面附注编辑上下跳动。
- `01a24998-f3e8-7256-beca-3e7f483ecf01`：iPad 日期图标。
- `01a25db3-619a-7451-aa53-9444591cba6b`：开发工程孙级/更深后代泄漏复现。

## B1 核验交付记录｜2026-12-10

- 正式接管身份：Web Console `codex:01a25dc9-b2eb-77a1-9b15-9c6a88489cd7`，GPT-5.6 SOL High。旧执行者 `/root/b1_implement` 的候选已逐项核实；`src/arrangeView.ts`、`tests/arrangeDetail.test.ts` 和三个版本文件均恢复到 HEAD `7bb65f4`（0.7.40），既有 `dailyGoal.returnedId` 例外保留。本批没有运行代码修复，没有 0.7.41 构建、提交或发布，也没有写 Vault。
- 已证当前链路：真实 Markdown/YAML `development_project: true` 经 `ArrangeStore.load()` 映射为运行时 `developmentProject: true`；切换保存后 YAML 与重新加载的运行时值一致。当前两个反馈事项 `01a22f1f-edb3-72b1-bc73-7cbda1ea579e`、`01a25db3-619a-7451-aa53-9444591cba6b` 的 `parent` 均为开发工程 `01a1757c-ebff-768c-b1c4-209b3f4c126c`。普通 `developmentProject → direct → grandchild → deep` 经过真实 frontmatter、Store、运行时 parent 链、`mainListItems()` 和 `paintLists()` 最终默认 DOM 后，默认列表只呈现工程根项与其它根项；搜索与今日语义不被折叠，`returnedId` 仍按既有例外可见。
- 聚焦证据：`node --experimental-strip-types --test tests/arrangeProjectVisibility.test.ts`，1 项通过、0 失败（TAP 总时长 817.316476 ms）。保留 `tests/arrangeProjectVisibility.test.ts` 作为当前正确行为的证据测试，不把它表述为修复。
- 现场结论：反馈事项没有保存当时实际泄漏行的 GVID、界面模式或运行时快照，因此现场对象不可恢复，不能从当前状态反推当时是哪一行泄漏。当前 `settings/gvkit/arrange.md` 的 `dailyGoal.returnedId` 为 `01a1f680-290a-7322-be44-6ca78877a947`，实际是另一开发工程下的已完成内容，不是两个反馈事项；它不能证明本次反馈由 returned-goal 旁路造成。提交 `84404bd`（0.6.52）确实引入该例外，但不是已证现场根因，不能据此修改既有语义。
- 最小下一证据：若再次出现，先记录实际泄漏行的 GVID（或其 Markdown 路径）、当时的列表模式/筛选状态和设备所用 GVKit 版本；在任何刷新或修改前读回该行及祖先 frontmatter。拿到这组证据后即可沿已验证链路定位，不扩大扫描。

## B2 核验交付记录｜2026-12-10

- 正式执行身份：Codex `codex:01a25de8-763f-7bd0-ac7b-f9c5a343531c`。本批核验当前 HEAD `7bb65f4` / 0.7.40；没有修改运行源码、测试或版本文件，没有生产构建、隐私扫描、提交、发布或 Vault 写入。外部交互门禁为 `NOT_REQUIRED`：仅使用隔离 fixture，不访问真实账号、同步服务或生产 Vault，不接触凭据，也不产生外部副作用。
- 已证真实链路：手机创建按钮进入 `ArrangeView.create()`，再调用 `ArrangeStore.create()`；Store 先写新事项 Markdown（`pinned:false`），随后以 `moveInOrder()` 把新 ID 放入第一个未被钉住占用的可移动槽位，并通过 v2 `create` order intent 持久化当时全部 pinned ID，最后 `load()` 用投影 order 与 `pendingOrder()` 重建。`ArrangeView.ordered()` 按 Store order 映射事项，默认 `mainListItems()` 保持该相对顺序，`paintLists()` 再按顺序生成最终行；手机平台只影响交互/布局，不另走排序分支。
- 代表性 fixture：初始 order 为 `pinned-1, pinned-2, pinned-3, ordinary-old`，前三项 Markdown 均 `pinned:true`。经真实生产 Store 创建 `ordinary-new` 后，内存 order、v2 持久化 intent、即时默认列表和最终 DOM、重新创建 Store/load 后的 order 与最终 DOM 均为 `pinned-1, pinned-2, pinned-3, ordinary-new, ordinary-old`；三项 pinned 的槽位、顺序与字段均未改变，新事项 Markdown 为 `pinned:false`。因此事项反馈在当前 HEAD 无法复现，当前已满足“新事项不得越到三个钉住项之前”及即时/重载一致性，不造修复。
- 历史依据：`git blame -L 123,165 -- src/arrangeCore.ts` 显示普通插入保护 pinned 绝对槽位的 `moveInOrder()` 主体来自提交 `32d0ad6`；`git show --stat --oneline --decorate 32d0ad6` 确认该提交为 tag `0.6.29` 的 `fix(arrange): preserve pinned positions in 0.6.29`，并同时修改核心、集成测试和版本文件。当前 0.7.40 继承该已发布行为。
- 聚焦命令与确定性结果：`node --experimental-strip-types --test /tmp/gvkit-b2-pinned-new-order.test.ts`（一次性生产 Store/View bundle + 隔离 Vault fixture）为 1 项通过、0 失败，TAP 总时长 817.461245 ms；`node --experimental-strip-types --test tests/arrangeCore.test.ts tests/arrangeV2.test.ts` 为 28 项通过、0 失败，TAP 总时长 1547.34311 ms。一次性 `/tmp` 测试已在记录结果后删除，未进入项目工作树。
- 非 B2 边界：补充运行 `node --experimental-strip-types --test tests/arrangeIntegration.test.ts` 时，唯一大测试在第 334 行既有“old history bodies are not part of daily active load”断言失败，尚未执行到后续 pinned/新增场景；该失败与本批未改动的历史读取 fixture 有关，不能当作 B2 通过或失败证据，也不在本唯一任务内修正。已有 B2 精确 fixture 已直接覆盖创建、内存排序、v2 持久化、即时最终 DOM 与 reload 后 DOM。未做实体 iPhone 手工体验；验证等级为生产代码路径 + 隔离 fixture，不冒充 `physical_device_user`。

## B3 制作交付记录｜2026-12-10

- 正式制作身份：Codex `codex:01a25df3-1974-70c3-8a02-4b46ad623725`，开发台账 `work_e797e84aab73478187ac612bf619ceac`。本批只修正桌面图标按钮重复 tooltip 来源；没有写 Vault、提交或发布。外部交互门禁为 `NOT_REQUIRED`：只使用项目源码、安装的 Obsidian API 类型定义、隔离 happy-dom fixture 与本地生产构建，不访问真实账号或用户 Vault，不产生外部副作用。
- 已证 0.7.40 仍可复现真实条件：`src/arrangeView.ts` 共享 `iconButton()` 在同一按钮 DOM 上同时写入同文 `aria-label` 与 `title`。Obsidian 宿主从 `aria-label` 绘制自己的 tooltip，浏览器/Electron 又从 `title` 绘制原生 tooltip，因此桌面悬停有黑/白两个独立来源。修正前新增的真实 View DOM 断言确定性失败：“紫色背景”按钮 `hasAttribute('title')` 实际为 `true`。`git blame` 确认该双绑定来自 Arrange 首版提交 `8836e4c` / 0.5.1，后续持续至 0.7.40。
- 最小修正：`src/arrangeView.ts` 仅从 `iconButton()` 移除原生 `title`，保留原文 `aria-label`。因而 Obsidian 正常 tooltip 的内容和宿主默认位置不变，屏幕阅读器名称不变，点击、布局、CSS 与移动/平板分支均未改。`tests/arrangeItemColorView.test.ts` 保留直接 DOM 回归：图标按钮仍有准确 `aria-label`，但不再有 `title`。三个版本文件已升为 0.7.41。
- 聚焦验证：修正前 `node --experimental-strip-types --test tests/arrangeItemColorView.test.ts` 为 0/1 通过，精确失败于重复 `title` 仍存在；修正后同命令 1/1 通过（TAP 总时长 6198.62804 ms）。相邻共享 View/图标按钮交互 `node --experimental-strip-types --test tests/arrangeListInteraction.test.ts` 为 1/1 通过（TAP 总时长 9118.827448 ms）。`npm run build` 通过 TypeScript no-emit 检查并完成 0.7.41 生产 esbuild；读回的 `main.js` 共享工厂仅含 `type:"button","aria-label":t`，不再含 `title:t`。`git diff --check` 通过。
- 边界：未在实体桌面 Obsidian 中进行人工悬停观察，不冒充 `physical_device_user`；但重复的两个 DOM/宿主来源、修正后单一来源和生产产物均已确定性验证。当前候选可交主控统一提交/发布。

## 当前下一行动

B1 已停在准确的证据边界：当前代码无需发布，等待下一次真实复现的最小证据。B2 已证明当前 0.7.40 具备所需已发布行为，无需修复或新版本；主控可按正式路由仅回写准确 B2 事项状态，然后继续 B3，不把 B1 的未复现现场或 B2 的既有正确行为误报为本轮新修复/新发布。
