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
- 落点区域高亮并显示文字标签，例如“挂到这条分论证”“放到分论证区”“放回论据池”。
- 拖到页面上下边缘时自动滚动。
- 拖拽使用 Pointer Events + `setPointerCapture`，不再依赖 HTML5 Drag & Drop。
- **单指针替代**：操作条里的“类型 / 所属”下拉框可以完成同样的移动和挂载，不需要拖拽。

参考：[NN/g, Drag–and–Drop: How to Design for Ease of Use](https://www.nngroup.com/articles/drag-drop/)。

### 2.3 结构布局：固定分区，减少交叉和弯折

Purchase 对图布局审美的研究发现，边的交叉和弯折会显著影响理解；后续研究也把“减少交叉”列为最重要的审美指标之一。对论证结构来说，固定分区比自由连线更稳定：

```
中心论点
  分论证 1
    分论点
    阐释（为什么）
    论据（可选，凭什么）
    分析 / 回扣（怎么证明）
  分论证 2
    ……
待归位材料
```

对应改造：

- 不做自由画布，不做力导向乱飞；手工搭图固定为**论证结构**：中心论点、分论证链、待归位材料。
- 分论证编号（分论证 1、分论证 2）明确阅读顺序；分论证内部固定四步。
- 支撑关系由分区、缩进和层级表达，不再绘制 SVG 连线；拖拽仍有明确的落点反馈。
- 阐释、论据、分析同属一条分论证，减少“这条论据到底支撑谁、靠什么接回分论点”的歧义。
- 手机端自动改为单列，避免左右滑动。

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
- Toulmin, *The Uses of Argument* (1958) — claim / grounds / warrant / backing / rebuttal。
- van Gelder, *Teaching Critical Thinking: Some Lessons From Cognitive Science* (2005) — argument mapping。
- [Apple HIG, Typography](https://developer.apple.com/design/human-interface-guidelines/typography)

### 2.5 渐进披露：卡片保持干净，操作按需出现

每张卡片都放一排控件，会让界面一直处于“编辑模式”。渐进披露的原则是：先呈现核心内容，次要操作在用户需要时再出现。

对应改造：

- 卡片上只保留：类型标签、正文、拖拽把手。
- 选中后才出现操作条；操作条只显示当前类型需要的动作。
- 论据、阐释、分析才显示“所属”下拉框；论点不显示“设为论点”。
- 删除不弹确认框，但可以撤销——降低操作成本，同时保留退路。

参考：[NN/g, Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/)。

### 2.6 深色玻璃、缩小字号、固定底部工具条

Apple Human Interface Guidelines 强调内容优先、层次清晰、深度克制；深色界面里不要把每个容器都做成高对比色块，而应让内容成为主角。对应到构思台：

- **深色玻璃**：近黑背景、低饱和 1px 边框、轻微模糊和一层柔和阴影；蓝色只用于主操作与当前状态。
- **阅读字号**：正文和聊天收在 13–14px，标签 9–11px；不用展示型巨字，靠行距和留白建立层次。
- **接近满屏的工作区**：去掉顶部标题行，论证结构和质疑助手同高，占满剩余屏幕；论证结构约 2/3 宽。地图内容多时在面板内滚动。
- **单一强调色**：主操作蓝、论据橙、质疑紫；不再同时使用朱红、烫金、墨绿。
- **固定底部工具条**：选中卡片后，操作条固定在画布底边，不参与文档流，所以不会把卡片往下挤；手机端自动变成全宽底部面板。
- **连续动效**：卡片重排用 FLIP（先记录旧位置，渲染后从旧位置动画到新位置）；拖拽浮层用 `translate3d` 跟随指针；聊天消息淡入。所有动效在 `prefers-reduced-motion` 下关闭。

参考：

- [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/)
- [Apple HIG, Motion](https://developer.apple.com/design/human-interface-guidelines/motion)

### 2.7 日间 / 夜间玻璃主题与 Apple 字体

- **双主题**：同一套结构变量控制颜色、玻璃、阴影；初始跟随系统 `prefers-color-scheme`，右上角可切换，选择写入 `localStorage`。
- **玻璃质感**：面板使用半透明背景 + `backdrop-filter: blur()` + 内侧 1px 高光；卡片半透明，背景色块能透出来，形成层次而不是实心色块。
- **Apple 字体**：全站使用系统 SF Pro Display / SF Pro Text / PingFang SC 字体栈；不下载网络字体。玻璃、模糊、圆角和层级保持原样。
- **阅读字号**：正文 13–14px，聊天 13px，节点 13px，标签 9–11px；比上一版整体提高，但仍保持紧凑。行距 1.7–1.9。
- **主题切换不重渲染**：只切换 `data-theme` 并替换按钮内容，聊天滚动位置、选中卡片和输入草稿都保留。

参考：

- Toulmin, *The Uses of Argument* (1958) — claim / grounds / warrant / backing / rebuttal。
- van Gelder, *Teaching Critical Thinking: Some Lessons From Cognitive Science* (2005) — argument mapping。
- [Apple HIG, Typography](https://developer.apple.com/design/human-interface-guidelines/typography)
- [Apple HIG, Color](https://developer.apple.com/design/human-interface-guidelines/color)

### 2.8 通用入口：不绑定题目

原来的首页有固定作文材料、四步进度条和功能说明，信息量把“开始写”压到了后面。现在：

- 删除固定题目和材料卡；首页要求先粘贴这一次的作文材料，任何议论文题目都可以用。
- 删除步骤条；页面只保留“选一种开始方式 → 左图右聊 → 检查/导出”。
- 删除首页功能行和长说明；操作提示收进右上角 `?`。
- 起点只要求粘贴作文材料，然后直接进入构思台；材料显示在工作区顶部。标题由学生后面自己拟，材料与标题在导出时分开保留。
- 空状态只留一句“先写一句判断，再补理由”。

这样做不是为了少而少，而是把认知资源留给“判断—阐释—论据—分析”的论证过程本身。

### 2.9 卡片由学生手写，不再自动概括

- 助手不自动把聊天内容放进结构；学生点“＋”自己加卡片。
- 新增卡片直接进入编辑状态；双击卡片也可改文字。
- 聊天里的话保留在聊天记录，不会被摘要成卡片。
- 这是手工工具，不伪装成“AI 自动生成”。

### 2.9.1 “我卡住了”不是想法卡，而是追问入口

学生向助手求救时，旧系统把这句话当成一条“想法”分类，回复“我把它放进想法池”。现在先识别求助意图（帮我 / 没方向 / 不知道怎么写 / 我卡住了），不生成卡片，也不直接给答案；助手根据当前进度追问：

- 没有论点：追问你愿意被反驳的判断；
- 有论点没理由：追问还有什么不同角度；
- 有理由没证据：追问例子能证明到哪一步、对象是否一致；
- 有证据没反方：追问最强反方和回应。

### 2.10 找茬报告从底部弹出

结构体检不再写进“质疑助手”的聊天流，而是在两张面板底部弹出一条玻璃报告，包含分数、等级、问题和统计。这样聊天只负责对话，报告负责诊断，两个区域各司其职。

### 2.11 论据助手：联网查找，页内直接输出

- 原先的论据库保留成一个小模块，收进论据助手面板的「我的论据库」标签和页脚的「论据库」；新增不强制来源 / 作者 / 年份 / 链接。
- 点右下角灵珠，或直接在聊天里说“我想要一个关于……的论据”；助手按当前分论证联网查百度百科、中文维基百科、OpenAlex、DuckDuckGo，并补充 26 篇匿名一类文本地语料。输入框停顿后自动检索，按 Enter 立即查找。
- 结果和来源链接直接列在页面里，不打开外部搜索页；来源可点开核对，但不要求填写。
- 结果不自动放进结构：学生自己决定写不写、写进哪条分论点；它不是最终“分析”，只是供学生加工的材料。
- 无网络、被 CSP 拦截或返回为空时回退本地语料。
- 外部查询只发送当前分论证和请求关键词。

### 2.12 导出 PDF

提纲先在屏幕里排成 A4 纸张，再调用浏览器打印：

- 作文材料、标题、中心论点、分论证链（分论点 / 阐释 / 论据 / 分析）、结构体检；
- 打印样式使用系统无衬线、A4 页边距和分页控制；
- 在打印对话框选择“存储为 PDF”即可；
- 同时保留复制文字和下载 `.md`。

### 2.13 论证过程用箭头，而不是一个卡片单元

Toulmin 论证模型把论证拆成 claim（主张）、grounds（依据）、warrant（保证）、backing（支持）、rebuttal（反驳）。其中“论证”是依据走向主张的过程，不是一个和“论据”并列的方块。

对应改造：

- 卡片类型改为“中心论点 / 分论点 / 阐释 / 论据 / 分析 / 质疑 / 想法”；
- 论据 → 分论点、分论点 → 中心论点用箭头表示支撑方向；
- 分论点下方展开“阐释 → 论据 → 分析 / 回扣”三个承重层；不再用一个叫“论证”的单独方块代替论证过程；
- 结构检查既看“论据是否支撑分论点”，也看“有没有阐释、有没有分析 / 回扣”；缺层会明确提示。

### 2.14 材料不是标题

材料是“题目要求 / 新闻事实 / 争议现象”，标题是文章的名字。两者混在一个输入框里，会导致：

- 学生把材料原句当标题；
- 导出提纲时没有真正的标题；
- 写作时忘记材料到底要求回应什么。

对应改造：

- 首页明确写“作文材料”，提示“材料不是标题；标题可以最后再拟”。
- 工作区顶部拆成“材料”一行和“标题 待拟”按钮。
- 标题按钮打开拟标题弹窗：可以自己写，也可以从本地候选里选一个再改。
- 导出 PDF 时把材料、标题、中心论点、分论点、论据分开排版。
- 标题候选只是本地规则，不保证好；学生必须自己判断和修改。

### 2.15 单一入口，材料要完整

- 根地址直接进入构思台；没有网站首页和素材库。
- 起点只有材料输入和开始按钮，没有再选“方式 A / B”的第二步。
- 文章拆解是单独的入口和页面；文章不是作文材料。
- 工作区里材料完整展示，标题后拟。

工作区的材料不再放进单行栏，而是独立横条完整展示：不省略、不用灰色次要文字；标题从工具栏移到工作区中央，点击打开拟标题弹窗。标题弹窗的关闭逻辑只响应背景或关闭按钮，点击输入框和候选不会误关闭。

### 2.16 文章拆解独立于作文材料

- 起点里的「已经有一篇文章？去拆解它」打开独立页面；文章不成为作文材料，也不进入学生结构。
- 拆解结果仍是 Toulmin 论证图：论题 / 标题 → 中心论点 → 分组的分论点与论据 → 让步与反驳 → 结论与行动 → 隐含前提 → 限定；可复制 Mermaid。
- 隐含前提按主题关键词与连接词推测，明确标注为“本地规则初抽”，需人工核对；当前是静态前端，不调用大模型。
- 文章页可单独“整篇快速定档”，按 26 篇匿名一类文校准。
- 主入口只有构思台；旧的十八则素材库、一题多证和分享页不再挂主入口。

### 2.17 学生快速定档

快速定档是学生功能，使用老师提供的 50 分四类卷标准，不再依赖教师范文：

- 使用老师提供的四个档位（50 分制）：一类卷 42–50（基准 46）、二类卷 33–41（基准 37）、三类卷 25–32（基准 29）、四类卷 0–24（基准 20）。
- 「文章拆解」里的“整篇快速定档”按 26 篇匿名一类文验证，26 篇都落在一类卷；手工构思台仍按原结构初判。
- 学生端可直接使用；没有老师范文时只按结构体检 + 标准覆盖度计算，不再弹出“请老师先设置”的阻断。
- 论据不进入加分项：没有论据、阐释和分析充分，同样可以进入一类；论据数量不决定分数。
- 本机若留有旧范文，会额外显示范文贴合度；否则显示“—”。
- 弹窗明确写“本地规则初判 · 老师最终评分”。

### 2.18 单一构思台与极简起点

- 根地址直接进入构思台；没有网站首页、素材库、旧论据库抢首屏；论据库收进论据助手的小标签。
- 起点只保留作文材料、开始按钮和一条独立的文章拆解入口；没有方式 A / B。
- 工作区去掉模式徽标、数量 HUD、待归位材料池、聊天快捷键脚注等次要信息。
- 学生自己加卡片、改卡片、拖挂；聊天不再自动搭结构，只追问。

### 2.19 段落解剖：看句与句怎么接

“读”路径不只展示示范段，还解释它为什么立得住：

- 每句按立论、阐释、论据、分析、转折、回扣标注；
- 用箭头串出段内顺序；
- 给出“为什么这一段好”的概要；
- 素材库顶部可以粘贴任意段落，实时拆出同样的结构。

分析是本地规则，只判断段内句子功能与常见逻辑信号，不替代老师对语言、思想的判断。

### 2.20 一类文语料

教师提供 26 篇“善行银行”主题一类文，整理为匿名语料（160 段，约 2.76 万字），存放在 `assets/exemplar-data.js`，全部标为一类。语料不再作为教师端配置入口，而用于两类本地能力：文章拆解页的整篇评标校准，以及论据助手的本地证据检索。当前是静态前端，不训练大模型，也不编造外部来源。

### 2.21 统一视觉：中国传统色 × 全玻璃

- 主题 tokens 收敛为朱砂、胭脂、鎏金、青瓷、黛青、玄青、宣纸、赭石、紫檀；
- 暗色用玄青底，亮色用宣纸底；去掉原先的蓝色霓虹；
- 顶栏、卡片、素材、教师评分、弹窗、教练抽屉都使用半透明玻璃和模糊；
- 交互只做轻量的上浮、缩放、淡入和展开动画，并尊重 `prefers-reduced-motion`；
- 通过 `assets/theme.css` 最后加载覆盖，避免改动页面结构、数据与路由。

### 2.22 页脚瘦身，使用反馈更醒目

- 学生页脚去掉「教师设置」「提交作业」，只保留「使用反馈 / 论据库 / 清空构思」；
- 「使用反馈」从左下角悬浮红金按钮 + 页脚高亮入口进入，点按感受 / 有用项 / 卡点即可，不要求长段文字；
- 原先的论据库不删除，收进论据助手面板的「我的论据库」标签和页脚的小入口，作为保存 / 取用论据的小模块；
- 论据库新增不再强制来源 / 作者 / 年份；不自动写入结构。

## 3. 改造清单



| 原问题 | 研究依据 | 现在的做法 |
|---|---|---|
| 每张卡片一排小按钮 | 渐进披露、Fitts 目标大小 | 选中后出现操作条；卡片只留把手和正文 |
| 拖拽只有 HTML5 默认反馈 | NN/g 拖拽三阶段反馈 | Pointer Events + 浮层 + 落点高亮 + 标签 |
| 触屏拖不动 | WCAG 2.5.7 | “类型 / 挂到”下拉框作为单指针替代 |
| 误操作只能重来 | 直接操作的可逆性 | 撤销/重做，`⌘Z` / `⇧⌘Z` |
| 卡片小、点不准 | WCAG 2.5.8 | 把手 44px 高，手机按钮 36px |
| 图看起来像卡片堆 | Purchase 图审美 | 论证结构分区 + 编号 + 缩进 |
| 改字要切换编辑模式 | 直接操作 | 双击就地编辑，失焦保存，Esc 取消 |
| 长文阅读累 | 系统字体、阅读字号 | SF Pro / PingFang + 正文 13–15px + 1.7–1.9 行距 |
| 只有一种明暗 | 双主题、系统偏好 | 日间 / 夜间玻璃主题，右上角切换并记住 |
| 绑定一个作文题 | 通用性 | 首页先输入本次材料；标题后拟；无固定材料、无步骤条 |
| 长句直接塞进卡片 | 信息层级 | 卡片由学生自己手写，聊天不自动生成 |
| 找茬写进聊天 | 分区 | 底部报告 dock，分数和问题都在那里 |
| 论据不可核对 | 真实性 | 论据助手联网查百科、维基、OpenAlex、DuckDuckGo，显示来源链接；失败时回退 26 篇一类文，不强制填写来源 |
| 论证被当成方块 | Toulmin / argument mapping | 类型改为分论点；论据 → 分论点 → 中心论点用箭头 |

## 4. 代码入口

- `assets/app.js`：`selectionBarHTML`、`startEdit/saveEdit`、`drawLinks`、`positionSelectionBar`、`animateCardPositions`、`themeButtonHTML/applyTheme`、`reportDockHTML`、`evidenceInlineHTML`、`outlineSheetHTML`、Pointer Events 拖拽、`pushHistory/undo/redo`。
- `assets/style.css`：`.argument-*`、`.arg-*`、`.selection-bar`、`.drag-handle`、`.drag-ghost`、`.is-drop`、`.toulmin-*`、`[data-theme]`。
- `assets/workshop.js`：卡片分类、结构检查、导出提纲，不涉及拖拽。

## 5. 还可以继续做

1. 拖拽时按住 `Alt` 复制卡片（需要复制语义）。
2. 多选卡片批量归类。
3. 用 Web Animations 做“卡片归位”动画，强化对象恒常性。
4. 为读屏用户提供结构树视图（当前只有键盘 + 操作条替代）。
5. 接真实大模型后，让 AI 直接建议“把这张论据挂到分论点 2”，并给出一键应用。

## 6. 参考

- [Shneiderman, Direct Manipulation (1983)](https://doi.org/10.1109/MC.1983.1654163)
- [Purchase, Which aesthetic has the greatest effect on human understanding? (1997)](https://doi.org/10.1007/3-540-63938-1_67)
- [Purchase, Pilcher & Plimmer, Graph Drawing Aesthetics—Created by Users, Not Algorithms (2012)](https://doi.org/10.1109/TVCG.2010.269)
- [NN/g, Drag–and–Drop: How to Design for Ease of Use](https://www.nngroup.com/articles/drag-drop/)
- [NN/g, Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/)
- [WCAG 2.5.7 Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)
- [WCAG 2.5.8 Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/)
- Toulmin, *The Uses of Argument* (1958) — claim / grounds / warrant / backing / rebuttal。
- van Gelder, *Teaching Critical Thinking: Some Lessons From Cognitive Science* (2005) — argument mapping。
- [Apple HIG, Typography](https://developer.apple.com/design/human-interface-guidelines/typography)
