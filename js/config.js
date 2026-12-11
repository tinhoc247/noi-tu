/* Cấu hình Firebase + ký tự dùng để sinh mã phòng. Sửa ở đây khi đổi dự án Firebase. */
window.NOITU = window.NOITU || {};
(function () {
// ===== Firebase: dùng chung dự án với game cờ vua. Mỗi người chỉ ghi vào live/nt-{mã}/{uid} của mình. =====
var FIREBASE_CONFIG = {
  apiKey: 'AIzaSyD3hT273CawvQGlKMSHNbvhKzlqh9V_F2k',
  authDomain: 'minigame-70bef.firebaseapp.com',
  databaseURL: 'https://minigame-70bef-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'minigame-70bef',
  storageBucket: 'minigame-70bef.firebasestorage.app',
  messagingSenderId: '854059498552',
  appId: '1:854059498552:web:84a9acbaec675f80b2bacd'
};
var CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

window.NOITU.FIREBASE_CONFIG = FIREBASE_CONFIG;
window.NOITU.CODE_CHARS = CODE_CHARS;
})();
