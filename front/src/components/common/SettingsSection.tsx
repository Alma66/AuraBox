import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { getResponseData } from '../../api/config';
import { isNativeApp } from '../../utils/native';

interface Category {
  id: number;
  name: string;
  description: string;
}

interface SettingsSectionProps {
  acceptsNewsletter: boolean;
  emailReminders: boolean;
  onSettingsChange: () => void;
}

const ToggleSwitch: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }> = ({
  checked,
  onChange,
  label,
  disabled,
}) => (
  <label className="relative inline-flex min-h-[44px] flex-shrink-0 cursor-pointer items-center">
    <input
      type="checkbox"
      role="switch"
      aria-label={label}
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
      className="peer sr-only"
    />
    <div className="h-6 w-11 rounded-full bg-aurora-navy/15 transition-colors duration-300 after:absolute after:left-[2px] after:top-1/2 after:h-5 after:w-5 after:-translate-y-1/2 after:rounded-full after:bg-white after:shadow-sm after:transition-all after:duration-300 after:content-[''] peer-checked:bg-aurora-terracotta peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-aurora-terracotta peer-focus-visible:ring-offset-2 peer-disabled:opacity-50" />
  </label>
);

const cardClass = 'rounded-2xl border border-aurora-navy/10 bg-white p-6';

