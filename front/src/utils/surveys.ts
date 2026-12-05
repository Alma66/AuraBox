import api, { getResponseData } from '../api/config';

export interface PendingSurvey {
  shipmentId: number;
  clubId: number;
  clubName: string;
  boxMonthYear: string | null;
}

export interface SurveyShipment extends PendingSurvey {
  answered: boolean;
}

export interface SurveyPayload {
  idShipment: number;
  overallRating: number;
  productsRating: number;
  packagingRating: number;
  onTime: boolean;
  wouldRecommend: boolean;
  comment?: string;
}

export interface SurveySummary {
  total: number;
  averages: { overall: number; products: number; packaging: number };
  onTimePercent: number;
  recommendPercent: number;
  recentComments: { id: number; rating: number; comment: string; createdAt: string }[];
}

export const fetchSurveyShipment = async (shipmentId: number): Promise<SurveyShipment> => {
  const response = await api.get(`/surveys/shipment/${shipmentId}`);
  return getResponseData(response) as SurveyShipment;
};

export const fetchPendingSurveys = async (): Promise<PendingSurvey[]> => {
  const response = await api.get('/surveys/pending');
  const data = getResponseData(response) as PendingSurvey[] | undefined;
  return Array.isArray(data) ? data : [];
};

export const submitSurvey = async (payload: SurveyPayload): Promise<void> => {
  await api.post('/surveys', payload);
};

export const fetchSurveySummary = async (clubId: number): Promise<SurveySummary> => {
  const response = await api.get(`/surveys/club/${clubId}/summary`);
  return getResponseData(response) as SurveySummary;
};

const MONTH_NAMES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export const formatBoxMonth = (boxMonthYear: string | null): string => {
  const match = /^(\d{4})-(\d{2})$/.exec(boxMonthYear ?? '');
  if (!match) return '';
  const month = Number(match[2]);
  if (month < 1 || month > 12) return '';
  return `${MONTH_NAMES[month - 1]} ${match[1]}`;
};