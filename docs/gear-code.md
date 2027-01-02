# 裝備代碼格式（第 2 版）

裝備代碼是一段文字，記錄一個《瑪奇》台服角色的裝備、技能與素質，可以貼到[魔古工坊的裝備模擬](https://mabinogi.moguforge.com/gear/)。這份文件寫給要產生或讀取代碼的軟體作者。

欄位的實際檢查規則以 `public/_shared/gear/normalize.js` 為準，metadata 的白名單以 `public/_shared/gear/keys.js` 為準。

## 外觀

```
mogugi-gear:<版本>:<內容>
```

- `mogugi-gear:` 是格式名稱，任何軟體產生的代碼都用它，不代表由 mogugi 產生。
- `<版本>` 是格式版本，目前是 `2`。
- `<內容>` 是 JSON 壓縮後的文字，只含英數、`-`、`_`。

## 編碼

1. 把資料寫成 JSON（UTF-8）。
2. 用 raw DEFLATE 壓縮（RFC 1951，沒有 zlib 或 gzip 的檔頭）。
3. 轉成 base64url（RFC 4648 第 5 節），去掉結尾的 `=`。
4. 前面加上 `mogugi-gear:2:`。

```js
import { deflateRawSync, inflateRawSync } from 'node:zlib';

const encode = (gear) => `mogugi-gear:2:${deflateRawSync(JSON.stringify(gear)).toString('base64url')}`;
const decode = (code) => JSON.parse(inflateRawSync(Buffer.from(code.split(':')[2], 'base64url')));
```

代碼是別人貼來的文字，讀取時請限制大小，並把內容當成不可信的資料，顯示前要跳脫。魔古工坊的上限是整段文字 1,048,576 字元、解壓後 2,097,152 位元組。

也可以做成連結：`https://mabinogi.moguforge.com/gear/#<完整代碼>`。代碼要放在 `#` 後面，瀏覽器不會把這一段送到伺服器。

## 分享短網址

貼上代碼或打開 `/gear/#…` 時，代碼不會送到伺服器。玩家在頁面上按「分享」時才會送出，換成 `https://mabinogi.moguforge.com/g/<短碼>`，知道網址的人都看得到內容。

頁面送出的是解開後的 JSON。伺服器不直接存送來的內容，會逐欄檢查、過濾，再自己產生代碼（`src/gear/clean.js`）：

- 只留 `normalize.js` 認得的欄位，metadata 再過一次白名單。
- 不存 `pets` 與 `source`；`capturedAt` 不是正確時間就拿掉。
- `name` 預設保留，去掉控制字元，最多 32 字。玩家勾「匿名」時不送出也不存；頁面、標題與預覽圖改用「秘法名稱_4 位數字」稱呼，例如「聖詠者_4821」，沒有秘法時是「角色_4821」。數字由短碼算出，同一個網址永遠相同，不寫進代碼。
- 秘法的編號另存一欄，給標題與站方後台的清單用。
- 一起存頁面上的調整，例如武器組、技能段位、提升效益的試算（`public/_shared/gear/adjust.js`）。普洛貓手填的內容不存。

過濾後的裝備與調整完全相同時，不論誰分享都是同一個網址。`capturedAt` 也算在內，所以重新產生的代碼會是新的網址。分享不能自行刪除，180 天沒有人打開才會消失。

### 預覽圖

分享後，玩家的瀏覽器會把綜合資訊畫成一張 1200×630 的 JPEG 並上傳，貼到 Discord 時顯示。圖上有角色名稱（匿名時是上述的稱呼）、秘法、主要數值、遺物、歐甘與招式倍率。

- 每個短網址只收一張，第一張存好後不能更換。還沒有圖的分享，誰打開就由誰的瀏覽器補畫。
- 伺服器只檢查格式、尺寸與大小（300 KB 以內），不檢查圖片內容。站方可以移除圖片，移除後不再收新的，改用網站的固定圖片。
- 有調整無法還原時不畫圖。

## 版本規則

- JSON 裡的 `v` 必須是數字，而且和前綴的版本相同，不同時視為內容損壞。
- 只增加欄位時不升版本，讀取時請忽略不認得的欄位。改變既有欄位的意思才會升版本。
- 格式版本和軟體版本無關，軟體改版只要改 `source.version`。
- 魔古工坊目前可讀第 1 版。第 1 版沒有 `source`，改用頂層的文字欄位 `mogugi` 記 mogugi 的版本，其餘欄位相同。新的代碼請用第 2 版。

## 省略、空的與格式不對

- **沒讀到就省略欄位**，不要填 0 或空清單。
- **讀到了但沒有**，用該欄位的空值：清單用 `[]`，其他見各欄位說明。
- 格式不對的欄位當作沒讀到，不影響其他欄位。例外是 `skillRanks` 的壓縮寫法有錯時，整份代碼視為損壞。

## 欄位

除了 `v`，其他欄位都是選填；缺少的部分，頁面就不計算或不顯示。id 都是遊戲內的編號，數值是遊戲內的單位，例外另外註明。

### 基本

| 欄位 | 內容 |
|---|---|
| `v` | **必填**，數字 `2` |
| `source` | `{ app, version }`，產生代碼的軟體。`app` 是代號，1 到 32 個英數字或 `-`；`version` 是軟體自己的版本，1 到 32 字，不可含控制字元或只有空白。兩個都要有，否則整個當作沒有。只供顯示與查問題，不能當成來源證明 |
| `capturedAt` | 產生時間，ISO 8601，例如 `2026-12-26T21:00:00+08:00` |
| `metaRule` | 數字。`2` 表示 metadata 依 `trimItemMeta()` 的規則帶出所有允許的數字；`3` 表示 `conditions` 的 `params` 與 `farm` 的 `text` 也依 `trimStateParams()`、`trimFarmText()` 帶出 |
| `name` | 角色名稱 |

### 角色

| 欄位 | 內容 |
|---|---|
| `panel` | 角色面板：`charType`、`level`、`cumulatedLevel`、`dualWield`、`weaponSet`（使用中的武器組，`0` 是 I、`1` 是 II，沒讀到就省略）、`limits`（各素質上限）、`parts`（各素質的組成，依位置，讀不到的位置是 `null`）等 |
| `profile` | `supportRace`、`trainingTalent`、`age`、`rebirths`、`maxLevel`、`titles: { titleId, optionTitleId }`、`talent: { grandmasterTalentId, ownedTitleIds }`、`multiClass: { currentClassId, classes: [{ classId, exp, arcanaLevel, awakeningExp }] }` |
| `skillRanks` | `{ 技能 id: 段位 }`，段位 0 到 100 的整數。戰鬥特性也在這裡（技能 58000～58018、58200～58202）。也可以用壓縮寫法 `{ 段位: [第一個 id, 和前一個的差, …] }`，見 `ranks.js` |
| `conditions` | `[{ id, params, temp }]`，身上的狀態，見「身上的狀態」 |
| `blessing` | 布蘿妮的祝福階數，0 到 4，0 是沒有 |

### 裝備

| 欄位 | 內容 |
|---|---|
| `items` | `[{ pocket, item }]`，身上的裝備。`pocket` 是裝備欄位編號 |
| `totems` | 同 `items`，只放啟用中的圖騰 |
| `egoWeapons` | `[{ pocket, type, options, level }]`，精靈武器。`level` 選填，是武器的精靈等級，1 到 100 的整數；格式不對時只拿掉 `level`。`extraSets` 各組的 `egoWeapons` 相同，`pocket` 換成 `slot` |
| `comboCard` | `[{ skill, bonus }]`，使用中的連續技能卡片，見「連續技能卡片」 |
| `ogham` | `[{ kind, level, slot, options }]`，歐甘符文 |
| `farm` | `[{ facility, text }]`，浪漫農場的設施。`text` 是設施的 metadata 經過 `trimFarmText()`：規則和狀態的 `params` 相同，數值都留下，拿掉建造與採集的時間。寵物小屋的 `PHSLOT<n>` 只留寵物的種族 id 與後面一個數字，寫成 `,490122,220`，空字串是沒有寵物 |
| `magicCircles` | `{ setsAt, sets }`，四組魔法陣，每組三格 `{ ability, level }` 或 `null` |
| `stardust` | `{ grade, levels, enabled, supportDamage }`，星塵；`supportDamage` 的單位是 % |
| `extraSets` | 額外裝備欄，規則較多，見 `keys.js` 的說明 |

`item` 必須有 `id`，其他常用欄位：`attackMin`、`attackMax`、`balance`、`defense`、`protection`、`enchantPrefix`、`enchantSuffix`、`special: { type, level }`、`metalware: [{ id, level }]`、`awakening: [{ code, level }]`、`metadata`，以及效果清單 `prefixEffects`、`suffixEffects`、`blessEffects`、`relicEffects`、`artisanEffects`、`upgradeEffects`、`fireEffects`（每項 `{ code, value }`，有條件時加 `cond: { func, a, b }`）。

`metadata` 是遊戲的 `KEY:型別:值;…` 文字，**一定要先用 `keys.js` 的 `trimItemMeta()` 過濾**：原始內容可能有其他玩家的名稱與 EID。

### 身上的狀態 `conditions`

`[{ id, params, temp }]`，例如 `[{ "id": 511, "params": "SSAD:4:12;", "temp": true }, { "id": 747, "params": "" }]`。

- **所有狀態都要列出**，包括戰場的序曲、攻擊力增加這類增益。`panel` 請照遊戲送出的值輸出，**不要先扣掉增益**，由讀取的網頁處理。
- `params` 是遊戲送出的參數，經過 `trimStateParams()`。它只看值的樣子，不看是哪個狀態、哪個名稱，所以遊戲新增的增益也會帶出數值：
  - 留下：整數部分 8 位以內的數字、`true` 與 `false`、以逗號分隔的數字、空值。
  - 拿掉：時間、EID、人名與魔法陣的外觀編碼。不認得的名稱會留下名稱、值留空，看得出少了什麼。
- `temp` 選填，`true` 表示狀態有結束時間，也就是暫時的。只放是不是，不放結束時間。
- 戰吼在遊戲裡沒有對應的狀態，用 mogugi 自訂的編號 `900206`，`params` 填空字串。
- 沒讀到狀態時整個省略，讀到了但沒有是 `[]`。

### 星盤與卡牌 `astrology`

```js
{
  active: 1,                         // 使用中的組，0 到 3，0 是第 1 組
  charts: [ 組, 組, null, null ],     // 固定四組，沒有內容的組是 null
  deck: [6, 1, 0, 14, 20],           // 固定五格的卡片 id，0 是空格，順序與重複都保留
  cardLevels: [30, 25, …]            // 固定 22 個，依序是卡片 1 到 22 的等級
}
```

每一組是 9 個陣列，依下面的技能順序，內容是效果 id，0 是空格：

| 技能 id | 27200 | 27201 | 27202 | 27203 | 27204 | 27205 | 27206 | 27208 | 27210 |
|---|---|---|---|---|---|---|---|---|---|
| 格數 | 4 | 7 | 6 | 7 | 7 | 7 | 7 | 3 | 5 |

- 四個欄位各自選填，長度或內容不對的欄位各自當作沒讀到。
- 沒有星盤是 `charts` 四個 `null`；沒有放卡片是 `deck` 五個 `0`。
- 卡片等級 0 是未持有還是 0 級，目前不確定，請不要自行解讀。

### 寵物 `pets`

`[{ race, level, cumulatedLevel }]`，例如 `[{ "race": 524, "level": 65, "cumulatedLevel": 1200 }, { "race": 169 }]`。

- 範圍是**整個帳號**的寵物，不是單一角色。
- `race` 是種族 id，必填，大於 0；同一種族可以重複。
- `level` 選填，寵物目前的等級，單位是級，0 到 65535 的整數。
- `cumulatedLevel` 選填，寵物的累積等級，單位是級，0 到 4294967295 的整數。填遊戲送出的原始值，**不含目前等級**，不要自己加總。0 是有效值，和省略（沒讀到）不同。
- 兩個等級格式不對時，只拿掉那一個欄位。
- 最多 500 隻。超過，或任何一隻沒有正確的 `race`，整份清單當作沒讀到。
- 遊戲只在登入時送出這份清單：沒讀到就省略，沒有寵物是 `[]`。

### 娃娃背包 `dolls`

`{ owned, active }`，例如 `{ "owned": [2083, 2083, 5530172], "active": [5530172] }`。都是娃娃背包的**道具 id**，不放娃娃的編號或名稱。

- `owned` 必填：角色身上的全部娃娃背包，**不含銀行**，順序不拘。同一種有幾個就列幾次，沒有是 `[]`。
- `active`：召喚中的娃娃背包。`[]` 是沒有召喚；`null` 是有召喚但不知道是哪一個；省略是沒讀到有沒有召喚。
- 沒讀到身上的娃娃背包時，整個 `dolls` 省略。
- 兩份清單各最多 500 個，id 是大於 0 的整數。`owned` 不對時整個 `dolls` 當作沒讀到，只有 `active` 不對時只拿掉 `active`。
- 召喚中的加成已經在 `panel` 的數值裡，請照遊戲送出的值輸出，不要扣掉。

### 連續技能卡片 `comboCard`

`[{ skill, bonus }]`，例如 `[{ "skill": 54103, "bonus": 0 }, { "skill": 54101, "bonus": 10 }, { "skill": 54105, "bonus": 12 }, { "skill": 54103, "bonus": 15 }]`。

- 只放**使用中的那一張**，依段數順序，4 到 6 段。不放道具 id、名稱、EID 與時間，也不放其他卡片。
- `skill` 是技能 id，1 到 65535。遊戲存成 16 位元有號數，負值要先加 65536。
- `bonus` 是遊戲存的原值，也就是該段**自己加的 %**，0 以上的整數。實際獎勵由讀取端從第 1 段累加：上例依序是 0、10、22、37%。每張卡的 % 不同，不能寫死。
- 沒讀到卡片就省略；讀到了但沒有使用中的卡是 `[]`。
- 任何一段不對，整個欄位當作沒讀到。

## 隱私規則

代碼會被貼到公開的地方，產生時請遵守：

- 除了角色自己的 `name`，不放任何人名：物品的製作者、擁有者、設計者，以及寵物名稱都不行。
- 不放任何 EID（角色、物品、寵物），也不放帳號資料。
- 不放看得出遊玩時間的時間戳記，例外是 `capturedAt`、`magicCircles.setsAt` 與工匠改造的到期時間。
- 物品的 metadata 只放 `trimItemMeta()` 留下的內容，狀態的 `params` 只放 `trimStateParams()` 留下的，農場的 `text` 只放 `trimFarmText()` 留下的。
- `source` 只放軟體代號與版本，不放使用者資訊。
