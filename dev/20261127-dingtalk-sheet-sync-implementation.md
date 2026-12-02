# GVKit 钉钉普通表格同步 · R1 实现记录

2026-11-27，北京时间。任务标识 `GVKIT_DINGTALK_SHEET_IMPLEMENTATION_R1`。冻结方案 R5 的 SHA-256 已复核为 `c58a675aa158ad40a3fc9e952997ecca2ab60ac5aaf4ccea72ab639e23101768`。

插件已完成生产构建，现役协作板及正式 Vault 侧车已部署。生产库中绑定数、未决批数均为 0。本轮对钉钉业务表格的创建、读取和写入均为 0。Git 提交、公开 Release、独立审核和真机体验留在后续阶段。

## 改动与精确提交范围

| 工作目录及基线 | 本轮文件 | 用途 |
| --- | --- | --- |
| `/root/gvkit` · master · `0c805a1` | `src/arrangeView.ts`、`src/arrangeStore.ts` | 原件详情菜单保存并核对原视图、原事项和当前叶窗口；读取设备侧现有资料的完整性。 |
| 同上 | `src/main.ts`、`src/fileIdSettings.ts`、新 `src/dingtalkSheet.ts`、`styles.css` | 接入生命周期与设置。手机和桌面均显示含已完成项的两层预览，按工作簿和页签确认；内容变化须再次确认。本机独立 SecretStorage 引用、原页状态、停止/恢复、排序接替和缺失身份移除。 |
| 同上 | 新 `tests/dingtalkSheet.test.ts` | 隔离 DOM 和设备 API，实际执行预览、改题再确认、选页和过期视图回包。 |
| `/root/collab-board` · master · `963c4dc` | `app.py`、`identity.py`、`database.py`、`static/app.js`、新 `sheet_api.py` | 在现役签发页增加独立设备用途；沿原 owner、同源、权限、过期和撤销机制校验。绑定和未决批持久存放于原数据库。 |
| 同上 | 新 `sheet_layout.py`、`sheet_sync.py`、`sheet_axls.py` | 按稳定 E 行标规划分组和整行移动。仅为新行创建 C/D 控件。服务发前登记待确认映射、复读源版本并核对启用状态，按原目标读回后结算。确认前发生崩溃或收不到终态，只核对原批。 |
| 同上 | `source_adapter.py`、`source_client.py`、`deploy/collab-board-source.service` | Unix socket 增加限域只读操作；服务的主组用于侧车校验对端身份。 |
| 同上 | `scripts/deploy_collab_board.py`、新 `scripts/deploy_sheet_upgrade.py`、新 `scripts/upgrade_sheet.py`、新 `tests/test_sheet_sync.py` | 独立增量迁移、停服备份、受管部署入口、成对回退及聚焦用例。 |
| `/opt/chatgpt-dev-mcp` · main · `b1f9ba4` | `obsidian_service.py` 本轮 socket 分派 hunk、新 `obsidian_sheet_tree.py`、`requirements.txt` 中的 PyYAML 项 | 三个安排目录内短时 inotify 观察、完整枚举、重复身份索引、有效标题与父链、已知身份的去向事实。侧车按需加载新模块。 |

三个仓库索引均为空。GVKit 源码范围为表中 7 个文件，协作板为 15 个文件，侧车为 3 个文件或相应 hunk。此实现记录为本地内部资料。GVKit 原有未跟踪任务/方案和侧车原有大量修改不属于提交范围。特别是侧车的 `obsidian_service.py` 已有工作区改动，应按部署前留存的原文件差分只取本次 hunk。GVKit 保持 0.7.15，未改版本文件，未创建分支或 worktree。

## 验证命令与结果

