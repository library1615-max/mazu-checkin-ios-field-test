const $ = id => document.getElementById(id);
const surveyButton = document.querySelector('[data-info="feedback"]');
if (surveyButton) {
  surveyButton.dataset.info = 'survey';
  surveyButton.querySelector('span:last-child').textContent = '問卷調查';
}
const radius = 50;
const rearmRadius = 80;
const rearmDelayMs = 30000;
const maxAccuracy = 30;
const maxLocationAgeMs = 30000;
const locationOptions = { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 };
const photoInputs = ['photo1', 'photo2'];
const reflectionLimit = 1000;
const records = new Map();
const reminderStates = new Map();
const nearby = new Map();
const previewUrls = [];
const recordUrls = [];
let temples = [];
let city = '全部';
let selected;
let watchId = null;
let touring = false;
let database;
let installPrompt;
let currentJourney;
let lastPosition;
let restartTimer = null;
const arrivalAudio = window.mazuArrivalAudio;
let arrivalTemple = null;
let audioStatus = '尚未由使用者啟用';
let wakeLockSentinel = null;
let wakeLockRequested = false;
const debugEvents = [];

function isIos() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
function isStandalone() { return window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true; }
function addDebugEvent(type, detail) {
  debugEvents.unshift({ time: new Date().toISOString(), type, detail });
  debugEvents.splice(100);
  try { localStorage.setItem('mazu_ios_field_debug_v1', JSON.stringify(debugEvents)); } catch {}
  renderDebug();
}
function loadDebugEvents() {
  try { const saved = JSON.parse(localStorage.getItem('mazu_ios_field_debug_v1') || '[]'); if (Array.isArray(saved)) debugEvents.push(...saved.slice(0, 100)); } catch {}
}
function formatTime(value) { return value ? new Date(value).toLocaleString('zh-TW', { hour12: false }) : '尚未取得'; }
function nearestTemple(coords) { return temples.filter(hasCoordinates).map(temple => ({ temple, distance: distanceMetres(coords, temple) })).sort((a, b) => a.distance - b.distance)[0]; }
function renderDebug() {
  const status = $('debugStatus');
  if (!status) return;
  const nearest = lastPosition ? nearestTemple(lastPosition.coords) : null;
  const permission = navigator.permissions?.query ? '可查詢（實際狀態於定位請求後確認）' : 'Safari 未提供 Permissions API 查詢';
  const rows = [
    ['裝置／瀏覽器', `${isIos() ? 'iOS / iPhone 或 iPad' : '非 iOS'}｜${navigator.userAgent}`],
    ['Safari／PWA 模式', isStandalone() ? '加入主畫面（standalone）' : '瀏覽器分頁模式'],
    ['GPS 狀態', touring ? (document.hidden ? '巡禮已暫停（頁面背景）' : '巡禮監看中') : '未啟動'],
    ['定位權限', permission],
    ['定位精度', lastPosition ? `${Math.round(lastPosition.coords.accuracy)} m` : '尚未取得'],
    ['最近宮廟', nearest ? nearest.temple.name : '尚未取得'],
    ['宮廟距離', nearest ? `${Math.round(nearest.distance)} m` : '尚未取得'],
    ['最後定位更新', formatTime(lastPosition?.timestamp)],
    ['音效啟用狀態', arrivalAudio.settings.enabled ? '開啟' : '關閉'],
    ['App 內部音量', `${Math.round(arrivalAudio.settings.volume * 100)}%`],
    ['重複播放', `${arrivalAudio.settings.repeats} 次`],
    ['鈴聲播放', arrivalAudio.playing ? '播放中' : '未播放'],
    ['AudioContext', arrivalAudio.contextState],
    ['Wake Lock', wakeLockSentinel ? '保持螢幕開啟中' : (wakeLockRequested ? '要求中／暫不可用' : '未啟用')],
    ['頁面狀態', document.hidden ? '背景／鎖屏' : '前景']
  ];
  status.replaceChildren(...rows.flatMap(([label, value]) => { const dt = document.createElement('dt'); dt.textContent = label; const dd = document.createElement('dd'); dd.textContent = value; return [dt, dd]; }));
  $('debugEvents').replaceChildren(...debugEvents.slice(0, 20).map(entry => { const item = document.createElement('li'); item.textContent = `${formatTime(entry.time)}｜${entry.type}｜${entry.detail}`; return item; }));
  $('enableAudio').textContent = arrivalAudio.contextState === 'running' ? '提醒音效已啟用' : '啟用提醒音效';
  $('audioEnabled').checked = arrivalAudio.settings.enabled;
  $('audioSound').value = arrivalAudio.settings.soundId;
  $('audioVolume').value = Math.round(arrivalAudio.settings.volume * 100);
  $('audioVolumeValue').textContent = `${Math.round(arrivalAudio.settings.volume * 100)}%`;
  $('audioRepeats').value = String(arrivalAudio.settings.repeats);
  $('audioStatus').textContent = audioStatus;
  $('wakeLock').textContent = wakeLockSentinel ? '關閉保持螢幕開啟' : '保持螢幕開啟';
}
function stopArrivalSound(reason) { arrivalAudio.stop(reason); audioStatus = `鈴聲已停止：${reason}`; renderDebug(); }
async function playArrivalSound(source, temple = arrivalTemple) {
  const started = await arrivalAudio.start(source);
  const soundName = arrivalAudio.sounds[arrivalAudio.settings.soundId].name;
  audioStatus = started ? `正在播放「${soundName}」；共 ${arrivalAudio.settings.repeats} 次` : '鈴聲未播放，請查看診斷紀錄。';
  if (started && temple) addDebugEvent('鈴聲觸發', `${temple.name}；${soundName}；預定 ${arrivalAudio.settings.repeats} 次`);
  renderDebug();
  return started;
}
arrivalAudio.on(event => {
  const { type, detail, settings, playing, contextState } = event;
  const text = detail.reason || (type === 'ring' ? `「${detail.sound}」第 ${detail.count}/${detail.repeats} 次，音量 ${Math.round(detail.volume * 100)}%` : type === 'started' ? `開始「${detail.sound}」${detail.repeats} 次播放` : type === 'completed' ? `完成「${detail.sound}」${detail.count} 次播放` : type);
  if (type === 'failure') audioStatus = `播放失敗：${text}`;
  else if (type === 'ring') audioStatus = `鈴聲播放中：${text}`;
  else if (type === 'stopped') audioStatus = `鈴聲已停止：${text}`;
  else if (type === 'completed') audioStatus = '鈴聲播放完成';
  addDebugEvent(`鈴聲 ${type}`, `${text}｜音量 ${Math.round(settings.volume * 100)}%｜AudioContext ${contextState}｜${playing ? '播放中' : '未播放'}`);
  renderArrival(); renderDebug();
});
async function setWakeLock(enabled) {
  wakeLockRequested = enabled;
  if (!enabled) { await wakeLockSentinel?.release(); wakeLockSentinel = null; addDebugEvent('Wake Lock', '使用者已關閉'); renderDebug(); return; }
  if (!navigator.wakeLock?.request) { addDebugEvent('Wake Lock', '此瀏覽器不支援 Screen Wake Lock API'); renderDebug(); return; }
  try { wakeLockSentinel = await navigator.wakeLock.request('screen'); wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; renderDebug(); }); addDebugEvent('Wake Lock', '保持螢幕開啟已啟用'); } catch (error) { addDebugEvent('Wake Lock', `無法啟用：${error.message}`); }
  renderDebug();
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function openDatabase() {
  return window.mazuJourneys.open();
}

