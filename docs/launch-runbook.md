# Cyber Egg · 上线手册

> 本文是 Cyber Egg 项目 AI 协作文档之一，总纲与核心原则见根目录 [AGENTS.md](../AGENTS.md)。
> 涉及首次上线、冒烟验证、回滚与日常运维。**执行上线、处理核实 PR、新增平台之前先读本文。**
> 按手册执行，人在不在场都能重复。步骤的顺序就是执行顺序。部署相关的步骤（§1 第 6、7 项和 §2）在 M0 到 M2 完成之后才做，那之前不创建 EdgeOne 项目。

## 1. 前置条件清单

「现状」一列是 2026-12-24 的情况，每完成一项就更新。

| # | 项 | 现状 | 什么时候需要 | 操作 | 谁做 |
| --- | --- | --- | --- | --- | --- |
| 1 | 仓库 `.gitignore` | 没有 | M1 | M1 脚手架带入。在此之前仓库目录里不放任何密钥文件 | M1 |
| 2 | Infisical 项目 `cyber-egg`，环境 `prod`，含 `HMS_API_KEY` | 未创建 | M0（本地跑核实脚本时） | `infisical login` 后新建项目并录入密钥；本机执行 `infisical init --project-id <项目 id>` | 作者本人（D14） |
| 3 | GitHub Actions Secret `HMS_API_KEY` | **已配置**（2026-12-24），已验证可用 | M0 | 需要更换时：`gh secret set HMS_API_KEY --repo baiwumm/cyber-egg`，按提示粘贴 | 作者 |
| 4 | GitHub Actions Variable `LLM_BASE_URL` | **已配置**（2026-12-24） | M0 | 需要更换时：`gh variable set LLM_BASE_URL --body "<新地址>"` | 作者或 Agent |
| 5 | GitHub Actions Variable `LLM_MODEL` | **已配置**（2026-12-24） | M0 | 需要更换时：`gh variable set LLM_MODEL --body "<新模型名>"` | 作者或 Agent |
| 6 | EdgeOne Makers 项目 | 未创建 | M3 | 控制台导入 GitHub 仓库 `baiwumm/cyber-egg`；构建命令 `pnpm build`，输出目录 `out`，Node 24，pnpm 12（D4） | 作者在控制台操作 |
| 7 | 域名 `egg.baiwumm.com` | 域名已备案，子域未解析 | M3 | EdgeOne 控制台添加自定义域名，按它给出的目标在腾讯云 DNS 添加 CNAME，等证书签发 | 作者在控制台操作 |
| 8 | `gh` 的 `workflow` scope | 缺 | 按需 | 仅当需要用 `gh` 操作工作流时：`gh auth refresh -h github.com -s workflow`（research.md F1） | 作者 |

M0 到 M2 不需要 EdgeOne 项目，第 6、7 项到 M3 再做。M0 的模型接口验证（ci-verification.md §14 第 2、3 项）用到第 3 到 5 项，这三项已经配好。只有要在本机跑核实脚本时才需要第 2 项，可以等到 M2 再配。

## 2. 首次上线步骤

1. 确认 §1 的第 1 到 5 项完成。
2. 本地跑 `pnpm gate`，全绿；打开 `out/index.html` 确认页面正常。这是首次部署前对静态产物的最后一道检查。
3. 完成 §1 第 6 项，在 EdgeOne 控制台导入仓库。导入后先不要绑定域名，等下一步确认部署成功。
4. 提交并推送 main（推送等作者指令）。EdgeOne 自动构建。
5. 在 EdgeOne 控制台确认三件事：构建用的是 pnpm 12 和 Node 24；构建成功且产物来自 `out/`；预览地址能打开首页，纸纹和手绘线正常显示。这一步通过，就说明静态导出在 EdgeOne 上可用（research.md F10）。
6. 上一步不通过时：构建命令或输出目录不对，就在控制台改成 `pnpm build` 和 `out`；控制台没有自动识别 pnpm，就手动指定包管理器与版本；改完重新部署。
7. 完成 §1 第 7 项，等待域名生效。
8. 按 §3 跑冒烟清单。
9. 手动触发一次 `verify.yml`，确认能跑完并产出运行报告。首次运行可能提出拟议变化，例如有道龙虾首页写的活动与录入数据不是同一个（research.md F13），这属于正常，按 5.2 审核。
10. 冒烟全部通过后，把 requirements.md 的项目状态改为「已上线」，本文档 §1 的现状列同步更新。

## 3. 冒烟验证清单

每一项都要在真实环境里看，不以「应该可以」放过。

- [ ] `https://egg.baiwumm.com/` 返回 200，证书有效。
- [ ] 首页卡片数等于数据条目数（上线时 21）。
- [ ] 任选 3 个详情页能打开，标题与数据一致；一个不存在的 slug 返回 404 页。
- [ ] 用不挂代理的国内网络（手机 4G）打开首页：桌面底色、纸纹、中文字体都正常显示。
- [ ] 「复制链接」可用；二维码用手机能扫出邀请链接。
- [ ] 勾选一个打卡，刷新后仍是已签。
- [ ] 响应头：HTML 没有被长缓存；`/_next/static/` 下的资源是长缓存；CSP 头符合 design.md §11，纸纹没有被拦。
- [ ] 页脚的两句披露、署名与链接齐全（D24）。
- [ ] Actions 里有一次成功的 `verify.yml` 运行，artifact 里有运行报告。
- [ ] 第一次周快照之后，卡片上的核实日期随之更新（这条要等到上线满 7 天）。

