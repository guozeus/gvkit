# gvkit

## 0.7.102 选择执行会话

在已有事项的交办按钮上按住 1 秒，可按项目选择执行会话、粘贴会话链接或解除关联。松手不会交办。短按仍直接交办或取消。列表左侧的粉色机器人仍用于勾选完成。

选择只影响后续交办，进行中的工作照常继续。打开选择器不会建立讨论群。事项讨论保留主控、承办信息和原有讨论记录。

## 0.7.100 文件讨论与点名

从文件标题栏的讨论气泡进入。新群与事项讨论共用默认讨论者，可在 GVKit 设置或快捷设置中修改。输入 @ 并选择编号后，本轮只请该席回答，发言仍对群内可见。移除点名可恢复群发。

发送时使用已保存的文件名和正文。Markdown 跳过属性区，PDF 使用本机提取的文字，未读取的范围随消息说明。普通文件不会交办或改写原件。仅已打开讨论的文件需要身份映射，随个人库同步。文件移动请使用 Obsidian，等同步完成后再跨设备接续。

## 0.7.69 自御事项跨端编辑

事项详情在编辑器聚焦时也接收同步更新。标题和附注中互不重叠的修改自动合并。遇到冲突，原件保留同步内容，可在发生冲突的设备上点「查看两版」取回两份原文。冲突副本仅存在本机，不参与发布。

## 0.7.68 自御安排独立发布

发布到钉钉表格和发布到外置信息库都无需设置协作板发布 Key。粘贴钉钉表格链接，点「确定」后按名称选择页签。页签列表与核对结果经自御私有库同步，窗口会分别提示设置保存和实际核对结果。

## 0.7.29 事项映射附注列表

映射文档中每条非空附注行显示为所属事项下的无序列表项，不再使用引用样式。原始事项和附注内容不变。

## 0.7.28 事项映射文档阅读排版

映射文档改为正常的连续阅读排版：根事项使用六级标题，子事项使用嵌套无序列表，各事项附注以缩进段落显示。附注原有的段落、列表、表格、链接和代码格式保留；事项完成状态仍使用现有蓝色底板。

BRAT 更新至 **0.7.28** 并重载插件，检查已发布的映射文档是否自动更新为新排版。

## 2026-11-11 宙游文档中心单向同步（源码候选，尚未发布）

- GVKit 设置 → 宙游文档中心：填写正式同步接口地址，沿用设备已有个人令牌。先点击“验证旧令牌”进行只读项目清单检查，确认目标项目可访问；401 先核对地址/令牌/账号资格，403 或缺项目先核对权限。不要因初次报错直接重新生成令牌。
- 只使用专用测试笔记，在“发布 → 同步到宙游文档中心”实际验证首次建档、编辑更新和独立读回；真实服务单篇联调通过之前不发布新版、不开启自动同步。
- “编辑后自动同步”默认关闭；启用后只响应后续创建、编辑、改名事件，约 2 秒合并操作。不在初始化时批量补发旧笔记，删除本地笔记也不删除网页文档。
- read_current → sync_smart → 独立 read_current：保留来源 ID、原文档 ID、记录版本；正文 LF、SHA256 sourceRevision，JSON 全包不超过 2MB。常规 sync_smart 不传 productId / productVersionIds / 作者；currentVersionNo 不是记录版本。
- 发送前持久保存完整请求及 operationId；网络中断后只按原操作重试；409、版本变化或读回内容不一致时暂停该笔记，保留本地和远端内容及待确认操作。升级保留历史令牌、绑定和旧操作；缺完整请求的旧操作不得自动猜测补发。
- 协作板、自御安排等无关功能不变。


## 0.6.59 奖励展示与目标行对齐

顶部显示当天“x点奖励 · 成就名”，利用剩余空间展示原日周期进度；五周期进度条统一连续显示，并共享右侧文字列以保持轨道齐平。每日目标的日期和更换图标与普通行对齐，保留独立点击与原目标操作。奖励计算、周期阈值和其它业务规则不变。

BRAT 更新至 **0.6.59** 并重载体验。桌面附注颜色标记在隔离主窗口及弹窗未复现，本版未改标色代码；原触发设备仍需按原操作复验。

## 0.6.58 广播概率

