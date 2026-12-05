import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import api, { getResponseData } from '../../api/config';
import LicenseDocumentLink from '../../components/common/LicenseDocumentLink';
import ConfirmDialog from '../../components/admin/ConfirmDialog';

interface LicenseRow {
  id: number;
  verificationStatus: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';
  hasDocument: boolean;
  issueDate: string | null;
  expirationDate: string | null;
  verificationDate: string | null;
  verificationNotes: string | null;
  daysToExpire: number | null;
  licenseType: string;
  entrepreneur: { id: number; name: string; email: string } | null;
  clubs: { id: number; name: string; clubStatus: string }[];
}

interface DialogState {
  kind: 'approve' | 'reject';
  row: LicenseRow;
}

const FILTERS = [
  { key: 'PENDIENTE', label: 'Pendientes' },
  { key: 'APROBADO', label: 'Aprobadas' },
  { key: 'RECHAZADO', label: 'Rechazadas' },
  { key: '', label: 'Todas' },
];

const STATUS_BADGE: Record<string, string> = {
  PENDIENTE: 'bg-yellow-100 text-yellow-700',
  APROBADO: 'bg-green-100 text-green-700',
  RECHAZADO: 'bg-red-100 text-red-700',
};

const STATUS_LABEL: Record<string, string> = {
  PENDIENTE: 'Pendiente',
  APROBADO: 'Aprobada',
  RECHAZADO: 'Rechazada',
};

const CLUB_STATUS_LABEL: Record<string, string> = {
  PENDIENTE_APROBACION: 'pendiente',
  APROBADO: 'aprobado',
  SUSPENDIDO: 'suspendido',
  INACTIVO: 'inactivo',
};

const EXPIRING_SOON_DAYS = 30;

const formatDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('es-AR') : '—');

const errorMessage = (error: unknown, fallback: string) => {
  const message = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  if (Array.isArray(message)) return message.join('. ');
  return message || fallback;
};

