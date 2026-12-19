/* 使用反馈 · 外部问卷入口
 *
 * 左下角浮动入口和页脚入口都直接打开问卷星。
 * 反馈记录由问卷星后台收集，不再写入本机，也不再在页面内伪造收件箱。
 */
(function () {
  var SURVEY_URL = 'https://v.wjx.cn/vm/mB7dKKS.aspx';

  function makeLink(className, text) {
    var link = document.createElement('a');
    link.className = className;
    link.href = SURVEY_URL;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = text;
    link.title = '打开使用反馈问卷';
    link.dataset.ufbEntry = 'survey';
    return link;
  }

  function injectEntries() {
    /* 若已接入 rdfz.ai 服务端桥接，入口由 platform-backend.js 接管（提交到教师后台）。 */
    if (window.ArgPlatform && window.ArgPlatform.isHosted()) return;

    /* 清掉旧版本地反馈表单 / 教师汇总入口。 */
    document.querySelectorAll('[data-ufb-entry="form"], [data-ufb-entry="review"]').forEach(function (el) {
      el.remove();
    });

    var float = document.querySelector('[data-ufb-entry="float"]');
    if (!float) {
      float = makeLink('ufb-float', '使用反馈');
      float.dataset.ufbEntry = 'float';
      document.body.appendChild(float);
    }
    if (float.tagName !== 'A') {
      var replacement = makeLink('ufb-float', '使用反馈');
      replacement.dataset.ufbEntry = 'float';
      float.replaceWith(replacement);
      float = replacement;
    } else {
      float.href = SURVEY_URL;
      float.target = '_blank';
      float.rel = 'noopener noreferrer';
    }

    var foot = document.querySelector('.site-foot .foot-right');
    if (foot) {
      var footLink = foot.querySelector('[data-ufb-entry="foot"]');
      if (!footLink) {
        footLink = makeLink('text-btn ufb-foot-btn', '使用反馈');
        footLink.dataset.ufbEntry = 'foot';
        foot.insertBefore(footLink, foot.firstChild);
      } else if (footLink.tagName !== 'A') {
        var footReplacement = makeLink('text-btn ufb-foot-btn', '使用反馈');
        footReplacement.dataset.ufbEntry = 'foot';
        footLink.replaceWith(footReplacement);
      }
    }
  }

  injectEntries();
  setInterval(injectEntries, 1000);

  window.UsageFeedback = {
    URL: SURVEY_URL,
    open: function () { window.open(SURVEY_URL, '_blank', 'noopener,noreferrer'); }
  };
})();
