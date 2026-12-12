(() => {
  const SETTINGS_KEY = 'mazu_arrival_audio_v1';
  const defaults = { enabled: true, volume: 1, repeats: 10 };
  let settings = { ...defaults };
  let audio;
  let timer = null;
  let playing = false;
  let currentRun = 0;
  let context;
  const listeners = new Set();

  try { settings = { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch {}
  settings.volume = Math.min(1, Math.max(0, Number(settings.volume)));
  settings.repeats = settings.repeats === 7 ? 7 : 10;
  settings.enabled = settings.enabled !== false;

  const emit = (type, detail = {}) => listeners.forEach(listener => listener({ type, detail, settings: { ...settings }, playing, contextState: context?.state || 'not-created' }));
  function element() {
    if (audio) return audio;
    audio = new Audio('./audio/arrival-ring.wav');
    audio.preload = 'auto';
    audio.playsInline = true;
    audio.addEventListener('error', () => emit('failure', { reason: `鈴聲檔案無法播放（${audio.error?.code || 'unknown'}）` }));
    return audio;
  }
  function save() { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); emit('settings'); }
  async function unlock() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (Context) { context ||= new Context(); if (context.state === 'suspended') await context.resume(); }
    const ring = element();
    const savedVolume = ring.volume;
    ring.volume = 0;
    try { await ring.play(); ring.pause(); ring.currentTime = 0; emit('enabled'); return true; }
    catch (error) { emit('failure', { reason: error.message || '瀏覽器未允許音效播放' }); return false; }
    finally { ring.volume = savedVolume; }
  }
  function stop(reason = '使用者停止') {
    currentRun += 1;
    if (timer) window.clearTimeout(timer);
    timer = null;
    const ring = element();
    ring.pause(); ring.currentTime = 0;
    if (playing) emit('stopped', { reason });
    playing = false;
    emit('state', { reason });
  }
  async function start(source = 'arrival') {
    stop('開始新的鈴聲');
    if (!settings.enabled) { emit('skipped', { reason: '音效設定已關閉', source }); return false; }
    if (document.hidden) { emit('skipped', { reason: '頁面位於背景', source }); return false; }
    const ring = element();
    const run = ++currentRun;
    let count = 0;
    playing = true;
    emit('started', { source, repeats: settings.repeats });
    const next = async () => {
      if (!playing || run !== currentRun) return;
      count += 1;
      ring.pause(); ring.currentTime = 0; ring.volume = settings.volume;
      try {
        await ring.play();
        emit('ring', { source, count, repeats: settings.repeats, volume: settings.volume });
      } catch (error) {
        playing = false;
        emit('failure', { reason: error.message || '鈴聲播放被瀏覽器拒絕', source });
        return;
      }
      const duration = 2000;
      timer = window.setTimeout(() => {
        ring.pause(); ring.currentTime = 0;
        if (!playing || run !== currentRun) return;
        if (count >= settings.repeats) { playing = false; emit('completed', { source, count }); return; }
        timer = window.setTimeout(next, 500);
      }, duration);
    };
    next();
    return true;
  }
  window.mazuArrivalAudio = {
    get settings() { return { ...settings }; },
    get playing() { return playing; },
    get contextState() { return context?.state || 'not-created'; },
    on(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    async enableFromGesture() { return unlock(); },
    start, stop,
    update(next) { settings = { ...settings, ...next, volume: Math.min(1, Math.max(0, Number(next.volume ?? settings.volume))), repeats: Number(next.repeats) === 7 ? 7 : 10, enabled: next.enabled ?? settings.enabled }; save(); if (!settings.enabled) stop('音效設定已關閉'); return { ...settings }; }
  };
})();
