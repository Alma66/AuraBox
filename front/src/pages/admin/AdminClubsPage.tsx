import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { getResponseData } from '../../api/config';
import ConfirmDialog from '../../components/admin/ConfirmDialog';

type ClubStatus = 'PENDIENTE_APROBACION' | 'APROBADO' | 'SUSPENDIDO' | 'INACTIVO';

interface AdminClub {
  id: number;
  name: string;
  logoUrl: string;
  shortDescription: string;
  contactEmail: string;
  clubStatus: ClubStatus;
  creationDate: string;
  averageRating: number | null;
  totalReviews: number;
  categories?: { id: number; name: string }[];
  owner: { id: number; firstName: string; lastName: string; email: string } | null;
}

interface HistoryEntry {
  id: number;
  previousStatus: ClubStatus;
  newStatus: ClubStatus;
  changeReason: string | null;
  changeDate: string;
  admin: string | null;
}

interface StatusAction {
  label: string;
  status: ClubStatus;
  needsReason: boolean;
  danger: boolean;
}

const STATUS_LABEL: Record<ClubStatus, string> = {
  PENDIENTE_APROBACION: 'Pendiente',
  APROBADO: 'Aprobado',
  SUSPENDIDO: 'Suspendido',
  INACTIVO: 'Inactivo',
};

const STATUS_STYLE: Record<ClubStatus, string> = {
  PENDIENTE_APROBACION: 'bg-aurora-gold/20 text-aurora-navy',
  APROBADO: 'bg-green-100 text-green-700',
  SUSPENDIDO: 'bg-red-100 text-red-700',
  INACTIVO: 'bg-aurora-navy/10 text-aurora-navy/70',
};

const ACTIONS: Record<ClubStatus, StatusAction[]> = {
  PENDIENTE_APROBACION: [
    { label: 'Aprobar', status: 'APROBADO', needsReason: false, danger: false },
    { label: 'Rechazar', status: 'INACTIVO', needsReason: true, danger: true },
  ],
  APROBADO: [{ label: 'Suspender', status: 'SUSPENDIDO', needsReason: true, danger: true }],
  SUSPENDIDO: [{ label: 'Reactivar', status: 'APROBADO', needsReason: false, danger: false }],
  INACTIVO: [{ label: 'Reactivar', status: 'APROBADO', needsReason: false, danger: false }],
};

const FILTERS: { id: '' | ClubStatus; label: string }[] = [
  { id: '', label: 'Todos' },
  { id: 'PENDIENTE_APROBACION', label: 'Pendientes' },
  { id: 'APROBADO', label: 'Aprobados' },
  { id: 'SUSPENDIDO', label: 'Suspendidos' },
  { id: 'INACTIVO', label: 'Inactivos' },
];

const formatDate = (value: string) => new Date(value).toLocaleDateString('es-AR');
const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });

const AdminClubsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawStatus = searchParams.get('status') ?? '';
  const status: '' | ClubStatus = FILTERS.some((item) => item.id === rawStatus) ? (rawStatus as '' | ClubStatus) : '';
  const [clubs, setClubs] = useState<AdminClub[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState<{ club: AdminClub; action: StatusAction } | null>(null);
  const [saving, setSaving] = useState(false);
  const [historyClub, setHistoryClub] = useState<AdminClub | null>(null);
  const [history, setHistory] = useState<HistoryEntry[] | null>(null);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name' | 'rating'>('newest');
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const res = await api.get('/admin/clubs');
      setClubs(getResponseData(res) || []);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!historyClub) return undefined;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setHistoryClub(null);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [historyClub]);

  const counts = useMemo(() => {
    const result: Record<string, number> = { '': clubs.length };
    clubs.forEach((club) => {
      result[club.clubStatus] = (result[club.clubStatus] ?? 0) + 1;
    });
    return result;
  }, [clubs]);

  const normalizeName = (value: string) =>
    value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

  const allCategories = useMemo(() => {
    const map = new Map<number, string>();
    clubs.forEach((club) => (club.categories ?? []).forEach((item) => map.set(item.id, item.name)));
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [clubs]);

  const duplicateIds = useMemo(() => {
    const groups = new Map<string, number[]>();
    clubs.forEach((club) => {
      const key = normalizeName(club.name);
      if (!key) return;
      groups.set(key, [...(groups.get(key) ?? []), club.id]);
    });
    const ids = new Set<number>();
    groups.forEach((list) => {
      if (list.length > 1) list.forEach((id) => ids.add(id));
    });
    return ids;
  }, [clubs]);

  const hasExtraFilters = !!categoryFilter || !!fromDate || !!toDate || onlyDuplicates || sortBy !== 'newest' || !!search;

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('');
    setFromDate('');
    setToDate('');
    setSortBy('newest');
    setOnlyDuplicates(false);
  };

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = clubs.filter((club) => {
      if (status && club.clubStatus !== status) return false;
      if (categoryFilter && !(club.categories ?? []).some((item) => String(item.id) === categoryFilter)) return false;
      const created = new Date(club.creationDate);
      if (fromDate && created < new Date(`${fromDate}T00:00:00`)) return false;
      if (toDate && created > new Date(`${toDate}T23:59:59`)) return false;
      if (onlyDuplicates && !duplicateIds.has(club.id)) return false;
      if (!term) return true;
      const owner = club.owner ? `${club.owner.firstName} ${club.owner.lastName} ${club.owner.email}` : '';
      return `${club.name} ${owner}`.toLowerCase().includes(term);
    });
    const sorted = [...list];
    if (sortBy === 'newest') sorted.sort((a, b) => new Date(b.creationDate).getTime() - new Date(a.creationDate).getTime());
    if (sortBy === 'oldest') sorted.sort((a, b) => new Date(a.creationDate).getTime() - new Date(b.creationDate).getTime());
    if (sortBy === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'rating') sorted.sort((a, b) => (b.averageRating ?? -1) - (a.averageRating ?? -1));
    return sorted;
  }, [clubs, status, search, categoryFilter, fromDate, toDate, sortBy, onlyDuplicates, duplicateIds]);


  const confirmAction = async (reason: string) => {
    if (!dialog) return;
    setSaving(true);
    try {
      await api.patch(`/admin/clubs/${dialog.club.id}/status`, {
        status: dialog.action.status,
        reason: reason || undefined,
      });
      toast.success(`Club ${STATUS_LABEL[dialog.action.status].toLowerCase()}.`);
      setDialog(null);
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'No se pudo cambiar el estado del club.');
    } finally {
      setSaving(false);
    }
  };

  const openHistory = async (club: AdminClub) => {
    setHistoryClub(club);
    setHistory(null);
    try {
      const res = await api.get(`/admin/clubs/${club.id}/status-history`);
      setHistory(getResponseData(res) || []);
    } catch {
      setHistory([]);
      toast.error('No se pudo cargar el historial.');
    }
  };

  return (
    <div className="space-y-5 px-4 py-6 lg:px-8">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-full overflow-x-auto">
          <div role="group" aria-label="Filtrar por estado" className="inline-flex gap-2">
            {FILTERS.map((item) => (
              <button
                key={item.id || 'all'}
                type="button"
                aria-pressed={status === item.id}
                onClick={() => setSearchParams(item.id ? { status: item.id } : {}, { replace: true })}
                className={`min-h-[44px] whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors ${
                  status === item.id ? 'bg-aurora-terracotta text-white' : 'bg-white text-aurora-navy/70 hover:text-aurora-navy'
                }`}
              >
                {item.label} ({counts[item.id] ?? 0})
              </button>
            ))}
          </div>
        </div>
        <div className="lg:w-80">
          <label htmlFor="club-search" className="sr-only">
            Buscar por club o emprendedor
          </label>
          <input
            id="club-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por club o emprendedor"
            className="min-h-[44px] w-full rounded-lg border border-aurora-navy/15 bg-white px-3 text-sm text-aurora-navy focus:outline-none focus:ring-2 focus:ring-aurora-terracotta/40"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-aurora-navy/10 bg-white p-4 shadow-aurora-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block text-xs font-semibold text-aurora-navy/60">
            Categoría
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-aurora-navy/15 bg-white px-3 text-sm font-normal text-aurora-navy"
            >
              <option value="">Todas</option>
              {allCategories.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-aurora-navy/60">
            Alta desde
            <input
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-aurora-navy/15 bg-white px-3 text-sm font-normal text-aurora-navy"
            />
          </label>
          <label className="block text-xs font-semibold text-aurora-navy/60">
            Alta hasta
            <input
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-aurora-navy/15 bg-white px-3 text-sm font-normal text-aurora-navy"
            />
          </label>
          <label className="block text-xs font-semibold text-aurora-navy/60">
            Ordenar por
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as typeof sortBy)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-aurora-navy/15 bg-white px-3 text-sm font-normal text-aurora-navy"
            >
              <option value="newest">Más nuevos primero</option>
              <option value="oldest">Más antiguos primero</option>
              <option value="name">Nombre (A-Z)</option>
              <option value="rating">Mejor valorados</option>
            </select>
          </label>
          <label className="flex min-h-[44px] items-center gap-2 self-end text-sm text-aurora-navy">
            <input
              type="checkbox"
              checked={onlyDuplicates}
              onChange={(event) => setOnlyDuplicates(event.target.checked)}
              className="h-4 w-4 rounded border-aurora-navy/30 text-aurora-terracotta focus:ring-aurora-terracotta"
            />
            Solo posibles duplicados ({duplicateIds.size})
          </label>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-aurora-navy/55">
          <span aria-live="polite">{visible.length} de {clubs.length} clubes</span>
          {hasExtraFilters && (
            <button type="button" onClick={clearFilters} className="font-semibold text-aurora-terracotta hover:underline">
              Limpiar filtros
            </button>
          )}
        </div>
      </div>
      
      {loading && clubs.length === 0 && (
        <div className="animate-pulse space-y-3" aria-busy="true">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-28 rounded-2xl bg-aurora-navy/10" />
          ))}
        </div>
      )}

      {!loading && failed && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <p>No se pudieron cargar los clubes.</p>
          <button
            type="button"
            onClick={load}
            className="mt-3 min-h-[44px] rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
          >
            Reintentar
          </button>
        </div>
      )}

      {!loading && !failed && visible.length === 0 && (
        <div className="rounded-2xl border border-aurora-navy/10 bg-white px-6 py-16 text-center text-sm text-aurora-navy/55">
          No hay clubes que coincidan con estos filtros.
        </div>
      )}

      {!failed && visible.length > 0 && (
        <ul className={`space-y-3 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {visible.map((club) => (
            <li key={club.id} className="rounded-2xl border border-aurora-navy/10 bg-white p-4 shadow-aurora-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-aurora-terracotta font-bold text-white">
                    {club.logoUrl ? (
                      <img src={club.logoUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      club.name[0]?.toUpperCase()
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold text-aurora-navy">{club.name}</p>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[club.clubStatus]}`}>
                        {STATUS_LABEL[club.clubStatus]}
                      </span>
                    </div>
                    {(club.categories ?? []).length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {(club.categories ?? []).map((item) => (
                          <span key={item.id} className="rounded-full bg-aurora-cream px-2 py-0.5 text-xs font-medium text-aurora-navy/70">
                            {item.name}
                          </span>
                        ))}
                      </div>
                    )}
                    {duplicateIds.has(club.id) && (
                      <p className="mt-1 text-xs font-semibold text-orange-600">Posible duplicado: hay otro club con un nombre igual o muy parecido.</p>
                    )}
                    <p className="mt-1 line-clamp-2 text-sm text-aurora-navy/60">{club.shortDescription}</p>                    <p className="mt-2 text-xs text-aurora-navy/50">
                      {club.owner ? `${club.owner.firstName} ${club.owner.lastName} · ${club.owner.email}` : 'Sin emprendedor asociado'}
                    </p>
                    <p className="text-xs text-aurora-navy/50">
                      Alta {formatDate(club.creationDate)}
                      {club.averageRating !== null && ` · ${club.averageRating.toFixed(1)} (${club.totalReviews} reseñas)`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 sm:justify-end">
                  {ACTIONS[club.clubStatus].map((action) => (
                    <button
                      key={action.label}
                      type="button"
                      onClick={() => setDialog({ club, action })}
                      className={`min-h-[44px] rounded-lg px-4 text-sm font-semibold text-white transition-colors ${
                        action.danger ? 'bg-red-600 hover:bg-red-700' : 'bg-aurora-terracotta hover:bg-aurora-terracottaDark'
                      }`}
                    >
                      {action.label}
                    </button>
                  ))}
                  {club.clubStatus === 'PENDIENTE_APROBACION' && (
                    <Link
                      to="/admin/licenses"
                      className="flex min-h-[44px] items-center rounded-lg border border-aurora-navy/15 bg-white px-4 text-sm font-semibold text-aurora-navy hover:bg-aurora-cream"
                    >
                      Ver matrículas
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => openHistory(club)}
                    className="min-h-[44px] rounded-lg border border-aurora-navy/15 bg-white px-4 text-sm font-semibold text-aurora-navy hover:bg-aurora-cream"
                  >
                    Historial
                  </button>
                  <Link
                    to={`/club/${club.id}`}
                    className="flex min-h-[44px] items-center rounded-lg border border-aurora-navy/15 bg-white px-4 text-sm font-semibold text-aurora-navy hover:bg-aurora-cream"
                  >
                    Ver ficha
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {dialog && (
        <ConfirmDialog
          title={`${dialog.action.label} ${dialog.club.name}`}
          description={`El estado pasará de ${STATUS_LABEL[dialog.club.clubStatus]} a ${STATUS_LABEL[dialog.action.status]}.`}
          confirmLabel={dialog.action.label}
          danger={dialog.action.danger}
          requireReason={dialog.action.needsReason}
          saving={saving}
          onConfirm={confirmAction}
          onCancel={() => setDialog(null)}
        />
      )}

      {historyClub && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-aurora-navyDark/50 px-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setHistoryClub(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Historial de estados"
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-aurora"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-xl font-medium text-aurora-navy">Historial de {historyClub.name}</h2>
              <button
                type="button"
                onClick={() => setHistoryClub(null)}
                aria-label="Cerrar"
                className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-aurora-navy/60 hover:bg-aurora-cream"
              >
                ✕
              </button>
            </div>
            {history === null && <p className="py-8 text-center text-sm text-aurora-navy/55">Cargando...</p>}
            {history !== null && history.length === 0 && (
              <p className="py-8 text-center text-sm text-aurora-navy/55">Este club todavía no tiene cambios de estado.</p>
            )}
            {history !== null && history.length > 0 && (
              <ul className="mt-4 space-y-3">
                {history.map((entry) => (
                  <li key={entry.id} className="rounded-xl bg-aurora-cream p-4">
                    <p className="text-sm font-semibold text-aurora-navy">
                      {STATUS_LABEL[entry.previousStatus]} → {STATUS_LABEL[entry.newStatus]}
                    </p>
                    <p className="text-xs text-aurora-navy/50">
                      {formatDateTime(entry.changeDate)}
                      {entry.admin && ` · ${entry.admin}`}
                    </p>
                    {entry.changeReason && <p className="mt-2 text-sm text-aurora-navy/70">{entry.changeReason}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminClubsPage;