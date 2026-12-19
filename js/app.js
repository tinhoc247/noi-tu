/* Khởi động: trang chủ, điều hướng, hộp thoại (sổ từ, huy hiệu, luật, cài đặt), cài đặt âm thanh và giao diện. */
(function () {
'use strict';
var D = window.NOITU, C = D.core, ST = D.store, S = ST.S, AU = D.audio, FX = D.fx, UI = D.ui, $ = UI.$;

// ---------- khung hình: khớp chiều cao thật (bàn phím ảo, thanh địa chỉ), không cho trang cuộn
(function () {
  var vv = window.visualViewport, root = document.documentElement;
  function fit() {
    if (vv && vv.scale > 1.02) return; // đang phóng to bằng tay: giữ nguyên
    var h = vv ? vv.height : window.innerHeight;
    root.style.setProperty('--app-h', Math.round(h) + 'px');
    root.style.setProperty('--app-top', (vv ? Math.round(vv.offsetTop) : 0) + 'px');
    if (window.scrollY) window.scrollTo(0, 0);
  }
  fit();
  if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
  window.addEventListener('resize', fit); window.addEventListener('orientationchange', fit);
})();

// ---------- trang chủ
function renderHome() {
  var r = ST.rankOf(S.xp);
  $('rankIcon').textContent = r.icon; $('rankName').textContent = r.name;
  $('xpName').textContent = r.icon + ' ' + r.name;
  $('xpNum').textContent = r.next ? S.xp + ' / ' + r.next + ' XP' : S.xp + ' XP · cấp cao nhất';
  $('xpFill').style.width = Math.round(r.pct * 100) + '%';
  $('stBest').textContent = Math.max(S.best.bot, S.best.daily);
  $('stBook').textContent = S.book.length; $('stStreak').textContent = ST.streakNow();
  $('bookCount').textContent = S.book.length;
  $('badgeCount').textContent = Object.keys(S.badges).length + '/' + ST.BADGES.length;
  $('dailySub').textContent = D.modes.dailySub();
  var list = C.commonList;
  if (list.length) {
    var w = list[Math.floor(C.seeded('wotd' + ST.today())() * list.length)], m = C.mean.get(w);
    $('wotd').hidden = false; $('wotdWord').textContent = w; $('wotdMean').textContent = m || '';
  }
}
D.goHome = function () {
  D.modes.stopAll(); if (D.online.active()) D.online.leave();
  UI.show('home'); renderHome(); D.online.presNow();
};

// ---------- hộp thoại
function openDlg(id) { var d = $(id); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
Array.prototype.forEach.call(document.querySelectorAll('dialog'), function (d) {
  d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
});
Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (b) {
  b.addEventListener('click', function () { b.closest('dialog').close(); });
});
function renderBook() {
  var q = C.norm($('bookSearch').value), ul = $('bookList'), words = S.book.slice().reverse();
  if (q) words = words.filter(function (w) { return w.indexOf(q) >= 0; });
  $('bookSum').textContent = '· ' + S.book.length + ' từ';
  ul.textContent = '';
  if (!words.length) { var li = document.createElement('li'); li.className = 'em'; li.textContent = S.book.length ? 'Không thấy từ nào khớp.' : 'Chưa có từ nào. Chơi vài ván, những từ bạn gặp sẽ được lưu ở đây cùng nghĩa của chúng.'; ul.appendChild(li); return; }
  words.slice(0, 200).forEach(function (w) {
    var li = document.createElement('li'), b = document.createElement('b'), m = C.mean.get(w);
    b.textContent = w; li.appendChild(b); if (m) { var s = document.createElement('span'); s.textContent = m; li.appendChild(s); }
    ul.appendChild(li);
  });
  if (words.length > 200) { var more = document.createElement('li'); more.className = 'em'; more.textContent = 'Gõ vào ô tìm kiếm để xem thêm ' + (words.length - 200) + ' từ nữa.'; ul.appendChild(more); }
}
$('openBook').addEventListener('click', function () { $('bookSearch').value = ''; renderBook(); openDlg('dlgBook'); });
$('bookSearch').addEventListener('input', renderBook);
$('openBadges').addEventListener('click', function () {
  var ul = $('badgeList'); ul.textContent = '';
  ST.BADGES.forEach(function (b) {
    var li = document.createElement('li'), got = !!S.badges[b.id]; li.className = got ? 'got' : 'lock';
    var i = document.createElement('i'); i.textContent = got ? b.icon : '🔒';
    var d = document.createElement('div'), n = document.createElement('b'), s = document.createElement('span'); n.textContent = b.name; s.textContent = b.desc; d.append(n, s);
    li.append(i, d); ul.appendChild(li);
  });
  openDlg('dlgBadges');
});
$('openRules').addEventListener('click', function () { openDlg('dlgRules'); });
$('rankChip').addEventListener('click', function () { var r = ST.rankOf(S.xp); FX.toast(r.icon + ' ' + r.name + ' · ' + S.xp + ' XP' + (r.next ? ' (còn ' + (r.next - S.xp) + ' XP để lên cấp)' : ''), 3200); });

// ---------- cài đặt, âm thanh, giao diện
function applyTheme() {
  var t = S.set.theme, r = document.documentElement;
  if (t === 'light' || t === 'dark') r.setAttribute('data-theme', t); else r.removeAttribute('data-theme');
  var m = document.querySelector('meta[name=theme-color]');
  if (m) m.setAttribute('content', (t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches)) ? '#0c1b1f' : '#0f6b5c');
}
function syncSound() {
  $('muteBtn').setAttribute('aria-pressed', (S.set.music || S.set.sfx) ? 'true' : 'false');
  $('setMusic').checked = S.set.music; $('setSfx').checked = S.set.sfx; $('setVib').checked = S.set.vib; $('setTheme').value = S.set.theme;
}
$('muteBtn').addEventListener('click', function () {
  var on = !(S.set.music || S.set.sfx); S.set.music = S.set.sfx = on; ST.save(); syncSound();
  if (on) { AU.musicStart(); AU.play('tap'); } else AU.musicStop();
});
$('setBtn').addEventListener('click', function () { syncSound(); openDlg('dlgSet'); });
$('setMusic').addEventListener('change', function () { S.set.music = this.checked; ST.save(); syncSound(); if (S.set.music) AU.musicStart(); else AU.musicStop(); });
$('setSfx').addEventListener('change', function () { S.set.sfx = this.checked; ST.save(); syncSound(); AU.play('tap'); });
$('setVib').addEventListener('change', function () { S.set.vib = this.checked; ST.save(); AU.vibrate(40); });
$('setTheme').addEventListener('change', function () { S.set.theme = this.value; ST.save(); applyTheme(); });
$('resetAll').addEventListener('click', function () {
  if (!confirm('Xóa toàn bộ điểm, huy hiệu và sổ từ của bạn trên thiết bị này?')) return;
  try { localStorage.removeItem('noitu2'); localStorage.removeItem('noitu-best'); } catch (e) {}
  location.reload();
});
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme); } catch (e) {}

