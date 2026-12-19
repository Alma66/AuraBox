import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { getResponseData } from '../../api/config';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import ClubSearchSelect from '../../components/admin/ClubSearchSelect';

interface AdminReview {
  id: number;
  rating: number;
  title: string | null;
  comment: string | null;
  reviewDate: string;
  isHidden: boolean;
  hiddenReason: string | null;
  mediaCount: number;
  customer: string | null;
  club: string | null;
}

interface DialogState {
  kind: 'hide' | 'delete';
  review: AdminReview;
}

const PAGE_SIZE = 50;

const FILTERS = [
  { id: '', label: 'Todas' },
  { id: 'hidden', label: 'Ocultas' },
];

const stars = (rating: number) => '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating));

const errorMessage = (err: unknown, fallback: string) => {
  const message = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  if (Array.isArray(message)) return message.join('. ');
  return message || fallback;
};

const AdminReviewsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = searchParams.get('filter') === 'hidden' ? 'hidden' : '';
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [clubOptions, setClubOptions] = useState<{ id: number; name: string }[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<{ id: number; name: string }[]>([]);
  const [clubFilter, setClubFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [onlyMedia, setOnlyMedia] = useState(false);
  const requestId = useRef(0);

    useEffect(() => {
    api
      .get('/admin/clubs')
      .then((res) => {
        const list: { id: number; name: string; categories?: { id: number; name: string }[] }[] = getResponseData(res) || [];
        setClubOptions(list.map((club) => ({ id: club.id, name: club.name })).sort((a, b) => a.name.localeCompare(b.name)));
        const map = new Map<number, string>();
        list.forEach((club) => (club.categories ?? []).forEach((item) => map.set(item.id, item.name)));
        setCategoryOptions(
          Array.from(map.entries())
            .map(([id, name]) => ({ id, name }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        );
      })
      .catch(() => {
        setClubOptions([]);
        setCategoryOptions([]);
      });
  }, []);

  const extraParams = useCallback(
    () => ({
      ...(clubFilter ? { clubId: clubFilter } : {}),
      ...(categoryFilter ? { categoryId: categoryFilter } : {}),
      ...(ratingFilter ? { rating: ratingFilter } : {}),
      ...(fromDate ? { from: fromDate } : {}),
      ...(toDate ? { to: toDate } : {}),
      ...(onlyMedia ? { media: '1' } : {}),
    }),
    [clubFilter, categoryFilter, ratingFilter, fromDate, toDate, onlyMedia],
  );

  const hasFilters = !!(clubFilter || categoryFilter || ratingFilter || fromDate || toDate || onlyMedia || search);

  const clearFilters = () => {
    setClubFilter('');
    setCategoryFilter('');
    setRatingFilter('');
    setFromDate('');
    setToDate('');
    setOnlyMedia(false);
    setSearch('');
    setQuery('');
  };

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    const current = ++requestId.current;
    setLoading(true);
    setFailed(false);
    try {
      const res = await api.get('/admin/reviews', {
        params: { ...(filter ? { filter } : {}), ...(query ? { search: query } : {}), ...extraParams() },
      });
      if (current !== requestId.current) return;
      const list: AdminReview[] = getResponseData(res) || [];
      setReviews(list);
      setHasMore(list.length >= PAGE_SIZE);
    } catch {
      if (current !== requestId.current) return;
      setFailed(true);
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [filter, query, extraParams]);

  useEffect(() => {
    load();
  }, [load]);

  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await api.get('/admin/reviews', {
        params: {
          ...(filter ? { filter } : {}),
          ...(query ? { search: query } : {}),
          ...extraParams(),
          offset: reviews.length,
        },
      });
      const list: AdminReview[] = getResponseData(res) || [];
      setReviews((prev) => [...prev, ...list.filter((item) => !prev.some((current) => current.id === item.id))]);
      setHasMore(list.length >= PAGE_SIZE);
    } catch (err) {
      toast.error(errorMessage(err, 'No se pudieron cargar más reseñas.'));
    } finally {
      setLoadingMore(false);
    }
  };

  const showAgain = async (review: AdminReview) => {
    if (busyId !== null) return;
    setBusyId(review.id);
    try {
      await api.patch(`/admin/reviews/${review.id}/visibility`, { isHidden: false });
      toast.success('La reseña vuelve a ser visible.');
      await load();
    } catch (err) {
      toast.error(errorMessage(err, 'No se pudo mostrar la reseña.'));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDialog = async (reason: string) => {
    if (!dialog) return;
    setSaving(true);
    try {
      if (dialog.kind === 'hide') {
        await api.patch(`/admin/reviews/${dialog.review.id}/visibility`, { isHidden: true, reason });
        toast.success('Reseña oculta.');
      } else {
        await api.delete(`/reviews/${dialog.review.id}`);
        toast.success('Reseña eliminada.');
      }
      setDialog(null);
      await load();
    } catch (err) {
      toast.error(errorMessage(err, 'No se pudo completar la acción.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 px-4 py-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="group" aria-label="Filtrar reseñas" className="inline-flex gap-2">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              onClick={() => setSearchParams(item.id ? { filter: item.id } : {}, { replace: true })}
              className={`min-h-[44px] rounded-full px-4 text-sm font-semibold transition-colors ${
                filter === item.id ? 'bg-aurora-terracotta text-white' : 'bg-white text-aurora-navy/70 hover:text-aurora-navy'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="sm:w-80">
          <label htmlFor="review-search" className="sr-only">
            Buscar por texto, cliente o club
          </label>
          <input
            id="review-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por texto, cliente o club"
            className="min-h-[44px] w-full rounded-xl border border-aurora-navy/15 bg-white px-4 text-sm text-aurora-navy focus:border-aurora-terracotta focus:ring-aurora-terracotta"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-aurora-navy/10 bg-white p-4 shadow-aurora-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <ClubSearchSelect id="review-club" label="Club" clubs={clubOptions} value={clubFilter} onChange={setClubFilter} />
          <label className="block text-xs font-semibold text-aurora-navy/60">
            Categoría del club
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-aurora-navy/15 bg-white px-3 text-sm font-normal text-aurora-navy"
            >
              <option value="">Todas</option>
              {categoryOptions.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-aurora-navy/60">
            Puntaje
            <select
              value={ratingFilter}
              onChange={(event) => setRatingFilter(event.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-aurora-navy/15 bg-white px-3 text-sm font-normal text-aurora-navy"
            >
              <option value="">Todos</option>
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>{value} {value === 1 ? 'estrella' : 'estrellas'}</option>
              ))}
            </select>
          </label>
          <label className="flex min-h-[44px] items-center gap-2 self-end text-sm text-aurora-navy">
            <input
              type="checkbox"
              checked={onlyMedia}
              onChange={(event) => setOnlyMedia(event.target.checked)}
              className="h-4 w-4 rounded border-aurora-navy/30 text-aurora-terracotta focus:ring-aurora-terracotta"
            />
            Solo con fotos o videos
          </label>
          <label className="block text-xs font-semibold text-aurora-navy/60">
            Desde
            <input
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-aurora-navy/15 bg-white px-3 text-sm font-normal text-aurora-navy"
            />
          </label>
          <label className="block text-xs font-semibold text-aurora-navy/60">
            Hasta
            <input
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-aurora-navy/15 bg-white px-3 text-sm font-normal text-aurora-navy"
            />
          </label>
        </div>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className="mt-3 text-sm font-semibold text-aurora-terracotta hover:underline">
            Limpiar filtros
          </button>
        )}
      </div>

      {!failed && !loading && reviews.length > 0 && (
        <p className="text-xs text-aurora-navy/50" aria-live="polite">
          Mostrando {reviews.length} reseña{reviews.length === 1 ? '' : 's'}
        </p>
      )}

      {loading && reviews.length === 0 && (
        <div className="animate-pulse space-y-3" aria-busy="true">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-28 rounded-2xl bg-aurora-navy/10" />
          ))}
        </div>
      )}

      {failed && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <p>No se pudieron cargar las reseñas.</p>
          <button
            type="button"
            onClick={load}
            className="mt-3 min-h-[44px] rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
          >
            Reintentar
          </button>
        </div>
      )}

      {!failed && !loading && reviews.length === 0 && (
        <div className="rounded-2xl border border-aurora-navy/10 bg-white px-6 py-16 text-center text-sm text-aurora-navy/55">
          {hasFilters
            ? 'Ninguna reseña coincide con los filtros.'
            : filter
              ? 'No hay reseñas ocultas.'
              : 'Todavía no hay reseñas.'}
        </div>
      )}

      {!failed && reviews.length > 0 && (
        <ul className={`space-y-3 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {reviews.map((review) => (
            <li key={review.id} className="rounded-2xl border border-aurora-navy/10 bg-white p-4 shadow-aurora-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span role="img" aria-label={`${review.rating} de 5 estrellas`} className="text-aurora-gold">
                      {stars(review.rating)}
                    </span>
                    {review.isHidden && (
                      <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">Oculta</span>
                    )}
                    {review.mediaCount > 0 && (
                      <span className="rounded-full bg-aurora-navy/10 px-2.5 py-0.5 text-xs font-semibold text-aurora-navy/70">
                        {review.mediaCount} archivo{review.mediaCount > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  {review.title && <p className="mt-1 break-words font-semibold text-aurora-navy">{review.title}</p>}
                  {review.comment && (
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-aurora-navy/70">{review.comment}</p>
                  )}
                  <p className="mt-2 text-xs text-aurora-navy/50">
                    {review.customer ?? 'Cliente eliminado'} · {review.club ?? 'Club eliminado'} ·{' '}
                    {new Date(review.reviewDate).toLocaleDateString('es-AR')}
                  </p>
                  {review.isHidden && review.hiddenReason && (
                    <p className="mt-1 text-xs text-red-700">Motivo: {review.hiddenReason}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 sm:justify-end">
                  {review.isHidden ? (
                    <button
                      type="button"
                      onClick={() => showAgain(review)}
                      disabled={busyId !== null}
                      className="min-h-[44px] rounded-lg bg-aurora-terracotta px-4 text-sm font-semibold text-white hover:bg-aurora-terracottaDark disabled:opacity-50"
                    >
                      {busyId === review.id ? 'Guardando...' : 'Volver a mostrar'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDialog({ kind: 'hide', review })}
                      className="min-h-[44px] rounded-lg border border-aurora-navy/15 bg-white px-4 text-sm font-semibold text-aurora-navy hover:bg-aurora-cream"
                    >
                      Ocultar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDialog({ kind: 'delete', review })}
                    className="min-h-[44px] rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!failed && !loading && hasMore && (
        <div className="text-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
            className="min-h-[44px] rounded-lg border border-aurora-navy/15 bg-white px-5 text-sm font-semibold text-aurora-navy hover:bg-aurora-cream disabled:opacity-50"
          >
            {loadingMore ? 'Cargando...' : 'Ver más reseñas'}
          </button>
        </div>
      )}

      {dialog && (
        <ConfirmDialog
          title={dialog.kind === 'hide' ? 'Ocultar reseña' : 'Eliminar reseña'}
          description={
            dialog.kind === 'hide'
              ? 'La reseña deja de mostrarse en la ficha del club. Podés volver a mostrarla después.'
              : 'Se borra la reseña y sus archivos. Esta acción no se puede deshacer.'
          }
          confirmLabel={dialog.kind === 'hide' ? 'Ocultar' : 'Eliminar'}
          danger={dialog.kind === 'delete'}
          requireReason={dialog.kind === 'hide'}
          saving={saving}
          onConfirm={confirmDialog}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
};

export default AdminReviewsPage;