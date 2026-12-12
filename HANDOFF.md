# 媽祖遶境打卡系統｜開發交接主文件

- 文件版本：v1.3
- 更新日期：2026-12-12
- 狀態：v1.4.0 已正式發布；v1.4.1 長鈴聲改善已完成獨立測試實作，等待測試站部署與老師確認。iPhone 鎖屏背景定位仍待驗證。

## 1. 專案目標與不可違反的原則
保留正式網站完整功能，改善 Android 與 iPhone 定位、宮廟接近提醒及打卡可靠性。原生背景定位須獨立驗證，不得把 PWA 前景定位或編譯成功當作鎖屏測試成功。

- 未經使用者明確同意，不修改或部署正式網站。
- 所有實驗使用獨立分支、worktree 或專案；先確認最新正式部署 SHA，不以 README 或 HTTP 200 代替版本驗證。
- 不得遺失既有功能、照片、心得、打卡資料、IndexedDB 或歷史紀錄。
- 定位測試紀錄保留本機，手動匯出前提醒位置隱私。
- 不擅自全面升級依賴，不為通過編譯刪除核心功能。

## 2. 專案與版本登錄
| 項目 | 路徑／識別 | 狀態 |
|---|---|---|
| 正式網站 | GitHub: mazucheckinapp-afk/mazu-checkin；正式網址 https://mazucheckinapp-afk.github.io/mazu-checkin/ | Pages `main:/docs` 已驗證功能資產 build `fe31dc2359b264836f0562a3011b6623f7c36c2c`，交接紀錄 build `50be0985c3ff7f75fae2e33cab339d6c8b113e65`；正式 PWA 資產 release commit `0e629d3a34c0618d6d0f139b851c702e38e3f80f`、tag `v1.4.0` |
| Android POC | D:\mazu-background-test | Debug APK 已建置、已安裝，未戶外實測 |
| iPhone PWA 測試站 | https://library1615-max.github.io/mazu-checkin-ios-field-test/ | Pages `codex/iphone-pwa-field-test-v2:/docs`，部署 commit `7942b81e5fc9187682b1c9dba0514b3ce147f831`；版本 `1.4.0-ios-field.2`；尚未實機驗證 |
| 原 iPhone 測試分支 | codex/iphone-pwa-field-test；commit `91faa572f6f9a2ba37352c72a1b14b5ce4ff1a3f` | 基礎 commit 為 `a595fa696bd97c847fadae0e22c7db54fbab843c`；保留作歷史，不再作測試站來源 |
| 現行 iPhone 測試分支 | `codex/iphone-pwa-field-test-v2`；部署 commit `7942b81e5fc9187682b1c9dba0514b3ce147f831` | worktree：`C:\Users\MiracleMind_Admin\.codex\worktrees\iphone-pwa-field-test-v2\mazu-checkin`；以本機現行 PWA 1.4.0 工作內容建立隔離基線，再移植 iPhone 功能；未改動正式遠端 |
| iOS 原生 POC | 尚未建立 | 技術研究完成初步方向，未編譯 |

## 3. Android POC
採 Capacitor 9.1.1、Kotlin、Fused Location Provider 與 Location Foreground Service。核心距離判斷在原生端執行，不依賴 JS callback。使用者主動啟停服務；本機通知、音效、震動、定位紀錄及 JSON 匯出；不使用正式宮廟資料庫、不傳定位至雲端。

核心檔案：README.md、www/app.js、android/app/src/main/java/tw/mazu/backgroundtest/BackgroundLocationPlugin.kt、BackgroundLocationService.kt、android/app/src/main/AndroidManifest.xml。

建置環境：Node.js 24.12.0、npm 11.12.1、JDK 21.0.12；SDK 路徑 C:\Users\MiracleMind_Admin\AppData\Local\Android\Sdk；回報 SDK 平台 android-37.0。已修正 Kotlin const val 宣告、EdgeToEdge 不相容及 Boolean? 型別問題。

建置命令（CMD）：
```cmd
cd /d D:\mazu-background-test
npm.cmd run build:android
```
建置回報：BUILD SUCCESSFUL in 11s。
APK：D:\mazu-background-test\android\app\build\outputs\apk\debug\app-debug.apk
大小：5,050,344 bytes（4.82 MiB）。
SHA-256：555E03C1D0BCDA4B91D78E86DA2836BEF8DC6C8315CCAA2597A8798574F11864
使用者已確認安裝；尚未實測。npm audit 曾回報 1 個 high severity，尚待確認影響。測試 APK 不需 Play Store。

