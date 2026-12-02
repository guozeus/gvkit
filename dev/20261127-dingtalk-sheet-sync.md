# GVKit 钉钉文档表格发布与自动同步

## 事项与成功标准

- GVID：`a98cf64d-68ad-4dae-9d31-c53775e8a6f2`
- 唯一事项真源：Vault `安排/待执行/a98cf64d-68ad-4dae-9d31-c53775e8a6f2.md`
- 当前基线：GVKit 0.7.15，Git `0c805a1e7c8b9a2c989007eeefb51580f1584926`
- 目标：用户在 GVKit 为一个事项配置钉钉普通在线表格（axls）的目标页签并发布；以后其两层标题树随新增、编辑、删除、排序自动同步，不再人工重发，也不由 AI 参与每次同步。
- 数据布局：A 为直接子事项标题，B 为对应的直接下级标题；C/D 为钉钉端维护的“已实现/已验收”复选框，必须按稳定事项身份保持对应，不因行号、标题或排序改变而错配。
- 范围边界：只发送显式发布事项的标题树；不发送附注、凭据或其他资料；不写未知表格；不反写自御完成状态；不扩项、不建分支/worktree/候选，不安排额外测试会话或大规模回归。

## 主控与执行约束

- 唯一主控：`ct_572c6e08801785e7bae44538642cf529` / `codex-20261127-172047` / thread `01a21c4e-ba26-7eb0-bc79-d4c220cc3bf4`。
- 开发日志 work：`work_1b20e37c5b024539874c1da945b7df5e`。
- 唯一业务写入者：实现阶段仅指定一个专业制作会话；方案与审核会话只写各自交付文档，不改业务代码。
- 顺序：独立方案与官方能力核实 → 对抗式方案审核 → 最小制作 → 精确提交 → 正式发布 → 独立代码审核/必要修正与复核 → 线上资产读回 → 制作人体验。
- 注意：制作人要求本轮独立代码审核；依最新单线规则，审核不阻断提交或发布，但实质问题必须在交付前修正并复核。

## 已核实运行事实

- 2026-11-27 事项原文 SHA-256：`006d6e86a1bb93fbddff04cdf8adf37ff2c30147d1be03613d48227109e8762a`。
- 正式 Vault《开发置顶原则》本轮读回 SHA-256：`fbf63f0c5ec14a2f7a389dd09b716f52aa0577f599e0c007354561ab4d196caa`；启动提示记录的 `7a9147...` 与当前正式正文不一致，后续会话以本轮正式 Vault 原文为准。
- UE 原则正式 Vault SHA-256：`76e294d28e7291426908bf68a38a0b42dbb2c2deab546b4301b54180494227bc`。
- 共享行动路由 SHA-256：`f1eda5b12808d25e33118ea004e3d66a4d12b656a3548ee808c1b1e767186237`；已查询 `arrange.ai_execution_handoff`、`codex.web_console.session.create`、`datingpc.browser.use`。
- 未找到独立 `gvkit.release` 或 `dingtalk.sheet.runtime` 路由；沿项目既有正式发布流程和已授权的官方钉钉表格能力推进，不据此虚构新路由。
- 大厅 GPT 网页账号已登录，但不存在可唯一定位的 GVKit ChatGPT Project；未创建新 Project，方案工作按故障转移规则交正式受管 Codex 专业会话。
- 官方钉钉表格 MCP 已在当前工具集中暴露 axls 工具，但配置/工具清单本身不证明 OAuth 可用、无人值守续期可靠或复选框真实写入成功。
- 目标表格尚未指定；本轮在制作人配置前禁止对未知文档/页签执行写操作。

## 外部工具交互门禁（待专业方案裁决）

- 目标工具：钉钉普通在线表格 axls 官方 MCP/OpenAPI。
- 允许的前置动作：无目标文档的只读授权探测、官方资料核实；不得读取或写入未知业务表格。
- 外部副作用：最终运行时仅写用户在 GVKit 明确配置的 node/workbook 与 sheet；当前无目标，不做 live 写入。
- 凭据：不得进入源码、日志、事项附注或对话；运行时授权必须可无人值守续期。
- 事实来源：官方 API/MCP 实际返回与目标表格读回是权威；配置存在、按钮点击、accepted、UI 提示均不能证明同步完成。
- 当前结论：`BLOCKED_FOR_LIVE_WRITE`（缺目标表格且不应提前写）；`AUTHORIZED_FOR_READONLY_AUTH_PROBE`（用户明确要求优先确认实际授权与能力）。

## 进度与会话台账

