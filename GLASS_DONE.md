# Liquid Glass redesign (10 ธ.ค. 2569)

เริ่มโดย Claude Opus 5.5 ผ่าน agy (ทำ index.css, AppNavigation, BottomSheet) — โควตาหมดกลางทาง Claude Code ทำต่อจนเสร็จ

- ระบบ token กระจก (index.css): ฉากหลัง mesh gradient (body::before, fixed layer), .glass / .glass-bar / .glass-sheet (backdrop-filter ใน @supports + -webkit-), .glass-card (กระจกบางไม่เบลอ สำหรับเนื้อหา), ปุ่มแคปซูล .btn-ink / .btn-glass / .btn-tint, .seg segmented, ขอบสะท้อนแสง rim light
- backdrop-filter ใช้แค่ 3 จุด: header, แถบนำทางลอย, bottom sheet (+ toast ตอนแสดง) — การ์ดในรายการไม่เบลอ
- fallback: ไม่รองรับ backdrop-filter → พื้นเกือบทึบ; prefers-reduced-transparency → พื้นทึบ; prefers-reduced-motion → ปิด animation
- ใช้กับทุกหน้า: การ์ด 19 จุด, ปุ่มหลัก 15, ปุ่มรอง 19, toast เป็นแคปซูลกระจก, ตัวเลขหลัก 4 ช่องเป็นการ์ดกระจกเดียวมีเส้นคั่น
- theme-color / manifest: #F2F3F8 (สว่าง) / #0B0C12 (มืด)
- วัดแล้ว: เปิดซ้ำเห็นตัวเลข ~110ms (เท่าเดิม), ไม่ล้นจอทั้ง 4 หน้า
- ควรดูบน iPhone จริง: ความลื่นตอนเลื่อนใต้ header/nav ที่เบลอ, ความคมของตัวเลขบนกระจกกลางแดด

## รอบ 2 — ให้ใกล้ Apple Liquid Glass (iOS 26)
- วัสดุ .liquid-glass: ใสขึ้น (blur 9px + saturate 210% + brightness), ขอบเลนส์สว่างหลายชั้น + เงาในด้านล่าง (ให้ความรู้สึกหักเหแสง)
- แถบแท็บ: แคปซูล 4 แท็บ + เลนส์ไหลตามแท็บด้วยสปริง, ปุ่ม + แยกเป็นวงกลมกระจกด้านขวา, ย่อตัวตอนเลื่อนลง/ขยายตอนเลื่อนขึ้น
- หัวจอ: ไม่มีแถบทึบ ใช้ scroll edge effect (เบลอจางลง), ปุ่มบนหัวเป็นวงกลมกระจก
- Sheet: ลอยห่างขอบจอ 8px มุมโค้ง 34px ทุกมุม
- แตะกระจก = พองตัว (scale 1.06–1.08 สปริง) แทนการยุบ
- ข้อจำกัด: Safari ยังไม่รองรับการหักเหแสงจริง (SVG displacement ใน backdrop-filter) จึงจำลองด้วยขอบเลนส์ + ความใส