## 4. 共用定位測試規則
以下為 POC／iPhone 測試規則，不代表正式版原本設定：
- 距離 ≤50m、定位精度 ≤30m、定位資料年齡 ≤30 秒。
- 單次進入提醒；離開至少 80m 並持續 30 秒後重新啟用（Android 原始回報為離開 80m；邊界實作待核對）。
- 打卡與提醒應區分；iPhone 拍照打卡仍重新驗證 GPS。
- 驗證前景、鎖屏、重複提醒、重新進入、長時間定位、耗電與 JSON 匯出。

## 5. iPhone PWA 現地測試
修改 docs/index.html、docs/pilgrimage.js。已回報加入 watchPosition 錯誤後 5 秒重試、回前景重建監看、定位精度及時間過濾、距離狀態機、Web Audio 使用者互動啟用、Wake Lock 探測與開關、除錯面板及 JSON 匯出。

除錯面板包含裝置／模式、GPS、精度、最近宮廟、距離、最後更新、音效、前景／背景、Wake Lock、提醒及打卡紀錄。

已回報 node --check、資料與面板 ID 檢查、git diff whitespace、Pages 部署及 HTTPS HTTP 200 通過。上述不證明版本基礎正確，也不證明真實 iPhone 行為。

大甲鎮瀾宮既有座標：24.345222, 120.623583。資料檔未記錄原始來源；Codex 回報與公開地理資料一致，觀光署座標略有差異；暫不修改。

限制：Safari/PWA 鎖屏或背景不能可靠持續定位；音效僅前景播放；Wake Lock 依版本及狀態而定。尚未收到老師實測紀錄。

## 6. 已完成事項：版本來源稽核

- [x] 查正式 GitHub Pages 實際部署 commit、來源分支及目錄。
- [x] 核對本機 D:\mazu-checkin、遠端與部署版本，並保留未提交變更。
- [x] 查原測試分支 `91faa57…` 完整 SHA 與基礎 commit，對比部署與本機 `docs/`。
- [x] 核對首頁、旅程／護照、歷史封存、證書、問卷、宮廟與印章、version、manifest、Service Worker 與相關資產。
- [x] 以隔離工作樹保留新版基線並逐項移植 iPhone 改善；未以舊整檔覆蓋新版。
- [x] 建立測試站獨立 cache key 與測試版識別，不清除使用者資料。
- [x] 顯示測試版本、建置時間、基礎正式 SHA，並驗證線上 HTML、JS、版本與資產。
- [x] 回報根因、commit、功能差異、網址及靜態驗證證據。
- [ ] 由大甲老師以 Safari 與加入主畫面模式完成實機測試，並提供 JSON／截圖或結果回報。

## 6A. 2026-12-12 版本來源稽核結果（已完成）

### 證據與根因

- 正式 GitHub Pages 網址為 `https://mazucheckinapp-afk.github.io/mazu-checkin/`，來源為 `main:/docs`，最新 Pages build 為 `a595fa696bd97c847fadae0e22c7db54fbab843c`，狀態 `built`。
- `D:\mazu-checkin` 的 Git HEAD 與 `origin/main` 均為上述 SHA；但工作樹有未提交的 `docs/` 修改與未追蹤素材（包含版本 1.4.0、正式印章 WebP、Hero 圖、備份／還原及護照相關內容）。這些不是已部署正式版本。
- 原測試分支 `91faa57…` 的 merge-base 為 `a595fa6…`，與正式部署基礎相同。因此「原測試站看起來舊」不是快取推論，而是它沒有包含本機未提交的新版工作內容。
- 新測試分支先完整複製本機現行 `docs/` 作為 commit `a196277`，再 cherry-pick iPhone 改善為 `4f4dcf0`，加上測試識別及獨立 cache commit `99c7aa6`，最後以空提交 `7942b81` 觸發 Pages 重建。

### 新測試站內容與隔離

