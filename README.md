# 房間聲學量測系統（REW 概念網頁版）

瀏覽器直接跑的房間聲學量測工具，概念參考 REW（Room EQ Wizard）：掃頻量測、頻率響應、RT60/EDT、瀑布圖、PEQ 建議。

**線上使用**：https://tsengmo.github.io/rew-room-acoustics/dashboard/

## 功能

- 🎙️ Log sweep 掃頻 20Hz–20kHz 播放 + 麥克風錄音（getUserMedia），反卷積求脈衝響應
- 📈 頻率響應曲線（log 頻軸，1/6、1/3、1/12 octave smoothing 切換）
- 📄 UMIK 校正檔（.txt）載入套用，頻率點內插
- ⏱️ RT60 / EDT（Schroeder 積分，63Hz–8kHz 八個倍頻程）
- 🌊 瀑布圖 Waterfall（20Hz–5kHz 時間衰減）
- 🎛️ 低頻峰 PEQ 建議表（頻率 / Q / 增益），可匯出 REW 格式參數檔；頻率響應可匯出 CSV
- 🧪 模擬模式（預設開）：模擬房間駐波響應，無麥克風也能看完整流程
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

直接用瀏覽器開啟 `dashboard/index.html` 即可（實機量測需 HTTPS 或 localhost 才能用麥克風）。

## 授權

MIT License © 曾默 / tsengmo