function useStore(mode, operation) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('visits', mode);
    const request = operation(transaction.objectStore('visits'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

async function initialize() {
  const response = await fetch('./temple_data.json');
  if (!response.ok) throw new Error('宮廟資料讀取失敗。');
  temples = await response.json();
  try {
    database = await openDatabase();
    currentJourney = await window.mazuJourneys.initialize(temples);
    temples = currentJourney.templeSnapshot;
    for (const visit of await window.mazuJourneys.visits(currentJourney.id)) records.set(visit.id, visit);
  } catch {
    database = null;
    $('appStatus').textContent = '無法開啟本機資料庫。請允許網站儲存資料後重新載入。';
  }
  render();
}

const hasCoordinates = temple => Number.isFinite(temple.latitude) && Number.isFinite(temple.longitude);
const templeById = id => temples.find(temple => temple.id === id);
const dateText = time => new Date(time).toLocaleString('zh-TW', { hour12: false });

function clearUrls(urls) {
  for (const url of urls.splice(0)) URL.revokeObjectURL(url);
}

function photoUrl(blob, urls) {
  const url = URL.createObjectURL(blob);
  urls.push(url);
  return url;
}

function card(temple, recordOnly = false) {
  const visit = records.get(temple.id);
  const query = hasCoordinates(temple)
    ? [temple.latitude, temple.longitude].join(',')
    : temple.address || [temple.city, temple.district, temple.name].join(' ');
  const mark = visit?.verified ? '已取得印章' : visit?.legacy ? '舊版展示打卡' :
    visit ? '已儲存參拜紀錄' : hasCoordinates(temple) ? 'GPS 打卡' : 'GPS 座標待確認';
  const detail = recordOnly ? `
    <p class="muted">打卡時間：${escapeHtml(visit.legacy ? visit.time : dateText(visit.time))}</p>
    <div class="record-photos">${(visit.photos || []).map((blob, i) =>
      `<img loading="lazy" src="${photoUrl(blob, recordUrls)}" alt="打卡照片 ${i + 1}">`).join('')}</div>
    ${visit.reflection ? `<p class="reflection">${escapeHtml(visit.reflection)}</p>` : ''}` : '';
  const action = recordOnly ? `<button data-checkin="${escapeHtml(temple.id)}">編輯打卡／心得</button><button data-remove="${escapeHtml(temple.id)}">取消紀錄</button>`
    : `<button data-checkin="${escapeHtml(temple.id)}">${hasCoordinates(temple) ? '拍照打卡' : '記錄參拜'}</button>`;
  return `<article class="card" ${recordOnly ? `id="record-${escapeHtml(temple.id)}" tabindex="-1"` : ''}>
    <div class="card-top"><div class="temple-icon">⛩️</div><div>
      <h3>${escapeHtml(temple.name)}</h3><div class="muted">📍 ${escapeHtml(temple.city)}・${escapeHtml(temple.district)}</div>
    </div></div>
    ${temple.address ? `<div class="muted">${escapeHtml(temple.address)}</div>` : ''}
    ${temple.notes ? `<span class="chip">${escapeHtml(temple.notes)}</span>` : ''}
    <div><span class="chip ${visit ? 'done' : ''}">${mark}</span></div>${detail}
    <div class="actions"><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}" target="_blank" rel="noopener noreferrer">🗺️ 地圖導航</a>${action}</div>
  </article>`;
}

function render() {
  const visits = temples.filter(temple => records.has(temple.id));
  const stamps = visits.filter(temple => records.get(temple.id).verified);
  const progress = temples.length ? Math.round(visits.length / temples.length * 100) : 0;
  $('totalCount').textContent = temples.length;
  $('doneCount').textContent = visits.length;
  $('percent').textContent = progress + '%';
  $('progressFill').style.width = progress + '%';
  $('stampCount').textContent = `已收集 ${stamps.length} 枚`;
  const query = $('search').value.trim().toLowerCase();
  const cities = ['全部', ...new Set(temples.map(temple => temple.city))];
  $('filters').innerHTML = cities.map(name =>
    `<button data-city="${escapeHtml(name)}" class="${name === city ? 'active' : ''}">${escapeHtml(name)}</button>`).join('');
  const shown = temples.filter(temple =>
    (city === '全部' || temple.city === city) &&
    [temple.name, temple.city, temple.district].join(' ').toLowerCase().includes(query));
  $('results').textContent = `共 ${shown.length} 站`;
  $('cards').innerHTML = shown.map(temple => card(temple)).join('') || '<div class="empty">找不到符合的宮廟。</div>';
  clearUrls(recordUrls);
  $('recordCards').innerHTML = visits.map(temple => card(temple, true)).join('') ||
    '<div class="empty">還沒有打卡紀錄。</div>';
  $('stampCards').innerHTML = temples.map(temple => {
    const entry = records.get(temple.id);
    const name = escapeHtml(temple.name);
    return entry?.verified
      ? `<button class="stamp" data-stamp="${escapeHtml(temple.id)}"><span class="stamp-mark" aria-hidden="true">🏮</span><strong>${name}</strong><small>已收集</small></button>`
      : `<div class="stamp locked"><strong>${name}</strong><small>${hasCoordinates(temple) ? '尚未取得' : 'GPS 尚未開放'}</small></div>`;
  }).join('');
  document.dispatchEvent(new CustomEvent('mazu-render', { detail: { temples, records, journey: currentJourney } }));
}

async function loadJourney(journey) {
  currentJourney = journey;
  temples = journey.templeSnapshot;
  records.clear();
  for (const visit of await window.mazuJourneys.visits(journey.id)) records.set(visit.id, visit);
  render();
  selectPanel('stamps');
}

function selectPanel(id) {
  document.querySelectorAll('[data-panel]').forEach(button => {
    const active = button.dataset.panel === id;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  document.querySelectorAll('.panel').forEach(panel => panel.classList.toggle('active', panel.id === id));
  window.scrollTo(0, 0);
}

const informationEntries = {
  guide: {
    title: '使用說明',
    body: `<h3>開始巡禮</h3><p>可從「宮廟探索」搜尋站點、查看地圖導航；需要時請點選「取得定位」查看目前位置。</p><h3>拍照打卡</h3><p>選擇站點後可拍攝或選取一至兩張照片，並留下最多 1,000 字心得。具有 GPS 座標的站點，儲存時會以 50 公尺距離及定位精度進行驗證。</p><h3>資料保存</h3><p>打卡紀錄、照片與印章僅保存在目前裝置的瀏覽器中；清除網站資料或更換裝置後可能無法保留。</p>`
  },
  terms: {
    title: '使用條款',
    body: `<h3>服務性質</h3><p>本系統為非官方的巡禮輔助工具，提供宮廟探索、個人打卡與本機紀錄功能，不代表主辦單位、宮廟或任何政府機關。</p><h3>資訊使用</h3><p>遶境路線、站點與活動資訊可能隨年度調整，請以主辦單位與各宮廟的正式公告為準。</p><h3>使用責任</h3><p>請依現場指示與交通規則使用本系統；本機打卡與數位印章不構成活動資格、官方證明或任何獎勵依據。</p>`
  },
  privacy: {
    title: '隱私權政策',
    body: `<h3>定位資料</h3><p>定位僅在您主動使用「取得定位」、「開始巡禮」或儲存需驗證的打卡時，由瀏覽器處理。本系統不設帳號，也不將定位資料上傳至伺服器。</p><h3>照片與心得</h3><p>您選擇的照片、心得與打卡時間儲存於此裝置的瀏覽器資料庫。清除瀏覽器網站資料可能造成資料遺失。</p><h3>外部服務</h3><p>點選地圖導航後會前往 Google Maps；其資料處理方式依 Google 的服務與隱私權政策為準。</p>`
  },
  safety: {
    title: '巡禮安全須知',
    body: `<h3>優先注意安全</h3><ul><li>請勿在行進、騎車、開車或穿越道路時操作手機。</li><li>請遵從交通管制、工作人員與宮廟現場指示。</li><li>定位可能有誤差，請勿因打卡而進入管制區、危險區或影響他人通行。</li></ul><h3>拍照提醒</h3><p>拍攝前請尊重現場規範與他人隱私，避免記錄他人臉部、車牌、住址或其他敏感資訊。</p>`
  },
  survey: {
    title: '使用者滿意度與使用體驗問卷',
    body: `<p>感謝您使用大甲媽祖遶境 GPS 智慧打卡系統。本問卷旨在了解使用者的操作體驗、功能需求及改善建議，作為全國專題競賽研究分析與系統持續優化之參考。</p><p>誠摯邀請您填寫問卷，提供寶貴的意見。</p><h3>外部表單提醒</h3><p>按下「前往填寫問卷」後，將開啟 Google 外部表單；問卷資料將依該表單的設定進行處理。</p><p>本系統不會自動傳送您的 GPS 座標、照片、打卡紀錄或其他本機資料至問卷。</p><button type="button" data-external-url="https://forms.gle/U2iLqfakTnW4B3Pb6">前往填寫問卷</button>`
  },
  about: {
    title: '關於本系統',
    body: `<h3>大甲媽祖智慧打卡</h3><p>本系統以手機 PWA 方式提供宮廟探索、個人巡禮紀錄、拍照打卡與數位印章功能，可從瀏覽器安裝至手機主畫面使用。</p><h3>開發原則</h3><p>保留既有美術、導覽與 35 個宮廟站點，採用本機優先的資料保存方式；不需下載 App，也不提供 App Store 或 Google Play 上架版本。</p>`
  }
};

function openInformation(key) {
  const entry = informationEntries[key];
  if (!entry) return;
  $('infoTitle').textContent = entry.title;
  $('infoBody').innerHTML = key === 'about' && window.mazuUpdate
    ? window.mazuUpdate.aboutHtml()
    : entry.body;
  $('infoModal').showModal();
}

$('infoClose').onclick = () => $('infoModal').close();

function positionError(error) {
  return ({
    1: '未取得定位權限，請允許網站使用定位後再試。',
    2: '暫時無法取得位置，請確認裝置已開啟定位。',
    3: '定位逾時，請再試一次。'
  })[error.code] || error.message || '定位失敗，請再試一次。';
}

function currentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('瀏覽器無法使用定位，請透過 HTTPS 網址開啟。'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, locationOptions);
  });
}

function distanceMetres(coords, temple) {
  const rad = degrees => degrees * Math.PI / 180;
  const lat = rad(temple.latitude - coords.latitude);
  const lon = rad(temple.longitude - coords.longitude);
  const a = Math.sin(lat / 2) ** 2 + Math.cos(rad(coords.latitude)) *
    Math.cos(rad(temple.latitude)) * Math.sin(lon / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, a)));
}

