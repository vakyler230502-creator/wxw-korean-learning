# TOPIK Pro · WXW local

Mở: http://127.0.0.1:8768/

Bản này là gói sản phẩm tĩnh. API chỉ được dùng ở máy tạo tài liệu để rà soát và đề xuất hình minh họa. Website không có API key và không gọi API khi học.

Gói dùng dữ liệu tự biên soạn trong `data/questions.json`, có luyện theo vị trí, luyện nhóm, thi thử, ôn câu sai, đọc mẫu tiếng Hàn bằng trình duyệt, hình minh họa cho 60 câu nghe và trang báo cáo rà soát API. Hình nằm ở `assets/visuals/` và có `manifest.json` để dễ sửa hoặc thay thế.

Dữ liệu cũ 51.570 câu không nằm trong gói này và không bị sửa.

Trạng thái nội dung vẫn là `draft_api_needs_manual_review`. Báo cáo API nằm trong `data/review.json`. Khi sửa, chỉ sửa các tệp trong gói TOPIK này. Không sửa thư mục dữ liệu WXW cũ.
