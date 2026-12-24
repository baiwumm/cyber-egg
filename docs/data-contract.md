# Cyber Egg · 数据契约

> 本文是 CI（每日核实）与站点之间唯一的接口定义。字段、权限、校验规则只在这里定义，其他文档引用章节号。
> 读者：改 `data/` 的人或 Agent、写站点渲染代码的人、写核实脚本的人。**动这三类任务前必须先读本文。**

## 1. 用途

- 站点在构建期读取 `data/`，生成卡片、详情页和核实状态。
- 核实工作流读取 `data/` 得到「当前口径」，把页面上的新信息与之比对，产出 PR 或快照。
- 校验规则（§9）同时服务于 `pnpm validate`、pre-commit 和 CI，是机器门禁的一部分（D15）。

契约变更规则：字段只增不删；新增字段必须可选或有默认值；枚举新增取值时同步更新 §9 的规则与测试。

## 2. 文件布局

| 路径 | 谁写 | 内容 | 入 main 的方式 |
| --- | --- | --- | --- |
| `data/platforms/<slug>.json` | 人或 CI（经 PR） | 单个入口的全部内容与历史 | 人工提交，或作者合并核实 PR |
| `data/verification.json` | CI | 各入口最近一次核实结论的快照 | CI 直推 main，距上次快照满 7 天才提交一次，至多每周一次 |
| `data/categories.json` | 人 | 分类顺序与显示名 | 人工提交 |
| `public/posters/<slug>.<ext>` | 人 | 邀请海报图片 | 人工提交 |
| 分支 `ci/state` | CI | 逐日结论、连续异常天数、拒绝名单、运行报告 | CI 直接推送该分支，不触发部署（D10） |

## 3. 条目字段字典

一条入口一个文件。下表「权限」列的取值见 §4。

| 字段 | 类型 | 必填 | 权限 | 说明 |
| --- | --- | --- | --- | --- |
| `schemaVersion` | `number` | 是 | 锁定 | 当前为 `1`，契约升级时递增 |
| `slug` | `string` | 是 | 锁定 | 与文件名一致，小写字母、数字、连字符 |
| `product` | `string` | 是 | 锁定 | 归并同一产品，如 `qoder`。同一产品的国内版和国际版取值相同 |
| `edition` | `"cn" \| "intl" \| null` | 是 | 锁定 | 版本。只有一个版本的产品为 `null` |
| `name` | `string` | 是 | 锁定 | 展示名，如「Qoder 国内版」 |
| `category` | `"coding" \| "office" \| "infra"` | 是 | 锁定 | 分类，显示名与顺序取自 `data/categories.json` |
| `summary` | `string` | 是 | 锁定 | 一句话介绍，40 字以内 |
| `status` | `"active" \| "paused" \| "ended"` | 是 | 可提请 | 活动状态，口径见 §7 |
| `startsAt` | `string \| null` | 是 | 可提请 | 活动开始日 `YYYY-MM-DD`，未知为 `null` |
| `endsAt` | `string \| null` | 是 | 可提请 | 活动截止日 `YYYY-MM-DD`，未知为 `null`（D23） |
| `officialUrl` | `string` | 是 | 锁定 | 官网地址 |
| `invite` | `object \| null` | 是 | 混合 | 没有找到邀请活动时整体为 `null` |
| `invite.url` | `string \| null` | 是 | 锁定 | 作者的邀请链接 |
| `invite.code` | `string \| null` | 是 | 锁定 | 邀请码，没有链接只有码的平台用 |
| `invite.poster` | `string \| null` | 是 | 锁定 | 海报路径，如 `/posters/qoder-cn.png` |
| `invite.newUser` | `Reward \| null` | 是 | 可提请 | 被邀请的新用户所得 |
| `invite.inviter` | `Reward \| null` | 是 | 可提请 | 邀请人所得 |
| `checkin` | `Reward \| null` | 是 | 可提请 | 每日签到所得；没有签到活动为 `null` |
| `requirements` | `string[]` | 是 | 可提请 | 门槛标签，取值见 §6 |
| `steps` | `string[]` | 是 | 锁定 | 领取步骤，按顺序，每步一句 |
| `caveats` | `string[]` | 是 | 锁定 | 门槛与注意事项 |
| `verification` | `object` | 是 | 混合 | 见下方说明 |
| `verification.method` | `"page" \| "browser" \| "manual"` | 是 | 锁定 | 核实方式（D19） |
| `verification.verifyUrl` | `string` | 是 | 锁定 | 探测地址，默认不带邀请参数（D22） |
| `verification.lastConfirmedAt` | `string` | 是 | 可提请 | 最近一次人工确认的日期 |
| `verification.source` | `"article" \| "human" \| "ci"` | 是 | 可提请 | 最近一次确认的来源 |
| `history` | `HistoryEntry[]` | 是 | 追加 | 只追加，规则见 §8 |

