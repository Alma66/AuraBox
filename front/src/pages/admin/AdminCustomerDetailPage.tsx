import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { getResponseData } from '../../api/config';
import ConfirmDialog from '../../components/admin/ConfirmDialog';

interface Profile {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  active: boolean;
  registrationDate: string;
  phoneNumber: string | null;
  city: string | null;
  province: string | null;
  country: string | null;
  acceptsNewsletter: boolean;
  balanceAvailable: number | null;
}

interface Summary {
  activeSubscriptions: number;
  totalPaid: number;
  successfulPayments: number;
  problemShipments: number;
  reviews: number;
  surveys: number;
  surveyAverage: number | null;
}

interface SubscriptionRow {
  id: number;
  plan: string;
  club: string | null;
  status: string;
  startDate: string;
  nextPaymentDate: string | null;
  monthlyAmount: number | null;
  cancellationDate: string | null;
  cancellationReason: string | null;
}

interface PaymentRow {
  id: number;
  club: string | null;
  amount: number;
  status: string;
  date: string;
}

interface ShipmentRow {
  id: number;
  club: string | null;
  boxMonthYear: string;
  status: string;
  deliveredAt: string | null;
}

interface ReviewRow {
  id: number;
  club: string | null;
  rating: number;
  title: string | null;
  date: string;
  isHidden: boolean;
}

interface Detail {
  profile: Profile;
  summary: Summary;
  subscriptions: SubscriptionRow[];
  payments: PaymentRow[];
  shipments: ShipmentRow[];
  reviews: ReviewRow[];
  pageSize: number;
}

type SectionKey = 'subscriptions' | 'payments' | 'shipments' | 'reviews';

const NO_MORE: Record<SectionKey, boolean> = { subscriptions: false, payments: false, shipments: false, reviews: false };

const STATUS_LABEL: Record<string, string> = {
  Activa: 'Activa',
  Pendiente_Pago: 'Pendiente de pago',
  Cancelada: 'Cancelada',
  Pausada: 'Pausada',
  Finalizada: 'Finalizada',
  Exitoso: 'Exitoso',
  Pendiente: 'Pendiente',
  Rechazado: 'Rechazado',
  Reembolsado: 'Reembolsado',
  Asignado: 'Asignado',
  En_Camino: 'En camino',
  Entregado: 'Entregado',
  Problema: 'Problema',
  Devuelto: 'Devuelto',
};

const STATUS_STYLE: Record<string, string> = {
  Activa: 'bg-green-100 text-green-700',
  Exitoso: 'bg-green-100 text-green-700',
  Entregado: 'bg-green-100 text-green-700',
  Pendiente_Pago: 'bg-aurora-gold/20 text-aurora-navy',
  Pendiente: 'bg-aurora-gold/20 text-aurora-navy',
  Asignado: 'bg-aurora-gold/20 text-aurora-navy',
  En_Camino: 'bg-aurora-gold/20 text-aurora-navy',
  Pausada: 'bg-aurora-gold/20 text-aurora-navy',
  Cancelada: 'bg-red-100 text-red-700',
  Rechazado: 'bg-red-100 text-red-700',
  Problema: 'bg-red-100 text-red-700',
  Devuelto: 'bg-red-100 text-red-700',
  Reembolsado: 'bg-aurora-navy/10 text-aurora-navy/70',
  Finalizada: 'bg-aurora-navy/10 text-aurora-navy/70',
};

const money = (value: number) => value.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
const date = (value: string | null) => (value ? new Date(value).toLocaleDateString('es-AR') : '—');
const stars = (rating: number) => '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating));

