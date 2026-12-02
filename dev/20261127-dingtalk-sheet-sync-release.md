# GVKit 0.7.16 正式发布回执

2026-11-27，北京时间 19:29。发布负责人 `/root/dingtalk_uuid_fix`，thread `01a21cb8-e86e-7483-a847-5919c2d14505`。本文件为内部开发证据，不进入公开 Git。没有发送钉钉通知，也没有访问或写入钉钉业务表格。

## 准确发布对象与准入

- GVKit master/HEAD：`1a20ee9b7d385dfcb44a90775c0d88a6a48f7cad`。
- 协作板内部提交 `ef6eac0986103603d939c56592568b33a9123e34`、侧车内部提交 `a4db94459b3184e027facb2d6da6caea6b654a30` 只按主控交接记录，本次未发布它们。
- 完整复读 `/root/gvkit/AGENTS.md` 和 `dev/20261127-dingtalk-sheet-sync-f1-fix.md` 的发布准备回执。核对 package、lock 顶层和根包、manifest 四处版本均为 0.7.16。生产 main.js 内嵌 0.7.16；三资产 SHA 与准备回执完全一致。
- `git diff HEAD --name-only` 为空：受控源码、测试、README、manifest 和 styles 与准确提交一致。main.js 按项目既有规则为未纳入 Git 的生产输出，其字节与本轮同一源码构建准备回执一致，未重建或更换。
- 精确提交的唯一直接父为 `0c805a1e7c8b9a2c989007eeefb51580f1584926`；安全公开祖先 `faa87a11cae5063108f82e48ec536c2d70399c97` 是祖先，旧 `c74a79e` 不是祖先。未引入/合并/推送旧 0.5.0 链或私有归档 ref。
- `GH_CONFIG_DIR=/root/.config/gh gh repo view guozeus/gvkit --json visibility,nameWithOwner` 返回 PUBLIC。最初默认 gh 配置路径未找到登录态，显式使用已有 `/root/.config/gh` 后成功；没有创建/更换凭据或打印令牌。
- 实时共享路由查询 `github.release.publish` 为 not_found，源 SHA `f1eda5b12808d25e33118ea004e3d66a4d12b656a3548ee808c1b1e767186237`；沿项目既有授权和公开发布流程执行。

发布前再做限时隐私扫描：`timeout 10s nice -n 10 python3` 对 src、tests、README.md、实际 main.js/manifest.json/styles.css 共 95 文件、2,020,546 字节扫描，单文件上限 2 MB，总量上限 20 MB。设备 token、GitHub/API 凭据、私钥/JWT 签名命中 0；完整 HTTP(S) URL 主机中生产文件仅有原公开 `grealm.net`、`api.github.com`、`github.com`，其余为保留测试地址、本地地址或钉钉官方链接，未发现公司非公开完整业务主机或真实凭据。扫描与源码核对均通过后才推送。

## 实际写入命令与身份对账

写入前 `git ls-remote` 返回 master 为旧 `0c805a1`、0.7.16 tag 不存在；GitHub Release-by-tag API 返回 404，因此没有同名发布需要接续。准确 ref 一次推送：

```sh
git -c credential.helper='!GH_CONFIG_DIR=/root/.config/gh gh auth git-credential' push https://github.com/guozeus/gvkit.git 1a20ee9b7d385dfcb44a90775c0d88a6a48f7cad:refs/heads/master 1a20ee9b7d385dfcb44a90775c0d88a6a48f7cad:refs/tags/0.7.16
```

命令退出 0：master fast-forward `0c805a1..1a20ee9`，新 tag 0.7.16 创建成功。随后再次 `git ls-remote` 两 ref 均为准确提交。没有 force、all 或 mirror；没有修改 origin pushurl 防护。推送后读回防护仍为 `/root/.local/share/gvkit-private-archive/PUSH-BLOCKED-INTERNAL-ADDRESS-CLEANUP`。

正式创建 Release 一次：

