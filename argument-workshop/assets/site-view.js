/* ArgCore 论核 · 旧的站点视图存档
 *
 * 十八则素材库作为「构思台 / 素材库」顶部并列标签恢复；旧站点首页不再作为主入口。
 * 没有 hash 的根路径会直接进入 #/workshop；文章拆解是独立页面。
 */
(function () {
  var D = window.ArgSite;
  if (!D) return;

  var THEME_KEY = 'argument-workshop-theme';
  var view = 'home';            // home | materials | topic | share | workshop
  var cat = 'all';
  var gameState = null;

  /* 一题多证（论题）相关状态 */
  var TOPICS = window.ArgTopics || [];
  var T = TOPICS[0] || null;
  var evType = 'all';           // all | 名言 | 史例 | 案例 | 理论 | 类比
  var labOpen = {};             // { labId: true } 已揭晓诊断的工坊
  var CHECK_KEY = 'argument-workshop-topic-checks-' + (T ? T.id : 'x');
  var checked = loadChecks();

  /* 通用素材池（课前分享） */
  var SH = window.ArgShares || null;
  var shareCat = 'all';
  var shareOpen = {};           // { itemId: true } 已展开的素材卡

  function shareCount() {
    var n = 0;
    if (!SH) return 0;
    SH.groups.forEach(function (g) { n += g.items.length; });
    return n;
  }

  function loadChecks() {
    try {
      var raw = localStorage.getItem(CHECK_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }

  function saveChecks() {
    try { localStorage.setItem(CHECK_KEY, JSON.stringify(checked)); } catch (e) { /* ignore */ }
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------------- 主题 ---------------- */
  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }

  function themeButtonHTML() {
    var toDay = currentTheme() === 'dark';
    return (
      '<button type="button" class="theme-toggle" data-site-action="theme" aria-label="' +
      (toDay ? '切换到日间模式' : '切换到夜间模式') + '" title="' + (toDay ? '日间模式' : '夜间模式') + '">' +
      (toDay
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"></circle><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7"></path></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 15.2A8.6 8.6 0 0 1 8.8 3.5 8.7 8.7 0 1 0 20.5 15.2Z"></path></svg>') +
      '<span>' + (toDay ? '日间' : '夜间') + '</span></button>'
    );
  }

  /* ---------------- 站点顶栏 ---------------- */
  function topBarHTML() {
    return (
      '<header class="site-top">' +
      '<div class="site-top-inner">' +
      '<a class="site-brand" href="#/workshop" data-site-action="build" aria-label="回到构思台">' +
      '<span class="site-seal">论</span>' +
      '<span class="site-brand-text"><b>论核</b><span>高中议论文论证研习</span></span>' +
      '</a>' +
      '<nav class="site-nav">' +
      '<button type="button" class="site-nav-btn' + (view === 'workshop' ? ' is-on' : '') + '" data-site-action="build">构思台</button>' +
      '<button type="button" class="site-nav-btn' + (view === 'materials' || view === 'topic' || view === 'share' ? ' is-on' : '') + '" data-site-action="read">素材库</button>' +
      '</nav>' +
      themeButtonHTML() +
      '</div></header>'
    );
  }

  /* ---------------- 首页 ---------------- */
  function heroHTML() {
    var m = D.meta;
    return (
      '<section class="hero">' +
      '<div class="hero-seal">论核</div>' +
      '<h1 class="hero-title">ArgCore <span>论核</span></h1>' +
      '<div class="hero-en">' + esc(m.en) + ' · ' + esc(m.sub) + '</div>' +
      '<p class="hero-slogan">' + esc(m.slogan) + '<br><b>' + esc(m.sloganSub) + '</b></p>' +
      '<div class="hero-meta">' +
      '<span class="chip">' + esc(m.team) + '</span>' +
      '<span class="chip">组员：' + esc(m.members) + '</span>' +
      '<span class="chip">' + esc(m.term) + '</span>' +
      '</div>' +
      '<div class="hero-cta">' +
      '<button type="button" class="site-btn site-btn--primary" data-site-action="read">先读十八则素材 <span>→</span></button>' +
      '<button type="button" class="site-btn" data-site-action="build">自己搭一张图</button>' +
      '</div>' +
      '<div class="hero-hint">往下滚：两个专题、两条路，都在这一屏开外 ↓</div>' +
      '</section>'
    );
  }

  function painHTML() {
    var intro = D.intro;
    return (
      '<section class="sec" id="site-pain">' +
      '<div class="sec-inner">' +
      '<div class="kicker">03 · 我们要解决什么</div>' +
      '<h2 class="sec-title">' + esc(intro.painsTitle) + '</h2>' +
      '<p class="sec-lead">' + esc(intro.painsLead) + '</p>' +
      '<div class="pain-grid">' +
      intro.pains.map(function (p) {
        return (
          '<div class="pain-card">' +
          '<span class="pain-no">' + esc(p.no) + '</span>' +
          '<div><h3>' + esc(p.title) + '</h3><p>' + esc(p.text) + '</p></div>' +
          '</div>'
        );
      }).join('') +
      '</div>' +
      '<blockquote class="site-quote">' + esc(intro.painsQuote) + '</blockquote>' +
      '</div></section>'
    );
  }

  function pathsHTML() {
    var intro = D.intro;
    return (
      '<section class="sec sec--alt" id="site-paths">' +
      '<div class="sec-inner">' +
      '<div class="kicker">02 · 从哪条路进</div>' +
      '<h2 class="sec-title">' + esc(intro.pathsTitle) + '</h2>' +
      '<p class="sec-lead">' + esc(intro.pathsLead) + '</p>' +
      '<div class="path-grid">' +
      intro.paths.map(function (p) {
        return (
          '<article class="path-card" data-path="' + esc(p.id) + '">' +
          '<div class="path-head"><span class="path-seal">' + esc(p.seal) + '</span>' +
          '<span class="path-en">' + esc(p.en) + '</span></div>' +
          '<h3 class="path-name">' + esc(p.name) + '</h3>' +
          '<p class="path-text">' + esc(p.text) + '</p>' +
          '<ul class="path-list">' + p.points.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
          '<button type="button" class="site-btn site-btn--primary path-cta" data-site-action="' + esc(p.action) + '">' + esc(p.cta) + '</button>' +
          '</article>'
        );
      }).join('') +
      '</div>' +
      '</div></section>'
    );
  }

  function peekHTML() {
    var picks = D.cards.slice(0, 3);
    return (
      '<section class="sec sec--alt" id="site-peek">' +
      '<div class="sec-inner">' +
      '<div class="kicker">04 · 素材卡长什么样</div>' +
      '<h2 class="sec-title">每张卡都不只给故事，还给「怎么接」</h2>' +
      '<p class="sec-lead">十八则素材，覆盖中华精神、古代中国、近代中国、当代与科技。随便抽三张看看。</p>' +
      '<div class="peek-grid">' +
      picks.map(function (c) {
        return (
          '<article class="peek-card">' +
          '<span class="peek-tag">' + esc(c.tag) + '</span>' +
          '<h3>' + esc(c.title) + '</h3>' +
          '<p class="peek-lead">' + esc(c.lead) + '</p>' +
          '<p class="peek-demo">' + esc(c.demo) + '</p>' +
          '</article>'
        );
      }).join('') +
      '</div>' +
      '<div class="peek-more"><button type="button" class="site-btn" data-site-action="read">全部十八则，进去读 →</button></div>' +
      '</div></section>'
    );
  }

  function howHTML() {
    var intro = D.intro;
    return (
      '<section class="sec" id="site-how">' +
      '<div class="sec-inner">' +
      '<div class="kicker">05 · 怎么用</div>' +
      '<h2 class="sec-title">' + esc(intro.useTitle) + '</h2>' +
      '<div class="use-grid">' +
      intro.uses.map(function (u) {
        return '<div class="use-card"><b>' + esc(u.when) + '</b><p>' + esc(u.what) + '</p></div>';
      }).join('') +
      '</div>' +
      '<h3 class="sub-title">' + esc(intro.productsTitle) + '</h3>' +
      '<div class="prod-grid">' +
      intro.products.map(function (p) {
        return (
          '<div class="prod-card"><b>' + esc(p.name) + '</b>' +
          '<p>' + esc(p.text) + '</p>' +
          '<span class="prod-state">' + esc(p.state) + '</span></div>'
        );
      }).join('') +
      '</div>' +
      '</div></section>'
    );
  }

  function footerHTML() {
    return (
      '<footer class="site-foot2">' +
      '<p class="foot-quote">「论证之道，不在堆叠，而在贯通。」</p>' +
      '<p>ArgCore 论核 · 高中议论文论证研习项目 ｜ ' + esc(D.meta.members) + ' ｜ ' + esc(D.meta.team) + '</p>' +
      '<p class="foot-fine">素材来源：小组整理《作文》素材库；引文以原文为准，标“概括/转述”的句子不是直接引语。</p>' +
      '</footer>'
    );
  }

  /* 首页专题区：一题多证 + 课前分享素材池，两个入口并排放在首屏之后第一屏。
     之前是压在「痛点—两条路」后面的一条窄带，手机上要滑四五下才看得到，这一版提到最前。 */
  function topicsHTML() {
    var tn = 0;
    if (T) T.groups.forEach(function (g) { tn += g.items.length; });
    var sn = shareCount();
    var topicCard = T ? (
      '<article class="sp-topic-card">' +
      '<div class="sp-topic-head"><span class="sp-topic-seal">证</span>' +
      '<span class="sp-topic-en">ONE PROMPT · MANY PROOFS</span></div>' +
      '<h3 class="sp-topic-name">善行银行 · 一题多证</h3>' +
      '<p class="sp-topic-text">同一道题，' + tn + ' 条论据按「它证明了什么」归成六组。先选站位，再去挑材料，最后照着「怎么接」写出过渡。</p>' +
      '<ul class="sp-topic-meta">' +
      '<li><b>' + tn + '</b> 条论据</li>' +
      '<li><b>3</b> 种站位</li>' +
      '<li><b>6</b> 组可用分论点</li>' +
      '</ul>' +
      '<button type="button" class="site-btn site-btn--primary sp-topic-cta" data-site-action="topic">进去看这一题 →</button>' +
      '</article>'
    ) : '';

    var shareCard = SH ? (
      '<article class="sp-topic-card">' +
      '<div class="sp-topic-head"><span class="sp-topic-seal">攒</span>' +
      '<span class="sp-topic-en">EVERYDAY MATERIALS</span></div>' +
      '<h3 class="sp-topic-name">课前分享 · 通用素材池</h3>' +
      '<p class="sp-topic-text">' + esc(SH.meta.sub) + '，' + sn + ' 则人物素材，按立意归成 ' + SH.cats.length + ' 类。每则都给了能证明什么、怎么接，复制就能改。</p>' +
      '<ul class="sp-topic-meta">' +
      '<li><b>' + sn + '</b> 则素材</li>' +
      '<li><b>' + SH.cats.length + '</b> 类立意</li>' +
      '<li><b>1</b> 句示范衔接</li>' +
      '</ul>' +
      '<button type="button" class="site-btn sp-topic-cta" data-site-action="share">翻这个素材池 →</button>' +
      '</article>'
    ) : '';

    if (!topicCard && !shareCard) return '';

    return (
      '<section class="sec" id="site-topics">' +
      '<div class="sec-inner">' +
      '<div class="kicker">01 · 两个专题</div>' +
      '<h2 class="sec-title">一道题怎么证透，一年素材怎么攒</h2>' +
      '<p class="sec-lead">左边是「一道题的多条路」，右边是「许多题的同一批人」。两个入口都在这里，不用往下翻。</p>' +
      '<div class="sp-topic-grid">' + topicCard + shareCard + '</div>' +
      '</div></section>'
    );
  }

  function homeHTML() {
    return topBarHTML() +
      '<main class="site-main">' +
      heroHTML() + topicsHTML() + pathsHTML() + painHTML() + peekHTML() + howHTML() + footerHTML() +
      '</main>';
  }

  /* ---------------- 素材库 ---------------- */
  function quotesHTML(c) {
    return (
      '<div class="mat-quotes">' +
      '<div class="mat-label">素材原文</div>' +
      c.quotes.map(function (q) {
        return '<div class="mat-quote"><p>' + esc(q.text) + '</p><span>' + esc(q.src) + '</span></div>';
      }).join('') +
      '</div>'
    );
  }

  var SENTENCE_ROLE = {
    thesis: { label: '立论', hint: '先给判断，给全段定调' },
    explain: { label: '阐释', hint: '把判断展开成读者能接住的话' },
    evidence: { label: '论据', hint: '用事实、引文或案例接住判断' },
    'evidence-analysis': { label: '论据/分析', hint: '用材料推进，同时说明它证明了什么' },
    analysis: { label: '分析', hint: '把材料翻回观点，说明它证明了什么' },
    turn: { label: '转折', hint: '补边界或反方，防止把话说满' },
    close: { label: '回扣', hint: '回到中心判断，收束全段' }
  };

  function splitSentences(text) {
    var clean = String(text || '').replace(/\s+/g, ' ').trim();
    var parts = clean.match(/[^。！？!?]+[。！？!?]?/g) || [];
    return parts.map(function (x) { return x.trim(); }).filter(function (x) { return x.length >= 2; });
  }

  function analyzeParagraph(text) {
    var sentences = splitSentences(text);
    var items = sentences.map(function (t, i) {
      var role = 'explain';
      var isEvidence = /(《|例如|比如|据.{0,8}(报道|统计)|调查|研究|数据显示|史伯|郑和|孟子|老子|庄子|荀子|孔子|鲁迅|孙中山|张载|顾炎武|林则徐|方志敏|梁启超|王维|龚自珍|谭嗣同|康有为|严复)/.test(t) || /\d/.test(t);
      var isAnalysis = /(因为|由于|这意味着|也就是说|换句话说|说明|讲的是|不是.*而是|恰恰|反而|只.*才|本质|关键在于|之所以|可那仍是|仍是|才明确)/.test(t);
      if (i > 0 && /(但是|然而|不过|可是|当然|反过来)/.test(t)) role = 'turn';
      else if (i === sentences.length - 1 || /(所以|因此|可见|总之|说到底|这才是|归根结底)/.test(t)) role = 'close';
      else if (i === 0) role = 'thesis';
      else if (isEvidence && isAnalysis) role = 'evidence-analysis';
      else if (isEvidence) role = 'evidence';
      else if (isAnalysis) role = 'analysis';
      else if (/(我认为|应该|不能|必须|真正的|评价.*最)/.test(t)) role = 'thesis';
      return { text: t, role: role, label: SENTENCE_ROLE[role].label, hint: SENTENCE_ROLE[role].hint };
    });
    var chain = [];
    items.forEach(function (it) { if (chain.indexOf(it.label) === -1) chain.push(it.label); });
    var has = function (r) {
      return items.some(function (it) {
        if (r === 'analysis') return it.role === 'analysis' || it.role === 'evidence-analysis';
        if (r === 'evidence') return it.role === 'evidence' || it.role === 'evidence-analysis';
        return it.role === r;
      });
    };
    var why = '先看它有没有把判断、材料和分析接成一条链。';
    if (has('evidence') && has('analysis') && has('close')) why = '它不是“观点+例子”的硬拼：先立判断，用具体材料接住，再把材料翻回观点，最后回扣全段。';
    else if (has('evidence') && !has('analysis')) why = '有观点和材料，但“材料为什么能证明观点”的分析句偏少，读者需要自己补一步。';
    else if (!has('evidence')) why = '有判断和解释，但缺少具体材料；论证还停在“说理”，没有落地。';
    else if (!has('close')) why = '有材料和分析，但结尾没有回扣中心判断，段落容易散。';
    return { sentences: items, chain: chain, why: why };
  }

  function whyHTML(text, note) {
    var a = analyzeParagraph(text);
    if (!a.sentences.length) return '';
    return (
      '<div class="mat-why">' +
      '<div class="mat-why-head"><span>为什么这一段好</span><small>逐句看内部逻辑</small></div>' +
      (note ? '<p class="mat-why-summary">' + esc(note) + '</p>' : '<p class="mat-why-summary">' + esc(a.why) + '</p>') +
      '<div class="why-chain">' + a.chain.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('<i>→</i>') + '</div>' +
      '<ol class="why-sentences">' + a.sentences.map(function (s, i) {
        return '<li><span class="why-no">' + (i + 1) + '</span><span class="why-role">' + esc(s.label) + '</span><p>' + esc(s.text) + '</p><small>' + esc(s.hint) + '</small></li>';
      }).join('') + '</ol>' +
      '</div>'
    );
  }

  function labHTML() {
    return (
      '<section class="mat-lab">' +
      '<div class="kicker">段落解剖 · 逐句看逻辑</div>' +
      '<h2 class="mat-title mat-title--sm">为什么这一段好？</h2>' +
      '<p class="sec-lead">粘贴一段议论段，系统按“立论 → 阐释 → 论据 → 分析 → 回扣”看每一句在做什么。</p>' +
      '<textarea id="para-input" rows="4" placeholder="粘贴一段议论文字…"></textarea>' +
      '<div class="mat-lab-actions"><button type="button" class="site-btn site-btn--primary" data-site-action="analyze-paragraph">解剖这一段</button><span>只看段内逻辑，不代替老师评分</span></div>' +
      '<div class="mat-lab-result" id="para-result"></div>' +
      '</section>'
    );
  }

  function cardHTML(c) {
    return (
      '<article class="mat-card" data-id="' + esc(c.id) + '">' +
      '<button type="button" class="mat-card-head" data-site-action="toggle-card" data-id="' + esc(c.id) + '" aria-expanded="false" aria-controls="mat-body-' + esc(c.id) + '">' +
      '<span class="mat-no">' + esc(c.no) + '</span>' +
      '<span class="mat-head-main">' +
      '<span class="mat-tag">' + esc(c.tag) + '</span>' +
      '<span class="mat-title">' + esc(c.title) + '</span>' +
      '<span class="mat-lead">' + esc(c.lead) + '</span>' +
      '</span>' +
      '<span class="mat-plus" aria-hidden="true">+</span>' +
      '</button>' +
      '<div class="mat-body" id="mat-body-' + esc(c.id) + '">' +
      quotesHTML(c) +
      '<div class="mat-block"><div class="mat-label">适配论点</div><div class="mat-points">' +
      c.points.map(function (p) { return '<span class="mat-point">' + esc(p) + '</span>'; }).join('') +
      '</div></div>' +
      '<div class="mat-block"><div class="mat-label">两种切入角度</div><div class="mat-angles">' +
      '<div class="mat-angle mat-angle--pro"><b>正面</b><p>' + esc(c.angles.pro) + '</p></div>' +
      '<div class="mat-angle mat-angle--con"><b>反面 / 转折</b><p>' + esc(c.angles.con) + '</p></div>' +
      '</div></div>' +
      '<div class="mat-block"><div class="mat-label">使用提醒</div><p class="mat-note">' + esc(c.note) + '</p></div>' +
      '<div class="mat-block"><div class="mat-label">考场示范段</div>' +
      '<p class="mat-demo">' + esc(c.demo) + '</p>' +
      whyHTML(c.demo, c.demoNote) + '</div>' +
      '</div>' +
      '</article>'
    );
  }

  function materialsHTML() {
    var cards = cat === 'all' ? D.cards : D.cards.filter(function (c) { return c.cat === cat; });
    return topBarHTML() +
      '<main class="site-main site-main--read">' +
      '<section class="mat-head">' +
      '<div class="mat-head-top">' +
      '<button type="button" class="site-back" data-site-action="build"><span>←</span> 构思台</button>' +
      '<span class="mat-count">' + cards.length + ' / ' + D.cards.length + ' 则</span>' +
      '</div>' +
      '<div class="kicker">READ · 先读别人怎么接</div>' +
      '<h1 class="mat-title">' + D.cards.length + ' 则素材，读的是「怎么接」</h1>' +
      '<p class="sec-lead">每则都拆成三层：原文怎么说、能扣在哪个论点上、示范段怎么把它接进段落。点开一枚卡片看全文。</p>' +
      readSplitHTML() +
      '<p class="mat-source-note">引文以原文为准；“概括/转述”不是直接引语。示范段只供拆解，请自己重写。</p>' +
      '<div class="mat-filters">' +
      D.cats.map(function (k) {
        return '<button type="button" class="mat-filter' + (k.id === cat ? ' is-on' : '') + '" aria-pressed="' + (k.id === cat ? 'true' : 'false') + '" data-site-action="filter" data-cat="' + esc(k.id) + '">' + esc(k.name) + '</button>';
      }).join('') +
      '</div>' +
      '</section>' +
      '<section class="mat-grid" id="mat-grid">' + cards.map(cardHTML).join('') + '</section>' +
      labHTML() +
      gameHTML() +
      '<section class="mat-cta">' +
      '<p>读完这些，轮到你自己搭一张了。</p>' +
      '<button type="button" class="site-btn site-btn--primary" data-site-action="build">去构思台，自己搭 →</button>' +
      '</section>' +
      footerHTML() +
      '</main>';
  }

  /* 素材库顶部三条入口：按主题读 / 按题目读 / 按人物读（课前分享）。
     三条并列放在标题正下方，谁都不用往下翻。 */
  function readSplitHTML() {
    var n = 0;
    if (T) T.groups.forEach(function (g) { n += g.items.length; });
    var topicBtn = T ? (
      '<button type="button" class="tp-read-mode tp-read-mode--link" data-site-action="topic">' +
      '<b>按题目读 <em>证</em></b><span>' + esc(T.title) + ' · ' + n + ' 条论据</span>' +
      '</button>'
    ) : '';
    var shareBtn = SH ? (
      '<button type="button" class="tp-read-mode tp-read-mode--link" data-site-action="share">' +
      '<b>按人物读 <em>攒</em></b><span>课前分享 · ' + shareCount() + ' 则人物素材</span>' +
      '</button>'
    ) : '';
    return (
      '<div class="tp-read-split tp-read-split--three">' +
      '<div class="tp-read-mode is-on">' +
      '<b>按主题读</b><span>中华精神 · 古代 · 近代 · 当代，' + D.cards.length + ' 则</span>' +
      '</div>' +
      topicBtn + shareBtn +
      '</div>'
    );
  }

  /* ---------------- 通用素材池（课前分享） ---------------- */
  function catById(id) {
    var hit = null;
    if (!SH) return hit;
    SH.cats.forEach(function (c) { if (c.id === id) hit = c; });
    return hit;
  }

  function shareItemHTML(it, no) {
    var open = !!shareOpen[it.id];
    return (
      '<article class="sp-item' + (open ? ' is-open' : '') + '" data-sp="' + esc(it.id) + '">' +
      '<button type="button" class="sp-item-head" data-site-action="toggle-share" data-id="' + esc(it.id) + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
      '<span class="sp-no">' + no + '</span>' +
      '<span class="sp-head-main">' +
      '<span class="sp-tags">' + it.tags.map(function (t) { return '<i>#' + esc(t) + '</i>'; }).join('') + '</span>' +
      '<span class="sp-title"><b>' + esc(it.who) + '</b>' + esc(it.title) + '</span>' +
      '<span class="sp-hook">' + esc(it.hook) + '</span>' +
      '</span>' +
      '<span class="sp-plus" aria-hidden="true">' + (open ? '−' : '+') + '</span>' +
      '</button>' +
      '<div class="sp-body">' +
      '<div class="sp-block"><div class="sp-label">故事梗概</div><p class="sp-story">' + esc(it.story) + '</p></div>' +
      '<div class="sp-block"><div class="sp-label">它能证明什么</div><ul class="sp-proves">' +
      it.proves.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') +
      '</ul></div>' +
      '<div class="sp-block"><div class="sp-label">怎么接进去</div><p class="sp-bridge">' + esc(it.bridge) + '</p></div>' +
      (it.cross ? '<p class="sp-cross">这一条也可以直接放进「善行银行」那一题的论据库。</p>' : '') +
      '<div class="sp-actions">' +
      '<button type="button" class="sp-copy" data-site-action="copy-share" data-id="' + esc(it.id) + '">复制这一段</button>' +
      '<span class="sp-src">来源：' + esc(SH.meta.src) + '</span>' +
      '</div>' +
      '</div></article>'
    );
  }

  function shareGroupsHTML() {
    var groups = SH.groups.filter(function (g) { return shareCat === 'all' || g.id === shareCat; });
    var no = 0;
    return groups.map(function (g) {
      var c = catById(g.id) || { name: g.id, en: '', lead: '' };
      var items = g.items.map(function (it) {
        no += 1;
        return shareItemHTML(it, (no < 10 ? '0' : '') + no);
      }).join('');
      return (
        '<section class="sp-group" data-cat="' + esc(g.id) + '">' +
        '<div class="sp-group-head">' +
        '<div class="sp-group-title"><span class="sp-group-en">' + esc(c.en) + '</span>' +
        '<h2>' + esc(c.name) + '</h2></div>' +
        '<span class="sp-group-count">' + g.items.length + ' 则</span>' +
        '</div>' +
        '<p class="sp-group-lead">' + esc(c.lead) + '</p>' +
        '<div class="sp-list">' + items + '</div>' +
        '</section>'
      );
    }).join('');
  }

  function shareNotesHTML() {
    if (!SH || !SH.notes) return '';
    var n = SH.notes;
    return (
      '<section class="sp-notes">' +
      '<div class="kicker">' + esc(n.kicker) + '</div>' +
      '<h2 class="sec-title sec-title--sm">' + esc(n.title) + '</h2>' +
      '<p class="sec-lead">' + esc(n.lead) + '</p>' +
      '<div class="sp-note-grid">' +
      n.items.map(function (x) {
        return (
          '<article class="sp-note-card">' +
          '<h3>' + esc(x.q) + '</h3>' +
          '<p>' + esc(x.a) + '</p>' +
          '<p class="sp-note-tip">' + esc(x.tip) + '</p>' +
          '</article>'
        );
      }).join('') +
      '</div></section>'
    );
  }

  function shareHTML() {
    if (!SH) return homeHTML();
    var m = SH.meta;
    return topBarHTML() +
      '<main class="site-main site-main--read">' +
      '<section class="mat-head">' +
      '<div class="mat-head-top">' +
      '<button type="button" class="site-back" data-site-action="read"><span>←</span> 素材库</button>' +
      '<span class="mat-count">' + shareCount() + ' 则 · ' + SH.cats.length + ' 类</span>' +
      '</div>' +
      '<div class="kicker">SHARE · 课前分享素材池</div>' +
      '<h1 class="mat-title">' + esc(m.title) + '：' + shareCount() + ' 则人物素材，按立意归好类</h1>' +
      '<p class="sec-lead">' + esc(m.lead) + '</p>' +
      '<p class="mat-source-note">来源：' + esc(m.src) + '（' + esc(m.span) + '）。只整理故事与用法，不记分享者姓名，也不带当堂点评。</p>' +
      '<ul class="sp-rules">' + m.rules.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul>' +
      '<div class="mat-filters">' +
      '<button type="button" class="mat-filter' + (shareCat === 'all' ? ' is-on' : '') + '" data-site-action="share-filter" data-cat="all">全部</button>' +
      SH.cats.map(function (c) {
        return '<button type="button" class="mat-filter' + (shareCat === c.id ? ' is-on' : '') + '" data-site-action="share-filter" data-cat="' + esc(c.id) + '">' + esc(c.name) + '</button>';
      }).join('') +
      '</div>' +
      '</section>' +
      '<div id="sp-list-box">' + shareGroupsHTML() + '</div>' +
      shareNotesHTML() +
      '<section class="mat-cta">' +
      '<p>素材找够了，就去把它接成一段话。</p>' +
      '<button type="button" class="site-btn site-btn--primary" data-site-action="build">去构思台搭一张图 →</button>' +
      (T ? '<button type="button" class="site-btn" data-site-action="topic">看善行银行怎么一题多证</button>' : '') +
      '</section>' +
      footerHTML() +
      '</main>';
  }

  /* ---------------- 一题多证（论题页） ---------------- */
  function stanceHTML() {
    return (
      '<section class="tp-stance-sec">' +
      '<div class="kicker">01 · 先选站位</div>' +
      '<h2 class="sec-title">三种站法，用的是三套论据</h2>' +
      '<p class="sec-lead">同一份材料，站的位置不同，要证明的东西就不同。先想清楚你要站在哪，再去挑材料——反过来做，材料就会把你拖着走。</p>' +
      '<div class="tp-stance-grid">' +
      T.stances.map(function (s) {
        return (
          '<article class="tp-stance-card" data-stance="' + esc(s.id) + '">' +
          '<div class="tp-stance-head"><span class="tp-stance-seal">' + esc(s.seal) + '</span>' +
          '<span class="tp-stance-en">' + esc(s.en) + '</span></div>' +
          '<h3 class="tp-stance-name">' + esc(s.name) + '</h3>' +
          '<p class="tp-stance-one">' + esc(s.one) + '</p>' +
          '<ul class="tp-stance-points">' + s.points.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
          '</article>'
        );
      }).join('') +
      '</div>' +
      '</section>'
    );
  }

  function evItemHTML(it, gid, idx) {
    return (
      '<article class="tp-ev-item">' +
      '<div class="tp-ev-item-head"><span class="tp-ev-type">' + esc(it.type) + '</span>' +
      '<span class="tp-ev-src">' + esc(it.src) + '</span></div>' +
      '<p class="tp-ev-text">' + esc(it.text) + '</p>' +
      '<div class="tp-ev-body">' +
      '<p class="tp-ev-proves"><b>它证明了什么</b>' + esc(it.proves) + '</p>' +
      '<p class="tp-ev-use"><b>怎么接</b>' + esc(it.use) + '</p>' +
      '</div>' +
      '<div class="tp-ev-copy"><button type="button" class="tp-ev-copy-btn" data-site-action="copy-ev" data-g="' + esc(gid) + '" data-i="' + idx + '">复制这一段</button></div>' +
      '</article>'
    );
  }

  function evGroupHTML(g) {
    var items = evType === 'all' ? g.items : g.items.filter(function (it) { return it.type === evType; });
    if (!items.length) return '';
    var st = null;
    T.stances.forEach(function (s) { if (s.id === g.stance) st = s; });
    return (
      '<div class="tp-ev-group" data-group="' + esc(g.id) + '">' +
      '<div class="tp-ev-group-head">' +
      '<span class="tp-ev-claim-no">' + esc(g.id.replace('g', '')) + '</span>' +
      '<div class="ev-claim-main">' +
      '<div class="tp-ev-claim-top"><h3 class="tp-ev-claim">' + esc(g.claim) + '</h3>' +
      '<span class="tp-ev-stance">' + (st ? esc(st.name) : '') + '</span></div>' +
      '<p class="tp-ev-claim-lead">' + esc(g.lead) + '</p>' +
      '</div>' +
      '<span class="tp-ev-count">' + items.length + ' 条</span>' +
      '</div>' +
      '<div class="tp-ev-list">' + items.map(function (it) { return evItemHTML(it, g.id, g.items.indexOf(it)); }).join('') + '</div>' +
      '</div>'
    );
  }

  function evListHTML() {
    var html = T.groups.map(evGroupHTML).join('');
    return html || '<p class="tp-ev-empty">这一类暂时没有条目，换个筛选看看。</p>';
  }

  function evFiltersHTML() {
    var order = ['名言', '史例', '案例', '理论', '类比'];
    var types = ['all'];
    T.groups.forEach(function (g) {
      g.items.forEach(function (it) { if (types.indexOf(it.type) < 0) types.push(it.type); });
    });
    types.sort(function (a, b) {
      if (a === 'all') return -1;
      if (b === 'all') return 1;
      var ia = order.indexOf(a), ib = order.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    return (
      '<div class="tp-ev-filters">' +
      types.map(function (t) {
        var label = t === 'all' ? '全部' : t;
        return '<button type="button" class="mat-filter' + (t === evType ? ' is-on' : '') + '" data-site-action="ev-filter" data-type="' + esc(t) + '">' + esc(label) + '</button>';
      }).join('') +
      '</div>'
    );
  }

  function topicLabHTML(l) {
    var open = !!labOpen[l.id];
    return (
      '<article class="tp-lab' + (open ? ' is-open' : '') + '" data-lab="' + esc(l.id) + '">' +
      '<h3 class="tp-lab-title">' + esc(l.title) + '</h3>' +
      '<div class="tp-lab-bad"><span class="tp-lab-tag tp-lab-tag--bad">病段</span>' +
      '<p>' + esc(l.bad) + '</p></div>' +
      '<div class="tp-lab-actions">' +
      '<button type="button" class="site-btn site-btn--ghost" data-site-action="lab-reveal" data-lab="' + esc(l.id) + '">' +
      (open ? '收起诊断' : '先自己想想，再点开诊断') + '</button>' +
      '</div>' +
      '<div class="tp-lab-body">' +
      '<div class="tp-lab-block"><span class="tp-lab-tag tp-lab-tag--diag">诊断</span><p>' + esc(l.diag) + '</p></div>' +
      '<div class="tp-lab-block tp-lab-block--good"><span class="tp-lab-tag tp-lab-tag--good">修段</span><p>' + esc(l.good) + '</p>' +
      '<p class="tp-lab-note">' + esc(l.note) + '</p></div>' +
      '</div>' +
      '</article>'
    );
  }

  function topicHTML() {
    var n = 0;
    T.groups.forEach(function (g) { n += g.items.length; });
    return topBarHTML() +
      '<main class="site-main site-main--topic">' +
      '<section class="tp-topic-head">' +
      '<div class="mat-head-top">' +
      '<button type="button" class="site-back" data-site-action="read"><span>←</span> 素材库</button>' +
      '<span class="mat-count">第 ' + esc(T.no) + ' 期 · 一题多证</span>' +
      '</div>' +
      '<div class="kicker">' + esc(T.kicker) + '</div>' +
      '<h1 class="mat-title">' + esc(T.title) + '</h1>' +
      '<p class="sec-lead">' + esc(T.lead) + '</p>' +
      '<div class="tp-prompt-card">' +
      '<div class="tp-prompt-src">题目 · ' + esc(T.prompt.src) + '</div>' +
      '<p class="tp-prompt-text">' + esc(T.prompt.text) + '</p>' +
      '<p class="tp-prompt-ask">' + esc(T.prompt.ask) + '</p>' +
      '</div>' +
      '</section>' +
      stanceHTML() +
      '<section class="tp-ev-sec">' +
      '<div class="kicker">02 · 论据库</div>' +
      '<h2 class="sec-title">' + n + ' 条论据，按「它证明了什么」分类</h2>' +
      '<p class="sec-lead">每条分三段：材料本身、它到底证明了什么、以及怎么把它接进段落。同一个道理，可以用一句古语，也可以用一件眼前的事——先认道理，再挑材料。</p>' +
      evFiltersHTML() +
      '<div id="tp-ev-list">' + evListHTML() + '</div>' +
      '</section>' +
      '<section class="tp-lab-sec">' +
      '<div class="kicker">03 · 论证工坊</div>' +
      '<h2 class="sec-title">同一段，改三遍</h2>' +
      '<p class="sec-lead">下面三段都是真出现过的写法：材料没错，问题出在「接」的那一步。先读病段，自己想想哪里断了，再点开诊断。</p>' +
      T.labs.map(topicLabHTML).join('') +
      '</section>' +
      '<section class="tp-method-sec">' +
      '<div class="kicker">04 · 说理四法</div>' +
      '<h2 class="sec-title">让论证成立的四件事</h2>' +
      '<div class="tp-method-grid">' +
      T.methods.map(function (m) {
        return '<div class="tp-method-card"><span class="tp-method-no">' + esc(m.no) + '</span>' +
          '<div><h3>' + esc(m.name) + '</h3><p>' + esc(m.text) + '</p></div></div>';
      }).join('') +
      '</div>' +
      '<div class="tp-check-block">' +
      '<h3 class="tp-check-title">写完自检 · 八条</h3>' +
      '<p class="tp-check-lead">勾掉一条算一条，勾完还剩几条，就是这篇文章的风险点。</p>' +
      '<div class="tp-check-list">' +
      T.checks.map(function (c, i) {
        return '<button type="button" class="tp-check-item' + (checked[i] ? ' is-on' : '') + '" data-site-action="check" data-idx="' + i + '">' +
          '<span class="tp-check-box" aria-hidden="true"></span><span>' + esc(c) + '</span></button>';
      }).join('') +
      '</div>' +
      '<div class="tp-check-count" id="tp-check-count">' + checkCountText() + '</div>' +
      '</div>' +
      '</section>' +
      '<section class="tp-topic-next">' +
      '<div class="tp-topic-next-in">' +
      '<span class="tp-tn-kicker">还在长</span>' +
      '<p>这不是为某一次作业单独做的一批材料。下一期接着收课堂分享里的论据，按同一张表归档：先认它证明了什么，再决定放哪一格。</p>' +
      '</div></section>' +
      '<section class="mat-cta">' +
      '<p>论据备齐了，剩下的活是把它搭成一张图。</p>' +
      '<button type="button" class="site-btn site-btn--primary" data-site-action="build">去构思台，自己搭 →</button>' +
      '<button type="button" class="site-btn" data-site-action="read">回到十八则主题库</button>' +
      '</section>' +
      footerHTML() +
      '</main>';
  }

  function checkCountText() {
    var on = 0;
    for (var k in checked) { if (checked[k]) on++; }
    var left = T.checks.length - on;
    return left === 0 ? '八条都过了，可以开始写。' : '还剩 ' + left + ' 条没过。';
  }

  function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text);
        return;
      }
    } catch (e) { /* 落到下面的兜底 */ }
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e2) { /* ignore */ }
    document.body.removeChild(ta);
  }

  /* ---------------- 配对小游戏 ---------------- */
  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function buildGame() {
    var pairs = D.match.pairs;
    gameState = {
      left: shuffle(pairs.map(function (p, i) { return { key: i, text: p.a }; })),
      right: shuffle(pairs.map(function (p, i) { return { key: i, text: p.b }; })),
      sel: null,
      matched: 0,
      attempts: 0,
      done: false,
      msg: ''
    };
  }

  function gameHTML() {
    if (!gameState) buildGame();
    var gs = gameState;
    return (
      '<section class="mat-game" id="mat-game">' +
      '<div class="kicker">互动 · 30 秒</div>' +
      '<h2 class="mat-title mat-title--sm">' + esc(D.match.title) + '</h2>' +
      '<p class="sec-lead">' + esc(D.match.lead) + '</p>' +
      '<div class="game-cols">' +
      '<div class="game-col"><div class="game-col-title">素材</div>' +
      gs.left.map(function (it, idx) {
        return '<button type="button" class="game-card" data-site-action="game-left" data-idx="' + idx + '">' + esc(it.text) + '</button>';
      }).join('') +
      '</div>' +
      '<div class="game-col"><div class="game-col-title">它证明了什么</div>' +
      gs.right.map(function (it, idx) {
        return '<button type="button" class="game-card" data-site-action="game-right" data-idx="' + idx + '">' + esc(it.text) + '</button>';
      }).join('') +
      '</div>' +
      '</div>' +
      '<div class="game-status" id="game-status">' + esc(gs.msg || '先点左边一张，再点右边一张。') + '</div>' +
      '<div class="game-done" id="game-done">' + (gs.done ? '🎉 六对全中，共试 ' + gs.attempts + ' 次。这套「素材 → 它证明了什么」的写法，你已经上手了。' : '') + '</div>' +
      '</section>'
    );
  }

  /* ---------------- 挂载 ---------------- */
  function mount() {
    var app = document.getElementById('app');
    if (!app) return;
    document.body.classList.add('site-mode');
    if (view === 'topic' && T) {
      app.innerHTML = '<div id="site-route">' + topicHTML() + '</div>';
    } else if (view === 'materials') {
      if (!gameState) buildGame();
      app.innerHTML = '<div id="site-route">' + materialsHTML() + '</div>';
    } else if (view === 'share' && SH) {
      app.innerHTML = '<div id="site-route">' + shareHTML() + '</div>';
    } else {
      app.innerHTML = '<div id="site-route">' + homeHTML() + '</div>';
    }
    window.scrollTo(0, 0);
  }

  /* 把当前视图写进地址栏（?view=topic / ?view=read），刷新与分享都能落回同一页。 */
  function syncURL(v, push) {
    try {
      var q = new URLSearchParams(location.search);
      if (v === 'topic') q.set('view', 'topic');
      else if (v === 'materials') q.set('view', 'read');
      else if (v === 'share') q.set('view', 'share');
      else q.delete('view');
      var s = q.toString();
      var url = location.pathname + (s ? '?' + s : '');
      if (push) history.pushState({ siteView: v }, '', url);
      else history.replaceState({ siteView: v }, '', url);
    } catch (err) { /* 无 history 环境时忽略 */ }
  }

  function viewFromURL() {
    try {
      var qv = new URLSearchParams(location.search).get('view');
      if (qv === 'topic' && T) return 'topic';
      if (qv === 'read') return 'materials';
      if (qv === 'share' && SH) return 'share';
    } catch (err) { /* ignore */ }
    return 'home';
  }

  /* 交还给构思台：派发 hashchange，由 app.js 自己的 route() 重渲染。 */
  function goWorkshop() {
    view = 'workshop';
    syncURL('workshop');
    document.body.classList.remove('site-mode');
    if (location.hash !== '#/workshop') {
      location.hash = '#/workshop';
      return;
    }
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }

  /* 构思台是原页面，本身没有回站入口：在顶部补一个「← 网站首页」，
     页脚再留一个文字入口兜底（只注入，不改原模板）。 */
  function injectHomeEntry() {
    var mast = document.querySelector('.masthead .masthead-inner');
    if (mast && !mast.querySelector('.site-home-btn')) {
      var back = document.createElement('a');
      back.className = 'site-home-btn';
      back.href = '#';
      back.dataset.siteAction = 'home';
      back.title = '回到网站首页';
      back.textContent = '← 网站首页';
      var anchor = mast.querySelector('.header-library');
      if (anchor) mast.insertBefore(back, anchor);
      else mast.appendChild(back);
    }

    var foot = document.querySelector('.site-foot .foot-right');
    if (!foot) return;
    if (foot.querySelector('.site-home-entry')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'text-btn site-home-entry';
    btn.dataset.siteAction = 'home';
    btn.textContent = '网站首页';
    foot.insertBefore(btn, foot.firstChild);
  }

  /* ---------------- 交互 ---------------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-site-action]');
    if (!el) return;
    var action = el.dataset.siteAction;

    if (action === 'theme') {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      document.documentElement.style.colorScheme = next;
      try { localStorage.setItem(THEME_KEY, next); } catch (err) { /* ignore */ }
      el.outerHTML = themeButtonHTML();
      return;
    }

    if (action === 'home') {
      e.preventDefault();
      view = 'home';
      document.body.classList.add('site-mode');
      syncURL('home', true);
      mount();
      return;
    }

    if (action === 'read') {
      view = 'materials';
      gameState = null;
      document.body.classList.add('site-mode');
      syncURL('materials', true);
      mount();
      return;
    }

    if (action === 'topic') {
      view = 'topic';
      evType = 'all';
      syncURL('topic', true);
      mount();
      return;
    }

    if (action === 'share') {
      view = 'share';
      document.body.classList.add('site-mode');
      syncURL('share', true);
      mount();
      return;
    }

    if (action === 'share-filter') {
      shareCat = el.dataset.cat;
      var spBox = document.getElementById('sp-list-box');
      if (spBox) spBox.innerHTML = shareGroupsHTML();
      document.querySelectorAll('.mat-filter[data-site-action="share-filter"]').forEach(function (b) {
        b.classList.toggle('is-on', b.dataset.cat === shareCat);
      });
      return;
    }

    if (action === 'toggle-share') {
      var sid = el.dataset.id;
      shareOpen[sid] = !shareOpen[sid];
      var spCard = document.querySelector('.sp-item[data-sp="' + sid + '"]');
      if (spCard) {
        spCard.classList.toggle('is-open', !!shareOpen[sid]);
        el.setAttribute('aria-expanded', shareOpen[sid] ? 'true' : 'false');
        var plus = el.querySelector('.sp-plus');
        if (plus) plus.textContent = shareOpen[sid] ? '−' : '+';
      }
      return;
    }

    if (action === 'copy-share') {
      var picked = null;
      if (SH) {
        SH.groups.forEach(function (g) {
          g.items.forEach(function (it) { if (it.id === el.dataset.id) picked = it; });
        });
      }
      if (!picked) return;
      copyText('【素材】' + picked.who + '：' + picked.story +
        '\n【它证明了什么】' + picked.proves[0] +
        '\n【怎么接】' + picked.bridge +
        '\n【出处】' + SH.meta.src);
      var oldTxt = el.textContent;
      el.textContent = '已复制';
      el.classList.add('is-done');
      setTimeout(function () { el.textContent = oldTxt; el.classList.remove('is-done'); }, 1500);
      return;
    }

    if (action === 'ev-filter') {
      evType = el.dataset.type;
      var evBox = document.getElementById('tp-ev-list');
      if (evBox) evBox.innerHTML = evListHTML();
      document.querySelectorAll('.tp-ev-filters .mat-filter').forEach(function (b) {
        b.classList.toggle('is-on', b.dataset.type === evType);
      });
      return;
    }

    if (action === 'lab-reveal') {
      var lid = el.dataset.lab;
      labOpen[lid] = !labOpen[lid];
      var labEl = document.querySelector('.tp-lab[data-lab="' + lid + '"]');
      if (labEl) {
        labEl.classList.toggle('is-open', !!labOpen[lid]);
        el.textContent = labOpen[lid] ? '收起诊断' : '先自己想想，再点开诊断';
      }
      return;
    }

    if (action === 'copy-ev') {
      var grp = null;
      T.groups.forEach(function (x) { if (x.id === el.dataset.g) grp = x; });
      if (!grp) return;
      var item = grp.items[Number(el.dataset.i)];
      if (!item) return;
      var payload = '【素材】' + item.text + '\n【出处】' + item.src +
        '\n【它证明了什么】' + item.proves + '\n【怎么接】' + item.use;
      copyText(payload);
      var oldText = el.textContent;
      el.textContent = '已复制';
      el.classList.add('is-done');
      setTimeout(function () {
        el.textContent = oldText;
        el.classList.remove('is-done');
      }, 1500);
      return;
    }

    if (action === 'check') {
      var ci = el.dataset.idx;
      checked[ci] = !checked[ci];
      el.classList.toggle('is-on', !!checked[ci]);
      saveChecks();
      var cc = document.getElementById('tp-check-count');
      if (cc) cc.textContent = checkCountText();
      return;
    }

    if (action === 'build') {
      goWorkshop();
      return;
    }

    if (action === 'filter') {
      cat = el.dataset.cat;
      var grid = document.getElementById('mat-grid');
      if (!grid) return;
      var list = cat === 'all' ? D.cards : D.cards.filter(function (c) { return c.cat === cat; });
      grid.innerHTML = list.map(cardHTML).join('');
      document.querySelectorAll('.mat-filter').forEach(function (b) {
        var on = b.dataset.cat === cat;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      var countEl = document.querySelector('.mat-count');
      if (countEl) countEl.textContent = list.length + ' / ' + D.cards.length + ' 则';
      return;
    }

    if (action === 'analyze-paragraph') {
      var input = document.getElementById('para-input');
      var result = document.getElementById('para-result');
      if (!input || !result) return;
      if (input.value.trim().length < 20) {
        result.innerHTML = '<p class="mat-lab-empty">至少贴一段完整的话。</p>';
        return;
      }
      result.innerHTML = whyHTML(input.value.trim(), '');
      return;
    }

    if (action === 'toggle-card') {
      var card = el.closest('.mat-card');
      if (!card) return;
      var open = card.classList.toggle('is-open');
      el.setAttribute('aria-expanded', open ? 'true' : 'false');
      return;
    }

    if (action === 'game-left') {
      var gs = gameState;
      if (!gs || gs.done) return;
      gs.sel = Number(el.dataset.idx);
      document.querySelectorAll('.game-col:first-child .game-card').forEach(function (c) {
        c.classList.toggle('is-sel', Number(c.dataset.idx) === gs.sel);
      });
      setGameStatus('已选一张，再点右边的一张配对…');
      return;
    }

    if (action === 'game-right') {
      var gs2 = gameState;
      if (!gs2 || gs2.done || gs2.sel === null) {
        setGameStatus('先点左边的一张素材，再点右边。');
        return;
      }
      var li = Number(el.dataset.idx);
      var ok = gs2.right[li].key === gs2.left[gs2.sel].key;
      gs2.attempts++;
      var leftBtn = document.querySelector('.game-col:first-child .game-card[data-idx="' + gs2.sel + '"]');
      if (ok) {
        if (leftBtn) { leftBtn.classList.add('is-matched'); leftBtn.disabled = true; }
        el.classList.add('is-matched');
        el.disabled = true;
        gs2.matched++;
        gs2.sel = null;
        if (gs2.matched === D.match.pairs.length) {
          gs2.done = true;
          setGameStatus('');
          var done = document.getElementById('game-done');
          if (done) done.textContent = '🎉 六对全中，共试 ' + gs2.attempts + ' 次。这套「素材 → 它证明了什么」的写法，你已经上手了。';
        } else {
          setGameStatus('✅ 配上了，还剩 ' + (D.match.pairs.length - gs2.matched) + ' 对。');
        }
      } else {
        gs2.sel = null;
        document.querySelectorAll('.game-col:first-child .game-card').forEach(function (c) { c.classList.remove('is-sel'); });
        el.classList.add('is-shake');
        setTimeout(function () { el.classList.remove('is-shake'); }, 380);
        setGameStatus('❌ 没配上，再想想这条素材到底证明了什么。');
      }
      return;
    }
  });

  function setGameStatus(text) {
    var el = document.getElementById('game-status');
    if (el) el.textContent = text;
    if (gameState) gameState.msg = text;
  }

  /* 浏览器的后退/前进：跟着地址栏回到对应的一页；构思台的 hash 路由交给 app.js。 */
  window.addEventListener('popstate', function () {
    var h = location.hash;
    if (h.indexOf('#/') === 0) {
      /* 回到构思台/设置页：把站点外皮撤掉，交给 app.js 自己的路由 */
      document.body.classList.remove('site-mode');
      return;
    }
    var v = viewFromURL();
    if (v === view) return;
    view = v;
    gameState = null;
    document.body.classList.add('site-mode');
    mount();
  });

  /* 产品主入口只有构思台：没有深链接时直接进入构思台；旧素材/专题地址仍可显式访问。 */
  var initialView = '';
  try { initialView = new URLSearchParams(location.search).get('view') || ''; } catch (e) { /* ignore */ }
  if (!location.hash && !initialView) {
    location.replace(location.pathname + location.search + '#/workshop');
    return;
  }
  if (location.hash === '#/workshop' || location.hash === '#/admin' || location.hash === '#/article') {
    view = 'workshop';
    document.body.classList.remove('site-mode');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    try {
      var qv = new URLSearchParams(location.search).get('view');
      if (qv === 'topic' && T) view = 'topic';
      else if (qv === 'read') view = 'materials';
      else if (qv === 'share' && SH) view = 'share';
    } catch (e) { /* ignore */ }
    view = view === 'topic' || view === 'materials' || view === 'share' ? view : 'home';
    mount();
  }
})();
