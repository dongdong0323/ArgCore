# 构思台交互设计说明

这份说明记录“为什么这样改”，不是功能清单。目标是把“拖不动、改起来麻烦”的卡片墙，改成更接近专业图形编辑器的直接操作体验。

## 1. 原型的三个问题

1. **每张卡片都有小按钮和下拉框**：视觉噪音大，点击目标小，扫读时会被控件打断。
2. **拖拽依赖 HTML5 Drag & Drop**：拖起时反馈弱，落点不明确，触屏几乎不可用。
3. **操作不可逆**：误删、误归类后只能重来，用户不敢试。

## 2. 研究结论与对应改造

### 2.1 直接操作：对象可见、动作直接、结果可逆

Shneiderman 对直接操作的经典定义是三条：

- 相关对象和动作**可见**；
- 用**物理动作**操作对象，而不是记命令；
- 动作结果**快速、增量、可逆**。

对应改造：

- 卡片本身就是操作对象，点一下即选中，不再先找小按钮。
- 选中后出现一条**上下文操作条**，只显示与当前卡片有关的动作。
- 所有改结构操作都进入**撤销/重做**栈，支持 `⌘Z / Ctrl+Z` 与 `⇧⌘Z / Ctrl+Shift+Z`。
- 双击卡片直接编辑文字，`⌘/Ctrl + Enter` 保存，`Esc` 取消。

