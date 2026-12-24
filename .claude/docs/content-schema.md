# Content schema

Nguồn nội dung (do agent soạn) nằm ở `content/`. Script `scripts/build-content.mjs` validate (Zod), sinh IPA, và xuất ra
`public/content/` (app fetch qua TanStack Query, service worker precache). File sinh ra KHÔNG sửa tay.

## content/topics.json
```json
[{ "id": "mealtime", "order": 3, "icon": "utensils", "titleEn": "Mealtime", "titleVi": "Giờ ăn" }]
```
`icon` = tên icon lucide (kebab-case).

## content/topics/<topicId>.json
```jsonc
{
  "topicId": "mealtime",
  "phrases": [
    {
      "id": "mealtime-001",          // <topicId>-<3 digits>, không bao giờ đổi/tái sử dụng
      "speaker": "parent",           // "parent" (có audio giọng ba + mẹ) | "child" (giọng bé)
      "level": 1,                    // 1: 1–3 từ, 2: 4–6 từ, 3: 7+ từ
      "ages": ["3-5"],               // nhóm tuổi phù hợp: "3-5" | "5-7" | "7-9" (1 hoặc nhiều)
      "en": "Are you hungry?",
      "vi": "Con đói chưa?"
    },
    {
      "id": "mealtime-002",
      "speaker": "parent",
      "level": 2,
      "en": "Do you want some ___?", // câu mẫu thay từ: đúng MỘT "___" trong cả en và vi
      "vi": "Con muốn ăn ___ không?",
      "slots": [                      // 3–6 lựa chọn, slot[0] là mặc định
        { "en": "rice", "vi": "cơm" },
        { "en": "milk", "vi": "sữa" }
      ]
    }
  ],
  "dialogues": [
    {
      "id": "mealtime-d01",          // <topicId>-d<2 digits>
      "titleEn": "Breakfast time",
      "titleVi": "Bữa sáng",
      "ages": ["3-5", "5-7"],
      "lines": [                      // 4–8 dòng; line id tự sinh = <dialogueId>-l<n>
        { "speaker": "mom",   "en": "Good morning! Are you hungry?", "vi": "Chào buổi sáng! Con đói chưa?" },
        { "speaker": "child", "en": "Yes!", "vi": "Dạ có!" },
        { "speaker": "dad",   "en": "Let's eat!", "vi": "Mình ăn thôi!" }
      ]
    }
  ]
}
```
- Chủ đề hiện ở nhóm tuổi nào = hợp các `ages` của câu trong chủ đề. Quy tắc theo tuổi: skill `bean-content-authoring`.
- Mỗi chủ đề: **≥20 phrases** (~70% parent, ~30% child), **≥25% câu có `slots`**, **≥2 dialogues**. Thêm câu mới thì nối tiếp id, không đánh số lại.
- `ipa` tuỳ chọn trên phrase / dialogue line / slot (slot: IPA của cả câu đã điền): chỉ điền khi muốn ghi đè IPA tự sinh (từ CMU dict).
- Tên riêng tiếng Việt (Lan, Le Loi, Da Nang…) có IPA riêng trong `scripts/lib/ipa.mjs` (`NAMES`, phân biệt hoa thường) — thêm tên mới vào đó thay vì ghi đè `ipa` từng câu.

