(() => {
  const SETTINGS_KEY = 'mazu_arrival_audio_v2';
  const sounds = {
    cathedral: { name: '悠揚鐘聲', file: 'christmas-cathedral-carol-bells.mp3' },
    musicBox: { name: '夢幻音樂盒', file: 'christmas-snowy-music-box.mp3' },
    jingle: { name: '歡樂鈴聲', file: 'christmas-santa-workshop-jingle.mp3' },
    piano: { name: '溫馨鋼琴', file: 'christmas-cozy-fireplace-piano.mp3' },
    orchestra: { name: '悠揚樂章', file: 'christmas-orchestral-sleigh-ride.mp3' },
    chime: { name: '清脆祝福鈴', file: 'chime-success.mp3' }
  };
  const defaults = { enabled: true, volume: 1, repeats: 10, soundId: 'cathedral' };
  let settings = { ...defaults };
  let audio;
  let timer = null;
  let playing = false;
  let currentRun = 0;
  let context;
  const listeners = new Set();

  try { settings = { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || localStorage.getItem('mazu_arrival_audio_v1') || '{}') }; } catch {}
  settings.volume = Math.min(1, Math.max(0, Number(settings.volume)));
  settings.repeats = settings.repeats === 7 ? 7 : 10;
  settings.enabled = settings.enabled !== false;
  settings.soundId = sounds[settings.soundId] ? settings.soundId : defaults.soundId;

  const emit = (type, detail = {}) => listeners.forEach(listener => listener({ type, detail, settings: { ...settings }, playing, contextState: context?.state || 'not-created' }));
  const sound = () => sounds[settings.soundId];
  const soundUrl = () => `./audio/${sound().file}`;
  function element() {
    if (audio) return audio;
    audio = new Audio();
    audio.preload = 'auto';
    audio.playsInline = true;
    audio.addEventListener('error', () => emit('failure', { reason: `鈴聲檔案無法播放（${audio.error?.code || 'unknown'}）`, sound: sound().name }));
    return audio;
  }
  function selectSound() {
    const ring = element();
    const url = soundUrl();
    if (!ring.src || !ring.src.endsWith(`/audio/${sound().file}`)) { ring.src = url; ring.load?.(); }
    return ring;
  }
  function save() { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); emit('settings'); }
  async function unlock() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (Context) { context ||= new Context(); if (context.state === 'suspended') await context.resume(); }
    const ring = selectSound();
    const savedVolume = ring.volume;
    ring.volume = 0;
    try { await ring.play(); ring.pause(); ring.currentTime = 0; emit('enabled', { sound: sound().name }); return true; }
    catch (error) { emit('failure', { reason: error.message || '瀏覽器未允許音效播放', sound: sound().name }); return false; }
    finally { ring.volume = savedVolume; }
  }
  function stop(reason = '使用者停止') {
    currentRun += 1;
    if (timer) window.clearTimeout(timer);
    timer = null;
    const ring = element();
    ring.onended = null;
    ring.pause(); ring.currentTime = 0;
    if (playing) emit('stopped', { reason, sound: sound().name });
    playing = false;
    emit('state', { reason, sound: sound().name });
  }
  async function start(source = 'arrival') {
    stop('開始新的鈴聲');
    if (!settings.enabled) { emit('skipped', { reason: '音效設定已關閉', source }); return false; }
    if (document.hidden) { emit('skipped', { reason: '頁面位於背景', source }); return false; }
    const ring = selectSound();
    const run = ++currentRun;
    let count = 0;
    playing = true;
    emit('started', { source, repeats: settings.repeats, sound: sound().name });
    const next = async () => {
      if (!playing || run !== currentRun) return;
      count += 1;
      ring.pause(); ring.currentTime = 0; ring.volume = settings.volume;
      ring.onended = () => {
        if (!playing || run !== currentRun) return;
        if (count >= settings.repeats) { playing = false; emit('completed', { source, count, sound: sound().name }); return; }
        timer = window.setTimeout(next, 500);
      };
      try {
        await ring.play();
        emit('ring', { source, count, repeats: settings.repeats, volume: settings.volume, sound: sound().name });
      } catch (error) {
        playing = false;
        emit('failure', { reason: error.message || '鈴聲播放被瀏覽器拒絕', source, sound: sound().name });
      }
    };
    void next();
    return true;
  }
  window.mazuArrivalAudio = {
    sounds,
    get settings() { return { ...settings }; },
    get playing() { return playing; },
    get contextState() { return context?.state || 'not-created'; },
    on(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    async enableFromGesture() { return unlock(); },
    start, stop,
    update(next) {
      const changingSound = next.soundId && next.soundId !== settings.soundId && sounds[next.soundId];
      if (changingSound) stop('切換提醒音效');
      settings = { ...settings, ...next, volume: Math.min(1, Math.max(0, Number(next.volume ?? settings.volume))), repeats: Number(next.repeats) === 7 ? 7 : 10, enabled: next.enabled ?? settings.enabled };
      settings.soundId = sounds[settings.soundId] ? settings.soundId : defaults.soundId;
      if (audio) audio.volume = settings.volume;
      save();
      if (!settings.enabled) stop('音效設定已關閉');
      return { ...settings };
    }
  };
})();
