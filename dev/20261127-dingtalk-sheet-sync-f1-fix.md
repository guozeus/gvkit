# GVKit 钉钉表格同步 · F1 修正记录

2026-11-27 19:18（北京时间）。执行者 `/root/dingtalk_uuid_fix`，thread `01a21cb8-e86e-7483-a847-5919c2d14505`。依据独立代码审核 `dev/20261127-dingtalk-sheet-sync-code-review.md` 的 F1；冻结方案仍为 R5，SHA-256 `c58a675aa158ad40a3fc9e952997ecca2ab60ac5aaf4ccea72ab639e23101768`。

## 本次交付与边界

仅改两个业务/测试文件：侧车 `obsidian_sheet_tree.py` 在现有 `valid_item()` 首部加入与 GVKit `ArrangeStore.validateItem()` 一致的完整 UUID 规则：以八位十六进制加连字符开头的 GVID 必须完整匹配 UUID。合法旧身份不变。损坏身份仍留在索引中，经现有 `invalid` 状态保留其父级关系和重复身份证据，不贡献标题；受影响组由既有布局逻辑冻结，不能以缺席清理已核行。关闭系列仍沿现有无法确定有效父级时的读取失败机制处理。没有新增通用校验框架、状态或接口。

`tests/test_sheet_sync.py` 增加两个聚焦场景，执行真实侧车解析、投影、布局和同步流程，对钉钉使用隔离 Page 替身：

- 合法空根已发布后新增 `12345678-truncated`：写次数保持 1、表格字节状态不变、无未决批、源事实为 invalid、损坏标题未出站。随后移除损坏样本、加入合法旧身份与完整 UUID，二者均正常出现且 C/D 未选。
- 已核组含已勾事项后，加入残缺 UUID 并将原事项改父移出：受影响组保持旧行、标题和勾选，写次数不增加；证实损坏来源不会被当成缺席清理信号。

按本任务授权，没有 Git 提交、版本改动或 Release，也没有调用钉钉业务表格。未改 GVKit 源码、协作板运行模块或其他侧车文件。

## 文件保护与指纹

使用 `/root/bin/codex-file-guard` 事务 `20261127t111734z-a46f58c1af68` prepare → apply_patch 编辑工作副本 → publish → verify。publish 两项均为 direct，未发现并发漂移；verify 结果 passed、stable=true。

| 文件 | 修改前 SHA-256 | 修改后 SHA-256 |
| --- | --- | --- |
| `/opt/chatgpt-dev-mcp/obsidian_sheet_tree.py` | `21d990772f1fcc48bcaf8a3e1dd50b601aad345cd71fb3ac97ae6cd4e7dce2d8` | `584cffdb6dd146307d9725cc30e53145a906ed5b9e6d6fde79c267ff26e5fcd2` |
| `/root/collab-board/tests/test_sheet_sync.py` | `860f623f87a7e7450f2dcee22bec3209fbe96b7552d7162f963ffdca6691367c` | `1325620d2d546195535dbb25e1dc16693f706d57ccac497aa3689d493fc3dd9a` |

## 验证与部署事实

1. `PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=/root/collab-board:/opt/chatgpt-dev-mcp /opt/collab-board/venv/bin/python -m unittest discover -s /root/collab-board/tests -p test_sheet_sync.py -q`：20 tests，2.297 秒，OK。包含新增两个场景和既有 18 项。没有运行全量回归。
2. 两文件 `ast.parse` 语法检查通过，作为 file-guard verify 命令绑定于修改后精确字节；`git -C /root/collab-board diff --check -- tests/test_sheet_sync.py` 通过。
3. `readlink -f` 和 Git 根核实 `/opt/chatgpt-dev-mcp/obsidian_sheet_tree.py` 就是正式仓库内的运行模块。`systemctl show` 的实际 ExecStart 为 `/opt/chatgpt-dev-mcp/.venv/bin/python /opt/chatgpt-dev-mcp/obsidian_service.py --serve`。只重启 `chatgpt-obsidian-sidecar.service` 一次，PID 从 544612 变为 586167，回读 `ActiveState=active`、`SubState=running`；模块磁盘 SHA 与上表相同。
4. 从 `/opt/collab-board/runtime/source_client.py` 经正式 source socket 只读调用 `read_sheet_title_tree(root_gvid='a98cf64d-68ad-4dae-9d31-c53775e8a6f2',known=[])`，返回根 active、rows=0、issues=0。生产 SQLite 使用 `mode=ro` 只读核验 `SELECT count(*),count(pending) FROM sheet_bindings`，返回 `(0,0)`。
5. 第一次将静态检查、侧车 restart 和协作板路径只读检查合并为一个 shell 调用，被现有 PreToolUse 误判为直接重启受管 `collab-board.service` 并在执行前拦截。拆分后只执行原已授权的侧车 restart 成功；没有设置绕过变量、没有重启协作板，也没有重放未知副作用。