| 命令或操作 | 实际结果 |
| --- | --- |
| GVKit 下 `npm run build` | TypeScript 检查及 esbuild production 均以 0 退出。 |
| `node --experimental-strip-types --test tests/dingtalkSheet.test.ts tests/collabBoardCore.test.ts` | 3/3 通过。 |
| `node --experimental-strip-types --test --test-name-pattern='first click reads 404\|auto-sync is opt-in' tests/zhouyouAutoPublish.test.ts`（两个名称用正则或连接） | 舟游首次发布读回、自动同步须启用且按事件合并，2/2 通过。 |
| 协作板下 `PYTHONPATH=/root/collab-board:/opt/chatgpt-dev-mcp /opt/collab-board/venv/bin/python -m unittest discover -s tests -p test_sheet_sync.py -q` | 18/18 通过。再次从 `/opt/collab-board/runtime` 以运行目录优先加载已部署模块，隔离 Vault、SQLite、官方客户端，18/18 通过。 |
| `git diff --check`（GVKit、协作板及侧车本轮文件）、部署脚本 `py_compile` | 通过。 |
| 发布隐私检查 | 扫描 src、tests、README 和本次三份安装文件，共 95 个文件。核对明文 URL 主机和设备令牌、私钥、常见 API 凭据签名。生产文件仅见原应用公开域名与 GitHub 域名，凭据签名命中为 0。 |

**覆盖冻结方案。** R1 六项分别由关闭重复事项/标题回退不读正文、退出去向与明确移除、行布局与已有 C/D、持久未决批、HTTP 签发与用途隔离、数据库迁移与现役服务核验覆盖。R2 的改父进空组及移回、读取期间替换/复原父链、同 GVID 冲突及独立组继续、旧身份重排和迟到回复、根归档后停止及原批晚到均有隔离用例。额外检查了超过 2,000 个文件时的冲突副本和标题中另一事项的非 UUID 身份。

R3 的发送前复读和纯退出失效、缺保护零写、空根首发及后到成员、同名新行分配/明确回滚/写后未入账重启，均用可捕获请求的表格替身验证。R4/R5 离线改父验证了单枚旧身份进入 UUIDv7 组时中心直接确定顺序，E 和各自勾选保留，无设备取序请求；多枚旧身份相对顺序不明时才等待指定设备。真实受限成员对旧画面的点击、锁定和协作期间整行移动仍须实表验证。

**两项基线失败。** `tests/arrangeIntegration.test.ts:334` 的旧历史正文读取断言失败。`tests/zhouyouSettingsUi.test.ts` 的既有 Obsidian 替身缺少 `requireApiVersion` 导出，打包中断。两项均在 `0c805a1` 提取的隔离源码上复现；没有修改原测试或业务路径来消除失败。另在临时副本只补齐该替身导出，沿本轮真实设置代码运行原舟游断言，1/1 通过。未运行全量回归。

## 后端部署与回退回执

