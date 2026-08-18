// pages/calculator/calculator.js
const calc = require('../../utils/calculator.js');
const sound = require('../../utils/sound.js');
const feedback = require('../../utils/feedback.js');
const settings = require('../../utils/settings.js');

const MAX_LEN = 18;

const KEYS = [
  {
    id: 'r1',
    cells: [
      { label: 'AC', type: 'clear', cls: 'key-fn key-clear' },
      { label: '⌫', type: 'backspace', cls: 'key-fn', longpress: true },
      { label: '±', type: 'sign', cls: 'key-fn' },
      { label: '%', type: 'percent', cls: 'key-fn' },
      { label: '÷', type: 'op', value: '÷', cls: 'key-op' }
    ]
  },
  {
    id: 'r2',
    cells: [
      { label: '7', type: 'digit', value: '7', cls: 'key-num' },
      { label: '8', type: 'digit', value: '8', cls: 'key-num' },
      { label: '9', type: 'digit', value: '9', cls: 'key-num' },
      { label: '×', type: 'op', value: '×', cls: 'key-op' }
    ]
  },
  {
    id: 'r3',
    cells: [
      { label: '4', type: 'digit', value: '4', cls: 'key-num' },
      { label: '5', type: 'digit', value: '5', cls: 'key-num' },
      { label: '6', type: 'digit', value: '6', cls: 'key-num' },
      { label: '−', type: 'op', value: '-', cls: 'key-op' }
    ]
  },
  {
    id: 'r4',
    cells: [
      { label: '1', type: 'digit', value: '1', cls: 'key-num' },
      { label: '2', type: 'digit', value: '2', cls: 'key-num' },
      { label: '3', type: 'digit', value: '3', cls: 'key-num' },
      { label: '+', type: 'op', value: '+', cls: 'key-op' }
    ]
  },
  {
    id: 'r5',
    cells: [
      { label: '0', type: 'digit', value: '0', cls: 'key-num key-zero' },
      { label: '.', type: 'dot', cls: 'key-num' },
      { label: '=', type: 'equals', cls: 'key-eq' }
    ]
  }
];

const OPS = ['+', '-', '×', '÷'];

function lastNumber(str) {
  const m = str.match(/-?\d*\.?\d+$/);
  return m ? m[0] : null;
}

