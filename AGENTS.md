<!-- RDFZ lesson integration -->
# 构思台平台接入说明

## 教师结果与构建

教师查看结果须从平台 `/lesson/<id>/results` 进入。普通页 `/lesson/<id>` 不注入 `context.teacher`，包括作者预览；本机课堂设置及其 PIN 不构成平台教师授权。服务端所有教师接口单独验证当前请求的 `context.teacher`。

本次延续已发布的自定义服务和数据结构。根 package.json 的真实 build 脚本执行 Vite 构建及 scripts/build-server.mjs；前端产物在 dist/public，Node 入口在 dist/server/index.cjs，官方运行时复制到入口旁的 rdfz-runtime/server.cjs。Vite 使用相对 base，首页在加载模块前补齐当前挂载目录，兼容没有尾斜杠的学生入口和教师挂载入口。不得在用户仓库另存平台部署配方、能力配置或学习字段定义。

GET /api/health 在鉴权和业务数据处理前返回，只读、不访问磁盘；启动过程不创建业务文件。需要由平台隔离构建环境完成实际构建、冷启动和资源冒烟验证。

## 学生登录与数据边界

首次加载只静默读取 api/session。学生登录按钮、切换身份按钮以及匿名主动提交才触发当前 frameElement 的 rdfz:lesson-identity 事件；初始化、关闭登录框和身份消息均不触发登录。

前端只接受同源父窗口的 rdfz:lesson-identity-changed 消息，按字段值去重。身份变化时立即清除旧会话、个人记录、教师结果和弹窗状态，取消所有在途业务请求，并通过请求代次检查丢弃迟到响应；保持 iframe 挂载，重新从服务端确认身份。消息内容本身不作为业务授权。

匿名本机草稿继续保存在原浏览器存储中，与已登录服务端记录分开，不因登录而自动认领。学生提交构思前需明确勾选当前草稿并主动提交。反馈表单随身份切换清空。清晰的学生登录按钮始终保留在平台业务入口。

服务端逐请求使用 context.student，保留 student / guest 类型；本人记录按平台 studentId 过滤，作者信息由服务端写入。教师结果、删除操作验证 context.teacher。业务目录始终为 context.dataScope.dataRoot 下的 argcore 子目录，延续 usage-feedback.json 和 submissions.json，不迁移或清空既有记录。缺少身份或数据作用域时不提供业务数据。

现有接口：GET api/session、GET api/my-records、POST api/feedback、POST api/submissions、GET api/teacher/overview，以及 DELETE api/teacher/feedback/:id 和 DELETE api/teacher/submissions/:id。浏览器请求保留当前教师或学生挂载前缀。

## 平台模型与并发锁

当前规则分析、提纲和评分业务不调用生成模型。预留服务端封装位于 integration/platform-model.js，导出 completeLessonModel(runtimeServices, messages, options)。未来业务须在当前请求处理函数中传入该请求的 runtimeServices；options 仅使用 maxTokens、timeoutMs、signal，非流式结果读取 content。不要加入供应商、模型名、temperature 或 API Key。该文件不由浏览器导入；若实际启用服务端模型业务，须同步将封装纳入服务端发布产物并接入请求调用点。

联网论据检索使用现有外部公开资料接口，属于检索而非平台模型能力；网络不可用时保留本地素材和手工构思，不把外部检索结果描述为平台模型生成。

withStoreWriteLock 仅包裹短暂本地读取、合并和原子写入。模型、lookupStudent 和其他网络请求必须在锁外执行；先读取快照，再在锁外完成调用，最后短时加锁读取最新记录并合并写回。未来异步任务必须在创建时固定 dataRoot 和所有者，读取结果时重新鉴权，不借用已经结束的请求身份。