置顶提醒默认在空闲且有内容时，以10%概率自动播报；在快捷设置或安排界面设置的「置顶提醒 Tips」里调整「自动播报概率（%）」，随原Vault配置保存同步。0%从不自动播报，100%每次符合条件的操作都播报；手动点击广播仍可展开全部。点击、内容输入、选择变更各按一次实际操作计数，同一事件经过多个界面监听只算一次，拖动按一整个手势计数；播放中不重新抽签或重启。是否播报与每轮横移/上浮样式独立随机，原3秒间隔、45像素/秒及两色配置保持。

## 0.6.57 每日目标行突出显示

当天特产基础产出目标使用淡紫底板，右端循环箭头替代“更换”文字与该行置顶按钮；保留原目标选择、取消、更换和金字庆祝，普通事项置顶及钉住位置不变。

## 0.6.56 紧凑点数入口与附注间距

“今天达成”靠左，今天奖励点改为其右侧的圆角点数按钮，点击展开或收起原五周期成就面板；隐藏独立筛选图标，今天达成仍按原方式筛选。附注编辑时标题保持贴近详情工具栏，保留键盘可用空间、光标跟随与草稿保存。

## 0.6.55 置顶提醒核查

桌面与手机均可在「GVKit 快捷设置」或自御「安排界面设置」编辑置顶提醒，保存于当前 Vault 的 `settings/gvkit/arrange.md`。空闲栏保持空白，有提醒时操作才启动一轮。每轮仍独立随机，可能连续同样式；修正上浮首尾动画，使只有一条提醒时也完整上浮入场、停留、离场，长文仍完整经过。


A lightweight Obsidian toolkit focused on fast, native-feeling editing actions.

## 0.6.53 奖励点与五周期成就

事项默认奖励1点；详情直接点1/2/3/5/8，再点当前值设为0。真实完成自动得分；0点安静完成。已完成事项主动改分修正本次实发值，计入原完成周期；撤销完成撤回对应奖励。启用前的旧完成不补发。

顶部今日点数按钮可展开日、周、月、年、永久五行成就；前四周期可浏览历史和完整10档，永久等级无限、40档后每档新增120点。完成时真实点数在勾选处向上浮动2.4秒，多周期升级合并庆祝且不阻断操作。音效配置新增轻快确认（付款成功感）、星光、暖木和绽放，保留原音效选择。

数据随原事项Markdown和Vault配置持久化，保留每日特产基础目标及原“今天达成”统计。BRAT更新至 **0.6.53** 并重载；实体手机声音、触感与真实跨设备同步待制作人体验。

## 0.6.52 每日特产基础产出目标

事项列表顶部保留每日目标位：点击红色斜体提示，从现有事项选择今天的特产基础产出目标。选择后仍是原事项，日期自动设为当天，可正常查看、编辑、完成或撤销，并可在右侧更换；取消选择保留原目标。当天完成后显示金色庆祝文字。

目标及日期沿原 Markdown/GVID 和 Vault 配置保存。跨日后目标位清空，昨日未完成的普通目标回到列表首位。开发工程下的各级事项仍在默认列表和目标选择器中隐藏，可通过搜索找到。原事项的完成状态、上级关系和钉住属性保持不变，其它事项相对顺序不变。

## 0.6.51 置顶提醒样式

广播区空闲时留白、默认白底，不再显示固定标签或右侧折线；播放结束后恢复空白。收紧顶部冗余留白并在上下留出间距。提醒出现时默认金字紫底，文字色和底板色可在原快捷设置／安排界面设置中选择，随 Vault 配置保存同步。原展开收起、两种动画与触发规则，以及0.6.50详情今日筛选和跨窗工具条保持。

BRAT 更新至 **0.6.51** 并重载后体验。桌面和手机尺寸渲染已验证，实体手机视觉效果仍待制作人验收。

## 0.6.50 详情返回与桌面样式工具条

手机详情实际高度超过当前可视屏幕的80%时，点击“今天达成”先保存并关闭详情，再执行原有今日筛选切换；80%及以下保持原行为，保存出错时保留编辑草稿。Tips与键盘空间保持。

修复 Obsidian 独立窗口选中文字时格式工具条仍留在主窗口的问题。工具条随活动编辑器所属窗口显示，保留粗体、文字色、背景色、选择复制与源码／实时预览模式，不增加轮询。BRAT 更新至 **0.6.50** 并重载；实体手机与制作人设备体验待验收。