// ---------- điều hướng và nút trong ván
$('goBot').addEventListener('click', function () { UI.show('botSetup'); });
$('startBot').addEventListener('click', function () { D.modes.startBot(); D.online.presNow(); });
$('goDaily').addEventListener('click', function () { D.modes.openDaily(); });
$('startDaily').addEventListener('click', function () { D.modes.startDaily(); D.online.presNow(); });
$('goScr').addEventListener('click', function () { D.modes.startScramble(); D.online.presNow(); });
$('goRoom').addEventListener('click', function () { D.modes.stopAll(); D.online.openRoom(); });
Array.prototype.forEach.call(document.querySelectorAll('[data-back]'), function (b) { b.addEventListener('click', D.goHome); });

$('form').addEventListener('submit', function (e) { e.preventDefault(); if (D.active && D.active.submit) D.active.submit(); });
$('pwHint').addEventListener('click', function () { D.active && D.active.power && D.active.power('hint'); $('ans').focus(); });
$('pwTime').addEventListener('click', function () { D.active && D.active.power && D.active.power('time'); $('ans').focus(); });
$('pwSwap').addEventListener('click', function () { D.active && D.active.power && D.active.power('swap'); });
$('quit').addEventListener('click', function () { D.active && D.active.quit ? D.active.quit() : D.goHome(); });
$('scrQuit').addEventListener('click', function () { D.active && D.active.quit ? D.active.quit() : D.goHome(); });
$('scrShuffle').addEventListener('click', D.modes.scrShuffle);
$('scrClear').addEventListener('click', D.modes.scrClear);
$('scrHint').addEventListener('click', D.modes.scrHint);
$('scrSkip').addEventListener('click', D.modes.scrSkip);
$('again').addEventListener('click', function () { var c = UI.overCfg(); if (c && c.again) c.again(); });
$('share').addEventListener('click', function () { var c = UI.overCfg(); if (c && c.share) UI.copy(c.share); });
$('toMenu').addEventListener('click', D.goHome);

// ---------- khởi động
applyTheme(); syncSound(); D.online.init();
var hash = (location.hash || '').replace('#', '').toUpperCase();
if (/^[A-Z0-9]{5}$/.test(hash)) { D.online.prefill(hash); D.online.openRoom(); } else { UI.show('home'); renderHome(); }
})();
