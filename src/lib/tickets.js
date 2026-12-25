import QRCode from 'qrcode';

// The QR opens the staff scan page. Signed-in team members see the holder's details;
// anyone else only reaches the admin sign-in, so the code alone reveals nothing.
export const scanUrl = (code) => `${window.location.origin}/admin/scan/${encodeURIComponent(code)}`;
export const ticketPageUrl = (code) => `/ticket/${encodeURIComponent(code)}`;
export const ticketPageLink = (code) => `${window.location.origin}${ticketPageUrl(code)}`;

/** Statuses where the QR is live and the ticket can be downloaded. */
export const APPROVED = ['valid', 'checked_in'];

/** wa.me link with a ready-to-send message. Pakistani numbers like 0328… become 92328…. */
export function whatsappLink(phone, text) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = `92${digits.slice(1)}`;
  else if (digits.length === 10 && digits.startsWith('3')) digits = `92${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export const approvalMessage = (ticket) =>
  `Assalam o Alaikum ${ticket.full_name.split(' ')[0]}! Your RYZ'27 registration is approved. ` +
  `Download your entry ticket (QR) here: ${ticketPageLink(ticket.code)}\nTicket: ${ticket.ref}. Show the QR at the entrance.`;
// (Sent by an admin from their own WhatsApp with the "Send on WhatsApp" button: free, no API token.)

/** Pull a ticket code out of anything staff paste or scan: a full URL or the bare code. */
export function extractCode(text) {
  const value = String(text || '').trim();
  const fromUrl = value.match(/\/(?:admin\/scan|ticket)\/([A-Za-z0-9_-]{16,64})/);
  if (fromUrl) return fromUrl[1];
  return /^[A-Za-z0-9_-]{16,64}$/.test(value) ? value : null;
}

// Dark modules on a light background scan reliably on every phone camera.
export const QR_COLORS = { dark: '#1a1208', light: '#f6ecd6' };

export function qrDataUrl(text, width = 360) {
  return QRCode.toDataURL(text, { width, margin: 2, errorCorrectionLevel: 'M', color: QR_COLORS });
}

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

/** Draws a printable ticket (PNG) on a canvas and downloads it. */
export async function downloadTicket({ code, ref, full_name, role }, logoSrc) {
  const W = 720;
  const H = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  await document.fonts?.ready;

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1c140b');
  bg.addColorStop(1, '#0b0805');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#a9823f';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  ctx.strokeStyle = 'rgba(212,174,106,0.35)';
  ctx.strokeRect(34, 34, W - 68, H - 68);

  const [logo, qr] = await Promise.all([loadImage(logoSrc), loadImage(await qrDataUrl(scanUrl(code), 420))]);
  const lw = 150;
  ctx.drawImage(logo, (W - lw) / 2, 70, lw, (lw * logo.height) / logo.width);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f0d199';
  ctx.font = '600 54px Cinzel, Georgia, serif';
  ctx.fillText("RYZ'27", W / 2, 290);
  ctx.fillStyle = '#d4ae6a';
  ctx.font = '500 20px Cinzel, Georgia, serif';
  ctx.fillText('ROYALTY  MEETS  RHYTHM', W / 2, 326);

  ctx.drawImage(qr, (W - 420) / 2, 370, 420, 420);

  ctx.fillStyle = '#f3e9d6';
  ctx.font = '600 34px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(full_name, W / 2, 860, W - 120);
  ctx.fillStyle = '#d4ae6a';
  ctx.font = '500 20px Cinzel, Georgia, serif';
  ctx.fillText(role.toUpperCase(), W / 2, 900);
  ctx.fillStyle = 'rgba(243,233,214,0.7)';
  ctx.font = '500 22px Cinzel, Georgia, serif';
  ctx.fillText(ref, W / 2, 960);
  ctx.font = 'italic 18px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Show this QR at the entrance · Bahawalpur', W / 2, 1000);

  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `${ref}.png`;
  a.click();
}