参考：Shneiderman, *Direct Manipulation: A Step Beyond Programming Languages* (1983), [DOI](https://doi.org/10.1109/MC.1983.1654163)。

### 2.2 拖拽需要明确的“把手 + 抓取反馈 + 落点反馈”

NN/g 的拖拽设计指南指出：拖拽必须让人看出“什么可以抓”和“拖过去会发生什么”，并且要在抓取、移动、放下三个阶段都给反馈；拖拽本身还可能不精确、对触屏不友好，因此需要更精确的替代操作。

对应改造：

- 卡片左侧增加**拖拽把手**（`⠿`），只有把手会启动拖拽，避免误拖整张卡片。
- 拖起后生成一个跟随指针的**浮层卡片**，原卡片淡出。
- 落点区域高亮并显示文字标签，例如“挂到这条论证”“放到论证链”“放回论据池”。
- 拖到页面上下边缘时自动滚动。
- 拖拽使用 Pointer Events + `setPointerCapture`，不再依赖 HTML5 Drag & Drop。
- **单指针替代**：操作条里的“类型 / 挂到”下拉框可以完成同样的移动和挂载，不需要拖拽。

参考：[NN/g, Drag–and–Drop: How to Design for Ease of Use](https://www.nngroup.com/articles/drag-drop/)。

### 2.3 图形布局：横向树，减少交叉和弯折

Purchase 对图布局审美的研究发现，边的交叉和弯折会显著影响理解；后续研究也把“减少交叉”列为最重要的审美指标之一。对论证图来说，最稳定的读法是横向展开：

```
中心论点 ── 论证 1 ── 论据
         └ 论证 2 ── 论据
```

对应改造：

- 不做自由画布，不做力导向乱飞；固定为**横向树**：论点在最左、论证居中、论据向右展开。
- 论证编号（论证 1、论证 2）明确阅读顺序。
- 用 SVG 曲线画论点右边缘到论证左边缘、论证右边缘到论据左边缘的连线。
- 论据紧贴对应论证的右侧，减少“这条论据到底支撑谁”的歧义。
- 每次布局变化后重绘连线，窗口尺寸变化时也会重绘；手机端自动改为纵向树，避免左右滑动。

参考：

- Purchase, *Which aesthetic has the greatest effect on human understanding?* (1997), [DOI](https://doi.org/10.1007/3-540-63938-1_67)。
- Purchase, Pilcher & Plimmer, *Graph Drawing Aesthetics—Created by Users, Not Algorithms* (2012), [DOI](https://doi.org/10.1109/TVCG.2010.269)。

### 2.4 拖拽必须有单指针替代方案

WCAG 2.2 的 2.5.7 要求：所有通过拖拽完成的功能，都能用**不拖拽的单指针操作**完成，除非拖拽是本质必要的。2.5.8 还要求指针目标至少 24×24 CSS 像素，并鼓励更大的目标。

对应改造：

- 拖拽不是唯一路径：选中卡片后，操作条提供“类型 / 挂到”下拉框。
- 操作条按钮在桌面约 30px 高，手机约 36px 高；拖拽把手高度 44px。
- 卡片本身可 Tab 聚焦；`Enter` 选中、`E` 编辑、`Delete` 删除、方向键上下移动。
- 手机端操作条变成底部面板，按钮排成网格，避免小目标。

参考：

- [WCAG 2.5.7 Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)
- [WCAG 2.5.8 Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/)
- [Apple HIG, Typography](https://developer.apple.com/design/human-interface-guidelines/typography)

### 2.5 渐进披露：卡片保持干净，操作按需出现

每张卡片都放一排控件，会让界面一直处于“编辑模式”。渐进披露的原则是：先呈现核心内容，次要操作在用户需要时再出现。

对应改造：

- 卡片上只保留：类型标签、正文、拖拽把手。
- 选中后才出现操作条；操作条只显示当前类型需要的动作。
- 论据才显示“挂到”下拉框；论点不显示“设为论点”。
- 删除不弹确认框，但可以撤销——降低操作成本，同时保留退路。

参考：[NN/g, Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/)。

### 2.6 深色玻璃、缩小字号、固定底部工具条

Apple Human Interface Guidelines 强调内容优先、层次清晰、深度克制；深色界面里不要把每个容器都做成高对比色块，而应让内容成为主角。对应到构思台：

- **深色玻璃**：近黑背景、低饱和 1px 边框、轻微模糊和一层柔和阴影；蓝色只用于主操作与当前状态。
- **阅读字号**：正文和聊天收在 13–14px，标签 9–11px；不用展示型巨字，靠行距和留白建立层次。
- **接近满屏的工作区**：去掉顶部标题行，思路图和构思助手同高，占满剩余屏幕；思路图约 2/3 宽。地图内容多时在面板内滚动。
- **单一强调色**：主操作蓝、论据橙、质疑紫；不再同时使用朱红、烫金、墨绿。
- **固定底部工具条**：选中卡片后，操作条固定在画布底边，不参与文档流，所以不会把卡片往下挤；手机端自动变成全宽底部面板。
- **连续动效**：卡片重排用 FLIP（先记录旧位置，渲染后从旧位置动画到新位置）；拖拽浮层用 `translate3d` 跟随指针；聊天消息淡入。所有动效在 `prefers-reduced-motion` 下关闭。

参考：

- [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/)
- [Apple HIG, Motion](https://developer.apple.com/design/human-interface-guidelines/motion)

### 2.7 日间 / 夜间玻璃主题与书宋字体

- **双主题**：同一套结构变量控制颜色、玻璃、阴影；初始跟随系统 `prefers-color-scheme`，右上角可切换，选择写入 `localStorage`。
- **玻璃质感**：面板使用半透明背景 + `backdrop-filter: blur()` + 内侧 1px 高光；卡片半透明，背景色块能透出来，形成层次而不是实心色块。
- **书籍字体**：正文使用系统内置的 Songti SC / STSong / Noto Serif CJK SC / SimSun，不下载网络字体；按钮、标签、结构控件继续用系统无衬线，避免全书宋造成的界面笨重。
- **阅读字号**：正文 13–14px，聊天 13px，节点 13px，标签 9–11px；比上一版整体提高，但仍保持紧凑。行距 1.7–1.9。
- **主题切换不重渲染**：只切换 `data-theme` 并替换按钮内容，聊天滚动位置、选中卡片和输入草稿都保留。

参考：

- [Apple HIG, Typography](https://developer.apple.com/design/human-interface-guidelines/typography)
- [Apple HIG, Color](https://developer.apple.com/design/human-interface-guidelines/color)

### 2.8 通用入口：不绑定题目

原来的首页有作文材料、四步进度条和功能说明，信息量把“开始写”压到了后面。现在：

- 删除作文题目和材料卡；任何议论文题目都可以直接用。
- 删除步骤条；页面只保留“选一种开始方式 → 左图右聊 → 检查/导出”。
- 删除首页功能行和长说明；操作提示收进右上角 `?`。
- 首页先要求输入作文题目，再选起步方式；题目跟着这一次构思保存，显示在工作区顶部，并写入导出提纲。
- 空状态只留一句“先写一句判断，再补理由”。

这样做不是为了少而少，而是把认知资源留给“判断—理由—证据”本身。

## 3. 改造清单

| 原问题 | 研究依据 | 现在的做法 |
|---|---|---|
| 每张卡片一排小按钮 | 渐进披露、Fitts 目标大小 | 选中后出现操作条；卡片只留把手和正文 |
| 拖拽只有 HTML5 默认反馈 | NN/g 拖拽三阶段反馈 | Pointer Events + 浮层 + 落点高亮 + 标签 |
| 触屏拖不动 | WCAG 2.5.7 | “类型 / 挂到”下拉框作为单指针替代 |
| 误操作只能重来 | 直接操作的可逆性 | 撤销/重做，`⌘Z` / `⇧⌘Z` |
| 卡片小、点不准 | WCAG 2.5.8 | 把手 44px 高，手机按钮 36px |
| 图看起来像卡片堆 | Purchase 图审美 | 横向树 + 编号 + SVG 曲线 |
| 改字要切换编辑模式 | 直接操作 | 双击就地编辑，失焦保存，Esc 取消 |
| 长文阅读累 | 书籍字体、阅读字号 | 内置书宋 + 正文 13–14px + 1.7–1.9 行距 |
| 只有一种明暗 | 双主题、系统偏好 | 日间 / 夜间玻璃主题，右上角切换并记住 |
| 绑定一个作文题 | 通用性 | 删除题目、材料卡、步骤条，任何议论文都能用 |

## 4. 代码入口

- `assets/app.js`：`selectionBarHTML`、`startEdit/saveEdit`、`drawLinks`、`positionSelectionBar`、`animateCardPositions`、`themeButtonHTML/applyTheme`、Pointer Events 拖拽、`pushHistory/undo/redo`。
- `assets/style.css`：`.mindmap-*`、`.selection-bar`、`.drag-handle`、`.drag-ghost`、`.is-drop`、`.board-links`、`[data-theme]`。
- `assets/workshop.js`：卡片分类、结构检查、导出提纲，不涉及拖拽。

## 5. 还可以继续做

1. 拖拽时按住 `Alt` 复制卡片（需要复制语义）。
2. 多选卡片批量归类。
3. 用 Web Animations 做“卡片归位”动画，强化对象恒常性。
4. 为读屏用户提供结构树视图（当前只有键盘 + 操作条替代）。
5. 接真实大模型后，让 AI 直接建议“把这张论据挂到论证 2”，并给出一键应用。

## 6. 参考

- [Shneiderman, Direct Manipulation (1983)](https://doi.org/10.1109/MC.1983.1654163)
- [Purchase, Which aesthetic has the greatest effect on human understanding? (1997)](https://doi.org/10.1007/3-540-63938-1_67)
- [Purchase, Pilcher & Plimmer, Graph Drawing Aesthetics—Created by Users, Not Algorithms (2012)](https://doi.org/10.1109/TVCG.2010.269)
- [NN/g, Drag–and–Drop: How to Design for Ease of Use](https://www.nngroup.com/articles/drag-drop/)
- [NN/g, Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/)
- [WCAG 2.5.7 Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)
- [WCAG 2.5.8 Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/)
- [Apple HIG, Typography](https://developer.apple.com/design/human-interface-guidelines/typography)
