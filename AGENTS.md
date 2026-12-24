# Project Overview

Cyber Egg：给国内用户看的静态看板，把各 AI 平台的邀请奖励、每日签到和邀请链接做成卡片，可筛选、可本地打卡；数据由 CI 每天核实、经作者审核后更新，部署在 egg.baiwumm.com（仓库 `baiwumm/cyber-egg`，作者：白雾茫茫丶）。技术栈是 Next.js 15 App Router + React 19 + Tailwind v4 + Looseleaf 组件，pnpm + Node 24，静态导出，EdgeOne Makers Git 集成部署。

关键事实（2026-12-24）：仓库处于「文档先行」阶段，只有本文件与 `docs/`，尚无代码。docs/design.md 里的命令、目录、依赖清单都是规划，脚手架落地后以实际为准并回写。需求真源是 docs/requirements.md，数据接口真源是 docs/data-contract.md。

# 优先级链

用户当前明确需求 > docs/requirements.md > 本文件 > 项目现有代码与架构 > 框架官方最佳实践

需求与既有规则冲突时：指出冲突、给出可选方案、等确认后再动。

# 修改原则

1. 先读再改：动哪类任务，先读「文档索引」里对应的文档。
2. 框架 API 以 `node_modules` 内随版本安装的类型定义和官方文档为准：写 Next.js、React、Tailwind、Looseleaf 的 API 之前先查，再落笔（脚手架落地后适用）。
3. 新增或升级依赖前，在交付说明里列明用途与版本，等作者同意再装（清单见 docs/design.md §8）。
4. `src/components/ui/` 与 `src/lib/ink/` 是 Looseleaf 落盘的代码，修改前在提交说明里写明理由（→ docs/design.md §6.3）。
5. 改 `data/` 时跑 `pnpm validate`；改奖励数值时在 `history` 末尾追加一条记录（→ docs/data-contract.md §8、§9）。
6. 交付前逐条对照 docs/requirements.md 对应 FR 的验收标准，通过几条、未过几条都写进交付说明。

# AI Workflow

1. 理解需求：对照 docs/requirements.md §0 的一句话需求，确认要做的事在范围内；范围外的需求先问。
2. 读对应文档：按「文档索引」把该读的读完再动手。
3. 列修改方案：改动点、影响面、验证方式，再动手。
4. 实现：只改必要文件。
5. 门禁（本步骤完成判据）：`pnpm gate` 退出码为 0；在分支上改了 `data/`，另跑 `pnpm validate:diff --base main`（提交时钩子会以 `HEAD` 为基准再查一次）。两条命令在 M1 脚手架落地后生效，落地前以文档评审代替。
6. 总结：改了什么、依赖项、验证结果、遗留事项。

# 文档索引（docs/）

本文件只放总纲与硬规则；专题规范按需阅读，**做对应类型的任务前必须先读对应文档**：

| 文档 | 内容 | 什么时候读 |
| --- | --- | --- |
| [docs/requirements.md](docs/requirements.md) | 一句话需求、目标 G1–G5、功能需求 FR-01 到 FR-10 与验收标准、非功能需求、里程碑 M0–M3 | 接到任何任务时；判断某件事在不在范围内 |
| [docs/design.md](docs/design.md) | 技术栈、架构、目录、渲染模型、字体、Looseleaf 接入、命令、依赖清单、测试、部署、安全 | 改代码、动构建或依赖、写测试、配置部署前 |
| [docs/ui-spec.md](docs/ui-spec.md) | 设计令牌、中文字体、字号、页面结构、卡片解剖、组件映射、状态、交互、编码级规则 | 写页面、写组件、改样式前 |
| [docs/data-contract.md](docs/data-contract.md) | 数据字段、字段权限、奖励结构、校验规则 V1–V8、初始录入清单 | 改 `data/`、写读取数据的代码、写核实脚本前 |
| [docs/ci-verification.md](docs/ci-verification.md) | 每日核实流水线：抓取、提取、校验 C1–C7、提交规则、PR 规范、失败处理 | 写核实脚本、改 `verify.yml`、处理核实 PR 前 |
| [docs/decisions.md](docs/decisions.md) | 决策记录 D1–D24，只追加 | 不确定「为什么这样定」时；要推翻某个决定前 |
| [docs/research.md](docs/research.md) | 实测事实 F1–F17，快照 | 需要依据时；M0 复核后在这里追加新行 |
| [docs/toolchain-quirks.md](docs/toolchain-quirks.md) | 症状 → 判据与处置 → 出处 | **任何修改前扫一遍**；遇到报错先查这里 |
| [docs/launch-runbook.md](docs/launch-runbook.md) | 上线前置条件、冒烟清单、回滚、日常运维 | 上线、处理核实 PR、新增平台前 |

# 勿推翻登记

以下是反直觉但承重的设计，重构时连原因一起保留（决策号见 docs/decisions.md）：

- 奖励数据只经 PR 进 main，CI 直推 main 的只有每隔 7 天一次的 `data/verification.json`。原因：模型会读错，作者合并是唯一的闸门（D9、D13）。
- 邀请链接、邀请码、领取步骤是锁定字段，核实脚本的 diff 碰到即整体作废。原因：防止 AI 改写作者的推广链接（D11）。
- 关闭核实 PR 等于拒绝，并记入拒绝名单。原因：否则被拒的变化每天重复弹出（D12）。
- 核实快照每隔 7 天才提交，不是每天。原因：每次推 main 消耗一次 EdgeOne 部署额度（D9）。
- `history` 是显式数组，构建期不读 git 历史。原因：托管平台的构建可能是浅克隆（D17）。
- 核实只读匿名可见的内容，被拦截就归入人工清单。原因：绕过风控有账号与法律风险，也留不下可审计的依据（D20）。

# 提交规范

- Conventional Commits，描述用中文，一次提交一个逻辑改动。
- **AI 参与的提交必须带 trailer**，纯人工改动不加。`Co-authored-by` 只写产品名加注册表邮箱，模型名只进 `Assisted-by` 的 `host:model`：

  ```text
  类型(scope): 中文描述

  Co-authored-by: <产品名> <注册表邮箱>
  Assisted-by: <产品名>:<模型名>
  ```

  产品名、邮箱和模型名以 `ai-commit-trailer` skill 的注册表为准，按实际运行本次会话的 Agent 解析，不照抄别的产品。模型名以用户界面显示的为准，不确定就问。装了这个 skill 时，提交前把信息存成文件并跑它的 `check`，退出码 0 才算通过。
- **`git push` 等作者明确指令**：每次推 main 都消耗一次 EdgeOne 部署额度。本地提交可以自由做。

# 密钥

- 唯一的密钥是 `HMS_API_KEY`（模型接口），只存在于 Infisical 项目 `cyber-egg`（环境 `prod`）和同名的 GitHub Actions Secret。
- 本机不保留 `.env`；需要密钥的命令写成 `infisical run --env prod -- <命令>`（`--env` 默认是 `dev`，漏写会取错环境）。
- 接口地址与模型名走 Actions Variable（→ docs/ci-verification.md §11）。
- 日志输出前先脱敏 `Authorization` 头。
