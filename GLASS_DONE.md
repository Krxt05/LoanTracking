# Liquid Glass redesign (10 ธ.ค. 2569)

เริ่มโดย Claude Opus 5.5 ผ่าน agy (ทำ index.css, AppNavigation, BottomSheet) — โควตาหมดกลางทาง Claude Code ทำต่อจนเสร็จ

- ระบบ token กระจก (index.css): ฉากหลัง mesh gradient (body::before, fixed layer), .glass / .glass-bar / .glass-sheet (backdrop-filter ใน @supports + -webkit-), .glass-card (กระจกบางไม่เบลอ สำหรับเนื้อหา), ปุ่มแคปซูล .btn-ink / .btn-glass / .btn-tint, .seg segmented, ขอบสะท้อนแสง rim light
- backdrop-filter ใช้แค่ 3 จุด: header, แถบนำทางลอย, bottom sheet (+ toast ตอนแสดง) — การ์ดในรายการไม่เบลอ
- fallback: ไม่รองรับ backdrop-filter → พื้นเกือบทึบ; prefers-reduced-transparency → พื้นทึบ; prefers-reduced-motion → ปิด animation
- ใช้กับทุกหน้า: การ์ด 19 จุด, ปุ่มหลัก 15, ปุ่มรอง 19, toast เป็นแคปซูลกระจก, ตัวเลขหลัก 4 ช่องเป็นการ์ดกระจกเดียวมีเส้นคั่น
- theme-color / manifest: #F2F3F8 (สว่าง) / #0B0C12 (มืด)
- วัดแล้ว: เปิดซ้ำเห็นตัวเลข ~110ms (เท่าเดิม), ไม่ล้นจอทั้ง 4 หน้า
- ควรดูบน iPhone จริง: ความลื่นตอนเลื่อนใต้ header/nav ที่เบลอ, ความคมของตัวเลขบนกระจกกลางแดด
