import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  ChevronLeft,
  Hash,
  Info,
  MessageSquare,
  Reply,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AuthUser, ChatMember, ChatMessageItem, OrderRecord, UserRole } from '../lib/types';
import { api } from '../lib/api';

interface TeamChatPanelProps {
  user: AuthUser;
  orders: OrderRecord[];
  fullScreen?: boolean;
  pushActive?: boolean;
  pushLoading?: boolean;
  onEnablePush?: () => void;
  onBack?: () => void;
  onUnreadCleared?: () => void;
}

const ROLE_META: Record<UserRole, { label: string; badge: string; nameColor: string }> = {
  owner: { label: 'Pemilik', badge: 'bg-[#111318] text-[#E4FF54]', nameColor: 'text-[#7C3AED]' },
  partner: { label: 'Keuangan', badge: 'bg-amber-100 text-amber-800', nameColor: 'text-amber-700' },
  social_admin: { label: 'Admin Medsos', badge: 'bg-pink-100 text-pink-700', nameColor: 'text-pink-600' },
  worker: { label: 'Pekerja', badge: 'bg-blue-100 text-blue-700', nameColor: 'text-[#2563EB]' },
  client: { label: 'Klien', badge: 'bg-slate-100 text-slate-600', nameColor: 'text-slate-700' },
};

const QUICK_REPLIES = [
  'Siap diproses 👍',
  'DP sudah masuk ✅',
  'Link GDrive sudah dikirim 📁',
  'Tolong cek nego order ya 🤝',
  'Sudah selesai & siap kirim 🚀',
];

