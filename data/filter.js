/* Danh sách từ ngữ không phù hợp (bạo lực, khiêu dâm, thô tục). Hàm kiểm tra nằm trong app.js. */
window.NOITU = window.NOITU || {};
(function () {
// ===== Bộ lọc từ ngữ không phù hợp: bạo lực, khiêu dâm, kém văn hóa, thô tục =====
var BAD_SYL = new Set(['lồn', 'cặc', 'buồi', 'địt', 'đụ', 'đéo', 'đĩ', 'cứt', 'dâm', 'giết', 'chém', 'hiếp', 'ngu', 'khốn',
  'điếm', 'nứng', 'ỉa', 'đái', 'dái', 'đít', 'đần', 'đểu']);
var BAD_PHRASES = ['bạo lực', 'giết người', 'ám sát', 'tự sát', 'tự tử', 'thảm sát', 'đồ sát', 'tra tấn', 'khủng bố', 'đâm chém', 'hành hung', 'bắn giết',
  'chó chết', 'súc vật', 'đồ chó', 'óc chó', 'mất dạy', 'vô học', 'thằng chó', 'khiêu dâm', 'làm tình', 'ấu dâm', 'khỏa thân', 'lõa thể', 'mại dâm', 'tình dục', 'hiếp dâm', 'dâm ô',
  // --- Bổ sung v1.40 khi mở rộng từ điển (từ điển lớn có nhiều từ nhạy cảm) ---
  'nhục dục', 'dục tình', 'tính dục', 'sinh dục', 'động dục', 'kích dục', 'hứng dục', 'lãnh dục', 'sắc dục', 'lửa dục', 'tham dục', 'nhục cảm',
  'giao cấu', 'giao hợp', 'dương vật', 'tinh dịch', 'tinh trùng', 'thụ tinh', 'kinh nguyệt', 'sinh thực', 'đồi trụy', 'trụy lạc', 'thác loạn',
  'hoang đàng', 'lăng loàn', 'khỏa tử', 'lõa lồ', 'cưỡng bức', 'cưỡng gian', 'cưỡng hôn', 'gian phu', 'gian phụ', 'gian tình', 'thông gian',
  'chơi gái', 'ghẹo gái', 'dắt gái', 'dát gái', 'mò gái', 'gái nhảy', 'gái sề', 'làm gái', 'mê gái', 'gái trinh', 'gái tân', 'đuổi gái', 'trai lơ',
  'nịt vú', 'ở vú', 'vú bầu', 'vú mướp', 'vú vê', 'vú đá', 'cuốc bướm', 'yên bướm', 'giấc bướm', 'chổng mông', 'thịt mông', 'hở ngực', 'bú dích', 'bú dù',
  'chó đẻ', 'chó má', 'chó đểu', 'chó cái', 'chó dái', 'chó đái', 'máu chó', 'mõm chó', 'răng chó', 'dê xồm', 'dê già', 'dê cụ', 'lão dê', 'máu dê',
  'khỉ gió', 'khỉ độc', 'trò khỉ', 'sọ khỉ', 'lợn dái', 'chết tiệt', 'chết toi', 'chết cha', 'chán chết',
  'chết chém', 'chết đâm', 'chết thiêu', 'đâm chết', 'bóp chết', 'đâm thủng', 'đâm họng', 'đâm hông', 'máy chém', 'phanh thây', 'phơi thây', 'phanh xác', 'xé xác', 'mổ xác', 'thiêu xác',
  'sát nhân', 'sát thủ', 'sát hại', 'sát sinh', 'sát thương', 'tàn sát', 'hạ sát', 'mưu sát', 'hiếu sát', 'lạm sát', 'ngộ sát', 'cố sát', 'sát phạt', 'sát khí', 'sát địch', 'la sát', 'mạt sát', 'sinh sát', 'xung sát',
  'xử bắn', 'bắn tỉa', 'bắn mìn', 'bắn phá', 'hành quyết', 'tử hình', 'xử tử', 'tự thiêu', 'tự vẫn', 'bức tử',
  'ma túy', 'cần sa', 'thuốc phiện', 'nghiện hút', 'nghiện ngập', 'con nghiện', 'cờ bạc',
  'súc sinh', 'cục súc', 'mục súc', 'lục súc', 'súc mục', 'ranh con', 'con ranh', 'nhãi ranh', 'trẻ ranh', 'mẹ ranh', 'nghịch ranh', 'lưu manh', 'đồ ngốc', 'lão ngốc', 'điên khùng'];
var BAD_ASCII = new Set(['dm', 'dmm', 'dcm', 'dcmm', 'vcl', 'vkl', 'vl', 'cl', 'cc', 'clgt', 'dkm', 'dit', 'cac', 'buoi', 'fuck', 'shit', 'sex', 'xxx', 'porn', 'pussy', 'dick', 'bitch']);

window.NOITU.BAD_SYL = BAD_SYL;
window.NOITU.BAD_PHRASES = BAD_PHRASES;
window.NOITU.BAD_ASCII = BAD_ASCII;
})();