示例（节选，完整字段见上表）：

```json
{
  "schemaVersion": 1,
  "slug": "zhipu-bigmodel",
  "product": "bigmodel",
  "edition": null,
  "name": "智谱开放平台",
  "category": "coding",
  "summary": "智谱的模型开放平台，邀请奖励是模型 Tokens",
  "status": "active",
  "startsAt": null,
  "endsAt": null,
  "officialUrl": "https://open.bigmodel.cn/",
  "invite": {
    "url": "https://www.bigmodel.cn/invite?icode=…",
    "code": null,
    "poster": "/posters/zhipu-bigmodel.png",
    "newUser": { "amount": 2000, "unit": "万 Tokens（GLM-5.3-Flash）", "detail": "仅限该模型，不是通用余额；需完成实名认证", "verified": "confirmed" },
    "inviter": { "amount": 2000, "unit": "万 Tokens（GLM-5.3-Flash）", "verified": "confirmed" }
  },
  "checkin": null,
  "requirements": ["realname"],
  "steps": ["通过邀请链接注册", "完成实名认证", "双方各得 2000 万 GLM-5.3-Flash Tokens"],
  "caveats": ["Tokens 只能用于 GLM-5.3-Flash 一个模型"],
  "verification": {
    "method": "browser",
    "verifyUrl": "https://www.bigmodel.cn/invite",
    "lastConfirmedAt": "2026-12-22",
    "source": "article"
  },
  "history": [
    {
      "date": "2026-12-22",
      "field": "initial",
      "from": null,
      "to": null,
      "note": "首次收录，来源：博客文章《AI 平台积分盘点：签到、邀请奖励能领多少》，数据截至 2026-12-22",
      "by": "human"
    }
  ]
}
```

## 4. 字段权限（D11）

| 权限 | 含义 | 字段 |
| --- | --- | --- |
| 锁定 | 只有人的提交能改。核实脚本产出的 diff 里出现这些字段即整体作废（§9 V8） | `schemaVersion`、`slug`、`product`、`edition`、`name`、`category`、`summary`、`officialUrl`、`invite.url`、`invite.code`、`invite.poster`、`steps`、`caveats`、`verification.method`、`verification.verifyUrl` |
| 可提请 | CI 可以在 PR 里提出新值，合并后才生效 | `status`、`startsAt`、`endsAt`、`invite.newUser`、`invite.inviter`、`checkin`、`requirements`、`verification.lastConfirmedAt`、`verification.source` |
| 追加 | CI 只能在数组末尾加条目 | `history` |

作者本人改锁定字段走普通提交，不需要走核实 PR。流程见 launch-runbook.md §5。

## 5. 奖励结构 Reward

```ts
type Reward = {
  amount: number | null;             // 主数值；查不到具体数额时为 null
  unit: string | null;               // 单位，见下方词表
  detail?: string;                   // 条件、分档、上限，自由文本，可为空
  verified: "confirmed" | "pending"; // pending = 文章标「待核实」
};
```

三种「没有」要分清，界面上的显示各不相同（ui-spec.md §9）：

| 写法 | 含义 | 卡片显示 |
| --- | --- | --- |
| `checkin: null` | 没有这项奖励，或没找到记录 | 「—」 |
| `{ "amount": null, "verified": "pending", "detail": "…", … }` | 有这项奖励，数额待核实 | 「待核实」 |
| `{ "amount": 0, "unit": "积分", … }` | 奖励确实为零（一般不会出现） | 「0 积分」 |

