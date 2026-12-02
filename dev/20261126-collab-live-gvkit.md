# GVKit 实时协作链接｜待独立代码回顾

任务 COLLAB_LIVE_GVKIT_BUILD_R1。当前主控 01a216bf-01b8-7460-ad9c-29d351f591d5。GVKit owner 原生线程 01a216d0-613d-78f1-94a9-093e1adbbcf7，原控制台 target ct_070837fea5948c4df0379ae396867469。应沿此会话恢复。开发会话日志 work_623812993d004c04a57f2785a7ca20ba。

## 交付

本地 master a1c9941482e09521d6bd23d19029ab2bb4f597d9，父提交 3cff7c268534097c192b79c9656831fc67907ff2，版本 0.7.9。开发前实读远端公开 master 及 0.7.8 标签均为父提交。旧私人归档 ref 不在当前祖先链，origin pushurl 保护仍在。已跟踪工作树干净。

- src/collabBoard.ts、src/collabBoardCore.ts、src/publishSettings.ts 处理实时登记、原操作回执、active/epoch、按源及按 UUID 撤回和稳定链接。旧未知首发或内容操作按原 ID 对账。已观测为实时的绑定停止旧快照写入。
- src/arrangeView.ts、src/documentActions.ts、src/main.ts 从事项详情及 Markdown 的现有发布入口打开同一面板，显示状态、复制链接及撤回。历史重复事项投影没有发布入口，避免把投影身份误当原件。
- README.md 更新入口和授权说明。manifest.json、package.json、package-lock.json 使用 0.7.9。本仓没有 versions.json，0.7.8 的自动更新器源码未参与本次改动。

正式需求读回全文 SHA 305b7281af6973aae54736dc31418c5c9cc306b628887da8964732fe21babfbc，全文比指定原意版多出执行台账。业务段按唯一需求实施。协作板对接契约读回 SHA 5ba39cede006f4e873a1586c1f91d3c0dfe9ffcbdf1a31b788ab4b63636ed7ea。界面原则使用同 SHA 本地全文副本。

## 外部交互与验证记录

本轮授权范围为客户端静态代码、必要生产构建和唯一 master 本地提交。运行时的真实目标为既有协作板 machine API。发布原件仅发送身份、定位、类型、操作 ID 和预期世代。Bearer 从设备原 SecretStorage 取得。只有原操作回执和当前发布关系能确认结果。打开面板查回执，后台继续仅处理已保存的旧撤回，启动及编辑不会新建实时发布。GitHub 只读核查了父提交和标签。当前阶段无真实业务写入、推送或公开发行操作。

验证等级 static。npm run build 的 TypeScript 与 esbuild production 成功，git diff --check 通过。构建产物字节数为 main.js 562377、manifest.json 276、styles.css 50686。未运行测试、回归或临时产品验收，未写真实发布/事项试数据。协作板真实发布、权限、设备复制与撤回、UE 体验和 0.7.8 自动获取下一正式版均待实际验证。

当前待独立代码回顾、正式协作板服务就绪及主控放行。放行后由本 owner 同会话沿原公开 GVKit 线路检查拟发布内容，推送精确主线提交和正式 Release，再匿名读回版本、三个资产并逐字节核对。本记录留 GVKit 项目目录，未进入公开提交。

## 0.7.9 公开正式发行回执

COLLAB_LIVE_GVKIT_RELEASE_R1。主控确认 R2 通过本记录所列客户端 SHA，并放行已就绪的协作板服务。沿原会话复用实际生产构建与既有 GitHub 发布身份，公开 master 单提交快进。发行前以 0.7.8 公开安全版本为基线，在 9 秒总时限及每文件 1 MB 上限内复用发行隐私扫描，95 文件未发现新主机或凭据模式命中，现有两处合成负例按原例外保留。共享路由查询 github.release.publish、github.git.push 无注册项，源 SHA 9f928510f913ce660ac80605a4d5d5b0cef2bbd6e2d005fc8b604fb299899b5e。origin pushurl 防误推设置保留。

GitHub 最新正式发行 0.7.9，Release ID 459135657，UTC 2026-11-26 08:32:05。公开链接 https://github.com/guozeus/gvkit/releases/tag/0.7.9 。匿名读回 master 和标签 0.7.9 均为 a1c9941482e09521d6bd23d19029ab2bb4f597d9。三个匿名下载均 HTTP 200，与本地生产构建逐字节一致，manifest 读回版本 0.7.9。字节数为 main.js 562377、manifest.json 276、styles.css 50686。API 和资产读回原件见 .local/release-0.7.9/。

本轮仅验证公开发行和资产下载链路。复用原构建，无额外构建、测试、回归、设备更新或真实事项写入。BRAT 设备端安装、0.7.8 自动更新到 0.7.9 及协作板实际发布/撤回体验未验。
