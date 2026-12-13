import type { jsPDF } from 'jspdf';
import { ContractItem } from './types';
import { OFFICIAL_ADDRESS, OFFICIAL_WA_DISPLAY } from './format';

export interface ParsedSection {
  heading: string | null;
  lines: string[];
}

export function parseContractSections(bodyText: string): ParsedSection[] {
  const rawLines = (bodyText || '').replace(/\\n/g, '\n').split('\n');
  const sections: ParsedSection[] = [];
  let current: ParsedSection = { heading: null, lines: [] };

  for (const raw of rawLines) {
    const line = raw.trim();
    if (!line) continue;

    if (line.startsWith('## ')) {
      if (current.heading || current.lines.length) sections.push(current);
      current = { heading: line.replace(/^##\s+/, ''), lines: [] };
    } else if (/^(?:PASAL\s+\d+|KETENTUAN\s+KHUSUS|\d+\.\s+[A-Z\s&/()-]{4,}:?)/.test(line) && !line.startsWith('-')) {
      const colonIdx = line.indexOf(':');
      if (colonIdx > 0 && colonIdx < 52 && line.length > colonIdx + 4) {
        if (current.heading || current.lines.length) sections.push(current);
        current = {
          heading: line.slice(0, colonIdx).trim(),
          lines: [line.slice(colonIdx + 1).trim()],
        };
      } else {
        if (current.heading || current.lines.length) sections.push(current);
        current = { heading: line.replace(/:$/, ''), lines: [] };
      }
    } else {
      current.lines.push(line);
    }
  }
  if (current.heading || current.lines.length) sections.push(current);
  return sections;
}

interface TextSegment {
  text: string;
  bold: boolean;
  amber?: boolean;
}

function sanitizePdfText(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/\u00B7/g, '·')
    .replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, '')
    .replace(/\s+/g, ' ');
}

function tokenizeRichSegments(text: string): TextSegment[] {
  const clean = sanitizePdfText(text);
  const tokens = clean.split(/(\*\*[^*]+\*\*|\[BELUM DIISI\])/g);
  const out: TextSegment[] = [];

  for (const tok of tokens) {
    if (!tok) continue;
    if (tok === '[BELUM DIISI]') {
      out.push({ text: '[BELUM DIISI]', bold: true, amber: true });
      continue;
    }
    if (tok.startsWith('**') && tok.endsWith('**')) {
      out.push({ text: tok.slice(2, -2), bold: true });
      continue;
    }
    const autoParts = tok.split(
      /(Rp\s?[\d.,]+(?:\s?\/\s?bulan)?|\b\d+\s?\/\s?\d+\b|\b\d+(?:\.\d+)?%|\b(?:7|5|30)\s?(?:\([^)]+\)\s?)?hari(?:\s?kerja|\s?kalender)?|\b2\s?(?:\(dua\)\s?)?putaran\s?revisi|tanpa\s?watermark|tanpa\s?jaminan\s?kelulusan|RAHASIA\s?MUTLAK|RAHASIA\s?100%|0858-1169-9699)/gi
    );
    autoParts.forEach((part, idx) => {
      if (!part) return;
      out.push({ text: part, bold: idx % 2 === 1 });
    });
  }
  return out;
}

interface WordToken {
  word: string;
  bold: boolean;
  amber?: boolean;
}