function showPosition(coords) {
  $('locationMap').href = 'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent([coords.latitude, coords.longitude].join(','));
  $('locationMap').hidden = false;
}

function renderArrival() {
  $('arrival').hidden = nearby.size === 0;
  $('arrival').replaceChildren();
  for (const entry of nearby.values()) {
    const { temple, distance } = entry;
    const title = document.createElement('strong'); title.textContent = '您已抵達宮廟！';
    const message = document.createElement('span'); message.className = 'arrival-detail'; message.setAttribute('role', 'status'); message.textContent = `${temple.name}｜目前距離約 ${Math.round(distance)} 公尺`;
    const sound = document.createElement('span'); sound.className = 'arrival-detail muted'; sound.textContent = arrivalAudio.playing ? `鈴聲播放中（${arrivalAudio.settings.repeats} 次）` : audioStatus;
    const actions = document.createElement('div'); actions.className = 'arrival-actions';
    const stop = document.createElement('button'); stop.type = 'button'; stop.dataset.stopArrival = temple.id; stop.textContent = '停止鈴聲';
    const checkin = document.createElement('button'); checkin.type = 'button'; checkin.dataset.checkin = temple.id; checkin.textContent = '立即拍照打卡';
    const later = document.createElement('button'); later.type = 'button'; later.className = 'secondary'; later.dataset.laterArrival = temple.id; later.textContent = '稍後打卡';
    actions.append(stop, checkin, later);
    const row = document.createElement('div'); row.append(title, message, sound, actions);
    $('arrival').append(row);
  }
}

