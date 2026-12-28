# 房間聲學量測系統（REW 概念網頁版）

瀏覽器直接跑的房間聲學量測工具，概念參考 REW（Room EQ Wizard）：掃頻量測、頻率響應、RT60/EDT、瀑布圖、PEQ 建議。

**線上使用（主頁）**：https://tsengmo.github.io/rew-room-acoustics/

## 頁面結構（多頁式）

- `index.html` 主頁：產品介紹、功能入口卡片、APK/EXE 下載
- `calibrate.html` AI 自動校準精靈
- `dashboard/index.html` 量測主頁（掃頻/頻響/RT60/瀑布/相位/PEQ）
- `player.html` 播放端、`receiver.html` 接收端（雙裝置）
- `calc.html` 房間模態、`delay.html` 延時、`sub.html` 超低音
- `tools.html` 工具箱、`guide.html` 使用指南、`deploy.html` 部署指南
- 共用 `assets/style.css`、`assets/app.js` 與導覽列；真實模式預設不變

## 功能

- 🎙️ Log sweep 掃頻 20Hz–20kHz 播放 + 麥克風錄音（getUserMedia），反卷積求脈衝響應
- 📈 頻率響應曲線（log 頻軸，1/6、1/3、1/12 octave smoothing 切換）
- 📄 UMIK 校正檔（.txt）載入套用，頻率點內插
- ⏱️ RT60 / EDT（Schroeder 積分，63Hz–8kHz 八個倍頻程）
- 🌊 瀑布圖 Waterfall（20Hz–5kHz 時間衰減）
- 🎛️ 低頻峰 PEQ 建議表（頻率 / Q / 增益），可匯出 REW 格式參數檔；頻率響應可匯出 CSV
- 🎙️ 開頁即真實量測介面，未量測前圖表顯示等待量測，不顯示假數據；示範數據藏在模式選單第二項，明確標示非真實量測
- 繁體中文 UI、響應式、淺/深色自動切換

## UMIK-2 設定

1. UMIK-2 接 USB，麥克風架耳位、朝天花板
2. 到 miniDSP 官網用機身序號下載校正檔，朝天花板選 `_90deg` 版
3. 本頁載入校正檔，切換「實機量測」，允許麥克風權限
4. 先把音量轉小，量測音量約 75 dB SPL，左右聲道分開量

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

參考聲學覺醒（Acoustic Wake）AI 音響校準概念的一鍵流程：選系統類型（2.0 / 2.1 / 5.1 / 耳機）與量測位置數 → 自動掃頻真實量測→ 自動分析評分 → PEQ＋擺位/分頻建議（繁中白話說明原因）→ 校準前後曲線對比 → 匯出報告（HTML / JSON）與 PEQ 參數（WiiM 逐組輸入格式、Equalizer APO 格式）。

### 評分邏輯（透明公開，0–100）

綜合分 = 低頻平坦 30% + 中高頻平坦 20% + 殘響 20% + 清晰度 15% + 駐波峰 15%，各項 0–100：

- 低頻平坦：30–300Hz 頻響偏差 RMS，每 1dB 扣 12 分
- 中高頻平坦：300Hz–8kHz 偏差 RMS，每 1dB 扣 15 分
- 殘響：250Hz–4kHz RT60 平均，理想 0.4 秒，每偏離 0.1 秒扣 16 分
- 清晰度：C50，-5dB 為 0 分、+5dB 為 100 分線性換算
- 駐波峰：25–300Hz 偵測到的峰（>3dB），每個扣 14 分

PEQ 後曲線為高斯模型預測（依頻率/Q/增益），非實測；套用後請重測驗證。多位置量測目前模擬以單點示範，實機逐位置量測平均為後續工作。評分是相對參考，不是音質絕對標準。

## 聲學覺醒台灣版功能

參考聲學覺醒（sxjx.fun）全部可用功能做成繁中台灣版（它 404 的工具我們做真的）：

- 📱 雙裝置模式：播放端（發掃頻/校準音訊 WAV 下載）/接收端（耳位錄音反卷積量測）分頁流程引導
- 🎧 耳機專用模式引導、手機麥克風注意事項（高通/降噪/低頻不可靠，精確量測用 UMIK）
- 🏠 房間模態進階診斷：RT60＋房間尺寸＋聆聽位/音源座標 → Schroeder 頻率、駐波/相位抵消診斷卡、DSP 衰減建議、裝修建議
- ⏱️ 延時計算器（左右距離→延時 ms）、聲場測試（左右/中央定位粉紅噪音）
- 🔊 超低音調試：定頻/掃頻 20–120Hz/相位 0°180° 交替/分頻建議、聽感五級記錄曲線、CSV/WAV 匯出
- 🧪 RT60 即時量測（拍手衰減 T20/T30）、最小相位估算（cepstrum 近似）、RTA 瀑布、音調儀（自相關音高）、數據解析（上傳 JSON/CSV）
- 🛠️ 部署指南：HiFi/車載原廠 EQ/改裝 DSP/桌面近場分場景步驟
- 🕘 歷史記錄（localStorage，存/刪/報告 HTML 匯出）
- 🧰 工具箱：分頻計算（Butterworth L/C）、Sabine 公式、立體聲定位夾角、喇叭擺位、EQ 模擬（三段滑桿曲線）、噪音分析（Leq/頻段）、SPL 計

誠實註明：雙裝置藍牙播放有延遲只適合相對比較；最小相位為 cepstrum 近似；手機麥低頻與絕對聲壓不可靠；實機仍待 UMIK-2 驗證。
