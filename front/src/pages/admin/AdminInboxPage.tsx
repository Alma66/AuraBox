import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { getResponseData } from '../../api/config';

type InboundType = 'Consulta' | 'Trabajo';
type InboundStatus = 'Nuevo' | 'En_Revision' | 'Respondido' | 'Archivado';

interface InboundRequest {
  id: number;
  type: InboundType;
  status: InboundStatus;
  fullName: string;
  email: string;
  phone: string | null;
  subject: string | null;
  area: string | null;
  profileUrl: string | null;
  message: string;
  createdAt: string;
  handledAt: string | null;
}

const TABS: { id: InboundType; label: string }[] = [
  { id: 'Consulta', label: 'Consultas' },
  { id: 'Trabajo', label: 'Postulaciones' },
];

const STATUS_FILTERS: { id: '' | InboundStatus; label: string }[] = [
  { id: '', label: 'Todas' },
  { id: 'Nuevo', label: 'Nuevas' },
  { id: 'En_Revision', label: 'En revisión' },
  { id: 'Respondido', label: 'Respondidas' },
  { id: 'Archivado', label: 'Archivadas' },
];

const STATUS_LABEL: Record<InboundStatus, string> = {
  Nuevo: 'Nueva',
  En_Revision: 'En revisión',
  Respondido: 'Respondida',
  Archivado: 'Archivada',
};

const STATUS_STYLE: Record<InboundStatus, string> = {
  Nuevo: 'bg-aurora-terracotta/10 text-aurora-terracotta',
  En_Revision: 'bg-aurora-gold/20 text-aurora-navy',
  Respondido: 'bg-green-100 text-green-700',
  Archivado: 'bg-aurora-navy/10 text-aurora-navy/60',
};

const formatDate = (value: string) =>
  new Date(value).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const isSafeUrl = (value: string | null) => !!value && /^https?:\/\//i.test(value);

const AdminInboxPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: InboundType = searchParams.get('tab') === 'Trabajo' ? 'Trabajo' : 'Consulta';
  const statusParam = searchParams.get('status') as InboundStatus | null;
  const status: '' | InboundStatus = STATUS_FILTERS.some((item) => item.id === statusParam) ? (statusParam as InboundStatus) : '';

  const [items, setItems] = useState<InboundRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [replyTarget, setReplyTarget] = useState<InboundRequest | null>(null);
  const [replySubject, setReplySubject] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const current = ++requestId.current;
    setLoading(true);
    setFailed(false);
    try {
      const res = await api.get('/inbound-requests', { params: { type: tab, ...(status ? { status } : {}) } });
      if (current !== requestId.current) return;
      setItems(getResponseData(res) || []);
    } catch {
      if (current !== requestId.current) return;
      setFailed(true);
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [tab, status]);

  useEffect(() => {
    setOpenId(null);
    load();
  }, [load]);

  const visibleItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return items;
    return items.filter((item) =>
      [item.fullName, item.email, item.subject, item.area, item.message]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [items, search]);

  const updateParams = (next: { tab?: InboundType; status?: '' | InboundStatus }) => {
    const params = new URLSearchParams();
    params.set('tab', next.tab ?? tab);
    const nextStatus = next.status === undefined ? status : next.status;
    if (nextStatus) params.set('status', nextStatus);
    setSearchParams(params, { replace: true });
  };

  const changeStatus = async (item: InboundRequest, next: InboundStatus) => {
    if (updatingId !== null || item.status === next) return;
    setUpdatingId(item.id);
    try {
      await api.patch(`/inbound-requests/${item.id}/status`, { status: next });
      toast.success('Estado actualizado.');
      await load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'No se pudo actualizar el estado.');
    } finally {
      setUpdatingId(null);
    }
  };

  const openReply = (item: InboundRequest) => {
    setReplyTarget(item);
    setReplySubject(item.type === 'Consulta' ? `Re: ${item.subject ?? 'Tu consulta en AuraBox'}` : 'Tu postulación en AuraBox');
    setReplyBody('');
  };

  const closeReply = () => {
    if (sendingReply) return;
    setReplyTarget(null);
  };

  const sendReply = async () => {
    if (!replyTarget || sendingReply) return;
    if (replySubject.trim().length < 3) {
      toast.error('Escribí un asunto.');
      return;
    }
    if (replyBody.trim().length < 5) {
      toast.error('Escribí el mensaje.');
      return;
    }
    setSendingReply(true);
    try {
      const res = await api.post(`/inbound-requests/${replyTarget.id}/reply`, { subject: replySubject.trim(), message: replyBody.trim() });
      if (res?.data?.emailSent === false) {
        toast('Solicitud marcada como respondida, pero el email no se pudo entregar.', { icon: '⚠️' });
      } else {
        toast.success('Respuesta enviada por email.');
      }
      setReplyTarget(null);
      await load();
    } catch (err: any) {
      const msg = err.response?.data?.message;
      toast.error(Array.isArray(msg) ? msg.join('. ') : msg || 'No se pudo enviar la respuesta.');
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 lg:px-8">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-medium text-aurora-navy">Bandeja de entrada</h1>
        <p className="mt-1 text-sm text-aurora-navy/60">Consultas del formulario de contacto y postulaciones para trabajar en AuraBox.</p>
      </div>

      <div role="group" aria-label="Tipo de solicitud" className="mb-4 flex gap-2">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={tab === item.id}
            onClick={() => updateParams({ tab: item.id })}
            className={`min-h-[44px] rounded-full px-5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aurora-terracotta ${
              tab === item.id ? 'bg-aurora-navy text-aurora-cream' : 'bg-white text-aurora-navy/70 hover:text-aurora-terracotta'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar por estado">
        {STATUS_FILTERS.map((item) => (
          <button
            key={item.id || 'all'}
            type="button"
            aria-pressed={status === item.id}
            onClick={() => updateParams({ status: item.id })}
            className={`min-h-[44px] rounded-full border px-4 text-xs font-semibold transition-colors ${
              status === item.id
                ? 'border-aurora-terracotta bg-aurora-terracotta/10 text-aurora-terracotta'
                : 'border-aurora-navy/15 bg-white text-aurora-navy/60 hover:border-aurora-navy/30'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mb-6">
        <label htmlFor="inbox-search" className="sr-only">
          Buscar por nombre, email, asunto o mensaje
        </label>
        <input
          id="inbox-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar por nombre, email, asunto o mensaje"
          className="min-h-[44px] w-full rounded-xl border border-aurora-navy/15 bg-white px-4 text-sm text-aurora-navy focus:border-aurora-terracotta focus:ring-aurora-terracotta sm:max-w-md"
        />
        {!loading && !failed && items.length > 0 && (
          <p className="mt-2 text-xs text-aurora-navy/50" aria-live="polite">
            {visibleItems.length} de {items.length} solicitud{items.length === 1 ? '' : 'es'}
          </p>
        )}
      </div>

      {loading && items.length === 0 && (
        <div className="flex justify-center py-16" role="status" aria-label="Cargando">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-aurora-navy/15 border-t-aurora-terracotta" />
        </div>
      )}

      {!loading && failed && (
        <div role="alert" className="card-surface p-8 text-center">
          <p className="mb-4 text-aurora-navy/70">No pudimos cargar la bandeja.</p>
          <button type="button" onClick={load} className="btn-primary">Reintentar</button>
        </div>
      )}

      {!loading && !failed && visibleItems.length === 0 && (
        <div className="card-surface p-10 text-center text-aurora-navy/60">
          {search.trim() ? 'Ninguna solicitud coincide con la búsqueda.' : 'No hay solicitudes con este filtro.'}
        </div>
      )}

      {!failed && visibleItems.length > 0 && (
        <ul className={`space-y-3 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {visibleItems.map((item) => {
            const open = openId === item.id;
            return (
              <li key={item.id} className="card-surface shadow-aurora-sm overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : item.id)}
                  aria-expanded={open}
                  className="flex w-full items-start justify-between gap-4 p-4 text-left transition-colors hover:bg-aurora-cream/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-aurora-terracotta"
                >
                  <span className="min-w-0">
                    <span className={`block truncate text-aurora-navy ${item.status === 'Nuevo' ? 'font-bold' : 'font-semibold'}`}>
                      {(item.type === 'Consulta' ? item.subject : item.area) || 'Sin asunto'}
                    </span>
                    <span className="block truncate text-sm text-aurora-navy/60">
                      {item.fullName} · {item.email}
                    </span>
                    <span className="block text-xs text-aurora-navy/40">{formatDate(item.createdAt)}</span>
                  </span>
                  <span className={`flex-shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[item.status]}`}>
                    {STATUS_LABEL[item.status]}
                  </span>
                </button>

                {open && (
                  <div className="space-y-4 border-t border-aurora-navy/10 p-4">
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-aurora-navy/80">{item.message}</p>

                    <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                      {item.phone && (
                        <div>
                          <dt className="text-xs text-aurora-navy/50">Teléfono</dt>
                          <dd className="text-aurora-navy">{item.phone}</dd>
                        </div>
                      )}
                      {isSafeUrl(item.profileUrl) && (
                        <div>
                          <dt className="text-xs text-aurora-navy/50">Perfil</dt>
                          <dd>
                            <a href={item.profileUrl as string} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-aurora-terracotta hover:text-aurora-terracottaDark">
                              {item.profileUrl}
                            </a>
                          </dd>
                        </div>
                      )}
                      {item.handledAt && (
                        <div>
                          <dt className="text-xs text-aurora-navy/50">Última gestión</dt>
                          <dd className="text-aurora-navy">{formatDate(item.handledAt)}</dd>
                        </div>
                      )}
                    </dl>

                    <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => openReply(item)} className="btn-primary !px-4 !py-2 text-sm">Responder por email</button>
                      {(['En_Revision', 'Respondido', 'Archivado', 'Nuevo'] as InboundStatus[])
                        .filter((next) => next !== item.status)
                        .map((next) => (
                          <button
                            key={next}
                            type="button"
                            disabled={updatingId === item.id}
                            onClick={() => changeStatus(item, next)}
                            className="btn-outline !px-4 !py-2 text-sm disabled:opacity-50"
                          >
                            {next === 'Nuevo' ? 'Marcar como nueva' : `Pasar a ${STATUS_LABEL[next].toLowerCase()}`}
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
            {replyTarget && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-aurora-navyDark/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeReply();
          }}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="reply-title" className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-aurora-lg">
            <h2 id="reply-title" className="font-display text-2xl font-medium text-aurora-navy">Responder por email</h2>
            <p className="mt-1 text-sm text-aurora-navy/60">
              Se envía a <span className="font-semibold text-aurora-navy">{replyTarget.email}</span> y la solicitud queda como respondida.
            </p>
            <div className="mt-4 rounded-xl bg-aurora-cream p-3 text-sm text-aurora-navy/70">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-aurora-navy/50">Mensaje recibido</p>
              <p className="line-clamp-4 whitespace-pre-wrap break-words">{replyTarget.message}</p>
            </div>
            <label htmlFor="reply-subject" className="mt-4 block text-sm font-semibold text-aurora-navy">Asunto</label>
            <input
              id="reply-subject"
              type="text"
              maxLength={150}
              value={replySubject}
              onChange={(event) => setReplySubject(event.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-aurora-navy/15 px-4 text-sm text-aurora-navy focus:border-aurora-terracotta focus:ring-aurora-terracotta"
            />
            <label htmlFor="reply-body" className="mt-4 block text-sm font-semibold text-aurora-navy">Mensaje</label>
            <textarea
              id="reply-body"
              rows={7}
              maxLength={5000}
              value={replyBody}
              onChange={(event) => setReplyBody(event.target.value)}
              className="mt-1 w-full rounded-xl border border-aurora-navy/15 px-4 py-3 text-sm text-aurora-navy focus:border-aurora-terracotta focus:ring-aurora-terracotta"
              placeholder={`Hola ${replyTarget.fullName}, ...`}
            />
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={closeReply} disabled={sendingReply} className="btn-outline !px-5 !py-2 text-sm disabled:opacity-50">
                Cancelar
              </button>
              <button type="button" onClick={sendReply} disabled={sendingReply} className="btn-primary !px-5 !py-2 text-sm disabled:opacity-50">
                {sendingReply ? 'Enviando...' : 'Enviar respuesta'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminInboxPage;