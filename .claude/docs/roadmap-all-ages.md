# Roadmap — Mở rộng mọi độ tuổi

_Cập nhật: 2026-12-23 · Quyết định gốc: D35–D37 trong [product-brief.md](product-brief.md)_

Kích thước: **S** ≤ 1 ngày · **M** 2–4 ngày · **L** ≥ 1 tuần. "Phụ thuộc" = id phải xong trước.
Mọi item phải giữ: full offline, chỉ lưu local, không analytics, bundle khởi động không phình (tải lười tính năng mới).

---

## Phase 0 — Nền tảng: mô hình người học + schema

### AA-01 Mô hình người học (learner model) — M
Định nghĩa `LearnerGroup = 'kids' | 'teens' | 'students' | 'adults'`, `CefrLevel = 'A1'|'A2'|'B1'|'B2'|'C1'`, `goals: Goal[]` (`daily-life`, `school`, `work`, `travel`, `exam`, `parenting`). `ageBand` giữ lại, chỉ có nghĩa khi `group = 'kids'`.
- AC: type `Profile` có `group`, `level`, `goals`, `ageBand?`; hàm `audienceOf(profile)` trả về bộ lọc dùng chung cho chủ đề/thẻ/ngữ pháp.
- AC: unit test: profile thiếu `group` → `kids`, `ageBand` mặc định `3-5`, `level` `A1`.
- Files: `src/shared/db.ts`, `src/features/profile/*`.
- Phụ thuộc: —

### AA-02 Migration Dexie hồ sơ cũ — S
`db.version(4)` + `.upgrade()` gán `group: 'kids'`, `level: 'A1'`, `goals: ['parenting']` cho hồ sơ cũ; không đổi khoá các bảng `progress/cards/activity`.
- AC: mở app với DB v3 có 2 hồ sơ + thẻ + tiến độ → sau nâng cấp mọi số liệu giữ nguyên, hồ sơ có `group='kids'`.
- AC: file sao lưu JSON cũ (không có `group`) khôi phục được; file mới có `group` khôi phục được trên bản cũ không làm crash (trường thừa bị bỏ qua).
- Files: `src/shared/db.ts`, `src/features/backup/*`.
- Phụ thuộc: AA-01

### AA-03 Schema nội dung: `audience` + `cefr` — M
Thêm vào topic/phrase/dialogue/deck/word: `audience?: LearnerGroup[]` (mặc định `['kids']`), `cefr?: CefrLevel` (tuỳ chọn). `ages` giữ nguyên, chỉ bắt buộc khi audience có `kids`. Trường `level: 1|2|3` hiện tại giữ nguyên nghĩa (độ khó trong chủ đề).
- AC: `pnpm content:check` pass trên toàn bộ nội dung hiện tại mà không cần sửa file nội dung nào.
- AC: zod báo lỗi nếu nội dung `audience` không có `kids` mà lại có `ages`, hoặc thiếu `cefr`.
- Files: `scripts/lib/schema.mjs`, `scripts/build-content.mjs`, `src/features/content/types.ts`, `.claude/docs/content-schema.md`.
- Phụ thuộc: —

### AA-04 Schema ghi chú ngữ pháp (`grammar`) — M
File mới `content/grammar.json` + `content/grammar/<id>.json`: `{ id: 'g-…', title{en,vi}, cefr, audience, pattern ("Could you + V?"), explanation_vi (≤5 câu), formality?: 'casual'|'neutral'|'formal', examples[{en,vi}], commonMistakes?[{wrong,right,vi}], relatedTopics[] }`. Phrase có thể tham chiếu `grammarId`.
- AC: build sinh `public/content/grammar/*.json`, ví dụ có audio key như phrase.
- AC: validate: `grammarId` trỏ tới id tồn tại; mỗi note ≥3 ví dụ.
- Files: `scripts/lib/schema.mjs`, `scripts/build-content.mjs`, `scripts/gen-audio.mjs`, docs schema.
- Phụ thuộc: AA-03

