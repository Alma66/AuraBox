import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import Slider from 'react-slick';
import Cropper from 'react-easy-crop';
import api, { getResponseData } from '../../../../api/config';
import { useAuth } from '../../../../App';
import { Club } from '../../../../types/club';
import { SubscriptionPlan as SubscriptionPlanCardType } from '../../../../components/club/SubscriptionPlanCard';
import SubscriptionPlanCard from '../../../../components/club/SubscriptionPlanCard';
import ClubSocialMedia, { SocialMediaLinks } from '../../../../components/club/ClubSocialMedia';
import ClubLegalInfo from '../../../../components/club/ClubLegalInfo';
import ClubPaymentShippingInfo from '../../../../components/club/ClubPaymentShippingInfo';
import ClubFeaturedReviews from '../../../../components/club/ClubFeaturedReviews';
import { LegalSection } from '../../../../types/legalSection';
import SafeImage from '../../../../components/common/SafeImage';
import Reveal from '../../../../components/common/Reveal';

const bannerSliderSettings = {
  dots: false,
  infinite: true,
  speed: 500,
  slidesToShow: 1,
  slidesToScroll: 1,
  autoplay: true,
  autoplaySpeed: 4000,
  arrows: false,
  fade: true,
  cssEase: 'linear',
};

interface SocialNetworkRaw {
  id: number;
  networkType: string;
  profileUrl: string;
}

interface ClubData extends Club {
  isOwner?: boolean;
  categories?: { id: number; name: string }[];
  socialNetworksRaw?: SocialNetworkRaw[];
  bannerImagesRaw?: { id: number; imageUrl: string; description?: string }[];
  historyImageRaw?: { id: number; imageUrl: string }[];
  logoUrl?: string;
  logoImage?: string;
}

type CropTarget = 'logo' | 'banner' | 'history';

interface CropState {
  target: CropTarget;
  imageSrc: string;
  crop: { x: number; y: number };
  zoom: number;
  croppedAreaPixels: any;
  aspect: number;
}

const NETWORK_TYPES = [
  { key: 'instagram', label: 'Instagram' },
  { key: 'facebook', label: 'Facebook' },
  { key: 'twitter', label: 'Twitter / X' },
  { key: 'tiktok', label: 'TikTok' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'pinterest', label: 'Pinterest' },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'website', label: 'Sitio Web' },
];

const FALLBACK_ASPECT_RATIOS: Record<CropTarget, number> = {
  logo: 1,
  banner: 16 / 5,
  history: 4 / 3,
};

const MAX_IMAGE_SIZE_MB = 8;
const MAX_IMAGE_SIZE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX_BANNERS = 6;
const MAX_DESCRIPTION_LENGTH = 1200;
const URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

const formatMoney = (value: number, currency: string) =>
  `${currency || 'ARS'} ${value.toLocaleString('es-AR', { maximumFractionDigits: 0 })}`;

interface ClubFact {
  label: string;
  value: string;
  hint: string;
}

function validateImageFile(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return 'Formato no permitido. Solo se aceptan imágenes JPG, PNG o WEBP.';
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return `La imagen supera el tamaño máximo permitido de ${MAX_IMAGE_SIZE_MB}MB.`;
  }
  if (file.size === 0) {
    return 'El archivo seleccionado está vacío o dañado.';
  }
  return null;
}

function validateSocialUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return 'Ingresá una URL antes de agregar la red social.';
  if (trimmed.length > 300) return 'La URL es demasiado larga.';
  if (!URL_REGEX.test(trimmed)) {
    return 'La URL no es válida. Debe comenzar con http:// o https:// y tener un formato correcto.';
  }
  try {
    new URL(trimmed);
  } catch {
    return 'La URL ingresada no tiene un formato válido.';
  }
  return null;
}

function getElementAspect(el: HTMLElement | null, fallback: number): number {
  if (!el) return fallback;
  const { width, height } = el.getBoundingClientRect();
  if (!width || !height) return fallback;
  return width / height;
}

async function getCroppedBlob(imageSrc: string, croppedAreaPixels: any): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.src = imageSrc;
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = croppedAreaPixels.width;
      canvas.height = croppedAreaPixels.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('No se pudo procesar la imagen'));
        return;
      }
      ctx.drawImage(
        image,
        croppedAreaPixels.x,
        croppedAreaPixels.y,
        croppedAreaPixels.width,
        croppedAreaPixels.height,
        0,
        0,
        croppedAreaPixels.width,
        croppedAreaPixels.height,
      );
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Canvas is empty'));
        },
        'image/jpeg',
        0.95,
      );
    };
    image.onerror = () => reject(new Error('No se pudo cargar la imagen seleccionada'));
  });
}

const ClubDetailPage: React.FC = () => {
  const { clubId } = useParams<{ clubId: string }>();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const insidePanel = pathname.endsWith('/my-club');
  const { userRole } = useAuth();
  const [club, setClub] = useState<ClubData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingDescription, setEditingDescription] = useState(false);
  const [editDescription, setEditDescription] = useState('');
  const [descriptionError, setDescriptionError] = useState('');
  const [saving, setSaving] = useState(false);
  const [cropState, setCropState] = useState<CropState | null>(null);
  const [cropError, setCropError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [socialNetworks, setSocialNetworks] = useState<SocialNetworkRaw[]>([]);
  const [newSocialType, setNewSocialType] = useState('instagram');
  const [newSocialUrl, setNewSocialUrl] = useState('');
  const [socialUrlError, setSocialUrlError] = useState('');
  const [socialSaving, setSocialSaving] = useState(false);
  const [confirmDeleteBannerId, setConfirmDeleteBannerId] = useState<number | null>(null);
  const [confirmDeleteSocialId, setConfirmDeleteSocialId] = useState<number | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const [legalContent, setLegalContent] = useState<{ termsAndConditions: LegalSection[]; privacyAndSecurityPolicy: LegalSection[] }>({ termsAndConditions: [], privacyAndSecurityPolicy: [] });
  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const historyInputRef = useRef<HTMLInputElement>(null);
  const bannerDisplayRef = useRef<HTMLDivElement>(null);
  const historyDisplayRef = useRef<HTMLDivElement | HTMLImageElement>(null);
  const isOwner = userRole === 'entrepreneur' && !!club?.isOwner;

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadedClubId = useRef<string | undefined>(undefined);

  const fetchClub = useCallback(async () => {
    try {
      if (loadedClubId.current !== clubId) setLoading(true);
      setError('');
      const response = await api.get(`/clubs/${clubId}`);
      const data: ClubData = getResponseData(response);
      setClub(data);
      setEditDescription(data.shortDescription || '');
      setSocialNetworks(data.socialNetworksRaw || []);
      loadedClubId.current = clubId;
    } catch (err: any) {
      setError(err?.response?.status === 404 ? 'not-found' : 'load');
    } finally {
      setLoading(false);
    }
  }, [clubId]);

  useEffect(() => {
    if (clubId) fetchClub();
  }, [clubId, fetchClub]);

  useEffect(() => {
    if (!club?.name) return;
    const previousTitle = document.title;
    document.title = `${club.name} — AuraBox`;
    return () => {
      document.title = previousTitle;
    };
  }, [club?.name]);

  useEffect(() => {
    const fetchLegalContent = async () => {
      if (!clubId) return;
      try {
        const response = await api.get(`/club-legal-content/by-club/${clubId}`);
        const data = getResponseData(response);
        setLegalContent({
          termsAndConditions: data.termsAndConditions ?? [],
          privacyAndSecurityPolicy: data.privacyAndSecurityPolicy ?? [],
        });
      } catch {
        setLegalContent({ termsAndConditions: [], privacyAndSecurityPolicy: [] });
      }
    };
    fetchLegalContent();
  }, [clubId]);

  const openCropper = (target: CropTarget, file: File, aspect: number) => {
    const validationError = validateImageFile(file);
    if (validationError) {
      showToast(validationError, 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCropError('');
      setCropState({
        target,
        imageSrc: reader.result as string,
        crop: { x: 0, y: 0 },
        zoom: 1,
        croppedAreaPixels: null,
        aspect,
      });
    };
    reader.onerror = () => showToast('No se pudo leer el archivo seleccionado.', 'error');
    reader.readAsDataURL(file);
  };

  const handleFileSelect = (target: CropTarget) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (target === 'banner' && (club?.bannerImagesRaw?.length ?? 0) >= MAX_BANNERS) {
      showToast(`Ya alcanzaste el máximo de ${MAX_BANNERS} banners. Eliminá alguno antes de agregar otro.`, 'error');
      e.target.value = '';
      return;
    }
    let aspect = FALLBACK_ASPECT_RATIOS[target];
    if (target === 'banner') {
      aspect = getElementAspect(bannerDisplayRef.current, aspect);
    } else if (target === 'history') {
      aspect = getElementAspect(historyDisplayRef.current, aspect);
    }
    openCropper(target, file, aspect);
    e.target.value = '';
  };

  const handleCropConfirm = async () => {
    if (!cropState || !clubId) return;
    if (!cropState.croppedAreaPixels) {
      setCropError('Ajustá el encuadre de la imagen antes de continuar.');
      return;
    }
    setUploading(true);
    setCropError('');
    try {
      const blob = await getCroppedBlob(cropState.imageSrc, cropState.croppedAreaPixels);
      const file = new File([blob], 'image.jpg', { type: 'image/jpeg' });
      const formData = new FormData();
      if (cropState.target === 'logo') {
        formData.append('logo', file);
        await api.patch(`/clubs/${clubId}/logo`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Logo actualizado correctamente');
      } else if (cropState.target === 'banner') {
        formData.append('image', file);
        formData.append('idClub', clubId);
        formData.append('contentType', 'Imagen');
        formData.append('section', 'Banner');
        formData.append('isActive', 'true');
        await api.post(`/image-club`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Banner agregado correctamente');
      } else if (cropState.target === 'history') {
        formData.append('image', file);
        formData.append('idClub', clubId);
        formData.append('contentType', 'Imagen');
        formData.append('description', 'historia');
        formData.append('section', 'Historia');
        formData.append('isActive', 'true');
        await api.post(`/image-club`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Imagen de historia actualizada');
      }
      setCropState(null);
      fetchClub();
    } catch {
      showToast('Error al subir la imagen. Intentá nuevamente.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDescriptionChange = (value: string) => {
    if (value.length > MAX_DESCRIPTION_LENGTH) {
      setDescriptionError(`La descripción no puede superar los ${MAX_DESCRIPTION_LENGTH} caracteres.`);
      return;
    }
    setDescriptionError('');
    setEditDescription(value);
  };

  const handleSaveDescription = async () => {
    if (!clubId) return;
    const trimmed = editDescription.trim();
    if (!trimmed) {
      setDescriptionError('La descripción no puede quedar vacía.');
      return;
    }
    if (trimmed.length < 20) {
      setDescriptionError('La descripción debe tener al menos 20 caracteres para resultar informativa.');
      return;
    }
    if (trimmed.length > MAX_DESCRIPTION_LENGTH) {
      setDescriptionError(`La descripción no puede superar los ${MAX_DESCRIPTION_LENGTH} caracteres.`);
      return;
    }
    setSaving(true);
    try {
      await api.put(`/clubs/${clubId}`, { shortDescription: trimmed });
      showToast('Descripción guardada');
      setEditingDescription(false);
      setDescriptionError('');
      fetchClub();
    } catch {
      showToast('Error al guardar la descripción.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBanner = async (imageId: number) => {
    try {
      await api.delete(`/image-club/${imageId}`);
      showToast('Banner eliminado');
      setConfirmDeleteBannerId(null);
      fetchClub();
    } catch {
      showToast('Error al eliminar el banner', 'error');
    }
  };

  const handleSocialUrlChange = (value: string) => {
    setNewSocialUrl(value);
    if (socialUrlError) setSocialUrlError('');
  };

  const handleAddSocial = async () => {
    const trimmedUrl = newSocialUrl.trim();
    const validationError = validateSocialUrl(trimmedUrl);
    if (validationError) {
      setSocialUrlError(validationError);
      return;
    }
    const alreadyExists = socialNetworks.some(
      (sn) => sn.networkType.toLowerCase() === newSocialType.toLowerCase(),
    );
    if (alreadyExists) {
      setSocialUrlError('Ya agregaste una red de este tipo. Eliminala primero si querés reemplazarla.');
      return;
    }
    if (!clubId) return;
    setSocialSaving(true);
    try {
      await api.post(`/club-social-networks`, {
        idClub: Number(clubId),
        networkType: newSocialType,
        profileUrl: trimmedUrl,
      });
      showToast('Red social agregada');
      setNewSocialUrl('');
      setSocialUrlError('');
      setNewSocialType('instagram');
      fetchClub();
    } catch {
      showToast('Error al agregar la red social', 'error');
    } finally {
      setSocialSaving(false);
    }
  };

  const handleDeleteSocial = async (id: number) => {
    try {
      await api.delete(`/club-social-networks/${id}`);
      showToast('Red social eliminada');
      setConfirmDeleteSocialId(null);
      fetchClub();
    } catch {
      showToast('Error al eliminar la red social', 'error');
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="animate-pulse">
          <div className="h-72 bg-aurora-navy/10 rounded-2xl mb-6" />
          <div className="h-8 bg-aurora-navy/10 rounded w-1/3 mb-3" />
          <div className="h-4 bg-aurora-navy/10 rounded w-2/3 mb-2" />
          <div className="h-4 bg-aurora-navy/10 rounded w-1/2" />
        </div>
      </div>
    );
  }

  if (error || !club) {
    const notFound = error !== 'load';
    return (
      <div role="alert" className="container mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-4xl font-medium text-aurora-navy mb-3">
          {notFound ? 'Club no encontrado' : 'No pudimos cargar el club'}
        </h1>
        <p className="text-aurora-navy/60 mb-8">
          {notFound ? 'El club que buscás no existe o fue eliminado.' : 'Revisá tu conexión e intentá de nuevo.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {!notFound && (
            <button type="button" onClick={fetchClub} className="btn-primary">
              Reintentar
            </button>
          )}
          <button type="button" onClick={() => navigate('/explore')} className={notFound ? 'btn-primary' : 'btn-outline'}>
            Explorar clubes
          </button>
        </div>
      </div>
    );
  }

  const logoSrc = club.logoUrl || club.logoImage || null;
  const bannerList = club.bannerImagesRaw && club.bannerImagesRaw.length > 0
    ? club.bannerImagesRaw.map((img) => img.imageUrl)
    : [];
  const historyImage = club.historyImageRaw?.[0]?.imageUrl || null;
  const socialMediaForDisplay: SocialMediaLinks = (socialNetworks || []).reduce(
    (acc, sn) => ({ ...acc, [sn.networkType.toLowerCase()]: sn.profileUrl }),
    {} as SocialMediaLinks,
  );
  const availableNetworkTypes = NETWORK_TYPES.filter(
    (n) => !socialNetworks.some((sn) => sn.networkType.toLowerCase() === n.key),
  );
  const activePlans = (club.subscriptionPlans ?? []).filter((plan) => plan.active ?? plan.activo ?? true);
  const minPrice = activePlans.length > 0 ? Math.min(...activePlans.map((plan) => plan.price)) : null;
  const priceCurrency = activePlans[0]?.currency || 'ARS';
  const rating = club.averageRating ? Number(club.averageRating) : 0;
  const reviewsTotal = club.totalReviews ?? 0;
  const creationYear = club.creationDate ? new Date(club.creationDate).getFullYear() : null;
  const facts: ClubFact[] = [];
  if (reviewsTotal > 0 && rating > 0) {
    facts.push({ label: 'Calificación', value: `★ ${rating.toFixed(1)}`, hint: `${reviewsTotal} ${reviewsTotal === 1 ? 'reseña' : 'reseñas'}` });
  }
  if (activePlans.length > 0) {
    facts.push({ label: 'Planes', value: String(activePlans.length), hint: activePlans.length === 1 ? 'disponible' : 'disponibles' });
  }
  if (minPrice !== null) {
    facts.push({ label: 'Desde', value: formatMoney(minPrice, priceCurrency), hint: 'el plan más accesible' });
  }
  if (creationYear && !Number.isNaN(creationYear)) {
    facts.push({ label: 'En AuraBox desde', value: String(creationYear), hint: 'con nosotros' });
  }

  return (
    <div className="bg-aurora-cream min-h-screen">
      {toast && (
        <div
          role="alert"
          className={`fixed top-20 right-4 z-50 max-w-sm px-5 py-3 rounded-xl shadow-lg text-white text-sm font-medium flex items-center gap-2 ${toast.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'}`}
        >
          {toast.type === 'success' ? (
            <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
          ) : (
            <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          )}
          {toast.msg}
        </div>
      )}
      {cropState && (
        <div className="fixed inset-0 z-50 bg-aurora-navy/80 flex flex-col items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-aurora-navy/10 flex items-center justify-between">
              <div>
                <h3 className="font-display text-xl font-medium text-aurora-navy">
                  {cropState.target === 'logo' ? 'Ajustar logo' : cropState.target === 'banner' ? 'Ajustar banner' : 'Ajustar imagen de historia'}
                </h3>
                <p className="text-sm text-aurora-navy/50 mt-0.5">Mové y hacé zoom para encuadrar la imagen</p>
              </div>
              <button onClick={() => setCropState(null)} className="text-aurora-navy/40 hover:text-aurora-navy transition-colors" aria-label="Cerrar">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="relative bg-aurora-navy" style={{ height: cropState.target === 'logo' ? '320px' : '280px' }}>
              <Cropper
                image={cropState.imageSrc}
                crop={cropState.crop}
                zoom={cropState.zoom}
                aspect={cropState.aspect}
                cropShape={cropState.target === 'logo' ? 'round' : 'rect'}
                showGrid={cropState.target !== 'logo'}
                onCropChange={(crop) => setCropState((prev) => (prev ? { ...prev, crop } : null))}
                onZoomChange={(zoom) => setCropState((prev) => (prev ? { ...prev, zoom } : null))}
                onCropComplete={(_, croppedAreaPixels) => setCropState((prev) => (prev ? { ...prev, croppedAreaPixels } : null))}
              />
            </div>
            <div className="px-6 py-4 bg-aurora-cream">
              {cropError && (
                <p className="text-xs text-red-600 mb-3 flex items-center gap-1.5">
                  <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  {cropError}
                </p>
              )}
              <div className="flex items-center gap-3 mb-4">
                <svg className="w-4 h-4 text-aurora-navy/40 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                </svg>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.01}
                  value={cropState.zoom}
                  onChange={(e) => setCropState((prev) => (prev ? { ...prev, zoom: Number(e.target.value) } : null))}
                  className="flex-1 accent-aurora-terracotta"
                  aria-label="Zoom"
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setCropState(null)}
                  disabled={uploading}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-aurora-navy/15 text-aurora-navy text-sm font-medium hover:bg-white disabled:opacity-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCropConfirm}
                  disabled={uploading}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-aurora-terracotta text-white text-sm font-semibold hover:bg-aurora-terracottaDark disabled:opacity-50 transition-colors"
                >
                  {uploading ? 'Guardando...' : 'Guardar imagen'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {confirmDeleteBannerId !== null && (
        <div className="fixed inset-0 z-50 bg-aurora-navy/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
            <h3 className="text-lg font-display text-xl font-medium text-aurora-navy mb-2">¿Eliminar este banner?</h3>
            <p className="text-sm text-aurora-navy/50 mb-6">Esta acción no se puede deshacer.</p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmDeleteBannerId(null)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-aurora-navy/15 text-aurora-navy text-sm font-medium hover:bg-aurora-cream transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={() => handleDeleteBanner(confirmDeleteBannerId)}
                className="flex-1 px-4 py-2.5 rounded-xl bg-red-500 text-white text-sm font-semibold hover:bg-red-600 transition-colors"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
      {confirmDeleteSocialId !== null && (
        <div className="fixed inset-0 z-50 bg-aurora-navy/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
            <h3 className="text-lg font-display text-xl font-medium text-aurora-navy mb-2">¿Eliminar esta red social?</h3>
            <p className="text-sm text-aurora-navy/50 mb-6">Dejará de mostrarse en el perfil del club.</p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmDeleteSocialId(null)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-aurora-navy/15 text-aurora-navy text-sm font-medium hover:bg-aurora-cream transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={() => handleDeleteSocial(confirmDeleteSocialId)}
                className="flex-1 px-4 py-2.5 rounded-xl bg-red-500 text-white text-sm font-semibold hover:bg-red-600 transition-colors"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
        <div className="relative isolate z-0">
        <div className="relative z-0 h-80 overflow-hidden md:h-[26rem]" ref={bannerDisplayRef}>
          {bannerList.length > 0 ? (
            <Slider {...bannerSliderSettings}>
              {bannerList.map((imgSrc, index) => (
                <div key={index}>
            <SafeImage src={imgSrc} alt={`Banner ${index + 1}`} fallbackIcon="📦" loading="eager" decoding="async" className="h-80 w-full object-cover object-center md:h-[26rem]" />
                </div>
              ))}
            </Slider>
          ) : (
            <div className="hero-mesh grain h-80 w-full md:h-[26rem]" />
          )}
        </div>
        <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-aurora-navyDark/90 via-aurora-navyDark/35 to-aurora-navyDark/5" />
        <div className="absolute inset-x-0 bottom-0 z-20">
          <div className="container mx-auto flex items-end gap-4 px-4 pb-6 md:gap-6">
            <div className="relative -mb-14 flex-shrink-0 md:-mb-16">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-3xl border-4 border-white bg-white shadow-aurora-lg md:h-32 md:w-32">
                {logoSrc ? (
                  <SafeImage src={logoSrc} alt={`${club.name} logo`} className="h-full w-full object-contain p-2" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-aurora-navy to-aurora-terracotta">
                    <span className="font-display text-4xl font-medium text-white">{club.name?.charAt(0)}</span>
                  </div>
                )}
              </div>
              {isOwner && (
                <>
                  <button
                    onClick={() => logoInputRef.current?.click()}
                    className="absolute -bottom-1 -right-1 rounded-full border border-aurora-navy/10 bg-white p-2 text-aurora-navy shadow-lg transition-colors hover:bg-aurora-cream"
                    title="Cambiar logo (JPG, PNG o WEBP, máx. 8MB)"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </button>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    className="hidden"
                    onChange={handleFileSelect('logo')}
                  />
                </>
              )}
            </div>
            <div className="min-w-0 flex-1 pb-1 text-white">
              {(club.categories ?? []).length > 0 && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {(club.categories ?? []).map((c) => (
                    <span key={c.id} className="glass rounded-full px-3 py-1 text-xs font-semibold text-white">
                      {c.name}
                    </span>
                  ))}
                </div>
              )}
              <h1 className="line-clamp-2 font-display text-3xl font-normal leading-tight drop-shadow-lg md:text-5xl">{club.name}</h1>
              {club.slogan && <p className="mt-1.5 line-clamp-2 text-sm text-white/85 drop-shadow md:text-lg">{club.slogan}</p>}
            </div>
            <div className="flex flex-shrink-0 flex-col items-end gap-2 pb-1">
              {isOwner && (
                <>
                  <button
                    onClick={() => bannerInputRef.current?.click()}
                    className="glass flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-white/25"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <span className="hidden sm:inline">Agregar banner</span>
                  </button>
                  <input
                    ref={bannerInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    className="hidden"
                    onChange={handleFileSelect('banner')}
                  />
                </>
              )}
              {!isOwner && activePlans.length > 0 && (
                <a
                  href="#planes"
                  className="hidden rounded-full bg-aurora-terracotta px-6 py-3 text-sm font-semibold text-white shadow-aurora-glow transition-all duration-300 hover:-translate-y-0.5 hover:bg-aurora-terracottaDark md:inline-flex"
                >
                  Ver planes
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="container mx-auto px-4 pb-16 pt-24">
        {!insidePanel && (
          <button onClick={() => navigate(-1)} className="mb-6 flex items-center text-sm font-medium text-aurora-terracotta transition-colors hover:text-aurora-terracottaDark">
            <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Volver
          </button>
        )}
        {facts.length > 0 && (
          <div className="mb-6 flex flex-wrap overflow-hidden rounded-3xl bg-white shadow-aurora-sm ring-1 ring-aurora-navy/5">
            {facts.map((fact) => (
              <div key={fact.label} className="flex-1 basis-1/2 border-aurora-navy/10 px-5 py-4 md:basis-0 md:border-r md:last:border-r-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-aurora-navy/50">{fact.label}</p>
                <p className="mt-1 font-display text-2xl font-medium text-aurora-navy">{fact.value}</p>
                <p className="text-xs text-aurora-navy/55">{fact.hint}</p>
              </div>
            ))}
          </div>
        )}
        {isOwner && club.bannerImagesRaw && club.bannerImagesRaw.length > 0 && (
          <div className="bg-white rounded-2xl shadow-aurora-sm border border-aurora-navy/10 p-5 mb-6">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-1 h-5 bg-aurora-terracotta rounded-full" />
              <h3 className="text-sm font-semibold text-aurora-navy">Banners del club</h3>
              <span className="ml-auto text-xs text-aurora-navy/40">
                {club.bannerImagesRaw.length} / {MAX_BANNERS} imágenes
              </span>
            </div>
            <div className="flex flex-wrap gap-3">
              {club.bannerImagesRaw.map((img) => (
                <div key={img.id} className="relative group">
                  <img src={img.imageUrl} alt="banner" className="w-36 h-24 object-cover rounded-xl border border-aurora-navy/10 shadow-sm" />
                  <div className="absolute inset-0 bg-black/40 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button
                      onClick={() => setConfirmDeleteBannerId(img.id)}
                      className="bg-red-500 text-white rounded-lg px-3 py-1.5 text-xs font-medium hover:bg-red-600 transition-colors"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="mb-10 rounded-3xl bg-white p-6 shadow-aurora-sm ring-1 ring-aurora-navy/5 md:p-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-3xl font-medium text-aurora-navy">Sobre nosotros</h2>
                {isOwner && !editingDescription && (
                  <button
                    onClick={() => { setEditDescription(club.shortDescription || ''); setDescriptionError(''); setEditingDescription(true); }}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-white bg-aurora-terracotta hover:bg-aurora-terracottaDark px-4 py-2 rounded-lg transition-colors shadow-sm"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Editar descripción
                  </button>
                )}
              </div>
              {editingDescription && isOwner ? (
                <div className="bg-aurora-cream rounded-xl p-4 border border-aurora-navy/10">
                  <textarea
                    value={editDescription}
                    onChange={(e) => handleDescriptionChange(e.target.value)}
                    className={`w-full border rounded-xl p-3 h-36 text-sm text-aurora-navy focus:ring-2 focus:border-transparent outline-none resize-none transition-all bg-white ${descriptionError ? 'border-red-300 focus:ring-red-400' : 'border-aurora-navy/15 focus:ring-aurora-terracotta'}`}
                    placeholder="Contá de qué se trata tu club..."
                    autoFocus
                    maxLength={MAX_DESCRIPTION_LENGTH}
                  />
                  <div className="flex items-center justify-between mt-1.5">
                    <span className={`text-xs ${descriptionError ? 'text-red-600' : 'text-aurora-navy/40'}`}>
                      {descriptionError || `${editDescription.length} / ${MAX_DESCRIPTION_LENGTH} caracteres`}
                    </span>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={handleSaveDescription}
                      disabled={saving}
                      className="bg-aurora-terracotta text-white text-sm px-5 py-2.5 rounded-lg font-semibold hover:bg-aurora-terracottaDark disabled:opacity-50 transition-colors shadow-sm"
                    >
                      {saving ? 'Guardando...' : 'Guardar cambios'}
                    </button>
                    <button
                      onClick={() => { setEditingDescription(false); setEditDescription(club.shortDescription || ''); setDescriptionError(''); }}
                      className="text-aurora-navy/70 text-sm px-4 py-2.5 rounded-lg hover:bg-aurora-navy/10 transition-colors font-medium"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <p className="whitespace-pre-line leading-relaxed text-aurora-navy/70">{club.shortDescription || 'Este club todavía no cargó una descripción.'}</p>
              )}
            </div>
            <div>
              {isOwner ? (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-display text-3xl font-medium text-aurora-navy">Imagen de historia</h2>
                    <button
                      onClick={() => historyInputRef.current?.click()}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-white bg-aurora-terracotta hover:bg-aurora-terracottaDark px-4 py-2 rounded-lg transition-colors shadow-sm"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      Cambiar imagen
                    </button>
                  </div>
                  {historyImage ? (
                    <img ref={historyDisplayRef as React.RefObject<HTMLImageElement>} src={historyImage} alt="Historia" className="w-full h-56 object-cover rounded-xl border border-aurora-navy/10 shadow-sm" />
                  ) : (
                    <div ref={historyDisplayRef as React.RefObject<HTMLDivElement>} className="w-full h-56 rounded-xl border-2 border-dashed border-aurora-navy/15 bg-aurora-cream flex flex-col items-center justify-center gap-2">
                      <svg className="w-8 h-8 text-aurora-navy/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <span className="text-xs text-aurora-navy/40 font-medium">Sin imagen de historia</span>
                      <span className="text-xs text-aurora-navy/30">Hacé click en "Cambiar imagen" para agregar una</span>
                    </div>
                  )}
                  <p className="text-xs text-aurora-navy/40 mt-2">Formatos aceptados: JPG, PNG o WEBP. Tamaño máximo {MAX_IMAGE_SIZE_MB}MB.</p>
                  <input
                    ref={historyInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    className="hidden"
                    onChange={handleFileSelect('history')}
                  />
                </div>
              ) : (
                (club.history || club.fullHistory || historyImage) && (
                  <div className="relative h-64 overflow-hidden rounded-3xl shadow-aurora-sm">
                    {historyImage ? (
                      <img src={historyImage} alt="Nuestra Historia" className="w-full h-full object-cover" />
                    ) : (
                      <div className="hero-mesh grain h-full w-full" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-aurora-navyDark/70 via-transparent to-transparent" />
                    <div className="absolute bottom-4 left-0 w-full flex justify-center">
                      <Link
                        to={`/club/${club.id}/history`}
                        className="rounded-full bg-aurora-terracotta px-6 py-2.5 text-sm font-semibold text-white shadow-aurora-glow transition-colors hover:bg-aurora-terracottaDark"
                      >
                        Conocer Nuestra Historia
                      </Link>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
          <div className="border-t border-aurora-navy/10 pt-6">
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-widest text-aurora-navy/60">Seguinos en redes</h3>
            {!isOwner && <ClubSocialMedia socialMedia={socialMediaForDisplay} />}
            {isOwner && (
              <div>
                {socialNetworks.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-5">
                    {socialNetworks.map((sn) => (
                      <div key={sn.id} className="flex items-center gap-2 bg-aurora-cream border border-aurora-navy/10 rounded-xl px-3 py-2">
                        <span className="text-xs font-semibold text-aurora-navy capitalize">{sn.networkType}</span>
                        <span className="text-xs text-aurora-navy/40 max-w-[120px] truncate">{sn.profileUrl}</span>
                        <button
                          onClick={() => setConfirmDeleteSocialId(sn.id)}
                          className="text-aurora-navy/30 hover:text-red-500 transition-colors ml-1"
                          title="Eliminar"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {availableNetworkTypes.length > 0 ? (
                  <div className="bg-aurora-cream rounded-xl border border-aurora-navy/10 p-4">
                    <p className="text-xs font-semibold text-aurora-navy/60 uppercase tracking-wide mb-3">Agregar red social</p>
                    <div className="flex flex-wrap gap-3 items-start">
                      <div>
                        <label className="block text-xs text-aurora-navy/50 mb-1.5">Plataforma</label>
                        <select
                          value={newSocialType}
                          onChange={(e) => setNewSocialType(e.target.value)}
                          className="border border-aurora-navy/15 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-aurora-terracotta focus:border-transparent outline-none"
                        >
                          {availableNetworkTypes.map((n) => (
                            <option key={n.key} value={n.key}>{n.label}</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex-1 min-w-[200px]">
                        <label className="block text-xs text-aurora-navy/50 mb-1.5">URL del perfil</label>
                        <input
                          type="url"
                          value={newSocialUrl}
                          onChange={(e) => handleSocialUrlChange(e.target.value)}
                          placeholder="https://instagram.com/tu_club"
                          className={`border rounded-lg px-3 py-2 text-sm w-full bg-white focus:ring-2 focus:border-transparent outline-none ${socialUrlError ? 'border-red-300 focus:ring-red-400' : 'border-aurora-navy/15 focus:ring-aurora-terracotta'}`}
                        />
                        {socialUrlError && (
                          <p className="text-xs text-red-600 mt-1.5 flex items-center gap-1">
                            <svg className="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            {socialUrlError}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={handleAddSocial}
                        disabled={socialSaving || !newSocialUrl.trim()}
                        className="bg-aurora-terracotta text-white text-sm px-5 py-2.5 rounded-lg font-semibold hover:bg-aurora-terracottaDark disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm mt-px"
                      >
                        {socialSaving ? 'Agregando...' : 'Agregar'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-aurora-navy/40 italic">Ya agregaste todas las redes sociales disponibles.</p>
                )}
                {socialNetworks.length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs text-aurora-navy/40 mb-2">Vista previa para el cliente:</p>
                    <ClubSocialMedia socialMedia={socialMediaForDisplay} />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        {club.subscriptionPlans && club.subscriptionPlans.length > 0 && (
          <section id="planes" className="mb-16 scroll-mt-24">
            <Reveal>
              <div className="mx-auto mb-10 max-w-2xl text-center">
                <span className="section-eyebrow">Elegí tu plan</span>
                <h2 className="font-display text-4xl font-medium text-aurora-navy md:text-5xl">Nuestros planes de suscripción</h2>
                <p className="mt-3 text-aurora-navy/60">Compará lo que incluye cada uno y suscribite al que mejor se ajuste a vos.</p>
              </div>
            </Reveal>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {club.subscriptionPlans.map((plan, index) => {
                const planForCard: SubscriptionPlanCardType = {
                  planId: plan.planId,
                  name: plan.name,
                  price: plan.price,
                  currency: plan.currency,
                  description: plan.description,
                  image: plan.image && !plan.image.includes('/assets/') ? plan.image : '',
                  deliveryFrequency: plan.deliveryFrequency || '',
                  includes: plan.includes || [],
                  shippingAreas: plan.shippingAreas || '',
                  specifications: plan.specifications || [],
                  activo: plan.active,
                  cashDiscount: plan.cashDiscount,
                  transferDiscount: plan.transferDiscount,
                };
                return (
                  <Reveal key={plan.planId} delay={(index % 3) * 90} className="h-full">
                    <SubscriptionPlanCard plan={planForCard} clubName={club.name} detailsLink={`/club/${club.id}/plan/${plan.planId}`} />
                  </Reveal>
                );
              })}
            </div>
          </section>
        )}
        {(club.paymentMethods || club.shippingInfo) && (
          <Reveal className="mb-10">
            <ClubPaymentShippingInfo paymentMethods={club.paymentMethods} shippingInfo={club.shippingInfo} />
          </Reveal>
        )}
        {club.id && (
          <Reveal className="mb-10">
            <ClubFeaturedReviews clubName={club.name} clubId={String(club.id)} />
          </Reveal>
        )}
        {(legalContent.termsAndConditions.length > 0 || legalContent.privacyAndSecurityPolicy.length > 0) && (
          <Reveal>
            <ClubLegalInfo
              termsAndConditions={legalContent.termsAndConditions}
              privacyAndSecurityPolicy={legalContent.privacyAndSecurityPolicy}
              clubName={club.name}
            />
          </Reveal>
        )}
      </div>
    </div>
  );
};

export default ClubDetailPage;