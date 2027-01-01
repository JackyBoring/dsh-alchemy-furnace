# 看板空白根因与修复记录（2027-01-01）

## 现象
V4.2.2 看板可见；V5 之后打开「协作看板」tab 主区域完全空白，用户无法打开 DevTools。

## 定位方法（无 DevTools / 无截图权限）
1. 真实 React 18 + jsdom 无头复现 V5/V6 组件：均完整渲染（32KB DOM、零错误）→ 排除组件逻辑本身
2. 通过 CUA 辅助功能树观测宿主页面状态（Level 4 无干扰）
3. 在 client.js 的 apply / sessions 注入 / KanbanRoot 插入临时可见诊断标记（`KB:APPLY` → `KB:SESSIONS` → `KB:RENDER` → `KB:OK`），逐阶段缩小范围
4. 加 React ErrorBoundary 把真实子组件异常渲染进 fallback UI，由 AX 树读出

## 根因（两层）

1. **主因**：V5 新增的内联操作检查 `opAvailability` 直接读取 `REMOTE.subagents`。
   宿主 cordis 的 remote carrier 是按需注入代理，读取未显式 inject 的命名空间会抛
   `cannot get property "remote:subagents" without inject`，导致整个看板组件渲染失败。
   同类风险点还有 `REMOTE.workspaceFiles`（回放读取端）。
2. **隐患**：`KanbanRoot` 以普通函数调用 `KanbanView(props, SESSIONS, T)` 而非返回
   `h(KanbanView, ...)`；在宿主渲染器不把它作为 React 组件挂载时会触发 React #321
   （Invalid hook call）。改为返回 element，兼容两种渲染器。

## 修复

- 新增 `remoteNs(name)`：对 `REMOTE[name]` 做 try/catch 安全读取，异常返回 null → 优雅降级（按钮禁用+原因提示），不炸组件
- `KanbanRoot` 改为 `return h(KanbanView, Object.assign({}, props, { sessions, t }))`
- 移除全部诊断探针；最终冻结 md5 `22c866efe23c626ca5ad0c8d56829f86`（1948 行），门禁 283/283 全过
- 真实宿主 AX 树复核：LIVE / 推进: 评审 / 需要你介入 / 协作日志 / 动效总开关均渲染，诊断残留 0

## 流程沉淀（已回写编制）

- 插件访问宿主按需求注入的 Remote 命名空间时，一律走安全探测 helper，不直接读属性
- 组件注册必须返回 React element（`h(Component, props)`），不在注册组件体内直接调用含 hook 的函数
- 无 DevTools 场景下的诊断手法：临时可见标记 + ErrorBoundary fallback + AX 树读取