# `hotfix-regression-loop` — 热修复 → 跨端回归测试 → 不可变补丁发版闭环

## 适用场景
当线上或提审阶段发现缺陷时，调度 AgentTeams 在隔离 worktree 完成最小修复、运行跨端全量回归测试、统一递增五端 Build 号、提交 PR 合入 `main` 并打不可变补丁 Tag。

## 执行 DAG
`t1-repro` → `t2-isolated-fix` → `t3-5platform-regression` → `t4-human-gate` → `t5-tag-and-report`

## 一键启动提示词
```text
/agent-teams --profile hotfix-regression-loop 在隔离 worktree 修复问题并跑通五端回归测试，统一递增 Build 号提交 PR 合入 main，待人工审批后打不可变补丁 Tag。
```
