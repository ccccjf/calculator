// utils/calculator.js
// 安全表达式求值引擎（手写 shunting-yard + RPN 求值，不使用 eval）

// 运算符优先级与结合性：u- 为一元负号（右结合、最高优先级）
const PREC = {
  'u-': 3,
  'u+': 3,
  '*': 2,
  '/': 2,
  '%': 2,
  '+': 1,
  '-': 1
};
const ASSOC = {
  'u-': 'R',
  'u+': 'R',
  '*': 'L',
  '/': 'L',
  '%': 'L',
  '+': 'L',
  '-': 'L'
};

// 词法分析：返回 token 数组 {type:'num'|'op'|'paren', value}
function tokenize(expr) {
  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (ch === ' ') {
      i++;
      continue;
    }
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let num = '';
      let dots = 0;
      while (i < expr.length && ((expr[i] >= '0' && expr[i] <= '9') || expr[i] === '.')) {
        if (expr[i] === '.') dots++;
        num += expr[i];
        i++;
      }
      if (dots > 1) throw new Error('格式错误');
      tokens.push({ type: 'num', value: parseFloat(num) });
      continue;
    }
    if ('+-*/%'.indexOf(ch) !== -1) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }
    throw new Error('非法字符: ' + ch);
  }
  return tokens;
}

// 中缀 -> 后缀（RPN），正确处理一元正负号
function toRPN(tokens) {
  const output = [];
  const stack = [];
  for (let k = 0; k < tokens.length; k++) {
    const tk = tokens[k];
    if (tk.type === 'num') {
      output.push(tk);
    } else if (tk.type === 'op') {
      let val = tk.value;
      const prev = tokens[k - 1];
      const isUnary = k === 0 ||
        (prev && prev.type === 'op') ||
        (prev && prev.type === 'paren' && prev.value === '(');
      if (isUnary && (val === '-' || val === '+')) {
        val = val === '-' ? 'u-' : 'u+';
      }
      const prec = PREC[val];
      const assoc = ASSOC[val];
      while (stack.length > 0) {
        const top = stack[stack.length - 1];
        if (top.type === 'paren') break;
        if (top.type !== 'op') break;
        const topPrec = PREC[top.value];
        if ((assoc === 'L' && topPrec >= prec) || (assoc === 'R' && topPrec > prec)) {
          output.push(stack.pop());
        } else {
          break;
        }
      }
      stack.push({ type: 'op', value: val });
    } else if (tk.type === 'paren' && tk.value === '(') {
      stack.push(tk);
    } else if (tk.type === 'paren' && tk.value === ')') {
      while (stack.length > 0 && !(stack[stack.length - 1].type === 'paren')) {
        output.push(stack.pop());
      }
      if (stack.length === 0) throw new Error('括号不匹配');
      stack.pop(); // 弹出 '('
    }
  }
  while (stack.length > 0) {
    const top = stack.pop();
    if (top.type === 'paren') throw new Error('括号不匹配');
    output.push(top);
  }
  return output;
}

// 求值 RPN
function evalRPN(rpn) {
  const stack = [];
  for (let k = 0; k < rpn.length; k++) {
    const tk = rpn[k];
    if (tk.type === 'num') {
      stack.push(tk.value);
    } else if (tk.type === 'op') {
      if (tk.value === 'u-') {
        const a = stack.pop();
        stack.push(-a);
        continue;
      }
      if (tk.value === 'u+') {
        const a = stack.pop();
        stack.push(a);
        continue;
      }
      if (stack.length < 2) throw new Error('表达式不完整');
      const b = stack.pop();
      const a = stack.pop();
      let r;
      switch (tk.value) {
        case '+': r = a + b; break;
        case '-': r = a - b; break;
        case '*': r = a * b; break;
        case '/':
          if (b === 0) throw new Error('除数不能为 0');
          r = a / b;
          break;
        case '%':
          if (b === 0) throw new Error('除数不能为 0');
          r = a % b;
          break;
        default: throw new Error('未知运算符');
      }
      stack.push(r);
    }
  }
  if (stack.length !== 1) throw new Error('表达式无效');
  return stack[0];
}

// 对外：求值表达式字符串（支持显示用符号 × ÷）
function evaluate(expr) {
  const cleaned = String(expr || '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .trim();
  if (!cleaned) {
    return { value: null, error: null };
  }
  try {
    const tokens = tokenize(cleaned);
    if (tokens.length === 0) {
      return { value: null, error: null };
    }
    const rpn = toRPN(tokens);
    const val = evalRPN(rpn);
    if (!isFinite(val) || isNaN(val)) {
      return { value: null, error: '错误' };
    }
    return { value: val, error: null };
  } catch (e) {
    return { value: null, error: e.message || '错误' };
  }
}

// 数字格式化：千分位 + 限制小数位
function format(num) {
  if (num === null || num === undefined) return '';
  if (typeof num !== 'number') return String(num);
  if (!isFinite(num) || isNaN(num)) return '错误';

  const abs = Math.abs(num);
  let str;
  if (abs !== 0 && (abs >= 1e15 || abs < 1e-9)) {
    str = num.toExponential(8);
  } else {
    str = String(parseFloat(num.toFixed(10)));
  }
  const neg = str.startsWith('-');
  if (neg) str = str.slice(1);
  const parts = str.split('e');
  const mantissa = parts[0];
  const exp = parts[1];
  const dot = mantissa.indexOf('.');
  let intPart = dot === -1 ? mantissa : mantissa.slice(0, dot);
  const decPart = dot === -1 ? '' : mantissa.slice(dot);
  intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  let out = intPart + decPart;
  if (exp !== undefined) out += 'e' + exp;
  return (neg ? '-' : '') + out;
}

module.exports = {
  evaluate: evaluate,
  format: format
};
