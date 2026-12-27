"use client";

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { offersApi } from '@/lib/api';
import { propertyMapCoordinates } from '@/lib/property-map';
import type { Offer } from '@/types/api';
import { useLanguage } from '@/context/LanguageContext';
import { useSectionGuard } from '@/hooks/useSectionGuard';
import ComingSoonOverlay from '@/components/ComingSoonOverlay';

const GeographicMap = dynamic(() => import('@/components/details/GeographicMap'), { ssr: false });

export default function PropertyMapPage() {
  return <Suspense><PropertyMapContent /></Suspense>;
}

function PropertyMapContent() {
  const offerId = useSearchParams().get('offer');
  const { language } = useLanguage();
  const ar = language === 'ar';
  const { isOpen, isAdmin, message } = useSectionGuard('offers');
  const [offers, setOffers] = useState<Offer[]>([]);
  const [city, setCity] = useState('');
  const [kind, setKind] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    offersApi.findAll({ isActive: true }).then(response => {
      if (active) setOffers(Array.isArray(response.data) ? response.data.filter(offer => offer.isActive !== false) : []);
    }).catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);
  const cities = useMemo(() => [...new Set(offers.map(offer => offer.city).filter(Boolean))], [offers]);
  const kinds = useMemo(() => [...new Set(offers.map(offer => offer.propertyType).filter(Boolean))], [offers]);
  const matchingOffers = useMemo(() => offers.filter(offer => (!offerId || offer.id === offerId) && (!city || offer.city === city) && (!kind || offer.propertyType === kind)), [offers, city, kind, offerId]);
  const pins = useMemo(() => matchingOffers
    .flatMap(offer => { const coordinates = propertyMapCoordinates(offer.locationUrl); return coordinates ? [{ id: offer.id, title: `${offer.propertyType} — ${offer.city}، ${offer.neighborhood}`, ...coordinates }] : []; }), [matchingOffers]);
  if (!isOpen) return <ComingSoonOverlay sectionName={ar ? 'خريطة العقارات' : 'Property map'} message={message} isAdmin={isAdmin} />;
  return <main dir={ar ? 'rtl' : 'ltr'} className="relative flex h-[calc(100dvh-64px)] min-h-[420px] flex-col">
    <header className="relative z-10 flex shrink-0 flex-wrap items-center gap-3 border-b border-[#b4cce0] bg-background p-3 text-foreground">
      <Link href="/details" className="rounded-lg border px-4 py-2">{ar ? 'العودة' : 'Back'}</Link>
      <h1 className="text-xl font-semibold">{ar ? 'خريطة العقارات' : 'Property map'}</h1>
      {offerId && <Link href="/map" className="min-h-11 rounded-lg border px-3 py-2">{ar ? 'كل العروض' : 'All offers'}</Link>}
      <select aria-label={ar ? 'المدينة' : 'City'} value={city} onChange={event => setCity(event.target.value)} className="min-h-11 rounded-lg border bg-background px-3 text-base"><option value="">{ar ? 'كل المدن' : 'All cities'}</option>{cities.map(value => <option key={value}>{value}</option>)}</select>
      <select aria-label={ar ? 'نوع العقار' : 'Property type'} value={kind} onChange={event => setKind(event.target.value)} className="min-h-11 rounded-lg border bg-background px-3 text-base"><option value="">{ar ? 'كل الأنواع' : 'All types'}</option>{kinds.map(value => <option key={value}>{value}</option>)}</select>
      {(city || kind) && <button type="button" onClick={() => { setCity(''); setKind(''); }} className="min-h-11 rounded-lg border px-3">{ar ? 'مسح الفلاتر' : 'Clear filters'}</button>}
      <Link href="/scan-map" className="ms-auto rounded-lg bg-[#246ba3] px-4 py-2 text-white">{ar ? 'مسح الحي' : 'Scan neighborhood'}</Link>
    </header>
    <div role="status" className="relative z-10 shrink-0 bg-background px-4 py-2 text-sm text-foreground">
      {loading ? (ar ? 'جارٍ تحميل العروض…' : 'Loading offers…') : error ? <>{ar ? 'تعذر تحميل العروض.' : 'Offers could not be loaded.'} <button type="button" onClick={() => { setLoading(true); setError(false); setAttempt(value => value + 1); }} className="min-h-11 px-2 font-semibold underline">{ar ? 'إعادة المحاولة' : 'Retry'}</button></> : <>
        {pins.length ? (ar ? `${pins.length} عرضاً بموقع محدد. اضغط على العلامة لعرض التفاصيل.` : `${pins.length} located offers. Select a pin for details.`) : (ar ? 'لا توجد عقارات بموقع محدد ضمن هذه الفلاتر.' : 'No located properties match these filters.')}
        {matchingOffers.length > pins.length && <span className="block">{ar ? `${matchingOffers.length - pins.length} عرضاً بدون إحداثيات دقيقة.` : `${matchingOffers.length - pins.length} offers have no precise coordinates.`} <Link href="/offers" className="font-semibold underline">{ar ? 'تصفح العروض' : 'Browse offers'}</Link></span>}
      </>}
    </div>
    <div className="relative min-h-0 flex-1"><GeographicMap initialMode="satellite" enable3d showPropertyPin={false} showPlaces language={language} properties={pins} style={{ position: 'absolute', inset: 0, height: '100%' }} /></div>
  </main>;
}
