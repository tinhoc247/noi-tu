#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Sinh data/meanings.js (từ hai tiếng + nghĩa ngắn) từ @vntk/dictionary (MIT, data/dictionary.json + Viet39K.txt).
Chạy:  python3 tools/build_meanings.py <thư mục chứa dictionary.json & Viet39K.txt>"""
import json, re, sys, os

SRC = sys.argv[1] if len(sys.argv) > 1 else '.'
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'meanings.js')
FILTER = os.path.join(HERE, '..', 'data', 'filter.js')

# ---- bộ lọc: dùng lại danh sách của game + thêm từ khoá nhạy cảm trong phần giải nghĩa ----
ft = open(FILTER, encoding='utf-8').read()
def jsset(name):
    m = re.search(r'var %s = new Set\(\[(.*?)\]\)' % name, ft, re.S); return set(re.findall(r"'([^']+)'", m.group(1)))
BAD_SYL = jsset('BAD_SYL'); BAD_ASCII = jsset('BAD_ASCII')
BAD_PHRASES = re.findall(r"'([^']+)'", re.search(r'var BAD_PHRASES = \[(.*?)\];', ft, re.S).group(1))
DEF_BAD = ['tình dục', 'giao hợp', 'giao cấu', 'sinh dục', 'xác thịt', 'thủ dâm', 'khiêu dâm', 'dâm', 'âm hộ', 'âm đạo', 'dương vật',
           'tinh trùng', 'tinh dịch', 'kinh nguyệt', 'ngoại tình', 'gái điếm', 'mại dâm', 'lăng loàn', 'trụy lạc', 'hiếp', 'cưỡng',
           'giết', 'sát hại', 'tàn sát', 'tự sát', 'tự tử', 'tử thi', 'ma túy', 'ma tuý', 'thuốc phiện', 'cần sa', 'heroin', 'cocain',
           'rượu', 'bia ', 'thuốc lá', 'cờ bạc', 'đánh bạc', 'cá độ', 'mê tín',
           'chửi', 'rủa', 'mắng', 'tục tĩu', 'thô tục', 'tiếng tục', 'phóng đãng', 'buông thả', 'trác táng', 'đồi bại', 'khinh bỉ', 'xúc phạm',
           'ỉa', 'đái', 'nước tiểu', 'đại tiện', 'tiểu tiện', 'phân ', 'rắm', 'mửa']

def bad_text(t):
    t = t.lower(); syl = re.findall(r'[^\W\d_]+', t)
    if any(s in BAD_SYL for s in syl): return True
    p = ' ' + ' '.join(syl) + ' '
    if any((' ' + x + ' ') in p for x in BAD_PHRASES): return True
    return False
def bad_def(t):
    t = t.lower()
    return bad_text(t) or any(x in t for x in DEF_BAD)

d = json.load(open(os.path.join(SRC, 'dictionary.json'), encoding='utf-8'))
common = set(l.strip().lower() for l in open(os.path.join(SRC, 'Viet39K.txt'), encoding='utf-8'))
core = set(l.strip().lower() for l in open(os.path.join(SRC, 'Viet11K.txt'), encoding='utf-8'))   # từ thông dụng: máy ưu tiên chọn
TWO = re.compile(r'^[^\W\d_]+ [^\W\d_]+$')
XREF = re.compile(r'^(như|xem|cũng nói|cũng viết|cách viết khác của|viết tắt của|dạng .* của)\s+(.+)$')

def clean(df):
    df = re.sub(r'\[[^\]]*\]', '', df)            # bỏ chú thích [ ... ]
    df = re.sub(r'\([^)]*\)', '', df)             # bỏ ngoặc đơn
    df = re.split(r';|\.\s', df)[0]               # lấy ý đầu tiên
    df = re.sub(r"''", '"', df); df = re.sub(r'\s+([,.])', r'\1', df); df = re.sub(r'\s+', ' ', df).strip(' ,.:-')
    return df
STOP = {'phải','và','hoặc','của','để','cho','nhằm','mà','thì','là','có','được','bị','rất','như','với','trong','ở','về','từ','một','những','các','khi','nếu','do','bởi','vì','nên','đã','sẽ','đang','cùng','theo','tới','đến','bằng'}
def shorten(df, n=66):
    if len(df) <= n: return df
    best = 0
    for m in re.finditer(r', | để | nhằm | hoặc | và | mà ', df):
        if 24 <= m.start() <= n: best = max(best, m.start())      # cắt ở ranh giới vế câu
    if best: return df[:best].rstrip(' ,;:')
    words = df[:n].rsplit(' ', 1)[0].split(' ')
    while words and words[-1].lower() in STOP: words.pop()
    return ' '.join(words).rstrip(' ,;:') + '…'

def first_def(w, depth=0):
    e = d.get(w)
    if not e: return None
    for s in e:
        df = clean(s.get('definition', ''))
        if not df: continue
        m = XREF.match(df)
        if m:
            if depth >= 2: continue
            tgt = m.group(2).strip().lower()
            r = first_def(tgt, depth + 1) if TWO.match(tgt) or tgt in d else None
            if r: return r
            continue
        return df
    return None

# từ bổ sung tay (từ thường gặp mà nguồn thiếu)
EXTRA = {
    'than thân': 'tự kể lể, than thở về số phận không may của mình',
}

rows = {}
for w in d:
    w = w.lower()
    if not TWO.match(w) or w not in common: continue
    if bad_text(w) or bad_def(w): continue
    df = first_def(w)
    if not df or len(df) < 6 or bad_def(df): continue
    rows[w] = shorten(df)
for k, v in EXTRA.items(): rows[k] = v

lines = [k + '\t' + rows[k] + ('\t1' if k in core else '') for k in sorted(rows)]
body = '\n'.join(lines)
js = ('/* Nghĩa ngắn của từ hai tiếng (nguồn: @vntk/dictionary, giấy phép MIT). Mỗi dòng: từ<TAB>nghĩa[<TAB>1 nếu là từ thông dụng].\n'
      '   Máy chỉ chọn từ có trong danh sách này, để người chơi biết đó là từ thật. Sinh bằng tools/build_meanings.py */\n'
      'window.NOITU = window.NOITU || {};\nwindow.NOITU.MEANINGS = ' + json.dumps(body, ensure_ascii=False) + ';\n')
open(OUT, 'w', encoding='utf-8').write(js)
print('words:', len(rows), 'size KB:', round(len(js.encode('utf-8')) / 1024))
