import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../../../App';
import { Club } from '../../../../types/club';
import { Subscription, normalizeStatus, NormalizedStatus } from '../../../../types/subscription';
import { User } from '../../../../types/user';
import api, { getResponseData } from '../../../../api/config';

interface PaymentRow {
  id: number;
  idUserSubscription: number;
  totalAmountPaid: string;
  paymentDate: string;
  paymentStatus: 'Exitoso' | 'Pendiente' | 'Rechazado' | 'Reembolsado';
  paymentMethodCode?: string | null;
}

const statusColorClass: Record<NormalizedStatus, string> = {
  active: 'bg-green-600',
  paused: 'bg-yellow-500',
  cancelled: 'bg-red-500',
  pending: 'bg-orange-500',
  finished: 'bg-aurora-navy/50',
};

const statusText: Record<NormalizedStatus, string> = {
  active: 'Activa',
  paused: 'Pausada',
  cancelled: 'Cancelada',
  pending: 'Pago pendiente',
  finished: 'Finalizada',
};

const paymentBadge: Record<PaymentRow['paymentStatus'], string> = {
  Exitoso: 'bg-green-100 text-green-700',
  Pendiente: 'bg-yellow-100 text-yellow-700',
  Rechazado: 'bg-red-100 text-red-700',
  Reembolsado: 'bg-aurora-terracotta/10 text-aurora-terracottaDark',
};

const money = (value: string) => `$${Number(value).toLocaleString('es-AR')} ARS`;