## 外部交互门禁与下一责任人

本次 `PASS/AUTHORIZED` 范围仅为已授权的侧车模块修正/重启、正式 source socket 的指定根只读操作、SQLite 只读计数和隔离测试。无新凭据读取或写入；报告不含凭据。外部副作用为侧车进程重新加载；目标服务、实际 ExecStart、PID、active/running 和正式源返回构成运行事实。输出路径即本文。

已达验证等级为 static、production_bytes_mock_api（真实同步代码配隔离 API）及 production_readonly（正式源/库）。未验证 live_single_turn、live_multi_turn、physical_device_user；本次不能证明钉钉真实写入、角色保护、勾选控件和双端体验可用。钉钉业务表格读写为 0，仍需指定获准目标及真实授权后验证。

下一责任人为主控：回收本记录与两文件新指纹，交未参与修正的独立审核者聚焦复核 F1 及源投影影响。复核通过后再安排精确提交与发布；当前修正者不自判独审 PASS。

## 2026-11-27 19:23 发布准备回执 · 0.7.16

主控告知 F1 独立复核 PASS 后，按新增明确任务只做提交前准备。只读 GitHub API `/repos/guozeus/gvkit/releases/latest` 返回正式最新 Release `0.7.15`，Release ID `460267097`；`/git/ref/tags/0.7.15` 返回 commit `0c805a1e7c8b9a2c989007eeefb51580f1584926`。本地 master 与 `git ls-remote https://github.com/guozeus/gvkit.git refs/heads/master` 同为该 commit。因此选下一补丁版本 `0.7.16`。

仅将 `package.json`、`package-lock.json`（顶层及根包）、`manifest.json` 四处版本字段从 0.7.15 改为 0.7.16；没有改依赖或其他元数据。file-guard 事务 `20261127t112227z-8803a6efd2b7` 三文件发布均 direct，随后 verify 通过且 stable=true。按现有生产命令 `PATH=/root/.nvm/versions/node/v24.18.0/bin:$PATH npm run build` 完成 TypeScript 与 esbuild，退出 0；生成 main.js 内嵌 `"0.7.16"`，不含旧 `"0.7.15"`，与所有 JSON 版本字段一致。

最邻近检查 `/root/.nvm/versions/node/v24.18.0/bin/node --experimental-strip-types --test tests/dingtalkSheet.test.ts tests/collabBoardCore.test.ts` 为 3/3 通过；`git diff --check` 通过。没有额外运行全量回归或钉钉实表操作。发布前后对本轮 7 个源码/测试/样式文件逐项核 SHA，全部保持准备前原指纹，没有非己方漂移。三个版本文件的 diff 只有四处版本字符串替换。

发布隐私扫描覆盖 src、tests、README.md 与实际 main.js/manifest.json/styles.css，共 95 文件、2,020,546 字节，最长行 144,328 字节；使用 10 秒硬超时、单文件 2 MB、总量 20 MB 上限完成字节模式扫描。设备 token、GitHub/API 凭据、私钥/JWT 签名命中 0。核对完整 HTTP(S) URL 主机：生产构建仅为既有公开 `grealm.net`、`api.github.com`、`github.com`；其他源/测试 URL 为保留示例地址、本地地址或钉钉官方测试链接，未发现非公开完整业务主机或真实凭据。此结果只证明本次范围内实际字节扫描与源核对，不替代发布后匿名读回。

| 安装文件 | 字节数 | 本次生产构建 SHA-256 |
| --- | ---: | --- |
| `main.js` | 586356 | `16d67946157aecd2981052c85441ab0f5803caf052958afdf587c460c7d38ae6` |
| `manifest.json` | 277 | `edc4e4f92fc08144cae7a52ea02fa02ebffa1ad927e3e92be916c26166966d5d` |
| `styles.css` | 52312 | `7994187e749c21737dc6daebc070f8fcb787d5237ccd731658353770893ad94c` |

准备后元数据 SHA：package.json `0121fc554d82bb05e1b76aca0e2b3d65d9a88cd81856a4fe86a551a4a47fca82`；package-lock.json `de956c35b1349cbc24e929bb16ad4fdcdef230ec01d913c255f6a7f884df0581`。版本更新前对应 SHA 为 `d9f1f46979bc226807d7afbeb6e560b72c823646f852cf16a590e9882fccab38`、`1d7dc2f4f9d09a2ab463ad3f69936233613a629516812ceaf9328813bdd72949`，manifest 更新前为 `132e48a154c21ca3b3ff3282312bd333e60912a8f8c4b4b3a34477822f304162`。

本次没有 Git 暂存/提交、推送或创建 Release，未改 README，未重启其他服务。下一责任人为主控安排的精确提交与正式发布负责人：使用本次同一构建三文件，提交后发布 0.7.16，并匿名 HTTP 200 下载逐字节对比；当前回执不代表已发布或实表验收。
