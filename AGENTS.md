<!-- RDFZ lesson integration -->
# 构思台宿主接入说明

本仓库采用 shared 静态免构建接入。发布 argument-workshop/index.html 及 assets 目录，useRuntime=false、bridge=false、schoolData=true。不发布根目录开发入口、文档、截图或 integration 服务端示例。仓库根目录的 Vite/React 入口另有 build 脚本，当前配方直接采用已提交的独立静态成品，无需构建或新增依赖。

## 保留的教学与存储行为

构思、聊天、结构检查、标题候选、论据助手和教练均为本地规则，没有供应商模型请求或 Key 配置。材料、草稿、论据库、主题和自检清单沿用原 localStorage 键，仅保存在当前浏览器，不代表已同步至宿主或按平台学生隔离。当前这些本机操作不要求登录，也不因身份读取失败而停用。管理员总览仅查看本机设计说明和构思状态，不授予平台教师权限。

入口保留原脚本顺序与事件绑定。新增身份模块独立加载，不等待身份再渲染。页面导航使用 #/、#/workshop、#/admin，不跨文档，因此普通入口及教师入口的往返均保留当前文档和挂载前缀。平台教师路径 `/_teacher/` 会在前端进入教师管理后台；普通 `#/admin` 仍使用本机 PIN。CSS 与脚本均相对实际 index.html 加载；没有新增子页。

## 预留的主动登录函数

argument-workshop/assets/lesson-identity.js 已由实际静态入口加载。当前没有受身份保护的业务，所以不添加按钮、不调用 requestLogin，也不拦截本机保存。

未来业务模块可显式导入：

```js
import { getIdentity, confirmIdentity, requestLogin } from './lesson-identity.js';

async function onProtectedSubmitClick() {
  const identity = await confirmIdentity();
  if (!identity.confirmed || !identity.student) {
    requestLogin();
    return;
  }
  // 在这里提交给未来的业务 API；服务端仍须独立校验权限。
}
```

以上相对路径适用于同在 assets 的模块。getIdentity() 返回 {confirmed, student} 的副本；confirmIdentity() 从当前课件根下的 _identity 重新确认身份。挂载根由身份模块自身 URL 推导，保留教师前缀，不依赖文档尾斜杠或硬编码课件 ID。

requestLogin() 仅在用户主动操作中派发一次 rdfz:lesson-identity 事件。启动、刷新、身份读取、关闭登录框及收到快照都不会主动打开登录框。模块先监听宿主消息再读取身份，同时核验消息来源和同源；按身份字段值去重快照。首次或发生变化的快照触发重新读取，立即清空旧身份并取消旧请求，迟到响应不能覆盖新身份。不刷新 iframe，不清除原本与平台身份无关的本机记录。

未来需要身份的界面可以监听 window 上的 rdfz:workshop-identity 事件，在 confirmed=false 或身份变化时清空自己的受保护数据并取消请求。登录取消后保持原页，让学生再次主动操作。身份未确认或没有学生时必须停止受保护提交，不能读取或写入受保护数据；宿主快照和浏览器状态均不能替代服务端鉴权。

## 预留的服务端模型函数

integration/platform-model.js 导出 completeLessonModel(runtimeServices, messages, options)，返回平台非流式结果的 content。当前流程不调用它，该模块不属于 publicFiles，不向浏览器发布或打包。

未来启用真实模型时，必须增加服务端桥接并调整配方为 service、bridge=true、useRuntime=true，将官方 rdfz-runtime/server.cjs 打包进入实际发布的服务入口依赖目录。业务请求内调用示例：

```js
const content = await completeLessonModel(
  runtimeServices,
  [{ role: 'user', content: '请分析当前论证结构。' }],
  { maxTokens: 1200, signal: request.signal }
);
return Response.json({ content });
```

runtimeServices 和 request 必须来自同一次 startLessonApplication 业务处理请求，不能保存后用于响应结束后的任务。图像内容使用 {type:'image',image:{data,mimeType}}；不配置供应商 Key、模型名或 temperature。未来新增按身份提交或教师功能时，服务端每次请求使用 context.student、context.teacher 校验所有者与角色，确认身份后才使用 context.dataScope.dataRoot 保存业务数据；当前静态模式不创建这些服务或存储。

## 检查范围

本次仅按源码核对静态入口、资源引用、hash 导航、本机存储、规则引擎和宿主身份接入路径。未运行仓库脚本、安装依赖、执行构建或进行浏览器测试。
