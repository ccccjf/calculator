// pages/calc-dark/calc-dark.js
const calc = require('../../utils/calculator.js');
const sound = require('../../utils/sound.js');

const MAX_HISTORY = 100;
const MAX_LEN = 18;

const KEYS = [
  {
    id: 'r1',
    cells: [
      { label: 'AC', type: 'clear', cls: 'key-fn key-clear' },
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
    keys: KEYS
  },

  onLoad() {
    this.setData({ soundOn: sound.isOn() });
    const h = wx.getStorageSync('history') || [];
    this.setData({ history: h });
  },

  onShow() {
    this.setData({ soundOn: sound.isOn() });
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

  onKey(e) {
    const type = e.currentTarget.dataset.type;
    const value = e.currentTarget.dataset.value;
    sound.play();

    let { display, justEvaluated } = this.data;

    if (type === 'clear') {
      this.setData({ display: '0', preview: '', justEvaluated: false });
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
      this.setData({ display, preview: this.updatePreview(display), justEvaluated: false });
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
      this.setData({ display, preview: this.updatePreview(display), justEvaluated: false });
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
      this.setData({ display, preview: '', justEvaluated: false });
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
      this.setData({ display, preview: this.updatePreview(display), justEvaluated: false });
      return;
    }

    if (type === 'percent') {
      const ln = lastNumber(display);
      if (!ln) {
        return;
      }
      const pct = String(parseFloat(ln) / 100);
      display = display.slice(0, display.length - ln.length) + pct;
      this.setData({ display, preview: this.updatePreview(display), justEvaluated: false });
      return;
    }

    if (type === 'equals') {
      const res = calc.evaluate(display);
      if (res.error) {
        this.setData({ display: '错误', preview: '', justEvaluated: true });
        return;
      }
      const formatted = calc.format(res.value);
      const item = {
        id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
        expr: display,
        result: formatted
      };
      const history = [item, ...this.data.history].slice(0, MAX_HISTORY);
      wx.setStorageSync('history', history);
      this.setData({ display: String(res.value), preview: '', history, justEvaluated: true });
      return;
    }
  },

  toggleSound() {
    const on = !this.data.soundOn;
    sound.setMuted(!on);
    this.setData({ soundOn: on });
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
    this.setData({ display: expr, preview: this.updatePreview(expr), justEvaluated: false });
  }
});
