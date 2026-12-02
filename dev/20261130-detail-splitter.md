# GVKit 桌面双详情分割线拖动

事项：`01a22a76-f48a-75e2-8111-b7a4e3cf7bd9`

## 当前意图

电脑版右侧父事项详情与当前事项详情之间增加可抓取的水平分隔线，拖动时实时分配上下区域高度；两区保持合理最小高度。保留两个独立详情组件、编辑器、保存与滚动行为；关闭父详情时不出现分隔线或空白，手机单详情完全不受影响。

## 实施边界

- 优先复用项目现有列表/详情分割线拖动模式，不造通用布局系统。
- 若现有 view state 能直接保存比例则最小复用；否则本轮只实现当前会话可用，不新造设置项或持久化体系。
- 分隔线只提供必要抓取区域、平台惯例光标/触摸反馈和拖动中可感状态，不新增说明文字或常驻提示。
- 只运行 TypeScript 检查、`git diff --check` 和生产构建；不运行测试套件、浏览器 QA 或大规模回归。

## 状态

- 2026-11-30：0.7.21 基线已公开发布并读回；本事项开始实施。

## 0.7.22 正式发行

- 独立代码审核 R1 的两项实质问题已由原实现者 F1 定向修正，同一审核者 R2 复核 PASS。
- `npm run build` 通过；项目级提交 `ad43e58d9ff53e8903c48a4d88f48c8f8e0771c7`，公开 `master`、标签 `0.7.22` 与 Release 目标提交一致。
- 正式 Release：<https://github.com/guozeus/gvkit/releases/tag/0.7.22>，`draft=false`、`prerelease=false`，仅含 `main.js`、`manifest.json`、`styles.css`。
- 三件资产匿名下载成功并与本次生产构建逐字节一致：`main.js` SHA-256 `0fce7e2a7cf25fb5f14a46b90c3f2c5986beaa64dff0ecfdf78ad2f40e8673f0`；`manifest.json` `559cdc25aa884e43181ed27f988768545f39aa25d6317a52e7f994973966991c`；`styles.css` `d5b1975b31e642bdb313784dd2e84f8d4da4ebd7a574a20cdf02fb2a93264be7`。
- 验证等级：`static + independent_code_review + production_build + public_release_readback`。桌面真实拖动手感、最小高度和窗口缩放体验仍需制作人通过 BRAT 更新后在实际设备确认；提交与发布不等于验收。

## 2026-11-30 实施结果（R1）

### 改动文件

- `src/arrangeView.ts`
- `styles.css`

### 实现

- 桌面双详情容器新增一个语义为水平 `separator` 的分隔器，父详情始终位于分隔器上方、当前事项详情位于下方；仍沿用原有两个独立 `DetailPane`，未改编辑器、保存、滚动或身份切换逻辑。
- 分隔器复用既有列表/详情宽度分隔器的 pointer capture、统一取消入口与拖动状态模式；拖动时实时更新父详情所占比例，当前视图会话内切换事项后仍沿用该比例。
- 上下两区的拖动下限均为 144px；可用高度不足 288px 时自动降为各占一半，避免其中一侧被拖没。
- 抓取区高 7px，中线常态使用宿主边框色，悬停及拖动中加粗为强调色；支持桌面指针/触控并使用 `row-resize` 与 `touch-action: none`，未新增说明文字。
- 分隔器仅在非移动端且 `has-parent-pane` 时占据布局；关闭父详情、进入单详情或手机端时不显示也不留空白。手机原有顶部面板抓取手势保持不变。
- 当前 `ArrangeView` 没有可直接复用的布局比例 view state/设置字段，因此未新增设置项或持久化体系；比例只保留到本视图实例结束。

### 检查与边界

- `npx tsc --noEmit --skipLibCheck`：PASS（exit 0）。
- `git diff --check`：PASS（exit 0）。
- 最终业务源码差异仅包含本项所需的 `src/arrangeView.ts` 与 `styles.css`。
- 未运行测试套件、浏览器 QA、大规模回归或生产构建；未修改版本、Git、Release、Vault 或其它开发记录。
- 验证等级：`code_static`。已通过代码路径核对与 TypeScript/差异格式检查；`physical_device_user` 未验证，实际桌面拖动手感、不同桌面窗口高度下的视觉与触控体验仍需制作人真机体验。

## 2026-11-30 独立代码审核（R1）

任务标记：`GVKIT_DETAIL_SPLITTER_CODE_REVIEW_20261130_R1`

### 裁决

**NEEDS_CORRECTION**。

主体实现方向正确，候选业务差异严格只有 `src/arrangeView.ts` 与 `styles.css`，也没有改动两个 `DetailPane` 各自的编辑器、保存、滚动或事项身份逻辑；但“两区保持合理最小高度”的当前实现只在拖动事件发生后生效，并非布局不变量。另有一个仅在双详情身份于拖动中失效时出现的收尾缺口。两项均可在现有实现内小幅修正，无需增加设置、持久化或通用布局系统。

