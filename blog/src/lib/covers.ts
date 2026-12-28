/**
 * Cách đặt ảnh bìa trong khung 16:9 của thẻ bài. Ảnh đúng khuôn thì không cần khai báo ở đây.
 * Ảnh lệch khuôn mà để mặc định sẽ bị xén hai bên, hay mất chữ: hoặc hiện trọn ảnh trên nền cùng màu, hoặc giữ lại phía có tên.
 */
const FILM = 'object-fit:contain;background:#0a1024';
const FROM_LEFT = 'object-position:0 0';

export const COVER_STYLES: Record<string, string> = {
  'instag-tung-buoc': FILM, 'synctalk-tung-buoc': FILM, 'danh-gia-bo-phan-loai': FILM, 'ham-kich-hoat': FILM, 'p-value': FILM,
  pca: FILM, jev: FILM, 'mixture-of-experts': FILM, quantization: FILM,
  'transformer-explainer': 'object-fit:contain;padding:0 3%;background:#fdfdfe',
  'inference-engineering': 'object-fit:contain;background:#fff',
  'paged-attention': 'object-fit:contain;background:#fdfdfa',
  // Dải tên màu đen ở trên, sơ đồ nền trắng ở dưới: phần dư của khung nối tiếp đúng hai màu ấy.
  'diffusion-explainer': 'object-fit:contain;background:linear-gradient(#0a0a0a 50%,#fcfcfc 50%)',
  fairvis: FROM_LEFT, dodrio: FROM_LEFT, ganlab: FROM_LEFT, 'cnn-explainer': FROM_LEFT,
  energyvis: 'object-position:50% 0',
};

export const coverStyle = (id: string): string | undefined => COVER_STYLES[id];
