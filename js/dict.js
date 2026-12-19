/* Lõi từ điển: nạp dữ liệu, kiểm tra từ, chọn từ cho máy. Không đụng tới giao diện. */
(function () {
'use strict';
var D = window.NOITU;
var RAW = D.RAW, RAW_FULL = D.RAW_FULL || '', MEANINGS = D.MEANINGS || '';
var BAD_SYL = D.BAD_SYL, BAD_PHRASES = D.BAD_PHRASES, BAD_ASCII = D.BAD_ASCII;

var norm = function (s) { return String(s).normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim(); };
var first = function (w) { return w.split(' ')[0]; };
var last = function (w) { return w.split(' ')[1]; };
var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };

function inappropriate(text) {
  var t = norm(text), syl = t.split(' ');
  if (syl.some(function (s) { return BAD_SYL.has(s); })) return true;
  var padded = ' ' + t + ' ';
  if (BAD_PHRASES.some(function (p) { return padded.indexOf(' ' + p + ' ') >= 0; })) return true;
  var leet = t.replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/@/g, 'a').split(' ');
  return leet.some(function (s) { return /^[a-z0-9]+$/.test(s) && BAD_ASCII.has(s); });
}

function load(raw, set, by) {
  raw.split('\n').forEach(function (line) {
    var p = line.split('|');
    if (p.length < 2) return;
    var f = norm(p[0]);
    p[1].trim().split(' ').forEach(function (s) {
      var w = f + ' ' + norm(s);
      if (set.has(w) || inappropriate(w)) return;
      set.add(w);
      if (!by.has(f)) by.set(f, []);
      by.get(f).push(w);
    });
  });
}
var byFirst = new Map(), dict = new Set(); load(RAW, dict, byFirst);
var fullBy = new Map(), full = new Set(); load(RAW_FULL, full, fullBy);

// Kho có giải nghĩa: mỗi dòng "từ<TAB>nghĩa[<TAB>1 nếu thông dụng]"
var mean = new Map(), meanBy = new Map(), common = new Set(), commonList = [];
MEANINGS.split('\n').forEach(function (line) {
  var c = line.split('\t');
  if (c.length < 2) return;
  var w = norm(c[0]), m = c[1].trim();
  if (!m || mean.has(w) || inappropriate(w)) return;
  mean.set(w, m);
  if (c[2] === '1') { common.add(w); commonList.push(w); }
  var f = first(w);
  if (!meanBy.has(f)) meanBy.set(f, []);
  meanBy.get(f).push(w);
});

function isWord(w) { return mean.has(w) || dict.has(w) || full.has(w); }
function unusedFrom(syl, used) {
  var srcs = [meanBy, byFirst, fullBy];
  for (var i = 0; i < srcs.length; i++) {
    var pool = (srcs[i].get(syl) || []).filter(function (w) { return !used.has(w); });
    if (pool.length) return pool;
  }
  return [];
}
function followCount(w, used) { return unusedFrom(last(w), used).filter(function (x) { return x !== w; }).length; }
function pickStarter() {
  var none = new Set(), w, i;
  for (i = 0; i < 400; i++) { w = pick(commonList); if (followCount(w, none) >= 3) return w; }
  return pick(Array.from(dict));
}
// Số ngẫu nhiên có hạt giống (để mọi người cùng chơi một đề trong ngày)
function seeded(seed) {
  var h = 1779033703 ^ seed.length;
  for (var i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
function seededWord(seed, minFollow) {
  var r = seeded(seed), none = new Set(), w, i;
  for (i = 0; i < 300; i++) { w = commonList[Math.floor(r() * commonList.length)]; if (followCount(w, none) >= (minFollow || 3)) return w; }
  return commonList[0];
}
// '' nếu hợp lệ, 'BAD' nếu không phù hợp, hoặc câu báo lỗi
function check(w, need, used) {
  if (!/^\p{L}+ \p{L}+$/u.test(w)) return 'Hãy nhập từ gồm đúng hai tiếng, cách nhau một dấu cách.';
  if (inappropriate(w)) return 'BAD';
  if (need && first(w) !== need) return 'Từ phải bắt đầu bằng “' + need + '”.';
  if (used.has(w)) return 'Từ này đã dùng rồi, chọn từ khác nhé.';
  if (!isWord(w)) return 'Chưa thấy từ này trong từ điển. Thử từ khác nhé.';
  return '';
}

D.core = {
  norm: norm, first: first, last: last, pick: pick, inappropriate: inappropriate,
  mean: mean, common: common, commonList: commonList, isWord: isWord, unusedFrom: unusedFrom,
  followCount: followCount, pickStarter: pickStarter, seeded: seeded, seededWord: seededWord, check: check
};
})();
