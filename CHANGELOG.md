# 炼丹炉更新日志

## 1.5.4

 - Agent 卡百分比文案改为「上下文占用（非进度）」，并加悬浮说明：模型上下文窗口占用率，80% 变黄、90% 变红，不代表任务完成进度。
 - 门禁 491/491；Feature Map 记录该常见误读。

## 1.5.3

 - 更新随包展示详情 `docs/DETAIL.zh.md` / `docs/DETAIL.md`：去掉旧「手动选择 bundle 目录 / 手动装技能」说法，明确安装后零配置、技能自动注册、AGENTS.md 幂等合并。

## 1.5.2

 - 技能注册改用 Cordis 标准 `ctx.inject(['skills'], ...)`，与 DSH 宿主注入规则一致，确保真实环境零配置自动注册六个角色。
 - `doctor` 同步使用注入桩校验。

## 1.5.1

 - `~/.dsh/AGENTS.md` 已存在时改为幂等合并：用 `<!-- alchemy-furnace:begin/end -->` 标记块插入或更新炼丹炉规则，保留用户原有内容；若已手动拷过相同模板则就地转为标记块，避免重复。
 - `doctor` 增加 AGENTS.md 合并（保留/幂等/更新）校验。

## 1.5.0

 - 六个角色技能内嵌进 npm 包，Host 半通过 `ctx.skills.register` 自动注册；首次加载自动在缺失时生成 `~/.dsh/AGENTS.md`，安装后零手动配置。
 - `doctor` 增加内嵌技能自动注册断言；`scripts/doctor.mjs` 全过。

## 1.4.0

 - 协作日志新增关键词筛选（匹配正文与角色、实时计数、空结果提示、一键清除），只影响展示，不改 append-only 与新日志提示语义。
 - 新增 GitHub Actions `doctor` 工作流：push/PR 自动跑确定性门禁并校验 `market-index.json` 是否与版本清单一致。
 - 门禁扩到 490/490；Feature Map 同步更新。

## 1.3.0

 - 吸收土豆姐（@poteto）确定性工程方法：新增行为级 `docs/feature-map.md`、`scripts/doctor.mjs` 一条命令门禁与 `evolution-state.json` 防膨胀红线。
 - 修复 `stageDurations` 读取 `ev.time` 而非 `ev.event.time` 的 bug，阶段耗时与瓶颈恢复真实数据；顶栏常驻瓶颈提示（折叠阶段耗时也可见）。
 - tester / developer 技能补 shift left 与 Feature Map 扫描顺序；门禁 484/484。

## 1.2.0

 - 包名统一为无 scope 的 `dsh-alchemy-furnace`（与仓库同名，对齐 DSH 内置/官方插件的命名风格）；插件行 id 同步为 `dsh-alchemy-furnace:kanban`。
 - 提供 `market-index.json` 与重建脚本，支持在 Discover 中由用户自行点击更新。

## 1.1.0

 - 重绘插件图标：36×36 透明背景炼丹炉（炉鼎 + 蓝色丹火），符合 DSH artwork 规范，去掉旧版 64×64 底板方框。
 - 需求树标题新增真实完成进度 `done/total` 与蓝色进度条（无障碍 `progressbar`），按节点实际状态计算；整棵需求树筛选语义不变。
 - 门禁扩到 480/480（新增图标与进度断言）。

## 1.0.1

- 收紧发布文件清单：GitHub 安装副本只带插件运行文件与 `docs/DETAIL*.md`，不再把设计/测试/走查历史归档打进包里（也消除了归档中一处本机路径泄漏）。
- 仓库根即插件包，安装无需 `&path:bundle`；安装说明明确 `github:` 前缀为必需。
- 需求树筛选保持整棵需求树粒度，树内节点永不筛选；顶部名称与图标统一为「炼丹炉」。

## 1.0.0

- 首个公开版本：会话侧「炼丹炉」Tab、角色状态卡与活动条、整棵需求树筛选、终端式流式协作日志、蓝白科技主题跟随宿主深浅、六个角色技能与自动决策规则模板。