function handleWatch(position) {
  if (!touring || document.hidden) return;
  const { coords } = position;
  lastPosition = position;
  showPosition(coords);
  const age = Date.now() - position.timestamp;
  if (age > maxLocationAgeMs) {
    $('locationStatus').textContent = '定位資料已超過 30 秒，正在等待新的位置。';
    addDebugEvent('定位略過', `資料過期 ${Math.round(age / 1000)} 秒`);
    renderDebug();
    return;
  }
  if (!Number.isFinite(coords.accuracy) || coords.accuracy > maxAccuracy) {
    $('locationStatus').textContent = '定位精度不足，正在等待更準確的位置。';
    addDebugEvent('定位略過', `精度 ${Math.round(coords.accuracy)}m（需 ≤ ${maxAccuracy}m）`);
    renderDebug();
    return;
  }
  $('locationStatus').textContent = '巡禮進行中，接近已開放站點時會提醒。';
  let changed = false;
  for (const temple of temples.filter(hasCoordinates)) {
    const distance = distanceMetres(coords, temple);
    const state = reminderStates.get(temple.id) || { armed: true, outsideSince: null };
    if (distance <= radius) {
      state.outsideSince = null;
      if (state.armed && !records.get(temple.id)?.verified) {
        state.armed = false;
        arrivalTemple = temple;
        nearby.set(temple.id, { temple, distance });
        changed = true;
        addDebugEvent('50m 提醒', `${temple.name}，距離 ${Math.round(distance)}m，精度 ${Math.round(coords.accuracy)}m`);
        void playArrivalSound('arrival', temple);
      }
    } else if (distance >= rearmRadius) {
      if (state.outsideSince === null) state.outsideSince = Date.now();
      if (!state.armed && Date.now() - state.outsideSince >= rearmDelayMs) {
        state.armed = true;
        addDebugEvent('提醒重設', `${temple.name} 已離開 ${rearmRadius}m 超過 30 秒`);
      }
      if (nearby.delete(temple.id)) changed = true;
    } else {
      state.outsideSince = null;
      if (nearby.delete(temple.id)) changed = true;
    }
    reminderStates.set(temple.id, state);
  }
  if (changed) renderArrival();
  renderDebug();
}

