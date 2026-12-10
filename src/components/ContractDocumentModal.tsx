import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Printer, CheckCircle2, ShieldCheck, FileText } from 'lucide-react';
import { ContractItem } from '../lib/types';
import { OFFICIAL_ADDRESS, OFFICIAL_WA_DISPLAY } from '../lib/format';

interface ContractDocumentModalProps {
  contract: ContractItem | null;
  onClose: () => void;
}

export const ContractDocumentModal: React.FC<ContractDocumentModalProps> = ({ contract, onClose }) => {
  if (!contract) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="no-print absolute inset-0 bg-black/55 backdrop-blur-sm"
        />

        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 40, scale: 0.97 }}
          className="print-only-sheet relative z-10 w-full sm:max-w-3xl max-h-[92dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-black/[0.08]"
        >
          {/* Toolbar */}
          <div className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur-md px-6 py-4 border-b border-black/[0.06] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FileText className="w-4 h-4 text-[#7C3AED]" />
              <span className="text-sm font-bold text-[#0A0A0B]">{contract.contract_number}</span>
              <span
                className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${
                  contract.status === 'signed'
                    ? 'bg-[#0F9D76]/12 text-[#0F9D76]'
                    : 'bg-[#C6A15B]/15 text-[#9A7836]'
                }`}
              >
                {contract.status === 'signed' ? 'Disetujui Digital' : 'Menunggu Persetujuan'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0A0A0B] text-white text-xs font-semibold hover:bg-zinc-800 active:scale-95 transition"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak / Simpan PDF</span>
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

          {/* Official ANARA Aura Letterhead Sheet (Brand Guideline p.12) */}
          <div className="p-6 sm:p-10 space-y-6">
            {/* Kop Surat Resmi */}
            <div className="pb-5 border-b-2 border-transparent relative">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <img src="./logo/wordmark-hitam.svg" alt="anara" className="h-8 w-auto mb-1.5" />
                  <p className="text-[10px] font-label text-[#C6A15B]">BEYOND VALUE · STUDIO · EDUKASI · TECH</p>
                </div>
                <div className="text-left sm:text-right text-[11px] text-[#737373] leading-relaxed">
                  <p className="font-semibold text-[#0A0A0B]">ANARA (Anara Tech)</p>
                  <p>{OFFICIAL_ADDRESS}</p>
                  <p>WhatsApp Resmi: {OFFICIAL_WA_DISPLAY}</p>
                </div>
              </div>
              {/* Thin Aura Gradient Rule */}
              <div className="absolute bottom-0 inset-x-0 h-[3px] rounded-full bg-aura-gradient" />
            </div>

            {/* Metadata Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F7F7F5] rounded-2xl p-4 border border-black/[0.05]">
              <div>
                <p className="text-[10px] font-label text-[#737373]">
                  TEMPLAT {contract.template_code} · {contract.template_name}
                </p>
                <h2 className="text-base sm:text-lg font-bold text-[#0A0A0B] mt-0.5">{contract.title}</h2>
              </div>
              <div className="text-xs text-right">
                <p className="font-mono font-bold text-[#0A0A0B]">{contract.contract_number}</p>
                <p className="text-[11px] text-[#737373]">Versi {contract.version} · Hash {contract.doc_hash.slice(0, 12)}</p>
              </div>
            </div>

            {/* Body */}
            <div className="whitespace-pre-wrap text-xs sm:text-[13px] leading-[1.8] text-[#0A0A0B] font-normal bg-white border border-black/[0.06] rounded-2xl p-5 sm:p-6">
              {contract.body_text}
            </div>

            {/* Electronic Signature Audit Stamp */}
            {contract.signature ? (
              <div className="p-5 rounded-2xl bg-[#0F9D76]/[0.07] border border-[#0F9D76]/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#0F9D76] shrink-0 mt-0.5" />
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold text-[#0F9D76]">PERSETUJUAN ELEKTRONIK TERVERIFIKASI</p>
                    <p className="text-[#0A0A0B]">
                      Disetujui oleh: <strong>{contract.signature.signer_name}</strong>
                    </p>
                    <p className="text-[#737373]">
                      Waktu: {contract.signature.signed_at} · IP: {contract.signature.ip_address}
                    </p>
                    <p className="font-mono text-[10px] text-[#737373]">
                      Ringkasan Dokumen: {contract.signature.doc_hash}
                    </p>
                  </div>
                </div>
                <ShieldCheck className="w-8 h-8 text-[#0F9D76]/60 hidden sm:block" />
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#C6A15B]/10 border border-[#C6A15B]/30 text-xs text-[#737373]">
                <p className="font-semibold text-[#0A0A0B] mb-1">Status: Belum Disetujui Digital</p>
                <p>
                  Klien dapat menyetujui dokumen ini melalui halaman <strong>Lacak Pesanan</strong> menggunakan nama
                  terang dan kode konfirmasi WhatsApp (<span className="font-mono font-bold text-[#7C3AED]">{contract.verify_code}</span>).
                  Jika membutuhkan materai fisik, cetak halaman PDF ini untuk ditandatangani.
                </p>
              </div>
            )}

            {/* Footer */}
            <div className="pt-4 border-t border-black/[0.06] flex items-center justify-between text-[10px] text-[#737373]">
              <span>ANARA · Beyond Value</span>
              <span>Dokumen Resmi Berkop Aura</span>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