### 必须修正

1. **144px 双侧下限没有覆盖初始布局、窗口缩放和双详情恢复。** `styles.css:224-226` 仍允许 pane 的 `min-height: 0`，父 pane 默认直接取 38%；`src/arrangeView.ts:1745-1756` 只在 `pointerdown` 时取一次尺寸，并且只在后续 `pointermove` 中执行 144px/半高夹取。因此在可用高度约 300px 时，即使双侧 144px 都放得下，初始父区仍只有约 114px；用户先拖到极端比例后缩短窗口，或从单详情恢复双详情，也会继续沿用未经重新夹取的比例。可用高度不足 288px 时，代码也不会“自动”各占一半，除非用户再次按下并移动分隔线。这直接不满足当前意图，也与 R1 实施记录所述行为不一致。
   - 最小修正：把现有 144px/不足 288px 时均分的计算收敛为一个仅服务本分隔器的小函数，在双详情首次/恢复显示及详情容器高度变化时重新应用；拖动仍实时调用同一计算。高度足够时两区各不小于 144px，高度不足时两区平分实际可用高度。保留当前会话内比例即可，不新增配置或持久化。
2. **双详情在拖动过程中变为单详情或换掉 pane 时，没有结束已失效的高度拖动。** `onClose()` 与热更新捕获路径会调用 `cancelResize`，正常 `pointerup`、`pointercancel`、`lostpointercapture`、窗口 blur 也清理正确；但 `refreshPanes()` 在 `src/arrangeView.ts:2018-2038` 可直接销毁父/当前 pane、移除 `has-parent-pane` 或隐藏详情，而未先结束当前 resize。此时旧闭包会继续持有旧几何并可写 `--gvkit-arrange-parent-height`，`is-resizing` 也要等后续 pointer 终止才清除。
   - 最小修正：当 `refreshPanes()` 将替换/销毁任一相关 pane，或将双详情变为单详情/隐藏详情时，先结束当前 resize；不要改变正常双详情切换后沿用会话内比例的行为。

### 已核对通过的证据

- 基线确认为 `master/0.7.21`、`HEAD = 1b3ec4dd20fe5070066087dd780efdb46d5edeaf`；该基线之上的 tracked 业务差异仅为 `src/arrangeView.ts`（+41/-1）和 `styles.css`（+6/-1）。
- DOM 顺序成立：桌面有父项时，父 `DetailPane` 插到 splitter 之前，当前 `DetailPane` 继续追加在 splitter 之后；关闭父详情后 splitter 仍留在固定宿主位置但不占布局。
- 两个 pane 继续是独立 `DetailPane` 实例；候选没有改动各自的 editor、保存 Promise、scroll、observer、事项 ID 或切换前保存逻辑。0.7.21 子事项行与交互代码也未被本项差异触碰。
- splitter 只在非移动端且 `.has-parent-pane` 时显示；`Platform.isMobileApp` 同时阻止手势，手机父 pane 仍不创建，原移动端顶部 panel grip 路径未改。单详情无 splitter 空白。
- pointer capture 的常规收尾完整：`pointerup`、`pointercancel`、`lostpointercapture`、window blur 都移除监听、清理高亮并按需 release capture；关闭视图和热更新捕获也会调用现有取消入口。
- 分隔器没有新增可见说明文字或设置项；7px 抓取带、`row-resize`、`touch-action: none`、悬停/拖动强调色及 separator 语义均符合本项最小反馈方向。实际抓取手感仍属真机边界。
- `npx tsc --noEmit --skipLibCheck`：PASS（exit 0）。
- `git diff --check`：PASS（exit 0）。

### 未验证边界

- 按任务约束未运行测试套件、浏览器 QA 或生产构建；本审核为 `code_static`，不能替代 `physical_device_user`。
- 桌面实际鼠标/触控抓取手感、宿主主题下中线对比度、极矮真实窗口中的视觉结果，需在上述两项修正通过静态复核后由制作人真机体验。

## 2026-11-30 审核修正（F1）

任务标记：`GVKIT_DETAIL_SPLITTER_IMPLEMENTATION_20261130_F1`

### 修正