function stopWatch() {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
  if (restartTimer) window.clearTimeout(restartTimer);
  restartTimer = null;
}

function watchInForeground() {
  stopWatch();
  if (!touring || document.hidden) return;
  $('locationStatus').textContent = '正在取得巡禮位置…';
  watchId = navigator.geolocation.watchPosition(handleWatch, error => {
    if (!touring || document.hidden) return;
    addDebugEvent('定位錯誤', positionError(error));
    if (error.code === 1) { endTour(); return; }
    $('locationStatus').textContent = positionError(error);
    stopWatch();
    restartTimer = window.setTimeout(() => {
      restartTimer = null;
      if (touring && !document.hidden) watchInForeground();
    }, 5000);
    renderDebug();
  }, locationOptions);
}

function endTour() {
  touring = false;
  stopWatch();
  stopArrivalSound('停止巡禮');
  reminderStates.clear();
  nearby.clear();
  renderArrival();
  $('watchLocation').textContent = '開始巡禮';
  $('locationStatus').textContent = '已停止巡禮定位。';
  addDebugEvent('巡禮', '定位監看已停止');
  renderDebug();
}

$('locate').onclick = async () => {
  $('locate').disabled = true;
  $('locationStatus').textContent = '正在取得位置…';
  try {
    const position = await currentPosition();
    const { coords } = position;
    lastPosition = position;
    showPosition(coords);
    $('locationStatus').textContent = '已取得目前位置。';
    addDebugEvent('手動定位', `精度 ${Math.round(coords.accuracy)}m`);
  } catch (error) {
    $('locationStatus').textContent = positionError(error);
  } finally {
    $('locate').disabled = false;
  }
};