1. 侧车实际执行 `/opt/chatgpt-dev-mcp/.venv/bin/python /opt/chatgpt-dev-mcp/obsidian_service.py --serve`。安装 PyYAML 6.0.3 后，服务身份首次加载失败，查明为新包目录无读权限，修复已安装包的读取权限并复验。最终侧车脚本 SHA-256 为 `0c316eacf908d631141584f13b517d0be432acc726dfca51f15dcbeaf3eb76aa`，窄读取模块为 `21d990772f1fcc48bcaf8a3e1dd50b601aad345cd71fb3ac97ae6cd4e7dce2d8`。原侧车脚本、依赖清单保存在 `/root/.local/share/gvkit-private-archive/sheet-r1-predeploy/`。
2. 通过受管入口 `scripts/deploy_collab_board.py --upgrade-sheet` 调用独立增量程序。停服后保存一致 v1 库、原运行文件和原 source 单元。首次迁移以安装进程身份打开 SQLite 时遇到只读错误；事务回滚。核实 v1 schema 和原表逐项等同停服备份后，沿同一次部署以 `--resume-sheet-upgrade` 接续，迁移步骤由 systemd 以协作板服务身份执行。未执行原一次性切换、旧设备清理或 `migrate.py`。
3. 成对保全目录为 `/root/.local/share/gvkit-private-archive/sheet-board-20261127-184634/`，含 `v1.sqlite3`、`v2-start.sqlite3`、`runtime/` 和原 source 单元。隔离演练用真实 SQLite、运行文件和单元样本执行同一恢复函数，v2 可回到 v1，原数据及运行文件恢复；注入迁移后新增记录时函数拒绝覆盖。正式服务已经重新接收业务请求，后续修复须保留任何新增数据。若需撤侧车，先撤调用端，仅回退运行文件，不回退 Vault。
4. 正式库 `/var/lib/collab-board/live.sqlite3` 的 `user_version=2`，`foreign_key_check` 无异常。逐行逐列对照 v1 备份，6 个账号、10 条凭据、3 条发布、0 条授权、5 条回执均一致。表格绑定 0，未决批 0。
5. `systemctl show` 对 `collab-board.service`、`collab-board-source.service`、`chatgpt-obsidian-sidecar.service` 均返回 active/running。协作板正式目录 `/opt/collab-board/runtime` 的 11 个本轮运行文件与项目文件逐字节相同，已装 source 单元也一致。`/healthz` 及签发页使用的 `/static/app.js` 返回 200。无凭据访问新机器接口及既有回执接口均返回 401。
6. 经正式 source socket 用原事项身份调用窄读取，返回根 active、两层 0 行、0 个问题，最终一次耗时约 0.41 秒。原 `inspect_root` 可读一条既有发布，运行版 `receipt_for` 对原 5 条回执逐条读回匹配。正式库尚无新用途设备凭据，未取得正式带凭据新/旧 HTTP 正向回执。隔离 HTTP 已验证专用凭据读未绑定返回 200、旧用途访问新接口 403、无生产连接选择页签 409、撤销一枚设备凭据后另一枚仍可读。

## 生产构建与交接

| 文件 | 字节 | 本轮 SHA-256 |
| --- | ---: | --- |
| `main.js` | 586356 | `07c305b26f74f39f50de27ea844d45909f32dd6507e957768572e903d548c5c5` |
| `manifest.json` | 277 | `132e48a154c21ca3b3ff3282312bd333e60912a8f8c4b4b3a34477822f304162` |
| `styles.css` | 52312 | `7994187e749c21737dc6daebc070f8fcb787d5237ccd731658353770893ad94c` |

审核后的正式版本须更新项目版本元数据，重新运行生产构建。`main.js` 内嵌 manifest 版本，发布时应取同一次构建的 JS、正式 manifest 和本轮样式，再做发布检查及匿名逐字节读回。

| 外部验证等级 | 已取得的证据与待办 |
| --- | --- |
| static / mock / production_bytes_mock_api | 已核官方接口声明，已用实际部署模块、真实本地 SQLite/文件观察和隔离表格验证。无保护或页状态不符时零写。 |
| production_readonly | 本轮范围为本机正式协作板、SQLite 和源适配器。冻结方案上轮记录的宿主模板查询属于宿主连接。 |
| live_single_turn / live_multi_turn | 均待验。生产未配置服务身份和经核准的页签。官方响应的实际字段、复选框回读、严格批终态、配额/计费、凭据期限及跨重启持续授权尚不能证明。证据不足时维持挂起。 |
| physical_device_user | 手机、桌面同绑定体验及真实成员操作待后续确认。 |

当前无需制作人立即操作。主控可先做独立代码审核。进入实表联调时，由连接管理者在服务端配置同组织独立连接，由页管理者指定空白专用页并与受限成员验证 A/B/E 和结构受保护、C/D 可点、旧画面和相邻页安全。按核实的组织、工作簿、页签、服务身份和团队角色登记准入，设备分别通过协作板签发实名 owner 的专用凭据。只有在取得真实目标与明确写入授权后，才进行首次写入、原页读回和双端复验。
