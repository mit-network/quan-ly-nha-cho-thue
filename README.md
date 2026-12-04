# TrọPro — Web App Quản Lý Nhà Trọ & Nhà Cho Thuê

Ứng dụng web quản lý nhà trọ / nhà cho thuê miễn phí hạ tầng, tối ưu cho cả **điện thoại** và **máy tính**, đồng bộ dữ liệu trực tiếp qua **Google Sheets & Google Drive** (hoặc dùng cục bộ ngay trên trình duyệt).

## Tính năng chính

1. **Tổng quan (Dashboard)**: Thống kê tỷ lệ lấp đầy, doanh thu/công nợ tháng, tổng tiền cọc và **Trung tâm cảnh báo** (hợp đồng sắp hết hạn, tạm trú chưa khai báo / sắp hết hạn, phòng chưa chốt điện nước / chưa đóng tiền).
2. **Khu nhà & Sơ đồ phòng**: Quản lý 1–3+ khu nhà, cấu hình linh hoạt giá phòng, cách tính điện (cố định / bậc thang EVN), nước (đồng hồ m³ / khoán đầu người / khoán phòng) và phí dịch vụ riêng cho từng phòng.
3. **Chốt điện nước & Hóa đơn VietQR**:
   - Chốt nhanh chỉ số điện nước theo danh sách phòng.
   - Hỗ trợ **điện cố định**, **điện bậc thang nhà nước (6 bậc + VAT)**, **nước đồng hồ / người / phòng**, phụ thu/giảm trừ và **tự điền/chỉnh tay mọi khoản tiền**.
   - Tự tạo **mã VietQR** kèm đúng số tiền và nội dung chuyển khoản từng phòng (`TT P101 T12/2026`).
   - **Tải ảnh PNG 1 chạm** gửi Zalo, **Copy nội dung chữ**, hoặc **In / Lưu PDF**.
4. **Hợp đồng & Tiền cọc**: Theo dõi cọc, ngày hết hạn, gia hạn nhanh, thanh lý trả phòng và **In Hợp đồng mẫu A4** (tự điền thông tin chủ nhà, khách thuê, CCCD, tiền cọc — cho phép sửa chữ trực tiếp trước khi in PDF).
5. **Hồ sơ Khách thuê & Tạm trú / Tạm vắng**: Lưu ảnh **CCCD 2 mặt** (tự nén & tải lên Google Drive), theo dõi trạng thái tạm trú (`Chưa khai báo / Đã khai báo / Sắp hết hạn / Hết hạn`), xuất danh sách **Excel/CSV** phục vụ khai báo VNeID / Công an phường.
6. **Đồng bộ Google Sheets & Google Drive**: Có sẵn file [`google-apps-script/Code.gs`](google-apps-script/Code.gs) bảo vệ bằng mã PIN.

## Cách chạy trên máy tính (Lưu ý khi lưu trên Google Drive)

> **Lưu ý quan trọng**: Thư mục hiện tại đang nằm trên ổ Google Drive (`G:\My Drive\...`). Hệ thống ổ đĩa ảo của Google Drive không tương thích tốt với hàng nghìn file nhỏ trong `node_modules`. Để chạy phát triển (`npm install` / `npm run dev`), bạn nên copy thư mục dự án ra ổ đĩa cục bộ (ví dụ `C:\Projects\TroPro` hoặc `D:\Projects\TroPro`):

```bash
npm install
npm run dev
```

## Cách triển khai miễn phí lên mạng (dùng trên điện thoại & máy tính)

- **Cách nhanh nhất (Netlify Drop)**: Mở [app.netlify.com/drop](https://app.netlify.com/drop), kéo thả thư mục `dist/` vào là có ngay đường dẫn web HTTPS dùng trên điện thoại.
- **Hoặc Vercel / Cloudflare Pages**: Đẩy mã nguồn lên GitHub → Import vào Vercel (Framework: Vite) → Deploy miễn phí trọn đời.

## Hướng dẫn kết nối Google Sheets & Google Drive (3 bước)

1. Tạo 1 file **Google Sheets** mới → chọn **Tiện ích mở rộng (Extensions) → Apps Script**.
2. Dán toàn bộ nội dung file `google-apps-script/Code.gs` vào, đổi `MY_SECRET_PIN` thành mã PIN riêng của bạn rồi Lưu.
3. Chọn **Triển khai (Deploy) → Tùy chọn triển khai mới → Ứng dụng web (Web app)**:
   - Thực thi với tư cách: **Tôi (Me)**
   - Người có quyền truy cập: **Bất kỳ ai (Anyone)**
   - Copy URL Web App dán vào mục **Cài đặt & Sheets** trong ứng dụng TrọPro và bấm **Kiểm tra & Khởi tạo bảng**.