「待核实」只显示这三个字，不显示单位：数额未知时单列一个单位没有意义。`amount` 有值时显示「数值 + 单位」，有 `detail` 时跟在后面。

单位词表（推荐值，校验不强制）：`积分`、`Credits`、`智点`、`额度`、`元`、`万 Tokens`（在 `unit` 里写明模型）。数量级词（万）写进单位，`amount` 保持纯数字。

数值归一口径，站点与核实脚本共用同一份实现：

- 去掉千分位逗号，「3,000」得 `3000`。
- 全角数字与全角负号转半角。
- 「¥59」「¥10.00」的数值为 `59`、`10`，单位为 `元`。
- 「2000 万 Tokens」的数值为 `2000`，单位为 `万 Tokens`。
- 「最高 12000 积分」的数值为 `12000`，「最高」以及条件写进 `detail`。

排序只在单位相同的条目之间比较 `amount`；单位不同的条目按单位分组，不跨组比较。

## 6. 门槛标签

| 取值 | 显示 | 用于 |
| --- | --- | --- |
| `realname` | 需实名认证 | 智谱开放平台 |
| `desktop` | 需登录桌面端 | Trae 国内版、商汤小浣熊 |
| `mobile` | 需登录移动端 | 商汤小浣熊 |
| `subscribe` | 需付费订阅 | Qoder 国内版、国际版 |
| `redeem-code` | 需手动填邀请码 | QuWork、百度搭子、WPS 灵犀、有道龙虾 |
| `overseas` | 需海外网络环境 | Qoder 国际版、WorkBuddy 国际版 |
| `task` | 需完成任务 | 商汤小浣熊、WorkBuddy 国内版 |
| `payment` | 邀请人奖励需好友付费 | Qoder、WorkBuddy 国内版 |
| `limited` | 限时活动 | Qoder 国内版（签到） |
| `new-user-only` | 仅限特定新用户 | WPS 灵犀 |

标签的显示名只在站点代码里维护一份（`src/lib/requirements.ts`），数据里只存取值。CI 可以凭页面原文提请增删标签。

## 7. 核实信息与状态口径

### 7.1 活动状态

| 数据 | 口径 |
| --- | --- |
| `status: "active"` | 活动进行中 |
| `status: "paused"` | 活动暂停或页面已下线、暂时领不到 |
| `status: "ended"` | 活动已结束 |
| `endsAt` 早于当天日期 | 已到期。构建期按构建日期渲染，页面挂载后按读者本地日期更新 |

CI 不直接把 `status` 改成 `paused` 或 `ended`，除非页面原文明确写了活动结束；链接连续 3 天不可达只进 Issue，不改数据（ci-verification.md §7）。

### 7.2 核实方式

| `verification.method` | 含义 | 每次运行做什么 |
| --- | --- | --- |
| `page` | 直接抓取就能在 HTML 里读到规则 | 抓取 HTML，取可见文本，交给模型提取 |
| `browser` | 要执行脚本才渲染出内容 | 用 Playwright 打开 `verifyUrl`，等页面稳定后取可见文本，交给模型提取 |
| `manual` | 规则要登录后才看得到 | 只检查 `verifyUrl` 是否可达，不做提取 |

初始分层见 §11，M0 在 GitHub runner 上复核后调整。

### 7.3 运行时结论（`data/verification.json`）

逐次的核实结论不写进条目文件，统一放在 `data/verification.json`，格式见 §12。卡片上的核实标记按下表推导，规则实现只有一处（`src/lib/verification.ts`）：

| 条件 | 显示 |
| --- | --- |
| `method` 为 `manual` | 「人工确认 · {lastConfirmedAt}」 |
| 该条目在 `data/verification.json` 里没有记录 | 「未核实」 |
| 该字段在上次运行的可见字段里，结论为未变，且 `lastCheckedAt` 距今在 10 天内 | 「已核实 · {lastCheckedAt}」 |
| 结论为不确定 | 「待人工确认」 |
| 结论为不可达 | 「链接异常」 |
| 其余（字段不可见、`lastCheckedAt` 超过 10 天、没有结论） | 「人工确认 · {lastConfirmedAt}」 |