Page({
  data: {
    display: '0',
    preview: '',
    history: [],
    soundOn: true,
    justEvaluated: false,
    keys: KEYS,
    maxHistory: 100,
    scrollLeft: 0
  },

  onLoad() {
    this._bsTimer = null;
    this._lastTap = 0;
    this._suppressBackspaceTap = false;
    this.applySettings();
  },

  onShow() {
    // 从设置页返回时重新读取，保证设置即时生效
    this.applySettings();
  },

  onUnload() {
    this._stopBackspace();
  },

  applySettings() {
    const s = settings.getSettings();
    let history = this._normalizeHistory(wx.getStorageSync('history') || []);
    if (s.maxHistory > 0 && history.length > s.maxHistory) {
      history = history.slice(-s.maxHistory);
    }
    wx.setStorageSync('history', history);
    this.setData({ soundOn: s.soundOn, maxHistory: s.maxHistory, history });
  },

  // 归一化历史记录：为缺失 ts 的旧记录从 id 提取时间戳，并按 ts 升序排序（最早在上、最新在下）
  _normalizeHistory(history) {
    return history
      .map((item) => {
        if (!item || typeof item.ts !== 'number') {
          const ts = Number.parseInt(String(item && item.id), 10);
          return { ...(item || {}), ts: Number.isFinite(ts) ? ts : 0 };
        }
        return item;
      })
      .sort((a, b) => (a.ts || 0) - (b.ts || 0));
  },

  updatePreview(display) {
    if (!display || OPS.indexOf(display.slice(-1)) !== -1) {
      return '';
    }
    const res = calc.evaluate(display);
    if (!res.error && res.value !== null) {
      return '= ' + calc.format(res.value);
    }
    return '';
  },

  // ⚠️ 警告：禁止直接调用 this.setData({ display: ... }) 更新算式！
  // 所有 display 的更新必须统一走 _setDisplay，否则算式变化后不会自动滚动到最右端。
  _setDisplay(patch) {
    this.setData(patch, () => {
      this._scrollToRight();
    });
  },

  // 异步查询 scroll-view 尺寸，计算真实最大 scrollLeft 并滚动到最右端（最新字符可见）
  _scrollToRight() {
    const query = this.createSelectorQuery();
    query.select('.main-scroll').scrollOffset();
    query.select('.main-scroll').boundingClientRect();
    query.exec((res) => {
      const offset = res && res[0];
      const rect = res && res[1];
      if (!offset || !rect) return;
      const maxScrollLeft = Math.max(0, offset.scrollWidth - rect.width);
      this.setData({ scrollLeft: maxScrollLeft });
    });
  },

  onKey(e) {
    const type = e.currentTarget.dataset.type;
    const value = e.currentTarget.dataset.value;

    // 即时反馈：音效/震动在锁外、点击一瞬间立刻播放，不参与业务锁逻辑
    sound.play();
    feedback.vibrate();

    // 退格长按松手后微信必补发的 tap：仅拦业务（不重复执行删改）
    if (type === 'backspace' && this._suppressBackspaceTap) {
      return;
    }
    // 业务锁：时间戳节流仅防止重复执行业务接口（计算/setData）
    const now = Date.now();
    if (now - this._lastTap < 40) {
      return;
    }
    this._lastTap = now;

    let { display, justEvaluated } = this.data;

    if (type === 'clear') {
      this._setDisplay({ display: '0', preview: '', justEvaluated: false });
      return;
    }

    if (type === 'backspace') {
      if (justEvaluated) {
        this._setDisplay({ display: '0', preview: '', justEvaluated: false });
        return;
      }
      let d = display.slice(0, -1);
      if (d === '' || d === '-') d = '0';
      this._setDisplay({ display: d, preview: this.updatePreview(d), justEvaluated: false });
      return;
    }

    if (type === 'digit') {
      if (justEvaluated) {
        display = value;
      } else if (display === '0') {
        display = value;
      } else if (display === '-0') {
        display = '-' + value;
      } else {
        if (display.replace(/[^\d]/g, '').length >= MAX_LEN) {
          return;
        }
        display = display + value;
      }
      this._setDisplay({ display, preview: this.updatePreview(display), justEvaluated: false });
      return;
    }

    if (type === 'dot') {
      if (justEvaluated) {
        display = '0.';
      } else {
        const ln = lastNumber(display);
        if (ln && ln.indexOf('.') !== -1) {
          return;
        }
        const last = display.slice(-1);
        if (display === '' || OPS.indexOf(last) !== -1) {
          display = display + '0.';
        } else {
          display = display + '.';
        }
      }
      this._setDisplay({ display, preview: this.updatePreview(display), justEvaluated: false });
      return;
    }

    if (type === 'op') {
      if (justEvaluated) {
        justEvaluated = false;
      }
      if (display === '0' && value === '-') {
        display = '-';
      } else if (display === '' || OPS.indexOf(display.slice(-1)) !== -1) {
        if (display === '' && value !== '-') {
          return;
        }
        display = display.slice(0, -1) + value;
      } else {
        display = display + value;
      }
      this._setDisplay({ display, preview: '', justEvaluated: false });
      return;
    }

    if (type === 'sign') {
      if (display === '0') {
        return;
      }
      const ln = lastNumber(display);
      if (!ln) {
        return;
      }
      const negated = String(-parseFloat(ln));
      display = display.slice(0, display.length - ln.length) + negated;
      this._setDisplay({ display, preview: this.updatePreview(display), justEvaluated: false });
      return;
    }

    if (type === 'percent') {
      const ln = lastNumber(display);
      if (!ln) {
        return;
      }
      const pct = String(parseFloat(ln) / 100);
      display = display.slice(0, display.length - ln.length) + pct;
      this._setDisplay({ display, preview: this.updatePreview(display), justEvaluated: false });
      return;
    }

    if (type === 'equals') {
      const res = calc.evaluate(display);
      if (res.error) {
        this._setDisplay({ display: '错误', preview: '', justEvaluated: true });
        return;
      }
      const formatted = calc.format(res.value);
      const now = Date.now();
      const item = {
        id: now + '-' + Math.random().toString(36).slice(2, 7),
        ts: now,
        expr: display,
        result: formatted
      };
      let history = [...this.data.history, item];
      const max = this.data.maxHistory;
      if (max > 0 && history.length > max) history = history.slice(-max);
      wx.setStorageSync('history', history);
      this._setDisplay({ display: String(res.value), preview: '', history, justEvaluated: true });
      return;
    }
  },

  // 按键长按：仅退格键触发连删
  onKeyLong(e) {
    const type = e.currentTarget.dataset.type;
    if (type === 'backspace') {
      this._suppressBackspaceTap = true;
      this.onBackspaceLong();
    }
  },

  // 手指松开：停止连删，短延时后放行退格 tap（只吞松手那一次）
  onKeyUp() {
    this.onBackspaceEnd();
    setTimeout(() => { this._suppressBackspaceTap = false; }, 80);
  },

  // 长按 ⌫ 连续删除
  onBackspaceLong() {
    this._stopBackspace();
    this._backspaceTick();
    this._bsTimer = setInterval(() => this._backspaceTick(), 120);
  },

  onBackspaceEnd() {
    this._stopBackspace();
  },

  _backspaceTick() {
    const { display, justEvaluated } = this.data;
    if (justEvaluated) {
      this._setDisplay({ display: '0', preview: '', justEvaluated: false });
      return;
    }
    let d = display.slice(0, -1);
    if (d === '' || d === '-') d = '0';
    this._setDisplay({ display: d, preview: this.updatePreview(d), justEvaluated: false });
  },

  _stopBackspace() {
    if (this._bsTimer) {
      clearInterval(this._bsTimer);
      this._bsTimer = null;
    }
  },

  goSettings() {
    wx.navigateTo({ url: '/pages/settings/settings' });
  },

  clearHistory() {
    wx.showModal({
      title: '清空历史',
      content: '确定要清空全部历史记录吗？',
      success: (r) => {
        if (r.confirm) {
          wx.setStorageSync('history', []);
          this.setData({ history: [] });
        }
      }
    });
  },

  tapHistory(e) {
    const expr = e.currentTarget.dataset.expr;
    this._setDisplay({ display: expr, preview: this.updatePreview(expr), justEvaluated: false });
  }
});
