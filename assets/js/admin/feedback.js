import { renderFeedbackList } from '../member-feedback.js';

export function renderFeedbackAdmin() {
  return renderFeedbackList(document.getElementById('tab-feedback'), { title: 'الآراء والشكاوى - كل الفروع' });
}
