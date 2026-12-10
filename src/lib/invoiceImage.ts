import { InvoiceDocumentData } from '../components/InvoiceDocumentModal';
import {
  OFFICIAL_ADDRESS,
  OFFICIAL_QRIS_IMAGE,
  OFFICIAL_QRIS_MERCHANT,
  OFFICIAL_QRIS_NMID,
  OFFICIAL_WA_DISPLAY,
  UNIT_META,
  formatIDR,
} from './format';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string,
  stroke?: string,
  lineWidth = 1.5
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
): number {
  const words = text.split(/\s+/);
  let line = '';
  let curY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
      lineCount++;
      if (lineCount >= maxLines - 1) break;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

/**
 * Renders a crisp, print-quality PNG image of the official ANARA Invoice / Receipt
 * including the real ANARA QRIS image so clients can scan directly on WhatsApp!
 */
export async function generateInvoicePngBlob(invoice: InvoiceDocumentData): Promise<Blob> {
  const isPaid = invoice.status === 'paid';
  const isDp = invoice.invoice_type === 'dp';
  const isFull = invoice.invoice_type === 'full';
  const payTypeLabel = isFull ? 'Pembayaran Penuh 100% (Tanpa DP)' : isDp ? 'Pembayaran Uang Muka (DP)' : 'Pembayaran Pelunasan Akhir';
  const issuedDate = (invoice.created_at || new Date().toISOString()).slice(0, 10);
  const unitMeta = invoice.unit ? UNIT_META[invoice.unit] : null;

  const W = 1080;
  const H = isPaid ? 1240 : 1680;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Background Ivory + White Card
  ctx.fillStyle = '#F7F7F5';
  ctx.fillRect(0, 0, W, H);
  drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 36, '#FFFFFF', '#E5E5E2', 2);

  const pad = 84;
  let y = 104;

  // Load official wordmark & QRIS images in parallel
  const [logoImg, qrisImg] = await Promise.all([
    loadImage('./logo/wordmark-hitam.svg'),
    !isPaid ? loadImage(OFFICIAL_QRIS_IMAGE) : Promise.resolve(null),
  ]);

  // Top Header Left: Wordmark + Tagline + Address
  if (logoImg) {
    const ratio = logoImg.width / Math.max(1, logoImg.height);
    const lh = 48;
    ctx.drawImage(logoImg, pad, y - 6, lh * ratio, lh);
  } else {
    ctx.fillStyle = '#0A0A0B';
    ctx.font = '700 44px Sora, sans-serif';
    ctx.fillText('anara', pad, y + 32);
  }

  ctx.fillStyle = '#C6A15B';
  ctx.font = '700 16px Sora, sans-serif';
  ctx.fillText('BEYOND VALUE  ·  STUDIO  ·  EDUKASI  ·  TECH', pad, y + 72);

  ctx.fillStyle = '#737373';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(OFFICIAL_ADDRESS, pad, y + 104);
  ctx.fillStyle = '#0A0A0B';
  ctx.font = '700 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`WhatsApp Resmi: ${OFFICIAL_WA_DISPLAY}`, pad, y + 132);

  // Top Header Right: Status Badge + Invoice Number
  const badgeText = isPaid ? 'KUITANSI LUNAS' : 'INVOICE TAGIHAN';
  const badgeBg = isPaid ? '#0F9D76' : '#0A0A0B';
  drawRoundedRect(ctx, W - pad - 245, y - 6, 245, 46, 23, badgeBg);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 17px Sora, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, W - pad - 122.5, y + 23);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0A0A0B';
  ctx.font = '700 26px monospace';
  ctx.fillText(invoice.invoice_number, W - pad, y + 78);

  ctx.fillStyle = '#737373';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Terbit: ${issuedDate}`, W - pad, y + 106);

  ctx.fillStyle = isPaid ? '#0F9D76' : '#DC2626';
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    isPaid ? `Lunas: ${(invoice.paid_at || issuedDate).slice(0, 10)}` : `Jatuh Tempo: ${invoice.due_date}`,
    W - pad,
    y + 132
  );
  ctx.textAlign = 'left';

  // Official Aura Gradient Line
  y += 164;
  const grad = ctx.createLinearGradient(pad, y, W - pad, y);
  grad.addColorStop(0, '#7C3AED');
  grad.addColorStop(1, '#1FA2FF');
  ctx.fillStyle = grad;
  ctx.fillRect(pad, y, W - pad * 2, 6);

  // Bill To & Order Info Box
  y += 32;
  drawRoundedRect(ctx, pad, y, W - pad * 2, 134, 24, '#F7F7F5', '#E8E8E5', 1.5);

  ctx.fillStyle = '#737373';
  ctx.font = '700 15px Sora, sans-serif';
  ctx.fillText('DITAGIHKAN KEPADA', pad + 28, y + 36);

  ctx.fillStyle = '#0A0A0B';
  ctx.font = '700 26px Sora, sans-serif';
  ctx.fillText(invoice.client_name, pad + 28, y + 74);

  ctx.fillStyle = '#52525B';
  ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`WhatsApp: ${invoice.client_whatsapp || '-'}`, pad + 28, y + 106);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#737373';
  ctx.font = '700 15px Sora, sans-serif';
  ctx.fillText('REFERENSI ORDER', W - pad - 28, y + 36);

  ctx.fillStyle = '#0A0A0B';
  ctx.font = '700 26px monospace';
  ctx.fillText(invoice.order_number, W - pad - 28, y + 74);

  ctx.fillStyle = unitMeta?.color || '#7C3AED';
  ctx.font = '700 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(unitMeta?.name || 'ANARA', W - pad - 28, y + 106);
  ctx.textAlign = 'left';

  // Line Item Table
  y += 164;
  drawRoundedRect(ctx, pad, y, W - pad * 2, 260, 24, '#FFFFFF', '#E4E4E7', 1.5);

  // Table Header
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, y, W - pad * 2, 58, [24, 24, 0, 0]);
  ctx.fillStyle = '#0A0A0B';
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('DESKRIPSI LAYANAN', pad + 28, y + 36);
  ctx.textAlign = 'right';
  ctx.fillText('NOMINAL', W - pad - 28, y + 36);
  ctx.textAlign = 'left';

  // Item Row
  ctx.fillStyle = '#0A0A0B';
  ctx.font = '700 24px Sora, sans-serif';
  wrapText(ctx, invoice.package_name, pad + 28, y + 98, 560, 30, 2);

  ctx.fillStyle = '#52525B';
  ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `${payTypeLabel}${invoice.dp_scheme && !isFull ? ` · Skema ${invoice.dp_scheme}` : ''}`,
    pad + 28,
    y + 138
  );
  if (invoice.final_amount) {
    ctx.fillStyle = '#737373';
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Total nilai kontrak order: ${formatIDR(invoice.final_amount)}`, pad + 28, y + 168);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0A0A0B';
  ctx.font = '700 28px Sora, sans-serif';
  ctx.fillText(formatIDR(invoice.amount), W - pad - 28, y + 106);
  ctx.textAlign = 'left';

  // Grand Total Strip inside table
  ctx.fillStyle = '#F7F7F5';
  ctx.fillRect(pad + 2, y + 188, W - pad * 2 - 4, 70);
  ctx.strokeStyle = '#E4E4E7';
  ctx.beginPath();
  ctx.moveTo(pad, y + 188);
  ctx.lineTo(W - pad, y + 188);
  ctx.stroke();

  ctx.fillStyle = '#52525B';
  ctx.font = '700 16px Sora, sans-serif';
  ctx.fillText(isPaid ? 'TOTAL TELAH DITERIMA (LUNAS)' : 'TOTAL YANG HARUS DIBAYAR', pad + 28, y + 230);

  ctx.textAlign = 'right';
  ctx.fillStyle = isPaid ? '#0F9D76' : '#7C3AED';
  ctx.font = '700 36px Sora, sans-serif';
  ctx.fillText(formatIDR(invoice.amount), W - pad - 28, y + 234);
  ctx.textAlign = 'left';

  y += 292;

  if (isPaid) {
    // Paid Stamp Box
    drawRoundedRect(ctx, pad, y, W - pad * 2, 180, 24, '#ECFDF5', '#0F9D76', 2);
    ctx.fillStyle = '#0F9D76';
    ctx.font = '700 26px Sora, sans-serif';
    ctx.fillText('PEMBAYARAN TERVERIFIKASI LUNAS', pad + 32, y + 58);

    ctx.fillStyle = '#0A0A0B';
    ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Dikonfirmasi oleh Manager Keuangan ANARA (M. Fadilah Alkadri).', pad + 32, y + 100);

    ctx.fillStyle = '#52525B';
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Kuitansi digital ini sah sebagai bukti pembayaran resmi ANARA (SOP-002 & SOP-007).', pad + 32, y + 136);
  } else {
    // QRIS Payment Section (Large, scannable right from WhatsApp!)
    drawRoundedRect(ctx, pad, y, W - pad * 2, 620, 28, '#F7F7F5', '#E4E4E7', 1.5);

    ctx.fillStyle = '#7C3AED';
    ctx.font = '700 16px Sora, sans-serif';
    ctx.fillText('PEMBAYARAN RESMI VIA QRIS NASIONAL', pad + 32, y + 44);

    ctx.fillStyle = '#0A0A0B';
    ctx.font = '700 26px Sora, sans-serif';
    ctx.fillText(`${OFFICIAL_QRIS_MERCHANT} · NMID ${OFFICIAL_QRIS_NMID}`, pad + 32, y + 80);

    if (qrisImg) {
      // Draw crisp QRIS card centered on left + instructions on right
      const qrisH = 490;
      const qrisW = Math.round((qrisImg.width / Math.max(1, qrisImg.height)) * qrisH);
      const qx = pad + 32;
      const qy = y + 104;
      drawRoundedRect(ctx, qx - 6, qy - 6, qrisW + 12, qrisH + 12, 18, '#FFFFFF', '#D4D4D8', 1.5);
      ctx.drawImage(qrisImg, qx, qy, qrisW, qrisH);

      const ix = qx + qrisW + 38;
      const iw = W - pad - 32 - ix;
      let iy = y + 142;

      ctx.fillStyle = '#0A0A0B';
      ctx.font = '700 22px Sora, sans-serif';
      ctx.fillText('Cara Pembayaran:', ix, iy);
      iy += 42;

      const steps = [
        '1. Buka aplikasi Mobile Banking atau E-Wallet (BCA, BRI, Mandiri, BNI, BSI, DANA, GoPay, OVO, ShopeePay).',
        '2. Pilih menu Scan QRIS dan pindai gambar QRIS Anara studio di samping.',
        `3. Masukkan nominal tepat ${formatIDR(invoice.amount)} dan selesaikan pembayaran.`,
        `4. Kirim screenshot bukti bayar ke WhatsApp Resmi ${OFFICIAL_WA_DISPLAY} atau unggah di halaman Lacak Order ANARA.`,
      ];

      ctx.fillStyle = '#27272A';
      ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
      for (const st of steps) {
        iy = wrapText(ctx, st, ix, iy, iw, 28, 4) + 18;
      }

      drawRoundedRect(ctx, ix, iy + 6, iw, 74, 16, '#FFFFFF', '#7C3AED', 1.5);
      ctx.fillStyle = '#7C3AED';
      ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
      wrapText(
        ctx,
        isDp
          ? 'Pengerjaan dimulai segera setelah DP dikonfirmasi Manager Keuangan.'
          : 'File akhir tanpa watermark dibuka otomatis setelah pelunasan dikonfirmasi.',
        ix + 16,
        iy + 34,
        iw - 32,
        22,
        3
      );
    }
  }

  // Footer
  ctx.fillStyle = '#737373';
  ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ANARA · Beyond Value · Sintang, Kalimantan Barat', pad, H - 72);
  ctx.textAlign = 'right';
  ctx.fillText(`Konfirmasi WA: ${OFFICIAL_WA_DISPLAY}`, W - pad, H - 72);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Gagal membuat gambar PNG Invoice.'))),
      'image/png',
      1.0
    );
  });
}
