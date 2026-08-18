// utils/sound.js
// 按键提示音封装：音频池轮换播放 + 静音开关（开关读取统一设置源）
// 使用 PCM WAV（click.wav，100ms 单声道、开头无静音）做到 0 秒即响；
// 多实例轮换 + stop 复位替代单例 seek，消除快速连点时的异步 seek 竞争。
const settings = require('./settings.js');

const AUDIO_SRC = '/assets/audio/click.wav';
const POOL_SIZE = 4;

let pool = [];
let cursor = 0;

function getPool() {
  if (pool.length === 0) {
    // wx.createInnerAudioContext 仅在微信运行环境可用
    if (typeof wx !== 'undefined' && wx.createInnerAudioContext) {
      for (let i = 0; i < POOL_SIZE; i++) {
        const c = wx.createInnerAudioContext();
        c.src = AUDIO_SRC;
        // iOS 静音拨片下仍发声，与系统键盘体验一致
        c.obeyMuteSwitch = false;
        pool.push(c);
      }
    }
  }
  return pool;
}

// 设置是否开启提示音（持久化到设置源）
function setMuted(muted) {
  settings.saveSettings({ soundOn: !muted });
}

function isOn() {
  return settings.getSettings().soundOn;
}

function play() {
  if (!isOn()) return;
  const list = getPool();
  if (list.length === 0) return;
  const c = list[cursor % POOL_SIZE];
  cursor++;
  try {
    c.stop();
    c.play();
  } catch (e) {}
}

function destroy() {
  pool.forEach((c) => {
    try { c.destroy(); } catch (e) {}
  });
  pool = [];
  cursor = 0;
}

module.exports = {
  play: play,
  setMuted: setMuted,
  isOn: isOn,
  destroy: destroy
};
