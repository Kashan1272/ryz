const MAX_INPUT_BYTES = 15 * 1024 * 1024;
const MAX_SIDE = 1600;

/**
 * Turn a chosen screenshot into a compact JPEG data URL (typically 150–500 KB) so it uploads
 * quickly on mobile data. Re-drawing on a canvas also drops any hidden metadata.
 */
export async function compressImage(file) {
  if (!file) throw new Error('Choose your payment screenshot.');
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image (JPG or PNG screenshot).');
  if (file.size > MAX_INPUT_BYTES) throw new Error('That image is too large. Please choose one under 15 MB.');

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('This image could not be opened. Please upload a JPG or PNG screenshot.'));
      el.src = url;
    });
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    let quality = 0.85;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    // keep well under the 2 MB server limit
    while (dataUrl.length > 2.4 * 1024 * 1024 && quality > 0.4) {
      quality -= 0.15;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(url);
  }
}