```sh
GH_CONFIG_DIR=/root/.config/gh gh release create 0.7.16 main.js manifest.json styles.css --repo guozeus/gvkit --verify-tag --target 1a20ee9b7d385dfcb44a90775c0d88a6a48f7cad --title 0.7.16 --notes '新增事项发布到钉钉普通文档表格的入口、两层标题预览与同步绑定管理。钉钉端复选框按稳定事项身份保留；首次使用需配置专用发布凭据、服务端连接和获准目标页保护。真实表格与手机、桌面体验仍待配置后核验。'
```

命令退出 0并返回正式 URL。没有 unknown 回执、重发、覆盖同名资产或另造版本。

## 线上匿名验证

所有下列回读均使用 Python urllib 的匿名请求，只带公开 User-Agent，不带 Authorization、Cookie 或 gh token。逐项取得 HTTP 200后比较实际下载字节与本地文件，不以创建命令成功代替上线证明。

- 仓库：`https://api.github.com/repos/guozeus/gvkit` 返回 `private=false`。
- 最新 Release API：`https://api.github.com/repos/guozeus/gvkit/releases/latest`，ID **460516475**，tag `0.7.16`，`draft=false`、`prerelease=false`，target_commitish 为准确完整提交，published_at `2026-11-27T11:28:51Z`（北京时间 19:28:51）。
- 正式 Release：<https://github.com/guozeus/gvkit/releases/tag/0.7.16>。
- Git refs API `/git/ref/heads/master`、`/git/ref/tags/0.7.16` 均 HTTP 200、object.sha=`1a20ee9b7d385dfcb44a90775c0d88a6a48f7cad`。
- Release 恰有以下三资产，名称集合无多无少，均 state uploaded；API 的 size/digest 与匿名下载及本地完全相同。

| 名称 | Asset ID | HTTP | 字节 | SHA-256 |
| --- | ---: | ---: | ---: | --- |
| main.js | 800221765 | 200 | 586356 | `16d67946157aecd2981052c85441ab0f5803caf052958afdf587c460c7d38ae6` |
| manifest.json | 800221768 | 200 | 277 | `edc4e4f92fc08144cae7a52ea02fa02ebffa1ad927e3e92be916c26166966d5d` |
| styles.css | 800221767 | 200 | 52312 | `7994187e749c21737dc6daebc070f8fcb787d5237ccd731658353770893ad94c` |

匿名资产 URL：

- <https://github.com/guozeus/gvkit/releases/download/0.7.16/main.js>
- <https://github.com/guozeus/gvkit/releases/download/0.7.16/manifest.json>
- <https://github.com/guozeus/gvkit/releases/download/0.7.16/styles.css>

匿名 raw <https://raw.githubusercontent.com/guozeus/gvkit/master/manifest.json> 与 <https://raw.githubusercontent.com/guozeus/gvkit/0.7.16/manifest.json> 均 HTTP 200、version=0.7.16，与本地 manifest 逐字节相同，SHA 如上表。

## 交付与未验证边界

本轮精确源码提交、正式公开 Release、最新版本/refs、三项匿名安装资产和 raw manifest 验证全部完成。没有修改其他业务文件、Git 暂存区或内部仓库发布状态；tracked 工作树仍与准确 HEAD 一致。没有钉钉通知。

验证等级：发布链路达到真实公开发布与匿名逐字节回读；钉钉功能仍仅继承本轮 static、mock/production_bytes_mock_api 和本机 production_readonly 证据。没有取得钉钉 live_single_turn、live_multi_turn 或手机/桌面 physical_device_user。生产连接持续授权、目标专用页保护、真实复选框/旧画面点击及两端同绑定体验仍待配置后核验，不能称实表自动同步已正式验收可用。

下一责任人为主控：回收本回执，更新事项的真实交付记录，并交制作人 BRAT 更新 0.7.16 与真机体验入口。真实表格联调须取得准确目标和写入授权后单独推进；发布本身不触发钉钉通知。
