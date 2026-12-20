# Serv00 - 控制面板自动登录脚本

> 当前版本：**v1.0.0**（2026-12-21）｜[更新日志](CHANGELOG.md)｜[修复记录](docs/修复记录_2026-12-21.md)

## 使用方法
　　在 GitHub 仓库中，进入右上角`Settings`，在侧边栏找到`Secrets and variables`，点击展开选择`Actions`，点击`New repository secret`，然后创建一个名为`ACCOUNTS_JSON`的`Secret`，将 JSON 格式的账号密码字符串作为它的值，如下格式：  
```
[  
  { "username": "qinshihuang", "password": "linux.do", "panelnum": "0" },  
  { "username": "zhaogao", "password": "daqinzhonggong", "panelnum": "2" },  
  { "username": "heiheihei", "password": "shaibopengke", "panelnum": "3" }  
]
```
> 其中`panelnum`参数为面板编号，即为你所收到注册邮件的`panel*.serv00.com`中的`*`数值。

## 运行方式
- **定时自动运行**：每日北京时间 08:15（cron `15 0 * * *`，GitHub Actions 按 UTC 调度）自动执行。
- **手动运行**：进入 `Actions` 页，选择 `Login` 工作流，点击 `Run workflow` 即可立即执行。
- 若定时任务因仓库 60 天不活跃被 GitHub 自动禁用，推一个新提交或到 Actions 页手动启用即可恢复。

## 运行结果
　　每次运行结束后，登录结果会自动生成 JSON 并提交到仓库的 `data/` 目录：
- `data/latest.json` —— 最近一次运行的结果
- `data/login_result_<北京日期>.json` —— 按日期归档的历史结果

字段说明：

| 字段 | 含义 |
| :--- | :--- |
| `run_beijing` / `run_utc` | 本次运行时间（北京时间 / UTC） |
| `total` | 账号总数 |
| `success` / `failed` / `error` | 登录成功 / 密码错误或未登录成功 / 执行异常 的账号数 |
| `accounts[].status` | `success` 登录成功，`failed` 登录失败，`error` 执行异常 |
| `accounts[].error` | 失败原因（成功时为 `null`） |

> 结果文件不包含任何密码信息；`accounts.json` 仅存在于运行环境中，不会提交到仓库。

## 贡献
|姓名|主页|内容|
| :------------: | :------------: | :------------: |
|linzjian666|https://github.com/linzjian666|增加多面板支持|

## 参考信息
|  名称 |来源|地址|
| :------------: | :------------: | :------------: |
|Limkon|Github|https://github.com/Limkon|
