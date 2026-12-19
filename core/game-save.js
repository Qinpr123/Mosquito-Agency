/* Keep legacy saves in the mode that was active before the two profiles split. */
window.gameSave = (() => {
  const key = 'mosq.demo3.testAll';
  const owner = 'mosq.demo3.legacyMode';
  let mode = '1', prefix = '';
  try {
    // ?test 仅供选关页/关卡设计直达：走独立命名空间，不读写正式存档
    const forced = new URLSearchParams(location.search).has('test');
    if (forced) {
      mode = '1';
      prefix = 'profile.preview.';
    } else {
      mode = localStorage.getItem(key) === '0' ? '0' : '1';
      if (localStorage.getItem(owner) === null) localStorage.setItem(owner, mode);
      if (localStorage.getItem(owner) !== mode) prefix = 'profile.' + mode + '.';
    }
  } catch {}
  return {
    test: mode === '1',
    getItem: k => localStorage.getItem(prefix + k),
    setItem: (k,v) => localStorage.setItem(prefix + k,v),
    switchMode(test) {
      if (test === this.test) return;
      try { localStorage.setItem(key, test ? '1' : '0'); }
      catch { alert('请允许浏览器保存本地数据后再切换模式。'); return; }
      const url = new URL(location.href);
      url.searchParams.set('skipIntro','');
      location.replace(url.href);
    }
  };
})();
