import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api, { getResponseData } from '../../api/config';
import { Club } from '../../types/club';
import { Promotion, PromotionType } from '../../types/promotion';

interface ManagePromotionsContentProps {
  activeSection: string;
  club: Club;
  onNavigate?: (section: string) => void;
}

interface SubscriptionTypeOption {
  id: number;
  name: string;
}

const TYPE_LABELS: Record<PromotionType, string> = {
  Descuento_Temporal: 'Descuento temporal',
  Envio_Gratis: 'Envío gratis',
  Cupon_Proxima: 'Cupón de descuento',
};

const TYPE_HINTS: Record<PromotionType, string> = {
  Descuento_Temporal: 'Se aplica solo en el primer pago, mientras la promoción esté activa y dentro de las fechas.',
  Envio_Gratis: 'El cliente no paga envío en su primer pago, mientras la promoción esté activa y dentro de las fechas.',
  Cupon_Proxima: 'El cliente escribe el código al pagar y obtiene el descuento en su primer pago.',
};

const emptyForm = {
  name: '',
  description: '',
  promotionType: 'Descuento_Temporal' as PromotionType,
  discountPercentage: '',
  idSubscriptionTypes: '',
  couponCode: '',
  startDate: '',
  endDate: '',
};

const toLocalDay = (iso?: string | null) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

const todayDay = () => toLocalDay(new Date().toISOString());

const readError = (err: any, fallback: string) => {
  const message = err?.response?.data?.message;
  if (Array.isArray(message) && message.length > 0) return String(message[0]);
  if (typeof message === 'string' && message) return message;
  return fallback;
};

