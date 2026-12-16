import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { getResponseData } from '../../api/config';
import { useAuth } from '../../App';

interface AdminProfile {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string | null;
  documentType: string;
  documentNumber: number;
  createdAt: string;
  updatedAt: string | null;
}

interface ActivityItem {
  id: number;
  action: string;
  entityType: string;
  entityId: number | null;
  detail: string | null;
  createdAt: string;
}

const ACTION_LABELS: Record<string, string> = {
  'club.status': 'Cambio de estado de club',
  'account.active': 'Activación o desactivación de cuenta',
  'review.visibility': 'Moderación de reseña',
  'review.delete': 'Eliminación de reseña',
  'billing.run': 'Cobros recurrentes manuales',
  'admin.create': 'Alta de administrador',
  'admin.active': 'Activación de administrador',
  'admin.password': 'Cambio de contraseña',
  'license.verify': 'Verificación de matrícula',
  'payments.export': 'Exportación de pagos',
  'admin.update': 'Actualización de datos de administrador',
  'rule.create': 'Alta de regla',
  'rule.update': 'Edición de regla',
  'rule.publish': 'Publicación de regla',
  'rule.delete': 'Baja de regla',
  'content.text': 'Edición de texto del sitio',
  'content.image': 'Cambio de imagen del sitio',
  'content.reset': 'Restablecimiento de contenido',
  'inbox.status': 'Gestión de la bandeja',
  'catalog.create': 'Alta en catálogos',
  'catalog.update': 'Edición en catálogos',
  'catalog.delete': 'Baja en catálogos',
  'account.view': 'Consulta de ficha de cliente',
};

const cardClass = 'rounded-3xl bg-white p-6 shadow-aurora-sm ring-1 ring-aurora-navy/5 md:p-8';
const labelClass = 'block text-sm font-medium text-aurora-navy/80';
const inputClass =
  'mt-1 block min-h-[44px] w-full rounded-xl border border-aurora-navy/15 bg-white px-3 text-sm text-aurora-navy transition-colors focus:border-aurora-terracotta focus:outline-none focus:ring-2 focus:ring-aurora-terracotta/40 disabled:cursor-not-allowed disabled:bg-aurora-cream/70 disabled:text-aurora-navy/60';
const primaryButtonClass =
  'inline-flex min-h-[44px] items-center justify-center rounded-full bg-aurora-terracotta px-6 text-sm font-semibold text-white shadow-aurora-sm transition-colors hover:bg-aurora-terracottaDark focus:outline-none focus-visible:ring-2 focus-visible:ring-aurora-terracotta focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

const errorMessage = (error: any, fallback: string): string => {
  const message = error?.response?.data?.message;
  if (Array.isArray(message)) return message.join('. ');
  return typeof message === 'string' && message ? message : fallback;
};

const formatDate = (value: string | null | undefined): string => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('es-AR', { year: 'numeric', month: 'long', day: 'numeric' });
};

const formatDateTime = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const maskDocument = (type: string, number: number): string => {
  const digits = String(number ?? '');
  const tail = digits.slice(-3);
  return `${type || 'Doc.'} ••••${tail}`;
};

