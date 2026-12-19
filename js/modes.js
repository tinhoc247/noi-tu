/* Chế độ chơi một mình: Đấu với máy, Thử thách ngày, Ghép chữ. */
(function () {
'use strict';
var D = window.NOITU, C = D.core, ST = D.store, AU = D.audio, FX = D.fx, UI = D.ui, $ = UI.$;
var pick = C.pick, norm = C.norm, last = C.last;

var BOTS = {
  easy: { name: 'Gà con', avatar: '🐣', smart: 0, delay: [1000, 1700] },
  normal: { name: 'Cáo nhỏ', avatar: '🦊', smart: 0.5, delay: [700, 1300] },
  hard: { name: 'Cú thông thái', avatar: '🦉', smart: 1, delay: [500, 950] }
};
var SAY = {
  ok: ['Hay đấy!', 'Được lắm!', 'Chà, khá đấy!', 'Nối đẹp!', 'Giỏi quá!'],
  fast: ['Nhanh như chớp!', 'Tay nhanh thật!', 'Chưa kịp chớp mắt!'],
  rare: ['Từ này hiếm đấy!', 'Bạn đọc nhiều ghê!', 'Từ hay, mình mới biết!'],
  trap: ['Ôi, hết đường rồi…', 'Khéo thật, khó cho mình đây!', 'Bạn đặt bẫy à?'],
  turn: ['Đến lượt bạn!', 'Thử nối xem nào!', 'Nối được không?', 'Tiếp nhé!']
};
function grade(score, t) { return score >= t[0] ? 'S' : score >= t[1] ? 'A' : score >= t[2] ? 'B' : 'C'; }
function multOf(streak) { return Math.min(3, 1 + 0.5 * Math.floor(streak / 3)); }
function rankResult(before, gain) {
  var b = ST.rankOf(ST.S.xp), r = ST.addXP(gain);
  return { before: b, after: r.rank, gain: Math.round(gain), levelUp: r.levelUp, beforePct: b.pct };
}
function dateVN() { var d = new Date(); return d.getDate() + '/' + (d.getMonth() + 1); }

// ====================================================================== NỐI TỪ MỘT MÌNH (máy + thử thách ngày)
var S = null;
var LIVES = 3;

function turnSecs() {
  if (S.kind === 'daily') return Math.max(8, 15 - Math.floor(S.mine / 4));
  return S.think;
}
function startSolo(kind) {
  var bot = BOTS[kind === 'daily' ? 'normal' : document.querySelector('input[name="level"]:checked').value];
  var practice = kind === 'daily' && ST.dailyDone();
  S = {
    kind: kind, bot: bot, practice: practice,
    think: +document.querySelector('input[name="think"]:checked').value,
    gameMs: kind === 'bot' ? +document.querySelector('input[name="game"]:checked').value * 1000 : 0,
    used: new Set(), cur: '', prevNeed: null, score: 0, streak: 0, bestStreak: 0, mine: 0, count: 0,
    words: [], botWords: [], rare: 0, flash: 0, trap: 0, strikes: 0, lives: LIVES,
    hints: kind === 'daily' ? 2 : 3, extra: kind === 'daily' ? 2 : 2, swaps: 1,
    turn: 'you', over: false, hintWord: null, usedHint: false, timer: null, gtimer: null
  };
  UI.beginPlay({ avatar: bot.avatar, combo: true, lives: kind === 'daily', powers: true, gclock: !!S.gameMs });
  if (kind === 'daily') UI.setLives(S.lives, LIVES);
  var w = kind === 'daily' ? C.seededWord(ST.today(), 5) : C.pickStarter();
  S.used.add(w); S.count = 1; S.cur = w; S.botWords.push(w); UI.chainAdd(w, 'bot');
  if (S.gameMs) {
    S.gameEnd = Date.now() + S.gameMs; UI.setGameClock(S.gameMs, S.gameMs);
    S.gtimer = setInterval(function () { var l = S.gameEnd - Date.now(); UI.setGameClock(l, S.gameMs); if (l <= 0) endSolo('time'); }, 250);
  }
  D.active = { submit: soloSubmit, power: soloPower, quit: soloQuit };
  UI.bubble(kind === 'daily' ? 'Chúc may mắn! Bạn có ' + LIVES + ' mạng.' : 'Mình ra từ trước nhé!', 2600);
  startTurn(S.kind === 'daily' ? 'Từ mở đầu hôm nay' : bot.name + ' ra từ');
  $('ans').focus();
}
function startTurn(whose) {
  clearInterval(S.timer);
  S.turn = 'you'; S.usedHint = false; S.hintWord = null;
  S.turnMs = turnSecs() * 1000; S.turnStart = Date.now(); S.deadline = S.turnStart + S.turnMs;
  UI.renderWord(S.cur, whose || (S.lastBy === 'you' ? 'Bạn vừa nối' : S.bot.name + ' ra từ'));
  UI.setMsg(''); $('ans').value = ''; $('ans').disabled = false; $('send').disabled = false;
  UI.setScore(S.score); soloPowers(true);
  UI.setRing(1, turnSecs());
  S.timer = setInterval(function () {
    var left = S.deadline - Date.now();
    UI.setRing(left / S.turnMs, Math.ceil(Math.max(0, left) / 1000));
    if (left <= 0) soloTimeout();
  }, 100);
}
function soloPowers(on) { UI.setPowers(S.hints, S.extra, S.swaps, on && !S.over); }

function soloSubmit() {
  if (!S || S.over || S.turn !== 'you') return;
  var need = last(S.cur), w = UI.readAnswer(need); if (!w) return;
  var err = C.check(w, need, S.used);
  if (err === 'BAD') {
    S.strikes++; $('ans').value = '';
    UI.setMsg(S.strikes >= 3 ? 'Bạn đã vi phạm 3 lần.' : 'Từ này không phù hợp, hãy chọn từ khác. Cảnh báo ' + S.strikes + '/3.', true); UI.shake();
    if (S.strikes >= 3) endSolo('violation');
    return;
  }
  if (err) { UI.setMsg(err, true); UI.shake(); return; }
  clearInterval(S.timer); UI.clearDanger();
  var now = Date.now(), left = Math.max(0, Math.ceil((S.deadline - now) / 1000)), took = (now - S.turnStart) / 1000;
  S.used.add(w); S.count++; S.mine++; S.words.push(w);
  var tags = [], pts;
  if (S.usedHint) { pts = 5; tags.push('Có gợi ý'); }
  else {
    S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak);
    pts = 10 + left;
    if (!C.common.has(w)) { pts += 10; S.rare++; tags.push('Từ hiếm +10'); }
    if (took < 3) { pts += 5; S.flash++; tags.push('Siêu tốc +5'); }
    if (w.replace(' ', '').length >= 9) { pts += 5; tags.push('Từ dài +5'); }
  }
  var follows = C.followCount(w, S.used);
  if (!S.usedHint && follows > 0 && follows <= 2) { pts += 15; S.trap++; tags.push('Bẫy khéo +15'); }
  var mult = multOf(S.streak), gain = Math.round(pts * mult);
  S.score += gain;
  UI.chainAdd(w, 'you'); S.cur = w; S.lastBy = 'you'; S.turn = 'bot';
  UI.tiles($('current'), w, true); $('whose').textContent = 'Bạn vừa nối';
  UI.setScore(S.score, true); UI.setCombo(S.streak, multOf(S.streak));
  FX.pop('+' + gain + (mult > 1 ? ' ×' + mult : ''), $('current'), mult >= 2 ? 'hot' : '');
  tags.forEach(function (t, i) { setTimeout(function () { FX.pop(t, $('current'), 'tag t' + (i % 3)); }, 180 + i * 220); });
  AU.play('ok', S.streak); AU.vibrate(20);
  if (S.streak > 0 && S.streak % 5 === 0) { FX.confetti(36, 0.5, 0.35, 0.7); }
  $('ans').value = ''; $('ans').disabled = true; $('send').disabled = true; UI.setMsg(''); soloPowers(false);
  if (follows === 0) { UI.bubble(pick(SAY.trap), 1800); setTimeout(function () { endSolo('win'); }, 700); return; }
  var say = tags.some(function (t) { return /hiếm/.test(t); }) ? SAY.rare : tags.some(function (t) { return /Bẫy/.test(t); }) ? SAY.trap : tags.some(function (t) { return /tốc/.test(t); }) ? SAY.fast : (Math.random() < 0.35 ? SAY.ok : null);
  if (say) UI.bubble(pick(say), 1100);
  setTimeout(function () { if (S && !S.over) UI.thinking(true); }, say ? 1100 : 150);
  var d = S.bot.delay; setTimeout(botMove, (say ? 1100 : 0) + d[0] + Math.random() * (d[1] - d[0]));
}
function botMove() {
  if (!S || S.over) return;
  var need = last(S.cur), cands = C.unusedFrom(need, S.used);
  if (!cands.length) return endSolo('win');
  var safe = cands.filter(function (w) { return C.followCount(w, S.used) > 0; });
  if (safe.length) cands = safe;
  var cc = cands.filter(function (w) { return C.common.has(w); });
  if (cc.length && Math.random() < 0.75) cands = cc;
  var choice;
  if (Math.random() < S.bot.smart) {
    var sc = cands.map(function (w) { return { w: w, n: C.followCount(w, S.used) }; });
    var lo = Math.min.apply(null, sc.map(function (x) { return x.n; }));
    choice = pick(sc.filter(function (x) { return x.n === lo; })).w;
  } else choice = pick(cands);
  S.prevNeed = need; S.used.add(choice); S.count++; S.cur = choice; S.lastBy = 'bot'; S.botWords.push(choice);
  UI.chainAdd(choice, 'bot'); AU.play('bot'); UI.thinking(false);
  if (Math.random() < 0.4) UI.bubble(pick(SAY.turn), 1600);
  startTurn(S.bot.name + ' ra từ'); $('ans').focus();
}
// Thay từ hiện tại của máy bằng từ khác cùng tiếng đầu (đổi từ / hết giờ trong thử thách ngày)
function reroll() {
  var old = S.cur, ol = $('chain');
  if (S.count <= 1 && S.kind === 'daily') return false;
  var cands = S.prevNeed ? C.unusedFrom(S.prevNeed, S.used).filter(function (w) { return w !== old; }) : (S.count <= 1 ? [C.pickStarter()] : []);
  cands = cands.filter(function (w) { return C.followCount(w, S.used) > 0; });
  if (!cands.length) return false;
  var cc = cands.filter(function (w) { return C.common.has(w); });
  var nw = pick(cc.length ? cc : cands);
  S.used.delete(old); S.used.add(nw); S.cur = nw;
  S.botWords[S.botWords.length - 1] = nw;
  if (ol.lastChild) ol.removeChild(ol.lastChild); UI.chainAdd(nw, 'bot');
  return true;
}
function soloPower(kind) {
  if (!S || S.over || S.turn !== 'you') return;
  if (kind === 'hint') {
    if (S.hints <= 0) return;
    if (!S.hintWord) {
      var c = C.unusedFrom(last(S.cur), S.used); if (!c.length) return;
      var cc = c.filter(function (w) { return C.common.has(w); });
      S.hintWord = pick(cc.length ? cc : c); S.hints--; S.usedHint = true;
    }
    var sec = S.hintWord.split(' ')[1], m = C.mean.get(S.hintWord);
    UI.setMsg('💡 Gợi ý: bắt đầu bằng “' + sec.charAt(0) + '”, có ' + sec.length + ' chữ cái' + (m ? '. Nghĩa: ' + m : '.'));
    AU.play('power'); soloPowers(true);
  } else if (kind === 'time') {
    if (S.extra <= 0) return;
    S.extra--; S.deadline += 5000; S.turnMs += 5000; AU.play('power'); FX.pop('+5 giây', $('ring'), 'tag t1'); soloPowers(true);
  } else if (kind === 'swap') {
    if (S.swaps <= 0) return;
    if (!reroll()) { UI.setMsg('Không đổi được từ lúc này.', true); return; }
    S.swaps--; AU.play('power'); S.usedHint = false; S.hintWord = null;
    S.turnStart = Date.now(); S.deadline = S.turnStart + S.turnMs;
    UI.renderWord(S.cur, S.bot.name + ' ra từ mới'); UI.setMsg(''); soloPowers(true); $('ans').focus();
  }
}
function soloTimeout() {
  if (!S || S.over || S.turn !== 'you') return;
  if (S.kind !== 'daily') return endSolo('timeout');
  clearInterval(S.timer); UI.clearDanger();
  S.lives--; S.streak = 0; UI.setLives(S.lives, LIVES); UI.setCombo(0, 1);
  AU.play('life'); AU.vibrate([120, 60, 120]);
  if (S.lives <= 0) return endSolo('lives');
  UI.bubble('Hết giờ! Bạn mất 1 mạng.', 2000);
  var changed = reroll();
  startTurn(changed ? S.bot.name + ' đổi từ mới' : 'Thử lại nào');
}
var quitArm = 0;
function soloQuit() {
  if (!S || S.over) { goHome(); return; }
  if (Date.now() < quitArm) { endSolo('quit'); return; }
  quitArm = Date.now() + 2500; FX.toast('Bấm ✕ lần nữa để kết thúc ván.', 2200);
}
function endSolo(reason) {
  if (!S || S.over) return;
  S.over = true; clearInterval(S.timer); clearInterval(S.gtimer); UI.thinking(false); D.active = null;
  var lw = S.cur, daily = S.kind === 'daily', win = reason === 'win';
  if (win) S.score += 50;
  var T = {
    timeout: ['Hết giờ rồi!', 'Bạn không kịp nối từ sau “' + lw + '”.'],
    win: ['Bạn thắng!', S.bot.name + ' không nối được tiếp sau “' + lw + '”. Thưởng 50 điểm.'],
    quit: ['Kết thúc ván', 'Chuỗi dừng ở “' + lw + '”.'],
    violation: ['Dừng ván chơi', 'Bạn đã dùng từ ngữ không phù hợp 3 lần. Hãy dùng từ ngữ lịch sự, văn minh.'],
    time: ['Hết giờ ván!', 'Bạn nối được ' + S.mine + ' từ trong ván này.'],
    lives: ['Hết mạng rồi', 'Chuỗi dừng ở “' + lw + '”. Mai quay lại thử tiếp nhé.']
  }[reason];
  var g = grade(S.score, daily ? [500, 280, 120] : [600, 350, 150]);
  var rec = S.score > 0 && !S.practice && ST.endGame(daily ? 'daily' : 'bot', S.score);
  if (S.practice || S.score <= 0) ST.S.games++;
  if (daily && !S.practice) ST.saveDaily({ score: S.score, words: S.mine, lives: S.lives, grade: g });
  var learn = S.words.concat(S.botWords.filter(function (w) { return C.mean.has(w); }));
  var added = ST.addWords(learn);
  var rank = rankResult(0, 5 + S.score / 5 + (win ? 30 : 0));
  var badges = ST.evaluate({ mode: S.kind, combo: S.bestStreak, rare: S.rare, flash: S.flash, trap: S.trap, win: win });
  var hearts = daily ? new Array(LIVES + 1).join('x').split('').map(function (_, i) { return i < S.lives ? '❤️' : '🖤'; }).join('') : '';
  var snap = { score: S.score, mine: S.mine, best: S.bestStreak, name: S.bot.name, daily: daily, hearts: hearts, win: win };
  var cfg = {
    title: T[0], text: T[1], grade: g, win: win || (daily && S.mine >= 12), record: rec,
    stats: [[S.score, 'điểm'], [S.mine, 'từ bạn nối'], [S.bestStreak, 'chuỗi dài nhất']],
    rank: rank, badges: badges, words: added,
    share: daily
      ? 'Nối từ · Thử thách ngày ' + dateVN() + '\n🔗 ' + snap.mine + ' từ · ' + snap.score + ' điểm · hạng ' + g + '\n' + hearts + '\nBạn nối được bao nhiêu? ' + location.href.split('#')[0]
      : 'Nối từ 🔗 Mình ghi ' + snap.score + ' điểm, nối ' + snap.mine + ' từ, chuỗi ' + snap.best + ' liền khi đấu với ' + snap.name + (win ? ' và thắng!' : '.') + ' Thử đánh bại mình nhé! ' + location.href.split('#')[0],
    again: function () { daily ? openDaily() : startSolo('bot'); }
  };
  UI.showOver(cfg);
}

// ====================================================================== THỬ THÁCH NGÀY (màn chuẩn bị)
function openDaily() {
  UI.show('dailySetup');
  $('dailyDate').textContent = '· ' + dateVN();
  UI.tiles($('dailyStarter'), C.seededWord(ST.today(), 5), true);
  var box = $('dailyDone'), d = ST.S.daily;
  if (ST.dailyDone() && d) {
    box.hidden = false;
    box.textContent = 'Hôm nay bạn đã chơi: ' + d.score + ' điểm, ' + d.words + ' từ, hạng ' + (d.grade || '') + '. Bạn vẫn có thể chơi lại để luyện tập, nhưng không tính vào chuỗi ngày.';
    $('startDaily').textContent = 'Chơi luyện tập';
  } else { box.hidden = true; $('startDaily').textContent = 'Bắt đầu thử thách'; }
}

// ====================================================================== GHÉP CHỮ
var G = null, ROUNDS = 10, SCR_SECS = 40;
function stripMarks(ch) { return ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'); }
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function pickScrWords() {
  var pool = C.commonList.filter(function (w) {
    var n = w.replace(' ', '').length, m = C.mean.get(w); return n >= 5 && n <= 8 && m && m.length <= 90 && C.first(w) !== last(w);
  });
  return shuffle(pool).slice(0, ROUNDS);
}
function startScramble() {
  G = { words: pickScrWords(), i: -1, score: 0, solved: 0, streak: 0, hints: 2, skips: 2, over: false, seen: [] };
  UI.show('scramble'); document.body.classList.remove('danger');
  D.active = { submit: function () {}, quit: scrQuit };
  scrNext();
}
function scrNext() {
  clearInterval(G.timer);
  G.i++;
  if (G.i >= ROUNDS) return scrEnd();
  var w = G.words[G.i]; G.w = w; G.seen.push(w);
  var syl = w.split(' '); G.k = syl[0].length;
  G.target = Array.from(w.replace(' ', ''));
  var tiles, tries = 0;
  do { tiles = shuffle(G.target.map(function (ch, id) { return { ch: ch, id: id }; })); tries++; }
  while (tries < 20 && tiles.every(function (t, i) { return t.ch === G.target[i]; }));
  G.tiles = tiles; G.slots = G.target.map(function () { return null; }); G.locked = {}; G.hinted = false; G.done = false;
  $('scrRound').textContent = (G.i + 1) + '/' + ROUNDS; $('scrScore').textContent = G.score;
  $('scrClue').textContent = '“' + C.mean.get(w) + '”';
  $('scrMsg').textContent = ''; $('scrMsg').className = 'scr-msg';
  scrRender();
  G.total = SCR_SECS * 1000; G.deadline = Date.now() + G.total;
  G.timer = setInterval(function () {
    var left = G.deadline - Date.now(), f = Math.max(0, left / G.total);
    $('scrRing').style.strokeDasharray = (f * 100) + ' 100'; $('scrSecs').textContent = Math.ceil(Math.max(0, left) / 1000);
    var r = $('scrRing').parentNode.parentNode; r.classList.toggle('low', f < 0.25); r.classList.toggle('mid', f >= 0.25 && f < 0.5);
    if (left <= 0) scrReveal('Hết giờ!');
  }, 100);
  scrPowers();
}
function scrPowers() { $('scrHintN').textContent = G.hints; $('scrSkipN').textContent = G.skips; $('scrHint').disabled = G.hints <= 0 || G.done; $('scrSkip').disabled = G.skips <= 0 || G.done; }
function scrRender() {
  var sl = $('slots'), pool = $('pool'); sl.textContent = ''; pool.textContent = '';
  var usedIds = {}; G.slots.forEach(function (t) { if (t) usedIds[t.id] = 1; });
  G.slots.forEach(function (t, i) {
    if (i === G.k) { var gap = document.createElement('span'); gap.className = 'gap'; sl.appendChild(gap); }
    var b = document.createElement('button'); b.type = 'button'; b.className = 'slot' + (t ? ' fill' : '') + (G.locked[i] ? ' lock' : '');
    b.textContent = t ? t.ch : ''; b.setAttribute('aria-label', t ? 'Ô ' + (i + 1) + ': ' + t.ch : 'Ô trống ' + (i + 1));
    b.addEventListener('click', function () { scrRemove(i); }); sl.appendChild(b);
  });
  G.tiles.forEach(function (t) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'ltile'; b.textContent = t.ch; b.disabled = !!usedIds[t.id] || G.done;
    b.addEventListener('click', function () { scrPlace(t); }); pool.appendChild(b);
  });
}
function scrPlace(t) {
  if (G.done) return;
  var i = G.slots.indexOf(null); if (i < 0) return;
  G.slots[i] = t; AU.play('tap'); scrRender(); scrCheck();
}
function scrRemove(i) { if (G.done || G.locked[i] || !G.slots[i]) return; G.slots[i] = null; AU.play('tap'); $('scrMsg').textContent = ''; $('scrMsg').className = 'scr-msg'; scrRender(); }
function scrCheck() {
  if (G.slots.indexOf(null) >= 0) return;
  var s = G.slots.map(function (t) { return t.ch; }), cand = s.slice(0, G.k).join('') + ' ' + s.slice(G.k).join('');
  if (cand === G.w || (G.k && C.check(cand, null, new Set()) === '')) {
    G.done = true; clearInterval(G.timer); G.solved++; G.streak++;
    var left = Math.max(0, Math.ceil((G.deadline - Date.now()) / 1000)), pts = 30 + left + Math.min(G.streak, 5) * 5 - (G.hinted ? 10 : 0);
    G.score += pts; $('scrScore').textContent = G.score;
    UI.tiles($('slots'), cand, false); $('slots').classList.add('ok');
    var m = C.mean.get(cand); if (cand !== G.w) G.seen.push(cand);
    $('scrMsg').textContent = '✅ ' + cand + ' · +' + pts; $('scrMsg').className = 'scr-msg ok';
    FX.pop('+' + pts, $('slots'), G.streak >= 3 ? 'hot' : ''); AU.play('ok', G.streak); FX.confetti(24, 0.5, 0.35, 0.6);
    scrPowers(); scrRender(); setTimeout(function () { $('slots').classList.remove('ok'); if (G && !G.over) scrNext(); }, 1300);
  } else {
    $('scrMsg').textContent = 'Chưa đúng, thử đổi chỗ vài chữ nhé.'; $('scrMsg').className = 'scr-msg bad';
    AU.play('bad'); AU.vibrate(60); var sl = $('slots'); sl.classList.remove('shake'); void sl.offsetWidth; sl.classList.add('shake');
  }
}
function scrReveal(why) {
  if (G.done) return; G.done = true; clearInterval(G.timer); G.streak = 0;
  UI.tiles($('slots'), G.w, false); $('scrMsg').textContent = why + ' Đáp án: ' + G.w; $('scrMsg').className = 'scr-msg bad';
  AU.play('life'); scrPowers(); scrRender();
  setTimeout(function () { if (G && !G.over) scrNext(); }, 1900);
}
function scrHint() {
  if (G.done || G.hints <= 0) return;
  var i = 0; while (i < G.target.length && G.slots[i] && G.slots[i].ch === G.target[i]) i++;
  if (i >= G.target.length) return;
  // lấy một ô chữ đúng cho vị trí i, trả ô đang chiếm vị trí đó về kho
  var inUse = {}; G.slots.forEach(function (t, k) { if (t && k !== i) inUse[t.id] = 1; });
  var tile = G.tiles.filter(function (t) { return t.ch === G.target[i] && !inUse[t.id]; })[0];
  if (!tile) return;
  G.slots.forEach(function (t, k) { if (t && t.id === tile.id) G.slots[k] = null; });
  G.slots[i] = tile; G.locked[i] = true; G.hints--; G.hinted = true; AU.play('power'); scrRender(); scrPowers(); scrCheck();
}
function scrSkip() { if (G.done || G.skips <= 0) return; G.skips--; scrReveal('Bỏ qua.'); }
function scrKey(e) {
  if (!G || G.over || $('scramble').hidden || G.done || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Backspace') { for (var i = G.slots.length - 1; i >= 0; i--) if (G.slots[i] && !G.locked[i]) { scrRemove(i); break; } e.preventDefault(); return; }
  if (e.key.length !== 1 || !/\S/.test(e.key)) return;
  var ch = e.key.normalize('NFC').toLowerCase(), used = {}; G.slots.forEach(function (t) { if (t) used[t.id] = 1; });
  var free = G.tiles.filter(function (t) { return !used[t.id]; });
  var t = free.filter(function (x) { return x.ch === ch; })[0] || free.filter(function (x) { return stripMarks(x.ch) === stripMarks(ch); })[0];
  if (t) { scrPlace(t); e.preventDefault(); }
}
document.addEventListener('keydown', scrKey);
var scrArm = 0;
function scrQuit() {
  if (!G || G.over) { goHome(); return; }
  if (Date.now() < scrArm) { scrEnd(true); return; }
  scrArm = Date.now() + 2500; FX.toast('Bấm ✕ lần nữa để kết thúc.', 2200);
}
function scrEnd(early) {
  if (!G || G.over) return; G.over = true; clearInterval(G.timer); D.active = null;
  var solved = G.solved, g = solved >= 9 ? 'S' : solved >= 7 ? 'A' : solved >= 5 ? 'B' : 'C';
  var rec = G.score > 0 && ST.endGame('scramble', G.score); if (G.score <= 0) ST.S.games++;
  var added = ST.addWords(G.seen.filter(function (w) { return C.mean.has(w); }));
  var rank = rankResult(0, 5 + G.score / 6 + solved * 2);
  var badges = ST.evaluate({ mode: 'scramble', combo: 0, rare: 0, flash: 0, trap: 0, win: false, solved: solved });
  var snap = { solved: solved, score: G.score };
  UI.showOver({
    title: solved >= 8 ? 'Quá đỉnh!' : solved >= 5 ? 'Làm tốt lắm!' : 'Cố gắng thêm nhé', text: early ? 'Bạn đã kết thúc sớm.' : 'Bạn ghép đúng ' + solved + ' trên ' + ROUNDS + ' từ.',
    grade: g, win: solved >= 7, record: rec, stats: [[G.score, 'điểm'], [solved + '/' + ROUNDS, 'từ ghép đúng']], rank: rank, badges: badges, words: added,
    share: 'Nối từ · Ghép chữ 🧩 Mình ghép đúng ' + snap.solved + '/' + ROUNDS + ' từ, được ' + snap.score + ' điểm. Thử xem? ' + location.href.split('#')[0],
    again: startScramble
  });
}

function goHome() { stopAll(); D.goHome(); }
function stopAll() {
  if (S) { clearInterval(S.timer); clearInterval(S.gtimer); S.over = true; S = null; }
  if (G) { clearInterval(G.timer); G.over = true; G = null; }
  UI.thinking(false); UI.clearDanger(); D.active = null;
}

D.modes = {
  busy: function () { return !!(S && !S.over) || !!(G && !G.over); },
  startBot: function () { startSolo('bot'); }, startDaily: function () { startSolo('daily'); }, openDaily: openDaily, startScramble: startScramble, stopAll: stopAll,
  scrHint: function () { if (G) scrHint(); }, scrSkip: function () { if (G) scrSkip(); },
  scrShuffle: function () { if (!G || G.done) return; G.tiles = shuffle(G.tiles); scrRender(); AU.play('tap'); },
  scrClear: function () { if (!G || G.done) return; G.slots = G.slots.map(function (t, i) { return G.locked[i] ? t : null; }); $('scrMsg').textContent = ''; $('scrMsg').className = 'scr-msg'; scrRender(); },
  dailySub: function () {
    var d = ST.S.daily;
    return ST.dailyDone() && d ? 'Hôm nay: ' + d.score + ' điểm · luyện tập thêm' : '3 mạng, thời gian ngắn dần · chưa chơi hôm nay';
  }
};
})();
