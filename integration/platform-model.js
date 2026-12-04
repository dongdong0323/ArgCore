/* 独立服务端示例：不由当前静态页面导入或发布。 */
export async function completeLessonModel(runtimeServices, messages, options = {}) {
  if (typeof runtimeServices?.chatCompletion !== 'function') {
    throw new Error('lesson_model_service_unavailable');
  }
  const { maxTokens, timeoutMs, signal } = options;
  const result = await runtimeServices.chatCompletion({
    messages,
    maxTokens,
    timeoutMs,
    signal
  });
  return result.content;
}
