# 安装炼丹炉

## 1. 安装 UI 插件（必需）

### 方式 A：直接从 GitHub 安装（推荐，无需 clone）

1. 打开 DSH → **Plugins（插件）** → **Add plugin（添加插件）**
2. 粘贴下面的 Git spec（已锁定 commit 与 `bundle/` 子目录）：

   ```
   https://github.com/JackyBoring/dsh-alchemy-furnace.git#4ad2e45e4667208534fd3a46d9449dd696b67dfa&path:bundle
   ```

3. 点击应用，刷新页面；对话标签栏出现「**炼丹炉**」即安装成功

> 想跟随最新提交可把 `#` 后的 40 位 commit 换成 `master`，但生产使用建议锁定 commit，避免上游改动影响当前 profile。

### 方式 B：本地目录安装

clone 本仓库后，在 **Add plugin** 中选择仓库内的 `bundle/` 目录。

版本要求：DSH `^0.4.0-rc.2`。不需要 npm install，不需要 API key，不需要改 `cordis.yml`。

## 2. 安装角色技能与自动决策规则（推荐，获得完整协作能力）

只装 UI 时看板能打开但没有自动拆角色，需要补上这一步：

1. 把 `.agents/skills/` 下的六个角色目录复制到你的项目根目录 `.agents/skills/`（DSH 自动扫描），或用户全局 `~/.dsh/skills/`：
   `product-manager` / `ui-designer` / `developer` / `tester` / `reviewer` / `reflector`
2. 把 `AGENTS.md.template` 复制到 `~/.dsh/AGENTS.md`（全局生效）或项目根目录 `AGENTS.md`（项目生效）
3. 重启或新开一个会话

## 3. 开始使用

正常提需求即可，不需要说“多 Agent”或“按流程做”：

- 实现类 / 验收类需求 → 自动拆角色、建 Timeline 任务树、炼丹炉实时显示
- 问答 / 单文件小改 → 直接做，不走流程
- 想跳过流程 → 说「直接改」

三个节点会停下来等你确认：需求确认后、PRD 批准、交付前。

## 4. 卸载

在 Plugins 中移除 `@local/alchemy-furnace` 即可；只移除 Tab、样式与订阅，不删除任何数据。
