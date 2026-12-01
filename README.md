# Phần mềm soạn hợp đồng cầm cố – Khối Bán Lẻ BIDV Hà Nội

Công cụ nội bộ chạy hoàn toàn trên trình duyệt: soạn hợp đồng cầm cố USD/VNĐ, phiếu nhập kho, tính kỳ hạn và tra cứu tỷ giá BIDV (ưu tiên USD – Mua chuyển khoản).

## Cấu trúc thư mục

```
index.html                         ← app (tải từ bản trên Claude, xem bước 1)
logo-bidv.png                      ← logo BIDV
rates.json                         ← dữ liệu tỷ giá, được cập nhật tự động
scripts/update-rates.mjs           ← script lấy tỷ giá từ Báo Mới (dự phòng: BIDV)
.github/workflows/update-rates.yml ← lịch chạy 2 tiếng/lần từ 7h đến 17h
```

## Cách đưa lên GitHub

1. **Lấy file app:** mở app trên Claude, tải trang về dưới dạng HTML, đổi tên thành `index.html` rồi đặt cùng thư mục với các file trên.
2. **Logo:** file `logo-bidv.png` đã có sẵn trong bộ này. Giữ nó ở thư mục gốc, cạnh `index.html`, thì app sẽ tự hiện logo.
3. **Tạo repository** trên GitHub, rồi tải toàn bộ thư mục này lên (giữ nguyên thư mục `.github` và `scripts`).
4. **Bật GitHub Pages:** vào *Settings → Pages → Build and deployment*, chọn *Deploy from a branch*, nhánh `main`, thư mục `/ (root)`. Link app có dạng `https://<tên-tài-khoản>.github.io/<tên-repo>/`.
5. **Cho phép tác vụ ghi dữ liệu:** vào *Settings → Actions → General → Workflow permissions*, chọn **Read and write permissions**.
6. **Chạy thử:** vào tab *Actions*, chọn **Cập nhật tỷ giá BIDV**, bấm **Run workflow**. Chạy xong, file `rates.json` sẽ có bản ghi mới (nếu tỷ giá đã đổi).

## Tỷ giá được cập nhật như thế nào

- GitHub tự chạy `scripts/update-rates.mjs` lúc **7h, 9h, 11h, 13h, 15h và 17h** (giờ Việt Nam). Giờ chạy thực tế có thể trễ vài phút đến khoảng 15 phút do GitHub xếp hàng.
- Script đọc bảng tỷ giá BIDV trên https://baomoi.com/tien-ich-ty-gia-ngoai-te-bidv.epi. Nếu Báo Mới lỗi hoặc đổi giao diện, script tự chuyển sang nguồn dữ liệu của bidv.com.vn.
- Script chỉ ghi khi bảng giá khác lần trước. Mỗi lần ghi là một **"lần thay đổi"** trong ngày, app hiện số lần này cùng diễn biến giá Mua CK. Dữ liệu được giữ 31 ngày gần nhất.
- App đọc `rates.json` mỗi khi mở trang và tự đọc lại mỗi 15 phút. Nếu mở app không qua web (file offline), app dùng bảng giá có sẵn trong file.

## Lưu ý

- Nếu repository không có hoạt động nào trong 60 ngày, GitHub có thể tự tắt lịch chạy. Khi đó vào tab *Actions*, bật lại workflow.
- Tỷ giá chỉ để tham khảo. Luôn đối chiếu trên hệ thống trước khi giải ngân.
- Chạy thử script trên máy: `node scripts/update-rates.mjs` (cần Node 18 trở lên).

Ứng dụng được phát triển bởi Nguyễn Duy Linh. Mọi đóng góp, góp ý xin vui lòng gửi về email linhnd46@bidv.com.vn