- 首頁明示「iPhone 現地測試版 v1.4.0-ios-field.2」、建置日 `2026-12-12` 與基礎正式部署 SHA `a595fa6…`。
- `version.json` 為 `1.4.0-ios-field.2`；Service Worker cache key 為 `mazu-checkin-ios-field-v2`，與正式站不同；站點 origin 也不同。更新不會清除 IndexedDB、打卡、照片、心得或印章。
- 除有意不同的 `index.html`、`pilgrimage.js`、`version.json`、`sw.js` 外，測試工作樹其餘 `docs/` 檔案與資產均已比對為等同本機現行新版基線；包含 35 枚印章、Hero 圖、旅程／護照、封存、證書、問卷、備份／還原、宮廟資料、manifest 和更新機制。
- 實際線上檢查：Pages build 為 `7942b81…`、首頁測試標示與基礎 SHA 存在、`pilgrimage.js` 包含 `rearmRadius`、`maxLocationAgeMs` 及 JSON 記錄邏輯、版本與 cache key 一致；Service Worker 所列 55 個資產 URL 已可取得，其中 39 個二進位資產與測試工作樹 SHA-256 一致。

### 第二版測試分支回復方式

- 分支：`codex/iphone-pwa-field-test-v2`。
- worktree：`C:\Users\MiracleMind_Admin\.codex\worktrees\iphone-pwa-field-test-v2\mazu-checkin`。
- 測試遠端：`https://github.com/library1615-max/mazu-checkin-ios-field-test.git`；Pages 來源為 `codex/iphone-pwa-field-test-v2:/docs`。
- 若測試版需要回復至本次已驗證部署，將 Pages 來源維持或切回上述分支與 `/docs`，並以 commit `7942b81e5fc9187682b1c9dba0514b3ce147f831` 重新部署；回復前先確認 Pages build commit。不得以此操作修改正式 `main:/docs` 或正式網站。

### 尚未驗證／限制

- 上述是版本及靜態資產驗證，不是 iPhone 實機定位、音效、Wake Lock、打卡、背景／鎖屏或耗電測試。
- Safari/PWA 鎖屏或背景定位不應宣稱可靠；測試版僅會在回到前景時嘗試恢復監看。
- 正式 GitHub Pages 尚是 `a595fa6…`；本機 1.4.0 工作內容與測試站內容均未取得使用者授權推送至正式遠端或部署。

## 6B. v1.4.0 正式發布授權與部署紀錄

### 授權範圍

- 使用者已明確授權將已驗證的 iPhone 測試版本功能整合至正式 GitHub Pages；Android POC 維持不變。
- 發布前正式部署 SHA：`a595fa696bd97c847fadae0e22c7db54fbab843c`。
- 本機新版開發基線：`a196277`；iPhone 功能移植：`4f4dcf0`；測試站部署：`7942b81e5fc9187682b1c9dba0514b3ce147f831`。
- 正式資產整合 SHA：`0e629d3a34c0618d6d0f139b851c702e38e3f80f`。

### 備份與回復

- 已推送正式遠端註解 tag：`backup/pre-v1.4.0`，指向發布前正式 commit `a595fa696bd97c847fadae0e22c7db54fbab843c`。
- 回復時不得 force push。先將 `main` 以一般新 commit 回復到該 tag 的內容，再確認 GitHub Pages build commit 與線上資產；保留後續資料與歷史，不清除使用者瀏覽器資料。

### 正式整合內容

- 版本：`1.4.0`；Service Worker cache key：`mazu-checkin-v17`。已移除首頁「iPhone 現地測試版」標示，保留 iPhone 診斷面板、音效測試、Wake Lock、JSON 匯出與前景定位改善。
- 保留新版首頁與 Hero、35 枚正式 WebP 印章、護照、多年度巡禮、歷史封存、證書、問卷、備份／還原與既有宮廟資料。
- manifest 的 App ID、start_url、scope、名稱與圖示維持發布前結構；IndexedDB 仍為 `mazu-pilgrimage`、version 2。更新流程不得要求使用者移除 App 或清除資料。
- 已通過 JS 語法、JSON、manifest 結構、資料庫識別、版本／cache key、診斷 UI、測試標示移除與 diff whitespace 檢查。這些不等於 iPhone 現地或鎖屏背景定位實測。

### 部署與線上驗證結果

