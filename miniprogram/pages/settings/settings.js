// pages/settings/settings.js
const settings = require('../../utils/settings.js');

const HISTORY_OPTIONS = [
  { label: '20 条', value: 20 },
  { label: '50 条', value: 50 },
  { label: '100 条', value: 100 },
  { label: '不限', value: 0 }
];

Page({
  data: {
    soundOn: true,
    vibrateOn: true,
    maxHistory: 100,
    historyOptions: HISTORY_OPTIONS
  },

  onShow() {
    const s = settings.getSettings();
    this.setData({ soundOn: s.soundOn, vibrateOn: s.vibrateOn, maxHistory: s.maxHistory });
  },

  onSoundChange(e) {
    const soundOn = e.detail.value;
    settings.saveSettings({ soundOn });
    this.setData({ soundOn });
  },

  onVibrateChange(e) {
    const vibrateOn = e.detail.value;
    settings.saveSettings({ vibrateOn });
    this.setData({ vibrateOn });
  },

  onPickHistory(e) {
    const maxHistory = e.currentTarget.dataset.value;
    settings.saveSettings({ maxHistory });
    this.setData({ maxHistory });
  },

  clearHistory() {
    wx.showModal({
      title: '清空历史',
      content: '确定要清空全部历史记录吗？',
      success: (r) => {
        if (r.confirm) {
          wx.setStorageSync('history', []);
          wx.showToast({ title: '已清空', icon: 'success' });
        }
      }
    });
  }
});