const StatusBadge: React.FC<{ status: string }> = ({ status }) => (
  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[status] ?? 'bg-aurora-navy/10 text-aurora-navy/70'}`}>
    {STATUS_LABEL[status] ?? status}
  </span>
);

const Tile: React.FC<{ label: string; value: React.ReactNode; hint?: string; tone?: 'warn' }> = ({ label, value, hint, tone }) => (
  <div className="rounded-2xl border border-aurora-navy/10 bg-white p-4 shadow-aurora-sm">
    <p className="text-xs font-semibold uppercase tracking-wide text-aurora-navy/55">{label}</p>
    <p className={`mt-1 font-display text-2xl font-medium ${tone === 'warn' ? 'text-red-600' : 'text-aurora-navy'}`}>{value}</p>
    {hint && <p className="mt-1 text-xs text-aurora-navy/50">{hint}</p>}
  </div>
);

interface SectionProps {
  title: string;
  empty: string;
  isEmpty: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onMore: () => void;
  children: React.ReactNode;
}

const Section: React.FC<SectionProps> = ({ title, empty, isEmpty, hasMore, loadingMore, onMore, children }) => (
  <section className="space-y-3">
    <h2 className="font-display text-lg font-medium text-aurora-navy">{title}</h2>
    {isEmpty ? (
      <div className="rounded-2xl border border-aurora-navy/10 bg-white px-6 py-8 text-center text-sm text-aurora-navy/55">{empty}</div>
    ) : (
      <>
        {children}
        {hasMore && (
          <div className="text-center">
            <button
              type="button"
              onClick={onMore}
              disabled={loadingMore}
              className="min-h-[44px] rounded-lg border border-aurora-navy/15 bg-white px-5 text-sm font-semibold text-aurora-navy hover:bg-aurora-cream disabled:opacity-50"
            >
              {loadingMore ? 'Cargando...' : 'Ver más'}
            </button>
          </div>
        )}
      </>
    )}
  </section>
);

const AdminCustomerDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<'' | 'notfound' | 'failed'>('');
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exhausted, setExhausted] = useState<Record<SectionKey, boolean>>(NO_MORE);
  const [loadingSection, setLoadingSection] = useState<SectionKey | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const current = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/admin/customers/${id}`);
      if (current !== requestId.current) return;
      const data: Detail = getResponseData(res);
      setDetail(data);
      setExhausted({
        subscriptions: data.subscriptions.length < data.pageSize,
        payments: data.payments.length < data.pageSize,
        shipments: data.shipments.length < data.pageSize,
        reviews: data.reviews.length < data.pageSize,
      });
    } catch (err) {
      if (current !== requestId.current) return;
      const status = (err as { response?: { status?: number } })?.response?.status;
      setError(status === 404 ? 'notfound' : 'failed');
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const loadMore = async (section: SectionKey) => {
    if (!detail || loadingSection) return;
    setLoadingSection(section);
    try {
      const current = detail[section] as { id: number }[];
      const res = await api.get(`/admin/customers/${id}/${section}`, { params: { offset: current.length } });
      const rows: { id: number }[] = getResponseData(res) || [];
      const merged = [...current, ...rows.filter((row) => !current.some((item) => item.id === row.id))];
      setDetail((prev) => (prev ? ({ ...prev, [section]: merged } as unknown as Detail) : prev));
      setExhausted((prev) => ({ ...prev, [section]: rows.length < detail.pageSize }));
    } catch {
      toast.error('No se pudieron cargar más registros.');
    } finally {
      setLoadingSection(null);
    }
  };

  const toggleActive = async () => {
    if (!detail) return;
    setSaving(true);
    try {
      await api.patch(`/admin/accounts/customer/${detail.profile.id}/active`, { active: !detail.profile.active });
      toast.success(detail.profile.active ? 'Cuenta desactivada.' : 'Cuenta activada.');
      setDetail((prev) => (prev ? { ...prev, profile: { ...prev.profile, active: !prev.profile.active } } : prev));
      setConfirming(false);
    } catch (err) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(message || 'No se pudo cambiar el estado de la cuenta.');
    } finally {
      setSaving(false);
    }
  };

  const back = (
    <Link
      to="/admin/users"
      className="inline-flex min-h-[44px] items-center text-sm font-semibold text-aurora-terracotta hover:text-aurora-terracottaDark"
    >
      ← Volver a usuarios
    </Link>
  );

  if (loading && !detail) {
    return (
      <div className="space-y-5 px-4 py-6 lg:px-8" aria-busy="true">
        {back}
        <div className="h-28 animate-pulse rounded-2xl bg-aurora-navy/10" />
        <div className="h-64 animate-pulse rounded-2xl bg-aurora-navy/10" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="space-y-5 px-4 py-6 lg:px-8">
        {back}
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <p>{error === 'notfound' ? 'No existe un cliente con ese identificador.' : 'No se pudo cargar la ficha del cliente.'}</p>
          {error !== 'notfound' && (
            <button
              type="button"
              onClick={load}
              className="mt-3 min-h-[44px] rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
            >
              Reintentar
            </button>
          )}
        </div>
      </div>
    );
  }

  const { profile, summary } = detail;
  const location = [profile.city, profile.province, profile.country].filter(Boolean).join(', ');

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 lg:px-8">
      {back}

      <div className="flex flex-col gap-4 rounded-2xl border border-aurora-navy/10 bg-white p-5 shadow-aurora-sm sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-medium text-aurora-navy">
              {profile.firstName} {profile.lastName}
            </h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                profile.active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
              }`}
            >
              {profile.active ? 'Activa' : 'Desactivada'}
            </span>
          </div>
          <dl className="mt-3 grid grid-cols-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-aurora-navy/50">Email</dt>
              <dd className="break-all text-aurora-navy">{profile.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-aurora-navy/50">Teléfono</dt>
              <dd className="text-aurora-navy">{profile.phoneNumber || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-aurora-navy/50">Ubicación</dt>
              <dd className="text-aurora-navy">{location || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-aurora-navy/50">Alta</dt>
              <dd className="text-aurora-navy">{date(profile.registrationDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-aurora-navy/50">Newsletter</dt>
              <dd className="text-aurora-navy">{profile.acceptsNewsletter ? 'Suscripto' : 'No suscripto'}</dd>
            </div>
            <div>
              <dt className="text-xs text-aurora-navy/50">Saldo a favor</dt>
              <dd className="text-aurora-navy">{profile.balanceAvailable === null ? '—' : money(profile.balanceAvailable)}</dd>
            </div>
          </dl>
        </div>
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className={`min-h-[44px] shrink-0 rounded-lg px-4 text-sm font-semibold text-white transition-colors ${
            profile.active ? 'bg-red-600 hover:bg-red-700' : 'bg-aurora-terracotta hover:bg-aurora-terracottaDark'
          }`}
        >
          {profile.active ? 'Desactivar cuenta' : 'Activar cuenta'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Suscripciones activas" value={summary.activeSubscriptions} />
        <Tile label="Total pagado" value={money(summary.totalPaid)} hint={`${summary.successfulPayments} pago${summary.successfulPayments === 1 ? '' : 's'} exitoso${summary.successfulPayments === 1 ? '' : 's'}`} />
        <Tile
          label="Envíos con problema"
          value={summary.problemShipments}
          tone={summary.problemShipments > 0 ? 'warn' : undefined}
          hint="Con problema o devueltos"
        />
        <Tile
          label="Satisfacción"
          value={summary.surveyAverage === null ? '—' : `${summary.surveyAverage.toFixed(1)} / 5`}
          hint={`${summary.surveys} encuesta${summary.surveys === 1 ? '' : 's'} · ${summary.reviews} reseña${summary.reviews === 1 ? '' : 's'}`}
        />
      </div>

      <Section
        title="Suscripciones"
        empty="Este cliente no tiene suscripciones."
        isEmpty={detail.subscriptions.length === 0}
        hasMore={!exhausted.subscriptions}
        loadingMore={loadingSection === 'subscriptions'}
        onMore={() => loadMore('subscriptions')}
      >
        <div className="overflow-x-auto rounded-2xl border border-aurora-navy/10 bg-white shadow-aurora-sm">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-aurora-navy/10 text-xs uppercase tracking-wide text-aurora-navy/55">
              <tr>
                <th scope="col" className="px-4 py-3">Plan</th>
                <th scope="col" className="px-4 py-3">Club</th>
                <th scope="col" className="px-4 py-3">Estado</th>
                <th scope="col" className="px-4 py-3">Inicio</th>
                <th scope="col" className="px-4 py-3">Próximo cobro</th>
                <th scope="col" className="px-4 py-3">Monto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-aurora-navy/5">
              {detail.subscriptions.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-semibold text-aurora-navy">{item.plan}</td>
                  <td className="px-4 py-3 text-aurora-navy/80">{item.club ?? '—'}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={item.status} />
                    {item.cancellationReason && <p className="mt-1 max-w-[200px] text-xs text-aurora-navy/55">{item.cancellationReason}</p>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-aurora-navy/70">{date(item.startDate)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-aurora-navy/70">{item.status === 'Activa' ? date(item.nextPaymentDate) : '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-aurora-navy/80">{item.monthlyAmount === null ? '—' : money(item.monthlyAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section
        title="Pagos"
        empty="Este cliente no tiene pagos."
        isEmpty={detail.payments.length === 0}
        hasMore={!exhausted.payments}
        loadingMore={loadingSection === 'payments'}
        onMore={() => loadMore('payments')}
      >
        <div className="overflow-x-auto rounded-2xl border border-aurora-navy/10 bg-white shadow-aurora-sm">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-aurora-navy/10 text-xs uppercase tracking-wide text-aurora-navy/55">
              <tr>
                <th scope="col" className="px-4 py-3">Fecha</th>
                <th scope="col" className="px-4 py-3">Club</th>
                <th scope="col" className="px-4 py-3">Monto</th>
                <th scope="col" className="px-4 py-3">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-aurora-navy/5">
              {detail.payments.map((item) => (
                <tr key={item.id}>
                  <td className="whitespace-nowrap px-4 py-3 text-aurora-navy/70">{date(item.date)}</td>
                  <td className="px-4 py-3 text-aurora-navy/80">{item.club ?? '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-semibold text-aurora-navy">{money(item.amount)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={item.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section
        title="Envíos"
        empty="Este cliente no tiene envíos."
        isEmpty={detail.shipments.length === 0}
        hasMore={!exhausted.shipments}
        loadingMore={loadingSection === 'shipments'}
        onMore={() => loadMore('shipments')}
      >
        <div className="overflow-x-auto rounded-2xl border border-aurora-navy/10 bg-white shadow-aurora-sm">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-aurora-navy/10 text-xs uppercase tracking-wide text-aurora-navy/55">
              <tr>
                <th scope="col" className="px-4 py-3">Caja</th>
                <th scope="col" className="px-4 py-3">Club</th>
                <th scope="col" className="px-4 py-3">Estado</th>
                <th scope="col" className="px-4 py-3">Entregado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-aurora-navy/5">
              {detail.shipments.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-semibold text-aurora-navy">{item.boxMonthYear}</td>
                  <td className="px-4 py-3 text-aurora-navy/80">{item.club ?? '—'}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-aurora-navy/70">{date(item.deliveredAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section
        title="Reseñas"
        empty="Este cliente no escribió reseñas."
        isEmpty={detail.reviews.length === 0}
        hasMore={!exhausted.reviews}
        loadingMore={loadingSection === 'reviews'}
        onMore={() => loadMore('reviews')}
      >
        <ul className="space-y-3">
          {detail.reviews.map((item) => (
            <li key={item.id} className="rounded-2xl border border-aurora-navy/10 bg-white p-4 shadow-aurora-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span role="img" aria-label={`${item.rating} de 5 estrellas`} className="text-aurora-gold">
                  {stars(item.rating)}
                </span>
                {item.isHidden && <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">Oculta</span>}
              </div>
              {item.title && <p className="mt-1 break-words font-semibold text-aurora-navy">{item.title}</p>}
              <p className="mt-1 text-xs text-aurora-navy/50">
                {item.club ?? 'Club eliminado'} · {date(item.date)}
              </p>
            </li>
          ))}
        </ul>
      </Section>

      {confirming && (
        <ConfirmDialog
          title={`${profile.active ? 'Desactivar' : 'Activar'} cuenta`}
          description={
            profile.active
              ? `${profile.firstName} ${profile.lastName} no va a poder iniciar sesión hasta que la reactives.`
              : `${profile.firstName} ${profile.lastName} va a poder volver a iniciar sesión.`
          }
          confirmLabel={profile.active ? 'Desactivar' : 'Activar'}
          danger={profile.active}
          saving={saving}
          onConfirm={toggleActive}
          onCancel={() => setConfirming(false)}
        />
      )}
    </div>
  );
};

export default AdminCustomerDetailPage;