# GVKit 自御安排移动端交互 A/B 最终发布独立审核

- 审核标记：`GVKIT_ARRANGE_MOBILE_INTERACTION_AUDIT_20261205_R1`
- 审核日期：2026-12-05（Asia/Beijing）
- 审核身份：未参与 A/B 制作的独立只读专业审核
- A 功能提交：`08b22fbc689f1c1a42b54bba2ffd72f272964f1a`（0.7.37）
- B 功能提交：`64e67ebb421c79112f57b87663cfa67af5be34ab`（0.7.38）
- 最终结论：**PASS**

## 一、结论

两项核心成功标准均已由当前实现、真实调用链和聚焦测试共同支持；未发现核心目标半实现、范围外正确交互被直接破坏，或 0.7.38 发布/匿名资产证据不自洽的事实。没有阻断问题。

本结论不把提交、构建或 DOM 模拟测试冒充真机验收。真实 iPhone / Obsidian / BRAT 上的长按手感、系统滚动竞争、键盘动画和最终可见区域仍需制作人更新后体验；这是真机未验边界，不是当前已证故障。

## 二、独立审核依据与当前状态

已完整读取并按当前原意独立判断：

- `dev/20261205-arrange-mobile-interaction-master.md`
- `AGENTS.md`
- `/root/.codex/skills/ue-design-principles/references/UE设计最高置顶原则与逐项优化验收.md`（SHA-256 `76e294d28e7291426908bf68a38a0b42dbb2c2deab546b4301b54180494227bc`）
- `/etc/grealm-development-principles.json`（其中权威来源 SHA-256 为 `47a20456d5192749942116769e9dc88cb29347242612749e5f62913d903a6707`）

制作人置顶成功标准经独立收口为：

1. A：详情子事项在长按成立后，拖动排序手势必须先于嵌套列表滚动取得控制；长按前正常滑动仍自然，且原有长按多选、左滑、点击、钉住、置顶和排序持久化不被破坏。
2. B：打开详情定位到最新子事项后，聚焦新增子事项输入框、键盘弹出及输入/viewport 变化期间，详情不得回到标题附注；正常手工滚动、关闭/重开键盘、详情切换、草稿与桌面路径保持。

任务发出时说明的公开记录点为 `5806918`。审核时本地与 GitHub `master` 已继续到 `f84dbbc5b829e2728dc8cf80a9ee7902f36b04c2`；`5806918..f84dbbc` 只改同一主控台账文档，没有修改 `src/`、`tests/`、`styles.css`、版本文件或发布资产。审核开始前及聚焦测试后工作树均为干净状态；本报告是审核者唯一写入。

## 三、A：详情子事项长按拖动

### 真实调用链

1. 详情子事项继续复用 `ArrangeView.rowGesture()`，没有另建排序系统。
2. `touchstart` 保留被动监听；380ms 内移动超过 8px 会取消长按候选，因此长按前的正常列表滑动仍由原生滚动处理。
3. 长按成立后，当前子项进入既有多选预览；本轮新增的 `canDrag()` 复用原拖动资格（非忙碌、非既有多选、非钉住、非完成、非每日目标）。
4. 长按已成立且行可拖时，后续第一下 `touchmove` 立即 `preventDefault()`；4px 微移不会建立拖动预览，超过原 8px 阈值才切换为拖动，因此修复了“第一下移动先被详情滚动抢走”，同时保留原阈值。
5. 放下仍调用 `ArrangeStore.moveChild()`，写入父项 `childOrders` 并沿原 `saveState('move_child', ...)` 持久化；没有新增并行状态或替代持久化。

关键实现位置：`src/arrangeView.ts:1596`、`src/arrangeView.ts:1612`、`src/arrangeView.ts:1633`、`src/arrangeView.ts:1652`、`src/arrangeView.ts:1710`、`src/arrangeView.ts:1719`；持久化位置：`src/arrangeStore.ts:1114`。

### 核心标准判断

