/* Import order matters: COURSE, then the rule engine, then the DOM controller. */
import '../argument-workshop/assets/data.js';
import '../argument-workshop/assets/workshop.js';
import '../argument-workshop/assets/exemplar-data.js';
import '../argument-workshop/assets/app.js';
/* Incremental coach layer: loads after the controller so it can observe existing renders. */
import '../argument-workshop/assets/coach.js';
import '../argument-workshop/assets/coach-view.js';
/* Feedback submission entry and review page: local-only until a platform endpoint is provided. */
import '../argument-workshop/assets/feedback.js';
import '../argument-workshop/assets/feedback-view.js';
/* 轻量使用反馈：点按选项为主，落本机并随宿主通道回传。 */
import '../argument-workshop/assets/usage-feedback.js';
/* 站点首页与素材库：把构思台往下压一层，顶层加「搭 / 读」两条入口。 */
import '../argument-workshop/assets/site-data.js';
/* 一题多证：按题目归档论据（先接 site-view，再由它渲染）。 */
import '../argument-workshop/assets/topic-data.js';
/* 通用素材池：高一 12 班课前分享的人物素材，按立意话题归组。 */
import '../argument-workshop/assets/share-data.js';
import '../argument-workshop/assets/site-view.js';
