/* Giao diện dùng chung cho các chế độ: chuyển màn hình, hiển thị từ, đồng hồ vòng, combo, mạng, màn kết quả. */
(function () {
'use strict';
var D = window.NOITU, C = D.core, ST = D.store, AU = D.audio, FX = D.fx;
var $ = function (id) { return document.getElementById(id); };
var SCREENS = ['home', 'botSetup', 'dailySetup', 'roomSetup', 'waiting', 'play', 'scramble', 'over'];
var UI = { $: $ };

UI.show = function (id) {
  SCREENS.forEach(function (s) { $(s).hidden = s !== id; });
  document.body.setAttribute('data-screen', id);
  AU.intense(false);
  try { window.scrollTo(0, 0); } catch (e) {}
};
UI.setMsg = function (t, bad) { var m = $('msg'); m.textContent = t || ''; m.className = bad ? 'bad' : ''; };
function restart(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
UI.shake = function () { restart($('form'), 'shake'); AU.play('bad'); AU.vibrate(80); };
UI.fmt = function (ms) { var t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

// "giông bão" -> hai ô chữ, ô cuối nổi bật như mảnh ghép sẽ nối tiếp
UI.tiles = function (el, word, hotLast) {
  el.textContent = '';
  word.split(' ').forEach(function (s, i, a) {
    var t = document.createElement('span'); t.className = 'tile' + (hotLast && i === a.length - 1 ? ' hot' : ''); t.textContent = s; t.style.setProperty('--i', i); el.appendChild(t);
  });
};
UI.renderWord = function (w, whose, need) {
  var cur = $('current'); UI.tiles(cur, w, true); restart(cur, 'flip');
  $('whose').textContent = whose || '';
  $('need').textContent = need !== undefined ? need : C.last(w);
  var m = C.mean.get(w); $('mean').textContent = m ? m : '';
};
UI.readAnswer = function (need) {
  var v = C.norm($('ans').value); if (!v) return '';
  return v.indexOf(' ') < 0 && need ? need + ' ' + v : v;
};

// ----- chuỗi từ đã nối (cũ ở trái, mới ở phải, tự cuộn tới từ mới nhất)
UI.chainReset = function () { $('chain').textContent = ''; $('chainN').textContent = '0'; };
UI.chainAdd = function (w, by) {
  var li = document.createElement('li'); li.className = by; li.tabIndex = 0;
  var s = w.split(' '); li.textContent = s[0] + ' ';
  var b = document.createElement('b'); b.textContent = s[1]; li.appendChild(b);
  var show = function () { var m = C.mean.get(w); FX.toast(m ? w + ': ' + m : w, 3200); };
  li.addEventListener('click', show); li.addEventListener('keydown', function (e) { if (e.key === 'Enter') show(); });
  var ol = $('chain'); ol.appendChild(li);
  $('chainN').textContent = ol.children.length;
  ol.scrollTop = ol.scrollHeight;
};

// ----- đồng hồ vòng
var lastSecs = -1;
UI.setRing = function (frac, secs) {
  frac = Math.max(0, Math.min(1, frac));
  var fg = $('ringFg'); fg.style.strokeDasharray = (frac * 100) + ' 100';
  var ring = $('ring'); ring.classList.toggle('low', frac < 0.3); ring.classList.toggle('mid', frac >= 0.3 && frac < 0.55);
  document.body.classList.toggle('danger', frac < 0.3 && frac > 0);
  AU.intense(frac < 0.3 && frac > 0);
  if (secs !== undefined) {
    $('secs').textContent = secs;
    if (secs !== lastSecs && frac < 0.3 && secs > 0) { AU.play('tick'); AU.vibrate(15); }
    lastSecs = secs;
  }
};
UI.clearDanger = function () { document.body.classList.remove('danger'); AU.intense(false); };

UI.setScore = function (n, bump) {
  var s = $('score'); s.textContent = n; if (bump) restart(s, 'bump');
};
UI.setCombo = function (streak, mult) {
  var c = $('combo'); c.hidden = false;
  $('mult').textContent = '×' + (mult % 1 ? mult.toFixed(1) : mult);
  $('streakTxt').textContent = streak > 0 ? streak + ' liền' : '';
  c.className = 'combo t' + (mult >= 3 ? 3 : mult >= 2 ? 2 : mult > 1 ? 1 : 0);
  if (streak > 0) restart(c, 'bump');
};
UI.setLives = function (n, max) {
  var l = $('lives'); l.hidden = false; l.textContent = '';
  for (var i = 0; i < max; i++) { var h = document.createElement('i'); h.textContent = i < n ? '❤️' : '🖤'; if (i >= n) h.className = 'gone'; l.appendChild(h); }
  l.setAttribute('aria-label', n + ' trên ' + max + ' mạng');
};
UI.bubble = function (text, ms) {
  var b = $('bubble'); if (!text) { b.hidden = true; return; }
  b.textContent = text; b.hidden = false; restart(b, 'in');
  clearTimeout(UI._bt); UI._bt = setTimeout(function () { b.hidden = true; }, ms || 2200);
};
UI.thinking = function (on) { var b = $('bubble'); if (on) { b.innerHTML = '<span class="dots"><i></i><i></i><i></i></span>'; b.hidden = false; clearTimeout(UI._bt); } else b.hidden = true; };

// Chuẩn bị màn chơi nối từ theo chế độ
UI.beginPlay = function (o) {
  UI.show('play');
  $('avatar').textContent = o.avatar || '🦊';
  $('scoreBox').hidden = !!o.hideScore; $('combo').hidden = !o.combo; $('lives').hidden = !o.lives;
  $('powers').hidden = !o.powers; $('vs').hidden = !o.vs;
  $('gbarWrap').hidden = !o.gclock;
  $('stage').classList.toggle('duel', !!o.vs);
  UI.chainReset(); UI.setMsg(''); UI.bubble(''); UI.clearDanger(); lastSecs = -1;
  $('ans').value = ''; $('ans').disabled = false; $('send').disabled = false;
  $('ringFg').style.strokeDasharray = '100 100'; $('secs').textContent = '';
  if (o.combo) UI.setCombo(0, 1);
  UI.setScore(0);
};
UI.setPowers = function (hint, time, swap, canUse) {
  $('pwHintN').textContent = hint; $('pwTimeN').textContent = time; $('pwSwapN').textContent = swap;
  $('pwHint').disabled = !canUse || hint <= 0; $('pwTime').disabled = !canUse || time <= 0; $('pwSwap').disabled = !canUse || swap <= 0;
};
UI.setGameClock = function (leftMs, totalMs) {
  $('gclock').textContent = UI.fmt(leftMs);
  $('gbar').style.width = (totalMs ? Math.max(0, Math.min(1, leftMs / totalMs)) * 100 : 0) + '%';
};

// ----- màn kết quả
// cfg: { title, text, stats:[[giá trị, nhãn] x3], grade, win, record, rank:{before, after, gain, levelUp}, badges:[], words:[], share, again }
var cfgNow = null;
UI.showOver = function (cfg) {
  cfgNow = cfg; UI.clearDanger();
  UI.show('over');
  $('overTitle').textContent = cfg.title; $('overText').textContent = cfg.text || '';
  var g = $('grade'); g.hidden = !cfg.grade; g.textContent = cfg.grade || ''; g.className = 'grade g' + (cfg.grade || '');
  [['oA', 'oAl'], ['oB', 'oBl'], ['oC', 'oCl']].forEach(function (p, i) { var s = cfg.stats[i]; $(p[0]).parentNode.hidden = !s; if (s) { $(p[0]).textContent = s[0]; $(p[1]).textContent = s[1]; } });
  var rw = $('reward');
  if (cfg.rank) {
    rw.hidden = false;
    $('rwName').textContent = cfg.rank.after.icon + ' ' + cfg.rank.after.name;
    $('rwXp').textContent = '+' + cfg.rank.gain + ' XP' + (cfg.rank.levelUp ? ' · Lên cấp!' : '');
    var fill = $('rwFill'); fill.style.transition = 'none'; fill.style.width = (cfg.rank.levelUp ? 0 : cfg.rank.beforePct * 100) + '%';
    void fill.offsetWidth; fill.style.transition = ''; setTimeout(function () { fill.style.width = cfg.rank.after.pct * 100 + '%'; }, 120);
  } else rw.hidden = true;
  var nb = $('newBadges'); nb.hidden = !(cfg.badges && cfg.badges.length); nb.textContent = '';
  (cfg.badges || []).forEach(function (b) { var s = document.createElement('span'); s.className = 'got-b'; s.textContent = b.icon + ' Huy hiệu mới: ' + b.name; nb.appendChild(s); });
  var nw = $('newWords'), ul = $('newWordsList'); ul.textContent = '';
  var ws = (cfg.words || []).slice(0, 8); nw.hidden = !ws.length;
  ws.forEach(function (w) { var li = document.createElement('li'); var b = document.createElement('b'); b.textContent = w; li.appendChild(b); var m = C.mean.get(w); if (m) li.appendChild(document.createTextNode(' · ' + m)); ul.appendChild(li); });
  if (cfg.words && cfg.words.length > 8) { var more = document.createElement('li'); more.className = 'more'; more.textContent = '…và ' + (cfg.words.length - 8) + ' từ nữa'; ul.appendChild(more); }
  $('share').hidden = !cfg.share; $('again').hidden = !cfg.again;
  AU.play(cfg.win ? 'win' : 'lose'); AU.vibrate(cfg.win ? [60, 40, 60] : 120);
  var big = (cfg.record && cfg.grade !== 'C') || (cfg.rank && cfg.rank.levelUp);
  FX.hideToast();
  if (cfg.win || big) FX.confetti(big ? 140 : 90, 0.5, 0.25, 1.1);
  if (cfg.badges && cfg.badges.length) setTimeout(function () { AU.play('badge'); }, 700);
};
UI.overCfg = function () { return cfgNow; };

function copy(text) {
  if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
  var ok = function () { FX.toast('Đã sao chép kết quả, dán cho bạn bè nhé!'); };
  try { navigator.clipboard.writeText(text).then(ok, function () { FX.toast(text, 6000); }); } catch (e) { FX.toast(text, 6000); }
}
UI.copy = copy;

D.ui = UI;
})();
