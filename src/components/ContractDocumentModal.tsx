import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Printer, CheckCircle2, ShieldCheck, FileText, AlertCircle, MessageCircle } from 'lucide-react';
import { ContractItem } from '../lib/types';
import { OFFICIAL_ADDRESS, OFFICIAL_WA_DISPLAY, buildWhatsAppLink } from '../lib/format';

interface ContractDocumentModalProps {
  contract: ContractItem | null;
  onClose: () => void;
}

/**
 * Renders inline rich legal text:
 * - **text** -> bold black emphasis
 * - [BELUM DIISI] -> highlighted amber pill
 * - Auto-bolds key financial figures (Rp...), percentages (50%, 30/70, 10%, etc.), and key deadlines (7 hari, 5 hari kerja, 30 hari)
 */
function renderHighlightedInline(text: string): React.ReactNode[] {
  // First split by explicit **bold** and [BELUM DIISI]
  const tokens = text.split(/(\*\*[^*]+\*\*|\[BELUM DIISI\])/g);

  return tokens.map((tok, idx) => {
    if (tok === '[BELUM DIISI]') {
      return (
        <span
          key={idx}
          className="inline-block px-1.5 py-0.5 mx-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[11px] border border-amber-300"
        >
          BELUM DIISI
        </span>
      );
    }
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-[#0A0A0B]">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    // Auto-bold Rupiah amounts, percentages, and critical durations even in legacy plain-text contracts
    const autoParts = tok.split(
      /(Rp\s?[\d.,]+(?:\s?\/\s?bulan)?|\b\d+\s?\/\s?\d+\b|\b\d+(?:\.\d+)?%|\b(?:7|5|30)\s?(?:\([^)]+\)\s?)?hari(?:\s?kerja|\s?kalender)?|\b2\s?(?:\(dua\)\s?)?putaran\s?revisi|tanpa\s?watermark|tanpa\s?jaminan\s?kelulusan|RAHASIA\s?MUTLAK|RAHASIA\s?100%|0858-1169-9699)/gi
    );
    return (
      <React.Fragment key={idx}>
        {autoParts.map((part, i) => {
          if (i % 2 === 1) {
            return (
              <strong key={i} className="font-bold text-[#0A0A0B]">
                {part}
              </strong>
            );
          }
          return <React.Fragment key={i}>{part}</React.Fragment>;
        })}
      </React.Fragment>
    );
  });
}

