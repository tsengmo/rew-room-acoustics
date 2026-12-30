# 聲島 SoundIsland — 台灣聲學量測與自動校準

<p align="center"><img src="assets/logo.svg" alt="聲島 SoundIsland logo" width="180"></p>

> Logo：黑金島嶼由 EQ 頻響柱組成，聲波漣漪環繞、岸線在下；`assets/logo.svg` 為圖示原檔，`assets/logo-mark.svg` 為透明標誌，`assets/splash.svg` 為啟動畫面。Web favicon／主頁／開機 splash、EXE 圖示與 APK 圖示／splash 皆由同一原檔產生。

## ⬇ 下載（最新版 v1.5.5）

- **Windows EXE**：[rew-room-acoustics-win-x64.exe](https://github.com/tsengmo/rew-room-acoustics/releases/download/v1.5.5/rew-room-acoustics-win-x64.exe)
- **Android APK**：[rew-room-acoustics-android.apk](https://github.com/tsengmo/rew-room-acoustics/releases/download/v1.5.5/rew-room-acoustics-android.apk)
- **SHA256SUMS**：[SHA256SUMS.txt](https://github.com/tsengmo/rew-room-acoustics/releases/download/v1.5.5/SHA256SUMS.txt)（下載後 PowerShell 執行 `Get-FileHash .\rew-room-acoustics-win-x64.exe` 對照）
- **全部版本**：https://github.com/tsengmo/rew-room-acoustics/releases
- **網頁版直接用**：https://tsengmo.github.io/rew-room-acoustics/ （報告產生器：https://tsengmo.github.io/rew-room-acoustics/report.html ）

v1.5.5：修正 Android 麥克風權限（補上 MODIFY_AUDIO_SETTINGS，量測按鈕不再跳 Permission denied）、App 名稱改為「聲島 SoundIsland」、啟動改黑底。AI 自動校準、PEQ 匯出、lab/acom/sub/delay 進階工具與測量報告。v1.4.0 報告產生器支援施工前／施工後 REW `.mdat` 分開匯入，自動計算 RT60/C50/C80，自動產生 RT60 Decay 瀑布圖，RT60 各頻段改 XY 散布圖，PDF 預設檔名為「{地點}測量報告」。

聲島 SoundIsland 是瀏覽器直接跑的台灣聲學量測與自動校準工具（量測概念參考 REW / Room EQ Wizard）：掃頻量測、頻率響應、RT60/EDT、瀑布圖、PEQ 建議。

**線上使用（主頁）**：https://tsengmo.github.io/rew-room-acoustics/

## 頁面結構（多頁式）

- `index.html` 主頁：產品介紹、功能入口卡片、APK/EXE 下載
- `calibrate.html` AI 自動校準精靈
- `dashboard/index.html` 量測主頁（掃頻/頻響/RT60/瀑布/相位/PEQ）
- `player.html` 播放端、`receiver.html` 接收端（雙裝置）
- `calc.html` 房間模態、`delay.html` 延時、`sub.html` 超低音
- `report.html` 聲場測量報告產生器（施工前後 REW `.mdat` 匯入、RT60/C50/C80、Decay 瀑布圖、XY 散布圖、施工前後照片、自動分析文字、主要匯出 PDF/DOCX、HTML 次要）
- `tools.html` 工具箱、`guide.html` 使用指南、`deploy.html` 部署指南
- 共用 `assets/style.css`、`assets/app.js` 與導覽列；真實模式預設不變

## 功能

- 🎙️ Log sweep 掃頻 20Hz–20kHz 播放 + 麥克風錄音（getUserMedia），反卷積求脈衝響應
- 📈 頻率響應曲線（log 頻軸，1/6、1/3、1/12 octave smoothing 切換）
- 🎙️ 量測麥克風預設：miniDSP UMIK-1、UMIK-2、Dayton Audio iMM-6C（USB-C）與手機／一般麥克風，選擇會記住，量測與 AI 報告會記錄所用麥克風
- 📄 序號校正檔（.txt/.csv/.cal）載入套用，頻率點對數內插，依 REW 慣例相減麥克風增益響應；UMIK Sens Factor 換算 SPL
- ⏱️ RT60 / EDT（Schroeder 積分，63Hz–8kHz 八個倍頻程）
- 🌊 瀑布圖 Waterfall（20Hz–5kHz 時間衰減）
- 🎛️ 低頻峰 PEQ 建議表（頻率 / Q / 增益），可匯出 REW 格式參數檔；頻率響應可匯出 CSV
- 🎙️ 開頁即真實量測介面，未量測前圖表顯示等待量測，不顯示假數據；示範數據藏在模式選單第二項，明確標示非真實量測
- 繁體中文 UI、響應式、淺/深色自動切換

## 量測麥克風預設（UMIK-1 / UMIK-2 / iMM-6C）

量測頁與 AI 校準頁先選「量測麥克風預設」，再載入該支麥克風序號的校正檔：

| 麥克風 | 介面 | 頻響（校正後） | 取樣率 | 校正檔 |
|---|---|---|---|---|
| miniDSP UMIK-2 | USB-C，1/2 吋全向電容，最大 125dB SPL | 20Hz–20kHz | 44.1–192kHz（聲島以 48kHz 量測） | 序號 0°／90° 兩檔 |
| miniDSP UMIK-1 | USB（原版 Mini-B／v2 USB-C），6mm 全向，最大 133dB SPL | 20Hz–20kHz ±1dB | 48kHz 固定 | 序號 0°／90° 兩檔 |
| Dayton Audio iMM-6C | USB-C 直插手機／平板／電腦，6mm 全向，附 3.5mm 輸出，最大 120dB SPL | 18Hz–20kHz ±0.5dB | 依裝置（聲島以 48kHz 處理） | 序號單一校正檔（.txt/.csv） |

1. UMIK-1/2：接 USB、架耳位朝天花板，到 miniDSP 官網用機身序號下載校正檔，朝天花板選 `_90deg` 版、朝喇叭選 0° 版；SPL 由校正檔 Sens Factor 換算
2. iMM-6C：直插手機／平板 USB-C，支架撐起、麥頭勿遮擋，到 Dayton Audio 官網用序號下載校正檔；3.5mm 輸出可接音響播掃頻，一機收發（台灣購買：DigiLog 聲響實驗室 https://digilog.tw/products/3359 ）
3. 本頁選預設、載入校正檔，切換「實機量測」，允許麥克風權限
4. 先把音量轉小，量測音量約 75 dB SPL，左右聲道分開量；換麥克風或朝向時換對應校正檔

## 誠實驗證狀態

- ✅ 模擬模式：JS 語法檢查通過；反卷積、頻率響應、RT60 演算法以模擬脈衝響應在 Node 驗證
- ⚠️ 實機量測：**尚未實機驗證**（UMIK-2 實測待進行）
- ⚠️ 瀏覽器量測精度受音效裝置、系統音訊處理（AGC/降噪需關閉）、取樣率與時鐘同步影響，不等同 REW 桌面版 + 校正麥克風的專業精度；結果適合相對比較（擺位/EQ 前後對照），絕對聲壓未校正

## 本地使用

直接用瀏覽器開啟 `index.html` 即可（實機量測需 HTTPS 或 localhost 才能用麥克風）。

## 授權

MIT License © 曾默 / tsengmo

## 補充功能（對照 REW 官方 help 文件）

已讀官方 help：Making Measurements、SPL and Phase、Distortion、Group Delay、RT60、Clarity、Waterfall、Spectrogram、Impulse/Impulse Graph、SPL Meter、Signal Generator、RTA、EQ Window、Room Simulator、Overlays、Minimum Phase、Limits of EQ、Cal Files、SPL Calibration。

新增：相位/群延遲圖、脈衝/ETC 包絡、聲譜圖 Spectrogram、THD 估計、C50/C80/D50 清晰度、目標曲線（平坦/House/傾斜）、量測 JSON 存檔/載入多曲線疊圖、房間模式計算器（軸向/切向/斜向）、訊號產生器（正弦/粉紅/白噪音/方波/掃頻）、RTA 即時頻譜、SPL 計（Slow/Leq/Peak，UMIK Sens Factor 偏移）。

未做（瀏覽器限制或進階）：阻抗量測、Thiele-Small、最小相位生成、burst decay、stepped sine、multi-input、AV 處理器通訊。THD 為估計值，精確量測用單音+RTA。

## 🤖 AI 自動校準精靈

一鍵 AI 音響校準流程：選系統類型（2.0 / 2.1 / 5.1 / 耳機）與量測位置數 → 自動掃頻真實量測→ 自動分析評分 → PEQ＋擺位/分頻建議（繁中白話說明原因）→ 校準前後曲線對比 → 匯出報告（HTML / JSON）與 PEQ 參數（WiiM 逐組輸入格式、Equalizer APO 格式）。

### 評分邏輯（透明公開，0–100）

綜合分 = 低頻平坦 30% + 中高頻平坦 20% + 殘響 20% + 清晰度 15% + 駐波峰 15%，各項 0–100：

- 低頻平坦：30–300Hz 頻響偏差 RMS，每 1dB 扣 12 分
- 中高頻平坦：300Hz–8kHz 偏差 RMS，每 1dB 扣 15 分
- 殘響：250Hz–4kHz RT60 平均，理想 0.4 秒，每偏離 0.1 秒扣 16 分
- 清晰度：C50，-5dB 為 0 分、+5dB 為 100 分線性換算
- 駐波峰：25–300Hz 偵測到的峰（>3dB），每個扣 14 分

PEQ 後曲線為高斯模型預測（依頻率/Q/增益），非實測；套用後請重測驗證。多位置量測目前模擬以單點示範，實機逐位置量測平均為後續工作。評分是相對參考，不是音質絕對標準。

## 雙裝置與工具集功能

雙裝置流程與工具集（繁中台灣用語）：

- 📱 雙裝置模式：播放端（發掃頻/校準音訊 WAV 下載）/接收端（耳位錄音反卷積量測）分頁流程引導
- 🎧 耳機專用模式引導、手機麥克風注意事項（高通/降噪/低頻不可靠，精確量測用 UMIK-1/2 或 iMM-6C）
- 🏠 房間模態進階診斷：RT60＋房間尺寸＋聆聽位/音源座標 → Schroeder 頻率、駐波/相位抵消診斷卡、DSP 衰減建議、裝修建議
- ⏱️ 延時計算器（左右距離→延時 ms）、聲場測試（左右/中央定位粉紅噪音）
- 🔊 超低音調試：定頻/掃頻 20–120Hz/相位 0°180° 交替/分頻建議、聽感五級記錄曲線、CSV/WAV 匯出
- 🧪 RT60 即時量測（拍手衰減 T20/T30）、最小相位估算（cepstrum 近似）、RTA 瀑布、音調儀（自相關音高）、數據解析（上傳 JSON/CSV）
- 🛠️ 部署指南：HiFi/車載原廠 EQ/改裝 DSP/桌面近場分場景步驟
- 🕘 歷史記錄（localStorage，存/刪/報告 HTML 匯出）
- 🧰 工具箱：分頻計算（Butterworth L/C）、Sabine 公式、立體聲定位夾角、喇叭擺位、EQ 模擬（三段滑桿曲線）、噪音分析（Leq/頻段）、SPL 計

誠實註明：雙裝置藍牙播放有延遲只適合相對比較；最小相位為 cepstrum 近似；手機麥低頻與絕對聲壓不可靠；實機仍待 UMIK-2 驗證。

## 進階技術層（assets/pro.js）

自創實作補進：

- 🎯 雙觸發同步：掃頻頭尾嵌入 1kHz 觸發音 0.5s（間隔 0.25s），接收端歸一化互相關定位（6 倍降採樣粗定位＋全精度精定位，雙峰配對防抓錯），算時鐘漂移 ppm，windowed-sinc 重採樣補償；漂移分級 <100 優秀／100–300 良好自動補償／300–500 警告／>500 拒絕量測。Node 模擬驗證：注入 200ppm 漂移測得 201ppm。
- 〰️ 對數掃頻逆濾波反卷積（時間反轉＋幅度衰減補償）、Hann 窗、可變倍頻程平滑（低頻 1/48 → 高頻 1/6）、對數均勻重採樣 500 點；訊號品質評分（SNR＋漂移，<50 不可靠）。
- 🛡️ 波節保護：群延遲異常峰偵測（>3 倍 MAD），相位抵消谷 EQ 補償上限 +3dB、一般凹陷 +6dB，只壓峰為主。
- 🎯 動態目標曲線（Golden Reference 概念自創）：依房間體積/RT60 估計房間增益，低頻允許偏離、中頻收斂、高頻平滑滾降，量測頁目標選單可選。
- 🧪 專業解析頁 lab.html：參考曲線庫（哈曼/B&K/X-Curve/車載/耳機/等響度，公開目標概念近似）、±6/12/24dB 範圍切換、1kHz 對齊、報告 JSON/CSV 匯入疊圖、圖表 PNG 與數據 CSV 匯出。
- 📡 聲學通訊 acom.html：多頻 FSK（SYNC 1200／START 1500／資料 2000–5000 步進 200／END 5500Hz，每符號 40ms）文字音頻編碼發送、麥克風接收解碼（幀穩定濾波＋狀態機）、WAV 匯出。
- 📖 使用指南圖文頁（雙裝置流程圖、聆聽位擺位圖、常見失敗排查）；主頁 SYSTEM BOOTING 開機動畫（參數列表，點擊跳過，session 內只播一次）。


## 功能

基本量測、測量報告（RT60/C50/C80、施工前後照片與圖表）、AI 自動校準、PEQ 匯出與進階工具（lab/acom/sub/delay）皆可直接使用。Web / APK / EXE 功能一致。
