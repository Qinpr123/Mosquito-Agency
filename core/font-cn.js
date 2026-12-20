// 使用项目自带的完整 Noto Sans SC 字体，避免子集缺字造成字形混排。
(function () {
  const style = document.createElement('style');
  const src = (window.FONT_CN_DATA) || 'assets/fonts/noto900.woff2';
  style.textContent = `@font-face {
    font-family: 'GameCN';
    src: url('${src}') format('woff2');
    font-weight: 100 900;
    font-display: swap;
  }`;
  document.head.appendChild(style);
})();
