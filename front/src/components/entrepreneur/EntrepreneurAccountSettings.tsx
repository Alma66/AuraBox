import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { getResponseData } from '../../api/config';
import { deliverJson } from '../../utils/exportData';

const cardClass = 'rounded-2xl border border-aurora-navy/10 bg-white p-6';

const EntrepreneurAccountSettings: React.FC = () => {
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const response = await api.get('/entrepreneurs/me/export');
      const result = await deliverJson('aurabox-mis-datos', getResponseData(response));
      toast.success(result === 'copied' ? 'Copiamos tus datos al portapapeles' : 'Descargamos tus datos');
    } catch (error: any) {
      const status = error?.response?.status;
      toast.error(status === 429 ? 'Esperá un minuto antes de pedir tus datos de nuevo' : 'No se pudieron exportar tus datos');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-display text-2xl font-medium text-aurora-navy">Mi cuenta</h3>
        <p className="mt-1 text-sm text-aurora-navy/60">Preferencias personales. Más abajo está la configuración de tu club.</p>
      </div>

      <section className={cardClass} aria-labelledby="ent-settings-region">
        <h4 id="ent-settings-region" className="mb-3 font-display text-lg font-semibold text-aurora-navy">
          Idioma y región
        </h4>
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

      <section className={cardClass} aria-labelledby="ent-settings-privacy">
        <h4 id="ent-settings-privacy" className="mb-2 font-display text-lg font-semibold text-aurora-navy">
          Privacidad y datos
        </h4>
        <p className="mb-4 text-sm text-aurora-navy/60">
          Tenés derecho a acceder a tus datos personales (Ley 25.326). Podés pedir una copia con tu perfil, los datos de tu club y tus matrículas.
        </p>
        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className="min-h-[44px] rounded-full border border-aurora-navy/20 px-6 text-sm font-semibold text-aurora-navy transition-colors hover:bg-aurora-cream disabled:cursor-not-allowed disabled:opacity-50"
        >
          {exporting ? 'Preparando…' : 'Descargar mis datos'}
        </button>
        <p className="mt-4 text-xs text-aurora-navy/50">Para desactivar tu cuenta, entrá en la pestaña Seguridad.</p>
      </section>

      <section className={cardClass} aria-labelledby="ent-settings-help">
        <h4 id="ent-settings-help" className="mb-3 font-display text-lg font-semibold text-aurora-navy">
          Ayuda y normas
        </h4>
        <ul className="grid gap-1 sm:grid-cols-3">
          <li>
            <Link to="/faq" className="flex min-h-[44px] items-center text-sm font-semibold text-aurora-terracotta hover:underline">
              Preguntas frecuentes
            </Link>
          </li>
          <li>
            <Link to="/contact" className="flex min-h-[44px] items-center text-sm font-semibold text-aurora-terracotta hover:underline">
              Contactar a AuraBox
            </Link>
          </li>
          <li>
            <Link to="/platform-rules" className="flex min-h-[44px] items-center text-sm font-semibold text-aurora-terracotta hover:underline">
              Reglas de la plataforma
            </Link>
          </li>
        </ul>
      </section>
    </div>
  );
};

export default EntrepreneurAccountSettings;