### AA-05 Schema hội thoại role-play (`roleplay`) — M
Mở rộng dialogue: `kind: 'short' | 'roleplay'`, `roles[{id, name{en,vi}, voice?}]`, `scene_vi` (bối cảnh), `turns[{role, en, vi, alt?[] (cách nói khác), note?}]`, 8–20 lượt. Hội thoại cũ = `short`.
- AC: hội thoại cũ không sửa vẫn build; role-play có >20 lượt hoặc role không khai báo → lỗi.
- Files: như AA-04.
- Phụ thuộc: AA-03

### AA-06 Lọc & gợi ý theo hồ sơ — M
Danh sách chủ đề, bộ thẻ, ngữ pháp, gợi ý theo giờ, "3 câu mỗi buổi", gợi ý tải offline đều lọc qua `audienceOf(profile)`; cấp CEFR hiển thị ±1 bậc, có nút "Xem tất cả".
- AC: hồ sơ `adults B1` không thấy chủ đề trẻ em trong danh sách mặc định; bật "Xem tất cả" thì thấy, có nhãn nhóm/CEFR.
- AC: hồ sơ `kids` thấy y hệt bản hiện tại (so ảnh chụp trước/sau).
- AC: tìm kiếm vẫn tìm toàn bộ, kết quả đúng nhóm xếp trên.
- Files: `src/features/content/useTopics.ts`, `suggestions.ts`, `src/features/cards/*`, `src/features/offline/*`.
- Phụ thuộc: AA-01, AA-03

### AA-07 Onboarding & quản lý hồ sơ — M
Lần đầu mở: "Ai học?" (4 lựa chọn, 1 chạm) → trình độ (tự chọn A1–C1 với mô tả VI ngắn kèm 1 câu ví dụ mỗi bậc, không làm bài test) → mục tiêu (chọn nhiều, bỏ qua được). Sửa được ở Cài đặt. Từ ngữ UI trung tính: "hồ sơ"/"người học" thay vì "bé" khi group ≠ kids.
- AC: tạo hồ sơ người lớn ≤4 chạm; người dùng cũ không thấy onboarding lại.
- AC: không hỏi ngày sinh, tên thật không bắt buộc.
- Files: `src/features/profile/ProfileManager.tsx`, route onboarding mới, `src/i18n/*`.
- Phụ thuộc: AA-01, AA-02

### AA-08 Chữ UI theo nhóm (i18n) — S
Key chuỗi dạng `…_kids` / `…_other` cho những chỗ nói "bé" (TodayCard "Hôm nay của bé", "Bé đã nói được", sticker). Helper `tg(key, group)`.
- AC: hồ sơ adults không còn chữ "bé" ở trang chủ, tiến độ, thẻ câu; cả `vi.json` và `en.json` có đủ key (script so key pass).
- Files: `src/i18n/vi.json`, `src/i18n/en.json`, các component dùng.
- Phụ thuộc: AA-01

### AA-09 Tiến độ trung tính theo nhóm — S
Hai mốc tiến độ: kids = "Ba mẹ đã thuộc / Bé đã nói được"; nhóm khác = "Đã hiểu / Đã nói được" (cùng 2 trường dữ liệu, chỉ đổi nhãn). Nhật ký "Bé nói được" ẩn với nhóm khác.
- AC: không cần migration dữ liệu tiến độ; nhãn đổi theo hồ sơ đang chọn.
- Phụ thuộc: AA-08

---

## Phase 1 — Nội dung (lấp dần, mỗi nhóm có bộ khởi đầu)

Quy tắc nội dung người lớn: câu tự nhiên như người bản xứ dùng thật, ghi rõ mức trang trọng khi khác nhau (ví dụ "Can I…" vs "Would it be possible to…"), tiếng Việt dịch ý. Đề xuất cập nhật skill `bean-content-authoring` cho giọng văn teen/adult (không phải child-directed speech).

### AA-10 Taxonomy chủ đề & bộ thẻ — S
Chốt danh sách dưới đây vào `content/topics.json` / `content/vocab.json` (chỉ khung + icon), file nội dung rỗng đánh dấu `draft: true` để ẩn khỏi app.
- AC: build bỏ qua `draft`; mỗi chủ đề có icon trong `TopicIcon.tsx`.
- Phụ thuộc: AA-03

