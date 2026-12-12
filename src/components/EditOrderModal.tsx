import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Pencil, Save, Info } from 'lucide-react';
import { api } from '../lib/api';
import { OrderRecord, OrderStatus, UnitType, WorkerItem } from '../lib/types';
import { KANBAN_STAGES, ORDER_STATUS_META, formatIDR } from '../lib/format';

interface EditOrderModalProps {
  order: OrderRecord | null;
  workers: WorkerItem[];
  onClose: () => void;
  onSaved: (orderNumber: string) => Promise<void> | void;
}

export const EditOrderModal: React.FC<EditOrderModalProps> = ({ order, workers, onClose, onSaved }) => {
  const [clientName, setClientName] = useState('');
  const [clientWhatsapp, setClientWhatsapp] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [unit, setUnit] = useState<UnitType | 'multi'>('studio');
  const [packageName, setPackageName] = useState('');
  const [finalAmount, setFinalAmount] = useState('');
  const [dpScheme, setDpScheme] = useState<'100/0' | '50/50' | '30/70'>('100/0');
  const [deadline, setDeadline] = useState('');
  const [assigneeName, setAssigneeName] = useState('');
  const [referralBy, setReferralBy] = useState('');
  const [status, setStatus] = useState<OrderStatus>('masuk_brief');
  const [brief, setBrief] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!order) return;
    setClientName(order.client_name || '');
    setClientWhatsapp(order.client_whatsapp || '');
    setClientEmail(order.client_email || '');
    setUnit(order.unit || 'studio');
    setPackageName(order.package_name || '');
    setFinalAmount(String(order.final_amount ?? 0));
    setDpScheme(order.dp_scheme || '100/0');
    setDeadline(order.deadline || '');
    setAssigneeName(order.assignee_name || 'M. Wilda Alfiansyah, A.Md.Kes.');
    setReferralBy(order.referral_by || '');
    setStatus(order.status || 'masuk_brief');
    setBrief(order.brief || '');
    setError('');
  }, [order]);

  const numericAmount = Math.max(0, Math.round(Number(finalAmount || 0)));
  const previewDp =
    dpScheme === '100/0'
      ? 0
      : dpScheme === '30/70'
      ? Math.round(numericAmount * 0.3)
      : Math.round(numericAmount * 0.5);
  const previewRemaining = Math.max(0, numericAmount - previewDp);

  const assigneeOptions = Array.from(
    new Set([
      'M. Wilda Alfiansyah, A.Md.Kes.',
      'M. Fadilah Alkadri',
      ...workers.map((w) => w.name),
      ...(order?.assignee_name ? [order.assignee_name] : []),
    ])
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setSaving(true);
    setError('');
    try {
      await api.updateOrder(order.id, {
        client_name: clientName.trim(),
        client_whatsapp: clientWhatsapp.trim(),
        client_email: clientEmail.trim() || null,
        unit,
        package_name: packageName.trim(),
        final_amount: numericAmount,
        dp_scheme: dpScheme,
        deadline,
        assignee_name: assigneeName.trim(),
        referral_by: referralBy.trim() || null,
        status,
        brief: brief.trim(),
      });
      await onSaved(order.order_number);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan koreksi order.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {order && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-black/10 overflow-hidden my-6"
          >
            {/* Header */}
            <div className="px-6 py-4 bg-[#0A0A0B] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-aura-gradient flex items-center justify-center">
                  <Pencil className="w-4 h-4 text-white" />
                </div>
                <div>
                  <span className="text-[10px] font-mono text-violet-300 font-bold block">
                    KOREKSI DATA PESANAN · {order.order_number}
                  </span>
                  <h2 className="text-base font-display font-bold leading-tight">Edit / Koreksi Order</h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full hover:bg-white/10 transition text-zinc-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                  {error}
                </div>
              )}

              {/* Client Info */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Nama Klien *</label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">WhatsApp Klien *</label>
                  <input
                    type="tel"
                    required
                    value={clientWhatsapp}
                    onChange={(e) => setClientWhatsapp(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Email (Opsional)</label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="klien@email.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
              </div>

              {/* Unit & Package Name */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Unit Layanan *</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as UnitType | 'multi')}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  >
                    <option value="studio">ANARA Studio</option>
                    <option value="edukasi">ANARA Edukasi</option>
                    <option value="tech">ANARA Tech</option>
                    <option value="multi">Multi-Unit</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Nama Paket / Pesanan *</label>
                  <input
                    type="text"
                    required
                    value={packageName}
                    onChange={(e) => setPackageName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
              </div>

              {/* Nominal & Payment Scheme */}
              <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#0A0A0B] mb-1">Nominal Total (Rp) *</label>
                    <input
                      type="number"
                      required
                      min={0}
                      step={5000}
                      value={finalAmount}
                      onChange={(e) => setFinalAmount(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10 font-mono font-bold text-[#0A0A0B] focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0A0A0B] mb-1">Skema Pembayaran</label>
                    <select
                      value={dpScheme}
                      onChange={(e) => setDpScheme(e.target.value as '100/0' | '50/50' | '30/70')}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10 font-semibold focus:border-[#7C3AED] focus:outline-none"
                    >
                      <option value="100/0">Tanpa DP — Bayar Penuh 100%</option>
                      <option value="50/50">DP 50% / Pelunasan 50%</option>
                      <option value="30/70">DP 30% / Pelunasan 70%</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1">
                  {dpScheme === '100/0' ? (
                    <span className="font-bold text-[#0F9D76]">
                      Tagihan Penuh (100%): {formatIDR(numericAmount)} · Tanpa DP
                    </span>
                  ) : (
                    <span className="text-[#0A0A0B]">
                      DP: <strong>{formatIDR(previewDp)}</strong> · Pelunasan: <strong>{formatIDR(previewRemaining)}</strong>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-[#737373]">
                    <Info className="w-3 h-3" /> Invoice yang belum lunas otomatis tersinkron
                  </span>
                </div>
              </div>

              {/* Deadline, Assignee, Status, Referral */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Tenggat (Deadline) *</label>
                  <input
                    type="date"
                    required
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Status Kanban</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as OrderStatus)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 font-semibold focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  >
                    {KANBAN_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {ORDER_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Penanggung Jawab (PJ)</label>
                  <select
                    value={assigneeName}
                    onChange={(e) => setAssigneeName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  >
                    {assigneeOptions.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Referral (Opsional · 10%)</label>
                  <input
                    type="text"
                    value={referralBy}
                    onChange={(e) => setReferralBy(e.target.value)}
                    placeholder="Kosongkan jika bukan referral"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
              </div>

              {/* Brief */}
              <div>
                <label className="block font-semibold text-[#0A0A0B] mb-1">Brief / Catatan Pekerjaan *</label>
                <textarea
                  rows={3}
                  required
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none resize-none"
                />
              </div>

              {/* Footer Actions */}
              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-black/[0.06]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-[#F7F7F5] text-[#52525B] font-semibold hover:bg-zinc-200 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-aura-gradient text-white font-semibold inline-flex items-center gap-2 shadow-md shadow-[#7C3AED]/20 disabled:opacity-60 active:scale-95 transition"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Menyimpan...' : 'Simpan Koreksi'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
