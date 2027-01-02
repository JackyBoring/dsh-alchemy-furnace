# 安装炼丹炉

## 1. 安装 UI 插件（必需）

### 方式 A：npm 安装（推荐，装完原生支持更新检查）

1. 打开 DSH → **Plugins（插件）** → **Add plugin（添加插件）**
2. 输入包名：`dsh-alchemy-furnace`
3. 点击应用，刷新页面；对话标签栏出现「**炼丹炉**」即安装成功

> 已发布到 npm：<https://www.npmjs.com/package/dsh-alchemy-furnace>；后续版本由 GitHub Actions 在打 `v<version>` tag 后经 Trusted Publishing（OIDC）自动发布。Installed 详情页原生提供「重新检查 / 已是最新版本 / 更新」，无需额外配置。

### 方式 B：直接从 GitHub 安装（无需 clone，仓库根即插件包）

1. 打开 DSH → **Plugins（插件）** → **Add plugin（添加插件）**
2. 粘贴下面的 GitHub 地址之一（无需 `path:` 子目录参数）：

   ```
   github:JackyBoring/dsh-alchemy-furnace#<commit>
   # 或跟随默认分支：
   github:JackyBoring/dsh-alchemy-furnace
   # 或完整 HTTPS 地址：
   https://github.com/JackyBoring/dsh-alchemy-furnace.git#<commit>
   ```

3. 点击应用，刷新页面；对话标签栏出现「**炼丹炉**」即安装成功

> 注意：裸写 `JackyBoring/dsh-alchemy-furnace` 会被当成 npm 包名并报 `not a package name the registry accepts`，必须带 `github:` 前缀或用完整 HTTPS URL。

### 方式 C：本地目录安装

clone 本仓库后，在 **Add plugin** 中选择仓库根目录。

版本要求：DSH `^0.4.0-rc.2`。不需要 npm install，不需要 API key，不需要改 `cordis.yml`。

开发者体检：在项目根运行 `node scripts/doctor.mjs`，一条命令校验门禁、发布清单、图标、市场索引与体积红线。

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

在 Plugins 中移除 `dsh-alchemy-furnace` 即可；只移除 Tab、样式与订阅，不删除任何数据。

## 5. 后续更新（无需重装，自己点更新）

插件包名就是 **`dsh-alchemy-furnace`**（Plugins 详情页显示的名字，与仓库同名；1.2.0 起从 `@local/alchemy-furnace` 改名，旧包需一次性重装为新包名）。Git 安装的包不会像 npm 包那样自动弹出 Versions 检查，按下面一次配置后即可在界面里识别更新：

1. **Plugins** → **Experimental plugins** → 打开 **Custom plugin indexes**
2. 出现 **Discover** 标签 → **Add index source**，填入：

   ```
   https://raw.githubusercontent.com/JackyBoring/dsh-alchemy-furnace/master/market-index.json
   # 或 CDN（@master 可能有缓存延迟；锁定当前版本：
   # https://cdn.jsdelivr.net/gh/JackyBoring/dsh-alchemy-furnace@feeb88b/market-index.json
   ```

3. 之后仓库发布新版本时，**Discover** 卡片会显示 **Update available / Update**，由你点击 **Update** 即可；确认弹窗会列出目标 commit，不会在后台静默替换。

> 为什么「已安装」详情页不像 npm 插件那样有「重新检查 / 已是最新版本」？那是 DSH 只对 registry 包开放的 Versions 检查；Git 包没有 Versions 区块，更新检测走 Discover + 市场索引。若需要完全一致的「已安装详情页版本检查」，需把插件发布到 npm registry（包名也会随之改变）。

> 维护者发版：更新 `package.json` 版本与 `releases.json`（version / commit / publishTimestamp），运行 `node scripts/build-market-index.mjs` 生成 `market-index.json`，推送 GitHub 即可；不要替使用者自动调用 `install_bundle`。