$('watchLocation').onclick = () => {
  if (touring) {
    endTour();
    return;
  }
  if (!navigator.geolocation || !temples.some(hasCoordinates)) {
    $('locationStatus').textContent = '目前無法開始定位巡禮。請確認網站及宮廟資料已載入。';
    return;
  }
  touring = true;
  reminderStates.clear();
  $('watchLocation').textContent = '停止巡禮';
  addDebugEvent('巡禮', '使用者啟動定位監看（僅前景）');
  watchInForeground();
  renderDebug();
};

document.addEventListener('visibilitychange', () => {
  if (!touring) return;
  if (document.hidden) {
    stopWatch();
    stopArrivalSound('頁面進入背景');
    nearby.clear();
    renderArrival();
    addDebugEvent('頁面背景', '已停止網頁定位；iOS Safari/PWA 鎖屏不保證背景 GPS');
  } else {
    watchInForeground();
    if (wakeLockRequested && !wakeLockSentinel) setWakeLock(true);
    addDebugEvent('回到前景', '已嘗試恢復定位監看');
  }
  renderDebug();
});
window.addEventListener('pagehide', stopWatch);
window.addEventListener('pageshow', event => {
  if (event.persisted && touring) watchInForeground();
});

async function verifyArrival(temple) {
  const position = await currentPosition();
  const { coords } = position;
  if (Date.now() - position.timestamp > maxLocationAgeMs) throw new Error('定位資料已超過 30 秒，請重新取得位置後再打卡。');
  if (coords.accuracy > maxAccuracy) throw new Error('定位精度不足，請到空曠處再試。');
  const distance = distanceMetres(coords, temple);
  if (distance > radius) throw new Error(`距離約 ${Math.ceil(distance)} 公尺，請在 50 公尺內打卡。`);
}

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' }) : null;
function updateReflection() {
  const input = $('reflection');
  const text = segmenter ? Array.from(segmenter.segment(input.value), part => part.segment) : Array.from(input.value);
  const remaining = reflectionLimit - text.length;
  $('reflectionCount').textContent = remaining >= 0 ? `${text.length.toLocaleString('zh-TW')}／${reflectionLimit.toLocaleString('zh-TW')} 字` : `${text.length.toLocaleString('zh-TW')}／${reflectionLimit.toLocaleString('zh-TW')} 字（請刪除 ${Math.abs(remaining).toLocaleString('zh-TW')} 字後再儲存）`;
  $('reflectionCount').classList.toggle('limit-exceeded', remaining < 0);
  return text.length;
}

function openCheckin(temple) {
  if (currentJourney?.status !== 'active') {
    $('appStatus').textContent = '歷史巡禮護照為唯讀；請切換至進行中的旅程後再打卡。';
    return;
  }
  if (!database) {
    $('appStatus').textContent = '目前無法儲存，請允許網站儲存資料後重新載入。';
    $('appStatus').scrollIntoView({ block: 'center' });
    return;
  }
  selected = temple;
  const existing = records.get(temple.id);
  $('checkinForm').reset();
  $('reflection').value = existing?.reflection || '';
  updateReflection();
  $('modalTitle').textContent = temple.name + '・拍照打卡';
  $('checkinMode').textContent = hasCoordinates(temple)
    ? '儲存時將驗證是否在 50 公尺內。驗證成功後可獲得印章。'
    : '此站座標待確認，可儲存照片和心得。';
  $('checkinStatus').textContent = '';
  updatePreviews();
  $('modal').showModal();
}