## Người học: `audience` + `cefr` (D35, AA-03)
Áp dụng cho topic/phrase/dialogue (và deck/word trong vocab). Nội dung cũ không có trường nào → coi là `audience: ["kids"]`, không cần sửa.
```jsonc
// content/topics.json
{ "id": "cp-greetings", "order": 100, "icon": "hand", "titleEn": "Greetings & goodbyes", "titleVi": "Chào hỏi & tạm biệt",
  "descriptionVi": "…",              // tuỳ chọn, hiện dưới tiêu đề trang chủ đề (giao diện VI)
  "category": "cp-basics",            // BẮT BUỘC: nhóm ở trang chủ (id trong content/categories.json), build lỗi nếu thiếu/sai
  "section": "common-phrases",        // tuỳ chọn: nhóm chủ đề dưới 1 tiêu đề riêng ở trang Offline (i18n `section.<id>`)
  "audience": ["teens", "students", "adults"] }   // mặc định cho mọi câu/hội thoại trong chủ đề

// content/topics/cp-greetings.json — phrase
{ "id": "cp-greetings-009", "en": "How's it going?", "vi": "Dạo này sao rồi?",
  "cefr": "A2",                       // A1|A2|B1|B2|C1 — BẮT BUỘC khi audience không có kids
  "register": "neutral",              // tuỳ chọn: casual|neutral|formal (chip hiện khi ≠ neutral)
  "noteVi": "…",                      // tuỳ chọn: mẹo dùng
  "reply": { "en": "Pretty good, thanks.", "vi": "Cũng ổn, cảm ơn nha." } }  // tuỳ chọn: câu đáp, có audio riêng `<phraseId>-r`
```
- `content/categories.json`: `[{ id, order, icon (tên trong TopicIcon), color (#hex, màu ô), titleEn, titleVi }]`. Build xuất `categories` trong `index.json` kèm `topicIds` + `audience` (hợp audience các chủ đề) → trang chủ chỉ hiện nhóm của người học (`ownGroup`), "mọi độ tuổi" hiện hết. Không ảnh hưởng audio key.
- `audience?: ("kids"|"teens"|"students"|"adults")[]` trên item ghi đè mặc định của topic/deck (mặc định cuối: `["kids"]`).
- Có `kids` trong audience → **bắt buộc `ages`**, phrase bắt buộc `speaker` + `level`. Không có `kids` → **không được có `ages`**, **bắt buộc `cefr`**; `speaker` bỏ trống (người học tự nói), `level` tự tính theo số từ nếu thiếu.
- Hội thoại: kids dùng `mom`/`dad`/`child`; nhóm khác dùng vai trung tính **`A`/`B`** (A bên trái, B bên phải). Build báo lỗi nếu trộn.
- Build xuất mọi item kèm `audience` (đã giải mặc định) + `ages` (rỗng ngoài kids); summary chủ đề có `audience`, `cefrs` (các bậc có trong chủ đề), `phrasesByCefr`.
- App lọc qua `audienceOf(profile)` (`src/shared/learner.ts`): kids = theo độ tuổi như cũ; nhóm khác = đúng nhóm + CEFR trong khoảng ±1 bậc. "Hiện nội dung mọi độ tuổi" bỏ lọc.
- Xưng hô bản dịch cho người lớn (D42): `neutral`/`casual` dùng **mình/bạn**; `formal` dùng **tôi** với **anh/chị**.

## Audio (sinh tự động) — gói bất biến: base theo chủ đề + patch theo đợt (D26)
Mỗi câu = 1 clip, key = `<uttId>` (phrase → `<phraseId>`, slot → `<phraseId>-s<n>`, dialogue → `<dialogueId>-l<n>`). Một giọng cho mọi câu (`scripts/voices.json`).

```
audio/packs/base-<topicId>-<hash>.bin   1 gói/chủ đề, tạo bởi compact
audio/packs/patch-<NNN>-<hash>.bin      1 gói/đợt cập nhật: mọi clip mới/đổi, mọi chủ đề (≤3MB)
audio/packs/patch-<NNN>-<topic>-<hash>.bin  đợt lớn >3MB: tách theo chủ đề (tải offline theo chủ đề vẫn nhỏ)
audio/packs.json                        sổ cái: key → { hash (text+voice+pipeline), pack, range:[off,len] }
```
- Gói **không bao giờ bị ghi lại** → user chỉ tải patch mới. Clip đổi/xoá để lại byte chết.
- **Tái sử dụng theo nội dung:** clip trùng câu chữ + giọng với clip đã có (thêm/chèn/đổi thứ tự slot, chuyển câu sang chủ đề khác) được trỏ tới byte cũ, không sinh lại. Thêm slot mới → chỉ clip mới vào patch.
- `pnpm audio`: sinh clip mới/đổi → **1 patch**. `pnpm audio:compact`: dựng lại base sạch (user tải lại toàn bộ 1 lần) — nên chạy khi >5 patch hoặc >25% byte chết (script tự nhắc).
- Gói + `packs.json` được commit; `audio/.staging/` (clip tạm, cho phép chạy tiếp khi bị ngắt) thì không.
- App: SW **không** precache gói; người dùng chọn chủ đề → `src/features/offline/offline.ts` tải các gói chủ đề cần (base + patch) vào cache `bean-audio-v1`, khi khởi động tự tải patch mới & xoá gói thừa.
- Build copy các gói đang dùng sang `public/audio-packs/`; topic JSON có `audio: { packs: [url], index: { key: [packIdx, off, len] } }`; app cắt Blob theo range để phát.

