// utils/settings.js
// 全局设置唯一数据源：音效开关 / 震动开关 / 历史保留条数
const KEY = 'settings';
const DEFAULTS = {
  soundOn: true,    // 按键提示音
  vibrateOn: true,  // 震动反馈
  maxHistory: 100   // 历史保留条数，0 表示不限
};

function getSettings() {
  try {
    const s = wx.getStorageSync(KEY) || {};
    return Object.assign({}, DEFAULTS, s);
  } catch (e) {
    return Object.assign({}, DEFAULTS);
  }
}

function saveSettings(patch) {
  const s = Object.assign({}, getSettings(), patch);
  try {
    wx.setStorageSync(KEY, s);
  } catch (e) {}
  return s;
}

module.exports = { getSettings, saveSettings, DEFAULTS };