两个日期各有来源：`lastCheckedAt` 取自 `data/verification.json`，由 CI 的周快照更新；`lastConfirmedAt` 是条目自己的字段，由作者合并核实 PR 或人工确认时更新。「距今」在构建期按构建日期算，页面挂载后按读者本地日期重算。

卡片上只显示「已核实」的前提是周快照在正常提交。快照停更超过 10 天后，所有标记会退回「人工确认」，这本身就是看得出的异常信号（→ launch-runbook.md §6）。

可见字段按字段路径记，例如页面只写了签到规则时，`checkin` 可见而 `invite.newUser` 不可见。同一条目的两行奖励因此可以带不同的核实标记。

## 8. history 规则（D17）

```ts
type HistoryEntry = {
  date: string;                          // YYYY-MM-DD
  field: string;                         // 字段路径，如 "checkin.amount"；首次收录为 "initial"
  from: string | number | null;          // 旧值
  to: string | number | null;            // 新值
  note: string;                          // 一句话说明
  by: "human" | "ci";                    // 谁做的
};
```

- 数组按日期升序，新条目追加在末尾，已有条目不改不删（§9 V8）。
- 奖励字段（§4 可提请字段中的 `invite.newUser`、`invite.inviter`、`checkin`）发生变化时，必须有同日期、同字段路径的条目（§9 V6）。
- 首次收录写一条 `field: "initial"` 的条目，`note` 里注明来源与数据截止日期。
- 详情页的「变更历史」直接渲染这个数组，按日期倒序。

## 9. 校验规则

每条规则有编号，单元测试按编号命名（`tests/unit/contract-v1.test.ts` 等）。

| # | 规则 | 何时检查 |
| --- | --- | --- |
| V1 | 文件符合 §3 的 Zod schema：类型、必填、枚举取值 | `pnpm validate`、构建、pre-commit |
| V2 | `slug` 与文件名一致 | 同上 |
| V3 | `slug` 全仓唯一；`product` + `edition` 组合唯一 | 同上 |
| V4 | `officialUrl`、`invite.url`、`verification.verifyUrl` 是 `https://` 开头的合法 URL；`invite.poster` 指向的文件存在于 `public/posters/` | 同上 |
| V5 | 奖励自洽：`amount` 是非负有限数或 `null`；`amount` 非 `null` 时 `unit` 非空；`amount` 为 `null` 时 `verified` 必须是 `pending` 且 `detail` 非空 | 同上 |
| V6 | 奖励字段相对基准版本发生变化时，存在同日期、同字段路径的 history 条目，且 `from`、`to` 与前后值一致 | 基准 = pre-commit 里的 HEAD、CI 里的目标分支 |
| V7 | 日期是合法的 `YYYY-MM-DD`；`endsAt` 不早于 `startsAt`；`history` 日期升序 | `pnpm validate` |
| V8 | 基于基准版本的 diff：`history` 只在末尾增加；由 CI 产出的 diff 不含锁定字段 | 同 V6；CI 产出的 diff 还要过 ci-verification.md §6 的 C4 |

由 CI 产出的 diff 是否含锁定字段，脚本写文件前自己就知道，所以 C4 在运行时就能拦住，V8 是合并前的第二道。

`pnpm validate` 跑 V1、V2、V3、V4、V5、V7。V6、V8 需要基准版本，由 `pnpm validate:diff --base <ref>` 执行。两个基准用途不同：提交时钩子用 `--base HEAD`，检查本次暂存的改动相对上一个提交是否合规；CI 和合并前用 `--base main`，检查整条分支相对主干的累积改动。

## 10. slug 命名与文件模板

- slug 用产品英文名的小写形式，多个版本加 `-cn`、`-intl` 后缀。
- 新建条目从 `data/platforms/_template.json` 复制（M1 时创建），填完跑 `pnpm validate`。
- `verifyUrl` 的选择顺序：不带邀请参数的活动页 → 官网首页。两者都不可用时填官网地址并把 `method` 设为 `manual`。

## 11. 初始录入清单

来源是博客文章（F3），数据截至 2026-12-22。`method` 是按 2026-12-24 匿名探测给的初始值（F12），**待 M0 复核**。

