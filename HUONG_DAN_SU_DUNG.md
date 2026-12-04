# Hướng Dẫn Sử Dụng TrọPro (Từng Bước Chi Tiết)

**TrọPro** là ứng dụng web quản lý nhà trọ & nhà cho thuê miễn phí hạ tầng, dùng mượt trên cả **điện thoại** và **máy tính**, lưu trữ dữ liệu trên **Google Sheets** và ảnh CCCD trên **Google Drive** của chính bạn.

---

## Phần 1: Cài Đặt Ban Đầu (Chỉ Làm 1 Lần)

### Bước 1.1: Cài web ra màn hình chính điện thoại (dùng như App)
1. Mở đường dẫn web của bạn (Cloudflare: `https://quan-ly-nha-cho-thue.minhvh187.workers.dev` hoặc link GitHub Pages của bạn).
2. **Trên iPhone (Safari)**: Bấm nút **Chia sẻ** (mũi tên hướng lên ở giữa đáy màn hình) → chọn **Thêm vào Màn hình chính (Add to Home Screen)** → bấm **Thêm**.
3. **Trên Android (Chrome)**: Bấm dấu **3 chấm** góc trên phải → chọn **Thêm vào màn hình chính** → bấm **Cài đặt / Thêm**.

### Bước 1.2: Kết nối Google Sheets & Google Drive (Đồng bộ Điện thoại ↔ Máy tính)
> Mặc định dữ liệu được lưu tạm trong trình duyệt từng máy. Hãy làm 5 bước sau để dữ liệu tự động lưu lên Google Sheets và ảnh CCCD lưu vào Google Drive của riêng bạn:

1. Truy cập [sheets.google.com](https://sheets.google.com) và tạo 1 bảng tính mới (ví dụ đặt tên: `DuLieu_NhaTro`).
2. Trên thanh menu Google Sheets, chọn **Tiện ích mở rộng (Extensions)** → **Apps Script**.
3. Xóa toàn bộ code mẫu đang có → mở trang web **TrọPro** → vào mục **Cài đặt & Sheets** → bấm nút **Copy mã Code.gs** rồi dán vào trình soạn thảo Apps Script.
4. Sửa dòng đầu tiên:
   ```js
   const MY_SECRET_PIN = '123456'; // Đổi thành mã PIN bí mật của riêng bạn
   ```
   rồi bấm **Lưu (Ctrl + S)**.
5. Bấm nút **Triển khai (Deploy)** góc trên phải → chọn **Tùy chọn triển khai mới (New deployment)**:
   - Bấm biểu tượng bánh răng chọn loại: **Ứng dụng web (Web app)**.
   - **Thực thi với tư cách (Execute as)**: chọn **Tôi (Me)**.
   - **Người có quyền truy cập (Who has access)**: chọn **Bất kỳ ai (Anyone)** *(an toàn tuyệt đối vì mọi yêu cầu đọc/ghi đều yêu cầu đúng `MY_SECRET_PIN`)*.
   - Bấm **Triển khai** → cấp quyền tài khoản Google (nếu hiện cảnh báo *"Google chưa xác minh ứng dụng này"*, bấm **Nâng cao / Advanced** → **Đi tới ... (không an toàn)** → **Cho phép**).
6. Copy **URL ứng dụng web** (`https://script.google.com/macros/s/.../exec`), quay lại tab **Cài đặt & Sheets** của TrọPro:
   - Dán URL vào ô **URL Google Apps Script Web App**.
   - Nhập đúng **Mã PIN bảo mật** vừa đặt ở bước 4.
   - Bấm **Kiểm tra & Khởi tạo bảng** (hệ thống tự tạo đủ 6 tab: `Settings`, `Properties`, `Rooms`, `Contracts`, `Tenants`, `Invoices`).
   - Tích chọn **Tự động lưu lên Google Sheets** và bấm **Lưu lên Sheets ngay**.
7. Trên các thiết bị khác (điện thoại / máy tính thứ 2): chỉ cần mở link web, vào **Cài đặt & Sheets**, dán đúng URL + Mã PIN rồi bấm **Tải từ Sheets về máy**.

### Bước 1.3: Nhập thông tin Chủ nhà, Ngân hàng VietQR & Biểu giá
Vào tab **Cài đặt & Sheets**:
1. **Tài khoản Ngân hàng & VietQR**: Chọn ngân hàng, nhập Số tài khoản, Tên chủ tài khoản (không dấu) và Mẫu nội dung chuyển khoản (mặc định `TT {PHONG} T{THANG}/{NAM}`). Kiểm tra ô **Xem trước mã VietQR** bên cạnh hiện mã QR rõ nét.
2. **Thông tin Chủ nhà (Bên A)**: Điền Họ tên, Ngày sinh, Số CCCD, Ngày/Nơi cấp, SĐT, Địa chỉ — thông tin này tự động điền khi in Hợp đồng thuê phòng.
3. **Biểu giá điện bậc thang EVN**: Nếu có phòng tính điện nhà nước, kiểm tra lại 6 bậc giá và % VAT (có thể tự sửa bất cứ khi nào EVN điều chỉnh giá).
4. **Mẫu Hợp đồng**: Có thể tùy chỉnh sẵn nội quy chung của nhà trọ rồi bấm **Lưu toàn bộ cài đặt**.

---

## Phần 2: Quản Lý Nhà Trọ Hàng Ngày

### 1. Thiết lập Khu nhà & Phòng (`Khu nhà & Phòng`)
- Bấm **Thêm khu nhà** để tạo 1–3 dãy trọ / nhà cho thuê và thiết lập giá điện, nước, dịch vụ mặc định.
- Bấm **Thêm phòng** để tạo danh sách phòng (`P101`, `P102`...).
- Bấm **Cấu hình phòng** trên từng thẻ phòng để chỉnh riêng cho phòng đó:
  - Giá phòng cơ bản.
  - Cách tính điện: **Giá cố định (đ/kWh)** hoặc **Bậc thang EVN**.
  - Cách tính nước: **Theo đồng hồ (m³)**, **Khoán đầu người**, hoặc **Khoán theo phòng**.
  - Phí dịch vụ riêng: Wifi, rác, gửi xe, vệ sinh... (tính `/phòng` hoặc `/người`).

### 2. Khi có khách mới thuê phòng
1. Ở tab **Khu nhà & Phòng**, bấm **Nhận phòng** trên phòng đang trống → nhập tên khách đại diện, SĐT, CCCD, giá thuê, tiền cọc, ngày bắt đầu/kết thúc, số người ở → bấm **Xác nhận nhận phòng**.
2. Vào tab **Khách & Tạm trú**:
   - Bấm **Cập nhật** trên khách vừa tạo → chụp thẳng hoặc chọn ảnh **CCCD mặt trước & mặt sau** (ảnh tự nén nhẹ và đẩy vào thư mục `TroPro_HoSo_CCCD` trên Google Drive nếu đã kết nối Sheets).
   - Cập nhật **Trạng thái tạm trú** (`Chưa khai báo / Đã khai báo / Sắp hết hạn / Đã hết hạn`) cùng ngày đăng ký & ngày hết hạn.
   - Nếu phòng có thêm người ở ghép, bấm **Thêm khách thuê** và chọn đúng Hợp đồng/Phòng của họ.
3. Vào tab **Hợp đồng & Cọc**:
   - Bấm **In hợp đồng mẫu** → hệ thống tự điền toàn bộ thông tin Bên A, Bên B, CCCD, tiền cọc, giá điện nước.
   - Nếu muốn sửa câu chữ trực tiếp trước khi in, bấm **Chỉnh sửa chữ trực tiếp** → xong bấm **In / Xuất PDF** (khổ A4 chuẩn).

### 3. Quy trình chốt điện nước & gửi hóa đơn hàng tháng (`Điện nước & Hóa đơn`)
1. Chọn **Kỳ hóa đơn** (Tháng/Năm) và Khu nhà cần chốt.
2. Tại khung **Chốt nhanh điện nước**:
   - Chỉ số cũ đã tự lấy từ tháng trước (vẫn sửa tay được nếu thay đồng hồ).
   - Nhập **Số mới** của điện (và nước nếu tính theo m³) → xem tổng tiền tạm tính nhảy ngay lập tức.
   - Bấm **Chốt phiếu** để tạo ngay, hoặc bấm **Sửa chi tiết** nếu muốn:
     - Tích *Tự nhập thẳng số tiền điện/nước* để gõ con số tùy ý.
     - Thêm/bớt dòng phí dịch vụ riêng cho tháng đó.
     - Nhập **Phụ thu (+) / Giảm trừ (-)** kèm lý do (VD: nợ tháng trước, giảm tiền sửa chữa).
3. Gửi hóa đơn cho khách qua Zalo:
   - Bấm **Phiếu thu & VietQR** trên hóa đơn vừa chốt.
   - Bấm **Tải ảnh PNG** để tải phiếu thu sắc nét có kèm **mã VietQR** (khách quét là tự điền đúng số tiền & nội dung `TT P101 T12/2026`) rồi gửi Zalo.
   - Hoặc bấm **Copy chữ** để dán tin nhắn tóm tắt, hoặc **PDF** để in giấy.
4. Đánh dấu đã thu tiền:
   - Khi khách chuyển đủ: bấm **Đã thu đủ**.
   - Khi khách đóng một phần: bấm **Sửa** → đổi trạng thái thành *Đóng 1 phần* và nhập số tiền khách đã chuyển (hệ thống tự tính số nợ còn lại và cập nhật mã VietQR theo số còn thiếu).

### 4. Theo dõi nhắc việc & Xuất danh sách Tạm trú
- **Tab Tổng quan (Dashboard)**: Tự động liệt kê ngay đầu trang:
  - 🔴 Hợp đồng sắp hết hạn (trước 30 ngày) hoặc quá hạn.
  - 🟠 Khách **Chưa khai báo** hoặc **Sắp hết hạn tạm trú** (trước 15 ngày).
  - 🟡 Phòng chưa chốt điện nước hoặc chưa đóng tiền trong tháng.
- **Xuất danh sách khai báo VNeID / Công an phường**: Vào tab **Khách & Tạm trú** → bấm **Xuất Excel/CSV** (định dạng UTF-8 tiếng Việt chuẩn, giữ nguyên số `0` đầu của số CCCD và SĐT khi mở bằng Excel).

---

## Phần 3: Tự Động Build & Deploy Từ GitHub

Dự án đã tích hợp sẵn file workflow `.github/workflows/deploy-pages.yml`:
1. **Bật GitHub Pages tự động**: Trên trang GitHub của repository → vào **Settings** → **Pages** → mục **Build and deployment / Source** chọn **GitHub Actions**. Từ lúc này mỗi lần bạn `git push` lên nhánh `main`, GitHub sẽ tự chạy `npm run build` và cập nhật trang web `https://<ten-github>.github.io/<ten-repo>/`.
2. **Kết nối Cloudflare tự động cập nhật từ GitHub** *(tùy chọn)*: Vào [Cloudflare Dashboard](https://dash.cloudflare.com) → **Workers & Pages** → chọn **`quan-ly-nha-cho-thue`** → **Settings → Builds** → kết nối tới repo GitHub vừa tạo (Build command: `npm run build`, Deploy directory: `dist`).
