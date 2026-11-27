// 使用项目自带的完整 Noto Sans SC 字体，避免子集缺字造成字形混排。
(function () {
  const style = document.createElement('style');
  style.textContent = `@font-face {
    font-family: 'GameCN';
    src: url('assets/fonts/noto900.ttf') format('truetype');
    font-weight: 100 900;
    font-display: swap;
  }`;
  document.head.appendChild(style);
})();