- 已以非 force push 將發行分支 fast-forward 推送至正式 `main`；發布前 `a595fa6…`，功能資產 Pages build commit 為 `fe31dc2359b264836f0562a3011b6623f7c36c2c`，狀態 `built`。後續交接紀錄 commit `50be098…` 已再次建置，未變更 `docs/` 資產。
- 線上正式網址已驗證 `version.json` 為 `1.4.0`、cache key 為 `mazu-checkin-v17`、`sw.js` 使用同一 key；首頁不含任何測試站標示，且包含診斷面板按鈕。
- 線上 `pilgrimage.js` 已驗證含 50m 規則、80m／30 秒重設、30 秒資料時效、前景恢復、音效啟用、Wake Lock 與本機 JSON 匯出邏輯。
- 已正規化比對線上與發行工作樹的核心文字檔（首頁、定位程式、version、Service Worker、旅程／護照／更新、manifest、宮廟資料）；Service Worker 的 55 個資產 URL 可取得，39 個二進位資產 SHA-256 與發行工作樹一致。
- 已安裝舊版 PWA 的更新路徑採既有 Service Worker waiting／使用者確認機制；未改 manifest identity、scope、start URL、IndexedDB 名稱或版本，未要求清除網站資料。實際使用者裝置更新流程仍待現地確認。

### 未驗證事項

- iPhone Safari 與加入主畫面 PWA 的實機定位、50m 提醒、80m／30 秒重設、音效、Wake Lock、打卡與 JSON 匯出尚待老師現地測試。
- iPhone 鎖屏／背景 GPS 不得宣稱可靠；iOS 原生背景定位 POC 尚未建立或驗證。

## 6C. v1.4.1 長鈴聲與抵達提醒改善（測試中）

### 現地回饋與根因

- 2026-12-12 老師於宮廟現地測試正式 v1.4.0：前景可見拍照打卡文字提醒；抵達與音效測試聲音過小；在廟前打開手機才聽到提醒；鎖屏背景定位與提醒尚未驗證成功。
- 舊實作沒有本機音檔，使用單一 `OscillatorNode` 約 0.46 秒，`GainNode` 峰值 0.16，且沒有重複播放、停止排程或可保存的音效設定；此為音量與辨識度不足的直接原因。

### 開發基線與測試內容

- 正式部署 SHA：`58118c37134da3d6499d01e8f38eb8ba55dbea25`；測試分支：`codex/v1-4-1-audio-test`；worktree：`C:\Users\MiracleMind_Admin\.codex\worktrees\v1-4-1-audio-test\mazu-checkin`。
- 音效功能移植 SHA：`33a51c5c2748ab8725ba84db1abf5229b8bc09d7`；測試部署 SHA：`0b837fd79f41c6a049e27aa428ca4f018812180e`，Pages 狀態 `built`。
- 新增原創離線 WAV：44.1kHz、單聲道、2 秒；峰值 21716／32767，保留響度但避免削波。以 `HTMLAudioElement` 音量（預設 100%）播放，無法突破手機系統音量。
- 每次鳴響 2 秒、間隔 0.5 秒；7 次為 17 秒、10 次為 24.5 秒。抵達與測試共用同一音檔、播放控制器與排程。
- 已新增本機保存的音效開關、0–100% App 內部音量、7／10 次設定、測試與停止按鈕；不允許重疊播放。
- 50m 抵達卡片顯示抵達標題、宮廟、距離、播放狀態、停止鈴聲、立即拍照打卡、稍後打卡。停止、打卡成功、停止巡禮、進背景或關閉音效都會取消目前與後續排程，不會停止 GPS 巡禮。
- 診斷名稱改為「定位與音效診斷」；JSON 追加播放次數、音效狀態、音量、AudioContext 狀態、失敗與手動停止原因、前景／背景事件。
- `version.json` 為 `1.4.1`，測試 cache key 為 `mazu-checkin-v18`；WAV、音效控制器與既有資產均列入 Service Worker 離線快取。宮廟座標、manifest identity、IndexedDB 名稱／version 與 Android POC 未變。

### 已完成測試與未驗證事項

- 已通過 JS 語法、JSON／cache key、WAV RIFF 結構、2 秒時長、峰值不削波、介面與停止邏輯靜態檢查。
- `node test/arrival-audio.test.mjs` 已驗證 7／10 次排程、手動停止後無後續排程、音效關閉時不啟動。這不是 iPhone 實機音量或瀏覽器播放驗證。
- 測試站 HTTPS／離線快取已驗證：核心文字檔與工作樹正規化比對一致，57 個快取資產可取得，WAV SHA-256 為 `85B596F09150D8F722F216546E1CB43161980DE8B52FD3E364FD1DB57D7F9940`。老師前景現地音量與抵達流程仍待驗證；鎖屏背景 GPS／音效仍不得宣稱可靠。
- 未經使用者確認，不得推送 v1.4.1 至正式 `main` 或正式 Pages。v1.4.0 回復 tag `backup/pre-v1.4.0` 與正式內容 tag `v1.4.0` 均保留。

