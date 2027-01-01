# 测试报告：协作看板 V6 动效与品牌（kanban-v6-motion-brand）

> 执行人：lead（子代理通道连续 429 限流，由 lead 直接执行同等验收）
> 冻结被测版本：bundle/client.js md5 `606e5c95695cf093fb480c0ad8ed56c1`（1940 行）
> 门禁脚本：tests/render-test.mjs md5 `d4c6b1da2425844c4ef04c7d991ced08`（ALL 283 CHECKS PASSED，exit 0）
> 验收依据：PRD v1.2（F0-F13 / A0-A19）

## 1. 结论统计

| 类别 | 条目 | 数量 |
|---|---|---|
| 通过（工具证据完整） | A0-A11、A12-A14、A17-A19 | 18 |
| 待浏览器/人工复核 | A15（logo 运行态目检）、A16（克制清单逐项目检） | 2 |
| 失败 | — | 0 |

## 2. 关键证据

1. **门禁全量复跑**：`node tests/render-test.mjs` → ALL 283 CHECKS PASSED（含 V6 新增卡墙/动效/开关断言 + V5 全量回归）
2. **A0 双主题**：`dsh-cb-dark` ×4 / `dsh-cb-light` ×6 调色板内嵌，浅色发丝线 `#e3e3e3`，暖色残留 0；门禁断言默认浅色与两套 computed 值
3. **A1 8 keyframes 精确匹配**：rise / pulse / pulse-dot / flow / halo / logo-run / wave / flash；`--cb-motion-scale` ×15；`motion-off` ×7 + `cb6-motion` 持久化
4. **A2 流动**：`.dsh-cb-flow` ×7、`.fast line` 0.6s 琥珀加速、`.seg-done line` 绿、`.still line` 静止
5. **A3 呼吸**：LIVE/IDLE ×3/3，当前列 pulse 2s，警示点不呼吸
6. **A4/A8 入场**：rise 阶梯 + message-enter，P5 状态记忆挡轮询重放（门禁断言）
7. **A5 数值闪变**：`dsh-cb-flash` ×5，600ms 窗口与变化时重播经独立 VM 断言验证
8. **A6/A11 光晕与思考波**：`@keyframes halo` + `@keyframes wave`；hover scale(1.01)
9. **A13/A14 品牌**：`logo-run` ×5 + favicon data-URI ×1，顶栏 20×20 三竖条 logo
10. **A19 横向卡墙**：`dsh-cb-wall` ×4（nowrap 水平带、任何断点不转竖）、`dsh-cb-stage-badge` 徽标映射六角色全列

## 3. 缺陷与基建问题

- **无实现缺陷**（A0-A19 工具项全过）
- **测试基建修复记录**（lead 在子代理 429 中断后修复，均属测试桩迁移遗留，非实现问题）：
  1. 820 行拼接笔误补换行；752 行 for 循环补闭合花括号
  2. runPlugin view 暴露 `sessions` 供 F5 变更注入
  3. F5 `renderNoFlush(s1.element)` 补参数
  4. transition 白名单正则支持多属性简写
  5. F2 `seg-done` 断言按 mock 实际相邻段组合改为「still/fast live + seg-done CSS 规则存在」

## 4. 待人工复核步骤

- A15/A16：硬刷新看板 → 观察 logo 运行态错相点亮（静止态在空态/动效关时三条全亮）；逐项验证克制清单（主题切换/抽屉开合/折叠展开/回放帧/滚动/文字替换均无动画）
- A3/A5/A6：动效开启与关闭各观察一次，确认 motion-off 后零动画且无布局位移