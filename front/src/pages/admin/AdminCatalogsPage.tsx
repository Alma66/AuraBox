import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import api, { getResponseData } from '../../api/config';
import ConfirmDialog from '../../components/admin/ConfirmDialog';

interface Category {
  id: number;
  name: string;
  description: string;
  clubsCount: number;
  preferencesCount: number;
  licenseTypeIds: number[];
}

interface LicenseType {
  id: number;
  name: string;
  description: string | null;
  licensesCount: number;
  categoriesCount: number;
}

interface PaymentMethod {
  id: number;
  method: string;
  active: boolean;
  clubsCount: number;
  paymentsCount: number;
}

type TabId = 'categories' | 'license-types' | 'payment-methods';

type Dialog =
  | { kind: 'form'; tab: TabId; item: Category | LicenseType | PaymentMethod | null }
  | { kind: 'licenses'; category: Category }
  | { kind: 'delete'; tab: TabId; id: number; label: string }
  | { kind: 'deactivate'; method: PaymentMethod };

const TABS: { id: TabId; label: string; hint: string }[] = [
  { id: 'categories', label: 'Categorías', hint: 'Rubros en los que se clasifican los clubes y qué matrículas se les exige.' },
  { id: 'license-types', label: 'Tipos de matrícula', hint: 'Documentos habilitantes que los emprendedores cargan para operar.' },
  { id: 'payment-methods', label: 'Medios de pago', hint: 'Medios que los clubes pueden ofrecer a sus clientes.' },
];

const errorMessage = (err: unknown, fallback: string) => {
  const message = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  if (Array.isArray(message)) return message.join('. ');
  return message || fallback;
};

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const ModalShell: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input, textarea, button')?.focus();
    return () => previous?.focus?.();
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !ref.current) return;
      const items = Array.from(
        ref.current.querySelectorAll<HTMLElement>('button:not([disabled]), textarea, input:not([disabled]), select'),
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-aurora-navyDark/50 px-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-aurora"
      >
        <h2 className="font-display text-xl font-medium text-aurora-navy">{title}</h2>
        {children}
      </div>
    </div>
  );
};

interface FormDialogProps {
  tab: TabId;
  item: Category | LicenseType | PaymentMethod | null;
  saving: boolean;
  error: string;
  onSubmit: (values: { name: string; description: string; active: boolean }) => void;
  onClose: () => void;
}