## 4. 回滚

| 对象 | 做法 |
| --- | --- |
| 站点代码 | EdgeOne 控制台的部署记录里回退到上一个部署。入口位置在 M3 上线时确认并补到这里 |
| 代码与数据（已推送） | `git revert <提交>` 后推送 main，等 EdgeOne 自动部署 |
| 只回滚某条数据 | 改回 `data/platforms/<slug>.json` 里的值，在 `history` 末尾追加一条记录，提交 |
| 核实脚本出错 | 先 `gh workflow disable verify.yml` 停掉定时，修好再 `gh workflow enable verify.yml` |

核实脚本造成的错误数据到不了线上：它只走 PR，合并前有人看过（D9）。

## 5. 日常运维

### 5.1 每天

工作流 09:30 运行。打开 GitHub 通知，三种结果：

| 看到什么 | 做什么 |
| --- | --- |
| 没有 PR、没有 Issue | 不用管 |
| 一个 `data(verify): … 核实发现 N 处变化` 的 PR | 按 5.2 审核 |
| 「待人工核实清单」Issue 有更新 | 按 5.3 处理 |

### 5.2 审核核实 PR

1. 读 PR 正文的变化明细表，逐行看「原文依据」一列。
2. 有疑问的点开运行记录里的 artifact，对照页面截图或文本。
3. 三种操作选一种：直接合并（全部采纳）；在 PR 分支上改数据文件后合并（部分采纳或修正措辞）；关闭不合并（全部拒绝，D12）。

关闭 PR 后，同样的变化在页面再次变化之前不会再来。想让它重新提出，手动触发工作流并勾选 `force`。

只采纳一部分时，在 PR 分支上把不要的那条改回原值再合并。改法见 ci-verification.md §8，漏改其中任何一步，合并前的校验都会报错。被改回原值的那条同样进入拒绝名单，不会在第二天重新提出。

### 5.3 处理「待人工核实清单」

Issue 里的是脚本拿不准或打不开的条目。

1. 打开对应平台的页面，人工看规则。
2. 确实变了：改 `data/platforms/<slug>.json`，在 `history` 末尾追加一条 `by: "human"` 的记录，`verification.lastConfirmedAt` 改为当天、`source` 改为 `human`。
3. 没变：不用改数据。条目下一次结论变干净后会自动从 Issue 里移除；一直打不开的，把 `verification.method` 改成 `manual`。
4. 改完跑 `pnpm validate` 再提交。

### 5.4 新增一个平台

1. 复制 `data/platforms/_template.json` 为 `data/platforms/<slug>.json`，按 data-contract.md §3 填写，`history` 写一条首次收录。
2. 有海报的话压缩到 200 KB 以内，放 `public/posters/`。
3. 跑 `pnpm validate`，提交。不需要改组件代码（requirements.md NFR-06）。
4. 第二天的核实会自动把它纳入。

### 5.5 修改邀请链接或邀请码

这些是锁定字段，只有人工提交能改（D11）。直接编辑 `data/platforms/<slug>.json` 的 `invite.url` 或 `invite.code`，在 `history` 里追加一条记录，跑 `pnpm validate` 后提交。

### 5.6 更换模型或轮换密钥

| 改什么 | 改哪里 |
| --- | --- |
| 模型 | `gh variable set LLM_MODEL --body "<新模型名>"` |
| 接口地址 | `gh variable set LLM_BASE_URL --body "<新地址>"` |
| 密钥 | 先更新 Infisical，再 `gh secret set HMS_API_KEY --repo baiwumm/cyber-egg` |

## 6. 故障处置

| 现象 | 判据 | 处置 |
| --- | --- | --- |
| 工作流连续失败 | Actions 页面 `verify.yml` 的运行记录全红，失败邮件 | 看失败步骤的日志。模型接口问题按 5.6 处理；推送失败不重试，下次运行会重新生成 |
| 看板上的核实日期超过 10 天没更新 | 卡片上的「已核实」标记全部退回「人工确认 · 旧日期」 | 查 `data/verification.json` 的 `snapshotAt` 和最近几次运行。快照没提交有两个原因：`GITHUB_TOKEN` 推送被拒（ci-verification.md §14 第 4 项），或者 `snapshotAt` 到现在还不满 7 天 |
| 线上页面样式缺失 | 纸纹、手绘线不显示 | 先查 CSP 响应头，再查 toolchain-quirks.md 的对应行 |
| 部署额度消耗异常 | EdgeOne 控制台的部署次数多于预期 | 查 main 的提交记录。除人工提交外，只应有每周一次的 `chore(verify)` |

## 7. 应急开关

| 要停什么 | 命令 |
| --- | --- |
| 每日核实 | `gh workflow disable verify.yml` |
| 恢复 | `gh workflow enable verify.yml` |
| 只跑一条 | `gh workflow run verify.yml -f slug=<slug>` |

工作流停掉期间数据不会变，看板照常访问，只是核实日期不再更新。