## 0.6.49 置顶提醒 Tips 广播

自御顶部“今天达成”下新增常驻一行提醒，详情全屏时仍可见。点击展开全部提醒，再点收起；在 GVKit 快捷设置或安排界面设置中每行填写一条，并调整横向速度（默认45像素/秒）和上浮间隔（默认3秒）。沿用 `settings/gvkit/arrange.md` 随 Vault 同步。

点击、输入或实际拖动等操作在空闲时启动一轮，随机横向滚动或逐条上浮，播放中不会重启或叠加。长文字完整经过后再切换，无内容时不播放。BRAT 更新至 **0.6.49** 并重载；桌面与手机尺寸模拟已验证，实体手机体验待制作人验收。

## 0.6.48 独立窗口标色修复

修复 Obsidian 弹出窗口中附注失去焦点、点击底部输入框或按住空白时出现 `~={gv-blue}` 等标记的问题。预览按文本节点所属窗口处理，保留颜色、Markdown、选择复制及链接；0.6.47 手机键盘空间行为保持。BRAT 更新至 **0.6.48** 并重载后体验。

## 0.6.47 详情标色与手机键盘空间

详情附注的跨行标色在就地编辑、空白点击及切换到底部输入框时保持隐藏语法和颜色；保留原始 Markdown、选择、复制及链接。手机底部输入框聚焦且键盘弹起时，详情临时使用键盘上方可用空间，尽量同时显示完整标题和至少三行附注；键盘收起后恢复原面板高度。

BRAT 更新至 **0.6.47** 并重载。已做开发机 Obsidian 与手机键盘几何模拟；制作人实体设备体验待验收。

## 0.6.46 AI已执行，待制作人验收

所有未完成事项均可在「事项更多」或原列表／详情快捷动作中标记、取消「AI已执行」，不限开发事项。沿用原图标与蓝色空勾选框，表示AI已执行、等待制作人验收；只有制作人亲自勾选才正式完成。

继续使用 `development_completed` 字段，已有蓝标和快捷配置原样保留，无需迁移。AI登记只设置该字段，不填写 `completed_at`、不移动到已完成。BRAT更新至 **0.6.46** 并重载后体验。

## 0.6.45 朗读音高与紧凑快捷配置

顶栏齿轮内可调整音色、语速和音高。音高范围 0～2，默认 1；与音色、语速一起自动保存，下次朗读生效，旧设置继续使用默认音高。音色占两字宽度，原生选项显示完整名称；语速和音高拖动时在上方显示名称及即时数值，松手后数值回到滑条内。真实设备的声音效果仍待制作人验收。

## 0.6.43 朗读嵌入正文与紧凑设置

顶栏齿轮位于操作区最右侧，保留官方三点菜单与发布、朗读按钮。音色和语速并排显示，音色列表仅包含自动默认及设备提供的 zh 族声音；此前保存的其他语言声音不会被静默改写。

朗读支持 `![[日记#^block-id]]` 原生块嵌入，按当前文档顺序混排手写正文、嵌入正文和重复引用。只预读当前打开文档引用的文件，来源重新索引后下次朗读自动使用新内容，不修改原文。引用缺失会提示并读出缺失提示；极早点击、嵌入尚未载入时会提示稍后重试，绝不朗读引用路径或块 ID。正文就绪后仍在点击事件内同步启动系统语音。

BRAT 更新至 **0.6.43** 后重载。开发机测试不能证明 iPhone 实际出声、音色听感及触摸体验；这些仍待制作人真机验收。

## 0.6.40 顶部朗读快捷设置

Markdown 顶栏新增齿轮，直接调整设备实际提供的朗读音色和 0.5～2.0× 语速；自动保存，从下次朗读起生效。默认保持 0.6.39 朗读方式。声库稍晚返回会自动更新列表；已保存音色在当前设备不可用时暂用自动音色。不同设备提供的音色可能不同，选择不代表系统已完成实际出声。

移动端仅隐藏官方阅读／编辑模式按钮，三点菜单的官方“阅读视图／源码模式”和命令面板“切换阅读视图”保留；桌面模式按钮不变。自御设置仍在自御界面。