const AdminLicensesPage: React.FC = () => {
  const [filter, setFilter] = useState('PENDIENTE');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<LicenseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [saving, setSaving] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const current = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const response = await api.get(`/entrepreneur-licenses/admin/list${filter ? `?status=${filter}` : ''}`);
      if (current !== requestId.current) return;
      setRows(getResponseData(response) || []);
    } catch {
      if (current !== requestId.current) return;
      setError('No se pudieron cargar las matrículas.');
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      [row.licenseType, row.entrepreneur?.name, row.entrepreneur?.email, ...row.clubs.map((club) => club.name)]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [rows, search]);

  const confirmDialog = async (reason: string) => {
    if (!dialog) return;
    setSaving(true);
    try {
      await api.patch(`/entrepreneur-licenses/${dialog.row.id}/verify`, {
        verificationStatus: dialog.kind === 'approve' ? 'APROBADO' : 'RECHAZADO',
        ...(dialog.kind === 'reject' ? { verificationNotes: reason.trim() } : {}),
      });
      toast.success(dialog.kind === 'approve' ? 'Matrícula aprobada.' : 'Matrícula rechazada.');
      setDialog(null);
      await load();
    } catch (err) {
      toast.error(errorMessage(err, 'No se pudo guardar la revisión.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 lg:px-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-medium text-aurora-navy">Matrículas de emprendedores</h1>
        <p className="text-sm text-aurora-navy/60">
          Revisá los documentos antes de aprobar un club: no se puede aprobar si le faltan matrículas válidas.
        </p>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar matrículas por estado">
        {FILTERS.map((item) => (
          <button
            key={item.key || 'all'}
            type="button"
            aria-pressed={filter === item.key}
            onClick={() => setFilter(item.key)}
            className={`min-h-[44px] rounded-full px-4 text-sm font-semibold transition-colors ${
              filter === item.key
                ? 'bg-aurora-terracotta text-white'
                : 'border border-aurora-navy/10 bg-white text-aurora-navy/70 hover:bg-aurora-cream'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mb-6">
        <label htmlFor="license-search" className="sr-only">
          Buscar por emprendedor, email, club o tipo
        </label>
        <input
          id="license-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar por emprendedor, email, club o tipo"
          className="min-h-[44px] w-full rounded-xl border border-aurora-navy/15 bg-white px-4 text-sm text-aurora-navy focus:border-aurora-terracotta focus:ring-aurora-terracotta sm:max-w-md"
        />
        {!loading && rows.length > 0 && (
          <p className="mt-2 text-xs text-aurora-navy/50" aria-live="polite">
            {visibleRows.length} de {rows.length} matrícula{rows.length === 1 ? '' : 's'}
          </p>
        )}
      </div>

      {error && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={load}
            className="min-h-[44px] rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
          >
            Reintentar
          </button>
        </div>
      )}

      {loading && rows.length === 0 ? (
        <div className="py-16 text-center" role="status">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-b-2 border-aurora-terracottaDark" />
          <p className="text-aurora-navy/70">Cargando matrículas...</p>
        </div>
      ) : !error && visibleRows.length === 0 ? (
        <div className="rounded-2xl bg-white py-10 text-center text-sm text-aurora-navy/60 shadow-sm">
          {search.trim() ? 'Ninguna matrícula coincide con la búsqueda.' : 'No hay matrículas en este estado.'}
        </div>
      ) : (
        <ul className={`space-y-3 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {visibleRows.map((row) => {
            const expired = row.daysToExpire !== null && row.daysToExpire < 0;
            const expiringSoon = row.daysToExpire !== null && row.daysToExpire >= 0 && row.daysToExpire <= EXPIRING_SOON_DAYS;

            return (
              <li key={row.id} className="rounded-2xl border border-aurora-navy/5 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-aurora-navy">{row.licenseType}</p>
                    <p className="break-words text-sm text-aurora-navy/70">
                      {row.entrepreneur ? `${row.entrepreneur.name} · ${row.entrepreneur.email}` : 'Emprendedor desconocido'}
                    </p>
                    {row.clubs.length > 0 && (
                      <p className="mt-1 text-xs text-aurora-navy/50">
                        Club: {row.clubs.map((club) => `${club.name} (${CLUB_STATUS_LABEL[club.clubStatus] ?? club.clubStatus})`).join(', ')}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {expiringSoon && (
                      <span className="rounded-full bg-aurora-gold/20 px-2.5 py-0.5 text-xs font-semibold text-aurora-navy">
                        Vence en {row.daysToExpire} día{row.daysToExpire === 1 ? '' : 's'}
                      </span>
                    )}
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[row.verificationStatus]}`}>
                      {STATUS_LABEL[row.verificationStatus]}
                    </span>
                  </div>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-xs text-aurora-navy/50">Emisión</dt>
                    <dd className="text-aurora-navy">{formatDate(row.issueDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-aurora-navy/50">Vencimiento</dt>
                    <dd className={expired ? 'font-semibold text-red-600' : 'text-aurora-navy'}>
                      {formatDate(row.expirationDate)}
                      {expired && ' (vencida)'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-aurora-navy/50">Revisada</dt>
                    <dd className="text-aurora-navy">{formatDate(row.verificationDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-aurora-navy/50">Documento</dt>
                    <dd>
                      {row.hasDocument ? (
                        <LicenseDocumentLink licenseId={row.id} label="Abrir archivo" />
                      ) : (
                        <span className="text-red-600">Sin archivo</span>
                      )}
                    </dd>
                  </div>
                </dl>

                {row.verificationStatus === 'RECHAZADO' && row.verificationNotes && (
                  <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">Motivo: {row.verificationNotes}</p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {row.verificationStatus !== 'APROBADO' && (
                    <button
                      type="button"
                      onClick={() => setDialog({ kind: 'approve', row })}
                      disabled={!row.hasDocument}
                      className="min-h-[44px] rounded-lg bg-green-600 px-4 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                    >
                      Aprobar
                    </button>
                  )}
                  {row.verificationStatus !== 'RECHAZADO' && (
                    <button
                      type="button"
                      onClick={() => setDialog({ kind: 'reject', row })}
                      className="min-h-[44px] rounded-lg border border-red-200 px-4 text-sm font-semibold text-red-600 hover:bg-red-50"
                    >
                      Rechazar
                    </button>
                  )}
                  {!row.hasDocument && row.verificationStatus !== 'APROBADO' && (
                    <span className="text-xs text-aurora-navy/50">No se puede aprobar sin documento.</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {dialog && (
        <ConfirmDialog
          title={dialog.kind === 'approve' ? 'Aprobar matrícula' : 'Rechazar matrícula'}
          description={
            dialog.kind === 'approve'
              ? `Vas a aprobar la matrícula "${dialog.row.licenseType}" de ${dialog.row.entrepreneur?.name ?? 'este emprendedor'}. Revisá antes que el documento y las fechas sean correctos.`
              : 'Indicá el motivo del rechazo: lo ve el emprendedor para poder corregirlo.'
          }
          confirmLabel={dialog.kind === 'approve' ? 'Aprobar' : 'Rechazar'}
          danger={dialog.kind === 'reject'}
          requireReason={dialog.kind === 'reject'}
          saving={saving}
          onConfirm={confirmDialog}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
};

export default AdminLicensesPage;