function wrapRichLines(doc: jsPDF, segments: TextSegment[], maxWidth: number, fontSize: number): WordToken[][] {
  doc.setFontSize(fontSize);
  const words: WordToken[] = [];
  for (const seg of segments) {
    const parts = seg.text.split(/(\s+)/);
    for (const p of parts) {
      if (!p) continue;
      words.push({ word: p, bold: seg.bold, amber: seg.amber });
    }
  }

  const lines: WordToken[][] = [];
  let currentLine: WordToken[] = [];
  let currentW = 0;

  for (const w of words) {
    const isSpace = /^\s+$/.test(w.word);
    if (isSpace && currentLine.length === 0) continue;

    doc.setFont('helvetica', w.bold ? 'bold' : 'normal');
    const wWidth = doc.getTextWidth(w.word);

    if (currentLine.length > 0 && currentW + wWidth > maxWidth && !isSpace) {
      // trim trailing space on current line
      if (currentLine.length > 0 && /^\s+$/.test(currentLine[currentLine.length - 1].word)) {
        currentLine.pop();
      }
      lines.push(currentLine);
      currentLine = [w];
      currentW = wWidth;
    } else {
      currentLine.push(w);
      currentW += wWidth;
    }
  }
  if (currentLine.length > 0) {
    if (/^\s+$/.test(currentLine[currentLine.length - 1].word)) currentLine.pop();
    if (currentLine.length > 0) lines.push(currentLine);
  }
  return lines;
}

async function loadLogoPngDataUrl(): Promise<{ dataUrl: string; aspect: number } | null> {
  try {
    const candidates = ['./logo/wordmark-hitam.png', '/logo/wordmark-hitam.png'];
    for (const url of candidates) {
      const res = await fetch(url);
      if (!res.ok) continue;
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      const aspect = await new Promise<number>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img.naturalWidth / Math.max(1, img.naturalHeight));
        img.onerror = () => resolve(3.4);
        img.src = dataUrl;
      });
      return { dataUrl, aspect };
    }
  } catch {
    // Fallback cleanly to vector text logo
  }
  return null;
}

/**
 * Generates and directly downloads an official A4 vector PDF for any ANARA Contract.
 * Zero print dialog — triggers native browser file download immediately on Desktop, Android & iOS.
 */
