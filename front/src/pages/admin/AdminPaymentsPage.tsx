import React, { useCallback, useEffect, useMemo, useState } from 'react';
import api, { getResponseData } from '../../api/config';
import toast from 'react-hot-toast';
import { downloadCsv } from '../../utils/csv';
import ClubSearchSelect from '../../components/admin/ClubSearchSelect';

interface ClubOption {
  id: number;
  name: string;
}

interface CategoryOption {
  id: number;
  name: string;
}

const STATUS_FILTERS = ['Todos', 'Exitoso', 'Pendiente', 'Rechazado', 'Reembolsado'];

interface PaymentRow {
  id: number;
  paymentDate: string;
  paymentStatus: string;
  total: number;
  clubAmount: number;
  commission: number;
  club: string;
  customer: string | null;
  method: string | null;
  gatewayTransaction: string | null;
}

interface ClubSummary {
  idClub: number;
  club: string;
  count: number;
  total: number;
  clubAmount: number;
  commission: number;
}

interface PaymentsResponse {
  totals: { count: number; total: number; clubAmount: number; commission: number };
  perClub: ClubSummary[];
  payments: PaymentRow[];
  truncated: boolean;
}

const money = (value: number) => `$${value.toLocaleString('es-AR', { maximumFractionDigits: 2 })}`;
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });

const statusClass = (status: string) => {
  if (status === 'Exitoso') return 'bg-green-100 text-green-700';
  if (status === 'Pendiente') return 'bg-yellow-100 text-yellow-700';
  return 'bg-red-100 text-red-700';
};

const KpiCard: React.FC<{ label: string; value: string; hint?: string }> = ({ label, value, hint }) => (
  <div className="rounded-2xl border border-aurora-navy/5 bg-white p-5 shadow-sm">
    <p className="text-xs font-semibold uppercase tracking-wide text-aurora-navy/50">{label}</p>
    <p className="mt-2 font-display text-2xl font-medium text-aurora-navy">{value}</p>
    {hint && <p className="mt-1 text-xs text-aurora-navy/50">{hint}</p>}
  </div>
);

