export type PromotionType = 'Descuento_Temporal' | 'Envio_Gratis' | 'Cupon_Proxima';

export interface Promotion {
  id: number;
  idClub: number;
  name: string;
  description?: string | null;
  promotionType: PromotionType;
  discountPercentage?: string | null;
  idSubscriptionTypes?: number | null;
  freeShipping: boolean;
  couponCode?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  active: boolean;
  createdAt: string;
  createdBy?: number | null;
}