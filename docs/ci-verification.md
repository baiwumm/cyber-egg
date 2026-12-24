# Cyber Egg · 每日核实流水线

> 本文定义 `verify.yml` 工作流与 `pnpm verify` 脚本的行为。**写核实脚本、改工作流、处理核实 PR 之前必须先读本文。**
> 接口定义在 [data-contract.md](data-contract.md)，本文只引用不重复。决策出处：D9–D14、D19、D22。

## 1. 目标与边界

流水线每天回答一个问题：各平台的公开页面上写的规则，和仓库里记的还一样吗？

它做四件事：抓取、提取、校验、提交。它不做的事：

- 不绕过登录、验证码或风控。被拦截的站点记为「不可达」并进人工清单（D20）。
- 不直接修改 main 上的奖励数据。改动只有一条路进 main：作者合并 PR（D9）。
- 不由模型决定是否修改。模型只输出「页面上写了什么」，是否构成变化由 §6 的校验规则决定（D13）。
- 不核实登录后才可见的内容。这部分靠人工确认，卡片上如实标出（research.md F12）。

## 2. 触发与运行环境

| 项 | 取值 |
| --- | --- |
| 工作流文件 | `.github/workflows/verify.yml` |
| 定时触发 | `cron: "30 1 * * *"`，即北京时间 09:30。避开整点是因为 GitHub 的定时任务在整点容易延迟（research.md F14） |
| 手动触发 | `workflow_dispatch`，输入 `slug`（可选，只跑一个条目）、`note`（可选，写进运行报告）和 `force`（可选，跳过拒绝名单） |
| PR 关闭触发 | `pull_request: types: [closed]`，仅 `ci/verify` 分支，用于登记拒绝（§7.3） |
| 运行环境 | `ubuntu-latest`，Node 24，pnpm；`timeout-minutes: 30` |
| 权限 | `permissions: contents: write, pull-requests: write, issues: write` |
| 并发 | `concurrency: group: verify, cancel-in-progress: false`，同一时刻只有一个核实在跑 |
| 浏览器 | 每次运行时执行 `pnpm exec playwright install --with-deps chromium` |

步骤顺序：

1. 检出 main；取回 `ci/state` 分支（没有则视为空状态）。
2. 安装依赖。
3. 执行 `pnpm verify`，产出运行报告、拟议变化、是否到快照期的判断。
4. 有拟议变化：创建或更新 PR（§8）。
5. 距上次快照满 7 天：提交 `data/verification.json` 到 main（§7.4），与当天有没有拟议变化无关。
6. 推送 `ci/state`；上传运行报告与截图为 artifact（保留 30 天）。

## 3. 流程总览

```mermaid
flowchart TD
  T["定时 09:30（北京时间）或手动触发"] --> F["抓取 verifyUrl<br/>page：直接 HTTP；browser：Playwright；manual：只查存活"]
  F --> R{"可达且拿到文本？"}
  R -- 否 --> U["不可达<br/>连续 3 天进待处理 Issue"]
  R -- 是 --> X["模型结构化提取<br/>每个结论附原文片段"]
  X --> V["校验 C1–C7"]
  V -- 未通过 --> Q["不确定<br/>连续 3 天进待处理 Issue"]
  V -- 通过 --> P["拟议变化<br/>指纹在拒绝名单里则跳过"]
  P --> D{"有拟议变化？"}
  D -- 是 --> PR["创建或更新 PR<br/>分支 ci/verify"]
  D -- 否 --> NS["不建 PR"]
  PR --> W{"距上次快照满 7 天？"}
  NS --> W
  W -- 是 --> CM["提交 data/verification.json 到 main"]
  W -- 否 --> NOP["不提交"]
  PR --> M{"作者操作"}
  M -- 合并 --> OK["留在 main 上的变化生效，自动部署"]
  M -- 合并（分支上改回一部分） --> RJ["被改回的变化记入拒绝名单"]
  M -- 关闭 --> RJ2["全部变化记入拒绝名单"]
```