const AdminPaymentsPage: React.FC = () => {
  const [clubs, setClubs] = useState<ClubOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [clubId, setClubId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [month, setMonth] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [paymentSearch, setPaymentSearch] = useState('');
  const [clubSearch, setClubSearch] = useState('');
  const [detailClub, setDetailClub] = useState<ClubSummary | null>(null);
  const [detailData, setDetailData] = useState<PaymentsResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [data, setData] = useState<PaymentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    api
      .get('/admin/clubs')
      .then((response) => {
        const list: (ClubOption & { categories?: CategoryOption[] })[] = getResponseData(response) || [];
        setClubs(list.map((club) => ({ id: club.id, name: club.name })).sort((a, b) => a.name.localeCompare(b.name)));
        const map = new Map<number, string>();
        list.forEach((club) => (club.categories ?? []).forEach((item) => map.set(item.id, item.name)));
        setCategories(
          Array.from(map.entries())
            .map(([id, name]) => ({ id, name }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        );
      })
      .catch(() => {
        setClubs([]);
        setCategories([]);
      });
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (clubId) params.set('clubId', clubId);
      if (categoryId) params.set('categoryId', categoryId);
      if (month) params.set('month', month);
      const query = params.toString();
      const response = await api.get(`/admin/payments${query ? `?${query}` : ''}`);
      setData(getResponseData(response) as PaymentsResponse);
    } catch {
      setError('No se pudieron cargar los pagos.');
    } finally {
      setLoading(false);
    }
  }, [clubId, categoryId, month]);
  
  useEffect(() => {
    load();
  }, [load]);

  const clearFilters = () => {
    setClubId('');
    setCategoryId('');
    setMonth('');
    setStatusFilter('Todos');
    setPaymentSearch('');
    setClubSearch('');
  };

  const openDetail = async (club: ClubSummary) => {
    setDetailClub(club);
    setDetailData(null);
    setDetailLoading(true);
    try {
      const params = new URLSearchParams({ clubId: String(club.idClub) });
      if (month) params.set('month', month);
      const response = await api.get(`/admin/payments?${params.toString()}`);
      setDetailData(getResponseData(response) as PaymentsResponse);
    } catch {
      toast.error('No se pudo cargar el detalle del club.');
      setDetailClub(null);
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    if (!detailClub) return undefined;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDetailClub(null);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [detailClub]);

  const visibleClubRows = useMemo(() => {
    const term = clubSearch.trim().toLowerCase();
    if (!data) return [];
    return term ? data.perClub.filter((row) => row.club.toLowerCase().includes(term)) : data.perClub;
  }, [data, clubSearch]);

  const visiblePayments = useMemo(() => {
    if (!data) return [];
    const term = paymentSearch.trim().toLowerCase();
    return data.payments.filter((payment) => {
      if (statusFilter !== 'Todos' && payment.paymentStatus !== statusFilter) return false;
      if (!term) return true;
      return `${payment.club} ${payment.customer ?? ''} ${payment.method ?? ''} ${payment.gatewayTransaction ?? ''}`
        .toLowerCase()
        .includes(term);
    });
  }, [data, statusFilter, paymentSearch]);

  const loadMore = async () => {
    if (!data || loadingMore) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams();
      if (clubId) params.set('clubId', clubId);
      if (categoryId) params.set('categoryId', categoryId);
      if (month) params.set('month', month);
      params.set('offset', String(data.payments.length));
      const response = await api.get(`/admin/payments?${params.toString()}`);
      const next = getResponseData(response) as PaymentsResponse;
      setData((prev) =>
        prev ? { ...prev, payments: [...prev.payments, ...next.payments], truncated: next.truncated } : prev,
      );
    } catch {
      toast.error('No se pudieron cargar más pagos.');
    } finally {
      setLoadingMore(false);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams({ full: '1' });
      if (clubId) params.set('clubId', clubId);
      if (categoryId) params.set('categoryId', categoryId);
      if (month) params.set('month', month);
      const response = await api.get(`/admin/payments?${params.toString()}`);
      const full = getResponseData(response) as PaymentsResponse;
      downloadCsv(
        `pagos-aurabox${month ? `-${month}` : ''}.csv`,
        ['Fecha', 'Club', 'Cliente', 'Método', 'Estado', 'Total', 'Comisión', 'Para el club', 'Operación'],
        full.payments.map((payment) => [
          formatDate(payment.paymentDate),
          payment.club,
          payment.customer ?? '',
          payment.method ?? '',
          payment.paymentStatus,
          payment.total,
          payment.commission,
          payment.clubAmount,
          payment.gatewayTransaction ?? '',
        ]),
      );
      toast.success(`Se exportaron ${full.payments.length} pagos.`);
      if (full.truncated) toast('El archivo incluye los 5000 pagos más recientes. Acotá los filtros para ver el resto.');
    } catch {
      toast.error('No se pudo exportar el archivo.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 lg:px-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-medium text-aurora-navy">Pagos y comisiones</h1>
        <p className="text-sm text-aurora-navy/60">
          Pagos registrados en la plataforma. Los totales cuentan solo los pagos exitosos.
        </p>
      </div>

      <div className="mb-6 flex flex-wrap items-end gap-3 rounded-2xl border border-aurora-navy/5 bg-white p-4 shadow-sm">
        <ClubSearchSelect id="payments-club" label="Club" clubs={clubs} value={clubId} onChange={setClubId} className="w-full sm:w-72" />
        <div className="flex flex-col gap-1">
          <label htmlFor="payments-category" className="text-xs font-semibold text-aurora-navy/60">Categoría</label>
          <select
            id="payments-category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            className="min-h-[44px] rounded-lg border border-aurora-navy/20 bg-white px-3 text-sm text-aurora-navy focus:border-aurora-terracotta focus:ring-aurora-terracotta"
          >
            <option value="">Todas</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="payments-month" className="text-xs font-semibold text-aurora-navy/60">Mes</label>
          <input
            id="payments-month"
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            className="min-h-[44px] rounded-lg border border-aurora-navy/20 bg-white px-3 text-sm text-aurora-navy focus:border-aurora-terracotta focus:ring-aurora-terracotta"
          />
        </div>
        {(clubId || categoryId || month) && (
          <button
            type="button"
            onClick={clearFilters}
            className="min-h-[44px] rounded-lg border border-aurora-navy/20 px-4 text-sm font-semibold text-aurora-navy/70 hover:bg-aurora-cream"
          >
            Limpiar filtros
          </button>
        )}
        <button
          type="button"
          onClick={exportCsv}
          disabled={exporting || loading || !data || data.payments.length === 0}
          className="ml-auto min-h-[44px] rounded-lg bg-aurora-navy px-4 text-sm font-semibold text-white hover:bg-aurora-navyDark disabled:opacity-50"
        >
          {exporting ? 'Exportando...' : 'Exportar CSV'}
        </button>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-b-2 border-aurora-terracottaDark" />
          <p className="text-aurora-navy/70">Cargando pagos...</p>
        </div>
      ) : (
        data && (
          <>
            <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard label="Total cobrado" value={money(data.totals.total)} hint={`${data.totals.count} pagos exitosos`} />
              <KpiCard label="Comisión AuraBox" value={money(data.totals.commission)} />
              <KpiCard label="Corresponde a clubes" value={money(data.totals.clubAmount)} />
              <KpiCard
                label="Ticket promedio"
                value={money(data.totals.count > 0 ? data.totals.total / data.totals.count : 0)}
              />
            </div>

            <section className="mb-8">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-medium text-aurora-navy">Por club</h2>
                  <p className="text-xs text-aurora-navy/55">Tocá “Ver detalle” para ver los pagos de un club sin perder tus filtros.</p>
                </div>
                <input
                  type="search"
                  aria-label="Buscar club en la tabla"
                  value={clubSearch}
                  onChange={(event) => setClubSearch(event.target.value)}
                  placeholder="Buscar club en la tabla"
                  className="min-h-[44px] w-full rounded-lg border border-aurora-navy/20 bg-white px-3 text-sm text-aurora-navy focus:border-aurora-terracotta focus:ring-aurora-terracotta sm:w-64"
                />
              </div>
              {visibleClubRows.length === 0 ? (
                <div className="rounded-2xl bg-white py-10 text-center text-sm text-aurora-navy/60 shadow-sm">
                  {clubSearch ? 'Ningún club coincide con la búsqueda.' : 'No hay pagos exitosos para estos filtros.'}
                </div>
              ) : (
                <div className="max-h-[28rem] overflow-auto rounded-2xl border border-aurora-navy/5 bg-white shadow-sm">
                  <table className="min-w-full text-sm">
                    <thead className="sticky top-0 bg-aurora-cream text-left text-xs uppercase tracking-wide text-aurora-navy/60">
                      <tr>
                        <th className="px-4 py-3">Club</th>
                        <th className="px-4 py-3 text-right">Pagos</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-4 py-3 text-right">Comisión</th>
                        <th className="px-4 py-3 text-right">Para el club</th>
                        <th className="px-4 py-3 text-right">
                          <span className="sr-only">Acciones</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-aurora-navy/5">
                      {visibleClubRows.map((row) => (
                        <tr key={row.idClub} className="hover:bg-aurora-cream/40">
                          <td className="px-4 py-3 font-semibold text-aurora-navy">{row.club}</td>
                          <td className="px-4 py-3 text-right text-aurora-navy/70">{row.count}</td>
                          <td className="px-4 py-3 text-right text-aurora-navy">{money(row.total)}</td>
                          <td className="px-4 py-3 text-right text-aurora-navy">{money(row.commission)}</td>
                          <td className="px-4 py-3 text-right font-semibold text-aurora-navy">{money(row.clubAmount)}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => openDetail(row)}
                              className="whitespace-nowrap rounded-lg border border-aurora-navy/15 px-3 py-1.5 text-xs font-semibold text-aurora-navy hover:bg-aurora-cream"
                            >
                              Ver detalle
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <h2 className="font-display text-lg font-medium text-aurora-navy">Detalle de pagos</h2>
                <input
                  type="search"
                  aria-label="Buscar en los pagos"
                  value={paymentSearch}
                  onChange={(event) => setPaymentSearch(event.target.value)}
                  placeholder="Buscar por club, cliente u operación"
                  className="min-h-[44px] w-full rounded-lg border border-aurora-navy/20 bg-white px-3 text-sm text-aurora-navy focus:border-aurora-terracotta focus:ring-aurora-terracotta sm:w-72"
                />
              </div>
              <div role="group" aria-label="Filtrar por estado" className="mb-3 flex flex-wrap gap-2">
                {STATUS_FILTERS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={statusFilter === item}
                    onClick={() => setStatusFilter(item)}
                    className={`min-h-[36px] rounded-full px-4 text-xs font-semibold transition-colors ${
                      statusFilter === item ? 'bg-aurora-terracotta text-white' : 'bg-white text-aurora-navy/70 ring-1 ring-aurora-navy/10 hover:text-aurora-navy'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
              {visiblePayments.length === 0 ? (
                <div className="rounded-2xl bg-white py-10 text-center text-sm text-aurora-navy/60 shadow-sm">
                  No hay pagos para estos filtros.
                </div>
              ) : (
                <>
                  <div className="max-h-[36rem] overflow-auto rounded-2xl border border-aurora-navy/5 bg-white shadow-sm">
                    <table className="min-w-full text-sm">
                      <thead className="sticky top-0 bg-aurora-cream text-left text-xs uppercase tracking-wide text-aurora-navy/60">
                        <tr>
                          <th className="px-4 py-3">Fecha</th>
                          <th className="px-4 py-3">Club y cliente</th>
                          <th className="px-4 py-3">Método</th>
                          <th className="px-4 py-3">Estado</th>
                          <th className="px-4 py-3 text-right">Total</th>
                          <th className="px-4 py-3 text-right">Comisión</th>
                          <th className="px-4 py-3 text-right">Para el club</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-aurora-navy/5">
                        {visiblePayments.map((payment) => (
                          <tr key={payment.id} className="hover:bg-aurora-cream/40">
                            <td className="whitespace-nowrap px-4 py-3 text-aurora-navy/70">{formatDate(payment.paymentDate)}</td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-aurora-navy">{payment.club}</p>
                              <p className="text-xs text-aurora-navy/55">{payment.customer || 'Cliente eliminado'}</p>
                              {payment.gatewayTransaction && (
                                <p className="font-mono text-[11px] text-aurora-navy/40">Op. {payment.gatewayTransaction}</p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-aurora-navy/70">{payment.method || '—'}</td>
                            <td className="px-4 py-3">
                              <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${statusClass(payment.paymentStatus)}`}>
                                {payment.paymentStatus}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right text-aurora-navy">{money(payment.total)}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-right text-aurora-navy/70">{money(payment.commission)}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-aurora-navy">{money(payment.clubAmount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-xs text-aurora-navy/50">
                    Mostrando {visiblePayments.length} de {data.payments.length} pagos cargados.
                  </p>
                  {data.truncated && (
                    <div className="mt-4 text-center">
                      <button
                        type="button"
                        onClick={loadMore}
                        disabled={loadingMore}
                        className="min-h-[44px] rounded-lg border border-aurora-navy/15 bg-white px-5 text-sm font-semibold text-aurora-navy hover:bg-aurora-cream disabled:opacity-50"
                      >
                        {loadingMore ? 'Cargando...' : 'Ver más pagos'}
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>          
            </>
        )
      )}
      {detailClub && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-aurora-navyDark/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDetailClub(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Pagos de ${detailClub.club}`}
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-aurora-lg"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-medium text-aurora-navy">{detailClub.club}</h2>
                <p className="text-xs text-aurora-navy/55">{month ? `Pagos de ${month}` : 'Todos los pagos'}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailClub(null)}
                aria-label="Cerrar"
                className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-aurora-navy/60 hover:bg-aurora-cream"
              >
                ✕
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <KpiCard label="Cobrado" value={money(detailClub.total)} hint={`${detailClub.count} pagos`} />
              <KpiCard label="Comisión" value={money(detailClub.commission)} />
              <KpiCard label="Para el club" value={money(detailClub.clubAmount)} />
              <KpiCard label="Ticket promedio" value={money(detailClub.count > 0 ? detailClub.total / detailClub.count : 0)} />
            </div>
            {detailLoading && <p className="py-10 text-center text-sm text-aurora-navy/55">Cargando pagos...</p>}
            {!detailLoading && detailData && detailData.payments.length === 0 && (
              <p className="py-10 text-center text-sm text-aurora-navy/55">Este club no tiene pagos en este período.</p>
            )}
            {!detailLoading && detailData && detailData.payments.length > 0 && (
              <ul className="mt-4 divide-y divide-aurora-navy/10 rounded-2xl border border-aurora-navy/10">
                {detailData.payments.map((payment) => (
                  <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-aurora-navy">{payment.customer || 'Cliente eliminado'}</p>
                      <p className="text-xs text-aurora-navy/55">
                        {formatDate(payment.paymentDate)} · {payment.method || 'Sin método'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusClass(payment.paymentStatus)}`}>
                        {payment.paymentStatus}
                      </span>
                      <div className="text-right">
                        <p className="font-semibold text-aurora-navy">{money(payment.total)}</p>
                        <p className="text-xs text-aurora-navy/50">Club {money(payment.clubAmount)}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {!detailLoading && detailData?.truncated && (
              <p className="mt-3 text-center text-xs text-aurora-navy/50">Se muestran los pagos más recientes.</p>
            )}
          </div>
        </div>
      )}      
    </div>
  );
};

export default AdminPaymentsPage;