function formatTimeHHMM(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function formatDateLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  const yest = new Date(Date.now() - 86400000);
  const key = d.toDateString();
  if (key === today.toDateString()) return 'Hari Ini';
  if (key === yest.toDateString()) return 'Kemarin';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatLastSeen(iso?: string | null): string {
  if (!iso) return 'Belum pernah aktif';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Offline';
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return 'Baru saja aktif';
  if (diffMin < 60) return `Aktif ${diffMin} mnt lalu`;
  return `Terakhir dilihat ${formatTimeHHMM(iso)}`;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();
}

export const TeamChatPanel: React.FC<TeamChatPanelProps> = ({
  user,
  orders,
  fullScreen = false,
  pushActive = false,
  pushLoading = false,
  onEnablePush,
  onBack,
  onUnreadCleared,
}) => {
  const [members, setMembers] = useState<ChatMember[]>([]);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessageItem | null>(null);
  const [selectedOrderRef, setSelectedOrderRef] = useState<string>('');
  const [showOrderPicker, setShowOrderPicker] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [infoMsg, setInfoMsg] = useState<ChatMessageItem | null>(null);
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);
  const prevCountRef = useRef(0);

  const fetchChat = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await api.getChatMessages('general');
        setMembers(res.members || []);
        setMessages(res.messages || []);
        onUnreadCleared?.();
      } catch {
        // ignore transient network errors
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [onUnreadCleared]
  );

  useEffect(() => {
    fetchChat(false);
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchChat(true);
      }
    }, 4000);
    return () => window.clearInterval(id);
  }, [fetchChat]);

  useEffect(() => {
    if (messages.length > prevCountRef.current && listRef.current) {
      listRef.current.scrollTo({ top: listRef.current.scrollHeight, behavior: prevCountRef.current === 0 ? 'auto' : 'smooth' });
    }
    prevCountRef.current = messages.length;
  }, [messages.length]);

  const memberMap = useMemo(() => {
    const map = new Map<string, ChatMember>();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }, [members]);

  const onlineMembers = useMemo(() => members.filter((m) => m.is_online), [members]);

  const handleSend = async (e?: React.FormEvent, overrideText?: string) => {
    e?.preventDefault();
    const content = (overrideText ?? text).trim();
    if (!content || sending) return;

    setSending(true);
    const optimisticId = 'temp-' + Date.now();
    const optimisticMsg: ChatMessageItem = {
      id: optimisticId,
      room_id: 'general',
      sender_id: user.id,
      sender_name: user.name,
      sender_role: user.role,
      sender_avatar: user.avatar_url || null,
      body: content,
      reply_to_id: replyTo?.id || null,
      reply_preview: replyTo ? `${replyTo.sender_name}: ${replyTo.body.slice(0, 80)}` : null,
      order_ref: selectedOrderRef || null,
      created_at: new Date().toISOString(),
      delivered_by: [],
      read_by: [],
      tick_status: 'sent',
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    if (!overrideText) setText('');
    const currentReply = replyTo;
    const currentRef = selectedOrderRef;
    setReplyTo(null);
    setSelectedOrderRef('');
    setShowOrderPicker(false);

    try {
      const res = await api.sendChatMessage({
        body: content,
        room_id: 'general',
        reply_to_id: currentReply?.id || null,
        reply_preview: currentReply ? `${currentReply.sender_name}: ${currentReply.body.slice(0, 80)}` : null,
        order_ref: currentRef || null,
      });
      setMessages((prev) => prev.map((m) => (m.id === optimisticId ? res.message : m)));
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      if (!overrideText) setText(content);
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    setMessages((prev) => prev.filter((m) => m.id !== id));
    setSelectedMsgId(null);
    if (infoMsg?.id === id) setInfoMsg(null);
    try {
      await api.deleteChatMessage(id);
    } catch {
      fetchChat(true);
    }
  };

  const renderTickIcon = (msg: ChatMessageItem) => {
    if (msg.tick_status === 'read') {
      return (
        <span title="Sudah dibaca (Centang 2 Biru)" className="inline-flex items-center text-[#38BDF8]">
          <CheckCheck className="w-3.5 h-3.5 stroke-[2.5]" />
        </span>
      );
    }
    if (msg.tick_status === 'delivered') {
      return (
        <span title="Tersampaikan, belum dibaca (Centang 2 Abu)" className="inline-flex items-center text-slate-400">
          <CheckCheck className="w-3.5 h-3.5 stroke-[2.3]" />
        </span>
      );
    }
    return (
      <span title="Terkirim ke server, belum masuk perangkat lain (Centang 1)" className="inline-flex items-center text-slate-400">
        <Check className="w-3.5 h-3.5 stroke-[2.4]" />
      </span>
    );
  };

  return (
    <div
      className={
        fullScreen
          ? 'bg-white w-full h-full flex flex-col overflow-hidden md:max-w-5xl md:mx-auto md:border-x md:border-slate-200/80 md:shadow-sm'
          : 'bg-white rounded-[28px] border border-slate-200/80 shadow-[0_10px_34px_rgba(15,23,42,0.06)] overflow-hidden flex flex-col h-[calc(100dvh-16.5rem)] min-h-[480px] max-h-[760px]'
      }
    >
      {/* ================================================================
          WHATSAPP-STYLE GROUP HEADER WITH LIVE ONLINE INDICATOR & PUSH BELL
         ================================================================ */}
      <div className="bg-[#111318] text-white px-3.5 sm:px-5 py-3 flex items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="hidden md:inline-flex w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center shrink-0 transition active:scale-95"
              title="Kembali ke Ringkasan Dasbor"
              aria-label="Kembali ke Ringkasan"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowMembers((v) => !v)}
            className="flex items-center gap-2.5 min-w-0 text-left group"
          >
            <div className="relative shrink-0">
              <div className="w-10 h-10 rounded-full bg-ocean-hero flex items-center justify-center ring-2 ring-[#E4FF54]">
                <img src="./logo/ikon-a-putih.svg" alt="ANARA" className="w-5 h-5" />
              </div>
              <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#111318]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm sm:text-base font-display font-black uppercase truncate">
                  Grup Tim ANARA
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold inline-flex items-center gap-1 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {onlineMembers.length} Online
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate mt-0.5">
                {onlineMembers.length > 0
                  ? `Aktif: ${onlineMembers.map((m) => m.name.split(' ')[0]).join(', ')}`
                  : `${members.length} anggota · Pemilik, Keuangan, Medsos & Pekerja`}
              </p>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onEnablePush && (
            <button
              type="button"
              disabled={pushLoading}
              onClick={onEnablePush}
              className={`px-2.5 sm:px-3 py-2 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1.5 transition active:scale-95 ${
                pushActive
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : 'bg-[#E4FF54] text-[#111318] shadow-sm'
              }`}
              title="Aktifkan notifikasi chat latar belakang (tetap masuk walau aplikasi ditutup)"
            >
              {pushActive ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {pushLoading ? 'Memproses...' : pushActive ? 'Notif Aktif ✓' : 'Aktifkan Notif'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowMembers((v) => !v)}
            className={`px-2.5 sm:px-3 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition active:scale-95 ${
              showMembers ? 'bg-[#E4FF54] text-[#111318]' : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
            aria-label="Lihat Anggota Grup"
          >
            <Users className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Anggota ({members.length})</span>
          </button>
        </div>
      </div>

      {/* Expandable Member Online/Offline Status Drawer */}
      <AnimatePresence>
        {showMembers && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-b border-slate-200 bg-[#F4F7FA] shrink-0"
          >
            <div className="p-3.5 sm:p-4 space-y-2.5 max-h-56 overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-label font-extrabold text-[#64748B]">
                  STATUS ANGGOTA GRUP ({onlineMembers.length}/{members.length} ONLINE)
                </span>
                <div className="flex items-center gap-2 text-[10px] text-[#64748B]">
                  <span className="inline-flex items-center gap-0.5">
                    <Check className="w-3 h-3 text-slate-400" /> Terkirim
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <CheckCheck className="w-3 h-3 text-slate-400" /> Masuk
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <CheckCheck className="w-3 h-3 text-[#38BDF8]" /> Dibaca
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {members.map((m) => {
                  const rm = ROLE_META[m.role] || ROLE_META.worker;
                  return (
                    <div
                      key={m.id}
                      className="p-2.5 rounded-2xl bg-white border border-slate-200/70 flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <div className="w-9 h-9 rounded-full overflow-hidden bg-ocean-hero text-white text-xs font-black flex items-center justify-center">
                            {m.avatar_url ? (
                              <img src={m.avatar_url} alt={m.name} className="w-full h-full object-cover" />
                            ) : (
                              getInitials(m.name)
                            )}
                          </div>
                          <span
                            className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${
                              m.is_online ? 'bg-emerald-500' : 'bg-slate-300'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#111318] truncate">
                            {m.name} {m.id === user.id ? '(Anda)' : ''}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${rm.badge}`}>
                              {rm.label}
                            </span>
                            <span
                              className={`text-[10px] font-semibold truncate ${
                                m.is_online ? 'text-emerald-600' : 'text-[#94A3B8]'
                              }`}
                            >
                              {m.is_online ? 'Online' : formatLastSeen(m.last_seen_at)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================
          MESSAGE FEED (WHATSAPP STYLE BUBBLES + 3-STATE TICKS)
         ================================================================ */}
      <div
        ref={listRef}
        onClick={() => setSelectedMsgId(null)}
        className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-4 space-y-3"
        style={{
          backgroundColor: '#EEF2F6',
          backgroundImage: 'radial-gradient(rgba(15, 23, 42, 0.06) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      >
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-2 text-xs text-[#64748B]">
            <div className="w-8 h-8 rounded-full border-2 border-slate-300 border-t-[#111318] animate-spin" />
            <span>Memuat percakapan tim...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 space-y-2.5">
            <div className="w-14 h-14 rounded-full bg-white shadow-sm flex items-center justify-center text-[#111318]">
              <MessageSquare className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-display font-black uppercase text-[#111318]">
              Ruang Koordinasi Tim ANARA
            </h3>
            <p className="text-xs text-[#64748B] max-w-xs leading-relaxed">
              Mulai chat bersama Pemilik, Manager Keuangan, Admin Medsos, dan Pekerja. Dilengkapi status Online &amp;
              centang 1 / 2 abu / 2 biru otomatis!
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isMine = msg.sender_id === user.id;
            const prev = idx > 0 ? messages[idx - 1] : null;
            const dateLabel = formatDateLabel(msg.created_at);
            const showDateSep = !prev || formatDateLabel(prev.created_at) !== dateLabel;
            const rm = ROLE_META[msg.sender_role] || ROLE_META.worker;
            const senderMember = memberMap.get(msg.sender_id);
            const avatarSrc = msg.sender_avatar || senderMember?.avatar_url;
            const isSelected = selectedMsgId === msg.id;

            return (
              <React.Fragment key={msg.id}>
                {showDateSep && (
                  <div className="flex justify-center py-1">
                    <span className="px-3 py-1 rounded-full bg-white/90 text-[10px] font-bold text-[#64748B] shadow-xs border border-slate-200/70">
                      {dateLabel}
                    </span>
                  </div>
                )}

                <div className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}>
                  {/* Incoming Sender Avatar + Live Online Dot */}
                  {!isMine && (
                    <div className="relative shrink-0 mb-1">
                      <div className="w-8 h-8 rounded-full overflow-hidden bg-ocean-hero text-white text-[10px] font-black flex items-center justify-center shadow-xs">
                        {avatarSrc ? (
                          <img src={avatarSrc} alt={msg.sender_name} className="w-full h-full object-cover" />
                        ) : (
                          getInitials(msg.sender_name)
                        )}
                      </div>
                      {senderMember?.is_online && (
                        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-[1.5px] border-white" />
                      )}
                    </div>
                  )}

                  <div className={`max-w-[82%] sm:max-w-[70%] space-y-1 ${isMine ? 'items-end flex flex-col' : ''}`}>
                    {/* Chat Bubble */}
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedMsgId(isSelected ? null : msg.id);
                      }}
                      className={`rounded-[20px] px-3.5 py-2.5 shadow-xs cursor-pointer transition ${
                        isMine
                          ? 'bg-[#111318] text-white rounded-br-[6px]'
                          : 'bg-white text-[#111318] border border-slate-200/70 rounded-bl-[6px]'
                      }`}
                    >
                      {/* Sender Name & Role Pill for Incoming Messages */}
                      {!isMine && (
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className={`text-[11px] font-extrabold ${rm.nameColor}`}>{msg.sender_name}</span>
                          <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${rm.badge}`}>
                            {rm.label}
                          </span>
                        </div>
                      )}

                      {/* Quoted Reply Preview */}
                      {msg.reply_preview && (
                        <div
                          className={`mb-1.5 px-2.5 py-1.5 rounded-xl text-[11px] border-l-[3px] truncate ${
                            isMine
                              ? 'bg-white/10 border-[#E4FF54] text-slate-200'
                              : 'bg-[#F4F7FA] border-[#2563EB] text-[#64748B]'
                          }`}
                        >
                          {msg.reply_preview}
                        </div>
                      )}

                      {/* Attached Order Tag */}
                      {msg.order_ref && (
                        <span
                          className={`inline-flex items-center gap-1 mb-1 px-2 py-0.5 rounded-full font-mono text-[10px] font-extrabold ${
                            isMine ? 'bg-[#E4FF54] text-[#111318]' : 'bg-blue-50 text-[#2563EB]'
                          }`}
                        >
                          <Hash className="w-2.5 h-2.5" />
                          {msg.order_ref}
                        </span>
                      )}

                      {/* Message Text */}
                      <p className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                        {msg.body}
                      </p>

                      {/* Timestamp + WhatsApp 3-State Tick */}
                      <div
                        className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                          isMine ? 'text-slate-400' : 'text-[#94A3B8]'
                        }`}
                      >
                        <span>{formatTimeHHMM(msg.created_at)}</span>
                        {isMine && renderTickIcon(msg)}
                      </div>
                    </div>

                    {/* Quick Tap Actions Pill (Reply / Info Pesan / Delete) */}
                    {isSelected && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 bg-white rounded-full px-2 py-1 shadow-md border border-slate-200 text-[11px] font-bold"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTo(msg);
                            setSelectedMsgId(null);
                          }}
                          className="px-2 py-1 rounded-full hover:bg-[#F4F7FA] text-[#111318] inline-flex items-center gap-1"
                        >
                          <Reply className="w-3 h-3" /> Balas
                        </button>
                        {isMine && (
                          <button
                            type="button"
                            onClick={() => {
                              setInfoMsg(msg);
                              setSelectedMsgId(null);
                            }}
                            className="px-2 py-1 rounded-full hover:bg-blue-50 text-[#2563EB] inline-flex items-center gap-1"
                          >
                            <Info className="w-3 h-3" /> Info
                          </button>
                        )}
                        {(isMine || user.role === 'owner') && (
                          <button
                            type="button"
                            onClick={() => handleDelete(msg.id)}
                            className="px-2 py-1 rounded-full hover:bg-rose-50 text-rose-600 inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" /> Hapus
                          </button>
                        )}
                      </motion.div>
                    )}
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}
      </div>

      {/* ================================================================
          SMART COMPOSER BAR (QUICK REPLIES + ORDER TAG + PILL INPUT)
         ================================================================ */}
      <div className="bg-white border-t border-slate-200/80 px-3 sm:px-4 py-2.5 space-y-2 shrink-0">
        {/* Reply Preview Strip */}
        {replyTo && (
          <div className="px-3 py-2 rounded-2xl bg-[#F4F7FA] border-l-4 border-[#111318] flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold text-[#111318]">Membalas {replyTo.sender_name}</div>
              <div className="text-[11px] text-[#64748B] truncate">{replyTo.body}</div>
            </div>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="p-1 rounded-full hover:bg-slate-200 text-[#64748B]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Order Tag Picker Strip */}
        {showOrderPicker && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <span className="text-[10px] font-bold text-[#64748B] shrink-0">Tautkan Order:</span>
            {orders.slice(0, 10).map((ord) => (
              <button
                key={ord.id}
                type="button"
                onClick={() => {
                  setSelectedOrderRef(selectedOrderRef === ord.order_number ? '' : ord.order_number);
                  setShowOrderPicker(false);
                }}
                className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-bold shrink-0 transition ${
                  selectedOrderRef === ord.order_number
                    ? 'bg-[#111318] text-[#E4FF54]'
                    : 'bg-[#F4F7FA] text-[#111318] hover:bg-slate-200'
                }`}
              >
                #{ord.order_number}
              </button>
            ))}
          </div>
        )}

        {/* Quick Reply Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {QUICK_REPLIES.map((qr) => (
            <button
              key={qr}
              type="button"
              onClick={() => handleSend(undefined, qr)}
              className="px-2.5 py-1 rounded-full bg-[#F4F7FA] hover:bg-[#E4FF54] text-[10px] font-bold text-[#111318] whitespace-nowrap transition active:scale-95"
            >
              {qr}
            </button>
          ))}
        </div>

        {/* Input Row */}
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowOrderPicker((v) => !v)}
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition active:scale-95 ${
              selectedOrderRef || showOrderPicker
                ? 'bg-[#111318] text-[#E4FF54]'
                : 'bg-[#F4F7FA] text-[#64748B] hover:text-[#111318]'
            }`}
            title="Tautkan Nomor Order"
          >
            <Hash className="w-4 h-4" />
          </button>

          <div className="flex-1 relative flex items-center bg-[#F4F7FA] rounded-full border border-slate-200/90 focus-within:border-[#111318] focus-within:bg-white transition px-3.5">
            {selectedOrderRef && (
              <span className="mr-2 px-2 py-0.5 rounded-full bg-[#111318] text-[#E4FF54] font-mono text-[10px] font-bold inline-flex items-center gap-1 shrink-0">
                {selectedOrderRef}
                <button type="button" onClick={() => setSelectedOrderRef('')}>
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            )}
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Tulis pesan untuk tim ANARA..."
              className="w-full py-2.5 bg-transparent text-sm text-[#111318] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={!text.trim() || sending}
            className="w-11 h-11 rounded-full bg-[#E4FF54] hover:bg-[#D7F836] disabled:opacity-45 text-[#111318] flex items-center justify-center shrink-0 shadow-sm active:scale-90 transition"
            aria-label="Kirim pesan"
          >
            <Send className="w-4 h-4 stroke-[2.4]" />
          </button>
        </form>
      </div>

      {/* ================================================================
          "INFO PESAN" MODAL ALA WHATSAPP (DIBACA OLEH & TERSAMPAIKAN KE)
         ================================================================ */}
      <AnimatePresence>
        {infoMsg && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInfoMsg(null)}
              className="absolute inset-0 bg-[#111318]/60"
            />
            <motion.div
              initial={{ opacity: 0, y: 60 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 60 }}
              className="relative z-10 w-full sm:max-w-md bg-white rounded-t-[32px] sm:rounded-[32px] p-5 pb-safe shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-display font-black uppercase text-[#111318]">Info Pesan</h3>
                <button
                  type="button"
                  onClick={() => setInfoMsg(null)}
                  className="w-8 h-8 rounded-full bg-[#F4F7FA] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#111318] text-white text-xs space-y-1">
                <p className="leading-relaxed">{infoMsg.body}</p>
                <div className="flex items-center justify-end gap-1 text-[10px] text-slate-400">
                  <span>{formatTimeHHMM(infoMsg.created_at)}</span>
                  {renderTickIcon(infoMsg)}
                </div>
              </div>

              {/* Dibaca Oleh (Centang 2 Biru) */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-[#111318] flex items-center gap-1.5">
                  <CheckCheck className="w-4 h-4 text-[#38BDF8]" />
                  <span>Dibaca oleh ({infoMsg.read_by.length})</span>
                </div>
                {infoMsg.read_by.length === 0 ? (
                  <p className="text-xs text-[#94A3B8] pl-5">Belum ada anggota yang membaca pesan ini.</p>
                ) : (
                  <div className="space-y-1.5 pl-1">
                    {infoMsg.read_by.map((r) => (
                      <div key={r.user_id} className="flex items-center justify-between text-xs bg-[#F4F7FA] px-3 py-2 rounded-xl">
                        <span className="font-bold text-[#111318]">{r.name}</span>
                        <span className="text-[11px] text-[#64748B]">{formatTimeHHMM(r.at)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Tersampaikan Ke (Centang 2 Abu) */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-[#111318] flex items-center gap-1.5">
                  <CheckCheck className="w-4 h-4 text-slate-400" />
                  <span>Tersampaikan ke ({infoMsg.delivered_by.length})</span>
                </div>
                {infoMsg.delivered_by.length === 0 ? (
                  <p className="text-xs text-[#94A3B8] pl-5">
                    Belum masuk ke perangkat anggota lain (Centang 1 — anggota lain sedang offline).
                  </p>
                ) : (
                  <div className="space-y-1.5 pl-1">
                    {infoMsg.delivered_by.map((d) => (
                      <div key={d.user_id} className="flex items-center justify-between text-xs bg-[#F4F7FA] px-3 py-2 rounded-xl">
                        <span className="font-bold text-[#111318]">{d.name}</span>
                        <span className="text-[11px] text-[#64748B]">{formatTimeHHMM(d.at)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
