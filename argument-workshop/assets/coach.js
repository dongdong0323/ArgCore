/* 构思台 · 增量模块：论证教练（方法论讲解 + 角色分析 + 自检清单）
 * 纯本地规则，不改动已有 workshop.js / app.js 的任何逻辑；
 * 只对外暴露 window.Coach，由 app.js 末尾的引导脚本挂载使用。
 */
(function () {
  const RULE = {
    /* 卡片在规范议论文里的角色与写作要点，用于“角色体检” */
    roles: [
      {
        key: 'claim',
        label: '中心论点',
        purpose: '你真正想让读者相信的那句判断，回答“我主张什么”。',
        criteria: [
          '是一句明确的判断，赞成、反对或另有主张一眼能看出来',
          '围绕材料的核心议题，不空泛、不喊口号',
          '篇幅适中：既不是一个词，也不是一整段话'
        ]
      },
      {
        key: 'reason',
        label: '分论点',
        purpose: '一条分论证的主张，回答“这一条要证明什么”。',
        criteria: [
          '至少两条分论证，且从不同角度展开，而不是把同一句话换个说法',
          '含因果或推理关系（因为 / 如果 / 就会 / 意味着），能连成一条链',
          '每条分论点都能回扣中心论点，不跑偏'
        ]
      },
      {
        key: 'warrant',
        label: '阐释',
        purpose: '把分论点和论据连起来的道理，回答“为什么这个分论点成立”。',
        criteria: [
          '不是复述分论点，而是补出中间那一步道理',
          '能接住后面的论据：论据证明的正是这句阐释',
          '把隐含前提说出来，别只说“大家都知道”'
        ]
      },
      {
        key: 'evidence',
        label: '论据（可选）',
        optional: true,
        purpose: '可选的事实、例子、数据或新闻，回答“凭什么”；没有论据，论证充分也能成立。',
        criteria: [
          '有就用，不追求数量；论据越多不等于论证越好',
          '挂在某一条分论证之下，并与该分论点关键词重合，真正支撑它',
          '与分论点一致，不用反例或无关例子凑数'
        ]
      },
      {
        key: 'analysis',
        label: '分析 / 回扣',
        purpose: '把论据接回分论点，回答“它怎么证明”，而不只是“它发生过”。',
        criteria: [
          '写出论据的哪一个细节推出了分论点的哪一层',
          '解释论据和分论点之间的关系，不是复述例子',
          '最后回扣中心论点，说明这条分论证证明了什么'
        ]
      },
      {
        key: 'counter',
        label: '质疑 / 反方',
        purpose: '预判别人可能提出的反对意见，再加以回应，让论证更稳。',
        criteria: [
          '是一个真实、有分量的反驳，而不是稻草人式的弱质疑',
          '回应时说明它为什么不能推翻自己的判断，而不是回避'
        ]
      },
      {
        key: 'other',
        label: '想法',
        purpose: '还没归类的碎片，等待收拢成论点、理由或论据。',
        criteria: [
          '尽量向某一类靠拢：是判断、是理由，还是事实',
          '长期留在想法池里的内容，要么归类，要么暂时舍弃'
        ]
      }
    ],

    /* 按结构成熟度给出的写作方法要点（教学用，非打分规则） */
    methods: [
      {
        stage: '搭骨架',
        title: '先把判断写清楚',
        body: '中心论点不是感想，而是一句有立场的判断。先用“我认为……”把主张说出来，再谈理由；避免只描述现象、不下结论。'
      },
      {
        stage: '理链条',
        title: '分论证要成链，不要堆观点',
        body: '每条分论证都要走完“分论点 → 阐释 →（可选论据）→ 分析 / 回扣”。论据不是必需；分论点之间是“因为—所以”的推进关系，不是并排贴上去。只把观点和例子放在一起，还不算论证。'
      },
      {
        stage: '配论据（可选）',
        title: '论据可用可不用，重在能接上',
        body: '论据不是越多越好。没有论据、阐释和分析充分，也可以是一类文；用论据时，选真实、贴切的材料，并接得住一句“所以它证明了什么”。'
      },
      {
        stage: '做回应',
        title: '主动接住反方意见',
        body: '站在对立面想一想：最可能被反驳的是哪一句？把它写下来，再说明它的边界在哪里。经过回应的论点，比自说自话更有说服力。'
      },
      {
        stage: '理成文',
        title: '从提纲到段落',
        body: '提纲成形后，按“中心论点—分论证（分论点 / 阐释 / 论据 / 分析）—回应反方”的顺序展开；段落之间用过渡句衔接，结尾回扣开头的判断，不另起新观点。'
      }
    ],

    /* 提交成稿前的自检清单（可勾选，状态存本地） */
    checklist: [
      '中心论点是一句明确的判断，立场清楚',
      '至少两条不同角度的分论证，且有因果推进',
      '每条分论证都写了阐释，不只是把结论重复一遍',
      '论据不是必需；若用论据，它真正支撑分论点',
      '写了分析 / 回扣，说明这一步怎样证明分论点',
      '回应了至少一条反方或质疑（建议项）',
      '没有意思重复的分论证；论据如有，已经归位',
      '结尾回扣中心论点，没有中途改换主张'
    ]
  };

  function clean(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }
  function cnLen(s) {
    return Array.from(clean(s)).length;
  }

  /* 为单张卡片生成角色体检提示；返回 { ok: bool, note: string, level: 'good'|'tip'|'warn' } */
  function inspectNode(node, state) {
    if (!node) return { ok: true, note: '', level: 'good' };
    const text = clean(node.text);
    const type = node.type;
    const reasons = (state && state.nodes || []).filter(function (n) { return n.type === 'reason'; });
    const evidence = (state && state.nodes || []).filter(function (n) { return n.type === 'evidence'; });

    if (type === 'claim') {
      if (cnLen(text) < 10) return { ok: false, level: 'warn', note: '中心论点偏短，看不出你具体赞成或反对什么，建议补成一句完整判断。' };
      if (!/(我认为|我觉得|应该|不该|值得|反对|支持|不能|必须|赞成|主张)/.test(text)) {
        return { ok: false, level: 'tip', note: '立场可以更显性：把赞成、反对或主张直接写出来。' };
      }
      return { ok: true, level: 'good', note: '判断清楚，立场明确。' };
    }
    if (type === 'reason') {
      const hasCausal = /(因为|由于|如果|一旦|就会|说明|意味着|导致|只有|才能|否则|之所以)/.test(text);
      if (!hasCausal) return { ok: false, level: 'tip', note: '这条理由偏像一个观点，补上“因为 / 如果 / 就会”之类的推理关系，链条会更清楚。' };
      return { ok: true, level: 'good', note: '理由带推理关系，能支撑论点。' };
    }
    if (type === 'warrant') {
      const parent = reasons.find(function (r) { return r.id === node.parentId; });
      if (!parent) return { ok: false, level: 'warn', note: '这条阐释还没挂到分论证上。' };
      if (cnLen(text) < 12) return { ok: false, level: 'tip', note: '阐释太短，像在重复分论点。补出“为什么成立”的中间一步。' };
      return { ok: true, level: 'good', note: '阐释补上了分论点到论据之间的道理。' };
    }
    if (type === 'evidence') {
      const parent = reasons.find(function (r) { return r.id === node.parentId; });
      if (!parent) return { ok: false, level: 'warn', note: '这条论据还没挂到分论证上，先把它拖到某条分论点之下。' };
      return { ok: true, level: 'good', note: '论据已归位；再看看后面的分析有没有把它接回分论点。' };
    }
    if (type === 'analysis') {
      const parent = reasons.find(function (r) { return r.id === node.parentId; });
      if (!parent) return { ok: false, level: 'warn', note: '这条分析还没挂到分论证上。' };
      if (cnLen(text) < 12) return { ok: false, level: 'tip', note: '分析太短，像在复述例子。写出“哪一个细节 → 推出哪一层”。' };
      return { ok: true, level: 'good', note: '分析接住了论据，也回扣了分论点。' };
    }
    if (type === 'counter') {
      return { ok: true, level: 'good', note: '已记录反方意见；成稿时记得补一句回应。' };
    }
    return { ok: true, level: 'tip', note: '这条还是想法，可以考虑归入分论点、阐释、论据或分析。' };
  }

  /* 整体角色覆盖盘点：哪些角色已具备、哪些还缺 */
  function overview(state) {
    const nodes = (state && state.nodes) || [];
    const byType = {};
    RULE.roles.forEach(function (r) { byType[r.key] = []; });
    nodes.forEach(function (n) {
      if (byType[n.type]) byType[n.type].push(n);
    });
    return RULE.roles.map(function (role) {
      const list = byType[role.key] || [];
      return {
        key: role.key,
        label: role.label,
        purpose: role.purpose,
        optional: !!role.optional,
        criteria: role.criteria,
        count: list.length,
        present: list.length > 0,
        tips: list.map(function (n) { return inspectNode(n, state); })
      };
    });
  }

  window.Coach = {
    RULE: RULE,
    inspectNode: inspectNode,
    overview: overview
  };
})();