- 新增仅属于本视图实例的 `detailPaneRatio`，默认值保持 38%；拖动更新该会话比例，不增加设置项、view state 或其它持久化。
- 将双侧高度约束收敛到 `applyDetailPaneRatio()`：桌面双详情可用高度不少于 288px 时，按会话比例分配并把上下两区分别夹在至少 144px；不足 288px 时两区自动各占实际可用高度的一半。
- 详情容器使用一个局部 `ResizeObserver` 重新应用同一约束，覆盖窗口/容器高度变化；`refreshPanes()` 在完成 DOM 与显示状态切换后立即重算，覆盖初始 38% 布局及单详情恢复双详情。观察器只观察容器自身尺寸，断开生命周期随视图注册清理。
- `refreshPanes()` 在即将替换当前/父 pane、双详情变单详情、当前事项消失或详情进入隐藏状态时，先调用既有 `cancelResize`；由原收尾函数释放 pointer capture、移除 move/up/cancel/lostcapture/blur 监听、清除 `is-resizing` 并清空取消入口，旧几何不再继续写布局。
- R1 已通过的双 `DetailPane`、分隔器抓取反馈、单详情/手机隐藏行为及子事项交互均未改动；业务源码差异仍只涉及 `src/arrangeView.ts` 与 `styles.css`。

### 检查与边界

- `npx tsc --noEmit --skipLibCheck`：PASS（exit 0）。
- `git diff --check`：PASS（exit 0）。
- 未运行测试套件、浏览器 QA、生产构建；未执行 Git、版本、Release 或 Vault 写入。
- 验证等级仍为 `code_static`；`physical_device_user` 未验证，桌面实际拖动手感、容器缩放视觉连续性与真实极矮窗口表现仍需制作人体验。

## 2026-11-30 独立代码复核（R2）

任务标记：`GVKIT_DETAIL_SPLITTER_CODE_REVIEW_20261130_R2`

### 裁决

**PASS**。

本轮严格只复核 R1 的两项缺口。F1 已将两项补齐，未发现新的实质问题，也未使 R1 已通过项回归。

### 两项修正确认

1. **ratio clamp 与尺寸变化闭环通过。** `detailPaneRatio` 只保存当前视图实例内的期望比例；`applyDetailPaneRatio()` 以详情容器实际高度扣除 desktop grip 与 7px splitter 后的可用高度为唯一基准。可用高度 `>= 288px` 时，父区高度夹在 `[144px, available - 144px]`，所以父区和当前区都至少 144px；`< 288px` 时 `minimum = available / 2`，上下界重合，因此自动严格对半。最终写入的是父 pane 的像素 flex-basis，当前 pane 继续占剩余可用空间，不留下百分比换算偏差。
   - `refreshPanes()` 在完成 pane DOM、`has-parent-pane` 和 `hidden` 状态后同步调用，覆盖初始 38%、单详情恢复双详情及事项身份切换。
   - 局部 `ResizeObserver` 只观察固定于 area 的详情容器尺寸，回调只写其子 pane 的 flex-basis，不改变被观察容器自身尺寸；静态路径不存在自触发尺寸反馈循环。容器缩小时重新夹取，放大时仍按未被夹取覆盖的 `detailPaneRatio` 重算，不会沿用陈旧像素高度。单详情期间遗留 CSS 变量不参与布局，恢复双详情时立即被新几何覆盖。
2. **失效拖动取消闭环通过。** `refreshPanes()` 在销毁或替换任一 pane、父 pane 退出形成双→单、当前事项消失，或该刷新将详情隐藏之前调用现有 `cancelResize`；调用位置早于 pane destroy、class/hidden 切换。高度拖动的统一 `end` 会移除 `pointermove`、`pointerup`、`pointercancel`、`lostpointercapture`、window blur 监听，清除 `is-resizing`，按需 release pointer capture，并清空 `cancelResize`。相同 current/parent 身份且保持显示的正常刷新不会命中取消条件，常规拖动不被破坏；原有 pointerup/cancel/lostcapture/blur、视图关闭和热更新取消路径保持有效。

### 回归与静态证据

- `HEAD` 仍为 `1b3ec4dd20fe5070066087dd780efdb46d5edeaf`；候选 tracked 业务差异仍只有 `src/arrangeView.ts` 与 `styles.css`。
- DOM 仍为父 `DetailPane` → splitter → 当前 `DetailPane`；两个 pane 的编辑器、保存、滚动、observer 与事项身份逻辑未改。
- 单详情不显示 splitter、手机仍不创建父 pane且手势入口受 `Platform.isMobileApp` 阻断；0.7.21 子事项交互代码未被本项触碰。
- 无新增说明文字、设置或持久化体系；7px 抓取区、`row-resize`、`touch-action: none` 及悬停/拖动强调反馈保持不变。
- `npx tsc --noEmit --skipLibCheck`：PASS（exit 0）。
- `git diff --check`：PASS（exit 0）。

### 未验证边界

- 按约束未运行测试套件、浏览器 QA 或生产构建；裁决等级为 `code_static`，不能替代 `physical_device_user`。
- 实际桌面鼠标/触控手感、主题对比度、容器连续缩放视觉与极矮真实窗口效果仍待制作人真机体验。
