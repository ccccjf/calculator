// utils/feedback.js
// 带开关的轻微震动封装
const settings = require('./settings.js');

function vibrate() {
  if (!settings.getSettings().vibrateOn) return;
  if (typeof wx !== 'undefined' && wx.vibrateShort) {
    try {
      wx.vibrateShort({ type: 'light' });
    } catch (e) {}
  }
}

module.exports = { vibrate };
