/* Lưu tiến trình trên máy người chơi: điểm kinh nghiệm, cấp bậc, huy hiệu, sổ từ, thử thách ngày, cài đặt. */
(function () {
'use strict';
var D = window.NOITU, KEY = 'noitu2';

var RANKS = [
  { xp: 0, name: 'Tân binh chữ nghĩa', icon: '🌱' },
  { xp: 120, name: 'Học trò chăm chỉ', icon: '📘' },
  { xp: 350, name: 'Nhà thơ nhí', icon: '🪶' },
  { xp: 800, name: 'Thần đồng nối từ', icon: '⚡' },
  { xp: 1600, name: 'Bậc thầy ngôn từ', icon: '🎓' },
  { xp: 3200, name: 'Đại sư tiếng Việt', icon: '🏮' },
  { xp: 6000, name: 'Huyền thoại chuỗi từ', icon: '👑' }
];
var BADGES = [
  { id: 'first', icon: '🎈', name: 'Khởi đầu', desc: 'Chơi xong ván đầu tiên' },
  { id: 'combo10', icon: '🔥', name: 'Lửa cháy', desc: 'Đạt chuỗi 10 từ liên tiếp' },
  { id: 'combo25', icon: '🌋', name: 'Núi lửa', desc: 'Đạt chuỗi 25 từ liên tiếp' },
  { id: 'rare5', icon: '🔭', name: 'Thợ săn từ hiếm', desc: 'Nối 5 từ hiếm trong một ván' },
  { id: 'flash', icon: '⚡', name: 'Tia chớp', desc: 'Nối nhanh dưới 3 giây, 5 lần trong một ván' },
  { id: 'trap', icon: '🪤', name: 'Bẫy khéo', desc: 'Đặt bẫy khiến máy chỉ còn rất ít đường nối, 3 lần trong một ván' },
  { id: 'win', icon: '🏆', name: 'Đánh bại máy', desc: 'Làm máy bí từ và thắng' },
  { id: 'daily3', icon: '📅', name: 'Ba ngày liền', desc: 'Chơi thử thách ngày 3 ngày liên tiếp' },
  { id: 'daily7', icon: '🗓️', name: 'Tuần hoàn hảo', desc: 'Chơi thử thách ngày 7 ngày liên tiếp' },
  { id: 'scr8', icon: '🧩', name: 'Thợ ghép chữ', desc: 'Ghép đúng ít nhất 8/10 từ trong chế độ Ghép chữ' },
  { id: 'book100', icon: '📚', name: 'Mọt sách', desc: 'Sưu tầm 100 từ trong Sổ từ' },
  { id: 'duel', icon: '⚔️', name: 'Đấu sĩ', desc: 'Thắng một ván chơi 2 người' }
];

var S = { xp: 0, games: 0, words: 0, best: { bot: 0, daily: 0, scramble: 0, online: 0 }, book: [], badges: {}, daily: null, streak: 0, lastDay: '', set: { music: true, sfx: true, theme: 'auto', vib: true } };
try {
  var raw = localStorage.getItem(KEY);
  if (raw) { var o = JSON.parse(raw); for (var k in o) S[k] = o[k]; }
  else {
    // chuyển dữ liệu cũ
    var ob = parseInt(localStorage.getItem('noitu-best') || '0', 10) || 0; S.best.bot = ob;
    S.set.music = localStorage.getItem('noitu-music') !== '0';
  }
} catch (e) {}
S.set = Object.assign({ music: true, sfx: true, theme: 'auto', vib: true }, S.set || {});
S.best = Object.assign({ bot: 0, daily: 0, scramble: 0, online: 0 }, S.best || {});
var bookSet = new Set(S.book);

function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dayDiff(a, b) { return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000); }

function rankOf(xp) {
  var i = 0; while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i++;
  var cur = RANKS[i], nx = RANKS[i + 1];
  return { i: i, name: cur.name, icon: cur.icon, next: nx ? nx.xp : null, from: cur.xp, pct: nx ? (xp - cur.xp) / (nx.xp - cur.xp) : 1 };
}
// Trả về { levelUp, rank } sau khi cộng XP
function addXP(n) {
  var before = rankOf(S.xp).i; S.xp += Math.max(0, Math.round(n)); var after = rankOf(S.xp);
  save(); return { levelUp: after.i > before, rank: after };
}
function addWords(list) {
  var added = [];
  list.forEach(function (w) { if (!bookSet.has(w)) { bookSet.add(w); S.book.push(w); added.push(w); } });
  S.words += list.length; save(); return added;
}
function unlock(id) {
  if (S.badges[id]) return null;
  S.badges[id] = Date.now(); save();
  for (var i = 0; i < BADGES.length; i++) if (BADGES[i].id === id) return BADGES[i];
  return null;
}
// Gọi sau mỗi ván để mở huy hiệu. g: { mode, combo, rare, flash, trap, win, scrMax, score }
function evaluate(g) {
  var got = [], add = function (id) { var b = unlock(id); if (b) got.push(b); };
  add('first');
  if (g.combo >= 10) add('combo10'); if (g.combo >= 25) add('combo25');
  if (g.rare >= 5) add('rare5'); if (g.flash >= 5) add('flash'); if (g.trap >= 3) add('trap');
  if (g.win && g.mode === 'bot') add('win');
  if (g.win && g.mode === 'online') add('duel');
  if (g.mode === 'daily') { if (S.streak >= 3) add('daily3'); if (S.streak >= 7) add('daily7'); }
  if (g.mode === 'scramble' && g.solved >= 8) add('scr8');
  if (S.book.length >= 100) add('book100');
  return got;
}
function endGame(mode, score) {
  S.games++;
  if (mode in S.best && score > S.best[mode]) { S.best[mode] = score; save(); return true; }
  save(); return false;
}
// Thử thách ngày: lưu kết quả; trả về false nếu hôm nay đã chơi
function dailyDone() { return !!(S.daily && S.daily.date === today()); }
function saveDaily(res) {
  var t = today();
  if (S.lastDay !== t) S.streak = (S.lastDay && dayDiff(S.lastDay, t) === 1) ? S.streak + 1 : 1;
  S.lastDay = t; S.daily = Object.assign({ date: t }, res); save();
}
function streakNow() { var t = today(); return S.lastDay && dayDiff(S.lastDay, t) <= 1 ? S.streak : 0; }

D.store = { S: S, save: save, RANKS: RANKS, BADGES: BADGES, rankOf: rankOf, addXP: addXP, addWords: addWords, evaluate: evaluate, endGame: endGame, today: today, dailyDone: dailyDone, saveDaily: saveDaily, streakNow: streakNow, hasWord: function (w) { return bookSet.has(w); } };
})();