BRAT 更新 `guozeus/gvkit` 至 **0.6.40** 后重载插件。0.6.39 一键朗读已有制作人 iPhone 正向反馈；本版音色听感、语速、重载后保存与顶栏空间仍待真实 iPhone 验收。

## 0.6.39 iPhone 一键朗读当前文档

打开 Markdown 文档，点击标题栏的扬声器图标开始朗读，再点停止；切换文档或卸载插件也会停止。直接读取当前文档（包含尚未保存的编辑），略去属性和常见 Markdown 标记，按短段连续朗读，不修改原文。无需配置服务或 Key，使用设备提供的语音能力。

BRAT 更新 `guozeus/gvkit` 至 **0.6.39** 并重载插件。已完成自动化验证，**已发布待制作人真机体验**：iPhone 首次出声、中文可懂度、长文连续播放和停止效果尚需确认。第一版针对前台听读，锁屏或切到后台后的继续播放未验证。

## 0.6.37 自御安排（开发工程与主界面筛选）

- 事项操作增加“开发工程”，再次点击取消；使用独立 `development_project` 标记，与AI已执行待验收分开。未完成的工程标题显示紫色，保留正式完成的原有外观。
- 默认主列表隐藏工程全部层级后代；详情仍显示真实直接下级，搜索、今日及逾期入口可查找后代。只改变显示，不修改父子关系或全局顺序。
- 搜索左侧筛选图标可选择全部、无上级、无下级，与搜索、日期条件叠加；按完整事项中的真实父引用和直接下级判断，包含已完成下级。

BRAT 更新 `guozeus/gvkit` 至 **0.6.37** 后重载插件体验。

## 0.6.31 GVKit（宙游文档中心一键发布接口联调）

- 将实际一键发布动作调整为先读 `read_current`，仅在明确返回 `PRODUCER_DOCUMENT_NOT_FOUND` 且本地没有已有文档绑定时执行首次创建；后续创建/更新统一使用 `sync_smart`，并独立读回验证。
- 源 ID 优先使用笔记已有的稳定 GVID（UUID）；旧绑定原样保留。统一正文换行符为 LF，执行 2MB 请求上限。请求发出前保存操作 ID、原地址、动作和完整 payload；断连或回执不确定先核对原操作，不用新操作代替。当时版本的明确冲突处理采用最多三轮重读；此旧行为已被 2026-11-11 协议更新取代，新协议要求暂停并保留原操作。
- 对旧版遗留的、不具备完整请求的待确认操作，保留状态而不是自动清空或重新建档；如遇提示需先核对。
- 只修复宙游文档中心发布模块，未改协作板或自御安排。自动化本地模拟验证完成；真实服务首次发布/更新仍待设备实际联调。

在 BRAT 更新 `guozeus/gvkit` 到 **0.6.31** 并重载插件，先用独立测试笔记验证首次创建、修改更新、重复无变化和重启后绑定。

## 0.6.30 GVKit（完成反馈与多设备设置）

- 列表和详情勾选事项成功保存后，播放短促、轻柔的上扬音效；撤销完成、标记AI已执行、同步或写入出错均不播放。
- 支持 Vibration API 的设备会尝试一次 18ms 短震。没有此接口的平台（包括常见 iPhone WebView）、系统静音或禁止震动时不保证触觉效果；实际音量、音色和震感需真机体验。
- 安排界面配置继续统一保存在 `settings/gvkit/arrange.md`。同一 Vault 的同步需包含该文件和 `settings` 目录；文件到达另一设备后，已打开的安排界面自动刷新，重新打开也会读取。沿用已有 Vault 同步，不增加服务或另存一份设备配置。离线设备须等待原同步工具完成同步。

在 BRAT 更新 `guozeus/gvkit` 到 **0.6.30** 并重载插件。两项开发完成待制作人验收，实体设备的声音、触觉及实际跨设备同步仍需确认。

## 0.6.28 GVKit（自御安排快捷操作和复制）

- 点击详情左上日期可直接打开原日期操作菜单。
- 自御事项操作移除「打开 Markdown」，新增「复制标题」，可沿用列表／详情快捷操作配置。
- 有附注时，在内容末尾间隔一个字宽显示与附注同字号的复制图标，点击复制当前标题、空行及附注原文；普通附注编辑与链接操作保持。

