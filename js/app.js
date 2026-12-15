/* Nối từ: logic game (chơi với máy, chơi 2 người qua phòng, người online + lời mời, nhạc nền). */
(function () {
'use strict';

// Dữ liệu và cấu hình nạp từ config.js, data/words.js, data/filter.js
var D = window.NOITU;
var FIREBASE_CONFIG = D.FIREBASE_CONFIG, CODE_CHARS = D.CODE_CHARS, RAW = D.RAW, RAW_EXT = D.RAW_EXT || '';
var BAD_SYL = D.BAD_SYL, BAD_PHRASES = D.BAD_PHRASES, BAD_ASCII = D.BAD_ASCII;



// Chuẩn hóa chính tả để "lý lẽ" = "lí lẽ", "kỹ thuật" = "kĩ thuật", "hòa" = "hoà", "thủy" = "thuỷ" đều được nhận như nhau.
// Mọi từ (từ điển, người chơi gõ, từ của đối thủ) đều đi qua norm() nên so khớp luôn nhất quán.
var VARIANT = { 'lí': 'lý', 'kí': 'ký', 'kì': 'kỳ', 'kỉ': 'kỷ', 'kĩ': 'kỹ', 'kị': 'kỵ', 'mĩ': 'mỹ', 'quí': 'quý', 'quì': 'quỳ', 'quỉ': 'quỷ',
  'hi': 'hy', 'hỉ': 'hỷ', 'tỉ': 'tỷ', 'tí': 'tý', 'sỹ': 'sĩ', 'li': 'ly' };
var TONE_OLD = { 'oà': 'òa', 'oá': 'óa', 'oả': 'ỏa', 'oã': 'õa', 'oạ': 'ọa', 'oè': 'òe', 'oé': 'óe', 'oẻ': 'ỏe', 'oẽ': 'õe', 'oẹ': 'ọe',
  'uỳ': 'ùy', 'uý': 'úy', 'uỷ': 'ủy', 'uỹ': 'ũy', 'uỵ': 'ụy' };
function canonSyl(s) {
  if (VARIANT[s]) return VARIANT[s];
  return s.replace(/(^|[^q])(o[àáảãạèéẻẽẹ]|u[ỳýỷỹỵ])$/, function (m, a, b) { return a + TONE_OLD[b]; });
}
var norm = function (s) { return s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim().split(' ').map(canonSyl).join(' '); };
BAD_SYL = new Set(Array.from(BAD_SYL).map(norm));
BAD_PHRASES = BAD_PHRASES.map(norm);
var first = function (w) { return w.split(' ')[0]; };
var last = function (w) { return w.split(' ')[1]; };

function inappropriate(text) {
  var t = norm(text), syl = t.split(' ');
  if (syl.some(function (s) { return BAD_SYL.has(s); })) return true;
  var padded = ' ' + t + ' ';
  if (BAD_PHRASES.some(function (p) { return padded.indexOf(' ' + p + ' ') >= 0; })) return true;
  var leet = t.replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/@/g, 'a').split(' ');
  return leet.some(function (s) { return /^[a-z0-9]+$/.test(s) && BAD_ASCII.has(s); });
}

var byFirst = new Map(), dict = new Set(), core = new Set();
// RAW = bộ từ thông dụng (dùng cho máy chọn từ, từ mở đầu, gợi ý). RAW_EXT = thư viện lớn, chỉ để KIỂM TRA từ người chơi gõ
// và làm đường lui cho máy khi bộ thông dụng hết từ.
function loadRaw(raw, isCore) {
  raw.split('\n').forEach(function (line) {
    var p = line.split('|');
    if (p.length < 2) return;
    var f = norm(p[0]);
    p[1].trim().split(' ').forEach(function (s) {
      if (!s) return;
      var w = f + ' ' + norm(s);
      if (isCore && !dict.has(w) && !inappropriate(w)) core.add(w);
      if (dict.has(w) || inappropriate(w)) return;
      dict.add(w);
      if (!byFirst.has(f)) byFirst.set(f, []);
      byFirst.get(f).push(w);
    });
  });
}
loadRaw(RAW, true);
loadRaw(RAW_EXT, false);

function unusedFrom(syl, used) { return (byFirst.get(syl) || []).filter(function (w) { return !used.has(w); }); }
function preferCore(list) { var c = list.filter(function (w) { return core.has(w); }); return c.length ? c : list; }
function followCount(w, used) { return unusedFrom(last(w), used).filter(function (x) { return x !== w; }).length; }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

// Trả về '' nếu hợp lệ, 'BAD' nếu từ không phù hợp, hoặc câu báo lỗi.
function check(w, need, used, free) {
  if (!/^\p{L}+ \p{L}+$/u.test(w)) return 'Hãy nhập một từ gồm đúng hai tiếng, cách nhau bằng một dấu cách.';
  if (inappropriate(w)) return 'BAD';
  if (need && first(w) !== need) return 'Từ phải bắt đầu bằng “' + need + '”.';
  if (used.has(w)) return 'Từ này đã dùng rồi, hãy chọn từ khác.';
  var open = free || !need || unusedFrom(need, used).length === 0;
  if (!dict.has(w) && !open) return 'Từ này chưa có trong từ điển của game. Thử từ khác, hoặc bật chế độ mở.';
  return '';
}

var $ = function (id) { return document.getElementById(id); };
var SCREENS = ['menu', 'botSetup', 'roomSetup', 'waiting', 'play', 'over'];
function show(id) { SCREENS.forEach(function (s) { $(s).hidden = s !== id; }); $('stats').hidden = false; }
function setMsg(t, bad) { var m = $('msg'); m.textContent = t || ''; m.className = bad ? 'bad' : ''; }
function shake() { var f = $('form'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); }
function renderWord(w, whose, need) {
  var p = w.split(' '), cur = $('current');
  cur.textContent = '';
  cur.appendChild(document.createTextNode(p[0] + ' '));
  var mk = document.createElement('mark'); mk.textContent = p[1]; cur.appendChild(mk);
  $('whose').textContent = whose;
  $('need').textContent = need !== undefined ? need : p[1];
}
function fmt(ms) { var t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
function chip(w, cls) { var li = document.createElement('li'); li.textContent = w; li.className = cls; $('chain').prepend(li); }
function setBar(frac, secs) { $('bar').style.width = Math.max(0, Math.min(1, frac)) * 100 + '%'; $('timer').classList.toggle('low', frac < 0.3); musicIntense(frac < 0.3 && frac > 0); if (secs !== undefined) $('secs').textContent = secs + 's'; }
function showOver(title, text, a, al, b, bl, c, cl) {
  musicIntense(false);
  $('overTitle').textContent = title; $('overText').textContent = text;
  $('oA').textContent = a; $('oAl').textContent = al; $('oB').textContent = b; $('oBl').textContent = bl; $('oC').textContent = c; $('oCl').textContent = cl;
  $('over').hidden = false;
  try { $('over').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
}
function violationMsg(strikes) {
  return strikes >= 3 ? 'Bạn đã vi phạm 3 lần.' : 'Từ này không phù hợp với môi trường học đường, hãy chọn từ khác. Cảnh báo ' + strikes + '/3.';
}

var best = 0;
try { best = parseInt(localStorage.getItem('noitu-best') || '0', 10) || 0; } catch (e) {}
$('best').textContent = best;

// ===================================================== CHƠI VỚI MÁY
var LEVELS = { easy: { time: 30, smart: 0 }, normal: { time: 20, smart: 0.5 }, hard: { time: 12, smart: 1 } };
var S = null;

function startBot() {
  var level = document.querySelector('input[name="level"]:checked').value;
  S = { level: level, cfg: LEVELS[level], think: +document.querySelector('input[name="think"]:checked').value, free: $('botFree').checked, used: new Set(), score: 0, streak: 0, hints: 3, mine: 0, strikes: 0, count: 0, turn: 'bot', deadline: 0, timer: null, over: false, mode: 'bot' };
  show('play'); $('vs').hidden = true; $('hint').hidden = false; $('giveup').textContent = 'Đầu hàng';
  $('chain').textContent = ''; $('score').textContent = 0; setMsg('');
  var starters = Array.from(core).filter(function (w) { return (byFirst.get(last(w)) || []).length >= 2; });
  var w = pick(starters);
  S.used.add(w); S.count = 1; chip(w, 'bot'); S.cur = w;
  S.gameMs = +document.querySelector('input[name="game"]:checked').value * 1000; S.gameEnd = Date.now() + S.gameMs;
  $('gclock').hidden = !S.gameMs; $('gclock').textContent = S.gameMs ? 'Còn ' + fmt(S.gameMs) : '';
  if (S.gameMs) S.gtimer = setInterval(function () { var l = S.gameEnd - Date.now(); $('gclock').textContent = 'Còn ' + fmt(l); if (l <= 0) botEnd('time'); }, 250);
  S.turn = 'you'; botRender(); botTimer();
  $('ans').value = ''; $('ans').disabled = false; $('send').disabled = false; $('ans').focus();
}
function botRender() {
  renderWord(S.cur, S.turn === 'you' && S.count > 1 && S.lastBy === 'bot' || S.count === 1 ? 'Máy ra từ' : 'Bạn vừa nối');
  $('hint').textContent = 'Gợi ý (' + S.hints + ')'; $('hint').disabled = S.hints <= 0;
  $('score').textContent = S.score;
}
function botTimer() {
  clearInterval(S.timer);
  var total = S.think * 1000; S.deadline = Date.now() + total; setBar(1, S.think);
  S.timer = setInterval(function () {
    var left = S.deadline - Date.now();
    setBar(left / total, Math.ceil(Math.max(0, left) / 1000));
    if (left <= 0) botEnd('timeout');
  }, 100);
}
function botSubmit() {
  if (!S || S.over || S.turn !== 'you') return;
  var w = norm($('ans').value); if (!w) return;
  var need = last(S.cur), err = check(w, need, S.used, S.free);
  if (err === 'BAD') {
    S.strikes++; $('ans').value = ''; setMsg(violationMsg(S.strikes), true); shake();
    if (S.strikes >= 3) botEnd('violation');
    return;
  }
  if (err) { setMsg(err, true); shake(); return; }
  clearInterval(S.timer);
  var left = Math.max(0, Math.ceil((S.deadline - Date.now()) / 1000));
  S.streak++; S.score += 10 + left + Math.min(S.streak, 5) * 2; S.mine++;
  S.used.add(w); S.count++; chip(w, 'you'); S.cur = w; S.lastBy = 'you'; S.turn = 'bot';
  $('ans').value = ''; setMsg(''); $('send').disabled = true; botRender();
  setTimeout(botMove, 600 + Math.random() * 500);
}
function botMove() {
  if (S.over) return;
  var need = last(S.cur), cands = unusedFrom(need, S.used);
  if (!cands.length) return botEnd('win');
  var safe = cands.filter(function (w) { return followCount(w, S.used) > 0; });
  if (!S.free && safe.length) cands = safe;
  cands = preferCore(cands);   // máy ưu tiên từ thông dụng, chỉ dùng từ hiếm khi hết từ thông dụng
  var choice;
  if (Math.random() < S.cfg.smart) {
    var sc = cands.map(function (w) { return { w: w, n: followCount(w, S.used) }; });
    var lo = Math.min.apply(null, sc.map(function (x) { return x.n; }));
    choice = pick(sc.filter(function (x) { return x.n === lo; })).w;
  } else choice = pick(cands);
  S.used.add(choice); S.count++; chip(choice, 'bot'); S.cur = choice; S.lastBy = 'bot'; S.turn = 'you';
  $('send').disabled = false; setMsg(''); botRender(); botTimer(); $('ans').focus();
}
function botHint() {
  if (!S || S.over || S.turn !== 'you' || S.hints <= 0) return;
  var c = unusedFrom(last(S.cur), S.used);
  if (!c.length) return;
  S.hints--; S.score = Math.max(0, S.score - 5);
  $('ans').value = pick(preferCore(c)); setMsg(''); botRender();
}
function botEnd(reason) {
  if (!S || S.over) return;
  S.over = true; clearInterval(S.timer); clearInterval(S.gtimer);
  var lw = S.cur;
  var T = {
    timeout: ['Hết giờ', 'Bạn không kịp nối từ. Chuỗi dừng ở “' + lw + '”.'],
    win: ['Bạn thắng', 'Máy không nối được tiếp sau “' + lw + '”. Thưởng thêm 50 điểm.'],
    quit: ['Đã đầu hàng', 'Chuỗi dừng ở “' + lw + '”.'],
    violation: ['Dừng ván chơi', 'Bạn đã dùng từ ngữ không phù hợp 3 lần. Hãy dùng từ ngữ lịch sự, văn minh.'],
    time: ['Hết thời gian ván', 'Bạn nối được ' + S.mine + ' từ trong ván này.']
  }[reason];
  if (reason === 'win') S.score += 50;
  $('score').textContent = S.score;
  if (S.score > best) { best = S.score; $('best').textContent = best; try { localStorage.setItem('noitu-best', String(best)); } catch (e) {} }
  showOver(T[0], T[1], S.score, 'điểm', S.mine, 'từ bạn nối', S.count, 'từ cả chuỗi');
}

// ===================================================== CHƠI 2 NGƯỜI QUA MÃ PHÒNG
var FB = { db: null, uid: null, offset: 0, initP: null };
var ON = null;
var SV = function () { return firebase.database.ServerValue.TIMESTAMP; };
function noop() {}
function fbInit() {
  if (FB.initP) return FB.initP;
  FB.initP = (async function () {
    if (!window.firebase) throw new Error('config');
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    FB.db = firebase.database();
    var auth = firebase.auth();
    try { await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION); } catch (e) {}
    var u = auth.currentUser;
    if (!u) u = await new Promise(function (res) { var off = auth.onAuthStateChanged(function (x) { off(); res(x); }); });
    if (!u) u = (await auth.signInAnonymously()).user;
    FB.uid = u.uid;
    FB.db.ref('.info/serverTimeOffset').on('value', function (sn) { FB.offset = sn.val() || 0; });
  })();
  FB.initP.catch(function () { FB.initP = null; });
  return FB.initP;
}
function fbErrText(e) {
  var c = (e && (e.code || e.message)) || '';
  if (c === 'config') return 'Không tải được Firebase. Hãy kiểm tra mạng rồi tải lại trang.';
  if (/operation-not-allowed|admin-restricted/.test(c)) return 'Firebase chưa bật đăng nhập Ẩn danh (Authentication > Sign-in method > Anonymous).';
  if (/PERMISSION_DENIED|permission/i.test(c)) return 'Firebase từ chối quyền truy cập. Hãy kiểm tra Rules của nhánh live.';
  return 'Không kết nối được phòng chơi. Hãy kiểm tra mạng rồi thử lại.';
}
function genCode() { var s = ''; for (var i = 0; i < 5; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return s; }

// Kênh phòng trên Realtime Database: mỗi người ghi node của mình, đọc node của người kia.
function fbChannel(code) {
  return new Promise(function (resolve, reject) {
    var ref = FB.db.ref('live/nt-' + code), meRef = ref.child(FB.uid), connRef = FB.db.ref('.info/connected');
    var mine = {}, peers = [], cbs = [], closed = false, firstEv = true;
    var timer = setTimeout(function () { if (firstEv) { firstEv = false; ref.off('value', vh); reject(new Error('timeout')); } }, 9000);
    function emit() { cbs.slice().forEach(function (f) { try { f(); } catch (e) {} }); }
    var vh = ref.on('value', function (sn) {
      var v = sn.val() || {};
      peers = Object.keys(v).map(function (k) { return { id: k, isMe: k === FB.uid, presence: v[k] }; });
      if (firstEv) { firstEv = false; clearTimeout(timer); resolve(ch); } else emit();
    }, function (err) { if (firstEv) { firstEv = false; clearTimeout(timer); reject(err); } });
    var chh = connRef.on('value', function (sn) {
      if (sn.val() === true && !closed && Object.keys(mine).length) { meRef.onDisconnect().remove(); meRef.set(mine).catch(noop); }
    });
    var ch = {
      peers: function () { return peers; },
      presence: function (patch) {
        var clean = {};
        Object.keys(patch).forEach(function (k) {
          var v = patch[k];
          if (v === undefined || v === null) { delete mine[k]; clean[k] = null; } else { mine[k] = v; clean[k] = v; }
        });
        meRef.onDisconnect().remove();
        return meRef.update(clean);
      },
      onPeers: function (cb) { cbs.push(cb); setTimeout(cb, 0); return function () { cbs = cbs.filter(function (x) { return x !== cb; }); }; },
      leave: function () {
        closed = true; cbs = [];
        try { ref.off('value', vh); connRef.off('value', chh); meRef.onDisconnect().cancel(); meRef.remove().catch(noop); } catch (e) {}
      }
    };
  });
}

function myName() {
  var v = $('nick').value.replace(/\s+/g, ' ').trim().slice(0, 16);
  if (!v || inappropriate(v)) v = 'Người chơi';
  try { localStorage.setItem('noitu-nick', v); } catch (e) {}
  return v;
}
function setRoomErr(t) { $('roomErr').textContent = t || ''; }
function leaveOnline() {
  if (!ON) return;
  clearInterval(ON.timer); clearTimeout(ON.goneT);
  (ON.unsub || []).forEach(function (u) { try { u(); } catch (e) {} });
  try { ON.ch.leave(); } catch (e) {}
  ON = null;
  presNow();
}
var BUSY = false;
function busy(b) { BUSY = b; $('createRoom').disabled = b; $('joinRoom').disabled = b; renderOL(); }

async function createRoom(inviteUid) {
  busy(true); setRoomErr('');
  var name = myName(), tl = +$('tlSel').value, free = $('roomFree').checked, gt = +$('gtSel').value;
  try {
    await fbInit();
    for (var attempt = 0; attempt < 3; attempt++) {
      var code = genCode(), ch = await fbChannel(code);
      if (ch.peers().length) { ch.leave(); continue; }
      var starters = Array.from(core).filter(function (w) { return (byFirst.get(last(w)) || []).length >= 3; });
      var st = pick(starters);
      ON = { ch: ch, code: code, role: 'host', name: name, words: [], started: false, over: false, strikes: 0, unsub: [], used: new Set([st]), chain: [st], tl: tl, free: free, gt: gt };
      await ch.presence({ rg: code, role: 'host', nm: name, tl: tl, fr: free ? 1 : 0, gt: gt, st: st, w: '', ts: SV() });
      ON.unsub.push(ch.onPeers(onlineSync));
      $('roomCode').textContent = code; $('waitMsg').textContent = 'Đang chờ bạn bè vào phòng…';
      if (inviteUid) { var ip = PR[inviteUid]; $('waitMsg').textContent = 'Đã gửi lời mời' + (ip ? ' cho ' + dispName(inviteUid, ip.n) : '') + '. Đang chờ họ vào phòng…'; setInv(inviteUid, code); }
      presNow();
      show('waiting'); busy(false);
      return;
    }
    setRoomErr('Không tạo được phòng, hãy thử lại.');
  } catch (e) { leaveOnline(); setRoomErr(fbErrText(e)); }
  busy(false);
}
async function joinRoom(codeArg) {
  var code = (typeof codeArg === 'string' ? codeArg : $('joinCode').value).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 5) { setRoomErr('Nhập mã phòng gồm 5 ký tự.'); return; }
  busy(true); setRoomErr('');
  var name = myName();
  try {
    await fbInit();
    var ch = await fbChannel(code);
    var others = ch.peers().filter(function (p) { return !p.isMe && p.presence && p.presence.rg === code; });
    var host = others.filter(function (p) { return p.presence.role === 'host'; })[0];
    if (!host) { ch.leave(); setRoomErr('Không tìm thấy phòng ' + code + '. Hãy chắc chắn bạn bè đã tạo phòng và vẫn mở trang.'); busy(false); return; }
    if (others.some(function (p) { return p.presence.role === 'guest'; })) { ch.leave(); setRoomErr('Phòng ' + code + ' đã đủ 2 người chơi.'); busy(false); return; }
    var hp = host.presence;
    ON = { ch: ch, code: code, role: 'guest', name: name, words: [], started: false, over: false, strikes: 0, unsub: [], used: new Set([hp.st]), chain: [hp.st], tl: +hp.tl || 10, free: !!hp.fr, gt: +hp.gt || 0 };
    await ch.presence({ rg: code, role: 'guest', nm: name, w: '', js: SV(), ts: SV() });
    ON.unsub.push(ch.onPeers(onlineSync));
    presNow();
    busy(false);
  } catch (e) { leaveOnline(); setRoomErr(fbErrText(e)); busy(false); }
}

function serverNow() { return Date.now() + FB.offset; }
function tsOf(p) { return p && typeof p.ts === 'number' ? p.ts : serverNow(); }

function onlineSync() {
  if (!ON || ON.over) return;
  var P = ON.ch.peers().filter(function (p) { return p.presence && p.presence.rg === ON.code; });
  var host = P.filter(function (p) { return p.presence.role === 'host'; })[0];
  var guests = P.filter(function (p) { return p.presence.role === 'guest'; }).sort(function (a, b) { return a.id < b.id ? -1 : 1; });
  var guest = guests[0];
  if (ON.role === 'guest' && guests.length > 1 && guest && !guest.isMe) {
    var c = ON.code; leaveOnline(); show('roomSetup'); setRoomErr('Phòng ' + c + ' đã đủ 2 người chơi.'); return;
  }
  if (!host || !guest) {
    if (!ON.started) {
      if (!host) { leaveOnline(); show('roomSetup'); setRoomErr('Chủ phòng đã thoát.'); }
      return;
    }
    if (!ON.goneT) ON.goneT = setTimeout(function () { ON && !ON.over && onlineEnd('win', 'gone'); }, 8000);
    return;
  }
  clearTimeout(ON.goneT); ON.goneT = null;
  var hp = host.presence, gp = guest.presence, me = ON.role === 'host' ? hp : gp, opp = ON.role === 'host' ? gp : hp;
  ON.oppName = (opp.nm || 'Đối thủ').toString().slice(0, 16);
  if (inappropriate(ON.oppName)) ON.oppName = 'Đối thủ';
  if (!ON.started) {
    ON.started = true; ON.tl = +hp.tl || 10; ON.free = !!hp.fr; ON.gt = +hp.gt || 0; $('gclock').hidden = !ON.gt; $('gclock').textContent = '';
    show('play'); $('stats').hidden = true; $('vs').hidden = false; $('hint').hidden = true; $('giveup').textContent = 'Rời ván (thua)';
    $('chain').textContent = ''; setMsg(''); ON.shown = 0;
    ON.timer = setInterval(onlineTick, 200);
  }
  // dựng lại chuỗi từ hai node, kiểm tra từng từ
  var hw = (hp.w || '').split('|').filter(Boolean), gw = (gp.w || '').split('|').filter(Boolean);
  var chain = [hp.st], used = new Set(chain), hi = 0, gi = 0, bad = null, guestTurn;
  for (;;) {
    guestTurn = (chain.length - 1) % 2 === 0;
    var list = guestTurn ? gw : hw, idx = guestTurn ? gi : hi;
    if (idx >= list.length) break;
    var w = norm(list[idx]);
    if (check(w, last(chain[chain.length - 1]), used, ON.free)) { bad = guestTurn ? 'guest' : 'host'; break; }
    chain.push(w); used.add(w);
    if (guestTurn) gi++; else hi++;
  }
  ON.chain = chain; ON.used = used; ON.turnRole = guestTurn ? 'guest' : 'host';
  ON.turnStart = Math.max(tsOf(hp), tsOf(gp));
  if (ON.gt && !ON.gameEnd && typeof gp.js === 'number') ON.gameEnd = gp.js + ON.gt * 1000;
  ON.myWords = ON.role === 'host' ? hi : gi; ON.oppWords = ON.role === 'host' ? gi : hi;
  if (bad && bad !== ON.role) return onlineEnd('win', 'invalid');
  if (opp.end) return onlineEnd('win', opp.end);
  if (me.end) return;
  onlineRender();
}
function onlineRender() {
  var ch = ON.chain, n = ch.length, lastW = ch[n - 1];
  if (ON.shown !== n) {
    $('chain').textContent = '';
    ch.forEach(function (w, i) {
      var by = i === 0 ? 'bot' : (((i - 1) % 2 === 0) === (ON.role === 'guest') ? 'you' : 'bot');
      chip(w, by);
    });
    ON.shown = n;
  }
  var mine = ON.turnRole === ON.role;
  var lastBy = n === 1 ? null : (((n - 2) % 2 === 0) ? 'guest' : 'host');
  renderWord(lastW, n === 1 ? 'Từ mở đầu' : (lastBy === ON.role ? 'Bạn vừa nối' : ON.oppName + ' vừa nối'));
  $('vsMe').textContent = ''; $('vsOpp').textContent = '';
  var b1 = document.createElement('b'); b1.textContent = ON.name; $('vsMe').append(b1, ' (bạn): ' + ON.myWords + ' từ');
  var b2 = document.createElement('b'); b2.textContent = ON.oppName; $('vsOpp').append(b2, ': ' + ON.oppWords + ' từ');
  $('ans').disabled = !mine || !!ON.timeUp; $('send').disabled = !mine || !!ON.timeUp;
  if (ON.msgFor !== n) { setMsg(''); ON.msgFor = n; }
  if (mine && document.activeElement !== $('ans')) $('ans').focus();
  onlineTick();
}
function onlineTick() {
  if (!ON || ON.over || !ON.started || !ON.turnStart) return;
  if (ON.gameEnd) {
    var gl = ON.gameEnd - serverNow();
    $('gclock').textContent = 'Còn ' + fmt(gl);
    if (gl <= 0) { ON.timeUp = true; $('ans').disabled = true; $('send').disabled = true; if (gl < -2000) onlineEnd('time'); return; }
  }
  var total = ON.tl * 1000, left = total - (serverNow() - ON.turnStart);
  setBar(left / total, Math.ceil(Math.max(0, left) / 1000));
  var mine = ON.turnRole === ON.role;
  if (mine && left <= 0) onlineEnd('lose', 'timeout');
  else if (!mine && left < -6000) onlineEnd('win', 'opp-timeout');
}
function onlineSubmit() {
  if (!ON || ON.over || ON.timeUp || ON.turnRole !== ON.role) return;
  var w = norm($('ans').value); if (!w) return;
  var err = check(w, last(ON.chain[ON.chain.length - 1]), ON.used, ON.free);
  if (err === 'BAD') {
    ON.strikes++; $('ans').value = ''; setMsg(violationMsg(ON.strikes), true); shake();
    if (ON.strikes >= 3) onlineEnd('lose', 'violation');
    return;
  }
  if (err) { setMsg(err, true); shake(); return; }
  ON.words.push(w); $('ans').value = ''; setMsg('');
  ON.ch.presence({ w: ON.words.join('|'), ts: SV() }).catch(function (e) { setMsg(fbErrText(e), true); });
}
function onlineEnd(result, reason) {
  if (!ON || ON.over) return;
  ON.over = true; clearInterval(ON.timer); clearTimeout(ON.goneT);
  var oppName = ON.oppName || 'Đối thủ', ch = ON.ch, lw = ON.chain[ON.chain.length - 1];
  var my = ON.myWords || 0, op = ON.oppWords || 0;
  if (result === 'time') { reason = 'time'; result = my > op ? 'win' : my < op ? 'lose' : 'draw'; }
  if (result === 'lose' && reason !== 'time') { try { ch.presence({ end: reason }).catch(noop); } catch (e) {} }
  var T;
  if (result === 'lose') {
    T = { timeout: ['Bạn thua', 'Bạn không kịp nối từ sau “' + lw + '”.'], quit: ['Bạn đã rời ván', 'Ván chơi tính là bạn thua.'], violation: ['Bạn thua', 'Bạn đã dùng từ ngữ không phù hợp 3 lần. Hãy dùng từ ngữ lịch sự, văn minh.'] }[reason];
  } else {
    T = { timeout: ['Bạn thắng', oppName + ' không kịp nối từ sau “' + lw + '”.'], 'opp-timeout': ['Bạn thắng', oppName + ' không phản hồi kịp thời gian.'],
      quit: ['Bạn thắng', oppName + ' đã rời ván.'], gone: ['Bạn thắng', oppName + ' đã thoát khỏi phòng.'],
      violation: ['Bạn thắng', oppName + ' đã dùng từ ngữ không phù hợp nên bị xử thua.'], invalid: ['Bạn thắng', 'Đối thủ gửi từ không hợp lệ nên bị xử thua.'] }[reason];
  }
  if (reason === 'time') T = [result === 'win' ? 'Bạn thắng' : result === 'lose' ? 'Bạn thua' : 'Hòa', 'Hết thời gian ván. Bạn nối ' + my + ' từ, ' + oppName + ' nối ' + op + ' từ.'];
  if (!T) T = [result === 'win' ? 'Bạn thắng' : 'Bạn thua', 'Chuỗi dừng ở “' + lw + '”.'];
  $('ans').disabled = true; $('send').disabled = true;
  showOver(T[0], T[1], ON.myWords || 0, 'từ bạn nối', ON.oppWords || 0, 'từ của ' + oppName, ON.chain.length, 'từ cả chuỗi');
  setTimeout(function () { if (ON && ON.over) leaveOnline(); }, 4000);
}
function copyText(t, okMsg) {
  var done = function () { $('waitMsg').textContent = okMsg; };
  var fail = function () { $('waitMsg').textContent = 'Không sao chép tự động được. Hãy tự chép: ' + t; };
  try { navigator.clipboard.writeText(t).then(done, fail); } catch (e) { fail(); }
}

// ===================================================== NGƯỜI CHƠI ĐANG ONLINE + LỜI MỜI
// Mỗi trang đang mở ghi 1 mục live/on-nt/{uid} = {t, n, s, iu, ir, in}, tự xoá khi thoát; ai im quá 15 giây thì không tính.
// s = 1 khi đang trong phòng/ván (không hiện trong danh sách mời). iu/ir = uid người được mời + mã phòng.
var PR = {}, PI = null, DECL = {}, PRES = null, IVR = '', OSEARCH = '', ONLINE_FRESH = 15000;
function presNow() { if (PRES) PRES(); }
function presData() {
  if (!ON || ON.started) PI = null;
  return { t: SV(), n: myName(), s: (ON || S) ? 1 : 0, iu: PI ? PI.u : null, ir: PI ? PI.r : null, 'in': PI ? myName() : null };
}
function setInv(uid, code) {
  PI = { u: uid, r: code };
  presNow();
  setTimeout(function () { if (PI && PI.r === code) { PI = null; presNow(); } }, 30000);
}
function dispName(uid, n) {
  n = String(n || 'Người chơi').slice(0, 16);
  return n === 'Người chơi' ? n + ' #' + String(uid).slice(-4).toUpperCase() : n;
}
function renderOL() {
  var box = $('ol'); if (!box || !FB.uid) return;
  var now = serverNow(), f = OSEARCH.trim().toLowerCase(), all = [], k, x;
  for (k in PR) { x = PR[k]; if (k === FB.uid || !x || typeof x.t !== 'number' || now - x.t >= ONLINE_FRESH || x.s) continue; all.push({ id: k, n: dispName(k, x.n) }); }
  var L = all.filter(function (q) { return !f || q.n.toLowerCase().indexOf(f) >= 0; });
  $('ocnt').textContent = all.length ? '(' + all.length + ')' : '';
  var sig = (BUSY ? 1 : 0) + '|' + L.map(function (q) { return q.id + ':' + q.n; }).join('|') + '|' + all.length;
  if (box.__sig === sig) return;
  box.__sig = sig; box.textContent = '';
  if (!L.length) { var em = document.createElement('div'); em.className = 'em'; em.textContent = all.length ? 'Không thấy ai tên đó.' : 'Chưa có ai online. Bạn cứ Tạo phòng rồi gửi mã cho bạn bè nhé.'; box.appendChild(em); return; }
  L.forEach(function (q) {
    var row = document.createElement('div'); row.className = 'ob';
    var dot = document.createElement('i'), nm = document.createElement('b'), bt = document.createElement('button');
    nm.textContent = q.n; bt.type = 'button'; bt.textContent = 'Mời'; bt.disabled = BUSY;
    bt.addEventListener('click', function () { inviteUser(q.id); });
    row.append(dot, nm, bt); box.appendChild(row);
  });
}
function inviteUser(uid) {
  if (BUSY || ON || S) return;
  createRoom(uid);
}
function hideInv() { var b = $('ivb'); if (b) b.style.display = 'none'; IVR = ''; }
function chkInv() {
  if (ON || S || !FB.uid) { hideInv(); return; }
  var now = serverNow(), k, x;
  for (k in PR) {
    x = PR[k];
    if (k !== FB.uid && x && x.iu === FB.uid && x.ir && !DECL[x.ir] && typeof x.t === 'number' && now - x.t < ONLINE_FRESH) {
      var b = $('ivb');
      if (!b) { b = document.createElement('div'); b.id = 'ivb'; document.body.appendChild(b); }
      if (IVR !== x.ir) {
        IVR = x.ir; b.textContent = '';
        var t = document.createElement('div'); t.append('🔤 '); var nb = document.createElement('b'); nb.textContent = dispName(k, x['in'] || x.n); t.append(nb, ' mời bạn chơi nối từ!');
        var yes = document.createElement('button'), no = document.createElement('button'), room = x.ir;
        yes.type = no.type = 'button'; yes.textContent = 'Đồng ý'; no.textContent = 'Từ chối'; no.className = 'ghost';
        yes.addEventListener('click', function () { acceptInv(room); });
        no.addEventListener('click', function () { DECL[room] = true; hideInv(); });
        b.append(t, yes, no);
      }
      b.style.display = 'block'; return;
    }
  }
  hideInv();
}
async function acceptInv(code) {
  DECL[code] = true; hideInv();
  if (BUSY || ON || S) return;
  show('roomSetup'); setRoomErr('');
  await joinRoom(code);
}
function onlUi() { renderOL(); chkInv(); }
function presInit() {
  fbInit().then(function () {
    var r = FB.db.ref('live/on-nt'), me = r.child(FB.uid), conn = FB.db.ref('.info/connected');
    conn.on('value', function (q) { if (q.val() === true) { me.onDisconnect().remove(); me.set(presData()).catch(noop); } });
    PRES = function () { me.update(presData()).catch(noop); };
    setInterval(PRES, 5000);
    setInterval(onlUi, 3000);
    r.on('value', function (q) { PR = q.val() || {}; onlUi(); }, function () { PR = {}; onlUi(); });
  }).catch(noop);
}
var nickT = null;
$('nick').addEventListener('input', function () { clearTimeout(nickT); nickT = setTimeout(presNow, 500); });
$('osearch').addEventListener('input', function () { OSEARCH = this.value; renderOL(); });
$('startBot').addEventListener('click', function () { setTimeout(presNow, 0); });

// ===================================================== ĐIỀU HƯỚNG
$('goBot').addEventListener('click', function () { show('botSetup'); });
$('goRoom').addEventListener('click', function () { setRoomErr(''); show('roomSetup'); });
Array.prototype.forEach.call(document.querySelectorAll('[data-back]'), function (b) { b.addEventListener('click', function () { show('menu'); }); });
$('startBot').addEventListener('click', startBot);
$('createRoom').addEventListener('click', function () { createRoom(); });
$('joinRoom').addEventListener('click', function () { joinRoom(); });
$('joinCode').addEventListener('keydown', function (e) { if (e.key === 'Enter') joinRoom(); });
$('cancelRoom').addEventListener('click', function () { leaveOnline(); show('roomSetup'); });
$('copyCode').addEventListener('click', function () { if (ON) copyText(ON.code, 'Đã sao chép mã ' + ON.code + '.'); });
$('copyLink').addEventListener('click', function () { if (ON) copyText(location.href.split('#')[0] + '#' + ON.code, 'Đã sao chép liên kết vào phòng.'); });
// Bộ gõ tiếng Việt (ibus/fcitx trên Linux...): phím Enter dùng để chốt chữ đang gõ dở thì KHÔNG được gửi từ đi.
var composing = false, composeEndAt = 0;
$('ans').addEventListener('compositionstart', function () { composing = true; });
$('ans').addEventListener('compositionend', function () { composing = false; composeEndAt = Date.now(); });
$('ans').addEventListener('keydown', function (e) {
  if (e.key === 'Enter' && (e.isComposing || composing || e.keyCode === 229)) e.preventDefault();
});
$('form').addEventListener('submit', function (e) {
  e.preventDefault();
  if (composing || Date.now() - composeEndAt < 30) return;
  if (ON && !S) onlineSubmit(); else if (S && !ON) botSubmit();
});
$('hint').addEventListener('click', botHint);
$('giveup').addEventListener('click', function () { if (ON && !S) onlineEnd('lose', 'quit'); else botEnd('quit'); });
$('toMenu').addEventListener('click', function () {
  if (S) { clearInterval(S.timer); clearInterval(S.gtimer); S = null; }
  leaveOnline(); show('menu'); presNow();
});
// vào menu: mỗi chế độ dọn trạng thái của chế độ kia
$('goBot').addEventListener('click', function () { leaveOnline(); });
$('startBot').addEventListener('click', function () { /* S được tạo trong startBot */ });
$('createRoom').addEventListener('click', function () { if (S) { clearInterval(S.timer); clearInterval(S.gtimer); S = null; } });
$('joinRoom').addEventListener('click', function () { if (S) { clearInterval(S.timer); clearInterval(S.gtimer); S = null; } });

var tw = $('rulesWrap'), tb = $('rulesBtn');
tb.addEventListener('click', function (e) { e.stopPropagation(); var o = tw.classList.toggle('open'); tb.setAttribute('aria-expanded', o ? 'true' : 'false'); });
document.addEventListener('click', function () { tw.classList.remove('open'); tb.setAttribute('aria-expanded', 'false'); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { tw.classList.remove('open'); tb.setAttribute('aria-expanded', 'false'); } });

// ===================================================== NHẠC NỀN (tạo bằng Web Audio, không cần file âm thanh)
var MUSIC = { ctx: null, master: null, noise: null, on: true, timer: null, step: 0, next: 0, intense: false, armed: false };
try { MUSIC.on = localStorage.getItem('noitu-music') !== '0'; } catch (e) {}
var CHORDS = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]];
var ARP = [0, 1, 2, 3, 2, 1, 2, 3];
var MUSIC_VOL = 0.3;
function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function musicInit() {
  if (MUSIC.ctx) return true;
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  var c = new AC();
  MUSIC.ctx = c;
  MUSIC.master = c.createGain(); MUSIC.master.gain.value = 0;
  var comp = c.createDynamicsCompressor();
  MUSIC.master.connect(comp); comp.connect(c.destination);
  var len = Math.floor(c.sampleRate * 0.1), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  MUSIC.noise = buf;
  return true;
}
function env(g, t, peak, dur) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}
function pluck(midi, t, peak) {
  var c = MUSIC.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
  o.type = 'triangle'; o.frequency.value = hz(midi);
  f.type = 'lowpass'; f.frequency.value = 2400;
  env(g, t, peak, 0.45);
  o.connect(f); f.connect(g); g.connect(MUSIC.master);
  o.start(t); o.stop(t + 0.5);
}
function bass(midi, t) {
  var c = MUSIC.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = 'sine'; o.frequency.value = hz(midi);
  env(g, t, 0.5, 0.7);
  o.connect(g); g.connect(MUSIC.master);
  o.start(t); o.stop(t + 0.75);
}
function hat(t, peak) {
  var c = MUSIC.ctx, n = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
  n.buffer = MUSIC.noise; f.type = 'highpass'; f.frequency.value = 7000;
  env(g, t, peak, 0.06);
  n.connect(f); f.connect(g); g.connect(MUSIC.master);
  n.start(t); n.stop(t + 0.08);
}
function musicStep(step, t) {
  var ch = CHORDS[Math.floor(step / 16) % 4], s = step % 16;
  if (s % 2 === 0) pluck(ch[ARP[s / 2]], t, 0.2);
  if (s === 0 || s === 8) bass(ch[0] - 24, t);
  if (s === 4 || s === 12) hat(t, 0.05);
  else if (MUSIC.intense && s % 2 === 0) hat(t, 0.035);
  if (MUSIC.intense && s === 14) pluck(ch[3] + 12, t, 0.08);
}
function musicSchedule() {
  var m = MUSIC, c = m.ctx;
  if (!c) return;
  while (m.next < c.currentTime + 0.25) {
    musicStep(m.step, m.next);
    m.next += 60 / (m.intense ? 112 : 92) / 4;
    m.step = (m.step + 1) % 64;
  }
}
function musicStart() {
  if (!MUSIC.on || !musicInit()) return;
  var c = MUSIC.ctx;
  try { c.resume(); } catch (e) {}
  MUSIC.master.gain.cancelScheduledValues(c.currentTime);
  MUSIC.master.gain.setTargetAtTime(MUSIC_VOL, c.currentTime, 0.4);
  if (!MUSIC.timer) { MUSIC.next = c.currentTime + 0.1; MUSIC.step = 0; MUSIC.timer = setInterval(musicSchedule, 100); }
}
function musicStop() {
  var c = MUSIC.ctx;
  if (!c) return;
  MUSIC.master.gain.cancelScheduledValues(c.currentTime);
  MUSIC.master.gain.setTargetAtTime(0, c.currentTime, 0.15);
  clearInterval(MUSIC.timer); MUSIC.timer = null;
}
function musicIntense(v) { MUSIC.intense = !!v; }
function musicSync() { var b = $('musicBtn'); b.setAttribute('aria-pressed', MUSIC.on ? 'true' : 'false'); }
$('musicBtn').addEventListener('click', function () {
  MUSIC.on = !MUSIC.on;
  try { localStorage.setItem('noitu-music', MUSIC.on ? '1' : '0'); } catch (e) {}
  musicSync();
  if (MUSIC.on) musicStart(); else musicStop();
});
function onGesture(e) {
  if (MUSIC.armed || (e.target && e.target.closest && e.target.closest('#musicBtn'))) return;
  MUSIC.armed = true; musicStart();
}
document.addEventListener('pointerdown', onGesture);
document.addEventListener('keydown', onGesture);
document.addEventListener('visibilitychange', function () {
  var c = MUSIC.ctx; if (!c) return;
  if (document.hidden) { try { c.suspend(); } catch (e) {} } else if (MUSIC.on) { try { c.resume(); } catch (e) {} }
});
musicSync();

try { $('nick').value = localStorage.getItem('noitu-nick') || ''; } catch (e) {}
presInit();
var hash = (location.hash || '').replace('#', '').toUpperCase();
if (/^[A-Z0-9]{5}$/.test(hash)) { $('joinCode').value = hash; show('roomSetup'); } else { show('menu'); }
})();