## 4. 抓取层

| `method` | 做法 | 产出 |
| --- | --- | --- |
| `page` | HTTP GET，桌面浏览器 User-Agent，`Accept-Language: zh-CN`，跟随跳转，超时 20 秒 | 状态码、最终地址、去掉脚本和标签后的可见文本 |
| `browser` | Playwright 打开，等 `domcontentloaded`，再等网络空闲（上限 10 秒），停留 1.5 秒后取 `document.body.innerText` | 同上，另加整页截图 |
| `manual` | 只发一次请求看状态码 | 状态码 |

抓取规则：

- 全局并发 2，同一域名两次请求之间间隔 1 到 2 秒。
- 「不可达」的判定：非 2xx、超时、TLS 错误、浏览器崩溃。403、429 或落到验证码页面也算不可达，原因记为 `blocked`。
- 可见文本超过 8000 字符时裁剪：保留开头 1500 字符，再取关键词（邀请、签到、积分、Credits、Tokens、智点、额度、奖励、好友）前后各 600 字符的窗口，合并重叠部分。
- 每个条目的原始 HTML 或文本、截图都进 artifact，供审核 PR 时对照。

## 5. 提取层

### 5.1 请求配置（D13）

| 项 | 取值 |
| --- | --- |
| 地址 | `POST {LLM_BASE_URL}/v1/chat/completions`，OpenAI 兼容 |
| 认证 | `Authorization: Bearer $HMS_API_KEY` |
| 模型 | 环境变量 `LLM_MODEL`，默认 `deepseek-v4.1-flash-free` |
| 参数 | `stream: false`、`temperature: 0`、`max_tokens: 1200`。开启 JSON 模式（`response_format: { "type": "json_object" }`），2026-12-24 实测该接口支持（research.md F15a） |
| 超时 | 单次请求 60 秒。2026-12-24 实测单次响应 4 到 20 秒不等，并发时其中一个请求排队到 20 秒（F15a） |
| 重试 | 失败后退避重试 3 次（5 秒、15 秒、45 秒）；仍失败则本次运行失败 |
| 并发 | 同时最多 2 个请求。更高的并发没有测过，不要调高 |

### 5.2 提示词契约

系统提示的参考实现：

```
你是数据核对员。给你一条平台的当前记录和它公开页面的文本。
只根据页面文本判断每个字段的当前取值；页面没有写到的字段标为不可见。
每条结论必须附上页面原文的连续片段作为依据，逐字照抄，不改写、不拼接。
不要推测，不要使用页面之外的知识。只输出 JSON。
```

用户消息包含三部分：条目的当前奖励字段（JSON）、裁剪后的页面文本、要检查的字段清单。

### 5.3 输出结构

```json
{
  "rewards": [
    { "field": "invite.newUser", "visible": true, "amount": 200, "unit": "智点", "detail": "…", "evidence": "受邀好友可领200智点" }
  ],
  "status": { "value": null, "evidence": null },
  "endsAt": { "value": null, "evidence": null },
  "requirements": [{ "tag": "redeem-code", "evidence": "…" }],
  "notes": "页面提到了记录里没有的活动，建议人工看一下"
}
```

| 字段 | 说明 |
| --- | --- |
| `rewards[].field` | 取 `invite.newUser`、`invite.inviter`、`checkin` 之一 |
| `rewards[].visible` | 页面上是否写了这项奖励。`false` 时其余取值为 `null` |
| `rewards[].evidence` | 页面原文的连续片段，80 字符以内 |
| `status.value` | 只在页面明确写了活动结束或暂停时给 `ended` 或 `paused`，否则为 `null` |
| `requirements[].tag` | data-contract.md §6 的取值，必须有原文依据 |

脚本把输出与当前记录比对（归一口径见 data-contract.md §5），以下情况构成一条拟议变化：

