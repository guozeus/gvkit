# GVKit 0.7.5 Obsidian Sync 状态

本批目标为打开 Obsidian 后，在当前文档页头直接看到本设备真实 Sync 状态，并可进入原生同步日志或设置。状态按钮随活动视图移动，安排视图和普通文档共用一个入口。

## 事实来源及授权边界

external_tool_interaction_gate 结论为 PASS/AUTHORIZED。目标工具为当前 app 的内置 Obsidian Sync。交办已明确授权只读观察宿主状态，点击时进入宿主日志或设置；本批没有业务文件、账号、同步配置或远端数据写动作，没有读取或保存凭据。工程记录只放本项目 dev/，定向验证使用隔离 DOM 与宿主接口替身。

公开 obsidian 1.13.1 类型没有公开的 Sync 状态 API。本轮复核官方 Obsidian 1.15.1 正式发行代码，确认 getEnabledPluginById('sync')、getStatus()、status-change 事件、内部插件 change 事件及 showSyncLog() 的原生行为。宿主 getStatus() 可能在正在连接时仍返回 synced；原生状态栏也单独检查 Connecting to server。实际显示据此增加当前 server 连接及 ready 条件，版本不具备所需能力时显示状态未知。

官方帮助说明桌面图标在状态栏，手机和平板图标在右侧栏。本批使用原生文档页头容纳状态，便于手机阅读时直接看到。[官方同步状态说明](https://obsidian.md/help/sync/messages)

## 状态与生命周期

显示初始化、未连接、同步异常、暂停、连接中、同步中、已同步、同步未启用和状态未知。仅当前宿主明确 synced、server.isConnected() 为 true 且 ready 为 true 时显示已同步。系统报告离线时也不会显示已同步，不从定时器、文件变化或 GVKit 保存结果推断同步完成。

宿主 status-change、Sync 启停、活动视图变化、重新前台、焦点和网络事件均重新读取当前实例。替换实例时移除旧监听，卸载移除状态控件和全部监听。点击复用宿主 showSyncLog，无库时宿主会打开设置；未启用或缺该入口时进入原生设置。

## 验证

- static：已读官方发行代码并检查实际调用点，TypeScript 检查和0.7.5生产构建通过，git diff --check 通过。
- production_bytes_mock_api：syncStatus.test.ts 两组通过。覆盖所有状态、伪完成的连接中和未 ready、断线、浏览器离线、未知接口、异常抛出、启停换实例、重新前台、单控件跨视图移动、日志和设置入口及卸载。
- 未验证 physical_device_user。隔离接口验证不证明制作人各设备的实际联网同步已经完成，也不代表宿主内部接口未来版本保持不变。实际手机、平板与桌面体验由制作人确认。

制作会话完成后停笔回交，由主控衔接 Git 提交、正式 Release 与匿名安装包读回，制作会话不修改正式 Vault。