const AdminProfilePage: React.FC = () => {
  const { updateUser } = useAuth();
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [meResponse, activityResponse] = await Promise.all([
        api.get('/admins/me'),
        api.get('/admin/audit-log/mine'),
      ]);
      const me = getResponseData(meResponse) as AdminProfile;
      setProfile(me);
      setFirstName(me.firstName ?? '');
      setLastName(me.lastName ?? '');
      setPhone(me.phoneNumber ?? '');
      const rows = getResponseData(activityResponse);
      setActivity(Array.isArray(rows) ? rows : []);
    } catch (error) {
      setLoadError(errorMessage(error, 'No pudimos cargar tu perfil.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const dirty = useMemo(() => {
    if (!profile) return false;
    return (
      firstName.trim() !== profile.firstName ||
      lastName.trim() !== profile.lastName ||
      (phone.trim() || null) !== (profile.phoneNumber ?? null)
    );
  }, [profile, firstName, lastName, phone]);

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!profile || saving) return;
    setFormError('');
    if (!firstName.trim() || !lastName.trim()) {
      setFormError('El nombre y el apellido son obligatorios.');
      return;
    }
    setSaving(true);
    try {
      const response = await api.patch('/admins/me', {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phoneNumber: phone.trim() || null,
      });
      const updated = getResponseData(response) as AdminProfile;
      setProfile(updated);
      setFirstName(updated.firstName);
      setLastName(updated.lastName);
      setPhone(updated.phoneNumber ?? '');
      updateUser({ firstName: updated.firstName, lastName: updated.lastName });
      toast.success('Datos actualizados');
      const activityResponse = await api.get('/admin/audit-log/mine');
      const rows = getResponseData(activityResponse);
      setActivity(Array.isArray(rows) ? rows : []);
    } catch (error) {
      setFormError(errorMessage(error, 'No se pudieron guardar los cambios.'));
    } finally {
      setSaving(false);
    }
  };

  const rules = useMemo(
    () => [
      { label: 'Al menos 8 caracteres', ok: newPassword.length >= 8 },
      { label: 'Una mayúscula', ok: /[A-Z]/.test(newPassword) },
      { label: 'Una minúscula', ok: /[a-z]/.test(newPassword) },
      { label: 'Un número', ok: /\d/.test(newPassword) },
      { label: 'Las dos contraseñas coinciden', ok: newPassword.length > 0 && newPassword === confirmPassword },
    ],
    [newPassword, confirmPassword],
  );
  const passwordReady = currentPassword.length > 0 && rules.every((rule) => rule.ok) && newPassword.length <= 72;

  const handleChangePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!passwordReady || changingPassword) return;
    setPasswordError('');
    setChangingPassword(true);
    try {
      await api.patch('/admins/me/password', { currentPassword, password: newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswords(false);
      toast.success('Contraseña actualizada');
      const activityResponse = await api.get('/admin/audit-log/mine');
      const rows = getResponseData(activityResponse);
      setActivity(Array.isArray(rows) ? rows : []);
    } catch (error) {
      setPasswordError(errorMessage(error, 'No se pudo cambiar la contraseña.'));
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="px-4 py-6 lg:px-8" role="status" aria-busy="true">
        <div className="h-40 animate-pulse rounded-3xl bg-white shadow-aurora-sm" />
        <div className="mt-6 h-72 animate-pulse rounded-3xl bg-white shadow-aurora-sm" />
        <span className="sr-only">Cargando tu perfil…</span>
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div className="px-4 py-16 text-center lg:px-8" role="alert">
        <p className="font-display text-2xl text-aurora-navy">No pudimos cargar tu perfil</p>
        <p className="mt-2 text-sm text-aurora-navy/60">{loadError}</p>
        <button type="button" onClick={load} className={`${primaryButtonClass} mt-6`}>
          Reintentar
        </button>
      </div>
    );
  }

  const initial = (profile.firstName[0] ?? 'A').toUpperCase();

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 lg:px-8">
      <section className="hero-mesh grain relative overflow-hidden rounded-3xl px-6 py-8 shadow-aurora md:px-10">
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <span className="flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-3xl bg-white/15 font-display text-4xl text-white ring-2 ring-white/30">
            {initial}
          </span>
          <div className="min-w-0">
            <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-aurora-goldLight">
              Administrador
            </span>
            <h1 className="mt-2 truncate font-display text-3xl font-normal leading-tight text-white md:text-4xl">
              {profile.firstName} {profile.lastName}
            </h1>
            <p className="truncate text-white/80">{profile.email}</p>
            <p className="mt-1 text-xs text-white/60">
              Cuenta creada el {formatDate(profile.createdAt)}
              {profile.updatedAt ? ` · Última actualización ${formatDate(profile.updatedAt)}` : ''}
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleSaveProfile} className={cardClass} noValidate>
          <h2 className="font-display text-2xl font-medium text-aurora-navy">Datos personales</h2>
          <p className="mt-1 text-sm text-aurora-navy/60">Estos datos se ven en el registro de auditoría de la plataforma.</p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="admin-first-name" className={labelClass}>Nombre</label>
              <input
                id="admin-first-name"
                type="text"
                maxLength={80}
                autoComplete="given-name"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="admin-last-name" className={labelClass}>Apellido</label>
              <input
                id="admin-last-name"
                type="text"
                maxLength={80}
                autoComplete="family-name"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor="admin-phone" className={labelClass}>Teléfono</label>
            <input
              id="admin-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="Opcional"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className={inputClass}
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="admin-email" className={labelClass}>Email</label>
              <input id="admin-email" type="email" value={profile.email} disabled className={inputClass} />
            </div>
            <div>
              <label htmlFor="admin-document" className={labelClass}>Documento</label>
              <input id="admin-document" type="text" value={maskDocument(profile.documentType, profile.documentNumber)} disabled className={inputClass} />
            </div>
          </div>
          <p className="mt-3 text-xs text-aurora-navy/50">
            El email y el documento identifican tu cuenta y no se editan desde acá.
          </p>

          {formError && (
            <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
              {formError}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={!dirty || saving} className={primaryButtonClass}>
              {saving ? 'Guardando…' : 'Guardar cambios'}
            </button>
            {dirty && !saving && (
              <button
                type="button"
                onClick={() => {
                  setFirstName(profile.firstName);
                  setLastName(profile.lastName);
                  setPhone(profile.phoneNumber ?? '');
                  setFormError('');
                }}
                className="min-h-[44px] rounded-full px-4 text-sm font-semibold text-aurora-navy/70 hover:bg-aurora-cream"
              >
                Descartar
              </button>
            )}
          </div>
        </form>

        <form onSubmit={handleChangePassword} className={cardClass} noValidate>
          <h2 className="font-display text-2xl font-medium text-aurora-navy">Contraseña</h2>
          <p className="mt-1 text-sm text-aurora-navy/60">Para cambiarla necesitás ingresar la actual.</p>

          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="admin-current-password" className={labelClass}>Contraseña actual</label>
              <input
                id="admin-current-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="current-password"
                maxLength={72}
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="admin-new-password" className={labelClass}>Nueva contraseña</label>
              <input
                id="admin-new-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                maxLength={72}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="admin-confirm-password" className={labelClass}>Repetir nueva contraseña</label>
              <input
                id="admin-confirm-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                maxLength={72}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <label className="mt-3 flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-aurora-navy/70">
            <input
              type="checkbox"
              checked={showPasswords}
              onChange={(event) => setShowPasswords(event.target.checked)}
              className="h-4 w-4 rounded border-aurora-navy/30 text-aurora-terracotta focus:ring-aurora-terracotta"
            />
            Mostrar contraseñas
          </label>

          <ul className="mt-2 space-y-1" aria-label="Requisitos de la contraseña">
            {rules.map((rule) => (
              <li key={rule.label} className={`flex items-center gap-2 text-sm ${rule.ok ? 'text-green-700' : 'text-aurora-navy/50'}`}>
                <span aria-hidden="true" className="w-4 text-center font-bold">{rule.ok ? '✓' : '•'}</span>
                {rule.label}
              </li>
            ))}
          </ul>

          {passwordError && (
            <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
              {passwordError}
            </p>
          )}

          <button type="submit" disabled={!passwordReady || changingPassword} className={`${primaryButtonClass} mt-6`}>
            {changingPassword ? 'Actualizando…' : 'Cambiar contraseña'}
          </button>
        </form>
      </div>

      <section className={cardClass} aria-labelledby="admin-activity-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="admin-activity-title" className="font-display text-2xl font-medium text-aurora-navy">Mi actividad reciente</h2>
            <p className="mt-1 text-sm text-aurora-navy/60">Tus últimas 10 acciones registradas en la plataforma.</p>
          </div>
          <Link to="/admin/audit" className="min-h-[44px] content-center text-sm font-semibold text-aurora-terracotta hover:underline">
            Ver auditoría completa
          </Link>
        </div>

        {activity.length === 0 ? (
          <p className="mt-6 rounded-2xl bg-aurora-cream/60 px-4 py-6 text-center text-sm text-aurora-navy/60">
            Todavía no registraste acciones.
          </p>
        ) : (
          <ol className="mt-5 divide-y divide-aurora-navy/5">
            {activity.map((item) => (
              <li key={item.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-aurora-navy">{ACTION_LABELS[item.action] ?? item.action}</p>
                  {item.detail && <p className="truncate text-sm text-aurora-navy/60">{item.detail}</p>}
                </div>
                <time dateTime={item.createdAt} className="flex-shrink-0 text-xs text-aurora-navy/50">
                  {formatDateTime(item.createdAt)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
};

export default AdminProfilePage;