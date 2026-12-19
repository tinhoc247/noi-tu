/* Hiệu ứng thị giác: pháo giấy, chữ điểm bay lên, thông báo nhỏ. Tự tắt khi người dùng chọn giảm chuyển động. */
(function () {
'use strict';
var D = window.NOITU;
var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
var cv = null, cx = null, parts = [], raf = 0;
var COLORS = ['#ffc83d', '#ff5d4d', '#3aa6ff', '#2fbf8f', '#a98bff', '#ff8fc0'];

function ensure() {
  if (cv) return;
  cv = document.createElement('canvas'); cv.id = 'fx'; cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv); cx = cv.getContext('2d'); resize();
  window.addEventListener('resize', resize);
}
function resize() { if (!cv) return; var r = window.devicePixelRatio || 1; cv.width = innerWidth * r; cv.height = innerHeight * r; cx.setTransform(r, 0, 0, r, 0, 0); }
function loop() {
  cx.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter(function (p) { return p.life > 0 && p.y < innerHeight + 30; });
  parts.forEach(function (p) {
    p.vy += p.g; p.x += p.vx; p.y += p.vy; p.vx *= 0.99; p.rot += p.vr; p.life--;
    cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.globalAlpha = Math.min(1, p.life / 25); cx.fillStyle = p.c;
    cx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.6); cx.restore();
  });
  raf = parts.length ? requestAnimationFrame(loop) : 0;
  if (!raf) cx.clearRect(0, 0, innerWidth, innerHeight);
}
// Bắn pháo giấy từ điểm (x, y) theo tỉ lệ màn hình
function confetti(n, ox, oy, power) {
  if (reduce) return; ensure();
  var x = (ox === undefined ? 0.5 : ox) * innerWidth, y = (oy === undefined ? 0.4 : oy) * innerHeight, pw = power || 1;
  for (var i = 0; i < n; i++) {
    var a = Math.random() * Math.PI * 2, sp = (2 + Math.random() * 7) * pw;
    parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 5 * pw, g: 0.2, s: 6 + Math.random() * 7, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: COLORS[i % COLORS.length], life: 70 + Math.random() * 50 });
  }
  if (!raf) raf = requestAnimationFrame(loop);
}
// Chữ nổi (ví dụ "+23") bay lên từ một phần tử
function pop(text, el, cls) {
  var b = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 3, width: 0 };
  var s = document.createElement('div'); s.className = 'pop ' + (cls || ''); s.textContent = text;
  s.style.left = (b.left + b.width / 2) + 'px'; s.style.top = b.top + 'px';
  document.body.appendChild(s); setTimeout(function () { s.remove(); }, 1300);
}
var toastT = 0;
function toast(html, ms) {
  var t = document.getElementById('toast'); if (!t) return;
  t.textContent = ''; if (typeof html === 'string') t.textContent = html; else t.appendChild(html);
  t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, ms || 2600);
}
function hideToast() { var t = document.getElementById('toast'); if (t) t.classList.remove('on'); }
D.fx = { confetti: confetti, pop: pop, toast: toast, hideToast: hideToast, reduce: reduce };
})();