在 BRAT 更新 `guozeus/gvkit` 到 **0.6.28** 并重新加载插件。本批四项开发完成后仍需制作人实机验收。

## 0.6.27 GVKit（宙游发布配置简化）

宙游文档中心配置只保留「地址＋保存」「Key＋保存」两行。地址支持 HTTP 和 HTTPS，点击保存后生效；Key 直接输入并保存到本设备机密存储。移除机密引用选择器、刷新状态和启停按钮，已有发布绑定保留。

在 BRAT 更新 `guozeus/gvkit` 到 **0.6.27** 并重新加载插件。设备上的实际内网连接与发布效果需实机确认。

## 0.6.24 GVKit（待验收状态与快捷添加）

- 在现有「事项更多」中点亮或取消「AI已执行」，也可按原有方式设为列表／详情快捷动作。待验收事项在列表和详情均显示蓝色空框，取消恢复普通空框；此状态不改变正式完成、日期、排序或奖励，仍由制作人亲自勾选验收。
- GPT/Codex 可在原事项 Markdown frontmatter 设置 `development_completed: true`，取消设为 `false` 或删除此字段。不要填写 `completed_at` 或移动文件；旧事项缺少新字段时默认为未标记。
- 桌面底部输入区按 Ctrl+Enter（保留 Cmd+Enter）与点击添加使用同一入口；忽略按住键的重复事件，提交期间不会重复添加。普通回车、中文输入与手机点击行为保留。

在 BRAT 更新 guozeus/gvkit 到 **0.6.24** 并重新加载插件。

## 0.6.23 GVKit（协作板发布身份简化）

发布到 GRealm 协作板时仅使用已验证的本人账号与文档现有 GVID 识别来源，不再要求生成/同步 Vault 命名空间，设置界面移除了相关技术参数。旧版发布的文档及项目授权由服务端兼容读取，用户不需要撤回或重新发布。每台设备仍各自配置发布 Key；自动同步仍限已经本地绑定的文档，尚需跨设备真机验收。前版自御安排、PC 文字格式条和宙游文档中心不变。

在 BRAT 更新 guozeus/gvkit 到 **0.6.23** 并重新加载插件。

## 0.6.22 GVKit（PC 端选中文本浮动格式条修复）

在 PC 版 Obsidian 中选中 Markdown 文本时，修复实时预览中编辑器选区状态暂时不同步导致格式条偶发不显示的问题；当底层选区暂时无法定位时允许回退至有效的编辑器内原生选区。编辑器滚动或窗口缩放后重新定位工具栏，不再直接隐藏。格式按钮、文档内容和移动端界面不变。

在 BRAT 更新 `guozeus/gvkit` 到 **0.6.22** 并重新加载插件，在普通段落、列表和待办项中选择文字实机复验。PC 实际效果以制作人验收为准。

## 0.6.21 GVKit（自御安排：左滑动作、到顶下拉、单项归档）

在 Obsidian 内随手记录、按父子关系组织，并按唯一扁平顺序从上往下执行。事项和顺序均保存在 Markdown，沿用当前 Vault 的同步。