- `amount` 或 `unit` 与当前值不同。
- 当前为 `null` 而页面写出了奖励，例如平台新增了签到。
- 页面明确写了活动结束或暂停，且与当前 `status` 不同。
- `endsAt` 与页面写明的截止日不同。
- 门槛标签需要增删，且有原文依据。

当前有值而页面没写到（`visible: false`）不构成变化，只是该字段在本次运行里不可见。

## 6. 校验层

一条模型结论要通过 C1–C7 才成为拟议变化。没通过的按下面「处置」一列执行，各条的处置不一样：有的让条目变成「不确定」，有的只是丢掉这一条结论。

| # | 校验 | 不过时的处置 |
| --- | --- | --- |
| C1 | 输出能解析成 JSON，并符合 §5.3 的结构 | 重试一次；仍不过则该条目为「不确定」 |
| C2 | 每条 `evidence` 去掉空白差异后，是页面文本的子串 | 这条结论作废，该条目为「不确定」 |
| C3 | 归一化后新旧值确实不同 | 丢弃这条结论，按未变处理，不计入 streak |
| C4 | 拟议改动只涉及 data-contract.md §4 的可提请字段和 `history` 追加 | 整个条目的拟议作废，该条目为「不确定」 |
| C5 | `amount` 是非负有限数，`unit` 非空 | 降为不确定 |
| C6 | 指纹不在拒绝名单里（§7.3） | 跳过，不进 PR，按未变处理，不计入 streak |
| C7 | 单次运行的拟议变化不超过 12 条 | 全部降为不确定，写进待处理 Issue。页面改版常会造成大面积误读，这条是刹车 |

合并 PR 之前另有两道：`pnpm validate:diff --base main` 通过（data-contract.md §9 的 V6、V8），以及站点 CI 全绿。

## 7. 提交层

### 7.1 单个条目的结论

| 抓取结果 | 模型结论 | 条目结论 | 写入状态 |
| --- | --- | --- | --- |
| 可达且有文本 | 无拟议变化 | `unchanged` | 记录可见字段 |
| 可达且有文本 | 有通过校验的拟议变化 | `changed` | 拟议进入 PR |
| 可达且有文本 | 有结论，但 C1、C2、C4、C5 或 C7 没通过 | `uncertain` | `uncertainStreak` 加 1 |
| 可达且有文本 | 有结论，只在 C3 或 C6 被丢弃 | `unchanged` | 记录可见字段，streak 不变 |
| 不可达 | — | `unreachable` | `unreachableStreak` 加 1 |
| `method` 为 `manual` | — | `unchanged`（只代表链接可达） | 可见字段为空 |

结论变干净时对应的 streak 归零。

### 7.2 一次运行的结论

| 条件 | 动作 |
| --- | --- |
| 有拟议变化 | 创建或更新 PR（§8），不提交 main |
| 距 `data/verification.json` 的 `snapshotAt` 满 7 天 | 提交 `data/verification.json` 到 main。这一步和当天有没有拟议变化无关，所以连续多天有 PR 时快照不会一直推后 |
| 以上都不满足 | 不提交 main |
| 有条目 `uncertainStreak` 或 `unreachableStreak` 达到 3 | 创建或更新「待人工核实清单」Issue（§9） |
| 模型接口重试后仍失败 | 工作流失败，不产生任何提交 |

### 7.3 拒绝名单（D12）

一个核实 PR 里，合并后留在 main 上的变化算采纳，其余的都算拒绝。拒绝有两种发生方式：

- 作者关闭 PR 且不合并：里面的全部变化被拒绝。
- 作者在 PR 分支上把某条变化改回原值再合并：只有这一条被拒绝。

两种情况工作流都会把被拒绝变化的指纹追加到 `ci/state` 的 `rejected`。关闭的情形由 `pull_request: closed` 事件直接登记。合并的情形在合并后由下一次运行登记：它把 main 上的当前值和上次运行提出的拟议逐条对比，提出过、但没有留在 main 上的，就是被拒绝的。

