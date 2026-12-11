/* Danh sách từ ngữ không phù hợp (bạo lực, khiêu dâm, thô tục). Hàm kiểm tra nằm trong app.js. */
window.NOITU = window.NOITU || {};
(function () {
// ===== Bộ lọc từ ngữ không phù hợp: bạo lực, khiêu dâm, kém văn hóa, thô tục =====
var BAD_SYL = new Set(['lồn', 'cặc', 'buồi', 'địt', 'đụ', 'đéo', 'đĩ', 'cứt', 'dâm', 'giết', 'chém', 'hiếp', 'ngu', 'khốn']);
var BAD_PHRASES = ['bạo lực', 'giết người', 'ám sát', 'tự sát', 'tự tử', 'thảm sát', 'đồ sát', 'tra tấn', 'khủng bố', 'đâm chém', 'hành hung', 'bắn giết',
  'chó chết', 'súc vật', 'đồ chó', 'óc chó', 'mất dạy', 'vô học', 'thằng chó', 'khiêu dâm', 'làm tình', 'ấu dâm', 'khỏa thân', 'lõa thể', 'mại dâm', 'tình dục', 'hiếp dâm', 'dâm ô'];
var BAD_ASCII = new Set(['dm', 'dmm', 'dcm', 'dcmm', 'vcl', 'vkl', 'vl', 'cl', 'cc', 'clgt', 'dkm', 'dit', 'cac', 'buoi', 'fuck', 'shit', 'sex', 'xxx', 'porn', 'pussy', 'dick', 'bitch']);

window.NOITU.BAD_SYL = BAD_SYL;
window.NOITU.BAD_PHRASES = BAD_PHRASES;
window.NOITU.BAD_ASCII = BAD_ASCII;
})();
