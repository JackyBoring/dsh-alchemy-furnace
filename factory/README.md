# 软件工厂（V8）

把“有人值守的流水线”升级为“常驻工厂”：**项目级持久 backlog + 定时调度唤醒 + worktree 隔离 + 结果回写**。

## 组成

| 文件 | 作用 |
|---|---|
| `backlog.json` | 项目级持久任务队列（跨会话存活），字段：`id/title/repo/priority/status/dependsOn/note/runId/summary` |
| `scheduler.mjs` | 调度 CLI：`tick/list/add/start/done/fail/retry` |
| `worktree.mjs` | 为 git 子仓库创建/合并/移除任务 worktree（分支 `factory/<taskId>`） |
| `snapshot.mjs` | 流水线结束时把状态帧写入 `<workspace>/.kanban/snapshots/<sessionId>/`（看板回放/对比读取） |
| `history.jsonl` | 每次 done/fail 的追加日志（运行历史） |

## 调度循环（无人值守）

DSH 定时任务（`schedule_create`，`new_once` 新会话）按周期唤醒，提示语让会话执行：

```sh
node factory/scheduler.mjs tick         # 队列空 → QUEUE_EMPTY，结束本轮
node factory/scheduler.mjs start <id>   # 有任务 → 标记 active
# 按 ~/.dsh/AGENTS.md 与 agent-team 编制执行任务（六角色 + Timeline + 门禁）
node factory/scheduler.mjs done <id> --summary "..."   # 或 fail <id> --reason "..."
node factory/snapshot.mjs write --session <sessionId> --file <frame.json>
```

## worktree 隔离

工作区根目录不是 git 仓库；已存在的 git 子仓库（如 `zyzt-scripts`、`zyzt-ui-new` 等）可用 worktree 隔离：

```sh
node factory/worktree.mjs create zyzt-scripts B-001   # → factory/worktrees/zyzt-scripts-B-001，分支 factory/B-001
# developer 子 Agent 在上述 worktree 目录里改代码、自测
node factory/worktree.mjs merge zyzt-scripts B-001     # 合并回仓库当前分支
node factory/worktree.mjs remove zyzt-scripts B-001 --delete-branch
```

看板插件本身在 `.dsh-created-plugins/`（工作区根，非 git 仓库），无 worktree 隔离需求——按插件 bundle 流程改 + 门禁即可。