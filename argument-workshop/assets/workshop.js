/* 构思台：本地“质疑助手 + 结构找茬”规则引擎（演示版）
 * 只负责分类、归纳、结构检查；所有内容留在浏览器本地。
 */
(function () {
  const TYPE_LABEL = {
    claim: '中心论点',
    reason: '分论点',
    warrant: '阐释',
    analysis: '分析 / 回扣',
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
    const claimRe = /(我认为|在我看来|我觉得|我以为|应该|不该|值得|反对|支持|赞成|不能|必须|莫|勿|是好事|不是好事|弊大于利|利大于弊|不可行|可行|合理|不合理|更糟|更好)/;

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
    const warrants = nodes.filter(function (n) { return n.type === 'warrant'; });
    const analyses = nodes.filter(function (n) { return n.type === 'analysis'; });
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
    const reasonsWithoutWarrant = reasons.filter(function (r) {
      return !warrants.some(function (w) { return w.parentId === r.id; });
    });
    const reasonsWithoutAnalysis = reasons.filter(function (r) {
      return evidence.some(function (e) { return e.parentId === r.id; }) && !analyses.some(function (a) { return a.parentId === r.id; });
    });
    const completeReasons = reasons.filter(function (r) {
      return warrants.some(function (w) { return w.parentId === r.id; }) &&
        evidence.some(function (e) { return e.parentId === r.id; }) &&
        analyses.some(function (a) { return a.parentId === r.id; });
    });
    const causal = reasons.some(function (r) {
      return /(因为|由于|如果|一旦|就会|说明|意味着|导致|只有|才能|否则)/.test(r.text);
    });
    const duplicates = findDuplicates(reasons);
    const issues = [];
    let score = 100;

    if (!claim) {
      score -= 30;
      issues.push({ level: 'critical', text: '还没有中心论点。先在左侧写出你真正想说的判断，再谈分论证。' });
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
      issues.push({ level: 'critical', text: '还没有“分论证”。至少建两条，每条都要走完：分论点 → 阐释 → 论据 → 分析。' });
    } else if (reasons.length === 1) {
      score -= 20;
      issues.push({ level: 'warn', text: '现在只有一条分论证。再加一条不同角度的分论证，文章才撑得起来。' });
    }

    if (!warrants.length) {
      score -= 8;
      issues.push({ level: 'warn', text: '还没有“阐释”。分论证不能只有分论点和例子；先说明分论点为什么成立。' });
    }
    if (!analyses.length) {
      score -= 8;
      issues.push({ level: 'warn', text: '还没有“分析 / 回扣”。论据不会自动等于结论，要写出它怎么证明分论点。' });
    }
    if (!evidence.length) {
      score -= 20;
      issues.push({ level: 'warn', text: '还没有论据。给至少一条分论证配一个例子、数据或新闻。' });
    }
    unlinked.forEach(function (e) {
      score -= 6;
      issues.push({ level: 'warn', text: '论据“' + summarize(e.text, 'evidence') + '”还悬在论据池里，没有挂到任何一条分论证上。' });
    });
    reasonsWithout.slice(0, 2).forEach(function (r) {
      score -= 4;
      issues.push({ level: 'tip', text: '分论证“' + summarize(r.text, 'reason') + '”还没有配论据。' });
    });
    reasonsWithoutWarrant.slice(0, 2).forEach(function (r) {
      score -= 2;
      issues.push({ level: 'tip', text: '分论证“' + summarize(r.text, 'reason') + '”还缺阐释：它为什么成立？' });
    });
    reasonsWithoutAnalysis.slice(0, 2).forEach(function (r) {
      score -= 2;
      issues.push({ level: 'tip', text: '分论证“' + summarize(r.text, 'reason') + '”有了论据，还缺分析：它怎么证明分论点？' });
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
    });
    if (reasons.length >= 2 && !causal) {
      score -= 8;
      issues.push({ level: 'warn', text: '分论点句里缺少“因为 / 如果 / 就会”这样的推理词，读起来更像并列的观点。' });
    }
    duplicates.forEach(function (pair) {
      score -= 5;
      issues.push({ level: 'tip', text: '这两条分论点句意思很近：“' + summarize(pair[0].text, 'reason') + '”与“' + summarize(pair[1].text, 'reason') + '”，可以考虑合并或换一个角度。' });
    });
    if (!counters.length) {
      issues.push({ level: 'tip', text: '还没有反方或质疑。不是必须写，但补一句“有人可能会说……”再回应，分论点会更稳。' });
    }
    if (!issues.length) {
      issues.push({ level: 'good', text: '中心论点、分论点、阐释、论据、分析都在，分论证的链条完整。可以带着这张图去写全文了。' });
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
        warrants: warrants.length,
        analyses: analyses.length,
        evidence: evidence.length,
        counters: counters.length,
        unlinked: unlinked.length,
        withEvidence: reasonsWithEvidence.length,
        complete: completeReasons.length
      }
    };
  }

  function chainLine(state) {
    const claim = (state.nodes || []).find(function (n) { return n.type === 'claim'; });
    const reasons = (state.nodes || []).filter(function (n) { return n.type === 'reason'; });
    const counters = (state.nodes || []).filter(function (n) { return n.type === 'counter'; });
    const cleanEnd = function (value) { return String(value || '').replace(/[。！？!?]+$/g, ''); };
    const parts = [];
    if (claim) parts.push('我的判断是：' + cleanEnd(claim.text));
    reasons.slice(0, 2).forEach(function (r) {
      const t = /^因为/.test(r.text) ? cleanEnd(r.text) : '因为' + stripReason(r.text);
      parts.push(t);
    });
    if (counters[0]) {
      parts.push('有人可能会说：' + cleanEnd(counters[0].text));
      if (claim) parts.push('但这些质疑并不能改变我的判断');
    }
    return parts.length ? parts.join('；') + '。' : '（还没有形成逻辑链）';
  }

  function exportOutline(state) {
    const nodes = state.nodes || [];
    const messages = state.messages || [];
    const claim = nodes.find(function (n) { return n.type === 'claim'; });
    const reasons = nodes.filter(function (n) { return n.type === 'reason'; });
    const warrants = nodes.filter(function (n) { return n.type === 'warrant'; });
    const analyses = nodes.filter(function (n) { return n.type === 'analysis'; });
    const evidence = nodes.filter(function (n) { return n.type === 'evidence'; });
    const counters = nodes.filter(function (n) { return n.type === 'counter'; });
    const others = nodes.filter(function (n) { return n.type === 'other'; });
    const report = check(state);
    const lines = [];

    lines.push('一、中心论点');
    lines.push(claim ? claim.text : '（还没有中心论点）');
    lines.push('');

    lines.push('二、分论证链');
    if (!reasons.length) {
      lines.push('（还没有分论证。先补两条，每条走完分论点 → 阐释 → 论据 → 分析）');
    } else {
      reasons.forEach(function (r, i) {
        const w = warrants.filter(function (x) { return x.parentId === r.id; })[0];
        const a = analyses.filter(function (x) { return x.parentId === r.id; })[0];
        const children = evidence.filter(function (e) { return e.parentId === r.id; });
        lines.push((i + 1) + '. 分论点：' + r.text);
        lines.push('   阐释：' + (w ? w.text : '（待补）'));
        if (children.length) {
          children.forEach(function (e) {
            lines.push('   论据：' + e.text);
            if (e.full && e.full !== e.text) lines.push('     详述：' + e.full);
          });
        } else {
          lines.push('   论据：（待补）');
        }
        lines.push('   分析 / 回扣：' + (a ? a.text : '（待补）'));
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
    check: check,
    exportOutline: exportOutline,
    chainLine: chainLine,
    stanceOf: stanceOf
  };
})();