function updatePreviews() {
  clearUrls(previewUrls);
  const existing = records.get(selected?.id);
  photoInputs.forEach((id, index) => {
    const blob = $(id).files[0] || existing?.photos?.[index];
    const preview = $('preview' + (index + 1));
    preview.hidden = !blob;
    if (blob) preview.src = photoUrl(blob, previewUrls);
    else preview.removeAttribute('src');
  });
}

async function resizePhoto(file) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  try {
    img.src = url;
    await img.decode();
    const ratio = Math.min(1, 1440 / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * ratio));
    canvas.height = Math.max(1, Math.round(img.height * ratio));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob(blob =>
      blob ? resolve(blob) : reject(new Error('照片處理失敗。')), 'image/jpeg', 0.82));
  } catch {
    throw new Error('無法讀取這張照片，請改用瀏覽器支援的圖片格式。');
  } finally {
    URL.revokeObjectURL(url);
  }
}

$('reflection').addEventListener('input', event => {
  if (!event.isComposing) updateReflection();
});
$('reflection').addEventListener('compositionend', updateReflection);
photoInputs.forEach(id => $(id).addEventListener('change', updatePreviews));
$('cancel').onclick = () => $('modal').close();
$('modal').addEventListener('cancel', event => {
  if ($('confirm').disabled) event.preventDefault();
});
$('modal').addEventListener('close', () => clearUrls(previewUrls));

$('checkinForm').onsubmit = async event => {
  event.preventDefault();
  if ($('confirm').disabled || !selected) return;
  const existing = records.get(selected.id);
  const files = photoInputs.map(id => $(id).files[0]);
  if (!files[0] && !existing?.photos?.[0]) {
    $('checkinStatus').textContent = '請先拍攝或選擇第一張照片。';
    return;
  }
  const reflectionLength = updateReflection();
  if (reflectionLength > reflectionLimit) {
    $('checkinStatus').textContent = `心得超過 ${reflectionLimit.toLocaleString('zh-TW')} 字，請刪除 ${Math.abs(reflectionLimit - reflectionLength).toLocaleString('zh-TW')} 字後再儲存。內容尚未被截斷。`;
    return;
  }
  const reflection = $('reflection').value.trim();
  const verified = hasCoordinates(selected);
  const fields = [...photoInputs.map($), $('reflection'), $('confirm'), $('cancel')];
  fields.forEach(element => { element.disabled = true; });
  try {
    $('checkinStatus').textContent = '正在處理照片…';
    const photos = (await Promise.all(files.map((file, i) =>
      file ? resizePhoto(file) : existing?.photos?.[i]))).filter(Boolean);
    if (verified) {
      $('checkinStatus').textContent = '正在驗證打卡位置…';
      await verifyArrival(selected);
    }
    const visit = { id: selected.id, photos, reflection, time: new Date().toISOString(), verified };
    const isNewStamp = verified && !existing?.verified;
    try {
      await window.mazuJourneys.saveVisit(currentJourney, visit);
    } catch {
      throw new Error('無法儲存紀錄，請檢查裝置剩餘空間後再試。');
    }
    records.set(visit.id, visit);
    stopArrivalSound('打卡成功');
    addDebugEvent('打卡成功', `${selected.name}，GPS 驗證 ${verified ? '通過' : '未使用座標'}`);
    if (nearby.delete(visit.id)) renderArrival();
    $('modal').close();
    $('appStatus').textContent = verified ? '打卡完成，已收集這一站的印章。' : '已儲存這一站的參拜紀錄。';
    render();
    selectPanel(verified ? 'stamps' : 'records');
    if (isNewStamp) window.mazuPassport?.showCeremony(selected);
  } catch (error) {
    $('checkinStatus').textContent = positionError(error);
  } finally {
    fields.forEach(element => { element.disabled = false; });
  }
};

async function removeVisit(id) {
  if (currentJourney?.status !== 'active') return;
  if (!database || !window.confirm('確定移除這一站的紀錄及已取得的印章？')) return;
  try {
    await window.mazuJourneys.removeVisit(currentJourney.id, id);
    records.delete(id);
    render();
  } catch {
    $('appStatus').textContent = '無法移除紀錄，請再試一次。';
  }
}