function parseContractSections(bodyText: string): Array<{ heading: string | null; lines: string[] }> {
  const rawLines = bodyText.replace(/\\n/g, '\n').split('\n');
  const sections: Array<{ heading: string | null; lines: string[] }> = [];
  let current: { heading: string | null; lines: string[] } = { heading: null, lines: [] };

  for (const raw of rawLines) {
    const line = raw.trim();
    if (!line) continue;

    if (line.startsWith('## ')) {
      if (current.heading || current.lines.length) sections.push(current);
      current = { heading: line.replace(/^##\s+/, ''), lines: [] };
    } else if (/^(?:PASAL\s+\d+|KETENTUAN\s+KHUSUS|\d+\.\s+[A-Z\s&/()-]{4,}:?)/.test(line) && !line.startsWith('-')) {
      // Legacy heading support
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

export const ContractDocumentModal: React.FC<ContractDocumentModalProps> = ({ contract, onClose }) => {
  if (!contract) return null;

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

  // Extract friendly executive summary cards from fields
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
  const clientLabel = parsedFields.pihak_kedua || parsedFields.nama_klien || parsedFields.client_name || parsedFields.nama || 'Pihak Kedua';
  const tenggatLabel = parsedFields.tenggat || parsedFields.tanggal_mulai || parsedFields.fase_berjalan || null;

  const handlePrint = () => window.print();

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="no-print absolute inset-0 bg-black/60 backdrop-blur-sm"
        />

        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 40, scale: 0.97 }}
          className="print-only-sheet relative z-10 w-full sm:max-w-3xl max-h-[94dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-black/[0.08]"
        >
          {/* Sticky Action Toolbar */}
          <div className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur-md px-5 sm:px-6 py-3.5 border-b border-black/[0.07] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-[#7C3AED] shrink-0" />
              <span className="text-xs sm:text-sm font-mono font-bold text-[#0A0A0B] truncate">
                {contract.contract_number}
              </span>
              <span
                className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                  contract.status === 'signed'
                    ? 'bg-[#0F9D76]/15 text-[#0F9D76]'
                    : 'bg-[#C6A15B]/15 text-[#9A7836]'
                }`}
              >
                {contract.status === 'signed' ? 'Disetujui Digital' : 'Siap Disetujui'}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={buildWhatsAppLink(
                  `Halo, berikut ringkasan Kontrak Resmi ANARA:\nNo. Kontrak: ${contract.contract_number}\nDokumen: ${contract.title}\nKode Persetujuan Digital: ${contract.verify_code}\nSilakan baca & setujui di halaman Lacak Pesanan ANARA.`
                )}
                target="_blank"
                rel="noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#0F9D76]/10 text-[#0F9D76] text-xs font-semibold hover:bg-[#0F9D76]/20 transition"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Kirim WA</span>
              </a>
              <button
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0A0A0B] text-white text-xs font-semibold hover:bg-zinc-800 active:scale-95 transition"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Simpan PDF</span>
              </button>
              <button
                onClick={onClose}
                className="p-2 rounded-full bg-zinc-100 hover:bg-zinc-200 transition"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ============================================================
              OFFICIAL ANARA FORMAL LEGAL CONTRACT SHEET (A4 Ready)
             ============================================================ */}
          <div className="p-6 sm:p-10 space-y-6 text-[#0A0A0B]">
            {/* 1. Kop Surat Resmi ANARA Aura */}
            <div className="pb-5 relative">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <img src="./logo/wordmark-hitam.svg" alt="anara" className="h-8 w-auto mb-1.5" />
                  <p className="text-[10px] font-label text-[#C6A15B] font-semibold">
                    BEYOND VALUE · STUDIO · EDUKASI · TECH
                  </p>
                </div>
                <div className="text-left sm:text-right text-[11px] text-[#737373] leading-relaxed">
                  <p className="font-bold text-[#0A0A0B]">ANARA (Anara Tech)</p>
                  <p>{OFFICIAL_ADDRESS}</p>
                  <p>
                    WhatsApp Resmi: <strong className="text-[#0A0A0B]">{OFFICIAL_WA_DISPLAY}</strong>
                  </p>
                </div>
              </div>
              <div className="mt-4 h-[3px] w-full rounded-full bg-aura-gradient" />
            </div>

            {/* 2. Judul Dokumen Formal */}
            <div className="text-center space-y-1.5 py-1">
              <p className="text-[10px] font-label text-[#7C3AED] font-bold">
                DOKUMEN RESMI TEMPLAT {contract.template_code} · {contract.template_name.toUpperCase()}
              </p>
              <h1 className="text-xl sm:text-2xl font-display font-bold text-[#0A0A0B] leading-snug">
                {contract.title}
              </h1>
              <p className="text-xs text-[#737373]">
                Nomor: <strong className="font-mono text-[#0A0A0B]">{contract.contract_number}</strong> · Tanggal Terbit:{' '}
                <strong className="text-[#0A0A0B]">{createdDate}</strong> · Versi <strong>{contract.version}</strong>
              </p>
            </div>

            {/* 3. Ringkasan Poin Penting (Executive Summary Box) */}
            {(nilaiAkhir || dpLabel || tenggatLabel) && (
              <div className="rounded-2xl bg-[#F7F7F5] border border-black/[0.08] p-4 sm:p-5">
                <p className="text-[10px] font-label text-[#737373] font-bold mb-3">
                  RINGKASAN POIN UTAMA PERJANJIAN
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {nilaiAkhir && (
                    <div className="bg-white rounded-xl p-3 border border-black/[0.06]">
                      <div className="text-[10px] text-[#737373]">Total Nilai</div>
                      <div className="text-sm sm:text-base font-display font-bold text-[#0A0A0B] mt-0.5">
                        {nilaiAkhir}
                      </div>
                    </div>
                  )}
                  {dpLabel && (
                    <div className="bg-white rounded-xl p-3 border border-black/[0.06]">
                      <div className="text-[10px] text-[#737373]">Uang Muka (DP)</div>
                      <div className="text-sm sm:text-base font-display font-bold text-[#7C3AED] mt-0.5">
                        {dpLabel}
                      </div>
                    </div>
                  )}
                  {pelunasanLabel && (
                    <div className="bg-white rounded-xl p-3 border border-black/[0.06]">
                      <div className="text-[10px] text-[#737373]">Pelunasan</div>
                      <div className="text-sm sm:text-base font-display font-bold text-[#0F9D76] mt-0.5">
                        {pelunasanLabel}
                      </div>
                    </div>
                  )}
                  {tenggatLabel && (
                    <div className="bg-white rounded-xl p-3 border border-black/[0.06]">
                      <div className="text-[10px] text-[#737373]">Tenggat / Jadwal</div>
                      <div className="text-sm font-display font-bold text-[#0A0A0B] mt-0.5">{tenggatLabel}</div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 4. Identitas Para Pihak */}
            {contract.template_code !== '07' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-4 rounded-2xl border border-black/[0.08] bg-white">
                  <span className="text-[10px] font-label text-[#7C3AED] font-bold">PIHAK PERTAMA</span>
                  <p className="font-bold text-sm text-[#0A0A0B] mt-1">ANARA — Beyond Value</p>
                  <p className="text-[#737373] mt-0.5">Pemilik: <strong className="text-[#0A0A0B]">M. Wilda Alfiansyah, A.Md.Kes.</strong></p>
                  <p className="text-[#737373]">Mitra Keuangan: <strong className="text-[#0A0A0B]">M. Fadilah Alkadri</strong></p>
                  <p className="text-[#737373]">WhatsApp Resmi: <strong className="text-[#0A0A0B]">{OFFICIAL_WA_DISPLAY}</strong></p>
                </div>
                <div className="p-4 rounded-2xl border border-black/[0.08] bg-white">
                  <span className="text-[10px] font-label text-[#0F9D76] font-bold">PIHAK KEDUA</span>
                  <p className="font-bold text-sm text-[#0A0A0B] mt-1">{clientLabel}</p>
                  {parsedFields.whatsapp_klien && (
                    <p className="text-[#737373] mt-0.5">
                      WhatsApp: <strong className="text-[#0A0A0B]">{parsedFields.whatsapp_klien}</strong>
                    </p>
                  )}
                  {parsedFields.paket && (
                    <p className="text-[#737373]">
                      Layanan: <strong className="text-[#0A0A0B]">{parsedFields.paket}</strong>
                    </p>
                  )}
                  {parsedFields.kampus && (
                    <p className="text-[#737373]">
                      Kampus / Jalur: <strong className="text-[#0A0A0B]">{parsedFields.kampus} ({parsedFields.jalur_edukasi || '-'})</strong>
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* 5. Pasal-Pasal Terstruktur & Mudah Dimengerti */}
            <div className="space-y-4">
              {sections.map((sec, sIdx) => (
                <div
                  key={sIdx}
                  className="rounded-2xl border border-black/[0.07] bg-white p-4 sm:p-5 space-y-2.5"
                >
                  {sec.heading && (
                    <h2 className="text-xs sm:text-sm font-display font-bold text-[#0A0A0B] pb-2 border-b border-black/[0.06] flex items-center gap-2">
                      <span className="w-1.5 h-4 rounded-full bg-aura-gradient shrink-0" />
                      <span>{sec.heading}</span>
                    </h2>
                  )}
                  <div className="space-y-2 text-xs sm:text-[13px] leading-[1.75] text-[#27272A]">
                    {sec.lines.map((line, lIdx) => {
                      const isBullet = line.startsWith('- ') || line.startsWith('• ');
                      const cleanLine = isBullet ? line.slice(2).trim() : line;
                      if (isBullet) {
                        return (
                          <div key={lIdx} className="flex items-start gap-2.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED] mt-2 shrink-0" />
                            <p className="flex-1">{renderHighlightedInline(cleanLine)}</p>
                          </div>
                        );
                      }
                      return (
                        <p key={lIdx}>{renderHighlightedInline(cleanLine)}</p>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* 6. Kotak Pengingat Aturan Baku */}
            <div className="p-4 rounded-2xl bg-[#7C3AED]/[0.05] border border-[#7C3AED]/20 flex items-start gap-3 text-xs">
              <AlertCircle className="w-4 h-4 text-[#7C3AED] shrink-0 mt-0.5" />
              <p className="text-[#27272A] leading-relaxed">
                <strong className="text-[#0A0A0B]">Catatan Penting:</strong> Pengerjaan dimulai setelah{' '}
                <strong className="text-[#0A0A0B]">DP dikonfirmasi Manager Keuangan</strong>. File akhir tanpa watermark
                dibuka otomatis setelah <strong className="text-[#0A0A0B]">pelunasan tercatat</strong>. Semua komunikasi
                resmi hanya melalui WhatsApp <strong className="text-[#0A0A0B]">{OFFICIAL_WA_DISPLAY}</strong>.
              </p>
            </div>

            {/* 7. Blok Tanda Tangan & Stempel Persetujuan Digital */}
            <div className="pt-2">
              {contract.signature ? (
                <div className="p-5 rounded-2xl bg-[#0F9D76]/[0.07] border border-[#0F9D76]/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-[#0F9D76] shrink-0 mt-0.5" />
                    <div className="text-xs space-y-0.5">
                      <p className="font-bold text-[#0F9D76]">PERSETUJUAN ELEKTRONIK TERVERIFIKASI & SAH</p>
                      <p className="text-[#0A0A0B]">
                        Disetujui oleh: <strong>{contract.signature.signer_name}</strong>
                      </p>
                      <p className="text-[#737373]">
                        Waktu: <strong>{contract.signature.signed_at}</strong> · Alamat IP:{' '}
                        <strong className="font-mono">{contract.signature.ip_address}</strong>
                      </p>
                      <p className="font-mono text-[10px] text-[#737373]">
                        Sidik Dokumen (Hash): {contract.signature.doc_hash}
                      </p>
                    </div>
                  </div>
                  <ShieldCheck className="w-9 h-9 text-[#0F9D76]/60 hidden sm:block shrink-0" />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="p-4 rounded-2xl border border-black/[0.08] text-center space-y-8">
                    <div className="text-[11px] font-bold text-[#737373]">PIHAK PERTAMA · ANARA</div>
                    <div className="text-[10px] text-[#737373] italic">Terverifikasi Sistem ANARA</div>
                    <div>
                      <p className="text-xs font-bold text-[#0A0A0B] underline">M. Wilda Alfiansyah, A.Md.Kes.</p>
                      <p className="text-[10px] text-[#737373]">Pemilik ANARA</p>
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl border border-dashed border-black/20 text-center space-y-5">
                    <div className="text-[11px] font-bold text-[#737373]">PIHAK KEDUA</div>
                    <div className="inline-block px-3 py-1.5 rounded-lg border border-dashed border-black/20 text-[10px] text-[#737373]">
                      Persetujuan Digital (Kode WA:{' '}
                      <strong className="font-mono text-[#7C3AED]">{contract.verify_code}</strong>)
                      <br />
                      atau Materai Rp10.000 bila cetak kertas
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#0A0A0B] underline">{clientLabel}</p>
                      <p className="text-[10px] text-[#737373]">Tanda Tangan & Nama Terang</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="pt-4 border-t border-black/[0.06] flex items-center justify-between text-[10px] text-[#737373]">
              <span>ANARA · Beyond Value · Sintang, Kalimantan Barat</span>
              <span className="font-mono">Hash: {contract.doc_hash.slice(0, 14)}</span>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
