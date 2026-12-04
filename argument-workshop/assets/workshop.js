/* 构思台：本地“AI 构思助手 + 结构找茬”规则引擎（演示版）
 * 只负责分类、归纳、结构检查；所有内容留在浏览器本地。
 */
(function () {
  const TYPE_LABEL = {
    claim: '中心论点',
    reason: '分论点',
    evidence: '论据',
    counter: '质疑 / 反方',
    other: '想法'
  };

  function clean(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }
  function cnLen(s) {
    return Array.from(clean(s)).length;
  }
  function has(re, t) {
    return re.test(t);
  }

  function classify(text, opts) {
    const t = clean(text);
    const options = opts || {};
    const evidenceRe = /(例如|比如|譬如|据报道|据研究|实验|数据|调查|有一次|德西|余姚|雨田|孔子|子路|新闻|统计)/;
    const counterRe = /(但是|然而|有人|反对者|反方|质疑|难道|会不会|另一方面|虽说|诚然)/;
    const reasonRe = /(因为|由于|所以|因此|如果|一旦|就会|说明|意味着|导致|只有|才能|之所以|否则)/;
    const claimRe = /(我认为|在我看来|我觉得|我以为|应该|不该|值得|反对|支持|赞成|不能|必须|莫|勿|是好事|不是好事)/;

    if (options.forceClaim && !evidenceRe.test(t) && !counterRe.test(t)) return 'claim';
    if (evidenceRe.test(t)) return 'evidence';
    if (counterRe.test(t) && !/^(我认为|我觉得|在我看来)/.test(t)) return 'counter';
    if (/^(我认为|我觉得|在我看来|我以为)/.test(t) && claimRe.test(t)) return 'claim';
    if (reasonRe.test(t)) return 'reason';
    if (claimRe.test(t)) return 'claim';
    return 'other';
  }

  function summarize(text, type) {
    const raw = clean(text);
    const clauses = raw
      .split(/[，,。；;！？!?]/)
      .map(function (c) { return clean(c); })
      .filter(Boolean)
      .map(function (c) {
        return c.replace(/^(我觉得|我认为|在我看来|我以为|就是说|其实|然后|而且|因为|由于|所以|比如|例如|再就是|另外|还有就是|首先|其次|最后|总之)[，,：:\s]*/g, '');
      })
      .filter(Boolean);
    const max = type === 'claim' ? 34 : (type === 'evidence' ? 34 : 28);
    const shorten = function (textValue, limit) {
      const chars = Array.from(textValue);
      if (chars.length <= limit) return textValue;
      return chars.slice(0, limit - 1).join('').replace(/[，,、；;：:\s]+$/, '') + '…';
    };
    if (!clauses.length) return shorten(raw, max);

    const stanceRe = /(我认为|应该|不该|值得|反对|支持|不能|必须|是好事|不是好事|利大于弊|弊大于利)/;
    const reasonRe = /(就|会|才|说明|意味着|导致|所以|因此|反而|只有|否则)/;
    const sourceRe = /(比如|例如|实验|数据|调查|统计|研究|报道|有一次|\d)/;
    const counterRe = /(有人|反对|质疑|难道|会不会|但是|然而|诚然)/;

    let core = clauses[0];
    if (type === 'claim') {
      const stanceClause = clauses.find(function (c) { return stanceRe.test(c); }) || clauses[clauses.length - 1];
      const stanceIndex = clauses.indexOf(stanceClause);
      if (stanceIndex > 0 && cnLen(clauses[0] + '，' + stanceClause) <= max + 2) {
        core = clauses[0] + '，' + stanceClause;
      } else {
        core = stanceClause;
      }
    } else if (type === 'reason') {
      const effect = clauses.find(function (c) { return reasonRe.test(c); });
      if (clauses.length > 1 && /^(因为|由于|如果|一旦)/.test(raw) && effect) {
        core = clauses[0] + ' → ' + effect;
      } else {
        core = effect || clauses[0];
      }
    } else if (type === 'evidence') {
      const numberClause = clauses.find(function (c) { return /\d/.test(c); });
      const resultClause = clauses.find(function (c) {
        return c !== numberClause && /(下降|上升|增加|减少|提高|降低|发现|表明|反而|导致|结果)/.test(c);
      });
      if (numberClause && resultClause) {
        const sourceShort = numberClause
          .replace(/^(某项|一项)/, '')
          .replace(/^针对/, '')
          .replace(/的调查(发现)?$/, '')
          .replace(/^的/, '')
          .trim();
        const resultShort = resultClause
          .replace(/^在[^，。]*中的?/, '')
          .replace(/^最后/, '')
          .trim();
        core = sourceShort + '：' + resultShort;
      } else {
        const withSource = clauses.find(function (c) { return sourceRe.test(c); });
        core = withSource || clauses[clauses.length - 1];
        if (clauses.length > 1 && core !== clauses[0]) core = clauses[0] + '，' + core;
      }
    } else if (type === 'counter') {
      core = clauses.find(function (c) { return counterRe.test(c); }) || clauses[0];
    } else {
      core = clauses.slice().sort(function (a, b) { return cnLen(a) - cnLen(b); })[0] || clauses[0];
    }
    core = core.replace(/\s*→\s*/g, ' → ');
    return shorten(core, max) || shorten(raw, max);
  }

  function replyFor(type, state) {
    const nodes = (state && state.nodes) || [];
    const mode = state && state.mode;
    const claim = nodes.find(function (n) { return n.type === 'claim'; });
    const reasons = nodes.filter(function (n) { return n.type === 'reason'; });
    const evidence = nodes.filter(function (n) { return n.type === 'evidence'; });
    const unlinked = evidence.filter(function (e) { return !e.parentId; });
    const placement = state && state.placement;
    const ideaMode = mode === 'ideas-first' && !claim;
    let head;
    if (placement === 'other' && type === 'claim') {
      head = ideaMode ? '这句我先放进“想法池”，AI 觉得像“中心论点”。' : '这句和现有论点有点像，我先放进“想法池”，你可以决定要不要替换。';
    } else if (placement === 'other') {
      head = '这句我先放进“想法池”，AI 觉得像“' + (TYPE_LABEL[type] || '想法') + '”。';
    } else if (placement === 'claim') {
      head = '我把这句放进了“中心论点”。';
    } else {
      head = {
        claim: '这句更像一个论点，我先放进“想法池”。',
        reason: '这句更像一条“分论点”。',
        evidence: '这句更像一条“论据”。',
        counter: '这句是反方或质疑，我放进了“质疑区”。',
        other: '我先把它放进“想法池”。'
      }[type] || '我先记下了。';
    }

    let next;
    if (mode === 'ideas-first' && !claim && !nodes.some(function (n) { return n.type !== 'other'; })) {
      next = '先不用急着下结论。继续把零碎想法倒出来，等会儿我们再一起收拢成论点。';
    } else if (!claim && mode === 'ideas-first') {
      next = '想法已经有一些了。你可以继续补充，也可以点“汇总成论点”，看看能收成一句什么判断。';
    } else if (!claim) {
      next = '你的中心论点是什么？用一句“我认为……”写写看。';
    } else if (reasons.length < 2) {
      next = '再补一条理由：为什么？最好和刚才那条不是一个意思。';
    } else if (evidence.length === 0) {
      next = '能给其中一条理由配一个例子、数据或新闻吗？';
    } else if (unlinked.length) {
      next = '还有论据没有归位。把它拖到某条分论点上，或者用操作条里的“挂到”选择。';
    } else {
      next = '结构差不多了。点“检查结构”，我来找找茬。';
    }
    return head + ' ' + next;
  }

  function stanceOf(texts) {
    const t = texts.join(' ');
    const pos = (t.match(/(支持|赞成|值得|应该|能让|鼓励|好处|有效|有利|必要|重要|合理|更好|愿意)/g) || []).length;
    const neg = (t.match(/(反对|不该|不能|有害|问题|伤害|警惕|异化|变味|功利|取消|无效|不合理|更糟|危险)/g) || []).length;
    if (pos && neg) return '辩证';
    if (neg) return '反对';
    if (pos) return '支持';
    return '待明确';
  }

  function stripReason(s) {
    return clean(s)
      .replace(/^(因为|由于|理由在于|之所以)[，,：:\s]*/g, '')
      .replace(/[。！？!?]+$/g, '');
  }

  function synthesize(state) {
    const nodes = state.nodes || [];
    const messages = state.messages || [];
    const claim = nodes.find(function (n) { return n.type === 'claim'; });
    if (claim) return { text: claim.text, source: 'existing', stance: stanceOf([claim.text]) };

    const candidates = nodes.filter(function (n) {
      return n.suggestedType === 'claim' || n.type === 'claim';
    }).sort(function (a, b) {
      return cnLen(b.text) - cnLen(a.text);
    });
    const best = candidates[0];
    const clear = best && cnLen(best.text) >= 20 &&
      /(我认为|我觉得|应该|不该|反对|支持|值得|不能|必须|赞成)/.test(best.text) &&
      !/(有点怪|说不好|不知道|随便|无所谓)/.test(best.text);
    if (clear) {
      return { text: best.text, source: 'candidate', nodeId: best.id, stance: stanceOf([best.text]) };
    }

    const userTexts = messages
      .filter(function (m) { return m.role === 'user'; })
      .filter(function (m) { return !/(有人|反对者|反方|但是|然而)/.test(m.text); })
      .map(function (m) { return m.text; });
    const stance = stanceOf(userTexts);
    const reason = nodes.find(function (n) {
      return n.type === 'reason' || n.suggestedType === 'reason';
    });
    const reasonText = reason ? stripReason(reason.text) : '';

    let text;
    if (reasonText) {
      text = '我认为，' + reasonText + '；因此，这件事值得认真对待。';
    } else if (stance === '支持') {
      text = '我认为，这件事总体值得支持；关键在于规则是否清楚、是否真正带来好处。';
    } else if (stance === '反对') {
      text = '我认为，这件事弊大于利；它容易让原本的目的走偏。';
    } else if (stance === '辩证') {
      text = '我认为，这件事不能简单支持或反对；关键在于边界和规则是否清楚。';
    } else {
      text = '我认为，这件事的关键不在表面做法，而在它是否守住了本来的目的。';
    }
    return { text: text, source: 'generated', stance: stance };
  }

  function bigrams(s) {
    const t = clean(s).replace(/[^\u4e00-\u9fa5]/g, '');
    const out = {};
    for (let i = 0; i + 2 <= t.length; i += 1) {
      const g = t.slice(i, i + 2);
      out[g] = (out[g] || 0) + 1;
    }
    return out;
  }
  function similarity(a, b) {
    const A = bigrams(a);
    const B = bigrams(b);
    const keys = Object.keys(A);
    if (!keys.length) return 0;
    let inter = 0;
    keys.forEach(function (k) { if (B[k]) inter += 1; });
    return inter / (keys.length + Object.keys(B).length - inter || 1);
  }
  function findDuplicates(items) {
    const pairs = [];
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        if (similarity(items[i].text, items[j].text) > 0.42) pairs.push([items[i], items[j]]);
      }
    }
    return pairs;
  }

  function check(state) {
    const nodes = state.nodes || [];
    const claim = nodes.find(function (n) { return n.type === 'claim'; });
    const reasons = nodes.filter(function (n) { return n.type === 'reason'; });
    const evidence = nodes.filter(function (n) { return n.type === 'evidence'; });
    const counters = nodes.filter(function (n) { return n.type === 'counter'; });
    const unlinked = evidence.filter(function (e) {
      return !e.parentId || !reasons.some(function (r) { return r.id === e.parentId; });
    });
    const reasonsWithEvidence = reasons.filter(function (r) {
      return evidence.some(function (e) { return e.parentId === r.id; });
    });
    const reasonsWithout = reasons.filter(function (r) {
      return !evidence.some(function (e) { return e.parentId === r.id; });
    });
    const causal = reasons.some(function (r) {
      return /(因为|由于|如果|一旦|就会|说明|意味着|导致|只有|才能|否则)/.test(r.text);
    });
    const duplicates = findDuplicates(reasons);
    const issues = [];
    let score = 100;

    if (!claim) {
      score -= 30;
      issues.push({ level: 'critical', text: '还没有中心论点。先在右侧写出你真正想说的判断，再谈分论点。' });
    } else {
      if (cnLen(claim.text) < 12) {
        score -= 10;
        issues.push({ level: 'warn', text: '中心论点偏短，读者看不出你具体赞成或反对什么。' });
      }
      if (!/(我认为|我觉得|应该|不该|值得|反对|支持|不能|必须|莫|勿|是好事|不是好事)/.test(claim.text)) {
        score -= 6;
        issues.push({ level: 'warn', text: '中心论点的判断还不够明确：支持、反对或另有主张，要让人一眼看出来。' });
      }
    }

    if (!reasons.length) {
      score -= 25;
      issues.push({ level: 'critical', text: '没有任何“分论点”。至少补两条理由，说明你为什么这样判断。' });
    } else if (reasons.length === 1) {
      score -= 20;
      issues.push({ level: 'warn', text: '现在只有一条分论点。再加一条不同角度的理由，文章才撑得起来。' });
    }

    if (!evidence.length) {
      score -= 20;
      issues.push({ level: 'warn', text: '还没有论据。给至少一条分论点配一个例子、数据或新闻。' });
    }
    unlinked.forEach(function (e) {
      score -= 6;
      issues.push({ level: 'warn', text: '论据“' + summarize(e.text, 'evidence') + '”还悬在论据池里，没有挂到任何一条分论点上。' });
    });
    reasonsWithout.slice(0, 2).forEach(function (r) {
      score -= 4;
      issues.push({ level: 'tip', text: '分论点“' + summarize(r.text, 'reason') + '”还没有配论据。' });
    });
    evidence.slice(0, 5).forEach(function (e) {
      const parent = reasons.find(function (r) { return r.id === e.parentId; });
      if (parent && cnLen(e.text) >= 6) {
        const support = similarity(e.text + ' ' + (e.full || ''), parent.text);
        if (support < 0.035) {
          score -= 3;
          issues.push({ level: 'warn', text: '论据“' + summarize(e.text, 'evidence') + '”和分论点“' + summarize(parent.text, 'reason') + '”关键词重合少，可能只是挂上去，未必能支撑。' });
        }
      }
      if (!e.source) {
        score -= 1;
        issues.push({ level: 'tip', text: '论据“' + summarize(e.text, 'evidence') + '”还没有来源；补上作者、机构、年份或链接，真实性才可核对。' });
      }
    });
    if (reasons.length >= 2 && !causal) {
      score -= 8;
      issues.push({ level: 'warn', text: '分论点里缺少“因为 / 如果 / 就会”这样的推理词，读起来更像并列的观点，不像一条逻辑链。' });
    }
    duplicates.forEach(function (pair) {
      score -= 5;
      issues.push({ level: 'tip', text: '这两条分论点意思很近：“' + summarize(pair[0].text, 'reason') + '”与“' + summarize(pair[1].text, 'reason') + '”，可以考虑合并或换一个角度。' });
    });
    if (!counters.length) {
      issues.push({ level: 'tip', text: '还没有反方或质疑。不是必须写，但补一句“有人可能会说……”再回应，分论点会更稳。' });
    }
    if (!issues.length) {
      issues.push({ level: 'good', text: '中心论点、分论点、论据都在，逻辑链基本成形。可以带着这张图去写全文了。' });
    }

    score = Math.max(20, Math.min(98, Math.round(score)));
    let grade = '先搭骨架';
    if (score >= 85) grade = '结构清晰';
    else if (score >= 70) grade = '基本成形';
    else if (score >= 55) grade = '还缺承重墙';

    return {
      score: score,
      grade: grade,
      issues: issues,
      stats: {
        claim: !!claim,
        reasons: reasons.length,
        evidence: evidence.length,
        counters: counters.length,
        unlinked: unlinked.length,
        withEvidence: reasonsWithEvidence.length
      }
    };
  }

  function chainLine(state) {
    const claim = (state.nodes || []).find(function (n) { return n.type === 'claim'; });
    const reasons = (state.nodes || []).filter(function (n) { return n.type === 'reason'; });
    const counters = (state.nodes || []).filter(function (n) { return n.type === 'counter'; });
    const parts = [];
    if (claim) parts.push('我的判断是：' + claim.text);
    reasons.slice(0, 2).forEach(function (r) {
      const t = /^因为/.test(r.text) ? r.text : '因为' + stripReason(r.text);
      parts.push(t);
    });
    if (counters[0]) parts.push('有人可能会说：' + counters[0].text);
    if (claim) parts.push('但这些质疑并不能改变我的判断');
    return parts.length ? parts.join('；') + '。' : '（还没有形成逻辑链）';
  }

  function exportOutline(state) {
    const nodes = state.nodes || [];
    const messages = state.messages || [];
    const claim = nodes.find(function (n) { return n.type === 'claim'; });
    const reasons = nodes.filter(function (n) { return n.type === 'reason'; });
    const evidence = nodes.filter(function (n) { return n.type === 'evidence'; });
    const counters = nodes.filter(function (n) { return n.type === 'counter'; });
    const others = nodes.filter(function (n) { return n.type === 'other'; });
    const report = check(state);
    const lines = [];

    lines.push('一、中心论点');
    lines.push(claim ? claim.text : '（还没有中心论点）');
    lines.push('');

    lines.push('二、分论点链');
    if (!reasons.length) {
      lines.push('（还没有分论点。先补两条“为什么”）');
    } else {
      reasons.forEach(function (r, i) {
        lines.push((i + 1) + '. ' + r.text);
        const children = evidence.filter(function (e) { return e.parentId === r.id; });
        if (children.length) {
          children.forEach(function (e) {
            lines.push('   论据：' + e.text);
            if (e.full && e.full !== e.text) lines.push('     详述：' + e.full);
            if (e.source) lines.push('     来源：' + e.source + (e.year ? ' · ' + e.year : '') + (e.url ? ' · ' + e.url : ''));
          });
        } else {
          lines.push('   论据：（待补）');
        }
      });
    }
    lines.push('');

    lines.push('三、质疑 / 反方');
    if (counters.length) {
      counters.forEach(function (c) { lines.push('- ' + c.text); });
    } else {
      lines.push('（还没有。不是必须写，但补一句“有人可能会说……”再回应，分论点会更稳）');
    }
    lines.push('');

    if (others.length) {
      lines.push('四、还没归类的想法');
      others.forEach(function (o) { lines.push('- ' + o.text); });
      lines.push('');
    }

    lines.push(others.length ? '五、一句话逻辑链' : '四、一句话逻辑链');
    lines.push(chainLine(state));
    lines.push('');

    lines.push('结构体检');
    lines.push('结构完整度：' + report.score + '/100（' + report.grade + '）');
    report.issues.slice(0, 4).forEach(function (issue) {
      lines.push('- ' + issue.text);
    });
    if (!messages.length) lines.push('（还没有对话记录）');
    return lines.join('\n');
  }

  window.Workshop = {
    TYPE_LABEL: TYPE_LABEL,
    classify: classify,
    summarize: summarize,
    replyFor: replyFor,
    synthesize: synthesize,
    check: check,
    exportOutline: exportOutline,
    chainLine: chainLine,
    stanceOf: stanceOf
  };
})();
