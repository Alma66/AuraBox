import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { getResponseData } from '../../api/config';
import { PlanSummary, getPlanSummary } from '../../utils/dataCache';
import { getErrorMessage } from '../../utils/format';
import { isNativeApp } from '../../utils/native';

interface Conversation {
  id: number;
  idClub: number;
  idSubscriptionTypes: number;
  subject: string;
  status: 'Abierta' | 'Cerrada';
  createdAt: string;
  lastMessageAt: string;
  hasUnreadForUser: boolean;
  clubName: string | null;
  clubLogoUrl: string | null;
  planName: string | null;
}

interface MessageAttachment {
  id: number;
  fileUrl: string;
  fileType: 'Imagen' | 'Video';
}

interface SupportMessage {
  id: number;
  senderType: 'User' | 'Entrepreneur' | 'System';
  content: string | null;
  isAutoReply: boolean;
  createdAt: string;
  attachments: MessageAttachment[];
}

const SUBJECT_MAX = 150;
const CONTENT_MAX = 2000;
const POLL_MS = 15000;

const formatDateTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

const CustomerMessagesPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const clubParam = Number(searchParams.get('club'));
  const planParam = Number(searchParams.get('plan'));
  const conversationParam = Number(searchParams.get('c'));
  const composing = Number.isInteger(clubParam) && clubParam > 0 && Number.isInteger(planParam) && planParam > 0;

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [plan, setPlan] = useState<PlanSummary | null>(null);
  const [subject, setSubject] = useState('');
  const [firstMessage, setFirstMessage] = useState('');
  const [creating, setCreating] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const selected = conversations.find((c) => c.id === conversationParam) ?? null;

  const loadConversations = useCallback(async () => {
    try {
      const res = await api.get('/support/conversations/mine');
      setConversations(getResponseData(res) || []);
      setLoadError(null);
    } catch (err) {
      setLoadError(getErrorMessage(err, 'No pudimos cargar tus mensajes.'));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (id: number, silent: boolean) => {
    if (!silent) setMessagesLoading(true);
    try {
      const res = await api.get(`/support/conversations/${id}/messages`);
      setMessages(getResponseData(res) || []);
      await api.patch(`/support/conversations/${id}/read/customer`).catch(() => undefined);
    } catch (err) {
      if (!silent) toast.error(getErrorMessage(err, 'No pudimos cargar la conversación.'));
    } finally {
      if (!silent) setMessagesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!composing) {
      setPlan(null);
      return;
    }
    let cancelled = false;
    getPlanSummary(planParam).then((result) => {
      if (cancelled) return;
      setPlan(result);
      setSubject((current) => current || (result ? `Consulta sobre ${result.name}` : ''));
    });
    return () => {
      cancelled = true;
    };
  }, [composing, planParam]);

  useEffect(() => {
    if (!conversationParam || composing) {
      setMessages([]);
      return undefined;
    }
    loadMessages(conversationParam, false);
    const timer = window.setInterval(() => {
      loadMessages(conversationParam, true);
      loadConversations();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [conversationParam, composing, loadMessages, loadConversations]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const openConversation = (id: number) => {
    setSearchParams({ c: String(id) });
  };

  const backToList = () => {
    setSearchParams({});
    loadConversations();
  };

  const createConversation = async () => {
    if (creating) return;
    const cleanSubject = subject.trim();
    const cleanContent = firstMessage.trim();
    if (!cleanSubject) {
      toast.error('Escribí un asunto.');
      return;
    }
    if (!cleanContent) {
      toast.error('Escribí tu mensaje.');
      return;
    }
    setCreating(true);
    try {
      const res = await api.post('/support/conversations', {
        idClub: clubParam,
        idSubscriptionTypes: planParam,
        subject: cleanSubject,
        content: cleanContent,
      });
      const created = getResponseData(res);
      toast.success('Mensaje enviado al club.');
      setSubject('');
      setFirstMessage('');
      await loadConversations();
      setSearchParams({ c: String(created.id) });
    } catch (err) {
      toast.error(getErrorMessage(err, 'No pudimos enviar tu mensaje.'));
    } finally {
      setCreating(false);
    }
  };

  const sendReply = async () => {
    const content = reply.trim();
    if (!content || sending || !selected) return;
    setSending(true);
    try {
      const formData = new FormData();
      formData.append('idConversation', String(selected.id));
      formData.append('content', content);
      await api.post('/support/messages/user', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setReply('');
      await loadMessages(selected.id, true);
      await loadConversations();
    } catch (err) {
      toast.error(getErrorMessage(err, 'No pudimos enviar tu mensaje.'));
    } finally {
      setSending(false);
    }
  };

  const native = isNativeApp();

  const renderComposer = () => (
    <section className="rounded-3xl bg-white p-5 shadow-aurora-sm ring-1 ring-aurora-navy/5 md:p-7">
      <h2 className="font-display text-2xl font-medium text-aurora-navy">Escribirle al club</h2>
      <p className="mt-1 text-sm text-aurora-navy/60">
        {plan ? `Sobre tu suscripción a "${plan.name}". ` : ''}El club te responde por acá y te avisamos cuando lo haga.
      </p>
      <div className="mt-5 space-y-4">
        <div>
          <label htmlFor="msg-subject" className="mb-1 block text-sm font-medium text-aurora-navy/80">
            Asunto
          </label>
          <input
            id="msg-subject"
            type="text"
            value={subject}
            maxLength={SUBJECT_MAX}
            onChange={(e) => setSubject(e.target.value)}
            className="input-aurora"
          />
        </div>
        <div>
          <label htmlFor="msg-content" className="mb-1 block text-sm font-medium text-aurora-navy/80">
            Mensaje
          </label>
          <textarea
            id="msg-content"
            rows={5}
            value={firstMessage}
            maxLength={CONTENT_MAX}
            onChange={(e) => setFirstMessage(e.target.value)}
            className="input-aurora"
          />
          <p className="mt-1 text-right text-xs text-aurora-navy/45">
            {firstMessage.length}/{CONTENT_MAX}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={createConversation}
            disabled={creating}
            className="min-h-[48px] flex-1 rounded-full bg-aurora-terracotta px-6 text-sm font-semibold text-white transition-colors hover:bg-aurora-terracottaDark disabled:opacity-50"
          >
            {creating ? 'Enviando...' : 'Enviar mensaje'}
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="min-h-[48px] flex-1 rounded-full border-2 border-aurora-navy/20 px-6 text-sm font-semibold text-aurora-navy hover:bg-aurora-cream"
          >
            Cancelar
          </button>
        </div>
      </div>
    </section>
  );

  const renderThread = (conversation: Conversation) => (
    <section className="flex flex-col rounded-3xl bg-white shadow-aurora-sm ring-1 ring-aurora-navy/5">
      <header className="flex items-center gap-3 border-b border-aurora-navy/10 p-4 md:p-5">
        <button
          type="button"
          onClick={backToList}
          aria-label="Volver a mis mensajes"
          className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-aurora-navy hover:bg-aurora-cream"
        >
          <span aria-hidden="true">←</span>
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-lg font-medium text-aurora-navy">{conversation.subject}</h2>
          <p className="truncate text-xs text-aurora-navy/55">
            {conversation.clubName ?? 'Club'}
            {conversation.planName ? ` · ${conversation.planName}` : ''}
          </p>
        </div>
        <span
          className={`flex-shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
            conversation.status === 'Abierta' ? 'bg-green-100 text-green-700' : 'bg-aurora-navy/10 text-aurora-navy/70'
          }`}
        >
          {conversation.status}
        </span>
      </header>

      <div className="max-h-[55vh] min-h-[220px] space-y-3 overflow-y-auto bg-aurora-cream/60 p-4 md:p-5" aria-live="polite">
        {messagesLoading && <p className="text-center text-sm text-aurora-navy/50">Cargando mensajes...</p>}
        {messages.map((message) => {
          const mine = message.senderType === 'User';
          const system = message.senderType === 'System';
          return (
            <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                  mine
                    ? 'bg-aurora-navy text-white'
                    : system
                      ? 'bg-aurora-gold/15 text-aurora-navy'
                      : 'border border-aurora-navy/10 bg-white text-aurora-navy'
                }`}
              >
                {message.content && <p className="whitespace-pre-wrap break-words">{message.content}</p>}
                {message.attachments.map((attachment) =>
                  attachment.fileType === 'Video' ? (
                    <video key={attachment.id} src={attachment.fileUrl} controls className="mt-2 max-w-full rounded-lg" />
                  ) : (
                    <img key={attachment.id} src={attachment.fileUrl} alt="Archivo adjunto" className="mt-2 max-w-full rounded-lg" />
                  ),
                )}
                <p className={`mt-1 text-xs ${mine ? 'text-white/70' : 'text-aurora-navy/45'}`}>
                  {system || message.isAutoReply ? 'Respuesta automática · ' : mine ? '' : `${conversation.clubName ?? 'Club'} · `}
                  {formatDateTime(message.createdAt)}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {conversation.status === 'Cerrada' ? (
        <p className="border-t border-aurora-navy/10 p-4 text-center text-sm text-aurora-navy/60 md:p-5">
          El club cerró esta conversación. Si necesitás algo más, escribile de nuevo desde Mis suscripciones.
        </p>
      ) : (
        <div className="flex items-end gap-2 border-t border-aurora-navy/10 p-3 md:p-4">
          <label htmlFor="msg-reply" className="sr-only">
            Tu mensaje
          </label>
          <textarea
            id="msg-reply"
            rows={2}
            value={reply}
            maxLength={CONTENT_MAX}
            onChange={(e) => setReply(e.target.value)}
            className="input-aurora flex-1"
            placeholder="Escribí tu mensaje"
          />
          <button
            type="button"
            onClick={sendReply}
            disabled={sending || !reply.trim()}
            className="min-h-[48px] flex-shrink-0 rounded-full bg-aurora-terracotta px-5 text-sm font-semibold text-white transition-colors hover:bg-aurora-terracottaDark disabled:opacity-50"
          >
            {sending ? 'Enviando...' : 'Enviar'}
          </button>
        </div>
      )}
    </section>
  );

  const renderList = () => {
    if (loading) return <p role="status" className="py-16 text-center text-aurora-navy/60">Cargando tus mensajes...</p>;
    if (loadError) {
      return (
        <div role="alert" className="rounded-3xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          <p>{loadError}</p>
          <button
            type="button"
            onClick={loadConversations}
            className="mt-3 min-h-[44px] rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
          >
            Reintentar
          </button>
        </div>
      );
    }
    if (conversations.length === 0) {
      return (
        <div className="rounded-3xl bg-white p-8 text-center shadow-aurora-sm ring-1 ring-aurora-navy/5">
          <p className="text-aurora-navy/70">Todavía no le escribiste a ningún club.</p>
          <button
            type="button"
            onClick={() => navigate('/customer/subscriptions')}
            className="mt-4 min-h-[48px] rounded-full bg-aurora-terracotta px-6 text-sm font-semibold text-white hover:bg-aurora-terracottaDark"
          >
            Ir a mis suscripciones
          </button>
        </div>
      );
    }
    return (
      <ul className="space-y-3">
        {conversations.map((conversation) => (
          <li key={conversation.id}>
            <button
              type="button"
              onClick={() => openConversation(conversation.id)}
              className="flex min-h-[64px] w-full items-center gap-3 rounded-2xl bg-white p-4 text-left shadow-aurora-sm ring-1 ring-aurora-navy/5 transition-colors hover:bg-aurora-cream"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-aurora-navy">{conversation.subject}</span>
                <span className="block truncate text-xs text-aurora-navy/55">
                  {conversation.clubName ?? 'Club'}
                  {conversation.planName ? ` · ${conversation.planName}` : ''} · {formatDateTime(conversation.lastMessageAt)}
                </span>
              </span>
              {conversation.hasUnreadForUser && (
                <span className="flex-shrink-0 rounded-full bg-aurora-terracotta px-2 py-0.5 text-xs font-semibold text-white">
                  Nuevo
                </span>
              )}
              <span
                className={`flex-shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  conversation.status === 'Abierta' ? 'bg-green-100 text-green-700' : 'bg-aurora-navy/10 text-aurora-navy/70'
                }`}
              >
                {conversation.status}
              </span>
            </button>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="min-h-screen bg-aurora-cream">
      <div className="container mx-auto max-w-3xl px-4 py-6 md:py-10">
        {!native && <h1 className="mb-6 font-display text-3xl font-medium text-aurora-navy md:text-4xl">Mis mensajes</h1>}
        {composing ? renderComposer() : selected ? renderThread(selected) : conversationParam && !loading ? (
          <div className="rounded-3xl bg-white p-8 text-center shadow-aurora-sm ring-1 ring-aurora-navy/5">
            <p className="text-aurora-navy/70">No encontramos esa conversación.</p>
            <button
              type="button"
              onClick={backToList}
              className="mt-4 min-h-[48px] rounded-full border-2 border-aurora-navy/20 px-6 text-sm font-semibold text-aurora-navy hover:bg-aurora-cream"
            >
              Volver a mis mensajes
            </button>
          </div>
        ) : renderList()}
      </div>
    </div>
  );
};

export default CustomerMessagesPage;