**Teens (A1–B1)**
| Chủ đề (phrase/dialogue) | Bộ thẻ từ |
|---|---|
| t-school-day (ngày ở trường) | v-t-school-subjects |
| t-classroom-english (xin phép, hỏi bài) | v-t-classroom |
| t-friends (kết bạn, rủ đi chơi) | v-t-hobbies |
| t-hobbies (sở thích, thể thao) | v-t-sports |
| t-gaming-online (game, an toàn mạng) | v-t-tech-internet |
| t-social-media (bình luận, nhắn tin) | v-t-feelings-opinions |
| t-music-movies | v-t-music-movies |
| t-shopping-teen | v-t-fashion |
| t-family-home | v-t-food-snacks |
| t-feelings-opinions (đồng ý, không đồng ý lịch sự) | v-t-body-health |
| t-travel-basic | v-t-travel-basic |
| t-exams-homework | v-t-exam-words |

**Students (A2–B2)**
| Chủ đề | Bộ thẻ từ |
|---|---|
| s-campus-life | v-s-campus |
| s-dorm-roommates | v-s-housing |
| s-group-project | v-s-academic-verbs |
| s-presentations | v-s-presentation-signposting |
| s-asking-lecturer (hỏi giảng viên, email xin gia hạn) | v-s-academic-email |
| s-library-research | v-s-research |
| s-internship-interview | v-s-careers |
| s-part-time-job | v-s-money-budget |
| s-study-abroad (visa, sân bay, nhập học) | v-s-study-abroad |
| s-ielts-speaking (part 1–3 chủ đề thường gặp) | v-s-ielts-topics |
| s-clubs-events | v-s-linking-words |
| s-opinions-debate | v-s-opinion-phrases |
| s-health-wellbeing | v-s-phrasal-verbs-1 |

**Adults (A1–C1)**
| Chủ đề | Bộ thẻ từ |
|---|---|
| a-small-talk | v-a-small-talk |
| a-workplace-daily (hỏi việc, nhờ giúp) | v-a-office |
| a-meetings (mở đầu, ý kiến, chốt việc) | v-a-meetings |
| a-email-writing (mẫu câu email) | v-a-email-phrases |
| a-phone-video-calls | v-a-calls |
| a-job-interview | v-a-hr-career |
| a-presentations-reports | v-a-numbers-trends |
| a-negotiation-sales | v-a-business-verbs |
| a-customer-service | v-a-customer |
| a-travel-airport-hotel | v-a-travel |
| a-restaurant-cafe | v-a-restaurant |
| a-shopping-returns | v-a-shopping |
| a-bank-money | v-a-banking |
| a-doctor-pharmacy | v-a-health |
| a-renting-housing | v-a-housing |
| a-directions-transport | v-a-transport |
| a-socializing-networking | v-a-phrasal-verbs |
| a-it-software (cho dev/IT — nhóm user đông) | v-a-it-tech |
| a-parenting-school (họp phụ huynh, nói với giáo viên) | v-a-idioms-common |

### AA-11 Bộ khởi đầu nội dung — L (theo đợt, mỗi nhóm)
Mỗi nhóm: 5 chủ đề ưu tiên × 20–30 câu + 2 hội thoại ngắn + 1 role-play; 3 bộ thẻ × 40–50 từ. Ưu tiên: adults (small-talk, meetings, email, job-interview, restaurant), students (presentations, group-project, internship-interview, study-abroad, ielts-speaking), teens (school-day, friends, hobbies, classroom, feelings-opinions).
- AC: `pnpm content:check` pass, mọi câu có audio, mỗi câu có `audience` + `cefr`; QA nghe ngẫu nhiên 10%.
- Files: `content/**` (content-curator), `audio/packs` (audio-producer).
- Phụ thuộc: AA-03, AA-10

### AA-12 Ghi chú ngữ pháp bộ đầu — M
~30 note: A1–A2 (present simple/continuous, can/could, there is/are, past simple, going to, so sánh), B1–B2 (present perfect, điều kiện, bị động, câu hỏi gián tiếp, modal lịch sự, phrasal verbs), formality (yêu cầu/từ chối lịch sự, email mở/kết).
- AC: mỗi note ≤ 1 màn hình iPhone SE khi thu gọn; ≥3 ví dụ có audio; gắn ≥1 chủ đề.
- Phụ thuộc: AA-04

### AA-13 Pipeline audio & art cho người lớn — M
- Audio: kiểm tra Kokoro với câu dài/thuật ngữ công sở (số, ngày, email, viết tắt); thêm từ điển phát âm/ghi đè; tách gói audio theo chủ đề như hiện tại (không đổi D26). Role-play cần 2 giọng để phân vai (xem câu hỏi mở Q24).
- Art: thẻ từ người lớn KHÔNG dùng dàn nhân vật trẻ em; style phẳng, tối giản, cùng bảng màu. Từ trừu tượng (deadline, negotiate, however) dùng **thẻ chữ** (lettering/icon lucide) thay vì minh hoạ; `scripts/art-prompts.mjs` thêm preset `adult` + cờ `visual: 'illustration'|'lettering'|'icon'`.
- AC: deck adult build được khi không có ảnh (fallback lettering); dung lượng ảnh/bộ ≤ ngưỡng hiện tại.
- Files: `scripts/gen-audio.mjs`, `scripts/voices.json`, `scripts/art-prompts.mjs`, `scripts/art/`, `src/features/cards/WordVisual.tsx`.
- Phụ thuộc: AA-03

---

## Phase 2 — Tính năng học mới

### AA-14 Màn ghi chú ngữ pháp — M
Thẻ "Ngữ pháp" trong trang chủ đề (nếu chủ đề có note) + danh sách `/grammar` lọc theo CEFR. Phrase có `grammarId` hiện nút nhỏ "Cấu trúc" mở modal. Không thêm mục menu dưới (giữ 5 mục — D33).
- AC: mở note từ câu ≤2 chạm; ví dụ phát audio; offline đầy đủ (JSON đã precache).
- Files: `src/features/grammar/*` (mới, tải lười), `src/routes/grammar/*`.
- Phụ thuộc: AA-04, AA-12

### AA-15 Trình phát role-play — L
Chế độ 1: nghe cả bài (playlist từng lượt, highlight lượt đang nói). Chế độ 2: **nhập vai** — chọn vai, app phát lượt bên kia, đến lượt mình thì dừng, hiện câu (có thể ẩn EN chỉ hiện VI), người dùng nói/ghi âm rồi bấm tiếp. Hiện `alt` (cách nói khác) và `note`.
- AC: chạy hết 20 lượt offline không lỗi; chế độ nhập vai dừng đúng lượt; Media Session hoạt động như playlist hiện tại.
- Files: `src/features/roleplay/*` (mới), tái dùng `src/features/audio/*`.
- Phụ thuộc: AA-05, AA-11

### AA-16 Luyện nói: ghi âm & so sánh — L
Nút micro trên thẻ câu / lượt role-play / ví dụ ngữ pháp: ghi âm → phát lại bản mình → phát bản mẫu (nút A/B, lặp xen kẽ). Không chấm điểm.
- Kỹ thuật: `MediaRecorder` (iOS Safari 14.3+; định dạng `audio/mp4` — kiểm tra `isTypeSupported`, fallback `audio/webm` cho Chrome); `getUserMedia` cần HTTPS + user gesture; quyền micro trên PWA iOS có thể bị hỏi lại mỗi phiên.
- Lưu trữ: mặc định **không lưu** (chỉ giữ bản ghi gần nhất trong bộ nhớ); tuỳ chọn "Giữ bản ghi" lưu Blob vào IndexedDB bảng `recordings` (`[profileId+itemId]`, chỉ bản mới nhất mỗi câu), giới hạn tổng (ví dụ 50MB / 200 bản), hiển thị dung lượng + nút xoá ở Cài đặt; giới hạn 1 bản ghi ≤ 30 giây. Không đưa vào file sao lưu JSON (quá nặng) — có thể là câu hỏi mở.
- Tuỳ chọn trực quan: vẽ dạng sóng 2 bản (Web Audio `decodeAudioData`) — Next.
- AC: hoạt động ở chế độ máy bay trên iPhone đã cài PWA; từ chối quyền micro → thông báo VI rõ ràng + hướng dẫn bật lại; bản ghi đánh dấu "Đã nói được" tuỳ chọn.
- AC: hồ sơ kids cũng dùng được (ba mẹ ghi âm), không gửi bản ghi đi đâu.
- Files: `src/features/speaking/*` (mới), `src/shared/db.ts` (version 5 thêm `recordings`), `src/features/backup/*` (bỏ qua recordings).
- Phụ thuộc: AA-02