下一次运行算出的指纹如果命中名单，这条变化被跳过。页面给出的新值再次变化时指纹随之改变，变化会重新进 PR。作者也可以手动触发并勾选 `force` 输入，跳过名单重新提出。

### 7.4 周快照

`data/verification.json` 由 CI 整体重写：`snapshotAt` 取当天，`entries` 取 `ci/state` 里每个条目的最近结论。提交信息为 `chore(verify): 核实快照 YYYY-MM-DD`，作者为 `github-actions[bot]`。

这次推送会让 EdgeOne 部署一次，这是有意为之：看板上的核实日期靠它刷新（D9）。

## 8. PR 规范

| 项 | 取值 |
| --- | --- |
| 分支 | `ci/verify`，每次运行从 main 重建后强推（`--force-with-lease`） |
| 目标分支 | `main` |
| 标题 | `data(verify): 2026-12-25 核实发现 3 处变化` |
| 标签 | `verify` |
| 正文 | 变化明细表、不确定项、不可达项、审核方式、运行记录与 artifact 链接，末尾附机器可读块 |

变化明细表的列：平台、字段、旧值、新值、置信度、原文依据。

审核方式写在正文里，三种操作对应三种结果：

| 操作 | 结果 |
| --- | --- |
| 直接合并 | 全部采纳 |
| 在 PR 分支上改 `data/platforms/*.json` 后合并（例如只采纳一部分、修正措辞） | 以合并的内容为准。被改回原值的变化算拒绝，记入拒绝名单（§7.3）。合并前 CI 会重新跑 `validate:diff` |
| 关闭 PR 不合并 | 全部拒绝，变化记入拒绝名单 |

PR 里的每个被改条目都带同日期的 `history` 条目，`verification.lastConfirmedAt` 改为运行日期、`source` 改为 `ci`。

在 PR 分支上只采纳一部分时，对每个要剔除的变化做三件事，否则 `validate:diff` 的 V6 会报错：

1. 把该字段的值改回原值。
2. 删掉 PR 为这个字段追加的那条 `history` 条目。
3. 这个条目如果一条变化都不剩了，把 `verification.lastConfirmedAt` 和 `source` 也改回原值。

## 9. CI 状态分支 `ci/state`

文件与字段见 data-contract.md §12.2。规则：

- 只有核实工作流写这个分支，人只读。
- 每次运行结束时推送，无论有没有产生 PR 或快照。
- 推送方式是强制推送到孤儿分支，与 main 没有共同历史。
- EdgeOne 只构建 main，这个分支不会触发部署（D10）。

「待人工核实清单」是唯一一个滚动 Issue，标题固定，标签 `verify`。正文是一张表：平台、现象（不确定 / 不可达）、连续天数、最近一次的原文片段或状态码。条目结论变干净后从表里移除，表空了就关闭 Issue；下次再出现时重新打开或新建。它只提醒，不改数据。

## 10. 失败处理与告警

| 现象 | 处置 | 作者会看到 |
| --- | --- | --- |
| 某个条目不可达 | 记 streak，不改数据 | 连续 3 天后出现在待处理 Issue |
| 某个条目结论不确定 | 记 streak，不改数据 | 同上 |
| 模型接口限流或 5xx | 退避重试 3 次 | 仍失败则工作流失败，GitHub 发失败通知邮件 |
| 输出不是合法 JSON | 重试一次 | 该条目降为不确定 |
| 拟议变化超过 12 条 | 整体降为不确定 | 待处理 Issue，正文注明「疑似页面改版」 |
| 推送 `ci/state` 或 main 失败 | 工作流失败 | 失败通知邮件；不重试推送，下次运行会重新生成 |
| 连续多日没有任何结论 | 不特殊处理 | 待处理 Issue 逐日累加天数 |

## 11. 密钥与配置（D14）