**通过。** 修复发生在最窄且正确的手势阶段：只在长按已经成立后接管该次触摸，不全局禁滚，不改变拖动阈值、落点、自动边缘滚动或 Store 语义。钉住/完成行继续不能拖；按钮并非手势起点，钉住、置顶等操作入口未被改写。A 提交对产品源码仅涉及这一手势分支。

### 聚焦测试是否能揭穿半实现

**能。** `tests/arrangeListInteraction.test.ts:160-206` 在生产 `ArrangeView` 和真实 `ArrangeStore` 路径上同时断言：

- 长按前移动不被阻止，仍可原生滚动；
- 原地长按松手仍进入多选；
- 左滑仍触发原设置动作；
- 详情子项长按后的 4px 微移已经被接管，但仍不产生拖动预览；
- 超过阈值后才产生拖动预览；
- 放下后子项顺序改变；
- 新建 Store 重新加载后顺序仍保持。

因此，只加 `preventDefault()` 却破坏正常滚动、只显示拖动预览却没有真实放下、或只改内存顺序未持久化，均无法通过该用例。本审核重新运行：`1/1 PASS`。

## 四、B：手机输入子事项时保持最新区域

### 真实调用链

1. 打开新详情面板时，`refreshPanes()` 只对本次新建的 pane 调用 `revealLatestChild()`；后者在存在子项时将真实 `.gvkit-arrange-detail-scroll` 定位到底部。位置：`src/arrangeView.ts:195-197`、`src/arrangeView.ts:2083-2108`。
2. 聚焦底部新增事项输入框后，`focus`、`focusin`、VisualViewport `resize/scroll` 和宿主 ResizeObserver 均进入同一个 `fit()`；该链继续计算键盘可见区、padding 补偿和详情临时全高展开。位置：`src/arrangeView.ts:790-827`。
3. B 提交只删除了首次进入 `gvkit-arrange-composer-keyboard` 时把当前详情 `scrollTop` 强制设为 `0` 的旧分支。它没有新增滚动锁，没有修改 `revealLatestChild()`、viewport 补偿、详情切换、草稿保存、手工滚动或桌面路径。

### 核心标准判断

**通过。** 已证根因与制作人描述严格对应：最新子事项定位先成功，随后键盘适配链把同一滚动容器回到顶部。删除该错误副作用后，焦点、输入及 viewport 变化不再主动重置详情位置；键盘展开和输入反馈链仍保留。以轻用户视角，操作焦点继续停留在正在新增子事项的区域，没有新增文字、控件或信息成本，符合当前 UE 意图。

### 聚焦测试是否能揭穿半实现

**对本轮回顶故障能；对既有“首次打开即定位最新”前置行为存在一项非阻断覆盖缺口。**

`tests/arrangeViewport.test.ts:198-227` 运行生产视图并覆盖：详情编辑焦点、composer 聚焦、输入事件、VisualViewport 改变、关闭/重开键盘、手工滚动位置、临时详情展开与原面板尺寸恢复。本审核重新运行：`2/2 PASS`。保留旧强制回顶分支、只在第一次 focus 保留但 viewport resize 又回顶、或重开键盘重置手工位置，均会触发断言失败。

该用例在 B 场景中以 `scrollTop = 240` 模拟“打开详情已经定位最新子事项”，没有在同一用例里创建真实子项并断言 `revealLatestChild()` 的首次定位。因此，若有人另行删除既有首次定位逻辑，B 用例本身不能单独揭穿；当前版本的真实调用链仍明确存在该逻辑，B 提交及后续台账提交均未触碰它，所以这是一项可选测试增强，不是已证产品问题，也不构成 NEEDS_FIX。

## 五、范围外正确交互与直接影响

从 0.7.36 基线 `53d50de` 到 0.7.38 功能提交，产品相关差异仅为：

- `src/arrangeView.ts`：13 行差异（A 手势接管；B 删除错误回顶）；
- A/B 两个聚焦测试；
- `package.json`、`package-lock.json`、`manifest.json` 版本升级到 0.7.38；
- `styles.css` 无变化。

审核未发现以下直接破坏：

