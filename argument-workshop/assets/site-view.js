/* ArgCore 论核 · 顶层视图层（增量文件）
 *
 * 作用：把原来的「构思台」往下压一层，上面加一个站点首页——
 * 首页讲清项目要解决什么，然后给出两条路：
 *   搭 · 自己搭一张论证图（原有构思台，原样保留）
 *   读 · 先读十八则素材（本次新增的素材库）
 *
 * 设计约束（与前一轮一致）：
 * - 不依赖 location.hash（app.js 的 route() 会把未知 hash 顶回 #/，硬接会形成监听循环）；
 * - 不改动 app.js / workshop.js / coach*.js / feedback*.js 源码，只在渲染结果上做外部接管；
 * - 回到构思台时直接派发 hashchange，交还给 app.js 自己的 render()。
 */
(function () {
  var D = window.ArgSite;
  if (!D) return;

  var THEME_KEY = 'argument-workshop-theme';
  var view = 'home';            // home | materials | workshop
  var cat = 'all';
  var gameState = null;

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
      '<a class="site-brand" href="#" data-site-action="home" aria-label="回到首页">' +
      '<span class="site-seal">论核</span>' +
      '<span class="site-brand-text"><b>ArgCore</b><span>高中议论文论证研习</span></span>' +
      '</a>' +
      '<nav class="site-nav">' +
      '<button type="button" class="site-nav-btn" data-site-action="read">素材库</button>' +
      '<button type="button" class="site-nav-btn" data-site-action="build">构思台</button>' +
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
      '<div class="hero-hint">往下滚，看清我们在解决什么问题 ↓</div>' +
      '</section>'
    );
  }

  function painHTML() {
    var intro = D.intro;
    return (
      '<section class="sec" id="site-pain">' +
      '<div class="sec-inner">' +
      '<div class="kicker">01 · 我们要解决什么</div>' +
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
      '<section class="sec" id="site-peek">' +
      '<div class="sec-inner">' +
      '<div class="kicker">03 · 素材卡长什么样</div>' +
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
      '<section class="sec sec--alt" id="site-how">' +
      '<div class="sec-inner">' +
      '<div class="kicker">04 · 怎么用</div>' +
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

  function homeHTML() {
    return topBarHTML() +
      '<main class="site-main">' +
      heroHTML() + painHTML() + pathsHTML() + peekHTML() + howHTML() + footerHTML() +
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
      '<p class="mat-demo-note">拆解：' + esc(c.demoNote) + '</p></div>' +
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
      '<button type="button" class="site-back" data-site-action="home"><span>←</span> 首页</button>' +
      '<span class="mat-count">' + cards.length + ' / ' + D.cards.length + ' 则</span>' +
      '</div>' +
      '<div class="kicker">READ · 先读别人怎么接</div>' +
      '<h1 class="mat-title">' + D.cards.length + ' 则素材，读的是「怎么接」</h1>' +
      '<p class="sec-lead">每则都拆成三层：原文怎么说、能扣在哪个论点上、示范段怎么把它接进段落。点开一枚卡片看全文。</p>' +
      '<p class="mat-source-note">引文以原文为准；“概括/转述”不是直接引语。示范段只供拆解，请自己重写。</p>' +
      '<div class="mat-filters">' +
      D.cats.map(function (k) {
        return '<button type="button" class="mat-filter' + (k.id === cat ? ' is-on' : '') + '" aria-pressed="' + (k.id === cat ? 'true' : 'false') + '" data-site-action="filter" data-cat="' + esc(k.id) + '">' + esc(k.name) + '</button>';
      }).join('') +
      '</div>' +
      '</section>' +
      '<section class="mat-grid" id="mat-grid">' + cards.map(cardHTML).join('') + '</section>' +
      gameHTML() +
      '<section class="mat-cta">' +
      '<p>读完这些，轮到你自己搭一张了。</p>' +
      '<button type="button" class="site-btn site-btn--primary" data-site-action="build">去构思台，自己搭 →</button>' +
      '</section>' +
      footerHTML() +
      '</main>';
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
    if (view === 'materials') {
      if (!gameState) buildGame();
      app.innerHTML = '<div id="site-route">' + materialsHTML() + '</div>';
    } else {
      app.innerHTML = '<div id="site-route">' + homeHTML() + '</div>';
    }
    window.scrollTo(0, 0);
  }

  /* 交还给构思台：派发 hashchange，由 app.js 自己的 route() 重渲染。 */
  function goWorkshop() {
    view = 'workshop';
    document.body.classList.remove('site-mode');
    if (location.hash !== '#/workshop') {
      location.hash = '#/workshop';
      return;
    }
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }

  /* 构思台页脚补一个「网站首页」入口（增量注入，不改源码）。 */
  function injectHomeEntry() {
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
      try { history.replaceState(null, '', location.pathname + location.search); } catch (err) { /* ignore */ }
      mount();
      return;
    }

    if (action === 'read') {
      view = 'materials';
      gameState = null;
      mount();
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

  /* 初始：深链接直接保留构思台 / 教师入口，其余才接管为首页。 */
  if (location.hash === '#/workshop' || location.hash === '#/admin') {
    view = 'workshop';
    document.body.classList.remove('site-mode');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    view = 'home';
    mount();
  }
  injectHomeEntry();
  setInterval(injectHomeEntry, 1000);
})();