- 17:21 唯一接任主控已接收并读回 marker；无其他 GVKit 会话。
- 17:22 已建立主控 goal、开发日志 work，读回正式事项、Vault 原则、UE 原则和共享行动路由。
- 17:25 大厅 GPT 网页连通、账号已登录；尝试定位现有 `GVKit` Project 返回 `project_not_found`，未创建项目、未发送任务、无未知副作用。
- 下一步：创建正式受管 Codex 方案会话，交付官方能力/授权证据、最小架构、外部工具门禁和实现任务文件；随后交独立对抗审核。

## 2026-11-27 17:24—17:53 方案与对抗审核

- 方案会话：target `ct_313982e74f86a87c009deb6b82dcad6a`，tmux `codex-20261127-172431`，thread `01a21c52-1ff1-7170-895a-88baf13bcfdb`，GPT-6.2 Astra High。首次投递曾停在已核实完整的输入框，沿原 target 仅补 Enter 后成功执行，未重发文本或另建方案会话。
- 官方只读实证：`dingtalk-sheets.list_sheet_templates({templateSource:"MY",maxResults:1})` 实际返回 `success=true`、空模板列表，证明本会话 OAuth 当前可用；没有读取或写入任何业务表格。授权元数据声明支持 `refresh_token`，但生产服务自己的凭据持久化、轮换和重启续期仍未实测，不能称长期无人值守已经成立。
- R1 方案：`dev/20261127-dingtalk-sheet-sync-solution.md`，冻结 SHA-256 `2fd5a7f92edf5bb94ed7337062a9a6285f5464cf3fd3bc8dfad898f0fa5a3f66`。
- R1 对抗审核：target `ct_e87e1007e0fc54e81e0ebeb36b92991c`，tmux `codex-20261127-173258`，GPT-6.2 Astra XHigh；`dev/20261127-dingtalk-sheet-sync-solution-review.md`，裁决 FAIL。发现标题缺失时可能外发附注、跨批错组导致 C/D 误勾、直接扩 SQLite 破坏现役服务启动校验，以及删除、unknown 写恢复、设备凭据边界问题。
- R2 方案：冻结 SHA-256 `e748bd80b45cb8f53d666cd32fb20c6d14e73f14b8ba574688cd47e1673dcbb6`。
- R2 独立复核：target `ct_bf741e729e8797c7518a437b569c904c`，tmux `codex-20261127-174511`，GPT-6.2 Astra XHigh；`dev/20261127-dingtalk-sheet-sync-solution-r2-review.md`，裁决 FAIL。新发现：事项移入空组时 C/D 继承规则冲突；连续改父可能外发从未属于根的标题；被 GVKit 隔离的重复身份仍可能发布；旧事项排序可能永久阻塞；根归档后缺少停止同步入口。
- 当前唯一进行中步骤：同一方案作者正在按 R2 审核修订 R3，marker `GVKIT_DINGTALK_SHEET_SOLUTION_REVISION_R3`；禁止重复投递。R3 完成后须冻结哈希并交新的独立会话复核；未 PASS 前不进入制作。

## 2026-11-27 19:31 最终交付

- 冻结方案经多轮独立对抗审核后通过；最小实现完成。首次独立代码审核发现残缺 UUID 可能进入自动同步，修正后由同一独立审核者复核 PASS。完整报告：`dev/20261127-dingtalk-sheet-sync-code-review-r2.md`。
- 精确提交：GVKit `1a20ee9b7d385dfcb44a90775c0d88a6a48f7cad`；协作板 `ef6eac0986103603d939c56592568b33a9123e34`；Vault 侧车 `a4db94459b3184e027facb2d6da6caea6b654a30`。三个仓库暂存区均为空，未混入范围外改动。
- 协作板、source 服务和 Vault 侧车已部署并保持 active/running；正式库迁移到 v2 后，原账号、凭据、发布和回执逐行保留。生产表格绑定与未决批均为 0；本轮钉钉业务表格读写为 0。
- GVKit 0.7.16 已正式公开发布：<https://github.com/guozeus/gvkit/releases/tag/0.7.16>。master/tag 均指向准确提交，三个安装资产匿名 HTTP 200 且与本地构建逐字节一致。完整回执：`dev/20261127-dingtalk-sheet-sync-release.md`。
- 验证达到 static、mock/production-bytes-mock-API、本机 production-readonly 与公开发布匿名读回。真实钉钉 `live_single_turn`、`live_multi_turn` 和手机/桌面真机体验尚未执行；首次实表联调必须由制作人在 GVKit 配置专用发布凭据、服务端连接和获准目标工作簿/页签后进行。
- 自御事项 `a98cf64d-68ad-4dae-9d31-c53775e8a6f2` 已按共享路由标记 `development_completed: true`，`completed_at` 保持为空；父项与兄弟项未改。当前下一责任人为制作人：BRAT 更新到 0.7.16 并体验实际配置流程。

