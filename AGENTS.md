<!-- RDFZ lesson integration -->
# 构思台宿主接入说明

本仓库已升级为 `rdfz.ai` **服务桥接模式**（`kind: "service"`、`bridge: true`、`schoolData: true`、`useRuntime: true`），构建产物为：

- 静态前端：`dist/public/`（由根目录 Vite + React 构建，`base: './'`）
- 服务端入口：`dist/server/index.cjs`（由 `scripts/build-server.mjs` 复制，同时打包官方 `rdfz-runtime/server.cjs` 至 `dist/server/rdfz-runtime/server.cjs`）
- 健康检查：`GET /api/health`（零磁盘写入、无需登录与 `dataScope`）
- 构建命令：`pnpm install --frozen-lockfile && pnpm run build`

> 兼容说明：若在未接入平台后端的纯静态环境中打开（`GET api/session` 不可用），前端自动保留原问卷星外部反馈链接与本地 `localStorage` 草稿，不报错、不影响浏览。

## 权限与存储约定

- 服务端入口 `server/index.cjs` 通过官方 `rdfz-runtime/server.cjs` 的 `startLessonApplication` 启动，零启动写盘。
- 业务数据保存在 `context.dataScope.dataRoot` 下的 `argcore/` 目录（`usage-feedback.json`、`submissions.json`），写操作通过 `withStoreWriteLock` 加锁并原子落盘（临时文件 + rename）。
- 严格以每次请求的 `context.student` / `context.teacher` 校验权限，绝不信任客户端自报的姓名、学号、角色或本地 PIN：
  - `GET /api/health`：健康探针（只读无副作用）。
  - `GET /api/session`：读取当前会话（匿名 / 学生 / 访客 / 教师）。
  - `GET /api/my-records`：仅已登录学生/访客，只返回本人提交的反馈与构思。
  - `POST /api/feedback`：仅已登录学生/访客，写入使用反馈。
  - `POST /api/submissions`：仅已登录学生/访客，写入构思作业与提纲。
  - `GET /api/teacher/overview`：仅从平台管理后台 `/_teacher/<scope>/` 进入的教师可访问，返回全量汇总统计、反馈列表与构思作业列表。
  - `DELETE /api/teacher/feedback/:id`、`DELETE /api/teacher/submissions/:id`：仅教师可删除。

## 前端身份协议与教师后台

- `argument-workshop/assets/platform-backend.js` 根据 `location.pathname` 动态推导相对 API 前缀，禁止硬编码 `/lesson-app/<lessonId>/`。
- 页面初始化仅静默调用 `GET api/session`，不主动派发 `rdfz:lesson-identity`；仅在用户主动点击「学生登录」或未登录时点击提交按钮才唤起平台登录弹窗。
- 监听同源父窗口 `rdfz:lesson-identity-changed` 消息并去重；身份变化时中止在途请求、清空个人记录缓存并无刷新重读会话。
- 当 `api/session` 返回 `role === 'teacher'`（平台「打开管理后台」挂载的 `/_teacher/_shared/` 或 `/_teacher/<classId>/`）时，自动渲染全屏 **ArgCore 论核 · 教师管理后台**（统计卡片、使用反馈、构思作业、提纲预览、CSV/Markdown 导出、删除与「预览学生端」切换）。