1. 在 BRAT 更新 `guozeus/gvkit` 到 0.6.26，重新加载插件。新设备可用 BRAT 添加同一公开仓库，无需 GitHub Token。
2. 从侧边栏「自御安排」或命令面板「gvkit: 打开自御安排」进入。打开时不自动弹出键盘。
3. 使用已有的 `安排/待执行`、`安排/已完成`、`安排/历史`、`settings/gvkit` 目录。插件不会自动创建或改变一级、二级目录；新测试库须自行准备这四个目录。归档时自动创建历史下缺失的年／月目录。
4. 未选中时底部输入创建独立事项；点标题查看详情后，同一输入框连续创建其直接下级。收起详情恢复独立事项。完成框只完成本项，子项继续保留。
5. 长按事项标题调整全局顺序；钉住保护当前位置，新增、普通置顶和拖动均跳过钉住位置。钉住后置顶图标继续保留，主动点击时在现有钉住位置之间排到最前；钉住、取消钉住本身不移动事项。完成项退出后顺序自然接续。所有操作均可从详情右侧更多进入，其中两列勾选分别配置列表和详情快捷图标。设置日期表示最晚必须在那天完成，详情返回右侧显示同一日期，不会改变顺序。
6. 点「今天达成 x/y」在同一列表上方显示今日未完成必做，下方按完成时间从早到晚显示今日全部完成；再点恢复原列表和滚动位置。已完成保留勾选、无删除线，可直接撤销；界面设置可选淡蓝底板或蓝色文字。x 是今日全部完成数；y 是今日必做总数；红蓝金判断不变。顶部更多保留逾期检查、基础特产投入确认和设置。
7. 手机入口：在安排更多中「复制手机快捷入口」，在 iPhone 快捷指令添加「打开 URL」并粘贴，再添加到主屏幕。入口形式为 `obsidian://gvkit-arrange?vault=<编码后的库名>`，同一入口复用安排视图。
8. 顶部搜索支持关键词、「包含已完成」及日／周／月／年范围组合，左右箭头切换时段、可清除日期条件。待办按必做日期，完成项按实际完成日筛选；周为周一至周日。无关键词时打开「包含已完成」可浏览尚未归档的已完成事项并撤销完成；匹配片段浅紫高亮，关闭恢复之前筛选和滚动位置。选择上级时只用关键词，不受完成与日期条件影响。
9. 详情标题左侧可完成／撤销并继续编辑；标题直接按首次点击位置编辑，正文普通文本点击映射到原 Markdown 位置，链接仍可点击。复杂嵌入或渲染转换的文本可能只能定位到附近，需在实际手机验证。
10. 手机详情左右贴边，从整块顶部触摸带拖动；松手时剩余高度不大于关闭阈值（默认25%）则收起，达到全屏阈值（默认80%）则全屏，中间保持拖动高度。正文滚动到顶并松手后，再明确下拉可关闭；打开时已在顶部也可下拉。界面设置中的「详情到顶下拉关闭」默认开启，关闭它不影响顶部抓取带。关闭前保存编辑，文字编辑／选择、普通滚动、下级操作不触发正文下拉关闭。
11. 安排界面设置可调列表字号／行高／分隔线、拖动触摸带高度／横杠宽度、详情工具栏高度／上级字号，以及今天达成筛选选中蓝／紫／金强调色。设置即时生效并保存在原状态文件；强调色不改变成就红蓝金与 x/y 事实。列表小树形标记表示存在直接下级（包括未归档的已完成下级）；钉住竖条默认金色，可选紫色或蓝色。勾选框默认原尺寸的80%，列表与详情共用比例设置；右侧日期／图标前默认留2个列表字宽，可配置留白字宽。
12. 列表字号／行高、详情标题／正文／上级／日期字号恢复滑条调节与原设置顺序，旁边保留精确输入；输入超出当前滑条范围时自动扩展，支持小数和0，不设产品上限，也不按字号自动抬高行高。实际呈现取决于设备WebView。每项可恢复默认：列表17、行高44、详情18、正文16、上级13、日期12px。标题仅首行为完成框留位，续行顶头。列表与详情勾框、操作图标随各自标题字号缩放，列表／详情图标间距分别可调，默认4／8px，约为原间距的三分之一。
13. 今天和逾期待办在行尾操作图标左边显示「今天」「昨天」「上周日」等相对日期；今天蓝色、逾期红色，未来／无日期不显示，已完成过去日期不冒充逾期。列表和详情共用日期提示字号；“今天与日期提示颜色”提供鲜亮蓝（默认）、电光蓝、亮青蓝，逾期红色与顶部成就状态不变。列表快捷始终遵从勾选配置，滑动不会再单独展开某行全部图标；完整操作从详情更多进入。

14. 向左滑动事项标题／主体，松手后执行一个快捷操作，默认打开原日期菜单；在「安排界面设置 → 事项左滑操作」可更换或关闭。主列表与详情直接下级共用，常驻图标勾选独立保留，右滑不执行操作。
15. 在事项更多点「归档」，将这一项原 Markdown 移到 `安排/历史/YYYY/MM/`（按归档当天与统一时区）；同名目标不会覆盖。归档可独立勾选列表／详情常驻，两处默认均隐藏，也可设为左滑动作。归档退出当前列表、搜索、排序与上级候选，父项归档不会带走子项。归档不产生或删除完成记录：今天完成的 x 保留，当前必做 y 排除归档项，因此数字不一定等于可见行数。暂不提供历史查看或恢复界面，原 MD 仍保留在历史目录。

