import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { getResponseData } from '../../api/config';
import ConfirmDialog from '../../components/admin/ConfirmDialog';

interface Stats {
  clubs: { total: number; pending: number; approved: number; suspended: number; inactive: number };
  customers: number;
  entrepreneurs: number;
  activeSubscriptions: number;
  reviews: number;
  revenue: { total: number; commission: number };
  monthly: { month: string; total: number; commission: number }[];
  pendingClubs: { id: number; name: string; creationDate: string }[];
  attention: { pendingLicenses: number; newInbox: number; failedPayments: number };
  satisfaction: { total: number; average: number };
}

interface BillingResult {
  renewed: number;
  scheduled: number;
  skipped: number;
  omitted: { idSubscription: number; reason: string }[];
}

const money = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

const monthLabel = (key: string) => {
  const [year, month] = key.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString('es-AR', { month: 'short' });
};

interface KpiProps {
  label: string;
  value: string | number;
  hint?: string;
  highlight?: boolean;
}

const Kpi: React.FC<KpiProps> = ({ label, value, hint, highlight }) => (
  <div
    className={`rounded-2xl border p-5 shadow-aurora-sm ${
      highlight ? 'border-aurora-gold/50 bg-aurora-gold/10' : 'border-aurora-navy/10 bg-white'
    }`}
  >
    <p className="text-xs font-semibold uppercase tracking-wide text-aurora-navy/55">{label}</p>
    <p className="mt-2 font-display text-3xl font-medium text-aurora-navy">{value}</p>
    {hint && <p className="mt-1 text-xs text-aurora-navy/50">{hint}</p>}
  </div>
);

const barHeight = (value: number, max: number) => (value > 0 ? Math.max((value / max) * 100, 2) : 0);