### AA-17 Gợi ý học hằng ngày theo mục tiêu — M
TodayCard cho nhóm ≠ kids: "1 cấu trúc + 3 câu + ôn thẻ" theo goals/CEFR; gợi ý theo giờ chỉ áp dụng cho kids (giờ ăn/tắm), nhóm khác theo mục tiêu.
- AC: adults goal `work` thấy chủ đề công sở trên trang chủ; không thay đổi TodayCard kids.
- Phụ thuộc: AA-06, AA-11

### AA-18 Sticker & thưởng trung tính — S
Bộ sticker hiện tại dùng cho mọi nhóm; thêm mốc cho role-play hoàn thành, số lần luyện nói, note ngữ pháp đã đọc. Tên sticker không nhắc "bé" với nhóm khác.
- Phụ thuộc: AA-08, AA-15, AA-16

### AA-19 Tour hướng dẫn tính năng mới — S
Tour cho onboarding, `/grammar`, role-play, ghi âm (bước giải thích quyền micro). Theo quy ước `data-tour` + `tours.ts`.
- AC: mỗi tour tự hiện lần đầu, chữ có ở cả vi/en.
- Files: `src/features/tour/tours.ts`, i18n.
- Phụ thuộc: AA-14, AA-15, AA-16

### AA-20 QA mở rộng — M
- Playwright `test:offline` thêm: migration DB v3→v4 (seed DB cũ), lọc theo hồ sơ, mở note ngữ pháp offline, role-play hết bài offline, khôi phục sao lưu cũ.
- Checklist iOS thủ công (ios-pwa-qa): MediaRecorder trên PWA đã cài, chế độ máy bay, quyền micro bị từ chối, công tắc im lặng khi phát A/B, dung lượng IndexedDB khi có bản ghi.
- AC: tất cả test pass; checklist ghi kết quả trên ≥1 iPhone iOS 17+.
- Phụ thuộc: tương ứng từng item.

---

## Later
- Bài kiểm tra xếp trình độ ngắn (offline, tự chấm trắc nghiệm) — thay cho tự chọn CEFR.
- Dạng sóng so sánh, ghi âm cả role-play thành 1 file.
- Thẻ từ dạng collocation/cụm từ (head word > 3 từ — cần nới quy tắc schema).
- Đồng bộ nhiều máy (cần backend — ngoài ràng buộc hiện tại).

## Đã loại / thay thế (vi phạm ràng buộc)
- **Chấm phát âm bằng AI / SpeechRecognition**: cần mạng trên iOS hoặc model nặng → thay bằng tự so sánh A/B (AA-16).
- **Chatbot hội thoại AI**: cần backend/API → thay bằng role-play kịch bản sẵn có nhánh `alt`.
- **Tài khoản / bảng xếp hạng**: cần backend + dữ liệu người dùng → giữ sticker local.

## Thứ tự đề xuất (top 10)
AA-01 → AA-02 → AA-03 → AA-06 → AA-07 → AA-08 → AA-10 → AA-11 (đợt adults) → AA-16 → AA-05/AA-15

### AA-21 — Nhóm chủ đề "Câu thông dụng" (mọi độ tuổi) · M · phụ thuộc AA-03, AA-06
Câu giao tiếp thông dụng cho mọi người (chào hỏi, small talk, nhờ giúp, đồng ý/phản đối, quán ăn, điện thoại, công sở…), nằm **trong tính năng Chủ đề sẵn có** dưới dạng một nhóm riêng, `audience: all`.
- Nháp đã soạn trước tại `content-drafts/common-phrases/` (build bỏ qua): mỗi câu có `cefr`, `register` (casual/neutral/formal), `noteVi`, `reply` tuỳ chọn; hội thoại vai A/B.
- Tiêu chí: sau khi schema có vai trung tính + `cefr` + `register`, nhập nháp vào `content/`, hiện cho mọi hồ sơ (lọc theo trình độ), có audio và tải offline như chủ đề khác; câu dùng được cho luyện nói (AA-16).
