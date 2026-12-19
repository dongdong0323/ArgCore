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
/* 旧的站点首页、十八则素材、一题多证和分享页不再加载；主入口只有构思台，文章拆解独立成页。 */