const SettingsSection: React.FC<SettingsSectionProps> = ({ acceptsNewsletter, emailReminders, onSettingsChange }) => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);
  const [savedCategoryIds, setSavedCategoryIds] = useState<number[]>([]);
  const [localNewsletter, setLocalNewsletter] = useState(acceptsNewsletter);
  const [localReminders, setLocalReminders] = useState(emailReminders);
  const [loading, setLoading] = useState(true);
  const [savingCategories, setSavingCategories] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    setLocalNewsletter(acceptsNewsletter);
  }, [acceptsNewsletter]);

  useEffect(() => {
    setLocalReminders(emailReminders);
  }, [emailReminders]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [categoriesResponse, preferencesResponse] = await Promise.all([
          api.get('/categories'),
          api.get('/user-category-preferences/me'),
        ]);
        if (!active) return;
        setCategories(getResponseData(categoriesResponse) || []);
        const preferences = getResponseData(preferencesResponse) || [];
        const ids = preferences.map((category: Category) => category.id);
        setSelectedCategoryIds(ids);
        setSavedCategoryIds(ids);
      } catch {
        if (active) setLoadError('No se pudieron cargar las preferencias de contenido.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const categoriesDirty = useMemo(() => {
    if (selectedCategoryIds.length !== savedCategoryIds.length) return true;
    const saved = new Set(savedCategoryIds);
    return selectedCategoryIds.some((id) => !saved.has(id));
  }, [selectedCategoryIds, savedCategoryIds]);

  const toggleCategory = (id: number) => {
    setSelectedCategoryIds((previous) =>
      previous.includes(id) ? previous.filter((value) => value !== id) : [...previous, id],
    );
  };

  const handleSaveCategories = async () => {
    setSavingCategories(true);
    try {
      await api.put('/user-category-preferences/me', { categoryIds: selectedCategoryIds });
      setSavedCategoryIds(selectedCategoryIds);
      toast.success('Preferencias de contenido guardadas');
    } catch {
      toast.error('No se pudieron guardar las preferencias');
    } finally {
      setSavingCategories(false);
    }
  };

  const updateFlag = useCallback(
    async (field: 'acceptsNewsletter' | 'emailReminders', value: boolean, rollback: (previous: boolean) => void, previous: boolean) => {
      try {
        await api.patch('/users/me', { [field]: value });
        toast.success('Preferencia guardada');
        onSettingsChange();
      } catch {
        rollback(previous);
        toast.error('No se pudo guardar la preferencia');
      }
    },
    [onSettingsChange],
  );

  const handleNewsletter = (value: boolean) => {
    const previous = localNewsletter;
    setLocalNewsletter(value);
    updateFlag('acceptsNewsletter', value, setLocalNewsletter, previous);
  };

  const handleReminders = (value: boolean) => {
    const previous = localReminders;
    setLocalReminders(value);
    updateFlag('emailReminders', value, setLocalReminders, previous);
  };

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const response = await api.get('/users/me/export');
      const json = JSON.stringify(getResponseData(response), null, 2);
      if (isNativeApp()) {
        await navigator.clipboard.writeText(json);
        toast.success('Copiamos tus datos al portapapeles');
        return;
      }
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `aurabox-mis-datos-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('Descargamos tus datos');
    } catch (error: any) {
      const status = error?.response?.status;
      toast.error(status === 429 ? 'Esperá un minuto antes de pedir tus datos de nuevo' : 'No se pudieron exportar tus datos');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="mb-2 font-display text-2xl font-medium text-aurora-navy">Configuración</h2>

      <section className={cardClass} aria-labelledby="settings-notifications">
        <h3 id="settings-notifications" className="mb-1 font-display text-lg font-semibold text-aurora-navy">
          Notificaciones por email
        </h3>
        <p className="mb-4 text-sm text-aurora-navy/60">
          Los avisos dentro de AuraBox siempre aparecen en tus notificaciones. Acá elegís cuáles te llegan además por correo.
        </p>
        <div className="divide-y divide-aurora-navy/5">
          <div className="flex items-center justify-between gap-4 py-3">
            <div>
              <p className="text-sm font-semibold text-aurora-navy">Avisos de mis suscripciones</p>
              <p className="text-sm text-aurora-navy/60">Recordatorios antes de cada renovación.</p>
            </div>
            <ToggleSwitch checked={localReminders} onChange={handleReminders} label="Recibir avisos de mis suscripciones por email" />
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <div>
              <p className="text-sm font-semibold text-aurora-navy">Novedades y promociones</p>
              <p className="text-sm text-aurora-navy/60">Newsletters de los clubes a los que estás suscripto.</p>
            </div>
            <ToggleSwitch checked={localNewsletter} onChange={handleNewsletter} label="Recibir novedades y promociones por email" />
          </div>
        </div>
      </section>

      <section className={cardClass} aria-labelledby="settings-region">
        <h3 id="settings-region" className="mb-3 font-display text-lg font-semibold text-aurora-navy">
          Idioma y región
        </h3>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-aurora-navy/50">Idioma</dt>
            <dd className="font-semibold text-aurora-navy">Español (Argentina)</dd>
          </div>
          <div>
            <dt className="text-aurora-navy/50">Moneda</dt>
            <dd className="font-semibold text-aurora-navy">Peso argentino (ARS)</dd>
          </div>
        </dl>
      </section>

      <section className={cardClass} aria-labelledby="settings-content">
        <h3 id="settings-content" className="mb-2 font-display text-lg font-semibold text-aurora-navy">
          Contenido y preferencias
        </h3>
        <p className="mb-4 text-sm text-aurora-navy/60">
          Elegí las temáticas que te interesan. Las usamos junto con tus suscripciones activas para recomendarte clubes en el inicio.
        </p>
        {loadError && <p className="mb-2 text-sm text-red-600">{loadError}</p>}
        {loading ? (
          <p className="text-sm text-aurora-navy/50">Cargando categorías...</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => {
              const selected = selectedCategoryIds.includes(category.id);
              return (
                <label
                  key={category.id}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-all duration-200 focus-within:ring-2 focus-within:ring-aurora-terracotta ${
                    selected
                      ? 'border-aurora-terracotta bg-aurora-terracotta/10 text-aurora-terracottaDark'
                      : 'border-aurora-navy/15 text-aurora-navy/70 hover:border-aurora-navy/30'
                  }`}
                >
                  <input type="checkbox" checked={selected} onChange={() => toggleCategory(category.id)} className="sr-only" />
                  {category.name}
                </label>
              );
            })}
          </div>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSaveCategories}
            disabled={!categoriesDirty || savingCategories}
            className="min-h-[44px] rounded-full bg-aurora-terracotta px-6 text-sm font-semibold text-white shadow-aurora-sm transition-colors hover:bg-aurora-terracottaDark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {savingCategories ? 'Guardando…' : 'Guardar preferencias'}
          </button>
          {selectedCategoryIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedCategoryIds([])}
              className="min-h-[44px] rounded-full px-4 text-sm font-semibold text-aurora-navy/70 hover:bg-aurora-cream"
            >
              Quitar todas
            </button>
          )}
        </div>
      </section>

      <section className={cardClass} aria-labelledby="settings-privacy">
        <h3 id="settings-privacy" className="mb-2 font-display text-lg font-semibold text-aurora-navy">
          Privacidad y datos
        </h3>
        <p className="mb-4 text-sm text-aurora-navy/60">
          Tenés derecho a acceder a tus datos personales (Ley 25.326). Podés pedir una copia con tu perfil, suscripciones, pagos, envíos y reseñas.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="min-h-[44px] rounded-full border border-aurora-navy/20 px-6 text-sm font-semibold text-aurora-navy transition-colors hover:bg-aurora-cream disabled:cursor-not-allowed disabled:opacity-50"
          >
            {exporting ? 'Preparando…' : isNativeApp() ? 'Copiar mis datos' : 'Descargar mis datos'}
          </button>
          <Link to="/platform-rules" className="min-h-[44px] content-center text-sm font-semibold text-aurora-terracotta hover:underline">
            Reglas de la plataforma
          </Link>
        </div>
        <p className="mt-4 text-xs text-aurora-navy/50">
          Para desactivar tu cuenta, entrá en Seguridad y privacidad.
        </p>
      </section>
    </div>
  );
};

export default SettingsSection;