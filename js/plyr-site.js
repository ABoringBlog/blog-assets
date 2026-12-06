(() => {
  const iconUrl = document.currentScript?.dataset.iconUrl;
  const shared = ['play', 'progress', 'current-time', 'duration', 'mute', 'volume'];
  const players = document.querySelectorAll('[data-blog-plyr], #dream-single-post-content audio, #dream-single-post-content video');
  for (const media of players) {
    media.removeAttribute('autoplay');
    media.controls = true;
    if (!iconUrl || typeof window.Plyr !== 'function') continue;
    for (const source of media.querySelectorAll('source[type="audio/mp3"]')) source.type = 'audio/mpeg';
    const video = media.tagName === 'VIDEO';
    const controls = video ? ['play-large', ...shared, 'captions', 'settings', 'pip', 'fullscreen'] : [...shared, 'settings'];
    try {
      new window.Plyr(media, {
        controls, iconUrl, autoplay: false, blankVideo: 'data:video/mp4,',
        settings: video ? ['captions', 'speed'] : ['speed'],
        captions: {active: false, language: 'auto', update: true},
        storage: {enabled: false}, keyboard: {focused: true, global: false},
        i18n: document.documentElement.lang.startsWith('zh') ? {
          play: '播放', pause: '暂停', restart: '重新播放', seek: '进度', currentTime: '已播放', duration: '时长',
          mute: '静音', unmute: '取消静音', volume: '音量', settings: '设置', speed: '速度', normal: '正常',
          captions: '字幕', enabled: '开启', disabled: '关闭', enterFullscreen: '全屏', exitFullscreen: '退出全屏',
          pip: '画中画', menuBack: '返回'
        } : {}
      });
    } catch {
      media.controls = true;
    }
  }
})();
