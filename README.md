# Sổ QLCL điện tử – Khoa Phục hồi chức năng

App quản lý các việc quản lý chất lượng định kỳ của khoa. Kế hoạch chi tiết: xem `doc/plan.md` (lưu riêng, không đưa lên kho mã công khai).

- Giao diện: trang web tĩnh (GitHub Pages), không cần cài đặt.
- Dữ liệu: Firebase Firestore (gói miễn phí), khóa bằng `firestore.rules`.
- `firebase-config.js` là cấu hình web công khai của Firebase, **không phải bí mật**.
- Không có khóa AI, mật khẩu hay mã truy cập nào trong kho mã này.
- Không bao giờ nhập tên người bệnh.

Thử tự động (máy giả lập, không đụng dữ liệu thật): `npm install`, rồi `npm run test:rules`.