const ManagePromotionsContent: React.FC<ManagePromotionsContentProps> = ({ activeSection, club, onNavigate }) => {
  const idClub = Number(club.id);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [subscriptionTypes, setSubscriptionTypes] = useState<SubscriptionTypeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [filterType, setFilterType] = useState<string>('all');
  const [filterActive, setFilterActive] = useState<string>('all');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [promosRes, subsRes] = await Promise.all([
        api.get(`/promotions/by-club/${idClub}`),
        api.get('/subscription-types', { params: { clubId: idClub } }),
      ]);
      setPromotions(getResponseData(promosRes) || []);
      setSubscriptionTypes(getResponseData(subsRes) || []);
    } catch (err) {
      console.error(err);
      toast.error('No se pudieron cargar las promociones');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idClub]);

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const validate = () => {
    if (!form.name.trim()) return 'El nombre de la promoción es obligatorio';
    const needsDiscount = form.promotionType !== 'Envio_Gratis';
    if (needsDiscount) {
      const percent = Number(form.discountPercentage);
      if (!form.discountPercentage || !Number.isFinite(percent) || percent < 1 || percent > 90) {
        return 'Indicá un descuento entre 1% y 90%';
      }
    }
    if (form.promotionType === 'Cupon_Proxima' && !/^[A-Za-z0-9_-]{3,30}$/.test(form.couponCode.trim())) {
      return 'El código del cupón debe tener entre 3 y 30 letras, números, guiones o guiones bajos';
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      return 'La fecha de fin no puede ser anterior a la fecha de inicio';
    }
    if (form.endDate && form.endDate < todayDay() && (!editingId || form.endDate !== toLocalDay(promotions.find((p) => p.id === editingId)?.endDate))) {
      return 'La fecha de fin ya pasó. Elegí una fecha de hoy en adelante';
    }
    return null;
  };

  const handleSubmit = async () => {
    if (saving) return;
    const problem = validate();
    if (problem) {
      toast.error(problem);
      return;
    }
    const payload: any = {
      idClub,
      name: form.name.trim(),
      description: form.description.trim() || null,
      promotionType: form.promotionType,
      discountPercentage: form.promotionType === 'Envio_Gratis' ? null : Number(form.discountPercentage),
      idSubscriptionTypes: form.idSubscriptionTypes ? Number(form.idSubscriptionTypes) : 0,
      couponCode: form.promotionType === 'Cupon_Proxima' ? form.couponCode.trim().toUpperCase() : null,
      startDate: form.startDate || null,
      endDate: form.endDate || null,
    };
    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/promotions/${editingId}`, payload);
      } else {
        await api.post('/promotions', payload);
      }
      resetForm();
      await fetchData();
      toast.success('Promoción guardada correctamente');
      onNavigate?.('activas');
    } catch (err) {
      console.error(err);
      toast.error(readError(err, 'Error al guardar la promoción'));
    } finally {
      setSaving(false);
    }
  };

  const loadForEdit = (promo: Promotion) => {
    setForm({
      name: promo.name,
      description: promo.description ?? '',
      promotionType: promo.promotionType,
      discountPercentage: promo.discountPercentage ? String(Number(promo.discountPercentage)) : '',
      idSubscriptionTypes: promo.idSubscriptionTypes ? String(promo.idSubscriptionTypes) : '',
      couponCode: promo.couponCode ?? '',
      startDate: toLocalDay(promo.startDate),
      endDate: toLocalDay(promo.endDate),
    });
    setEditingId(promo.id);
    onNavigate?.('nueva');
  };

  const toggleActive = async (promo: Promotion) => {
    try {
      await api.patch(`/promotions/${promo.id}/toggle`, { active: !promo.active });
      await fetchData();
    } catch (err) {
      console.error(err);
      toast.error('Error al cambiar el estado de la promoción');
    }
  };

  const remove = (id: number) => {
    toast((t) => (
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium">¿Eliminar esta promoción permanentemente?</p>
        <div className="flex gap-2 justify-end">
          <button onClick={() => toast.dismiss(t.id)} className="px-3 py-1 text-sm border border-aurora-navy/20 rounded-lg text-aurora-navy hover:bg-aurora-cream">
            Cancelar
          </button>
          <button
            onClick={async () => {
              toast.dismiss(t.id);
              try {
                await api.delete(`/promotions/${id}`);
                toast.success('Promoción eliminada');
                await fetchData();
              } catch (err) {
                console.error(err);
                toast.error('Error al eliminar la promoción');
              }
            }}
            className="px-3 py-1 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700"
          >
            Eliminar
          </button>
        </div>
      </div>
    ), { duration: Infinity });
  };

  const filteredPromotions = useMemo(() => {
    return promotions.filter((p) => {
      if (filterType !== 'all' && p.promotionType !== filterType) return false;
      if (filterActive === 'active' && !p.active) return false;
      if (filterActive === 'inactive' && p.active) return false;
      return true;
    });
  }, [promotions, filterType, filterActive]);

  const subscriptionName = (id?: number | null) => subscriptionTypes.find((s) => s.id === id)?.name ?? '—';

  const isExpired = (promo: Promotion) => !!promo.endDate && new Date(promo.endDate).getTime() < Date.now();

  if (loading) return <div className="text-center py-16 text-aurora-navy/50">Cargando promociones...</div>;

  if (activeSection === 'nueva') {
    const needsDiscount = form.promotionType !== 'Envio_Gratis';
    return (
      <div className="animate-fadeInUp">
        <h2 className="font-display text-2xl font-medium text-aurora-navy mb-6">{editingId ? 'Editar Promoción' : 'Crear Promoción'}</h2>
        <div className="space-y-4 max-w-xl">
          <div>
            <label htmlFor="promo-name" className="block text-sm font-medium text-aurora-navy/80 mb-1">Nombre</label>
            <input id="promo-name" type="text" maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border border-aurora-navy/15 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-aurora-terracotta/40" />
          </div>
          <div>
            <label htmlFor="promo-description" className="block text-sm font-medium text-aurora-navy/80 mb-1">Descripción</label>
            <textarea id="promo-description" maxLength={500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 border border-aurora-navy/15 rounded-lg text-sm" rows={2} />
          </div>
          <div>
            <label htmlFor="promo-type" className="block text-sm font-medium text-aurora-navy/80 mb-1">Tipo de promoción</label>
            <select id="promo-type" value={form.promotionType} onChange={(e) => setForm({ ...form, promotionType: e.target.value as PromotionType })} className="w-full px-3 py-2 border border-aurora-navy/15 rounded-lg text-sm">
              {Object.entries(TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-aurora-navy/55">{TYPE_HINTS[form.promotionType]}</p>
          </div>

          <div>
            <label htmlFor="promo-plan" className="block text-sm font-medium text-aurora-navy/80 mb-1">Suscripción aplicable</label>
            <select id="promo-plan" value={form.idSubscriptionTypes} onChange={(e) => setForm({ ...form, idSubscriptionTypes: e.target.value })} className="w-full px-3 py-2 border border-aurora-navy/15 rounded-lg text-sm">
              <option value="">Todas las suscripciones</option>
              {subscriptionTypes.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          {needsDiscount && (
            <div>
              <label htmlFor="promo-discount" className="block text-sm font-medium text-aurora-navy/80 mb-1">Descuento (%)</label>
              <input id="promo-discount" type="number" min={1} max={90} value={form.discountPercentage} onChange={(e) => setForm({ ...form, discountPercentage: e.target.value })} className="w-full px-3 py-2 border border-aurora-navy/15 rounded-lg text-sm" />
              <p className="mt-1 text-xs text-aurora-navy/55">Entre 1% y 90%. Si hay varias promociones para el mismo plan, se aplica la mayor, no se suman.</p>
            </div>
          )}

          {form.promotionType === 'Cupon_Proxima' && (
            <div>
              <label htmlFor="promo-coupon" className="block text-sm font-medium text-aurora-navy/80 mb-1">Código del cupón</label>
              <input id="promo-coupon" type="text" maxLength={30} value={form.couponCode} onChange={(e) => setForm({ ...form, couponCode: e.target.value.toUpperCase() })} className="w-full px-3 py-2 border border-aurora-navy/15 rounded-lg text-sm uppercase" />
              <p className="mt-1 text-xs text-aurora-navy/55">Cada código es único. Entre 3 y 30 letras, números, guiones o guiones bajos.</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="promo-start" className="block text-sm font-medium text-aurora-navy/80 mb-1">Fecha de inicio</label>
              <input id="promo-start" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="w-full px-3 py-2 border border-aurora-navy/15 rounded-lg text-sm" />
            </div>
            <div>
              <label htmlFor="promo-end" className="block text-sm font-medium text-aurora-navy/80 mb-1">Fecha de fin</label>
              <input id="promo-end" type="date" min={form.startDate || undefined} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="w-full px-3 py-2 border border-aurora-navy/15 rounded-lg text-sm" />
            </div>
          </div>
          <p className="text-xs text-aurora-navy/55">Si dejás las fechas vacías, la promoción rige hasta que la desactives. La fecha de fin incluye todo ese día.</p>

          <div className="flex gap-3 pt-2">
            <button onClick={handleSubmit} disabled={saving} className="px-5 py-2 bg-aurora-terracotta text-white text-sm font-medium rounded-lg hover:bg-aurora-terracottaDark transition-colors disabled:opacity-50">
              {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear promoción'}
            </button>
            {editingId && (
              <button onClick={resetForm} className="px-5 py-2 bg-aurora-cream text-aurora-navy text-sm font-medium rounded-lg hover:bg-aurora-creamDark transition-colors">
                Cancelar
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fadeInUp">
      <h2 className="font-display text-2xl font-medium text-aurora-navy mb-6">{activeSection === 'historial' ? 'Historial de Promociones' : 'Promociones Activas'}</h2>

      <div className="flex flex-wrap gap-3 mb-6">
        <select aria-label="Filtrar por tipo" value={filterType} onChange={(e) => setFilterType(e.target.value)} className="px-3 py-2 border border-aurora-navy/15 rounded-lg text-sm">
          <option value="all">Todos los tipos</option>
          {Object.entries(TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        {activeSection === 'historial' && (
          <select aria-label="Filtrar por estado" value={filterActive} onChange={(e) => setFilterActive(e.target.value)} className="px-3 py-2 border border-aurora-navy/15 rounded-lg text-sm">
            <option value="all">Todos los estados</option>
            <option value="active">Activas</option>
            <option value="inactive">Inactivas</option>
          </select>
        )}
      </div>

      <div className="space-y-4">
        {filteredPromotions
          .filter((p) => (activeSection === 'activas' ? p.active : true))
          .map((promo) => (
            <div key={promo.id} className="rounded-2xl bg-white p-5 shadow-aurora-sm ring-1 ring-aurora-navy/5">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h3 className="font-semibold text-aurora-navy">{promo.name}</h3>
                  <p className="text-xs text-aurora-navy/50">{TYPE_LABELS[promo.promotionType]}</p>
                </div>
                <span className={`px-2 py-1 text-xs font-semibold rounded-full ${isExpired(promo) ? 'bg-amber-100 text-amber-800' : promo.active ? 'bg-emerald-100 text-emerald-800' : 'bg-aurora-navy/10 text-aurora-navy/60'}`}>
                  {isExpired(promo) ? 'Vencida' : promo.active ? 'Activa' : 'Inactiva'}
                </span>
              </div>
              {promo.description && <p className="text-sm text-aurora-navy/70 mb-2">{promo.description}</p>}
              <div className="flex flex-wrap gap-4 text-xs text-aurora-navy/50 mb-3">
                {promo.discountPercentage && <span>Descuento: {Number(promo.discountPercentage)}%</span>}
                <span>Suscripción: {promo.idSubscriptionTypes ? subscriptionName(promo.idSubscriptionTypes) : 'Todas'}</span>
                {promo.freeShipping && <span>Envío gratis</span>}
                {promo.couponCode && <span>Cupón: {promo.couponCode}</span>}
                {promo.startDate && <span>Desde: {new Date(promo.startDate).toLocaleDateString('es-AR')}</span>}
                {promo.endDate && <span>Hasta: {new Date(promo.endDate).toLocaleDateString('es-AR')}</span>}
              </div>
              <div className="flex gap-2">
                <button onClick={() => toggleActive(promo)} className="text-xs font-medium px-3 py-1 rounded bg-aurora-cream text-aurora-navy/80 hover:bg-aurora-creamDark">
                  {promo.active ? 'Desactivar' : 'Activar'}
                </button>
                <button onClick={() => loadForEdit(promo)} className="text-xs font-medium px-3 py-1 rounded bg-aurora-navy/10 text-aurora-navy hover:bg-aurora-navy/20">
                  Editar
                </button>
                <button onClick={() => remove(promo.id)} className="text-xs font-medium px-3 py-1 rounded bg-red-50 text-red-600 hover:bg-red-100">
                  Eliminar
                </button>
              </div>
            </div>
          ))}
        {filteredPromotions.length === 0 && (
          <div className="text-center py-16 text-aurora-neutral/50">No hay promociones para mostrar.</div>
        )}
      </div>
    </div>
  );
};

export default ManagePromotionsContent;