import React, { useCallback, useEffect, useState } from 'react';
import api, { getResponseData } from '../../api/config';

interface AuditItem {
  id: number;
  action: string;
  entityType: string;
  entityId: number | null;
  detail: string | null;
  createdAt: string;
  admin: string;
}

interface AuditPage {
  total: number;
  page: number;
  pageSize: number;
  items: AuditItem[];
}

const ACTION_LABELS: Record<string, string> = {
  'club.status': 'Estado de club',
  'account.active': 'Activación de cuenta',
  'review.visibility': 'Moderación de reseña',
  'review.delete': 'Eliminación de reseña',
  'billing.run': 'Cobros manuales',
  'admin.create': 'Alta de administrador',
  'admin.active': 'Estado de administrador',
  'admin.password': 'Contraseña de administrador',
  'license.verify': 'Verificación de matrícula',
  'payments.export': 'Exportación de pagos',
  'admin.update': 'Edición de administrador',
  'rule.create': 'Regla creada',
  'rule.update': 'Regla editada',
  'rule.publish': 'Regla publicada o despublicada',
  'rule.delete': 'Regla eliminada',
  'content.text': 'Texto del sitio',
  'content.image': 'Imagen del sitio',
  'content.reset': 'Contenido restaurado',
  'inbox.status': 'Estado en bandeja',
  'catalog.create': 'Catálogo: alta',
  'catalog.update': 'Catálogo: edición',
  'catalog.delete': 'Catálogo: baja',
  'account.view': 'Consulta de ficha de cliente',
  'inbox.reply': 'Respuesta por email',
};

const AdminAuditPage: React.FC = () => {
  const [data, setData] = useState<AuditPage | null>(null);
  const [action, setAction] = useState('');
  const [adminId, setAdminId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [adminOptions, setAdminOptions] = useState<{ id: number; name: string }[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (action) params.set('action', action);
      if (adminId) params.set('adminId', adminId);
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const res = await api.get(`/admin/audit-log?${params.toString()}`);
      setData(getResponseData(res));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [action, adminId, fromDate, toDate, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api
      .get('/admins')
      .then((res) => {
        const list: { id: number; firstName: string; lastName: string }[] = getResponseData(res) || [];
        setAdminOptions(list.map((item) => ({ id: item.id, name: `${item.firstName} ${item.lastName}` })));
      })
      .catch(() => setAdminOptions([]));
  }, []);

  const hasFilters = !!(action || adminId || fromDate || toDate);

  const clearFilters = () => {
    setAction('');
    setAdminId('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-5 px-4 py-6 lg:px-8">
      <div>
        <h1 className="font-display text-2xl font-medium text-aurora-navy">Auditoría</h1>
        <p className="mt-1 text-sm text-aurora-navy/60">
          Registro de las acciones sensibles que hicieron los administradores.
        </p>
      </div>

      <div className="rounded-2xl border border-aurora-navy/10 bg-white p-4 shadow-aurora-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs font-semibold text-aurora-navy/60">
            Tipo de acción
            <select
              id="audit-action"
              value={action}
              onChange={(event) => {
                setAction(event.target.value);
                setPage(1);
              }}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-aurora-navy/15 bg-white px-3 text-sm font-normal text-aurora-navy"
            >
              <option value="">Todas</option>
              {Object.entries(ACTION_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-aurora-navy/60">
            Administrador
            <select
              value={adminId}
              onChange={(event) => {
                setAdminId(event.target.value);
                setPage(1);
              }}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-aurora-navy/15 bg-white px-3 text-sm font-normal text-aurora-navy"
            >
              <option value="">Todos</option>
              {adminOptions.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-aurora-navy/60">
            Desde
            <input
              type="date"
              value={fromDate}
              onChange={(event) => {
                setFromDate(event.target.value);
                setPage(1);
              }}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-aurora-navy/15 bg-white px-3 text-sm font-normal text-aurora-navy"
            />
          </label>
          <label className="block text-xs font-semibold text-aurora-navy/60">
            Hasta
            <input
              type="date"
              value={toDate}
              onChange={(event) => {
                setToDate(event.target.value);
                setPage(1);
              }}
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
      {loading && <div className="h-64 animate-pulse rounded-2xl bg-aurora-navy/10" aria-busy="true" />}
      {!loading && failed && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <p>No se pudo cargar el registro de auditoría.</p>
          <button
            type="button"
            onClick={load}
            className="mt-3 min-h-[44px] rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
          >
            Reintentar
          </button>
        </div>
      )}

      {!loading && !failed && data && data.items.length === 0 && (
        <div className="rounded-2xl border border-aurora-navy/10 bg-white p-10 text-center text-sm text-aurora-navy/60">
          {hasFilters ? 'No hay acciones con esos filtros.' : 'Todavía no hay acciones registradas.'}
        </div>
      )}

      {!loading && !failed && data && data.items.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-2xl border border-aurora-navy/10 bg-white shadow-aurora-sm">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-aurora-navy/10 text-xs uppercase tracking-wide text-aurora-navy/55">
                <tr>
                  <th scope="col" className="px-4 py-3">Fecha</th>
                  <th scope="col" className="px-4 py-3">Administrador</th>
                  <th scope="col" className="px-4 py-3">Acción</th>
                  <th scope="col" className="px-4 py-3">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aurora-navy/5">
                {data.items.map((item) => (
                  <tr key={item.id}>
                    <td className="whitespace-nowrap px-4 py-3 text-aurora-navy/70">
                      {new Date(item.createdAt).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="px-4 py-3 font-semibold text-aurora-navy">{item.admin}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-aurora-navy/10 px-2.5 py-1 text-xs font-semibold text-aurora-navy">
                        {ACTION_LABELS[item.action] ?? item.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-aurora-navy/80">{item.detail ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between gap-3 text-sm text-aurora-navy/70">
            <span>
              Página {data.page} de {totalPages} · {data.total} registros
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                className="min-h-[44px] rounded-lg border border-aurora-navy/15 bg-white px-4 font-semibold text-aurora-navy hover:bg-aurora-cream disabled:opacity-40"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
                className="min-h-[44px] rounded-lg border border-aurora-navy/15 bg-white px-4 font-semibold text-aurora-navy hover:bg-aurora-cream disabled:opacity-40"
              >
                Siguiente
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminAuditPage;