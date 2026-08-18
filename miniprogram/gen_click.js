// 临时脚本：合成计算器按键音 click.wav
// 规格：单声道 / 22050Hz / 16-bit PCM / 约 100ms / 开头无静音（首采样即非零）
const fs = require('fs');
const path = require('path');

const SR = 22050;          // 采样率
const CH = 1;              // 单声道
const DUR = 0.10;          // 时长约 100ms
const N = Math.round(SR * DUR);
const TAU = 0.018;         // 指数衰减时间常数 ~18ms
const PEAK = 0.9 * 32767;  // 峰值归一，避免削波

// 双频率清脆「滴」声，初相位让 t=0 即达峰值（保证首采样非零、开头无静音）
const f1 = 1568, phi1 = Math.PI / 2;   // G6，t=0 时为峰值
const f2 = 2093, phi2 = Math.PI / 4;   // C7

const samples = new Int16Array(N);
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const env = Math.exp(-t / TAU);                 // attack=0，t=0 即满幅
  const s = (Math.sin(2 * Math.PI * f1 * t + phi1) +
             Math.sin(2 * Math.PI * f2 * t + phi2)) / 2;
  let v = env * s * PEAK;
  if (v > 32767) v = 32767;
  if (v < -32768) v = -32768;
  samples[i] = v | 0;
}

// 构建 44 字节标准 WAV（RIFF/PCM）
const dataBytes = N * CH * 2; // 16-bit
const buf = Buffer.alloc(44 + dataBytes);
let o = 0;
buf.write('RIFF', o); o += 4;
buf.writeUInt32LE(36 + dataBytes, o); o += 4;
buf.write('WAVE', o); o += 4;
buf.write('fmt ', o); o += 4;
buf.writeUInt32LE(16, o); o += 4;          // fmt chunk size
buf.writeUInt16LE(1, o); o += 2;           // PCM
buf.writeUInt16LE(CH, o); o += 2;
buf.writeUInt32LE(SR, o); o += 4;
buf.writeUInt32LE(SR * CH * 2, o); o += 4; // byteRate
buf.writeUInt16LE(CH * 2, o); o += 2;      // blockAlign
buf.writeUInt16LE(16, o); o += 2;          // bitsPerSample
buf.write('data', o); o += 4;
buf.writeUInt32LE(dataBytes, o); o += 4;
for (let i = 0; i < N; i++) {
  buf.writeInt16LE(samples[i], o); o += 2;
}

const out = path.join(__dirname, 'assets', 'audio', 'click.wav');
fs.writeFileSync(out, buf);

const first10 = [];
for (let i = 0; i < 10; i++) first10.push(Math.abs(samples[i]));
console.log('=== click.wav 生成校验 ===');
console.log('sampleRate :', SR);
console.log('channels   :', CH);
console.log('totalSamples:', N);
console.log('durationMs :', (N / SR * 1000).toFixed(1), 'ms');
console.log('首采样绝对值 :', Math.abs(samples[0]), samples[0] === 0 ? '<<< 警告:首采样为0(有静音)' : '<<< 非零,0秒即响 OK');
console.log('前10采样绝对值:', first10.join(', '));
console.log('输出文件   :', out);
