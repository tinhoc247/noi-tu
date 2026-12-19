/* Âm thanh tạo bằng Web Audio: nhạc nền và hiệu ứng, không cần file âm thanh. */
(function () {
'use strict';
var D = window.NOITU, ST = D.store.S;
var A = { ctx: null, music: null, sfx: null, noise: null, armed: false, timer: null, step: 0, next: 0, intense: false };

function init() {
  if (A.ctx) return true;
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  var c = new AC(); A.ctx = c;
  var comp = c.createDynamicsCompressor(); comp.connect(c.destination);
  A.music = c.createGain(); A.music.gain.value = 0; A.music.connect(comp);
  A.sfx = c.createGain(); A.sfx.gain.value = 0.7; A.sfx.connect(comp);
  var len = Math.floor(c.sampleRate * 0.1), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  A.noise = buf;
  return true;
}
var hz = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
function env(g, t, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
function tone(dest, midi, t, peak, dur, type, lp) {
  var c = A.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
  o.type = type || 'triangle'; o.frequency.value = hz(midi);
  f.type = 'lowpass'; f.frequency.value = lp || 2600;
  env(g, t, peak, dur); o.connect(f); f.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
function hat(t, peak) {
  var c = A.ctx, n = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
  n.buffer = A.noise; f.type = 'highpass'; f.frequency.value = 7000; env(g, t, peak, 0.06);
  n.connect(f); f.connect(g); g.connect(A.music); n.start(t); n.stop(t + 0.08);
}

// ---------- nhạc nền
var CHORDS = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]], ARP = [0, 1, 2, 3, 2, 1, 2, 3];
function musicStep(step, t) {
  var ch = CHORDS[Math.floor(step / 16) % 4], s = step % 16;
  if (s % 2 === 0) tone(A.music, ch[ARP[s / 2]], t, 0.2, 0.45);
  if (s === 0 || s === 8) tone(A.music, ch[0] - 24, t, 0.5, 0.7, 'sine');
  if (s === 4 || s === 12) hat(t, 0.05); else if (A.intense && s % 2 === 0) hat(t, 0.035);
  if (A.intense && s === 14) tone(A.music, ch[3] + 12, t, 0.08, 0.45);
}
function schedule() {
  var c = A.ctx; if (!c) return;
  while (A.next < c.currentTime + 0.25) { musicStep(A.step, A.next); A.next += 60 / (A.intense ? 112 : 92) / 4; A.step = (A.step + 1) % 64; }
}
function musicStart() {
  if (!ST.set.music || !init()) return;
  var c = A.ctx; try { c.resume(); } catch (e) {}
  A.music.gain.cancelScheduledValues(c.currentTime); A.music.gain.setTargetAtTime(0.26, c.currentTime, 0.4);
  if (!A.timer) { A.next = c.currentTime + 0.1; A.step = 0; A.timer = setInterval(schedule, 100); }
}
function musicStop() {
  var c = A.ctx; if (!c) return;
  A.music.gain.cancelScheduledValues(c.currentTime); A.music.gain.setTargetAtTime(0, c.currentTime, 0.15);
  clearInterval(A.timer); A.timer = null;
}

// ---------- hiệu ứng
function play(name, n) {
  if (!ST.set.sfx || !init()) return;
  var c = A.ctx, t = c.currentTime + 0.01, d = A.sfx;
  try { c.resume(); } catch (e) {}
  switch (name) {
    case 'ok': // nốt tăng dần theo combo
      var base = 72 + Math.min(n || 0, 8); tone(d, base, t, 0.28, 0.18); tone(d, base + 7, t + 0.07, 0.24, 0.24); break;
    case 'bad': tone(d, 47, t, 0.3, 0.22, 'sawtooth', 700); tone(d, 44, t + 0.09, 0.3, 0.26, 'sawtooth', 600); break;
    case 'tick': tone(d, 84, t, 0.18, 0.06, 'square', 3000); break;
    case 'bot': tone(d, 64, t, 0.18, 0.12); tone(d, 67, t + 0.06, 0.16, 0.14); break;
    case 'power': [76, 80, 83, 88].forEach(function (m, i) { tone(d, m, t + i * 0.05, 0.22, 0.2); }); break;
    case 'life': tone(d, 55, t, 0.34, 0.3, 'sawtooth', 500); tone(d, 50, t + 0.14, 0.34, 0.4, 'sawtooth', 450); break;
    case 'win': [72, 76, 79, 84, 88].forEach(function (m, i) { tone(d, m, t + i * 0.09, 0.28, 0.35); }); break;
    case 'lose': [67, 64, 60, 55].forEach(function (m, i) { tone(d, m, t + i * 0.14, 0.26, 0.4, 'triangle', 1500); }); break;
    case 'badge': [79, 84, 88, 91].forEach(function (m, i) { tone(d, m, t + i * 0.07, 0.24, 0.3); }); break;
    case 'tap': tone(d, 76, t, 0.14, 0.05); break;
  }
}
function vibrate(p) { if (ST.set.vib && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }

// Tự mở nhạc khi vào game. Trình duyệt chỉ cho phát âm thanh sau lần chạm/bấm phím đầu tiên,
// nên thử phát ngay khi tải trang, nếu bị chặn thì phát ở lần tương tác đầu tiên (bất kỳ chỗ nào).
var GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
function running() { return A.ctx && A.ctx.state === 'running'; }
function unlock() {
  if (!ST.set.music) return;
  musicStart();
  var c = A.ctx; if (!c) return;
  var done = function () { if (running()) GESTURES.forEach(function (g) { document.removeEventListener(g, unlock, true); }); };
  try { var r = c.resume(); if (r && r.then) r.then(done, function () {}); else done(); } catch (e) {}
}
GESTURES.forEach(function (g) { document.addEventListener(g, unlock, true); });
if (ST.set.music) {
  musicStart();
  if (A.ctx) {
    A.ctx.onstatechange = function () { if (running()) GESTURES.forEach(function (g) { document.removeEventListener(g, unlock, true); }); };
    setTimeout(function () { if (ST.set.music && !running() && D.fx && D.fx.toast) D.fx.toast('🎵 Chạm vào màn hình để bật nhạc', 3000); }, 900);
  }
}
document.addEventListener('visibilitychange', function () {
  var c = A.ctx; if (!c) return;
  if (document.hidden) { try { c.suspend(); } catch (e) {} } else if (ST.set.music || ST.set.sfx) { try { c.resume(); } catch (e) {} }
});

D.audio = { play: play, vibrate: vibrate, musicStart: musicStart, musicStop: musicStop, intense: function (v) { A.intense = !!v; } };
})();