const FormDialog: React.FC<FormDialogProps> = ({ tab, item, saving, error, onSubmit, onClose }) => {
  const initialName = item ? ('method' in item ? item.method : item.name) : '';
  const initialDescription = item && 'description' in item ? item.description ?? '' : '';
  const initialActive = item && 'active' in item ? item.active : true;
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [active, setActive] = useState(initialActive);

  const needsDescription = tab === 'categories';
  const hasDescription = tab !== 'payment-methods';
  const nameLabel = tab === 'payment-methods' ? 'Nombre del medio de pago' : 'Nombre';
  const title = `${item ? 'Editar' : 'Nueva'} ${
    tab === 'categories' ? 'categoría' : tab === 'license-types' ? 'tipo de matrícula' : 'medio de pago'
  }`;
  const invalid = name.trim().length < 2 || (needsDescription && description.trim().length < 2);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (invalid || saving) return;
    onSubmit({ name: name.trim(), description: description.trim(), active });
  };

  return (
    <ModalShell title={title} onClose={onClose}>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <div>
          <label htmlFor="catalog-name" className="mb-1 block text-sm font-semibold text-aurora-navy">
            {nameLabel}
          </label>
          <input
            id="catalog-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={tab === 'payment-methods' ? 60 : 80}
            required
            className="min-h-[44px] w-full rounded-lg border border-aurora-navy/15 bg-white px-3 text-sm text-aurora-navy focus:border-aurora-terracotta focus:outline-none focus:ring-2 focus:ring-aurora-terracotta/40"
          />
        </div>
        {hasDescription && (
          <div>
            <label htmlFor="catalog-description" className="mb-1 block text-sm font-semibold text-aurora-navy">
              Descripción{needsDescription ? '' : ' (opcional)'}
            </label>
            <textarea
              id="catalog-description"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={300}
              required={needsDescription}
              className="w-full rounded-lg border border-aurora-navy/15 bg-white px-3 py-2 text-sm text-aurora-navy focus:border-aurora-terracotta focus:outline-none focus:ring-2 focus:ring-aurora-terracotta/40"
            />
          </div>
        )}
        {tab === 'payment-methods' && !item && (
          <label className="flex min-h-[44px] items-center gap-3 text-sm text-aurora-navy">
            <input
              type="checkbox"
              checked={active}
              onChange={(event) => setActive(event.target.checked)}
              className="h-5 w-5 rounded border-aurora-navy/30 text-aurora-terracotta focus:ring-aurora-terracotta"
            />
            Disponible para los clubes
          </label>
        )}
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-lg border border-aurora-navy/15 px-4 text-sm font-semibold text-aurora-navy hover:bg-aurora-cream"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={invalid || saving}
            className="min-h-[44px] rounded-lg bg-aurora-terracotta px-5 text-sm font-semibold text-white hover:bg-aurora-terracottaDark disabled:opacity-50"
          >
            {saving ? 'Guardando...' : item ? 'Guardar cambios' : 'Crear'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

interface LicensesDialogProps {
  category: Category;
  licenseTypes: LicenseType[];
  saving: boolean;
  error: string;
  onSubmit: (ids: number[]) => void;
  onClose: () => void;
}

const LicensesDialog: React.FC<LicensesDialogProps> = ({ category, licenseTypes, saving, error, onSubmit, onClose }) => {
  const [selected, setSelected] = useState<number[]>(category.licenseTypeIds);

  const toggle = (id: number) =>
    setSelected((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]));

  return (
    <ModalShell title={`Matrículas exigidas a ${category.name}`} onClose={onClose}>
      <p className="mt-1 text-sm text-aurora-navy/60">
        Un club de esta categoría solo puede aprobarse si su emprendedor tiene estas matrículas aprobadas y vigentes.
      </p>
      {licenseTypes.length === 0 ? (
        <p className="mt-4 rounded-lg bg-aurora-cream p-4 text-sm text-aurora-navy/70">
          Todavía no hay tipos de matrícula. Creá uno primero en la pestaña Tipos de matrícula.
        </p>
      ) : (
        <ul className="mt-4 space-y-1">
          {licenseTypes.map((type) => (
            <li key={type.id}>
              <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg px-2 py-2 text-sm text-aurora-navy hover:bg-aurora-cream">
                <input
                  type="checkbox"
                  checked={selected.includes(type.id)}
                  onChange={() => toggle(type.id)}
                  className="mt-0.5 h-5 w-5 rounded border-aurora-navy/30 text-aurora-terracotta focus:ring-aurora-terracotta"
                />
                <span>
                  <span className="block font-semibold">{type.name}</span>
                  {type.description && <span className="block text-xs text-aurora-navy/55">{type.description}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] rounded-lg border border-aurora-navy/15 px-4 text-sm font-semibold text-aurora-navy hover:bg-aurora-cream"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => onSubmit(selected)}
          className="min-h-[44px] rounded-lg bg-aurora-terracotta px-5 text-sm font-semibold text-white hover:bg-aurora-terracottaDark disabled:opacity-50"
        >
          {saving ? 'Guardando...' : 'Guardar'}
        </button>
      </div>
    </ModalShell>
  );
};

const Chip: React.FC<{ children: React.ReactNode; tone?: 'neutral' | 'warn' | 'ok' }> = ({ children, tone = 'neutral' }) => {
  const style =
    tone === 'warn'
      ? 'bg-aurora-gold/20 text-aurora-navy'
      : tone === 'ok'
        ? 'bg-green-100 text-green-700'
        : 'bg-aurora-navy/10 text-aurora-navy/70';
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${style}`}>{children}</span>;
};

const ActionButton: React.FC<{ onClick: () => void; danger?: boolean; disabled?: boolean; children: React.ReactNode }> = ({
  onClick,
  danger,
  disabled,
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`min-h-[44px] rounded-lg border px-4 text-sm font-semibold disabled:opacity-50 ${
      danger
        ? 'border-red-200 text-red-600 hover:bg-red-50'
        : 'border-aurora-navy/15 bg-white text-aurora-navy hover:bg-aurora-cream'
    }`}
  >
    {children}
  </button>
);

const AdminCatalogsPage: React.FC = () => {
  const [tab, setTab] = useState<TabId>('categories');
  const [categories, setCategories] = useState<Category[]>([]);
  const [licenseTypes, setLicenseTypes] = useState<LicenseType[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [search, setSearch] = useState('');
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const current = ++requestId.current;
    setLoading(true);
    setFailed(false);
    try {
      const [cats, types, methods] = await Promise.all([
        api.get('/admin/catalogs/categories'),
        api.get('/admin/catalogs/license-types'),
        api.get('/admin/catalogs/payment-methods'),
      ]);
      if (current !== requestId.current) return;
      setCategories(getResponseData(cats) || []);
      setLicenseTypes(getResponseData(types) || []);
      setPaymentMethods(getResponseData(methods) || []);
    } catch {
      if (current !== requestId.current) return;
      setFailed(true);
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const typeNameById = useMemo(() => new Map(licenseTypes.map((type) => [type.id, type.name] as [number, string])), [licenseTypes]);

  const closeDialog = () => {
    setDialog(null);
    setFormError('');
  };

  const changeTab = (next: TabId) => {
    setTab(next);
    setSearch('');
  };

  const run = async (action: () => Promise<unknown>, success: string, onError: 'form' | 'toast') => {
    setSaving(true);
    setFormError('');
    try {
      await action();
      toast.success(success);
      setDialog(null);
      await load();
    } catch (err) {
      const message = errorMessage(err, 'No se pudo completar la acción.');
      if (onError === 'form') setFormError(message);
      else {
        toast.error(message);
        setDialog(null);
      }
    } finally {
      setSaving(false);
    }
  };

  const submitForm = (values: { name: string; description: string; active: boolean }) => {
    if (!dialog || dialog.kind !== 'form') return;
    const { tab: formTab, item } = dialog;
    if (formTab === 'categories') {
      const body = { name: values.name, description: values.description };
      run(
        () => (item ? api.patch(`/admin/catalogs/categories/${item.id}`, body) : api.post('/admin/catalogs/categories', body)),
        item ? 'Categoría actualizada.' : 'Categoría creada.',
        'form',
      );
    } else if (formTab === 'license-types') {
      const body = { name: values.name, description: values.description };
      run(
        () => (item ? api.patch(`/admin/catalogs/license-types/${item.id}`, body) : api.post('/admin/catalogs/license-types', body)),
        item ? 'Tipo de matrícula actualizado.' : 'Tipo de matrícula creado.',
        'form',
      );
    } else {
      run(
        () =>
          item
            ? api.patch(`/admin/catalogs/payment-methods/${item.id}`, { method: values.name })
            : api.post('/admin/catalogs/payment-methods', { method: values.name, active: values.active }),
        item ? 'Medio de pago actualizado.' : 'Medio de pago creado.',
        'form',
      );
    }
  };

  const submitLicenses = (ids: number[]) => {
    if (!dialog || dialog.kind !== 'licenses') return;
    run(
      () => api.put(`/admin/catalogs/categories/${dialog.category.id}/license-types`, { licenseTypeIds: ids }),
      'Matrículas exigidas actualizadas.',
      'form',
    );
  };

  const confirmDelete = () => {
    if (!dialog || dialog.kind !== 'delete') return;
    run(() => api.delete(`/admin/catalogs/${dialog.tab}/${dialog.id}`), 'Eliminado correctamente.', 'toast');
  };

  const setMethodActive = (method: PaymentMethod, active: boolean) =>
    run(
      () => api.patch(`/admin/catalogs/payment-methods/${method.id}`, { active }),
      active ? 'Medio de pago activado.' : 'Medio de pago desactivado.',
      'toast',
    );

  const term = search.trim().toLowerCase();
  const filteredCategories = categories.filter((item) => !term || `${item.name} ${item.description}`.toLowerCase().includes(term));
  const filteredTypes = licenseTypes.filter((item) => !term || `${item.name} ${item.description ?? ''}`.toLowerCase().includes(term));
  const filteredMethods = paymentMethods.filter((item) => !term || item.method.toLowerCase().includes(term));

  const currentTab = TABS.find((item) => item.id === tab) as (typeof TABS)[number];
  const total = tab === 'categories' ? categories.length : tab === 'license-types' ? licenseTypes.length : paymentMethods.length;
  const shown = tab === 'categories' ? filteredCategories.length : tab === 'license-types' ? filteredTypes.length : filteredMethods.length;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 lg:px-8">
      <div>
        <h1 className="font-display text-2xl font-medium text-aurora-navy">Catálogos</h1>
        <p className="mt-1 text-sm text-aurora-navy/60">
          Los listados que usa toda la plataforma. Lo que ya está en uso no se puede eliminar para no romper clubes ni pagos.
        </p>
      </div>

      <div role="group" aria-label="Catálogo" className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={tab === item.id}
            onClick={() => changeTab(item.id)}
            className={`min-h-[44px] rounded-full px-4 text-sm font-semibold transition-colors ${
              tab === item.id ? 'bg-aurora-navy text-aurora-cream' : 'bg-white text-aurora-navy/70 hover:text-aurora-terracotta'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-aurora-navy/60">{currentTab.hint}</p>
        <button
          type="button"
          onClick={() => setDialog({ kind: 'form', tab, item: null })}
          className="min-h-[44px] shrink-0 rounded-lg bg-aurora-terracotta px-5 text-sm font-semibold text-white hover:bg-aurora-terracottaDark"
        >
          Agregar
        </button>
      </div>

      <div>
        <label htmlFor="catalog-search" className="sr-only">
          Buscar en {currentTab.label}
        </label>
        <input
          id="catalog-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={`Buscar en ${currentTab.label.toLowerCase()}`}
          className="min-h-[44px] w-full rounded-xl border border-aurora-navy/15 bg-white px-4 text-sm text-aurora-navy focus:border-aurora-terracotta focus:ring-aurora-terracotta sm:max-w-md"
        />
        {!loading && !failed && total > 0 && (
          <p className="mt-2 text-xs text-aurora-navy/50" aria-live="polite">
            {shown} de {total}
          </p>
        )}
      </div>

      {loading && total === 0 && <div className="h-48 animate-pulse rounded-2xl bg-aurora-navy/10" aria-busy="true" />}

      {failed && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <p>No se pudieron cargar los catálogos.</p>
          <button
            type="button"
            onClick={load}
            className="mt-3 min-h-[44px] rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
          >
            Reintentar
          </button>
        </div>
      )}

      {!failed && !loading && shown === 0 && (
        <div className="rounded-2xl border border-aurora-navy/10 bg-white px-6 py-14 text-center text-sm text-aurora-navy/55">
          {term ? 'Nada coincide con la búsqueda.' : 'Todavía no hay elementos en este catálogo.'}
        </div>
      )}

      {!failed && shown > 0 && tab === 'categories' && (
        <ul className={`space-y-3 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {filteredCategories.map((item) => (
            <li key={item.id} className="rounded-2xl border border-aurora-navy/10 bg-white p-4 shadow-aurora-sm">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <p className="font-semibold text-aurora-navy">{item.name}</p>
                  <p className="mt-1 break-words text-sm text-aurora-navy/70">{item.description}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Chip tone={item.clubsCount > 0 ? 'ok' : 'neutral'}>{plural(item.clubsCount, 'club', 'clubes')}</Chip>
                    <Chip>{plural(item.preferencesCount, 'preferencia de cliente', 'preferencias de clientes')}</Chip>
                  </div>
                  <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-aurora-navy/50">Matrículas exigidas</p>
                  {item.licenseTypeIds.length === 0 ? (
                    <p className="mt-1 text-sm text-aurora-navy/60">Ninguna: los clubes de esta categoría se pueden aprobar sin matrícula.</p>
                  ) : (
                    <div className="mt-1 flex flex-wrap gap-2">
                      {item.licenseTypeIds.map((id) => (
                        <Chip key={id} tone="warn">
                          {typeNameById.get(id) ?? `Tipo #${id}`}
                        </Chip>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 lg:justify-end">
                  <ActionButton onClick={() => setDialog({ kind: 'licenses', category: item })}>Matrículas exigidas</ActionButton>
                  <ActionButton onClick={() => setDialog({ kind: 'form', tab: 'categories', item })}>Editar</ActionButton>
                  <ActionButton danger onClick={() => setDialog({ kind: 'delete', tab: 'categories', id: item.id, label: item.name })}>
                    Eliminar
                  </ActionButton>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!failed && shown > 0 && tab === 'license-types' && (
        <ul className={`space-y-3 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {filteredTypes.map((item) => (
            <li key={item.id} className="rounded-2xl border border-aurora-navy/10 bg-white p-4 shadow-aurora-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="font-semibold text-aurora-navy">{item.name}</p>
                  {item.description && <p className="mt-1 break-words text-sm text-aurora-navy/70">{item.description}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Chip tone={item.licensesCount > 0 ? 'ok' : 'neutral'}>{plural(item.licensesCount, 'matrícula cargada', 'matrículas cargadas')}</Chip>
                    <Chip>{plural(item.categoriesCount, 'categoría lo exige', 'categorías lo exigen')}</Chip>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 sm:justify-end">
                  <ActionButton onClick={() => setDialog({ kind: 'form', tab: 'license-types', item })}>Editar</ActionButton>
                  <ActionButton danger onClick={() => setDialog({ kind: 'delete', tab: 'license-types', id: item.id, label: item.name })}>
                    Eliminar
                  </ActionButton>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!failed && shown > 0 && tab === 'payment-methods' && (
        <ul className={`space-y-3 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {filteredMethods.map((item) => (
            <li key={item.id} className="rounded-2xl border border-aurora-navy/10 bg-white p-4 shadow-aurora-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-aurora-navy">{item.method}</p>
                    <Chip tone={item.active ? 'ok' : 'neutral'}>{item.active ? 'Activo' : 'Inactivo'}</Chip>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Chip>{plural(item.clubsCount, 'club lo ofrece', 'clubes lo ofrecen')}</Chip>
                    <Chip>{plural(item.paymentsCount, 'pago o suscripción', 'pagos o suscripciones')}</Chip>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 sm:justify-end">
                  {item.active ? (
                    <ActionButton disabled={saving} onClick={() => setDialog({ kind: 'deactivate', method: item })}>
                      Desactivar
                    </ActionButton>
                  ) : (
                    <ActionButton disabled={saving} onClick={() => setMethodActive(item, true)}>
                      Activar
                    </ActionButton>
                  )}
                  <ActionButton onClick={() => setDialog({ kind: 'form', tab: 'payment-methods', item })}>Editar</ActionButton>
                  <ActionButton danger onClick={() => setDialog({ kind: 'delete', tab: 'payment-methods', id: item.id, label: item.method })}>
                    Eliminar
                  </ActionButton>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {dialog?.kind === 'form' && (
        <FormDialog
          tab={dialog.tab}
          item={dialog.item}
          saving={saving}
          error={formError}
          onSubmit={submitForm}
          onClose={closeDialog}
        />
      )}

      {dialog?.kind === 'licenses' && (
        <LicensesDialog
          category={dialog.category}
          licenseTypes={licenseTypes}
          saving={saving}
          error={formError}
          onSubmit={submitLicenses}
          onClose={closeDialog}
        />
      )}

      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          title="Eliminar del catálogo"
          description={`Vas a eliminar "${dialog.label}". Si está en uso, el sistema no lo va a permitir. Esta acción no se puede deshacer.`}
          confirmLabel="Eliminar"
          danger
          saving={saving}
          onConfirm={confirmDelete}
          onCancel={closeDialog}
        />
      )}

      {dialog?.kind === 'deactivate' && (
        <ConfirmDialog
          title="Desactivar medio de pago"
          description={`"${dialog.method.method}" deja de estar disponible para nuevos clubes y compras. Los pagos ya realizados no se modifican.`}
          confirmLabel="Desactivar"
          danger
          saving={saving}
          onConfirm={() => setMethodActive(dialog.method, false)}
          onCancel={closeDialog}
        />
      )}
    </div>
  );
};

export default AdminCatalogsPage;