$('debugToggle').onclick = () => { $('debugPanel').hidden = false; renderDebug(); };
$('audioSettingsToggle').onclick = () => { $('debugPanel').hidden = false; $('audioSound').focus(); renderDebug(); };
$('debugClose').onclick = () => { $('debugPanel').hidden = true; };
$('enableAudio').onclick = async () => {
  const enabled = await arrivalAudio.enableFromGesture();
  audioStatus = enabled ? '提醒音效已由使用者手勢啟用；僅於前景播放。' : '無法啟用提醒音效，請確認靜音模式與瀏覽器權限。';
  $('appStatus').textContent = audioStatus;
  renderDebug();
};
$('testAudio').onclick = async () => {
  if (arrivalAudio.contextState !== 'running' && !await arrivalAudio.enableFromGesture()) return;
  await playArrivalSound('test');
  addDebugEvent('音效測試', `使用與抵達提醒相同的「${arrivalAudio.sounds[arrivalAudio.settings.soundId].name}」／${arrivalAudio.settings.repeats} 次排程`);
  renderDebug();
};
$('stopAudio').onclick = () => stopArrivalSound('手動停止測試鈴聲');
$('audioEnabled').onchange = event => { arrivalAudio.update({ enabled: event.target.checked }); if (!event.target.checked) stopArrivalSound('音效設定已關閉'); audioStatus = event.target.checked ? '抵達提醒音效已開啟' : '抵達提醒音效已關閉，文字提醒仍會顯示。'; renderDebug(); };
$('audioSound').onchange = event => { const selectedSound = arrivalAudio.sounds[event.target.value]; arrivalAudio.update({ soundId: event.target.value }); audioStatus = `已選擇「${selectedSound.name}」；切換時會停止原本播放。`; addDebugEvent('切換鈴聲', selectedSound.name); renderDebug(); };
$('audioVolume').oninput = event => { arrivalAudio.update({ volume: Number(event.target.value) / 100 }); audioStatus = `App 內部音量已設為 ${event.target.value}%（不會突破系統音量）`; renderDebug(); };
$('audioRepeats').onchange = event => { arrivalAudio.update({ repeats: Number(event.target.value) }); audioStatus = `鈴聲將重複 ${event.target.value} 次`; renderDebug(); };
$('wakeLock').onclick = () => setWakeLock(!wakeLockSentinel);
$('exportDebug').onclick = () => {
  const payload = { format: 'mazu-location-audio-debug', version: 2, exportedAt: new Date().toISOString(), userAgent: navigator.userAgent, standalone: isStandalone(), audio: { settings: arrivalAudio.settings, playing: arrivalAudio.playing, status: audioStatus, audioContext: arrivalAudio.contextState }, location: lastPosition ? { latitude: lastPosition.coords.latitude, longitude: lastPosition.coords.longitude, accuracy: lastPosition.coords.accuracy, timestamp: lastPosition.timestamp } : null, events: debugEvents };
  const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })); link.download = `mazu-location-audio-debug-${new Date().toISOString().replace(/[:.]/g, '-')}.json`; link.click(); window.setTimeout(() => URL.revokeObjectURL(link.href), 1000); addDebugEvent('匯出', '已建立本機 JSON 測試紀錄');
};
loadDebugEvents();
renderDebug();

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.stopArrival) stopArrivalSound('使用者在抵達提醒停止鈴聲');
  if (button.dataset.laterArrival) { stopArrivalSound('使用者選擇稍後打卡'); nearby.delete(button.dataset.laterArrival); renderArrival(); $('appStatus').textContent = '已停止鈴聲；巡禮定位仍持續進行。'; }
  if (button.dataset.checkin && nearby.has(button.dataset.checkin)) stopArrivalSound('使用者選擇立即拍照打卡');
  const { panel, checkin, remove, stamp, info } = button.dataset;
  if (panel) selectPanel(panel);
  if (button.dataset.city) {
    city = button.dataset.city;
    render();
  }
  if (checkin) openCheckin(templeById(checkin));
  if (remove) removeVisit(remove);
  if (stamp) {
    selectPanel('records');
    $('record-' + stamp)?.focus();
  }
  if (button.dataset.externalUrl) {
    const form = window.open(button.dataset.externalUrl, '_blank', 'noopener,noreferrer');
    if (form) form.opener = null;
  }
  if (info) openInformation(info);
});

document.addEventListener('mazu-passport-ready', render);
document.addEventListener('mazu-passport-record', event => {
  selectPanel('records');
  $('record-' + event.detail)?.focus();
});
document.addEventListener('mazu-switch-journey', event => { loadJourney(event.detail).catch(error => { $('appStatus').textContent = error.message; }); });

$('search').addEventListener('input', render);
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  $('install').hidden = false;
});
$('install').onclick = async () => {
  if (!installPrompt) return;
  await installPrompt.prompt();
  installPrompt = null;
  $('install').hidden = true;
};

initialize().catch(error => { $('appStatus').textContent = error.message; });
