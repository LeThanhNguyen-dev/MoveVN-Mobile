# Phản hồi đánh giá, lịch đội xe và điều hướng thông báo

## Phản hồi đánh giá

Khách thuê và chủ xe mở booking đã hoàn tất để xem đánh giá của cả hai bên. Người được đánh giá có thể tạo hoặc sửa một phản hồi công khai, tối đa 1.000 ký tự. Phản hồi cũng xuất hiện trong đánh giá trên trang xe và hồ sơ công khai. API kiểm tra quyền người nhận và trạng thái hoàn tất của booking.

Mobile gọi `PUT /api/reviews/{reviewId}/reply`. Khi sửa, gửi kèm `version` đã đọc. Nếu server trả 409 do có người lưu trước, app giữ nội dung đang nhập, khóa lưu và cho phép tải lại. Không tự ghi đè phiên bản mới. Đăng xuất hoặc đổi tài khoản sẽ loại bỏ kết quả của yêu cầu cũ.

Thông báo phản hồi mở màn hình đánh giá theo `bookingId` và ưu tiên `reviewId` được nhắc đến. Nếu đánh giá không còn tồn tại, app thông báo và vẫn hiển thị các đánh giá còn truy cập được trong booking.

## Lịch đội xe của chủ xe

Vai trò Chủ xe → Tổng quan hoặc Tài khoản → Lịch đội xe. Dữ liệu lấy từ `GET /api/owner/calendar`, được Backend giới hạn theo chủ xe đang đăng nhập.

- Chuyển tuần/tháng, hôm nay và kỳ trước/sau.
- Lọc xe theo từ khóa, loại xe, trạng thái hiện tại và khoảng ngày tối đa 62 ngày; phân trang danh sách xe.
- Cột xe cố định, lưới ngày cuộn ngang; màu phân biệt chờ duyệt, lịch thuê, đã trả, chuẩn bị xe, chặn lịch và quá hạn.
- Chạm ô ngày để xem các sự kiện và mở booking; chạm cột xe để mở hồ sơ xe.
- Ngày và giờ tính theo Việt Nam (UTC+7). Khoảng thời gian là nửa mở: sự kiện kết thúc đúng 00:00 không chiếm ngày kế tiếp. Mốc trả dự kiến được ghi chú khi chưa có giờ trả thực tế.

Đây là màn hình chỉ đọc. Việc xem lịch không tự đổi trạng thái booking, chặn/mở lịch hay thay đổi tiền. Bộ đếm trạng thái và nhận/trả trong 24 giờ tuân theo hợp đồng API; bộ lọc trạng thái áp dụng cho danh sách xe, không tự tính lại bộ đếm tổng từ trang hiện tại.

## Điều hướng thông báo

Trong trung tâm thông báo có nút mở chat, đánh giá hoặc booking. Với chat, app lấy phòng qua API, xác minh thành viên và chuyển sang đúng vai trò Khách thuê/Chủ xe trước khi mở phòng. Khi mở từ danh sách thông báo trên iOS, app đợi đóng hộp thông báo rồi mới mở màn hình tiếp theo.

Các thông báo ticket, vi phạm, tranh chấp và lịch rảnh tiếp tục dùng luồng riêng; `bookingId` tham chiếu trong các thông báo đó không làm app mở nhầm booking. Không điều hướng theo URL tùy ý trong nội dung thông báo.

Việc chạm thông báo hệ thống dùng cùng bộ phân giải chat/đánh giá. Khả năng nhận push khi app đóng còn phụ thuộc cấu hình Backend và Firebase/APNs; xem [Thông báo đẩy](PUSH_NOTIFICATIONS.md). Bổ sung điều hướng không tự bật gửi push cho mọi loại thông báo ở Backend.

## Cấu trúc code

- `ownerCalendar/calendarModel.ts`: kiểu dữ liệu và quy tắc ngày/khung thời gian, không gọi API.
- `ownerCalendar/service.ts`: gọi API qua `apiClient` và `endpoints.owner.calendar`, kiểm tra phản hồi và phiên đăng nhập.
- `ownerCalendar/useFleetCalendar.ts`: quản lý bộ lọc, tải lại, loading/error, hủy yêu cầu cũ và điều chỉnh trang khi tổng xe thay đổi.
- `ownerCalendar/OwnerCalendarScreen.tsx`: hiển thị lịch và xử lý thao tác giao diện.
- `notifications/memberDestination.ts`: đọc metadata thành đích điều hướng; không truy cập store, API hoặc giao diện.
- `notifications/memberNavigation.ts`: xác minh phòng chat, phiên đăng nhập, vai trò và thực hiện điều hướng.
- `review/reviewService.ts`, `reviewNavigation.ts`, `components/`: lần lượt phụ trách API, trạng thái mở màn hình và giao diện đánh giá/phản hồi.

## Kiểm tra

Các kiểm thử mới nằm trong `ownerCalendar.test.ts`, `reviewReply.test.ts`, `memberDestination.test.ts`, `memberParityScreens.test.ts` và bổ sung cho `pushNotifications.test.ts`. Bao gồm quyền người nhận, xung đột phiên bản, chạm lưu lặp, đổi phiên đăng nhập, khoảng ngày, ranh giới UTC+7, phân trang, bộ lọc, lỗi API, giao diện Việt/Anh và chế độ tối.

Chạy `npm run typecheck`, `npm run i18n:check`, `npm run i18n:sync:check` và các test liên quan. Kiểm thử giao diện dùng React Test Renderer với API giả lập; vẫn cần chạy trên thiết bị thật để xác nhận bàn phím, cử chỉ cuộn và push qua hệ điều hành. Không dùng các test này để thay đổi database chung.
