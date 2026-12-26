# Tra cứu có soát lại (Agentic RAG, CRAG, Self-RAG)

Hình tương tác cho bài `agentic-rag-adaptive-retrieval`.

1. Soát tờ tìm được: quy tắc rẽ ba nhánh của CRAG (arXiv:2401.15884). Điểm của từng tờ giấy và hai mức ±0,5 là tự đặt, kéo được.
2. Chấm câu trả lời: công thức của Self-RAG (arXiv:2310.11511, mục 3.3) với trọng số mặc định 1; 1; 0,5. Điểm hai câu là tự đặt.
3. Tìm mấy vòng: số lượt đọc 1 + 2 + … + h, và F1 với thời gian thật ở **Bảng 1** của Adaptive-RAG (arXiv:2403.14403).
4. Chia hai làn: chi phí 100 câu hỏi khi quầy phân loại xếp đúng hoặc nhầm. Giá mỗi câu là tự đặt.