const SubscriptionDetailForEntrepreneurPage: React.FC = () => {
  const { clubId, subscriptionId } = useParams<{ clubId: string; subscriptionId: string }>();
  const navigate = useNavigate();
  const { user: authUser } = useAuth();

  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [club, setClub] = useState<Club | null>(null);
  const [customer, setCustomer] = useState<User | null>(null);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settlingId, setSettlingId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);

  const loadPayments = useCallback(async () => {
    try {
      const res = await api.get(`/payments/by-club/${clubId}`);
      const rows: PaymentRow[] = getResponseData(res) || [];
      setPayments(rows.filter((row) => String(row.idUserSubscription) === String(subscriptionId)));
    } catch {
      setPayments([]);
    }
  }, [clubId, subscriptionId]);

  useEffect(() => {
    if (!authUser || authUser.role !== 'entrepreneur' || String(authUser.managedClubId) !== clubId) {
      navigate('/login');
      return;
    }

    const fetchData = async () => {
      try {
        const [clubRes, subRes, customersRes] = await Promise.all([
          api.get(`/clubs/${clubId}`),
          api.get(`/user-subscriptions/${subscriptionId}`),
          api.get(`/clubs/${clubId}/customers`),
        ]);

        const clubData = getResponseData(clubRes);
        const subData: Subscription = getResponseData(subRes);
        const customers: User[] = getResponseData(customersRes) || [];

        if (!clubData) {
          setError('Club no encontrado.');
          return;
        }
        setClub(clubData);

        if (!subData) {
          setError('Suscripción no encontrada.');
          return;
        }

        const planExists = clubData.subscriptionPlans?.some(
          (p: any) => Number(p.planId) === subData.idSubscriptionTypes,
        );
        if (!planExists) {
          setError('Esta suscripción no pertenece a este club.');
          return;
        }

        setSubscription(subData);

        const foundCustomer = customers.find((c) => Number(c.id) === subData.idUser) ?? null;
        setCustomer(foundCustomer);

        await loadPayments();
      } catch (err) {
        console.error('Error fetching data:', err);
        setError('Error al cargar los datos.');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [authUser, clubId, subscriptionId, navigate, loadPayments]);

  const settle = async (paymentId: number, action: 'confirm' | 'reject') => {
    setSettlingId(paymentId);
    try {
      await api.patch(`/payments/${paymentId}/settle`, { action });
      toast.success(action === 'confirm' ? 'Cobro registrado.' : 'Pago marcado como no cobrado.');
      setRejectingId(null);
      const subRes = await api.get(`/user-subscriptions/${subscriptionId}`);
      setSubscription(getResponseData(subRes));
      await loadPayments();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      toast.error(Array.isArray(msg) ? msg.join(', ') : msg || 'No se pudo actualizar el pago.');
    } finally {
      setSettlingId(null);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="animate-pulse max-w-3xl mx-auto">
          <div className="h-6 bg-aurora-navy/10 rounded w-40 mb-8" />
          <div className="bg-white rounded-xl shadow-aurora-sm p-8">
            <div className="flex flex-col md:flex-row gap-8">
              <div className="w-48 h-48 bg-aurora-navy/10 rounded-lg flex-shrink-0" />
              <div className="flex-1 space-y-4">
                <div className="h-6 bg-aurora-navy/10 rounded w-32" />
                <div className="h-8 bg-aurora-navy/10 rounded w-2/3" />
                <div className="h-4 bg-aurora-navy/10 rounded w-full" />
                <div className="h-4 bg-aurora-navy/10 rounded w-5/6" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-red-600 mb-3">{error}</h1>
        <p className="text-aurora-navy/60 mb-8">No pudimos mostrar esta suscripción.</p>
        <button
          onClick={() => navigate(`/entrepreneur/club/${clubId}/active-subscriptions`)}
          className="bg-aurora-terracotta text-white px-6 py-3 rounded-xl font-semibold hover:bg-aurora-terracottaDark transition-colors"
        >
          Volver a Suscripciones Activas
        </button>
      </div>
    );
  }

  if (!subscription || !club || !customer) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-aurora-navy mb-3">Información incompleta</h1>
        <p className="text-aurora-navy/60">No se pudieron cargar todos los datos de esta suscripción.</p>
      </div>
    );
  }

  const plan = club.subscriptionPlans?.find((p: any) => Number(p.planId) === subscription.idSubscriptionTypes);
  const status = normalizeStatus(subscription.subscriptionStatus);
  const formatDate = (value?: string | null, fallback = '—') => (value ? new Date(value).toLocaleDateString('es-AR') : fallback);
  const collected = payments
    .filter((payment) => payment.paymentStatus === 'Exitoso')
    .reduce((sum, payment) => sum + Number(payment.totalAmountPaid), 0);
  const pendingCount = payments.filter((payment) => payment.paymentStatus === 'Pendiente').length;
  const initials = `${customer.firstName?.charAt(0) ?? ''}${customer.lastName?.charAt(0) ?? ''}`.toUpperCase();

  const summary = [
    { label: 'Total cobrado', value: money(String(collected)), hint: `${payments.filter((p) => p.paymentStatus === 'Exitoso').length} cobros exitosos` },
    { label: 'Cobros pendientes', value: String(pendingCount), hint: 'Esperando confirmación' },
    { label: 'Próximo pago', value: formatDate(subscription.nextPaymentDate, 'No definido'), hint: plan?.deliveryFrequency ? `Frecuencia ${String(plan.deliveryFrequency).toLowerCase()}` : 'Sin frecuencia' },
    { label: 'Cliente desde', value: formatDate(subscription.startDate), hint: subscription.lastPaymentDate ? `Último pago ${formatDate(subscription.lastPaymentDate)}` : 'Sin pagos registrados' },
  ];

  return (
    <div className="container mx-auto max-w-5xl px-4 py-8">
      <button
        onClick={() => navigate(`/entrepreneur/club/${clubId}/active-subscriptions`)}
        className="mb-6 flex items-center text-sm font-medium text-aurora-terracotta transition-colors hover:text-aurora-terracottaDark"
      >
        <svg className="mr-2 h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
        Volver a Suscripciones Activas
      </button>

      <div className="mb-6 overflow-hidden rounded-3xl bg-white shadow-aurora-sm ring-1 ring-aurora-navy/5">
        <div className="hero-mesh grain relative px-6 py-8 md:px-8">
          <div className="relative flex flex-col items-start gap-5 md:flex-row md:items-center">
            <img
              src={plan?.image || '/assets/default-plan.svg'}
              alt={plan?.name || 'Plan'}
              className="h-24 w-24 flex-shrink-0 rounded-2xl border-2 border-white/40 bg-aurora-cream object-cover shadow-aurora md:h-28 md:w-28"
            />
            <div className="min-w-0 flex-1">
              <span className="text-xs font-semibold uppercase tracking-widest text-aurora-goldLight">Detalle de suscripción</span>
              <h1 className="mt-1 font-display text-3xl font-normal leading-tight text-white md:text-4xl">
                {plan?.name || `Plan #${subscription.idSubscriptionTypes}`}
              </h1>
              <p className="mt-1 text-sm text-white/80">
                {customer.firstName} {customer.lastName}
              </p>
            </div>
            <span className={`rounded-full px-4 py-2 text-sm font-semibold text-white shadow-aurora-sm ${statusColorClass[status]}`}>
              {statusText[status]}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 divide-aurora-navy/10 md:grid-cols-4 md:divide-x">
          {summary.map((item) => (
            <div key={item.label} className="border-t border-aurora-navy/10 px-5 py-4 md:border-t-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-aurora-navy/50">{item.label}</p>
              <p className="mt-1 font-display text-2xl font-medium text-aurora-navy">{item.value}</p>
              <p className="text-xs text-aurora-navy/55">{item.hint}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-3xl bg-white p-6 shadow-aurora-sm ring-1 ring-aurora-navy/5">
          <h2 className="mb-4 font-display text-xl font-medium text-aurora-navy">Cliente</h2>
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-aurora-navy font-display text-xl text-aurora-cream">
              {initials || '?'}
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold text-aurora-navy">{customer.firstName} {customer.lastName}</p>
              <p className="truncate text-sm text-aurora-navy/60">{customer.email}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <a
              href={`mailto:${customer.email}`}
              className="rounded-lg bg-aurora-terracotta px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-aurora-terracottaDark"
            >
              Contactar por email
            </a>
            <button
              type="button"
              onClick={() => navigate(`/entrepreneur/club/${clubId}/active-subscriptions`)}
              className="rounded-lg border border-aurora-navy/20 px-5 py-2.5 text-sm font-semibold text-aurora-navy transition-colors hover:bg-aurora-cream"
            >
              Ver todos los clientes
            </button>
          </div>
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-aurora-sm ring-1 ring-aurora-navy/5">
          <h2 className="mb-4 font-display text-xl font-medium text-aurora-navy">Plan contratado</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-aurora-navy/60">Plan</dt>
              <dd className="text-right font-semibold text-aurora-navy">{plan?.name || `Plan #${subscription.idSubscriptionTypes}`}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-aurora-navy/60">Precio por pago</dt>
              <dd className="text-right font-semibold text-aurora-navy">
                {plan?.price !== undefined ? `$${Number(plan.price).toLocaleString('es-AR')} ARS` : '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-aurora-navy/60">Frecuencia</dt>
              <dd className="text-right font-semibold text-aurora-navy">{plan?.deliveryFrequency || '—'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-aurora-navy/60">Inicio</dt>
              <dd className="text-right font-semibold text-aurora-navy">{formatDate(subscription.startDate)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-aurora-navy/60">Último pago</dt>
              <dd className="text-right font-semibold text-aurora-navy">{formatDate(subscription.lastPaymentDate, 'Sin pagos registrados')}</dd>
            </div>
            {subscription.cancellationDate && (
              <div className="flex justify-between gap-4">
                <dt className="text-aurora-navy/60">Cancelada el</dt>
                <dd className="text-right font-semibold text-red-600">{formatDate(subscription.cancellationDate)}</dd>
              </div>
            )}
          </dl>
          {plan?.description && <p className="mt-4 border-t border-aurora-navy/10 pt-4 text-sm text-aurora-navy/70">{plan.description}</p>}
        </section>
      </div>

      <section className="mb-8 rounded-3xl bg-white p-6 shadow-aurora-sm ring-1 ring-aurora-navy/5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-medium text-aurora-navy">Cobros</h2>
          <span className="text-xs text-aurora-navy/50">{payments.length} {payments.length === 1 ? 'registro' : 'registros'}</span>
        </div>
        {payments.length === 0 ? (
          <p className="rounded-xl bg-aurora-cream p-4 text-sm text-aurora-navy/60">Todavía no hay cobros registrados para esta suscripción.</p>
        ) : (
          <ul className="divide-y divide-aurora-navy/10">
            {payments.map((payment) => {
              const isCash = payment.paymentMethodCode === 'efectivo';
              const canSettle = isCash && payment.paymentStatus === 'Pendiente';
              const busy = settlingId === payment.id;
              return (
                <li key={payment.id} className="py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-aurora-navy">{money(payment.totalAmountPaid)}</p>
                    <p className="text-xs text-aurora-navy/60">
                      {new Date(payment.paymentDate).toLocaleDateString('es-AR')}
                      {isCash ? ' · Efectivo contra entrega' : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${paymentBadge[payment.paymentStatus]}`}>
                      {payment.paymentStatus === 'Pendiente' && isCash ? 'A cobrar en la entrega' : payment.paymentStatus}
                    </span>
                    {canSettle && rejectingId !== payment.id && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => settle(payment.id, 'confirm')}
                          className="min-h-[44px] rounded-lg bg-green-600 px-4 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                        >
                          {busy ? 'Guardando...' : 'Confirmar cobro'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setRejectingId(payment.id)}
                          className="min-h-[44px] rounded-lg border border-red-300 px-4 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          No se cobró
                        </button>
                      </>
                    )}
                    {canSettle && rejectingId === payment.id && (
                      <>
                        <span className="text-sm text-aurora-navy/70">¿Marcar como no cobrado?</span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => settle(payment.id, 'reject')}
                          className="min-h-[44px] rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          {busy ? 'Guardando...' : 'Sí, no se cobró'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectingId(null)}
                          className="min-h-[44px] rounded-lg border border-aurora-navy/20 px-4 text-sm font-semibold text-aurora-navy hover:bg-aurora-cream"
                        >
                          Volver
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};

export default SubscriptionDetailForEntrepreneurPage;