**数据格式**：新建事项使用 UUID v7 文件名与 `gvid`，属性含 `gvkit_arrange: true`、`title`、`parent`（直接上级 GVID 或 null）、`date`（YYYY-MM-DD 或 null）、`completed_at`（ISO 时间或 null）、`pinned`。正文仍为普通 Markdown，编辑不改变 GVID。全局顺序与设置位于 `settings/gvkit/arrange.md` 的 frontmatter：`gvkit_arrange_state: 1`、`order`、`achievedDays`、`timezone`、`fullscreenThreshold`、`rowActions`、`detailActions`、`swipeAction`、`pullDownClose`。只接管明确标记的新事项，不自动导入原有清单。外部编辑顺序时使用同一份 order，不另建局部顺序；多设备先完成现有同步再继续编辑。

**最少手机验收**：分别在 Obsidian 冷启动、后台、打开其他笔记时点主屏幕入口；创建父项和两个下级；核对键盘/语音输入时底部输入可见、切换详情不丢草稿；拖动半屏至全屏后返回；完成父项后下级仍在，重新进入后数据保持。电脑自动测试及窄屏模拟不能替代这些实机验收。

本轮没有重复、奖励点、后台提醒或批量多选；这些属于后续增量，继续保留既有可靠提醒。iPhone 快捷指令图标不支持 GVKit 实时设置数字角标，页面内可查看准确剩余必做数。本轮交互仍待真实 iPhone 验收，原有键盘布局保持。

## 协作板实时链接

- 在协作板网站「我的机器凭据」生成本人发布 Key（默认永不过期，可随时撤销），复制到 Obsidian → gvkit →「发布到协作板」→「发布 Key」并点「保存」。Key 只进入本机 Obsidian SecretStorage，不写入笔记或共享插件数据。不同设备使用同一个发布者账号与 Markdown GVID 找到原协作关系，不再生成或配置额外的 Vault 命名空间。
- 用超级管理员账号的发布 Key。打开「项目」或「安排」下的 Markdown，从「发布 → 协作板」发布实时链接。自御详情可从「事项更多 → 协作板」发布当前事项及下级。发布后在同一入口复制链接或撤回。普通成员默认无权查看，可在协作板管理页逐项授权。
- 协作板直接读取已同步的中心库原件。旧快照可在同一入口转为实时链接，原链接地址保留。发布前请确认文件已同步至中心库。

## 0.5.1 宙游文档发布试用

1. 在 BRAT 更新 `guozeus/gvkit`，重新加载插件。
2. 打开 Obsidian 设置 → gvkit → 宙游文档中心，在每台设备自行填写获授权的业务接口地址和个人凭据。
3. 打开一篇 Markdown，从顶部「发布」或 `··· → 发布` 选择「宙游文档中心」，选择获授权产品。
4. 「同步保存」只保存当前稿；修改后可再次同步。「发布业务版本」需填写说明，才新增业务版本。
5. 每次发送前确认源文件和产品；服务端返回并读回核对后才显示完成。可到产品管理系统文档中心检查正文和版本。

仅发送当前确认的单篇文档。研究所入口暂未接入。Key 使用 Obsidian 本机 SecretStorage，不写入同步设置；需支持该能力的 Obsidian 版本。网络结果未确认时保留原操作，避免重复发布。

本版完成生产代码与模拟接口链路验证；真实账号发布、电脑和 iPhone 操作需要本人设备试用确认。

## 0.4 block links

- `块链接` inserts `[[^^]]` and leaves the cursor inside the link so Obsidian's native vault-wide block suggestions can take over.
- `块引用` inserts `![[^^]]` the same way for embedded block references.
- Both are normal gvkit editor commands, so they can be added to Obsidian's native mobile editor toolbar.
- gvkit does not build a second block index or search UI; block discovery remains native Obsidian behavior.
- Mobile acceptance passed on 2026-09-08: both toolbar actions opened native block suggestions and produced the expected link/embed results.

## 0.2 file identity

- New target Markdown files receive a stable `gvid` in frontmatter using UUID v7.
- Automatic assignment is registered only after Obsidian workspace startup is ready, so Vault initialization never becomes an ID scan.
- The plugin settings page provides one manual `补齐缺失 ID` action for existing notes.
- The real template source directory `settings/模板/` is excluded so template content cannot copy a file identity into newly created notes.
- A batch of 10,000 or more missing IDs requires explicit confirmation; large writes yield between small batches instead of blocking the UI continuously.

## 0.1 formatting scope

The first version solves one daily-use problem: fast blue/purple text and background coloring on desktop and mobile.

### Desktop

1. Select text in a Markdown note.
2. A compact floating toolbar appears near the selection.
3. The floating toolbar groups common native operations: **粗体 / 斜体 / 删除线 / 行内代码 / 内部链接 / Markdown 链接**, **无序列表 / 有序列表 / 待办项**, followed by the original `蓝字`, `紫字`, `蓝底`, `紫底`. The toolbar scrolls horizontally when a note pane is narrow.
4. It resolves the editor's actual selection (including Live Preview checkbox items) instead of requiring a matching browser DOM selection. Bold and gvkit colors retain the text selection for consecutive clicks; link and list commands follow Obsidian's native selection behavior.

### Mobile

1. Add the gvkit formatting commands to Obsidian's native mobile editor toolbar once.
2. Select text in a Markdown note.
3. Tap the corresponding gvkit toolbar action. Tap the same active color again to remove only that color layer.

## Formatting model

Color is an independent formatting layer. Markdown bold, italic, links, and other inline formatting remain Markdown and can coexist with gvkit colors. Applying bold and then text/background color to the same selected text preserves native bold, including inside continuous Chinese sentences. Repeating a color action removes only that color layer.

Text color uses lightweight gvkit source markers that are hidden in Live Preview:

```md
~={gv-blue}blue text=~
~={gv-purple}purple text=~
```

Background color uses a separate gvkit layer as well, so it never falls back to Obsidian's default yellow highlight:

```md
~={gv-bg-blue}blue background=bg~
~={gv-bg-purple}purple background=bg~
```

Existing 0.1.0 HTML color markup and the 0.1.1-0.1.3 `==🔵...==` / `==🟣...==` beta syntax remain removable and are converted when users interact with them. New formatting no longer relies on HTML wrappers or Obsidian's native yellow highlight layer.

## AI-safe batch moves

For AI-planned vault reorganizations, gvkit executes a reviewed source-to-destination list from the fixed control file `settings/gvkit/ai-safe-move-plan.md`. The Markdown file intentionally contains raw JSON: a non-empty array of `{ "from": "...", "to": "..." }` entries. Using a Markdown file keeps the control entry available through normal Obsidian Sync on every device without requiring `Sync all other types`. Before moving anything, gvkit rejects unsafe paths, duplicate sources or destinations, missing source files, occupied destinations, and target paths blocked by files. Missing destination folders are created inside Obsidian before the moves begin. Actual moves use Obsidian `FileManager.renameFile()` so Obsidian's native safe rename/move and internal-link update behavior is preserved. gvkit does not classify files, maintain a second migration database, or implement a rollback transaction layer.

## Development

```bash
npm install
npm test
npm run build
```

Build output required by Obsidian:

- `main.js`
- `manifest.json`
- `styles.css`

Do not develop or test unverified builds directly in a production vault. Use an isolated test vault first.

## 0.6.25 自御安排移动布局

自御界面使用宿主的 `data-ignore-swipe` 标记隔离页面横滑，保留事项左滑和文字选择。底部输入随内容增高，默认最多六行，之后内部滚动；移动详情随输入区上移。附注默认留出三行，两项行数均可在现有「安排界面设置」调整。手机详情标题／附注编辑遇键盘展开时，临时扩大详情并跟随原光标，尽量在光标上下各保留三行；退出编辑或收起键盘后恢复原半／全屏高度，极矮视口编辑期间临时收起详情工具条和奖励选择，结束编辑／收起键盘后恢复；全局奖励条和 Tips 保留，物理视口不足时使用实际可见空间。桌面 Ctrl/Cmd+Enter 沿 Obsidian 原生快捷键作用域新增一次，普通回车换行、中文组合输入不提交。iPhone 原生手势和键盘效果待真机体验。
