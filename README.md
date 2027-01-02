# 炼丹炉（Alchemy Furnace）

基于 DSH 的多 Agent 协作控制台：会话侧 Tab、角色状态卡、整棵需求树筛选、协作日志，以及六个角色技能组成的协作编制。

> 一句话：**装好后正常提需求，炼丹炉会自动开炉、派活、验收。**

## 目录结构

| 路径 | 作用 |
|---|---|
| `package.json` / `client.js` / `index.js` / `cordis.patch.yml` / `locale/` / `icon.svg` | DSH 插件包（仓库根即包），Add plugin 直接粘贴 GitHub 仓库地址 |
| `skills/` 与 `.agents/skills/` | 六个角色技能：product-manager / ui-designer / developer / tester / reviewer / reflector；`skills/` 内嵌进 npm 包并由 Host 自动注册 |
| `AGENTS.md.template` | 自动决策与流水线规范（去掉本机绝对路径） |
| `INSTALL.md` | 安装与使用说明 |
| `docs/design-and-history/` | 从 V4 到 V10 的设计、PRD、测试报告、UI 走查清单与空白根因记录 |
| `factory/` | 可选：本机无人值守调度实验（backlog / scheduler / worktree / snapshot），默认未启用 |

## 快速开始

见 [INSTALL.md](INSTALL.md)。

## 发布节奏

- 合并到 `master` → `doctor` 工作流跑确定性门禁并检查市场索引是否最新
- 推送 `v<version>` tag（如 `v1.4.0`）→ `publish npm` 工作流校验 tag / 版本 / 索引后，通过 **npm Trusted Publishing（OIDC）**自动发布到 npm，带 provenance，无需长期令牌
- npm 包：<https://www.npmjs.com/package/dsh-alchemy-furnace>（当前 1.4.0）

## 界面能力

- 等高 Agent 卡：角色 + 活动条（RUN/STALL/ENDED/IDLE + 正在执行什么）+ 上下文趋势 + 当前任务，点击进 Agent 详情抽屉
- 需求树筛选作用于**整棵需求树**，树内节点不筛选；需求树与列内倒序
- 机动 Agent 右侧折叠栏、阶段耗时折叠、终端式流式协作日志
- 蓝白科技主题跟随宿主深浅切换，动效总开关与低亮度挂件模式
- 无假入口：不显示宿主未授权的介入按钮

## 质量记录

 - 门禁 `tests/render-test.mjs` 491/491 全过；`node scripts/doctor.mjs` 一条命令跑全套发布体检；GitHub Actions `doctor` 工作流自动守门
- UI 走查节点见 [docs/design-and-history/ui-walkthrough-checklist.md](docs/design-and-history/ui-walkthrough-checklist.md)
- 空白视图根因与修复见 [docs/design-and-history/test-reports/blank-view-root-cause.md](docs/design-and-history/test-reports/blank-view-root-cause.md)