| slug | 名称 | product | edition | 分类 | method | 海报 |
| --- | --- | --- | --- | --- | --- | --- |
| `zhipu-bigmodel` | 智谱开放平台 | `bigmodel` | — | coding | browser | 01 |
| `trae-cn` | Trae 国内版 | `trae` | cn | coding | browser | — |
| `qoder-cn` | Qoder 国内版 | `qoder` | cn | coding | browser | 02 |
| `qoder-intl` | Qoder 国际版 | `qoder` | intl | coding | browser | 03 |
| `minimax-code` | MiniMax Code | `minimax` | — | coding | browser | — |
| `phanthywork` | PhanthyWork | `phanthywork` | — | coding | page | — |
| `workbuddy-cn` | WorkBuddy 国内版 | `workbuddy` | cn | office | browser | 04 |
| `workbuddy-intl` | WorkBuddy 国际版 | `workbuddy` | intl | office | browser | — |
| `qwen-work` | 千问办公 | `qwen` | — | office | browser | — |
| `quwork` | QuWork | `quwork` | — | office | browser | — |
| `baidu-dumate` | 百度搭子 Dumate | `dumate` | — | office | page | — |
| `wps-lingxi` | WPS 灵犀 | `wps-lingxi` | — | office | page | 05 |
| `sensetime-raccoon` | 商汤小浣熊 | `raccoon` | — | office | page | 06 |
| `doubao-work` | 豆包工作 | `doubao` | — | office | browser | — |
| `youdao-lobster` | 有道龙虾 LobsterAI | `lobsterai` | — | office | page | — |
| `autoclaw` | AutoClaw 龙虾 | `autoclaw` | — | office | browser | — |
| `loomy` | Loomy | `loomy` | — | office | browser | — |
| `antdigital-maas` | 蚂蚁数科 | `antdigital` | — | infra | browser | — |
| `moi` | MOI（MatrixOne Intelligence） | `moi` | — | infra | browser | — |
| `dcs-cloud` | DCS Cloud | `dcs` | — | infra | browser | 07 |
| `tark-yuanzhou` | TArk 元舟 | `tark` | — | infra | page | — |

合计 21 条：coding 6、office 11、infra 4；`checkin` 非空 15 条；`invite` 为 `null` 的 2 条（MiniMax Code、豆包工作）；`endsAt` 有值的 1 条（蚂蚁数科，2026-12-31）。

## 12. `data/verification.json` 与 CI 状态文件

### 12.1 `data/verification.json`（main 分支，每周快照）

```json
{
  "schemaVersion": 1,
  "snapshotAt": "2026-12-31",
  "entries": {
    "zhipu-bigmodel": { "lastCheckedAt": "2026-12-31", "outcome": "unchanged", "visible": ["invite.newUser", "invite.inviter"] },
    "loomy": { "lastCheckedAt": "2026-12-31", "outcome": "unchanged", "visible": [] }
  }
}
```

| 字段 | 说明 |
| --- | --- |
| `snapshotAt` | 本快照生成日期，也是判断「距上次快照是否满 7 天」的依据 |
| `entries.<slug>.lastCheckedAt` | 最近一次得到结论的日期 |
| `entries.<slug>.outcome` | `unchanged` / `changed` / `uncertain` / `unreachable` 四选一 |
| `entries.<slug>.visible` | 上次运行在页面上读到的字段路径数组；`method` 为 `manual` 时恒为空数组 |

每个条目都应该在 `entries` 里有记录。构建时缺记录不报错，该条目的核实标记显示「未核实」（§7.3）。

### 12.2 CI 状态分支 `ci/state`

| 文件 | 内容 | 保留 |
| --- | --- | --- |
| `state.json` | `updatedAt`；`entries`（每个条目的最近结论、`unreachableStreak`、`uncertainStreak`）；`rejected`（拒绝名单：`fingerprint`、`slug`、`field`、`from`、`to`、`rejectedAt`、`pr`）；`issueNumber`（待处理 Issue 的编号） | 长期 |
| `runs/<日期>.json` | 当次运行的完整报告：每个条目的抓取结果、模型原始输出、校验结论 | 60 天 |

指纹算法：`sha256(slug + "\n" + field + "\n" + 旧值 + "\n" + 新值)`，旧值取 main 上的当前值。用法见 ci-verification.md §7。
