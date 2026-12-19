import React from 'react';
import HelpHint from '../common/HelpHint';
import { Link } from 'react-router-dom';
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { FeedbackTrendsData, ReviewHighlight } from '../../types/analytics';

interface FeedbackTrendsContentProps {
  activeSection: string;
  data: FeedbackTrendsData;
  clubId: string;
}

const ReviewCard: React.FC<{ review: ReviewHighlight; positive: boolean }> = ({ review, positive }) => (
  <div className={`border rounded-xl p-4 ${positive ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
    <div className="flex items-center gap-2 mb-2">
      <span className="text-yellow-500 font-bold">{review.rating} ★</span>
      {review.title && <span className="text-sm font-semibold text-aurora-navy">{review.title}</span>}
    </div>
    {review.comment && <p className="text-sm text-aurora-navy/70 line-clamp-3">{review.comment}</p>}
    <p className="text-xs text-aurora-navy/40 mt-2">
      {review.reviewDate ? new Date(review.reviewDate).toLocaleDateString('es-AR') : ''}
    </p>
  </div>
);

const FeedbackTrendsContent: React.FC<FeedbackTrendsContentProps> = ({ activeSection, data, clubId }) => {
  if (activeSection === 'rating') {
    const evo = data.ratingEvolution;
    const best = [...evo].sort((a, b) => b.avgRating - a.avgRating)[0];
    const worst = [...evo].sort((a, b) => a.avgRating - b.avgRating)[0];
    const lastMonth = evo[evo.length - 1];
    const historicAvg = evo.length > 0 ? evo.reduce((s, r) => s + r.avgRating, 0) / evo.length : 0;
    const ratingDist = data.ratingDistribution ?? [];
    const total = ratingDist.reduce((sum, r) => sum + r.count, 0);
    const nps = data.nps === null || data.nps === undefined ? '—' : String(data.nps);

    return (
      <div className="space-y-6">
        <h2 className="font-display text-xl font-medium text-aurora-navy">Tendencias de Rating</h2>
        <HelpHint className="-mt-3">Cómo cambia la opinión de tus clientes con el tiempo. Si baja, mirá las reseñas peores para entender por qué.</HelpHint>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="border border-aurora-terracotta/20 bg-aurora-terracotta/10 rounded-xl px-5 py-4">
            <p className="text-xs text-aurora-terracottaDark uppercase tracking-wide mb-1">Tasa de conversión a reseña</p>
            <p className="text-3xl font-bold text-aurora-terracottaDark">{data.reviewConversionRate}%</p>
            <p className="text-xs text-aurora-terracottaDark/80 mt-1">de suscriptores dejaron una reseña</p>
          </div>
          <div className="border border-aurora-gold/40 bg-aurora-gold/10 rounded-xl px-5 py-4">
            <p className="text-xs text-aurora-navy/70 uppercase tracking-wide mb-1">NPS de tus reseñas</p>
            <p className="text-3xl font-bold text-aurora-navy">{nps}</p>
            <p className="text-xs text-aurora-navy/60 mt-1">% de reseñas de 4-5★ menos % de 1-2★</p>
          </div>
          {lastMonth && (
            <div className={`rounded-xl px-5 py-4 border ${lastMonth.avgRating >= historicAvg ? 'border-green-200 bg-green-50' : 'border-orange-200 bg-orange-50'}`}>
              <p className={`text-xs uppercase tracking-wide mb-1 ${lastMonth.avgRating >= historicAvg ? 'text-green-600' : 'text-orange-600'}`}>
                Último mes vs promedio histórico
              </p>
              <p className={`text-3xl font-bold ${lastMonth.avgRating >= historicAvg ? 'text-green-700' : 'text-orange-700'}`}>
                {lastMonth.avgRating.toFixed(1)} ★
              </p>
              <p className={`text-xs mt-1 ${lastMonth.avgRating >= historicAvg ? 'text-green-500' : 'text-orange-500'}`}>
                {lastMonth.avgRating >= historicAvg ? '▲' : '▼'} histórico: {historicAvg.toFixed(1)} ★
              </p>
            </div>
          )}
        </div>
        <div>
          <h3 className="text-base font-semibold text-aurora-navy/80 mb-1">Rating promedio por mes (12 meses)</h3>
          <HelpHint className="mb-3">Promedio de estrellas de las reseñas de cada mes. El máximo es 5.</HelpHint>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={evo}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 5]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="avgRating" stroke="#f59e0b" strokeWidth={2} dot={{ r: 4 }} name="Rating promedio" />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {best && (
            <div className="border border-green-200 bg-green-50 rounded-xl p-5">
              <p className="text-xs text-green-600 uppercase tracking-wide mb-1">Mes con mejor rating</p>
              <p className="text-2xl font-bold text-green-700">{best.month}</p>
              <p className="text-sm text-green-600 mt-1">{best.avgRating.toFixed(1)} ★ promedio</p>
            </div>
          )}
          {worst && (
            <div className="border border-red-200 bg-red-50 rounded-xl p-5">
              <p className="text-xs text-red-600 uppercase tracking-wide mb-1">Mes con peor rating</p>
              <p className="text-2xl font-bold text-red-700">{worst.month}</p>
              <p className="text-sm text-red-600 mt-1">{worst.avgRating.toFixed(1)} ★ promedio</p>
            </div>
          )}
        </div>
        <div>
          <h3 className="text-base font-semibold text-aurora-navy/80 mb-1">Distribución de ratings</h3>
          <HelpHint className="mb-3">Cuántas reseñas recibiste con cada cantidad de estrellas.</HelpHint>
          <div className="space-y-2">
            {ratingDist.map((r) => (
              <div key={r.star} className="flex items-center gap-3">
                <span className="text-sm text-aurora-navy/80 w-8 flex-shrink-0">{r.star} ★</span>
                <div className="flex-1 bg-aurora-cream rounded-full h-3">
                  <div
                    className="bg-yellow-400 h-3 rounded-full transition-all"
                    style={{ width: total > 0 ? `${(r.count / total) * 100}%` : '0%' }}
                  />
                </div>
                <span className="text-xs text-aurora-navy/50 w-8 text-right">{r.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (activeSection === 'altas-bajas') {
    const flux = data.subscriberFlux;
    const netByMonth = flux.map((r) => ({ ...r, neto: r.newSubs - r.cancelledSubs }));
    const bestNet = [...netByMonth].sort((a, b) => b.neto - a.neto)[0];
    const worstNet = [...netByMonth].sort((a, b) => a.neto - b.neto)[0];

    return (
      <div className="space-y-6">
        <h2 className="font-display text-xl font-medium text-aurora-navy">Altas y Bajas de Suscriptores</h2>
        <HelpHint className="-mt-3">Altas son los clientes que se suman y bajas los que se van. Si las bajas superan a las altas, tu club se achica.</HelpHint>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {bestNet && (
            <div className="border border-green-200 bg-green-50 rounded-xl p-5">
              <p className="text-xs text-green-600 uppercase tracking-wide mb-1">Mayor crecimiento neto</p>
              <p className="text-2xl font-bold text-green-700">{bestNet.month}</p>
              <p className="text-sm text-green-600 mt-1">+{bestNet.neto} suscriptores netos</p>
            </div>
          )}
          {worstNet && (
            <div className="border border-red-200 bg-red-50 rounded-xl p-5">
              <p className="text-xs text-red-600 uppercase tracking-wide mb-1">Mayor pérdida neta</p>
              <p className="text-2xl font-bold text-red-700">{worstNet.month}</p>
              <p className="text-sm text-red-600 mt-1">{worstNet.neto} suscriptores netos</p>
            </div>
          )}
        </div>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={flux}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="month" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="newSubs" name="Altas" fill="#10b981" radius={[4, 4, 0, 0]} />
            <Bar dataKey="cancelledSubs" name="Bajas" fill="#ef4444" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <div>
          <h3 className="text-base font-semibold text-aurora-navy/80 mb-1">Detalle mes a mes</h3>
          <HelpHint className="mb-3">Altas y bajas de cada mes en formato tabla.</HelpHint>
          <div className="overflow-x-auto rounded-xl border border-aurora-navy/10">
            <table className="min-w-full divide-y divide-aurora-navy/10 text-sm">
              <thead>
                <tr className="bg-aurora-cream">
                  <th className="px-4 py-3 text-left text-xs font-medium text-aurora-navy/50 uppercase">Mes</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-aurora-navy/50 uppercase">Altas</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-aurora-navy/50 uppercase">Bajas</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-aurora-navy/50 uppercase">Saldo neto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aurora-navy/10">
                {netByMonth.map((r) => (
                  <tr key={r.month} className="hover:bg-aurora-cream">
                    <td className="px-4 py-2 text-aurora-navy/80">{r.month}</td>
                    <td className="px-4 py-2 text-right font-medium text-green-600">{r.newSubs}</td>
                    <td className="px-4 py-2 text-right font-medium text-red-500">{r.cancelledSubs}</td>
                    <td className={`px-4 py-2 text-right font-bold ${r.neto > 0 ? 'text-green-600' : r.neto < 0 ? 'text-red-500' : 'text-aurora-navy/40'}`}>
                      {r.neto > 0 ? '+' : ''}{r.neto}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (activeSection === 'destacadas') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-medium text-aurora-navy">Reseñas Destacadas</h2>
            <HelpHint className="mt-1">Las mejores y las peores reseñas, para aprender de lo que funciona y corregir lo que no.</HelpHint>
          </div>
          <Link
            to={`/entrepreneur/club/${clubId}/moderate-reviews`}
            className="text-sm text-aurora-terracotta hover:underline font-medium"
          >
            Ir a Moderar Reseñas →
          </Link>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-green-700 mb-3">Las mejores</h3>
          {data.topReviews.length === 0 ? (
            <p className="text-aurora-navy/50 text-sm">No hay reseñas positivas registradas.</p>
          ) : (
            <div className="space-y-3">
              {data.topReviews.map((r) => <ReviewCard key={r.id} review={r} positive={true} />)}
            </div>
          )}
        </div>
        <div>
          <h3 className="text-sm font-semibold text-red-700 mb-3">Las peores</h3>
          {data.bottomReviews.length === 0 ? (
            <p className="text-aurora-navy/50 text-sm">No hay reseñas negativas registradas.</p>
          ) : (
            <div className="space-y-3">
              {data.bottomReviews.map((r) => <ReviewCard key={r.id} review={r} positive={false} />)}
            </div>
          )}
        </div>
        {[...data.topReviews, ...data.bottomReviews].filter((r) => r.mediaUrl).length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-aurora-navy/80 mb-3">Reseñas con multimedia</h3>
            <div className="space-y-3">
              {[...data.topReviews, ...data.bottomReviews]
                .filter((r) => r.mediaUrl)
                .map((r) => <ReviewCard key={`media-${r.id}`} review={r} positive={r.rating >= 4} />)}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeSection === 'palabras') {
    const words = data.frequentWords;
    const max = words[0]?.count ?? 1;
    const top10 = words.slice(0, 10);
    const posWords = [...data.topReviews].flatMap((r) =>
      (r.comment ?? '').toLowerCase().split(/\s+/).filter((w) => w.length > 3)
    );
    const negWords = [...data.bottomReviews].flatMap((r) =>
      (r.comment ?? '').toLowerCase().split(/\s+/).filter((w) => w.length > 3)
    );
    const countWords = (arr: string[]) => {
      const map: Record<string, number> = {};
      arr.forEach((w) => { map[w] = (map[w] ?? 0) + 1; });
      return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 6);
    };
    const posTop = countWords(posWords);
    const negTop = countWords(negWords);

    return (
      <div className="space-y-6">
        <h2 className="font-display text-xl font-medium text-aurora-navy">Palabras Frecuentes en Reseñas</h2>
        <HelpHint className="-mt-3">Las palabras que más se repiten en las opiniones. Sirven para saber qué valoran y qué critican.</HelpHint>
        {words.length === 0 ? (
          <p className="text-aurora-navy/50 text-sm">No hay suficientes reseñas para analizar palabras.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-3 items-end">
              {words.map((w) => {
                const size = 12 + Math.round((w.count / max) * 20);
                return (
                  <span
                    key={w.word}
                    className="px-3 py-1 bg-aurora-terracotta/10 text-aurora-terracottaDark rounded-full font-medium"
                    style={{ fontSize: `${size}px` }}
                    title={`${w.count} apariciones`}
                  >
                    {w.word}
                  </span>
                );
              })}
            </div>
            <div>
              <h3 className="text-base font-semibold text-aurora-navy/80 mb-1">Top 10 palabras</h3>
          <HelpHint className="mb-3">Las 10 palabras más usadas por tus clientes.</HelpHint>
              <div className="space-y-2">
                {top10.map((w) => (
                  <div key={w.word} className="flex items-center gap-3">
                    <span className="text-sm text-aurora-navy/80 w-28 flex-shrink-0 font-medium">{w.word}</span>
                    <div className="flex-1 bg-aurora-cream rounded-full h-3">
                      <div className="bg-aurora-terracotta h-3 rounded-full" style={{ width: `${(w.count / max) * 100}%` }} />
                    </div>
                    <span className="text-xs text-aurora-navy/50 w-8 text-right">{w.count}</span>
                  </div>
                ))}
              </div>
            </div>
            {(posTop.length > 0 || negTop.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-sm font-semibold text-green-700 mb-3">Palabras en reseñas 4-5 ★</h3>
                  <div className="space-y-2">
                    {posTop.map(([word, count]) => (
                      <div key={word} className="flex items-center justify-between border border-green-100 bg-green-50 rounded-lg px-3 py-2">
                        <span className="text-sm text-aurora-navy/80">{word}</span>
                        <span className="text-xs font-semibold text-green-700">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-red-700 mb-3">Palabras en reseñas 1-2 ★</h3>
                  <div className="space-y-2">
                    {negTop.map(([word, count]) => (
                      <div key={word} className="flex items-center justify-between border border-red-100 bg-red-50 rounded-lg px-3 py-2">
                        <span className="text-sm text-aurora-navy/80">{word}</span>
                        <span className="text-xs font-semibold text-red-700">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  if (activeSection === 'media') {
    const allReviews = [...data.topReviews, ...data.bottomReviews];
    const conMedia = allReviews.filter((r) => r.mediaUrl);
    const sinMedia = allReviews.filter((r) => !r.mediaUrl);
    const total = allReviews.length;
    const pctConMedia = total > 0 ? ((conMedia.length / total) * 100).toFixed(1) : '0.0';
    const galeria = conMedia.slice(0, 12);

    return (
      <div className="space-y-6">
        <h2 className="font-display text-xl font-medium text-aurora-navy">Reseñas con Media</h2>
        <HelpHint className="-mt-3">Reseñas donde tus clientes subieron fotos o videos de su caja.</HelpHint>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="border border-aurora-terracotta/20 bg-aurora-terracotta/10 rounded-xl p-5">
            <p className="text-xs text-aurora-terracottaDark uppercase tracking-wide mb-1">Con multimedia</p>
            <p className="text-3xl font-bold text-aurora-terracottaDark">{conMedia.length}</p>
            <p className="text-xs text-aurora-terracottaDark/80 mt-1">{pctConMedia}% del total</p>
          </div>
          <div className="border border-aurora-navy/10 rounded-xl p-5 bg-white shadow-aurora-sm">
            <p className="text-xs text-aurora-navy/50 uppercase tracking-wide mb-1">Sin multimedia</p>
            <p className="text-3xl font-bold text-aurora-navy">{sinMedia.length}</p>
          </div>
          <div className="border border-aurora-navy/10 rounded-xl p-5 bg-white shadow-aurora-sm">
            <p className="text-xs text-aurora-navy/50 uppercase tracking-wide mb-1">Total de la muestra</p>
            <p className="text-3xl font-bold text-aurora-navy">{total}</p>
          </div>
        </div>
        {galeria.length === 0 ? (
          <p className="text-aurora-navy/50 text-sm">No hay reseñas con multimedia en la muestra actual.</p>
        ) : (
          <div>
            <h3 className="text-base font-semibold text-aurora-navy/80 mb-1">Galería (hasta 12)</h3>
          <HelpHint className="mb-3">Las últimas imágenes y videos que subieron tus clientes.</HelpHint>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {galeria.map((r) => (
                <div key={r.id} className="border border-aurora-navy/10 rounded-xl overflow-hidden bg-white">
                  <a href={r.mediaUrl!} target="_blank" rel="noopener noreferrer">
                    <img
                      src={r.mediaUrl!}
                      alt={r.title ?? 'Reseña con media'}
                      className="w-full h-28 object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  </a>
                  <div className="p-2">
                    <span className="text-xs font-semibold text-yellow-500">{r.rating} ★</span>
                    {r.title && <p className="text-xs text-aurora-navy/70 truncate mt-0.5">{r.title}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
};

export default FeedbackTrendsContent;