## Ảnh huy hiệu (sticker thưởng) — 1 gói, precache
```
art/stickers/b-<stickerId>.webp   nguồn (256px, nền trong, không commit) — 1 ảnh/huy hiệu trong art/badges.json
badges/badges-<hash>.bin          các webp nối liền (commit) — `pnpm badges:pack`
badges/pack.json                  { file, bytes, items: { stickerId: [off, len] } } (commit)
```
- Cùng định dạng gói như audio (`concatPack` trong `scripts/lib/packs.mjs`); build kiểm tra hash, copy sang `public/badges/` và ghi `badges: { packs: [url], index: { id: [0, off, len] } }` vào `index.json`.
- **Được precache** (~350KB) → có ảnh offline ngay lần mở đầu. App (`BadgeArt` trong `src/features/rewards/Badge.tsx`) tải gói 1 lần, cắt Blob theo range (`PackStore`, `src/shared/packs.ts`, dùng chung với audio); hiện emoji khi chưa tải xong/lỗi.

## Ảnh từ vựng (sticker AI) — 1 gói/bộ thẻ, KHÔNG precache
```
art/stickers/<wordId>.webp        nguồn (256px, nền trong) — vẽ bởi scripts/art (gen_art.py), theo từng bộ
stickers/<deckId>-<hash>.bin      các webp của bộ nối liền (commit) — `pnpm stickers:pack [deckId…]`
stickers/packs.json               { deckId: { file, bytes, items: { wordId: [off, len] } } } (commit)
```
- Gói lại 1 bộ = **thay** file của bộ đó (xoá file cũ), không patch như audio: ảnh 1 bộ nhỏ (~0.7MB) và về cùng lúc, client tải lại 1 file là xong, không có byte chết/compact.
- Từ chưa có ảnh không nằm trong gói → app hiện emoji (hoặc icon bộ). Bộ chưa có ảnh nào → không có gói.
- Build kiểm tra hash + id từ, copy sang `public/sticker-packs/`, ghi `stickers: { packs: [url], index: { wordId: [0, off, len] } }` vào `public/content/vocab/<deckId>.json`, thêm URL gói vào `packs` của bộ trong `index.json` và `{ url, bytes }` vào `index.stickerPacks`.
- Offline giống audio: gói ảnh nằm trong `packs` của bộ → "Tải offline" bộ thẻ tải luôn ảnh, dung lượng tính chung. Mở bộ khi online thì gói ảnh cũng được giữ trong cache (`readPack(url, true)`); `collectGarbage` giữ mọi gói ảnh đang dùng. App: `useStickers` (`src/features/cards/stickers.ts`, dùng `PackStore`).

## Flash-card từ vựng (D31)
`content/vocab.json` = danh sách bộ thẻ (giống topics.json, id bắt đầu `v-`). `content/vocab/<deckId>.json`:
```jsonc
{
  "deckId": "v-animals",
  "words": [
    {
      "id": "v-animals-001",        // <deckId>-NNN, không đổi/tái sử dụng
      "en": "dog",                  // từ gốc (≤3 từ), viết thường trừ tên riêng
      "vi": "con chó",
      "pos": "noun",                // noun|verb|adjective|adverb|preposition|pronoun|number|phrase|other
      "emoji": "🐶",                // tuỳ chọn: chỉ khi emoji vẽ đúng nghĩa; không có → app hiện icon bộ thẻ
      "ages": ["3-5", "5-7"],
      "examples": [                 // đúng 5 câu, đa dạng mẫu câu, mỗi câu chứa từ (hoặc dạng biến thể: dogs, ran…)
        { "en": "Look, a dog!", "vi": "Nhìn kìa, con chó!" }
      ]
    }
  ]
}
```
- Audio key: từ = `<wordId>`, câu ví dụ = `<wordId>-e<1..5>`. Gói audio theo bộ thẻ (`base-v-<deck>-*.bin`), tải offline theo bộ thẻ.
- Mỗi từ tiếng Anh (theo nghĩa) chỉ xuất hiện ở **một** bộ thẻ; build báo trùng.
