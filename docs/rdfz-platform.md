# ArgCore × rdfz.ai 互动课件接入清单

对应《学生互动课件操作指引》第 8 页（ArgCore 论核）与第 12–16 页平台流程。

## 一、代码侧：第 8 页要求

| 要求 | 当前状态 |
| --- | --- |
| 根目录 Vite + React 正式入口 | `index.html` + `src/App.jsx` + `src/main.jsx` |
| 复用 `workshop.js` 归类和结构检查规则 | `src/legacy.js` 按顺序加载 `data.js`、`workshop.js`、`app.js` |
| 卡片拖拽、撤销重做、聊天草稿、Markdown 导出 | 保留在现有控制器中 |
| 根目录 `package.json`、`pnpm-lock.yaml`、build 脚本 | 已提交 |
| 构建含 `index.html` 的完整静态目录 | `dist/` |
| 资源与导航支持子目录 | `vite.config.js` 的 `base: './'`，已用 `/argument-workshop/` 验证 |
| README 写明构建命令与产物目录 | 根目录 README |

构建：

```bash
pnpm install --frozen-lockfile
pnpm run build
```

预览：

```bash
pnpm run preview
```

产物：

```text
dist/
├── index.html
└── assets/
```

## 二、平台侧：第 12–16 页

1. 登录 `rdfz.ai`。
2. 左侧进入「互动课件」→「创建互动课件」。
3. 选择「从代码仓库创建」。
4. 仓库地址填：

   ```text
   https://github.com/dongdong0323/ArgCore
   ```

5. 登录与数据范围选「平台登录 · 共享数据」。
6. 点「开始分析」，等待 3–5 分钟。
7. 状态变成「等待合并 PR」后，点「查看平台接入 PR」。
8. 在 GitHub PR 页找到绿色「Merge pull request」，确认合并。
9. 回平台点「已合并 PR，刷新状态」，等待学校管理员审批。
10. 审批通过后点「打开课件」。
11. 切到「学生互动」→「复制链接」，发给同学或展示二维码。
12. 后续更新：本地修改 → GitHub Desktop 提交并推送 → 平台课件详情点「更新」→ 重新打开核对。

## 三、Gitee 备用路径

如果 GitHub 访问慢，可按第 10–11 页：

1. Gitee 右上角「+」→「从 GitHub / GitLab 导入仓库」。
2. 粘贴 `https://github.com/dongdong0323/ArgCore`。
3. 导入后从 Gitee 克隆到新的本地目录。
4. 在本地完成改造并推送到 Gitee。
5. 创建课件时填 Gitee 仓库首页地址。

## 四、第 16 页的数据反馈

ArgCore 是纯静态构思台：学生数据保存在各自浏览器的 `localStorage`，没有跨用户的后端提交接口，也没有平台数据 API 的接入说明。

### 联网论据的外部域名

论据助手会从浏览器直接请求以下公开接口；不需要 API key：

- `baike.baidu.com`（JSONP script）
- `zh.wikipedia.org`（CORS JSON）
- `api.openalex.org`（CORS JSON）
- `api.duckduckgo.com`（CORS JSON）

如果平台 CSP 或校园网络禁止外部请求，助手会退回 26 篇匿名一类文的本地结果，并在面板显示联网失败。需要在平台侧放行上述域名，才能让学生看到联网结果。

因此：

- 平台若通过课件页统一收集提交，按平台页面提示操作；
- 如果平台要求 ArgCore 自己提供「用户提交入口 + 查看数据页面」，需要再补一个反馈表单和持久化端点（或平台指定的数据接口）；
- 在拿到平台接口字段前，不建议伪造一个只在单机 `localStorage` 里“看起来能收集”的反馈页。

## 五、平台教师入口

平台点击「打开管理后台」会请求 `/_teacher/_shared/`。纯静态接入没有服务端 `context.teacher`，因此前端按路径识别教师入口，自动进入 `#/admin` 的教师管理后台：

- 不再落回学生首页；
- 本机 `#/admin` 仍保留教师 PIN 软隔离；
- 教师后台展示问卷星反馈说明、本机备份和导入；
- 使用反馈已改为外部问卷星收集，平台后台不再保存本地反馈记录。

## 六、课堂前最后检查

```bash
pnpm install --frozen-lockfile
pnpm run build
```

- 根路径首屏显示「作文材料」和两种起步方式；
- 子目录部署时资源无 404；
- 打开一节课件，试一次提交/查看结果（如果平台提供）。
