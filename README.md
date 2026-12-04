# ArgCore

高中议论文写作研究项目：从材料出发，把一个判断搭成可检查的分论点与论据结构。

## 正式入口：Vite + React

仓库根目录是正式构建入口。`argument-workshop/` 保留构思台控制器、`workshop.js` 归类/检查规则和视觉样式；`src/App.jsx` 是 React 宿主，`src/legacy.js` 按顺序加载 `data.js`、`workshop.js` 和现有 DOM 控制器。这样构建入口统一到根目录，同时复用已验证的拖拽、撤销、聊天草稿和导出逻辑。

### 环境

- Node.js ≥ 20.19
- pnpm 12.26.0（`packageManager` 已锁定）

如果本机没有 pnpm：

```bash
corepack enable pnpm
pnpm --version
```

### 安装与构建

```bash
pnpm install --frozen-lockfile
pnpm run build
```

构建产物在：

```text
dist/
├── index.html
└── assets/
```

`vite.config.js` 使用 `base: './'`，所以 `dist/` 可以部署在根路径，也可以直接放在任意子目录（例如 `/argument-workshop/`）；页面导航使用 hash，不依赖服务器路由。

### 本地预览构建产物

```bash
pnpm run preview
```

或：

```bash
python3 -m http.server 4173 --directory dist
```

然后打开 `http://127.0.0.1:4173/`。

### 开发

```bash
pnpm run dev
```

## 视觉

- 日间 / 夜间双主题，保留半透明玻璃、模糊、圆角和层次。
- 字体使用 Apple 的 SF Pro / PingFang SC 系统字体栈，不加载网络字体。

## 论证教练（增量模块）

构思台右下角的「教练」抽屉是本地规则模块，不调用外部接口，也不改动原有归类与检查逻辑：

- **写作方法要点**：按搭骨架、理链条、配证据、做回应、理成文五个阶段给出可对照的写作要求；
- **角色体检**：按中心论点、分论点、论据、反方、想法五类角色盘点当前构思，逐条给出就位状态和改进提示；
- **成稿前自检清单**：提交成稿前可勾选核对，勾选状态保存在浏览器本地。

模块源码在 `argument-workshop/assets/coach.js`（规则与提示）和 `coach-view.js`（抽屉挂载与交互），由 `src/legacy.js` 在控制器之后加载。

## 反馈提交与查看

构思台页脚提供「提交作业」和「反馈数据」两个入口。学生在提交页填署名和一句反馈，连同当前构思提纲存入本机 localStorage；反馈数据页可查看、删除单条记录、导出 Markdown 或清空。当前为纯静态本机版本，等平台开放真实提交接口后，只需替换数据层读写，页面逻辑不动。

模块源码在 `argument-workshop/assets/feedback.js`（记录层）和 `feedback-view.js`（视图挂载），由 `src/legacy.js` 顺序加载。

## 材料与标题

首页分两步：**先只收作文材料**，点「继续」后才出现两种起步方式；不会一上来就把材料和方式挤在同一屏。

首页输入的是**作文材料**，不是标题。标题居中显示在工作区顶部，可以点它自己写或选候选：

- 输入自己的标题；
- 或从本地生成的三到四个候选里选一个再改；
- 导出提纲和 PDF 会分别保留“材料”和“标题”。
- 工作区用完整版材料展示，不截断成“……”，使用正常正文颜色。

## 从文章到思维导图

首页或工作区的「从文章梳理」可以粘贴一篇完整文章。本地规则会先找中心论点、分论点、论据和反方，生成一张可继续改、拖、删的思维导图；标题取文章第一行，正文作为材料。

## 教师评分与快速定档

教师进入「教师设置」填写一篇范文和三个档位的标准（最低分 + 档位描述），点「保存标准」。学生工作区的「快速定档」会结合结构检查、范文贴合度和评分标准覆盖度给出一个本地初判档位。教师也可以「复制课堂链接」，学生打开链接就带上同一套标准。

这是本地规则初判，不是老师最终评分。

![快速定档](argument-workshop/docs/screenshot-score.png)

## 论据库

「论据库」按钮常驻页面顶部，不必先进入思路图；工作区右侧的「论据助手」仍保留，方便针对某条分论点找论据。

## rdfz.ai 平台接入

ArgCore 对应操作指引第 8 页。仓库已完成根目录 Vite + React 构建入口，详细平台步骤见 [`docs/rdfz-platform.md`](./docs/rdfz-platform.md)。

仓库地址：`https://github.com/dongdong0323/ArgCore`

## 子项目

- [`argument-workshop/`](./argument-workshop/) — 构思台源码：`workshop.js` 规则、现有控制器、样式、设计与截图。
- `argument-workshop/index.html` 仍可作为旧版独立静态入口；正式发布请使用根目录 `pnpm run build` 生成的 `dist/`。

## 验证

构建后已用浏览器检查根路径和子目录部署：

- `/` 首屏显示“作文材料”和两种起步方式；
- `/argument-workshop/` 子目录同样加载成功，资源无 404。
