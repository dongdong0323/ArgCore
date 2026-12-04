/* Import order matters: COURSE, then the rule engine, then the DOM controller. */
import '../argument-workshop/assets/data.js';
import '../argument-workshop/assets/workshop.js';
import '../argument-workshop/assets/app.js';
/* Incremental coach layer: loads after the controller so it can observe existing renders. */
import '../argument-workshop/assets/coach.js';
import '../argument-workshop/assets/coach-view.js';
/* Feedback submission entry and review page: local-only until a platform endpoint is provided. */
import '../argument-workshop/assets/feedback.js';
import '../argument-workshop/assets/feedback-view.js';
