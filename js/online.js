/* Chơi 2 người qua mã phòng (Firebase Realtime Database) + danh sách người đang online và lời mời.
   Giao thức dữ liệu giữ nguyên bản cũ: live/nt-{mã}/{uid} và live/on-nt/{uid}. */
(function () {
'use strict';
var D = window.NOITU, C = D.core, ST = D.store, AU = D.audio, FX = D.fx, UI = D.ui, $ = UI.$;
var FIREBASE_CONFIG = D.FIREBASE_CONFIG, CODE_CHARS = D.CODE_CHARS;
var norm = C.norm, last = C.last, inappropriate = C.inappropriate;

var FB = { db: null, uid: null, offset: 0, initP: null };
var ON = null;
var SV = function () { return firebase.database.ServerValue.TIMESTAMP; };
function noop() {}
function busyElse() { return D.modes.busy(); }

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
  ON = null; D.active = null;
  presNow();
}
var BUSY = false;
function busy(b) { BUSY = b; $('createRoom').disabled = b; $('joinRoom').disabled = b; renderOL(); }

async function createRoom(inviteUid) {
  busy(true); setRoomErr('');
  var name = myName(), tl = +$('tlSel').value, free = false, gt = +$('gtSel').value;
  try {
    await fbInit();
    for (var attempt = 0; attempt < 3; attempt++) {
      var code = genCode(), ch = await fbChannel(code);
      if (ch.peers().length) { ch.leave(); continue; }
      var st = C.pickStarter();
      ON = { ch: ch, code: code, role: 'host', name: name, words: [], started: false, over: false, strikes: 0, unsub: [], used: new Set([st]), chain: [st], tl: tl, free: free, gt: gt };
      await ch.presence({ rg: code, role: 'host', nm: name, tl: tl, fr: free ? 1 : 0, gt: gt, st: st, w: '', ts: SV() });
      ON.unsub.push(ch.onPeers(onlineSync));
      $('roomCode').textContent = code; $('waitMsg').textContent = 'Đang chờ bạn bè vào phòng…';
      if (inviteUid) { var ip = PR[inviteUid]; $('waitMsg').textContent = 'Đã gửi lời mời' + (ip ? ' cho ' + dispName(inviteUid, ip.n) : '') + '. Đang chờ họ vào phòng…'; setInv(inviteUid, code); }
      presNow();
      UI.show('waiting'); busy(false);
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
    var c = ON.code; leaveOnline(); UI.show('roomSetup'); setRoomErr('Phòng ' + c + ' đã đủ 2 người chơi.'); return;
  }
  if (!host || !guest) {
    if (!ON.started) {
      if (!host) { leaveOnline(); UI.show('roomSetup'); setRoomErr('Chủ phòng đã thoát.'); }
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
    ON.started = true; ON.tl = +hp.tl || 10; ON.free = !!hp.fr; ON.gt = +hp.gt || 0;
    UI.beginPlay({ avatar: '🆚', hideScore: true, vs: true, gclock: !!ON.gt });
    ON.shown = 0; ON.timer = setInterval(onlineTick, 200);
    D.active = { submit: onlineSubmit, quit: onlineQuit };
    AU.play('power');
  }
  var hw = (hp.w || '').split('|').filter(Boolean), gw = (gp.w || '').split('|').filter(Boolean);
  var chain = [hp.st], used = new Set(chain), hi = 0, gi = 0, bad = null, guestTurn;
  for (;;) {
    guestTurn = (chain.length - 1) % 2 === 0;
    var list = guestTurn ? gw : hw, idx = guestTurn ? gi : hi;
    if (idx >= list.length) break;
    var w = norm(list[idx]);
    if (C.check(w, last(chain[chain.length - 1]), used)) { bad = guestTurn ? 'guest' : 'host'; break; }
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
function byOf(i) { return i === 0 ? 'bot' : (((i - 1) % 2 === 0) === (ON.role === 'guest') ? 'you' : 'bot'); }
function onlineRender() {
  var ch = ON.chain, n = ch.length, lastW = ch[n - 1];
  var mine = ON.turnRole === ON.role;
  if (ON.shown !== n) {
    UI.chainReset(); ch.forEach(function (w, i) { UI.chainAdd(w, byOf(i)); });
    if (ON.shown > 0) AU.play(mine ? 'bot' : 'ok', 1);
    ON.shown = n;
  }
  var lastBy = n === 1 ? null : (((n - 2) % 2 === 0) ? 'guest' : 'host');
  UI.renderWord(lastW, n === 1 ? 'Từ mở đầu' : (lastBy === ON.role ? 'Bạn vừa nối' : ON.oppName + ' vừa nối'));
  $('stage').classList.toggle('my-turn', mine);
  $('vsMe').textContent = ''; $('vsOpp').textContent = '';
  var b1 = document.createElement('b'); b1.textContent = ON.name; $('vsMe').append(b1, ' (bạn): ' + ON.myWords + ' từ');
  var b2 = document.createElement('b'); b2.textContent = ON.oppName; $('vsOpp').append(b2, ': ' + ON.oppWords + ' từ');
  $('vs').className = 'vs ' + (mine ? 'me' : 'opp');
  $('ans').disabled = !mine || !!ON.timeUp; $('send').disabled = !mine || !!ON.timeUp;
  $('ans').placeholder = mine ? 'gõ tiếng tiếp theo…' : 'Chờ ' + ON.oppName + ' nối…';
  if (ON.msgFor !== n) { UI.setMsg(''); ON.msgFor = n; }
  if (mine && document.activeElement !== $('ans')) $('ans').focus();
  onlineTick();
}
function onlineTick() {
  if (!ON || ON.over || !ON.started || !ON.turnStart) return;
  if (ON.gameEnd) {
    var gl = ON.gameEnd - serverNow();
    UI.setGameClock(gl, ON.gt * 1000);
    if (gl <= 0) { ON.timeUp = true; $('ans').disabled = true; $('send').disabled = true; if (gl < -2000) onlineEnd('time'); return; }
  }
  var total = ON.tl * 1000, left = total - (serverNow() - ON.turnStart);
  UI.setRing(left / total, Math.ceil(Math.max(0, left) / 1000));
  var mine = ON.turnRole === ON.role;
  if (mine && left <= 0) onlineEnd('lose', 'timeout');
  else if (!mine && left < -6000) onlineEnd('win', 'opp-timeout');
}
function onlineSubmit() {
  if (!ON || ON.over || ON.timeUp || ON.turnRole !== ON.role) return;
  var need = last(ON.chain[ON.chain.length - 1]), w = UI.readAnswer(need); if (!w) return;
  var err = C.check(w, need, ON.used);
  if (err === 'BAD') {
    ON.strikes++; $('ans').value = '';
    UI.setMsg(ON.strikes >= 3 ? 'Bạn đã vi phạm 3 lần.' : 'Từ này không phù hợp, hãy chọn từ khác. Cảnh báo ' + ON.strikes + '/3.', true); UI.shake();
    if (ON.strikes >= 3) onlineEnd('lose', 'violation');
    return;
  }
  if (err) { UI.setMsg(err, true); UI.shake(); return; }
  ON.words.push(w); $('ans').value = ''; UI.setMsg('');
  AU.play('ok', 1); FX.pop('+1', $('current'), '');
  ON.ch.presence({ w: ON.words.join('|'), ts: SV() }).catch(function (e) { UI.setMsg(fbErrText(e), true); });
}
var quitArm = 0;
function onlineQuit() {
  if (!ON || ON.over) return;
  if (Date.now() < quitArm) { onlineEnd('lose', 'quit'); return; }
  quitArm = Date.now() + 2500; FX.toast('Bấm ✕ lần nữa để rời ván (tính là thua).', 2400);
}
function onlineEnd(result, reason) {
  if (!ON || ON.over) return;
  ON.over = true; clearInterval(ON.timer); clearTimeout(ON.goneT); UI.clearDanger(); D.active = null;
  var oppName = ON.oppName || 'Đối thủ', ch = ON.ch, lw = ON.chain[ON.chain.length - 1];
  var my = ON.myWords || 0, op = ON.oppWords || 0;
  if (result === 'time') { reason = 'time'; result = my > op ? 'win' : my < op ? 'lose' : 'draw'; }
  if (result === 'lose' && reason !== 'time') { try { ch.presence({ end: reason }).catch(noop); } catch (e) {} }
  var T;
  if (result === 'lose') {
    T = { timeout: ['Bạn thua', 'Bạn không kịp nối từ sau “' + lw + '”.'], quit: ['Bạn đã rời ván', 'Ván chơi tính là bạn thua.'], violation: ['Bạn thua', 'Bạn đã dùng từ ngữ không phù hợp 3 lần. Hãy dùng từ ngữ lịch sự, văn minh.'] }[reason];
  } else {
    T = { timeout: ['Bạn thắng!', oppName + ' không kịp nối từ sau “' + lw + '”.'], 'opp-timeout': ['Bạn thắng!', oppName + ' không phản hồi kịp thời gian.'],
      quit: ['Bạn thắng!', oppName + ' đã rời ván.'], gone: ['Bạn thắng!', oppName + ' đã thoát khỏi phòng.'],
      violation: ['Bạn thắng!', oppName + ' đã dùng từ ngữ không phù hợp nên bị xử thua.'], invalid: ['Bạn thắng!', 'Đối thủ gửi từ không hợp lệ nên bị xử thua.'] }[reason];
  }
  if (reason === 'time') T = [result === 'win' ? 'Bạn thắng!' : result === 'lose' ? 'Bạn thua' : 'Hòa', 'Hết thời gian ván. Bạn nối ' + my + ' từ, ' + oppName + ' nối ' + op + ' từ.'];
  if (!T) T = [result === 'win' ? 'Bạn thắng!' : 'Bạn thua', 'Chuỗi dừng ở “' + lw + '”.'];
  $('ans').disabled = true; $('send').disabled = true;
  var win = result === 'win';
  ST.endGame('online', 0);
  var added = ST.addWords(ON.chain.filter(function (w) { return C.mean.has(w); }));
  var before = ST.rankOf(ST.S.xp), gain = 10 + my * 3 + (win ? 25 : 0), r = ST.addXP(gain);
  var badges = ST.evaluate({ mode: 'online', combo: 0, rare: 0, flash: 0, trap: 0, win: win });
  var n = ON.chain.length;
  UI.showOver({
    title: T[0], text: T[1], win: win, stats: [[my, 'từ bạn nối'], [op, 'từ của ' + oppName], [n, 'từ cả chuỗi']],
    rank: { before: before, after: r.rank, gain: gain, levelUp: r.levelUp, beforePct: before.pct }, badges: badges, words: added,
    share: win ? 'Nối từ 🆚 Mình vừa thắng ' + oppName + ' (' + my + '–' + op + ' từ). Vào đấu với mình đi! ' + location.href.split('#')[0] : null
  });
  setTimeout(function () { if (ON && ON.over) leaveOnline(); }, 4000);
}
function copyText(t, okMsg) {
  var done = function () { $('waitMsg').textContent = okMsg; };
  var fail = function () { $('waitMsg').textContent = 'Không sao chép tự động được. Hãy tự chép: ' + t; };
  try { navigator.clipboard.writeText(t).then(done, fail); } catch (e) { fail(); }
}

// ===================================================== NGƯỜI CHƠI ĐANG ONLINE + LỜI MỜI
var PR = {}, PI = null, DECL = {}, PRES = null, IVR = '', OSEARCH = '', ONLINE_FRESH = 15000;
function presNow() { if (PRES) PRES(); }
function presData() {
  if (!ON || ON.started) PI = null;
  return { t: SV(), n: myName(), s: (ON || D.modes.busy()) ? 1 : 0, iu: PI ? PI.u : null, ir: PI ? PI.r : null, 'in': PI ? myName() : null };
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
  if (BUSY || ON || D.modes.busy()) return;
  createRoom(uid);
}
function hideInv() { var b = $('ivb'); if (b) b.style.display = 'none'; IVR = ''; }
function chkInv() {
  if (ON || D.modes.busy() || !FB.uid) { hideInv(); return; }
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
      b.style.display = 'block'; AU.play('badge'); return;
    }
  }
  hideInv();
}
async function acceptInv(code) {
  DECL[code] = true; hideInv();
  if (BUSY || ON || D.modes.busy()) return;
  UI.show('roomSetup'); setRoomErr('');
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

// ----- nối sự kiện giao diện của màn chơi 2 người
var nickT = null;
$('nick').addEventListener('input', function () { clearTimeout(nickT); nickT = setTimeout(presNow, 500); });
$('osearch').addEventListener('input', function () { OSEARCH = this.value; renderOL(); });
$('createRoom').addEventListener('click', function () { D.modes.stopAll(); createRoom(); });
$('joinRoom').addEventListener('click', function () { D.modes.stopAll(); joinRoom(); });
$('joinCode').addEventListener('keydown', function (e) { if (e.key === 'Enter') joinRoom(); });
$('cancelRoom').addEventListener('click', function () { leaveOnline(); UI.show('roomSetup'); });
$('copyCode').addEventListener('click', function () { if (ON) copyText(ON.code, 'Đã sao chép mã ' + ON.code + '.'); });
$('copyLink').addEventListener('click', function () { if (ON) copyText(location.href.split('#')[0] + '#' + ON.code, 'Đã sao chép liên kết vào phòng.'); });

D.online = {
  leave: leaveOnline, presNow: presNow, active: function () { return !!ON; },
  openRoom: function () { setRoomErr(''); try { $('nick').value = $('nick').value || localStorage.getItem('noitu-nick') || ''; } catch (e) {} UI.show('roomSetup'); },
  prefill: function (code) { $('joinCode').value = code; },
  init: function () { try { $('nick').value = localStorage.getItem('noitu-nick') || ''; } catch (e) {} presInit(); }
};
})();
