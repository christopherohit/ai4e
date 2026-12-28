# Hoá đơn điện của một lần dạy máy

Hình tương tác đứng trên công cụ EnergyVis gốc, cho bài `energyvis`.

1. Oát nhân giờ: đếm ô vở, mỗi ô 0,1 ký điện. Bấm vào ô để đổi sức ăn và giờ chạy.
2. PUE: thêm phần điện của máy lạnh, đèn và hao hụt.
3. Bản đồ ô vuông: mỗi ô một bang, cộng thêm Việt Nam. Bóng bay đếm khí thải.
4. Đo vài vòng rồi kéo thẳng: hồi quy tuyến tính, đúng cách EnergyVis làm.
5. Đổi card: trung bình điều hoà, thêm máy cùng loại thì điện không đổi.
6. Những gì công-tơ không thấy: số của BLOOM.

`model.ts` giữ dữ liệu và phép tính, có test trong `blog/tests/unit/energyvis-labs.test.ts`.