const AdminDashboardPage: React.FC = () => {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [running, setRunning] = useState(false);
  const [confirmRun, setConfirmRun] = useState(false);
  const [billingResult, setBillingResult] = useState<BillingResult | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const res = await api.get('/admin/stats');
      setStats(getResponseData(res));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const runRenewals = async () => {
    setRunning(true);
    try {
      const res = await api.post('/admin/billing/run-renewals');
      const result: BillingResult = getResponseData(res);
      setBillingResult(result);
      toast.success(`Cobros procesados: ${result.renewed} renovados, ${result.scheduled} programados y ${result.skipped} omitidos.`);
      setConfirmRun(false);
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'No se pudieron procesar los cobros.');
    } finally {
      setRunning(false);
    }
  };

  if (loading) {
    return (
      <div className="animate-pulse space-y-4 px-4 py-6 lg:px-8" aria-busy="true">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="h-28 rounded-2xl bg-aurora-navy/10" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-aurora-navy/10" />
      </div>
    );
  }

  if (failed || !stats) {
    return (
      <div className="px-4 py-6 lg:px-8">
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <p>No se pudieron cargar las estadísticas de la plataforma.</p>
          <button
            type="button"
            onClick={load}
            className="mt-3 min-h-[44px] rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const maxValue = Math.max(...stats.monthly.map((item) => item.total), 0);

  const attentionItems = [
    { key: 'clubs', count: stats.clubs.pending, label: 'Clubes esperando aprobación', to: '/admin/clubs?status=PENDIENTE_APROBACION' },
    { key: 'licenses', count: stats.attention.pendingLicenses, label: 'Matrículas por verificar', to: '/admin/licenses' },
    { key: 'inbox', count: stats.attention.newInbox, label: 'Mensajes nuevos en la bandeja', to: '/admin/inbox' },
    { key: 'payments', count: stats.attention.failedPayments, label: 'Pagos rechazados en 30 días', to: '/admin/payments' },
  ].filter((item) => item.count > 0);

  return (
    <div className="space-y-6 px-4 py-6 lg:px-8">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setConfirmRun(true)}
          disabled={running}
          className="min-h-[44px] rounded-lg border border-aurora-navy/15 bg-white px-4 text-sm font-semibold text-aurora-navy hover:bg-aurora-cream disabled:opacity-50"
        >
          {running ? 'Procesando...' : 'Ejecutar cobros ahora'}
        </button>
      </div>

      {billingResult && (
        <section aria-label="Resultado de los cobros" className="rounded-2xl border border-aurora-navy/10 bg-white p-5 shadow-aurora-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-medium text-aurora-navy">Resultado de los cobros</h2>
              <p className="mt-1 text-sm text-aurora-navy/70">
                {billingResult.renewed} renovados, {billingResult.scheduled} programados y {billingResult.skipped} omitidos.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBillingResult(null)}
              className="min-h-[44px] rounded-lg border border-aurora-navy/15 px-3 text-sm font-semibold text-aurora-navy hover:bg-aurora-cream"
            >
              Cerrar
            </button>
          </div>
          {billingResult.omitted.length > 0 && (
            <ul className="mt-3 space-y-2">
              {billingResult.omitted.map((item) => (
                <li key={item.idSubscription} className="rounded-xl bg-aurora-gold/10 px-4 py-2.5 text-sm text-aurora-navy">
                  <span className="font-semibold">Suscripción #{item.idSubscription}:</span> {item.reason}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section
        aria-label="Pendientes de atención"
        className={`rounded-2xl border p-5 shadow-aurora-sm ${
          attentionItems.length > 0 ? 'border-aurora-gold/50 bg-aurora-gold/10' : 'border-aurora-navy/10 bg-white'
        }`}
      >
        <h2 className="font-display text-lg font-medium text-aurora-navy">Pendientes de atención</h2>
        {attentionItems.length === 0 ? (
          <p className="mt-2 text-sm text-aurora-navy/60">Todo al día. No hay nada esperando tu revisión.</p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {attentionItems.map((item) => (
              <li key={item.key}>
                <Link
                  to={item.to}
                  className="flex min-h-[44px] items-center justify-between gap-3 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-aurora-navy shadow-aurora-sm hover:bg-aurora-cream"
                >
                  <span>{item.label}</span>
                  <span className="rounded-full bg-aurora-terracotta px-2.5 py-0.5 text-xs font-bold text-white">
                    {item.count}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi
          label="Clubes pendientes"
          value={stats.clubs.pending}
          hint="Esperan aprobación"
          highlight={stats.clubs.pending > 0}
        />
        <Kpi label="Clubes activos" value={stats.clubs.approved} hint={`${stats.clubs.total} en total`} />
        <Kpi label="Clientes" value={stats.customers} />
        <Kpi label="Emprendedores" value={stats.entrepreneurs} />
        <Kpi label="Suscripciones activas" value={stats.activeSubscriptions} />
        <Kpi label="Reseñas" value={stats.reviews} />
        <Kpi label="Ingresos procesados" value={money.format(stats.revenue.total)} />
        <Kpi label="Comisión de AuraBox" value={money.format(stats.revenue.commission)} />
        <Kpi
          label="Satisfacción post-entrega"
          value={stats.satisfaction.total > 0 ? `${stats.satisfaction.average} / 5` : 'Sin datos'}
          hint={stats.satisfaction.total > 0 ? `${stats.satisfaction.total} encuestas` : 'Todavía no hay encuestas'}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-aurora-navy/10 bg-white p-5 shadow-aurora-sm lg:col-span-2">
          <h2 className="font-display text-lg font-medium text-aurora-navy">Últimos 6 meses</h2>
          <div className="mt-1 flex items-center gap-4 text-xs text-aurora-navy/60">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-aurora-navy" />
              Ingresos
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-aurora-terracotta" />
              Comisión
            </span>
          </div>
          {maxValue > 0 ? (
            <>
              <div
                role="img"
                aria-label="Gráfico de barras con los ingresos y la comisión de los últimos 6 meses. Los valores están en la tabla de abajo."
                className="mt-6 flex gap-2"
              >
                {stats.monthly.map((item) => (
                  <div key={item.month} className="flex flex-1 flex-col items-center gap-2">
                    <div className="flex h-40 w-full items-end justify-center gap-1">
                      <div
                        className="w-1/3 rounded-t bg-aurora-navy"
                        style={{ height: `${barHeight(item.total, maxValue)}%` }}
                        title={money.format(item.total)}
                      />
                      <div
                        className="w-1/3 rounded-t bg-aurora-terracotta"
                        style={{ height: `${barHeight(item.commission, maxValue)}%` }}
                        title={money.format(item.commission)}
                      />
                    </div>
                    <span className="text-xs capitalize text-aurora-navy/60">{monthLabel(item.month)}</span>
                  </div>
                ))}
              </div>
              <table className="sr-only">
                <caption>Ingresos y comisión por mes</caption>
                <thead>
                  <tr>
                    <th scope="col">Mes</th>
                    <th scope="col">Ingresos</th>
                    <th scope="col">Comisión</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.monthly.map((item) => (
                    <tr key={item.month}>
                      <th scope="row">{monthLabel(item.month)}</th>
                      <td>{money.format(item.total)}</td>
                      <td>{money.format(item.commission)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <p className="py-12 text-center text-sm text-aurora-navy/55">Todavía no hay pagos registrados.</p>
          )}
        </section>

        <section className="rounded-2xl border border-aurora-navy/10 bg-white p-5 shadow-aurora-sm">
          <h2 className="font-display text-lg font-medium text-aurora-navy">Clubes por aprobar</h2>
          {stats.pendingClubs.length === 0 ? (
            <p className="py-10 text-center text-sm text-aurora-navy/55">No hay clubes pendientes.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {stats.pendingClubs.map((club) => (
                <li key={club.id} className="flex items-center justify-between gap-3 rounded-xl bg-aurora-cream px-4 py-3">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-aurora-navy">{club.name}</span>
                    <span className="block text-xs text-aurora-navy/50">
                      {new Date(club.creationDate).toLocaleDateString('es-AR')}
                    </span>
                  </span>
                  <Link
                    to="/admin/clubs?status=PENDIENTE_APROBACION"
                    className="flex min-h-[44px] items-center rounded-lg bg-aurora-terracotta px-3 text-xs font-semibold text-white hover:bg-aurora-terracottaDark"
                  >
                    Revisar
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {confirmRun && (
        <ConfirmDialog
          title="Ejecutar los cobros ahora"
          description="Se van a procesar todas las renovaciones vencidas y programar las próximas. Esta acción mueve dinero y queda registrada en la auditoría."
          confirmLabel="Ejecutar cobros"
          saving={running}
          onConfirm={runRenewals}
          onCancel={() => setConfirmRun(false)}
        />
      )}
    </div>
  );
};

export default AdminDashboardPage;