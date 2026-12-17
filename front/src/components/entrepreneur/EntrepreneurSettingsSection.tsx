import React, { useState, useEffect, useCallback } from 'react';
import api, { getResponseData } from '../../api/config';

interface EntrepreneurSettingsSectionProps {
  clubId: string;
}

const EntrepreneurSettingsSection: React.FC<EntrepreneurSettingsSectionProps> = ({ clubId }) => {
  const [contactEmail, setContactEmail] = useState('');
  const [whatsappContact, setWhatsappContact] = useState('');
  const [shippingWindowStartDay, setShippingWindowStartDay] = useState('');
  const [shippingWindowEndDay, setShippingWindowEndDay] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    try {
      const clubRes = await api.get(`/clubs/${clubId}`);
      const clubData = getResponseData(clubRes);
      setContactEmail(clubData.contactEmail || '');
      setWhatsappContact(clubData.whatsappContact || '');
      setShippingWindowStartDay(clubData.shippingWindowStartDay ? String(clubData.shippingWindowStartDay) : '');
      setShippingWindowEndDay(clubData.shippingWindowEndDay ? String(clubData.shippingWindowEndDay) : '');
    } catch {
      setError('No se pudo cargar la configuración del club');
    } finally {
      setLoading(false);
    }
  }, [clubId]);

  useEffect(() => {
    load();
  }, [load]);

  const showFeedback = (successMsg?: string, errorMsg?: string) => {
    setSuccess(successMsg || '');
    setError(errorMsg || '');
    if (successMsg) setTimeout(() => setSuccess(''), 3000);
  };

  const handleSaveContact = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await api.put(`/clubs/${clubId}`, {
        contactEmail: contactEmail.trim() || undefined,
        whatsappContact: whatsappContact.trim() || undefined,
        shippingWindowStartDay: shippingWindowStartDay ? parseInt(shippingWindowStartDay) : undefined,
        shippingWindowEndDay: shippingWindowEndDay ? parseInt(shippingWindowEndDay) : undefined,
      });
      showFeedback('Configuración guardada correctamente');
    } catch {
      showFeedback(undefined, 'Error al guardar la configuración');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-aurora-navy/60">Cargando configuración...</p>;

  return (
    <div className="space-y-8">
      <h2 className="text-2xl font-serif font-bold text-aurora-navy mb-2">Configuración</h2>

      {error && <p className="text-red-600 text-sm bg-red-50 p-2 rounded-lg">{error}</p>}
      {success && <p className="text-green-600 text-sm bg-green-50 p-2 rounded-lg">{success}</p>}

      <div className="bg-white p-6 rounded-xl shadow-aurora-sm border border-aurora-navy/10">
        <h3 className="text-xl font-semibold text-aurora-navy mb-4">Idioma</h3>
        <p className="text-aurora-navy/80">Español (Argentina)</p>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-aurora-sm border border-aurora-navy/10">
        <h3 className="text-xl font-semibold text-aurora-navy mb-4">Contacto del Club</h3>
        <p className="text-aurora-navy/60 text-sm mb-4">
          Estos datos se muestran a los suscriptores para consultas sobre tu club.
        </p>
        <div className="space-y-4 max-w-sm">
          <div>
            <label className="block text-sm font-medium text-aurora-navy">Email de contacto</label>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="mt-1 block w-full rounded-lg border-aurora-navy/15 shadow-sm focus:border-aurora-navy focus:ring-aurora-navy sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-aurora-navy">WhatsApp</label>
            <input
              type="text"
              value={whatsappContact}
              onChange={(e) => setWhatsappContact(e.target.value)}
              placeholder="Ej: +5491122334455"
              className="mt-1 block w-full rounded-lg border-aurora-navy/15 shadow-sm focus:border-aurora-navy focus:ring-aurora-navy sm:text-sm"
            />
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-aurora-sm border border-aurora-navy/10">
        <h3 className="text-xl font-semibold text-aurora-navy mb-4">Ventana de Envíos Mensual</h3>
        <p className="text-aurora-navy/60 text-sm mb-4">
          Definí entre qué días del mes se despachan las cajas de tu club.
        </p>
        <div className="flex gap-4 max-w-sm">
          <div className="flex-1">
            <label className="block text-sm font-medium text-aurora-navy">Día de inicio</label>
            <input
              type="number"
              min={1}
              max={31}
              value={shippingWindowStartDay}
              onChange={(e) => setShippingWindowStartDay(e.target.value)}
              className="mt-1 block w-full rounded-lg border-aurora-navy/15 shadow-sm focus:border-aurora-navy focus:ring-aurora-navy sm:text-sm"
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium text-aurora-navy">Día de fin</label>
            <input
              type="number"
              min={1}
              max={31}
              value={shippingWindowEndDay}
              onChange={(e) => setShippingWindowEndDay(e.target.value)}
              className="mt-1 block w-full rounded-lg border-aurora-navy/15 shadow-sm focus:border-aurora-navy focus:ring-aurora-navy sm:text-sm"
            />
          </div>
        </div>
        <button
          onClick={handleSaveContact}
          disabled={saving}
          className={`mt-4 bg-aurora-navy text-white px-6 py-2 rounded-lg hover:bg-aurora-navy/90 transition-colors duration-200 text-sm font-semibold ${saving ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          {saving ? 'Guardando...' : 'Guardar Contacto y Envíos'}
        </button>
      </div>

      <div className="bg-aurora-cream p-5 rounded-xl border border-aurora-navy/10 text-sm text-aurora-navy/70">
        Los métodos de pago se configuran en el menú Configuración del club, pestaña Cobros. Las empresas de envío y los riders se administran desde Envíos.
      </div>
    </div>
  );
};

export default EntrepreneurSettingsSection;