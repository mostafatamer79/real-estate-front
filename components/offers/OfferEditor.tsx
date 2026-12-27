'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useSettings } from '@/context/SettingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { offersApi } from '@/lib/api';
import { loginHref } from '@/lib/auth-navigation';
import { OFFER_ID_PATTERN } from '@/lib/seo';
import { canPublishOffer, emptyOfferEditor, offerEditorFields, offerEditorPayload, offerEditorValues, type OfferEditorField, type OfferEditorValues } from '@/lib/offer-editor';
import type { CreateOfferDto } from '@/types/api';
import styles from './offer-editor.module.css';

const labels: Record<OfferEditorField, [string,string]> = {
  locationUrl:['موقع العقار على الخريطة','Property map location'],
  propertyType:['نوع العقار','Property type'], area:['المساحة (م²)','Area (m²)'], price:['السعر (ريال)','Price (SAR)'], city:['المدينة','City'], neighborhood:['الحي','Neighborhood'], propertyAge:['عمر العقار','Property age'], direction:['الاتجاه','Direction'], deedType:['نوع الصك','Deed type'], propertyCondition:['حالة العقار','Property condition'], additionalNotes:['ملاحظات إضافية','Additional notes'],
};

export default function OfferEditor({ offerId }: { offerId?: string }) {
  const edit = Boolean(offerId);
  const { user, token, isLoading: authLoading } = useAuth({ refreshAccess: true });
  const { settings } = useSettings();
  const agentDepartments = settings.uiFlags?.show_agents_all_departments_access
    ? settings.textOverrides?.agents_accessible_departments : undefined;
  const { language } = useLanguage();
  const ar = language === 'ar';
  const router = useRouter();
  const [values,setValues] = useState<OfferEditorValues>(emptyOfferEditor);
  const [original,setOriginal] = useState<OfferEditorValues | null>(null);
  const [draft, setDraft] = useState(false);
  const [photos, setPhotos] = useState<File[]>([]);
  const [savedId, setSavedId] = useState('');
  const [loading,setLoading] = useState(edit);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [retry,setRetry] = useState(0);
  const active = useRef(true);
  const saveLock = useRef(false);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const canCreate = Boolean(token && canPublishOffer(user, agentDepartments));
  const canSave = canCreate && (!edit || Boolean(original));
  const back = edit && !draft ? `/offers/${offerId}` : '/offers';

  useEffect(() => {
    if (!offerId) return;
    if (!OFFER_ID_PATTERN.test(offerId)) { setError('invalid-id'); setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    setError('');
    offersApi.findOne(offerId).then(response => {
      if (cancelled) return;
      setDraft(response.data.status === 'draft' && response.data.isActive);
      const initial = offerEditorValues(response.data);
      setValues(initial); setOriginal(initial);
    }).catch(() => { if (!cancelled) setError('load'); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [offerId,retry]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saveLock.current) return;
    if (!token) { router.push(loginHref(edit ? `/offers/${offerId}/edit` : '/offers/new')); return; }
    if (!canSave) return;
    let payload;
    try { payload = offerEditorPayload(values, edit ? original || undefined : undefined); }
    catch { setError(ar ? 'أكمل الحقول المطلوبة، وأدخل مساحة لا تقل عن متر مربع وسعرًا أكبر من صفر.' : 'Complete the required fields and enter at least 1 m² and a positive price.'); return; }
    const keepDraft = draft && !new FormData(event.currentTarget).has('publish');
    if (draft && !keepDraft) payload.status = 'published';
    if (photos.length > 10 || photos.some(file => file.size > 10 * 1024 * 1024)) {
      setError(ar ? 'يمكنك رفع ١٠ صور بحد أقصى، حتى ١٠ ميجابايت للصورة.' : 'Choose up to 10 images of 10 MB each.');
      return;
    }
    saveLock.current = true;
    setSaving(true); setError('');
    try {
      let id = savedId || offerId;
      if (!id) {
        const response = await offersApi.create(payload as CreateOfferDto);
        id = response.data.id;
      } else if (edit && !savedId && Object.keys(payload).length) {
        await offersApi.update(id, payload);
        if (draft && !keepDraft) setDraft(false);
      }
      if (!id) throw new Error('Missing listing identifier');
      if (photos.length) {
        try {
          await offersApi.uploadMedia(id, photos);
        } catch {
          if (!active.current) return;
          setSavedId(id);
          setError(ar ? 'تم حفظ الإعلان وتعذر رفع الصور. أعد رفعها أو افتح الإعلان.' : 'Listing saved. Retry the photos or open the listing.');
          return;
        }
      }
      if (active.current) router.push(keepDraft ? "/offers" : `/offers/${id}`);
    } catch (failure: unknown) {
      if (!active.current) return;
      const message = axios.isAxiosError(failure) ? failure.response?.data?.message : undefined;
      setError(typeof message === 'string' ? message : Array.isArray(message) ? message.filter(item => typeof item === 'string').join('، ') : (ar ? 'تعذر حفظ العرض. بياناتك ما زالت في النموذج.' : 'Could not save the offer. Your entries are still in the form.'));
    } finally { if (active.current) { setSaving(false); saveLock.current = false; } }
  };
  const errorText = error === 'load' ? (ar ? 'تعذر تحميل بيانات العرض.' : 'Could not load the offer.') : error === 'invalid-id' ? (ar ? 'رابط العرض غير صالح.' : 'This offer link is invalid.') : error;

  return <section className={styles.page} dir={ar ? 'rtl' : 'ltr'}>
    <div className={styles.shell}>
      <header className={styles.orientation}>
        <Link href={back} className={styles.back}><ArrowLeft aria-hidden="true" />{edit ? (ar ? 'العودة إلى العرض' : 'Back to the offer') : (ar ? 'العودة إلى العروض' : 'Back to offers')}</Link>
        <span className={styles.kicker}>{ar ? 'بيانات العقار' : 'PROPERTY DETAILS'}</span>
        <h1>{edit ? (ar ? 'حدّث عرضك.' : 'Refine your offer.') : (ar ? 'عرض جديد. بداية واضحة.' : 'A new offer. A clear start.')}</h1>
        <p>{edit ? (ar ? 'راجع البيانات الأساسية وعدّل ما تحتاجه، ثم احفظ تغييراتك.' : 'Review the core property details, update what you need, and save your changes.') : (ar ? 'أضف البيانات الأساسية للعقار لإنشاء عرضك.' : 'Add the core property details to create your offer.')}</p>
      </header>
      <div className={styles.content}>
        {authLoading || loading ? <p role="status" className={styles.loading}><Loader2 aria-hidden="true" />{ar ? 'جارٍ التحميل…' : 'Loading…'}</p> : <>
          {errorText && <p role="alert" className={styles.error}>{errorText}</p>}
          {error === 'load' && <button className={styles.secondary} onClick={() => setRetry(n => n + 1)} type="button">{ar ? 'إعادة المحاولة' : 'Try again'}</button>}
          {!token && <p className={styles.notice}>{ar ? 'سجّل الدخول لحفظ بيانات العرض.' : 'Sign in to save the offer.'}<Link href={loginHref(edit ? `/offers/${offerId}/edit` : '/offers/new')}>{ar ? 'تسجيل الدخول' : 'Sign in'}</Link></p>}
          {token && !canCreate && <p role="status" className={styles.notice}>{ar ? 'إنشاء العروض غير متاح لدور حسابك الحالي.' : 'Creating offers is unavailable for your current account role.'}</p>}
          {(!edit || original) && <form onSubmit={submit} className={styles.form} aria-busy={saving}>
            {!edit && <label className={styles.field}>
              <span>{ar ? 'نوع الصفقة' : 'Deal type'} *</span>
              <select name="dealType" value={values.dealType || 'sale'} disabled={saving || Boolean(savedId)}
                onChange={event => setValues(current => ({ ...current, dealType: event.target.value }))}>
                <option value="sale">{ar ? 'بيع' : 'Sale'}</option>
                <option value="rent">{ar ? 'إيجار' : 'Rent'}</option>
              </select>
            </label>}
            {offerEditorFields.map(field => <label key={field} className={field === 'additionalNotes' ? styles.wide : styles.field} htmlFor={`offer-editor-${field}`}>
              <span>{labels[field][ar ? 0 : 1]}{field !== 'additionalNotes' && field !== 'locationUrl' && ' *'}</span>
              {field === 'additionalNotes' ? <textarea id={`offer-editor-${field}`} name={field} value={values[field]} disabled={saving || Boolean(savedId)} onChange={e => setValues(current => ({...current,[field]:e.target.value}))} /> : <input id={`offer-editor-${field}`} name={field} value={values[field]} type={field === 'area' || field === 'price' ? 'number' : 'text'} min={field === 'area' ? '1' : field === 'price' ? '0.01' : undefined} step={field === 'area' || field === 'price' ? 'any' : undefined} required={field !== 'locationUrl'} aria-describedby={field === 'locationUrl' ? 'offer-location-help' : undefined} disabled={saving || Boolean(savedId)} dir={field === 'area' || field === 'price' || field === 'locationUrl' ? 'ltr' : undefined} onChange={e => setValues(current => ({...current,[field]:e.target.value}))} />}
              {field === 'locationUrl' && <small id="offer-location-help">{ar ? 'أضف إحداثيات العقار مثل 24.7136,46.6753 أو رابط خرائط يحتوي عليها ليظهر العرض على خريطتنا. الرابط المختصر وحده لا يكفي لتحديد الموقع.' : 'Add coordinates such as 24.7136,46.6753 or a map link containing them to show this offer on our map. A shortened link alone cannot locate the property.'}</small>}
            </label>)}
            {draft && !savedId && <label className={styles.wide}>
              <span><input className={styles.publish} type="checkbox" name="publish" disabled={saving} /> {ar ? 'نشر المسودة عند الحفظ' : 'Publish this draft on save'}</span>
            </label>}
            <label className={styles.wide}>
              <span>{ar ? 'إضافة صور للعقار (اختياري)' : 'Add property photos (optional)'}</span>
              <input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={saving}
                onChange={event => setPhotos(Array.from(event.target.files || []))} />
            </label>
            <div className={styles.actions}><button type="submit" disabled={saving || !canSave}>{saving && <Loader2 aria-hidden="true" />}{savedId ? (ar ? 'إعادة رفع الصور' : 'Retry photos') : edit ? (ar ? 'حفظ العرض' : 'Save offer') : (ar ? 'نشر الإعلان' : 'Publish listing')}</button><Link href={savedId && !draft ? `/offers/${savedId}` : back}>{savedId ? (ar ? 'فتح الإعلان' : 'Open listing') : (ar ? 'إلغاء' : 'Cancel')}</Link></div>
          </form>}
        </>}
      </div>
    </div>
  </section>;
}