## 6E. v1.4.1 音效選擇與音量控制（獨立測試已部署）

- 授權範圍：僅修改獨立測試分支 `codex/v1-4-1-sound-choice-test`；基線為已驗證測試 build `d9779a9ff99030a1c6cb7d427be9e4d268c6b414`，音效功能 commit 為 `b34f07378045a46200e5abc57dc1cffee909b308`。正式 `main`、正式 Pages、Android POC 未修改。
- 新增六個使用者提供 MP3：悠揚鐘聲、夢幻音樂盒、歡樂鈴聲、溫馨鋼琴、悠揚樂章、清脆祝福鈴；完整檔案隨測試站 Service Worker 快取。控制器只有一個 HTMLAudioElement，試聽與抵達使用同一來源與音量控制。
- 設定保存於 `localStorage` key `mazu_arrival_audio_v2`：鈴聲開關、六種選擇、0–100% 音量、7／10 次；預設為悠揚鐘聲、100%、10 次。播放中滑桿即時調整音量；切換、停止、關閉、打卡成功、停止巡禮或進入背景會取消當前及後續播放。
- 重播規則已由固定 2 秒改為等待每一段 MP3 觸發 `ended`，再等待 0.5 秒；因此完整播放時間視選定素材時長而定，不能再宣稱 17／24.5 秒固定總長。
- 六檔均為 MP3／ID3v2 檔頭，未發現可用的標題或版權／授權內嵌標籤。已記錄 SHA-256；其來源、作者、商用／App 散布與再散布權利尚未確認，因此僅限使用者授權之獨立測試，**不得正式部署或納入原生 App 發行包**，直到取得可保存的授權證據。
- 功能測試部署 commit：`5f5808b899c5a28b1cd5a144ebf877019ed4356b`；版本 `1.4.1-audio-choice.1`、cache `mazu-checkin-ios-field-v19`，測試網址維持 https://library1615-max.github.io/mazu-checkin-ios-field-test/ 。線上已比對控制器與工作樹一致，六檔均 HTTP 200、SHA-256 一致且列入 Service Worker。
- 已通過 JS 語法、控制器自動測試（六音源、完整播放後 0.5 秒、7／10 次、即時音量、停止、關閉）、Service Worker 64 項資產完整性檢查。尚未於 iPhone 實機確認 MP3 解碼、實際音量、使用者手勢、離線快取或背景／鎖屏行為。

## 6F. v1.4.1 巡禮日記 1,000 字測試（獨立測試已部署）

- 授權範圍：以 `3ec793217c674be64442d6e38d0e38103ac4e8e4` 的音效測試站為基線，建立 `codex/v1-4-1-journal-test`；正式網站、Android POC 與 iOS 原生 POC 未修改。
- 將心得從 100 提升到 1,000 個 grapheme；支援中文、英文、數字、標點、Emoji、換行與貼上。超過時顯示需刪除字數、禁止儲存而不截斷。既有日記可完整開啟，不會因超過新上限被刪除或截斷。
- 已更新輸入區、字數統計、儲存防護、既有打卡紀錄的編輯入口、使用說明、版本／cache 與 `PRODUCT_SPEC.md`；IndexedDB 結構、照片、印章、護照、證書與備份格式未變。備份／還原不含 100 字限制，既有長文仍保留。
- 測試分支功能提交：`3c14088b7fd69f601496d233f7569583a595cc68`；Pages 建置提交：`0f3b78229cadab964745fbb79944c57f8603e025`。測試版為 `1.4.1-journal.1`，Service Worker cache 為 `mazu-checkin-ios-field-v20`，網址為 https://library1615-max.github.io/mazu-checkin-ios-field-test/ 。線上已確認版本檔、字數限制程式、提示文字、cache key、音效資產清單與六檔 MP3 均為預期內容／HTTP 200。
- 自動測試通過 100、101、999、1,000、1,001 字，及中文、Emoji、換行與長篇貼上；尚未以真實手機中文輸入法、IndexedDB 實際備份／還原或 iPhone PWA 完整互動驗證。六個 MP3 與其未確認散布授權限制保持不變，仍不得正式發布。

