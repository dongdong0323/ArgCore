/* Import order matters: COURSE, then the rule engine, then the DOM controller. */
import '../argument-workshop/assets/data.js';
import '../argument-workshop/assets/workshop.js';
import '../argument-workshop/assets/exemplar-data.js';
import '../argument-workshop/assets/app.js';
/* 十八则素材库作为顶部并列标签恢复；旧站点首页不再作为主入口。 */
import '../argument-workshop/assets/site-data.js';
import '../argument-workshop/assets/topic-data.js';
import '../argument-workshop/assets/share-data.js';
import '../argument-workshop/assets/site-view.js';
/* 轻量使用反馈：点按选项为主，落本机并随宿主通道回传。 */
import '../argument-workshop/assets/usage-feedback.js';
/* rdfz.ai 服务端桥接：学生反馈/构思提交与教师管理后台。 */
import '../argument-workshop/assets/platform-backend.js';