- A 长按前自然滚动、原地长按多选、左滑与桌面拖动均由同一聚焦用例继续通过；点击/钉住/置顶入口未被差异改写。
- A 放下仍走原 `moveChild()` 与现有 `childOrders`，没有改变排序数据模型。
- B 保留正常手工滚动，关闭/重开键盘不重置位置；草稿输入处理、viewport 补偿、详情切换和桌面分支未被差异改写。
- `64e67eb..f84dbbc` 没有任何产品文件变化，因此最终公开 master 没有在 Release 后覆盖 A/B 行为。

## 六、0.7.38 发布与匿名资产证据

2026-12-05 审核时独立只读核验结果：

- 仓库 `guozeus/gvkit`：`public`，默认分支 `master`。
- 当前 Latest Release：`0.7.38`，Release ID `470154548`，`draft=false`，`prerelease=false`。
- Release `target_commitish`：`64e67ebb421c79112f57b87663cfa67af5be34ab`。
- annotated tag object：`d71440859aaaf483ed5274fd083e11ce55679967`，解引用到同一 B 功能提交 `64e67ebb...`。
- Release 页面：<https://github.com/guozeus/gvkit/releases/tag/0.7.38>
- GitHub 当前公开 `master`：`f84dbbc5b829e2728dc8cf80a9ee7902f36b04c2`；tag 后只有台账提交，产品文件与 tag 一致。

匿名下载与本地真实生产资产比对：

| 资产 | HTTP | 字节数 | SHA-256 | 结果 |
| --- | ---: | ---: | --- | --- |
| `main.js` | 200 | 605277 | `0b3a707b38a022b2a05e9d98550940b6c861c8393224fc1929acefcf88e5272a` | 与本地生产资产逐字一致 |
| `manifest.json` | 200 | 277 | `f3e1cf9de0c5e11eaf23608e0bb1df0c02f0c5f30ac3f2aed5daa55d81833c9c` | 与本地生产资产逐字一致 |
| `styles.css` | 200 | 52223 | `e7d8e394f8f55cacbfd7d0a788309b64c6aa785707c9d276c720d027a1244d5c` | 与本地生产资产逐字一致 |

`manifest.json` 与 `package.json` 均为 `0.7.38`。GitHub API 返回的资产名称、size、digest 与匿名下载实测完全相同。发布证据自洽。

## 七、验证命令与等级

本审核实际运行：

```text
node --experimental-strip-types --test tests/arrangeListInteraction.test.ts  # PASS 1/1
node --experimental-strip-types --test tests/arrangeViewport.test.ts         # PASS 2/2
npx tsc --noEmit --skipLibCheck                                              # PASS
```

验证等级：

- `static`：制作人原意、提交差异、生产调用链、直接影响、tag/master 关系；
- `focused_simulation`：真实生产 `ArrangeView` 打包后的 DOM/触摸/键盘/VisualViewport 事件链，以及 A 的真实 Store 持久化与重载；
- `production_build_readback`：现存本地 0.7.38 三生产资产的 size/SHA-256；
- `production_readonly`：公开 GitHub 仓库、Latest Release、tag 解引用与三资产匿名 HTTP 200/逐字节校验；
- `device_unverified`：真实 iPhone、Obsidian 宿主手势仲裁、系统键盘动画及 BRAT 更新后体验未验。

## 八、阻断问题

无。

## 九、非阻断观察

1. B 聚焦用例可在后续有真实需要时，把“创建多个真实子项 → 打开详情自动定位最新 → 再聚焦输入并经历延迟键盘/viewport 变化”串成同一条端到端 DOM 用例；当前静态调用链和本轮测试已足以支持本次发布，不应为此阻断。
2. happy-dom 能验证事件顺序、`preventDefault`、滚动状态与 Store 结果，但不能证明 iOS WebView/Obsidian 的物理手势手感；应由制作人真机体验决定是否需要下一轮调参，不把这一自然边界误报为缺陷。

## 十、最终判定

**PASS**：A/B 核心成功标准已实现，相关聚焦测试对本轮故障具有有效反例能力，未发现范围外正确交互被直接破坏；0.7.38 Release 与匿名资产证据自洽。可交制作人通过 BRAT 更新并进行真机体验。
