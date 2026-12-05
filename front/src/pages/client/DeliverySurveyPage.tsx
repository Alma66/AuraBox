import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { fetchSurveyShipment, formatBoxMonth, submitSurvey, SurveyShipment } from '../../utils/surveys';

interface StarsProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
}

const Stars: React.FC<StarsProps> = ({ label, value, onChange }) => (
  <div>
    <p className="mb-2 text-sm font-semibold text-aurora-navy">{label}</p>
    <div className="flex gap-1" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} de 5`}
          onClick={() => onChange(star)}
          className={`h-11 w-11 rounded-full text-2xl transition-colors ${
            star <= value ? 'bg-aurora-gold/40 text-aurora-terracotta' : 'bg-aurora-navy/5 text-aurora-navy/30 hover:bg-aurora-navy/10'
          }`}
        >
          ★
        </button>
      ))}
    </div>
  </div>
);

interface YesNoProps {
  label: string;
  value: boolean | null;
  onChange: (value: boolean) => void;
}

const YesNo: React.FC<YesNoProps> = ({ label, value, onChange }) => (
  <div>
    <p className="mb-2 text-sm font-semibold text-aurora-navy">{label}</p>
    <div className="flex gap-2" role="radiogroup" aria-label={label}>
      {[
        { text: 'Sí', option: true },
        { text: 'No', option: false },
      ].map(({ text, option }) => (
        <button
          key={text}
          type="button"
          role="radio"
          aria-checked={value === option}
          onClick={() => onChange(option)}
          className={`rounded-full px-6 py-2.5 text-sm font-semibold transition-colors ${
            value === option ? 'bg-aurora-navy text-white' : 'bg-aurora-navy/5 text-aurora-navy hover:bg-aurora-navy/10'
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  </div>
);

const DeliverySurveyPage: React.FC = () => {
  const { shipmentId } = useParams();
  const navigate = useNavigate();
  const [shipment, setShipment] = useState<SurveyShipment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [overall, setOverall] = useState(0);
  const [products, setProducts] = useState(0);
  const [packaging, setPackaging] = useState(0);
  const [onTime, setOnTime] = useState<boolean | null>(null);
  const [recommend, setRecommend] = useState<boolean | null>(null);
  const [comment, setComment] = useState('');

  useEffect(() => {
    const id = Number(shipmentId);
    if (!Number.isInteger(id) || id <= 0) {
      setError('El enlace de la encuesta no es válido.');
      setLoading(false);
      return;
    }
    fetchSurveyShipment(id)
      .then(setShipment)
      .catch(() => setError('No pudimos abrir esta encuesta. Puede que la caja todavía no figure como entregada.'))
      .finally(() => setLoading(false));
  }, [shipmentId]);

  const ready = overall > 0 && products > 0 && packaging > 0 && onTime !== null && recommend !== null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!shipment || !ready || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await submitSurvey({
        idShipment: shipment.shipmentId,
        overallRating: overall,
        productsRating: products,
        packagingRating: packaging,
        onTime: onTime as boolean,
        wouldRecommend: recommend as boolean,
        comment: comment.trim() || undefined,
      });
      setDone(true);
    } catch {
      setError('No pudimos enviar tu encuesta. Probá de nuevo en un momento.');
    } finally {
      setSubmitting(false);
    }
  };

  const boxLabel = shipment ? formatBoxMonth(shipment.boxMonthYear) : '';

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-6 sm:py-10">
      {loading && <div className="h-64 animate-pulse rounded-3xl bg-white" aria-busy="true" />}

      {!loading && error && !shipment && (
        <div className="rounded-3xl bg-white p-8 text-center shadow-aurora-sm ring-1 ring-aurora-navy/5">
          <p role="alert" className="text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => navigate('/customer/orders')}
            className="mt-5 rounded-full bg-aurora-navy px-6 py-2.5 text-sm font-semibold text-white"
          >
            Ver mis cajas
          </button>
        </div>
      )}

      {!loading && shipment && (shipment.answered || done) && (
        <div className="rounded-3xl bg-white p-8 text-center shadow-aurora-sm ring-1 ring-aurora-navy/5">
          <h1 className="font-display text-2xl font-medium text-aurora-navy">
            {done ? '¡Gracias por contarnos!' : 'Ya respondiste esta encuesta'}
          </h1>
          <p className="mt-2 text-sm text-aurora-navy/70">
            {done
              ? `Tu opinión ayuda a ${shipment.clubName} a mejorar cada caja.`
              : 'Solo se puede responder una vez por caja.'}
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/customer/reviews"
              className="rounded-full bg-aurora-terracotta px-6 py-2.5 text-sm font-semibold text-white hover:bg-aurora-terracottaDark"
            >
              Dejar una reseña pública
            </Link>
            <Link
              to="/customer/orders"
              className="rounded-full border border-aurora-navy/20 px-6 py-2.5 text-sm font-semibold text-aurora-navy hover:bg-white"
            >
              Ver mis cajas
            </Link>
          </div>
        </div>
      )}

      {!loading && shipment && !shipment.answered && !done && (
        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-3xl bg-white p-6 shadow-aurora-sm ring-1 ring-aurora-navy/5 sm:p-8"
        >
          <div>
            <h1 className="font-display text-2xl font-medium text-aurora-navy sm:text-3xl">¿Cómo fue tu caja?</h1>
            <p className="mt-1 text-sm text-aurora-navy/70">
              {shipment.clubName}
              {boxLabel ? ` · ${boxLabel}` : ''}. Son 5 preguntas y te lleva un minuto.
            </p>
          </div>

          <Stars label="Experiencia general" value={overall} onChange={setOverall} />
          <Stars label="Productos de la caja" value={products} onChange={setProducts} />
          <Stars label="Packaging y presentación" value={packaging} onChange={setPackaging} />
          <YesNo label="¿Llegó en el tiempo prometido?" value={onTime} onChange={setOnTime} />
          <YesNo label="¿Recomendarías este club?" value={recommend} onChange={setRecommend} />

          <div>
            <label htmlFor="survey-comment" className="mb-2 block text-sm font-semibold text-aurora-navy">
              Comentario (opcional)
            </label>
            <textarea
              id="survey-comment"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              maxLength={1000}
              rows={4}
              placeholder="Contanos qué te gustó o qué mejorarías. El club lo ve de forma anónima."
              className="w-full rounded-2xl border border-aurora-navy/15 px-4 py-3 text-sm text-aurora-navy focus:border-aurora-terracotta focus:outline-none focus:ring-2 focus:ring-aurora-terracotta/30"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!ready || submitting}
            className="w-full rounded-full bg-aurora-terracotta px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-aurora-terracottaDark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Enviando...' : 'Enviar encuesta'}
          </button>
        </form>
      )}
    </div>
  );
};

export default DeliverySurveyPage;