## 7. 實機驗證計畫
### iPhone（版本稽核完成後優先）
Safari 開啟測試站 → iPhone 測試 → 啟用提醒音效 → 測試音效 → 視需要開啟 Wake Lock → 開始巡禮並允許精確定位 → 保持前景接近鎮瀾宮 → 確認提醒、音效與拍照打卡 → 匯出 JSON。再比較加入主畫面的 PWA 模式。記錄 iOS 版本、測試版本、精度、距離、時間、異常截圖。背景測試僅記錄限制，不宣稱可靠。

### Android（使用者有空時）
確認定位與持續通知；前景進入 50m；鎖屏 5、15、30–60 分鐘後接近目標；驗證聲音、震動、去重、80m/30 秒重設、耗電及匯出。先保留原省電設定，再視結果比較。須使用真實手機。

## 8. iOS 原生後續方向
獨立 Capacitor iOS／Swift POC：Core Location、CLLocationManager、Background Modes Location updates、定位用途說明、UNUserNotificationCenter、原生距離狀態機及本機紀錄。Windows 可維護程式並觸發 macOS CI；編譯、簽署及 TestFlight 需適當 macOS/Xcode 環境與 Apple 開發者憑證。TestFlight 不等於公開 App Store 上架。尚未建立 POC、未確認帳號或 CI 設定。不得使用假背景音訊規避限制。

## 9. 開發紀錄
| 日期 | 事件 | 結果／證據 |
|---|---|---|
| 2026-12-12 | Android POC 建置修正 | Debug APK 成功；使用者確認已安裝 |
| 2026-12-12 | iPhone PWA 改善與獨立部署 | 91faa57；Codex 回報部署成功 |
| 2026-12-12 | 使用者發現測試站疑似舊版 | 已完成稽核；根因及重建結果見第 6A 節 |
| 2026-12-12 | 建立 HANDOFF v1.0 | 初始交接文件，未寫入本機 Git 專案 |
| 2026-12-12 | 建立 AGENTS.md 與更新 HANDOFF v1.1 | 根目錄文件已建立；未推送正式遠端 |
| 2026-12-12 | iPhone 測試站版本來源稽核與重建 | 根因為原站未含本機未提交 PWA 1.4.0 工作內容；正式 Pages `a595fa6…`、新版測試 Pages `7942b81…`；線上資產已驗證，實機待測 |
| 2026-12-12 | HANDOFF v1.1 與 AGENTS 長期規範補強 | 補記第二版測試分支、worktree、回復方式及測試分支前四方稽核規則；僅更新根目錄文件，未推送 |
| 2026-12-12 | v1.4.0 正式發布授權與整合 | 已建立 `backup/pre-v1.4.0`、`v1.4.0` tag；資產整合 `0e629d3…`，正式 Pages `fe31dc2…` 已建置及線上驗證；實機待測 |
| 2026-12-12 | v1.4.1 長鈴聲測試實作 | 現地回饋為短促／偏小鈴聲；音效功能 `33a51c5…` 已完成，測試站部署與老師確認待完成；未改正式站或 Android POC |
| 2026-12-13 | v1.4.1 巡禮日記 1,000 字測試 | 建立獨立 `codex/v1-4-1-journal-test`；提高日記上限、增加編輯入口與邊界自動測試，待測試站部署與實機驗證；未改正式站、Android POC 或 iOS POC |
| 2026-12-13 | v1.4.1 音效選擇測試 | 建立獨立 `codex/v1-4-1-sound-choice-test`；六個使用者提供 MP3、選擇／音量／完整播放重複控制完成，等待測試站與授權確認；未改正式站 |

## 10. 每次交接必填（後續追加，不刪除歷史）
- 日期／執行者：
- 任務與使用者授權範圍：
- 正式部署 SHA／測試基礎 SHA／新 commit SHA：
- 修改檔案及原因：
- 實際執行命令與驗證證據：
- 已完成／未完成／阻礙：
- 部署網址及回復方式：
- 下一個唯一優先任務：

每次開始新對話先讀本文件，並以實際 Git／部署狀態核對。若文件與現況不一致，先記錄差異，不自行猜測或覆蓋正式版本。每次任務結束更新文件，未驗證事項明確標記。正式發布需另行取得使用者同意。