| 位置 | 名称 | 内容 | 谁来配 |
| --- | --- | --- | --- |
| GitHub Actions Secret | `HMS_API_KEY` | 模型接口密钥 | 作者，`gh secret set HMS_API_KEY --repo baiwumm/cyber-egg` |
| GitHub Actions Variable | `LLM_BASE_URL` | `https://100milionseek.top` | 作者，`gh variable set LLM_BASE_URL --body "https://100milionseek.top"` |
| GitHub Actions Variable | `LLM_MODEL` | `deepseek-v4.1-flash-free` | 作者，`gh variable set LLM_MODEL --body "deepseek-v4.1-flash-free"` |
| Infisical 项目 `cyber-egg`，环境 `prod` | `HMS_API_KEY` | 同一个密钥，供本地运行 | 作者，`infisical init` 后在控制台录入 |

2026-12-24 的现状：前三项已配置并验证可用（research.md F15a）；Infisical 项目尚未创建。

密钥不进仓库、聊天和日志。脚本只从环境变量读取，日志里对 `Authorization` 头做脱敏。

## 12. 手动运行

| 场景 | 命令 |
| --- | --- |
| 本地全量，只出报告 | `infisical run --env prod -- pnpm verify` |
| 本地跑单个条目 | `infisical run --env prod -- pnpm verify --slug qoder-cn` |
| 在 Actions 页面跑 | `gh workflow run verify.yml` 或页面点 Run workflow；只跑一条时填 `slug` |
| 跳过拒绝名单重新提出 | 手动触发时勾选 `force` |

本地运行一律是只读语义：产出报告到 `runs/<日期>.json`，不建 PR、不推送。需要落盘结果时加 `--write-local`，改动只留在工作区，由作者决定是否提交。

## 13. 测试要求

核实脚本的逻辑用 Vitest 做单元测试，页面样本存为固定文件，测试不联网。

| 覆盖点 | 测试内容 |
| --- | --- |
| 归一化 | 「3,000」「¥10.00」「2000 万」的解析与 data-contract.md §5 一致 |
| C2 | 引文不是页面子串时降为不确定；空白差异不影响判定 |
| C3 | 值相同不产生变化；`null` 变有值产生变化；有值变不可见不产生变化 |
| C4 | diff 里出现锁定字段时整个条目的拟议作废 |
| C6 | 指纹命中名单时跳过；新值变化后指纹不同、重新提出 |
| C7 | 13 条拟议全部降级 |
| history | 每条拟议变化生成一条同日期、同字段路径的 history 条目 |
| 结论表 | §7.1、§7.2 的每一行各有一个用例 |
| PR 正文 | 机器可读块与拟议变化一一对应；关闭 PR 后名单正确追加 |

## 14. M0 验证清单

M0 结束时逐项写结论，回写本文档与 data-contract.md §11。第 2、3 项要先用上密钥，密钥与变量的配置见 launch-runbook.md §1。

| # | 验证项 | 通过标准 | 结论 |
| --- | --- | --- | --- |
| 1 | 在 `ubuntu-latest` 上对 21 个条目各探测一次（`page` 与 `browser` 两种方式都试） | 每个条目有状态码、是否被拦截、可见文本里有没有规则；据此定下每个条目的 `method` | 待验证 |
| 2 | 模型接口 | 非流式可用；是否支持 `response_format` JSON 模式有结论；并发 2 不触发限流；单次延迟有实测值 | 本机通过（2026-12-24，F15a）。在 runner 上复测一次 |
| 3 | 端到端提取 | 用 WPS 灵犀的页面文本跑一次，输出符合 §5.3，引文逐字匹配 | 本机通过（2026-12-24，F15a）。在 runner 上复测一次 |
| 4 | 令牌权限 | `GITHUB_TOKEN` 能推 `ci/state`，能推 main 的快照提交，能建 PR 与 Issue | 待验证 |
| 5 | 定时偏差 | 在 M2 观察至少 3 次定时运行的实际启动时间 | 归入 M2 |

第 1 到 4 项属于 M0，第 5 项属于 M2。第 2、3 项已于 2026-12-24 在作者本机通过，但本机在国内网络、runner 在海外，所以要在 runner 上各复测一次。
