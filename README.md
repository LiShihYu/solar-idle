# 太陽能電廠

在瀏覽器裡玩的放置遊戲：從一片太陽能板開始，靠賣電賺錢，把整條街的屋頂一片一片蓋滿。

試玩：https://lishihyu.github.io/solar-idle/

## 玩法

- 太陽能板會自動發電並賣出，每 kWh 0.5 元
- 用賺來的錢買太陽能板，或升級發電效率，價格會越來越高
- 天氣每隔 20 到 60 秒隨機變換，晴、多雲、雨的機率相同，發電量依序為 100%、60%、25%
- 遊戲速度可切換 1×、2×、3×，預設 2×
- 累積發電 50,000 kWh 即達成目標，之後可以繼續玩
- 進度每 10 秒存在瀏覽器裡；關掉遊戲後仍會發電，最多計算 8 小時，且不受遊戲速度影響

以電腦瀏覽器為主。詳細規則見 [docs/design.md](docs/design.md)。

## 使用技術

- TypeScript、Vite
- Vitest：測試遊戲數值計算、存檔與屋頂配置
- SVG：街景以程式繪製，沒有使用圖片檔
- GitHub Actions、GitHub Pages：自動測試與部署

## 在本機執行

需要 Node.js 24。

```sh
git clone https://github.com/LiShihYu/solar-idle.git
cd solar-idle
npm ci
npm run dev
```

開啟 http://localhost:5173/solar-idle/ 。

```sh
npm test        # 執行測試
npm run build   # 檢查型別並產生 dist
```

## 開發方式

本專案使用 [Claude Code](https://claude.com/claude-code) 協助開發。
