// Danh sách nhóm mặc định, lấy theo cột "Đơn vị chịu trách nhiệm kiểm tra"
// trong file tự đánh giá QLCL_2026.xlsx của khoa. Quản trị khoa sửa/thêm được trong app.
// Lưu ý: mã "DD" = Điều dưỡng; Dinh dưỡng dùng mã "DINHDUONG".
export const DEFAULT_GROUPS = [
  { id: "DD",        thuTu: 1, ten: "Điều dưỡng",             tieuChi: ["C6.2", "C6.3"] },
  { id: "KHTH",      thuTu: 2, ten: "Kế hoạch tổng hợp",      tieuChi: ["A2.1", "A4.1", "A4.2", "C2.1", "C2.2", "C5.3", "C5.4", "C5.5", "D2.4"] },
  { id: "KSNK",      thuTu: 3, ten: "Kiểm soát nhiễm khuẩn",  tieuChi: ["C4.2", "C4.3", "C4.4", "C4.5"] },
  { id: "HCQT",      thuTu: 4, ten: "Hành chính quản trị",    tieuChi: ["A1.1", "A2.2", "A2.3", "A2.5", "A3.2", "B4.2", "C1.2", "D2.5"] },
  { id: "QLCL",      thuTu: 5, ten: "Quản lý chất lượng",     tieuChi: ["A4.6", "D1.2", "D2.2", "D3.1", "D3.2"] },
  { id: "DINHDUONG", thuTu: 6, ten: "Dinh dưỡng",             tieuChi: ["C7.3", "C7.4", "C7.5"] },
  { id: "VT",        thuTu: 7, ten: "Vật tư",                 tieuChi: ["A1.2", "A2.4", "D2.1"] },
  { id: "TCCB",      thuTu: 8, ten: "Tổ chức cán bộ",         tieuChi: ["B3.2", "C1.1"] },
  { id: "DUOC",      thuTu: 9, ten: "Dược",                   tieuChi: ["C9.4", "C9.5"] },
];