export async function downloadContractPdf(contract: ContractItem): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = doc.internal.pageSize.getWidth(); // 210mm
  const pageH = doc.internal.pageSize.getHeight(); // 297mm
  const marginX = 16;
  const contentW = pageW - marginX * 2; // 178mm
  const bottomLimit = pageH - 18;
  let y = 16;

  const parsedFields: Record<string, string> =
    contract.fields ||
    (() => {
      try {
        return JSON.parse(contract.fields_json || '{}');
      } catch {
        return {};
      }
    })();

  const sections = parseContractSections(contract.body_text);
  const createdDate = (contract.created_at || new Date().toISOString()).slice(0, 10);

  const nilaiAkhir =
    parsedFields.nilai_akhir ||
    (parsedFields.final_amount ? `Rp${Number(parsedFields.final_amount).toLocaleString('id-ID')}` : null) ||
    parsedFields.honor ||
    parsedFields.honor_mitra ||
    null;
  const dpLabel =
    parsedFields.nominal_dp ||
    (parsedFields.dp_amount ? `Rp${Number(parsedFields.dp_amount).toLocaleString('id-ID')}` : null) ||
    parsedFields.skema_dp ||
    parsedFields.ketentuan_dp ||
    null;
  const pelunasanLabel = parsedFields.sisa_pelunasan || null;
  const clientLabel =
    parsedFields.pihak_kedua ||
    parsedFields.nama_klien ||
    parsedFields.client_name ||
    parsedFields.nama ||
    'Pihak Kedua';
  const tenggatLabel = parsedFields.tenggat || parsedFields.tanggal_mulai || parsedFields.fase_berjalan || null;

  const addNewPage = () => {
    doc.addPage();
    // Clean minimal running header on Page 2+
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(124, 58, 237);
    doc.text('ANARA · BEYOND VALUE', marginX, 11);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(115, 115, 115);
    doc.text(`Kontrak Resmi No. ${contract.contract_number}`, pageW - marginX, 11, { align: 'right' });
    doc.setDrawColor(229, 231, 235);
    doc.setLineWidth(0.3);
    doc.line(marginX, 13.5, pageW - marginX, 13.5);
    y = 20;
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      addNewPage();
    }
  };

  // =========================================================================
  // 1. KOP SURAT RESMI ANARA AURA
  // =========================================================================
  const logoInfo = await loadLogoPngDataUrl();
  if (logoInfo) {
    const lh = 9.5;
    const lw = Math.min(46, lh * logoInfo.aspect);
    doc.addImage(logoInfo.dataUrl, 'PNG', marginX, y - 1, lw, lh);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(10, 10, 11);
    doc.text('anara', marginX, y + 6.5);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(198, 161, 91); // Aura Gold
  doc.text('BEYOND VALUE · STUDIO · EDUKASI · TECH', marginX, y + 12.2);

  // Right-aligned official contact info
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(10, 10, 11);
  doc.text('ANARA (Anara Tech)', pageW - marginX, y + 2.5, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(sanitizePdfText(OFFICIAL_ADDRESS), pageW - marginX, y + 7, { align: 'right' });
  doc.text(`WhatsApp Resmi: ${OFFICIAL_WA_DISPLAY}`, pageW - marginX, y + 11.5, { align: 'right' });

  y += 15.5;
  // 3-segment Aura Gradient Stripe
  const segW = contentW / 3;
  doc.setFillColor(124, 58, 237); // Violet
  doc.rect(marginX, y, segW, 1.3, 'F');
  doc.setFillColor(37, 99, 235); // Blue
  doc.rect(marginX + segW, y, segW, 1.3, 'F');
  doc.setFillColor(15, 157, 118); // Emerald
  doc.rect(marginX + segW * 2, y, segW, 1.3, 'F');
  y += 7;

  // =========================================================================
  // 2. JUDUL DOKUMEN FORMAL
  // =========================================================================
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(124, 58, 237);
  doc.text(
    sanitizePdfText(`DOKUMEN RESMI TEMPLAT ${contract.template_code} · ${contract.template_name.toUpperCase()}`),
    pageW / 2,
    y,
    { align: 'center' }
  );
  y += 5.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(10, 10, 11);
  const titleLines = doc.splitTextToSize(sanitizePdfText(contract.title), contentW - 10) as string[];
  for (const tl of titleLines) {
    doc.text(tl, pageW / 2, y, { align: 'center' });
    y += 6;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const statusText = contract.status === 'signed' ? 'Disetujui Digital' : 'Siap Disetujui';
  doc.text(
    `Nomor: ${contract.contract_number}  ·  Tanggal Terbit: ${createdDate}  ·  Versi ${contract.version}  ·  Status: ${statusText}`,
    pageW / 2,
    y,
    { align: 'center' }
  );
  y += 7;

  // =========================================================================
  // 3. RINGKASAN POIN PENTING (EXECUTIVE SUMMARY BOX)
  // =========================================================================
  const summaryCards: Array<{ label: string; value: string; color: [number, number, number] }> = [];
  if (nilaiAkhir) summaryCards.push({ label: 'Total Nilai', value: sanitizePdfText(nilaiAkhir), color: [10, 10, 11] });
  if (dpLabel) summaryCards.push({ label: 'Uang Muka (DP)', value: sanitizePdfText(dpLabel), color: [124, 58, 237] });
  if (pelunasanLabel) summaryCards.push({ label: 'Pelunasan', value: sanitizePdfText(pelunasanLabel), color: [15, 157, 118] });
  if (tenggatLabel) summaryCards.push({ label: 'Tenggat / Jadwal', value: sanitizePdfText(tenggatLabel), color: [10, 10, 11] });

  if (summaryCards.length > 0) {
    ensureSpace(26);
    const boxH = 22.5;
    doc.setFillColor(247, 247, 245);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, y, contentW, boxH, 3, 3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(115, 115, 115);
    doc.text('RINGKASAN POIN UTAMA PERJANJIAN', marginX + 4, y + 4.8);

    const cardGap = 3;
    const innerW = contentW - 8;
    const cardW = (innerW - cardGap * (summaryCards.length - 1)) / summaryCards.length;
    summaryCards.forEach((sc, idx) => {
      const cx = marginX + 4 + idx * (cardW + cardGap);
      const cy = y + 7;
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(232, 234, 237);
      doc.roundedRect(cx, cy, cardW, 12.5, 2, 2, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(115, 115, 115);
      doc.text(sc.label, cx + 2.8, cy + 4.3);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(sc.color[0], sc.color[1], sc.color[2]);
      const valTrunc = doc.splitTextToSize(sc.value, cardW - 5)[0] || sc.value;
      doc.text(valTrunc, cx + 2.8, cy + 9.8);
    });

    y += boxH + 5;
  }

  // =========================================================================
  // 4. IDENTITAS PARA PIHAK
  // =========================================================================
  if (contract.template_code !== '07') {
    const p2Lines: Array<[string, string]> = [];
    if (parsedFields.whatsapp_klien) p2Lines.push(['WhatsApp: ', sanitizePdfText(parsedFields.whatsapp_klien)]);
    if (parsedFields.paket) p2Lines.push(['Layanan: ', sanitizePdfText(parsedFields.paket)]);
    if (parsedFields.kampus) {
      p2Lines.push([
        'Kampus / Jalur: ',
        sanitizePdfText(`${parsedFields.kampus} (${parsedFields.jalur_edukasi || '-'})`),
      ]);
    }
    const partyH = Math.max(25, 14 + Math.max(3, p2Lines.length) * 4.2);
    ensureSpace(partyH + 4);

    const colW = (contentW - 4) / 2;

    // Pihak Pertama
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(marginX, y, colW, partyH, 3, 3, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(124, 58, 237);
    doc.text('PIHAK PERTAMA', marginX + 4, y + 5);
    doc.setFontSize(9.5);
    doc.setTextColor(10, 10, 11);
    doc.text('ANARA - Beyond Value', marginX + 4, y + 10);

    doc.setFontSize(8);
    const p1Rows: Array<[string, string]> = [
      ['Pemilik: ', 'M. Wilda Alfiansyah'],
      ['Mitra Keuangan: ', 'M. Fadilah Alkadri'],
      ['WhatsApp Resmi: ', OFFICIAL_WA_DISPLAY],
    ];
    p1Rows.forEach(([k, v], i) => {
      const ry = y + 14.5 + i * 4.2;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(k, marginX + 4, ry);
      const kw = doc.getTextWidth(k);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(10, 10, 11);
      doc.text(v, marginX + 4 + kw, ry);
    });

    // Pihak Kedua
    const p2X = marginX + colW + 4;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(p2X, y, colW, partyH, 3, 3, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(15, 157, 118);
    doc.text('PIHAK KEDUA', p2X + 4, y + 5);
    doc.setFontSize(9.5);
    doc.setTextColor(10, 10, 11);
    const p2NameLine = (doc.splitTextToSize(sanitizePdfText(clientLabel), colW - 8) as string[])[0] || clientLabel;
    doc.text(p2NameLine, p2X + 4, y + 10);

    doc.setFontSize(8);
    p2Lines.forEach(([k, v], i) => {
      const ry = y + 14.5 + i * 4.2;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(k, p2X + 4, ry);
      const kw = doc.getTextWidth(k);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(10, 10, 11);
      const valClip = (doc.splitTextToSize(v, colW - 8 - kw) as string[])[0] || v;
      doc.text(valClip, p2X + 4 + kw, ry);
    });

    y += partyH + 5.5;
  }

  // =========================================================================
  // 5. PASAL-PASAL TERSTRUKTUR DENGAN INLINE BOLD
  // =========================================================================
  const bodyFontSize = 8.8;
  const lineH = 4.6;

  for (const sec of sections) {
    // Pre-calculate wrapped lines for every item in this section
    const renderedItems = sec.lines.map((line) => {
      const isBullet = line.startsWith('- ') || line.startsWith('• ');
      const cleanLine = isBullet ? line.slice(2).trim() : line;
      const segs = tokenizeRichSegments(cleanLine);
      const textMaxW = isBullet ? contentW - 13 : contentW - 8;
      const wrapped = wrapRichLines(doc, segs, textMaxW, bodyFontSize);
      return { isBullet, wrapped };
    });

    // Ensure at least heading + first paragraph fit on current page
    const firstItemLines = renderedItems[0]?.wrapped.length || 1;
    const minBlockH = (sec.heading ? 9 : 2) + firstItemLines * lineH + 5;
    ensureSpace(minBlockH);

    // Draw section heading with Aura violet accent bar
    if (sec.heading) {
      doc.setFillColor(124, 58, 237);
      doc.roundedRect(marginX, y - 3.2, 1.4, 4.4, 0.7, 0.7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(10, 10, 11);
      doc.text(sanitizePdfText(sec.heading), marginX + 3.5, y);
      y += 2;
      doc.setDrawColor(232, 234, 237);
      doc.setLineWidth(0.25);
      doc.line(marginX, y, pageW - marginX, y);
      y += 4.5;
    }

    // Draw lines with mixed normal/bold styling
    for (const item of renderedItems) {
      const itemHeight = item.wrapped.length * lineH + 1.4;
      if (y + itemHeight > bottomLimit) {
        addNewPage();
      }

      const startX = item.isBullet ? marginX + 7.5 : marginX + 3;
      if (item.isBullet) {
        doc.setFillColor(124, 58, 237);
        doc.circle(marginX + 4.3, y - 1.1, 0.75, 'F');
      }

      for (const lineTokens of item.wrapped) {
        if (y + lineH > bottomLimit) {
          addNewPage();
        }
        let cursorX = startX;
        doc.setFontSize(bodyFontSize);
        for (const tk of lineTokens) {
          doc.setFont('helvetica', tk.bold ? 'bold' : 'normal');
          if (tk.amber) {
            doc.setTextColor(180, 83, 9);
          } else if (tk.bold) {
            doc.setTextColor(10, 10, 11);
          } else {
            doc.setTextColor(45, 45, 50);
          }
          doc.text(tk.word, cursorX, y);
          cursorX += doc.getTextWidth(tk.word);
        }
        y += lineH;
      }
      y += 1.2;
    }

    y += 3;
  }

  // =========================================================================
  // 6. KOTAK PENGINGAT ATURAN BAKU
  // =========================================================================
  const noticeText = `Catatan Penting: Pengerjaan dimulai setelah DP atau pembayaran tercatat di sistem ANARA. File akhir tanpa watermark dibuka otomatis setelah pelunasan tercatat. Semua komunikasi resmi hanya melalui WhatsApp ${OFFICIAL_WA_DISPLAY}.`;
  doc.setFontSize(8.2);
  const noticeLines = doc.splitTextToSize(noticeText, contentW - 10) as string[];
  const noticeH = noticeLines.length * 4.2 + 7;
  ensureSpace(noticeH + 4);

  doc.setFillColor(245, 243, 255);
  doc.setDrawColor(196, 181, 253);
  doc.setLineWidth(0.35);
  doc.roundedRect(marginX, y, contentW, noticeH, 3, 3, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(55, 48, 107);
  let ny = y + 5.2;
  for (const nl of noticeLines) {
    doc.text(nl, marginX + 5, ny);
    ny += 4.2;
  }
  y += noticeH + 6;

  // =========================================================================
  // 7. BLOK TANDA TANGAN & STEMPEL PERSETUJUAN DIGITAL
  // =========================================================================
  if (contract.signature) {
    ensureSpace(32);
    const sigBoxH = 28;
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(15, 157, 118);
    doc.setLineWidth(0.45);
    doc.roundedRect(marginX, y, contentW, sigBoxH, 3, 3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 157, 118);
    doc.text('PERSETUJUAN ELEKTRONIK TERVERIFIKASI & SAH', marginX + 5, y + 6.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(10, 10, 11);
    doc.text(`Disetujui oleh: ${sanitizePdfText(contract.signature.signer_name)}`, marginX + 5, y + 12.2);

    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Waktu Persetujuan: ${contract.signature.signed_at}   ·   Alamat IP: ${contract.signature.ip_address}`,
      marginX + 5,
      y + 17.5
    );

    doc.setFont('courier', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(`Sidik Dokumen (Hash): ${contract.signature.doc_hash}`, marginX + 5, y + 23);

    y += sigBoxH + 4;
  } else {
    ensureSpace(44);
    const colW = (contentW - 6) / 2;
    const sigH = 38;

    // Pihak Pertama
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(215, 220, 226);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, y, colW, sigH, 3, 3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('PIHAK PERTAMA · ANARA', marginX + colW / 2, y + 6.5, { align: 'center' });

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.8);
    doc.setTextColor(148, 163, 184);
    doc.text('Terverifikasi Sistem ANARA', marginX + colW / 2, y + 19, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(10, 10, 11);
    doc.text('M. Wilda Alfiansyah', marginX + colW / 2, y + 30.5, { align: 'center' });
    doc.setDrawColor(10, 10, 11);
    doc.line(marginX + colW / 2 - 20, y + 31.5, marginX + colW / 2 + 20, y + 31.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Pemilik ANARA', marginX + colW / 2, y + 35, { align: 'center' });

    // Pihak Kedua
    const s2X = marginX + colW + 6;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(190, 198, 208);
    doc.roundedRect(s2X, y, colW, sigH, 3, 3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('PIHAK KEDUA', s2X + colW / 2, y + 6.5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(115, 115, 115);
    doc.text(`Persetujuan Digital (Kode WA: ${contract.verify_code})`, s2X + colW / 2, y + 16.5, { align: 'center' });
    doc.text('atau Materai Rp10.000 bila cetak kertas', s2X + colW / 2, y + 20.5, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(10, 10, 11);
    const cName = (doc.splitTextToSize(sanitizePdfText(clientLabel), colW - 10) as string[])[0] || clientLabel;
    doc.text(cName, s2X + colW / 2, y + 30.5, { align: 'center' });
    doc.setDrawColor(10, 10, 11);
    doc.line(s2X + colW / 2 - 20, y + 31.5, s2X + colW / 2 + 20, y + 31.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Tanda Tangan & Nama Terang', s2X + colW / 2, y + 35, { align: 'center' });

    y += sigH + 4;
  }

  // =========================================================================
  // 8. RUNNING FOOTER ON EVERY PAGE
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  const shortHash = (contract.doc_hash || '').slice(0, 14);
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(229, 231, 235);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageH - 13, pageW - marginX, pageH - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(115, 115, 115);
    doc.text(`ANARA · Beyond Value · WA ${OFFICIAL_WA_DISPLAY}`, marginX, pageH - 8.5);
    if (shortHash) {
      doc.setFont('courier', 'normal');
      doc.text(`Hash: ${shortHash}`, pageW / 2, pageH - 8.5, { align: 'center' });
    }
    doc.setFont('helvetica', 'bold');
    doc.text(`Halaman ${p} dari ${totalPages}`, pageW - marginX, pageH - 8.5, { align: 'right' });
  }

  // =========================================================================
  // 9. DIRECT DOWNLOAD AS .PDF FILE (NO PRINT DIALOG!)
  // =========================================================================
  const safeNum = (contract.contract_number || 'ANARA').replace(/[^a-zA-Z0-9_-]/g, '-');
  doc.save(`Kontrak-${safeNum}.pdf`);
}
