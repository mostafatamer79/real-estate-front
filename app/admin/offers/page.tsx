"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { SaudiRiyalSymbol } from "@/components/ui/saudi-riyal";
import { 
  Search, 
  MapPin, 
  User as UserIcon, 
  Filter,
  FileText,
  Eye,
  EyeOff,
  Pause,
  Play,
  Trash2,
  Edit2,
  MoreVertical,
  Loader2,
  CheckCircle,
  AlertCircle,
  Plus,
  X,
  Building2,
  DollarSign,
  Save,
  Tag,
  Flag
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import api, { offersApi, usersApi, type OfferReport } from "@/lib/api";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";
import { Pagination } from "../../src/components/Pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
import { offerDescriptionFields } from "@/lib/offer-editor";
import { toast } from "react-hot-toast";
import { motion, AnimatePresence } from "framer-motion";

function CreateOfferModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const { language, t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [images, setImages] = useState<File[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);

  const [form, setForm] = useState<any>({
    userId: "",
    clientName: "",
    clientPhone: "",
    mainCategory: "residential",
    propertyType: "فيلا",
    dealType: "بيع",
    price: 0,
    area: 1,
    length: "",
    width: "",
    streetWidth: "",
    city: "الرياض",
    neighborhood: "",
    propertyAge: "جديد",
    direction: "شمال",
    deedType: "صك إلكتروني",
    propertyCondition: "جديد",
    rooms: 0,
    bathrooms: 0,
    livingRooms: 0,
    kitchens: 0,
    floors: 0,
    apartments: 0,
    hasMaidRoom: false,
    hasRoof: false,
    hasExternalAnnex: false,
    buildingArea: 0,
    hasGarage: false,
    hasPool: false,
    hasElevator: false,
    furnitureStatus: "unfurnished",
    locationUrl: "",
    address: "",
    status: "published",
    additionalNotes: ""
  });

  const propertyTypeOptions: Record<string, string[]> = {
    residential: ["فيلا", "شقة", "قصر", "أرض", "بيت شعبي", "أرض سكنية"],
    commercial: ["محل", "مكتب", "عمارة", "مستودع", "محل تجاري", "برج", "مصنع", "فندق", "تجاري"]
  };

  useEffect(() => {
    usersApi.findAll().then(res => setUsers(res.data || [])).finally(() => setLoadingUsers(false));
    
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('user');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setCurrentUser(parsed);
          setForm((f: any) => ({ ...f, userId: parsed.id }));
          setUserSearch(`${parsed.firstName} ${parsed.lastName}`);
        } catch (e) {}
      }
    }
  }, []);

  const handleCategoryChange = (cat: "residential" | "commercial") => {
    setForm((f: any) => ({
      ...f,
      mainCategory: cat,
      propertyType: cat === "residential" ? "فيلا" : "عمارة"
    }));
  };

  const filteredUsers = users.filter(u => 
    `${u.firstName} ${u.lastName}`.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.phone?.includes(userSearch)
  ).slice(0, 5);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.neighborhood) return toast.error("يرجى إدخال الحي");
    if (!form.city) return toast.error("يرجى إدخال المدينة");
    if (form.price <= 0) return toast.error("يرجى إدخال سعر صحيح");
    if (form.area <= 0) return toast.error("يرجى إدخال مساحة صحيحة");

    setLoading(true);
    let created = false;
    try {
      const payload: any = offerDescriptionFields(form);
      if (!payload.userId) {
        delete payload.userId;
      }
      
      // Parse numeric/boolean properties to match NestJS expectations
      payload.price = parseFloat(payload.price) || 0;
      payload.area = parseFloat(payload.area) || 0;
      payload.length = payload.length ? parseFloat(payload.length) : undefined;
      payload.width = payload.width ? parseFloat(payload.width) : undefined;
      payload.streetWidth = payload.streetWidth ? parseFloat(payload.streetWidth) : undefined;
      payload.rooms = payload.rooms ? parseInt(payload.rooms) : undefined;
      payload.bathrooms = payload.bathrooms ? parseInt(payload.bathrooms) : undefined;
      payload.livingRooms = payload.livingRooms ? parseInt(payload.livingRooms) : undefined;
      payload.kitchens = payload.kitchens ? parseInt(payload.kitchens) : undefined;
      payload.floors = payload.floors ? parseInt(payload.floors) : undefined;
      payload.apartments = payload.apartments ? parseInt(payload.apartments) : undefined;
      payload.buildingArea = payload.buildingArea ? parseFloat(payload.buildingArea) : undefined;

      const res = await offersApi.create(payload);
      const offerId = res.data.id;
      created = true;

      // Upload media if present
      if (images.length > 0) {
        await offersApi.uploadMedia(offerId, images);
      }
      
      // Upload 3D video if present
      if (videoFile) {
        await offersApi.upload3DVideos(offerId, [videoFile]);
      }

      toast.success("تم إنشاء العرض بنجاح");
      onSuccess();
      onClose();
    } catch (err: any) {
      if (created) {
        toast.error("تم إنشاء العرض وتعذر رفع كل الملفات. أضف الملفات الناقصة من تعديل العرض.");
        onSuccess();
        onClose();
        return;
      }
      toast.error(err?.response?.data?.message || "فشل إنشاء العرض");
    } finally {
      setLoading(false);
    }
  };

  const inputCls = "w-full h-11 bg-muted border-transparent border focus:border-slate-950 rounded-xl px-4 text-sm font-bold outline-none transition-all";
  const labelCls = "text-[10px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest block mb-1.5";

  // Check if detailed specifications should be shown based on property type
  const showDetailedFields = ["فيلا", "شقة", "قصر", "عمارة", "مكتب"].includes(form.propertyType);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/60 dark:bg-slate-950/60 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="calm-panel bg-card w-full max-w-4xl rounded-[1rem] p-4 sm:p-8 shadow-sm dark:shadow-2xl relative max-h-[90vh] overflow-y-auto hide-scrollbar">
        <button onClick={onClose} className="absolute left-8 top-8 p-2 text-muted-foreground dark:text-slate-300 hover:text-slate-950 transition-colors"><X className="w-5 h-5" /></button>
        
        <div className="flex items-center gap-3 mb-8">
          <div className="calm-icon w-12 h-12 rounded-2xl bg-background dark:bg-slate-950 flex items-center justify-center text-foreground dark:text-white">
            <Plus className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-950">إضافة عرض عقاري جديد</h2>
            <p className="text-xs text-muted-foreground dark:text-slate-400 font-bold">إنشاء عرض وتخصيصه لمستخدم معين أو تركه مجهولاً</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="calm-panel bg-muted/50 p-5 rounded-2xl border border-slate-200/80 space-y-4">
            <h3 className="text-xs font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">معلومات المعلن</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1 relative">
                <label className={labelCls}>المعلن (اختياري)</label>
                <div className="relative">
                  <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground dark:text-slate-400" />
                  <input 
                    value={userSearch} 
                    onChange={e => { 
                      setUserSearch(e.target.value); 
                      if(form.userId) setForm((f: any) => ({...f, userId: ""})) 
                    }} 
                    className="w-full h-11 bg-card border border focus:border-slate-950 rounded-xl pr-10 pl-4 text-sm font-bold outline-none transition-all" 
                    placeholder="ابحث بالاسم أو اترك فارغاً للمجهول..." 
                  />
                  {form.userId && (
                    <button 
                      type="button" 
                      onClick={() => {
                        setForm((f: any) => ({ ...f, userId: "" }));
                        setUserSearch("");
                      }}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 px-2 py-1 rounded-md"
                    >
                      إلغاء
                    </button>
                  )}
                </div>
                {userSearch && !form.userId && (
                  <div className="calm-panel absolute top-full left-0 right-0 z-50 mt-1 bg-card border border rounded-xl shadow-sm dark:shadow-xl overflow-hidden max-h-48 overflow-y-auto">
                    {filteredUsers.length > 0 ? filteredUsers.map(u => (
                      <button 
                        key={u.id} 
                        type="button" 
                        onClick={() => { 
                          setForm((f: any) => ({...f, userId: u.id, clientName: "", clientPhone: ""})); 
                          setUserSearch(`${u.firstName} ${u.lastName}`); 
                        }} 
                        className="w-full px-4 py-3 text-right hover:bg-muted flex items-center justify-between border-b border last:border-0"
                      >
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-slate-950">{u.firstName} {u.lastName}</span>
                          <span className="text-[10px] text-muted-foreground dark:text-slate-400 font-bold">{u.email || u.phone}</span>
                        </div>
                        <CheckCircle className="w-4 h-4 text-foreground dark:text-slate-200" />
                      </button>
                    )) : <div className="p-4 text-center text-[10px] font-bold text-muted-foreground dark:text-slate-400">لا يوجد نتائج</div>}
                  </div>
                )}
              </div>

              {!form.userId ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className={labelCls}>اسم العميل</label>
                    <input 
                      value={form.clientName} 
                      onChange={e => setForm((f: any) => ({...f, clientName: e.target.value}))} 
                      className="w-full h-11 bg-card border border focus:border-slate-950 rounded-xl px-4 text-sm font-bold outline-none transition-all" 
                      placeholder="اسم العميل..." 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className={labelCls}>هاتف العميل</label>
                    <input 
                      value={form.clientPhone} 
                      onChange={e => setForm((f: any) => ({...f, clientPhone: e.target.value}))} 
                      className="w-full h-11 bg-card border border focus:border-slate-950 rounded-xl px-4 text-sm font-bold outline-none transition-all" 
                      placeholder="05xxxxxxxx" 
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center bg-emerald-50/50 border border-emerald-100/50 rounded-2xl p-3 h-11 mt-6">
                  <span className="text-[11px] font-bold text-emerald-700">✓ سيتم نشر هذا العرض باسم المستخدم المحدد أعلاه.</span>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">بيانات العقار الأساسية</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className={labelCls}>تصنيف العقار</label>
                <div className="flex gap-2 p-1 bg-muted rounded-xl h-11 items-center">
                  <button
                    type="button"
                    onClick={() => handleCategoryChange("residential")}
                    className={`flex-1 h-9 rounded-lg text-xs font-black transition-all ${
                      form.mainCategory === "residential"
                        ? "bg-card text-slate-950 shadow-sm"
                        : "text-muted-foreground dark:text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    سكني
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCategoryChange("commercial")}
                    className={`flex-1 h-9 rounded-lg text-xs font-black transition-all ${
                      form.mainCategory === "commercial"
                        ? "bg-card text-slate-950 shadow-sm"
                        : "text-muted-foreground dark:text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    تجاري
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className={labelCls}>نوع العقار</label>
                <select 
                  value={form.propertyType} 
                  onChange={e => setForm((f: any) => ({...f, propertyType: e.target.value}))} 
                  className={inputCls}
                >
                  {propertyTypeOptions[form.mainCategory].map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className={labelCls}>نوع الصفقة</label>
                <select 
                  value={form.dealType} 
                  onChange={e => setForm((f: any) => ({...f, dealType: e.target.value}))} 
                  className={inputCls}
                >
                  <option value="بيع">بيع</option>
                  <option value="إيجار">إيجار</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className={labelCls}>المدينة</label>
                <input 
                  value={form.city} 
                  onChange={e => setForm((f: any) => ({...f, city: e.target.value}))} 
                  className={inputCls} 
                />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>الحي</label>
                <input 
                  value={form.neighborhood} 
                  onChange={e => setForm((f: any) => ({...f, neighborhood: e.target.value}))} 
                  className={inputCls} 
                />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className={labelCls}>العنوان الكامل (يظهر في وصف الإعلان)</label>
                <input 
                  value={form.address} 
                  onChange={e => setForm((f: any) => ({...f, address: e.target.value}))} 
                  className={inputCls} 
                  placeholder=": شارع العليا العام، حي الورود..."
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className={labelCls}>المساحة (م²)</label>
                <input 
                  type="number" 
                  value={form.area || ''} 
                  onChange={e => setForm((f: any) => ({...f, area: parseFloat(e.target.value) || 0}))} 
                  className={inputCls} 
                  placeholder="0"
                />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>الطول (م)</label>
                <input 
                  type="number" 
                  value={form.length} 
                  onChange={e => setForm((f: any) => ({...f, length: e.target.value}))} 
                  className={inputCls} 
                  placeholder="اختياري"
                />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>العرض (م)</label>
                <input 
                  type="number" 
                  value={form.width} 
                  onChange={e => setForm((f: any) => ({...f, width: e.target.value}))} 
                  className={inputCls} 
                  placeholder="اختياري"
                />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>عرض الشارع (م)</label>
                <input 
                  type="number" 
                  value={form.streetWidth} 
                  onChange={e => setForm((f: any) => ({...f, streetWidth: e.target.value}))} 
                  className={inputCls} 
                  placeholder="اختياري"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className={labelCls}>السعر</label>
                <input 
                  type="number" 
                  value={form.price || ''} 
                  onChange={e => setForm((f: any) => ({...f, price: parseFloat(e.target.value) || 0}))} 
                  className={inputCls} 
                  placeholder="0"
                />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>عمر العقار</label>
                <input 
                  value={form.propertyAge} 
                  onChange={e => setForm((f: any) => ({...f, propertyAge: e.target.value}))} 
                  className={inputCls} 
                  placeholder=": جديد، سنتين..." 
                />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>الاتجاه</label>
                <select 
                  value={form.direction} 
                  onChange={e => setForm((f: any) => ({...f, direction: e.target.value}))} 
                  className={inputCls}
                >
                  <option value="شمال">شمال</option>
                  <option value="جنوب">جنوب</option>
                  <option value="شرق">شرق</option>
                  <option value="غرب">غرب</option>
                  <option value="شمال شرق">شمال شرق</option>
                  <option value="شمال غرب">شمال غرب</option>
                  <option value="جنوب شرق">جنوب شرق</option>
                  <option value="جنوب غرب">جنوب غرب</option>
                  <option value="3 شوارع">3 شوارع</option>
                  <option value="4 شوارع">4 شوارع</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className={labelCls}>نوع الصك</label>
                <select 
                  value={form.deedType} 
                  onChange={e => setForm((f: any) => ({...f, deedType: e.target.value}))} 
                  className={inputCls}
                >
                  <option value="صك إلكتروني">صك إلكتروني</option>
                  <option value="صك ورقي">صك ورقي</option>
                  <option value="أخرى">أخرى</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className={labelCls}>حالة العقار</label>
                <select 
                  value={form.propertyCondition} 
                  onChange={e => setForm((f: any) => ({...f, propertyCondition: e.target.value}))} 
                  className={inputCls}
                >
                  <option value="جديد">جديد</option>
                  <option value="مستعمل">مستعمل</option>
                  <option value="مجدد">مجدد</option>
                </select>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className={labelCls}>رابط الموقع الجغرافي (خرائط Google)</label>
                <input 
                  value={form.locationUrl} 
                  onChange={e => setForm((f: any) => ({...f, locationUrl: e.target.value}))} 
                  className={inputCls} 
                  placeholder="https://maps.google.com/..."
                />
              </div>
            </div>
          </div>

          {/* Detailed Property specifications (shown only when applicable) */}
          {showDetailedFields && (
            <div className="calm-panel bg-muted/50 p-5 rounded-2xl border border-slate-200/80 space-y-4">
              <h3 className="text-xs font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">المواصفات التفصيلية</h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className={labelCls}>عدد الغرف</label>
                  <input
                    type="number"
                    value={form.rooms || ''}
                    onChange={e => setForm((f: any) => ({ ...f, rooms: parseInt(e.target.value) || 0 }))}
                    className={inputCls}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>عدد دورات المياه</label>
                  <input
                    type="number"
                    value={form.bathrooms || ''}
                    onChange={e => setForm((f: any) => ({ ...f, bathrooms: parseInt(e.target.value) || 0 }))}
                    className={inputCls}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>غرف المعيشة (المجالس)</label>
                  <input
                    type="number"
                    value={form.livingRooms || ''}
                    onChange={e => setForm((f: any) => ({ ...f, livingRooms: parseInt(e.target.value) || 0 }))}
                    className={inputCls}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>المطابخ</label>
                  <input
                    type="number"
                    value={form.kitchens || ''}
                    onChange={e => setForm((f: any) => ({ ...f, kitchens: parseInt(e.target.value) || 0 }))}
                    className={inputCls}
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className={labelCls}>عدد الأدوار</label>
                  <input
                    type="number"
                    value={form.floors || ''}
                    onChange={e => setForm((f: any) => ({ ...f, floors: parseInt(e.target.value) || 0 }))}
                    className={inputCls}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>عدد الشقق</label>
                  <input
                    type="number"
                    value={form.apartments || ''}
                    onChange={e => setForm((f: any) => ({ ...f, apartments: parseInt(e.target.value) || 0 }))}
                    className={inputCls}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>مساحة البناء (م²)</label>
                  <input
                    type="number"
                    value={form.buildingArea || ''}
                    onChange={e => setForm((f: any) => ({ ...f, buildingArea: parseFloat(e.target.value) || 0 }))}
                    className={inputCls}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>حالة الأثاث</label>
                  <select
                    value={form.furnitureStatus}
                    onChange={e => setForm((f: any) => ({ ...f, furnitureStatus: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="unfurnished">غير مفروش</option>
                    <option value="furnished">مفروش</option>
                    <option value="semi-furnished">نصف مفروش</option>
                  </select>
                </div>
              </div>

              {/* Checkboxes for features */}
              <div className="grid grid-cols-2 md:grid-cols-6 gap-3 pt-2">
                <label className="flex items-center gap-2 px-3 py-2.5 bg-card hover:bg-muted rounded-xl cursor-pointer transition-colors border border select-none">
                  <input
                    type="checkbox"
                    checked={form.hasMaidRoom}
                    onChange={e => setForm((f: any) => ({ ...f, hasMaidRoom: e.target.checked }))}
                    className="rounded border-slate-300 text-slate-900 focus:ring-border focus:dark:ring-slate-900 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-700">غرفة خادمة</span>
                </label>

                <label className="flex items-center gap-2 px-3 py-2.5 bg-card hover:bg-muted rounded-xl cursor-pointer transition-colors border border select-none">
                  <input
                    type="checkbox"
                    checked={form.hasRoof}
                    onChange={e => setForm((f: any) => ({ ...f, hasRoof: e.target.checked }))}
                    className="rounded border-slate-300 text-slate-900 focus:ring-border focus:dark:ring-slate-900 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-700">روف / سطح</span>
                </label>

                <label className="flex items-center gap-2 px-3 py-2.5 bg-card hover:bg-muted rounded-xl cursor-pointer transition-colors border border select-none">
                  <input
                    type="checkbox"
                    checked={form.hasExternalAnnex}
                    onChange={e => setForm((f: any) => ({ ...f, hasExternalAnnex: e.target.checked }))}
                    className="rounded border-slate-300 text-slate-900 focus:ring-border focus:dark:ring-slate-900 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-700">ملحق خارجي</span>
                </label>

                <label className="flex items-center gap-2 px-3 py-2.5 bg-card hover:bg-muted rounded-xl cursor-pointer transition-colors border border select-none">
                  <input
                    type="checkbox"
                    checked={form.hasGarage}
                    onChange={e => setForm((f: any) => ({ ...f, hasGarage: e.target.checked }))}
                    className="rounded border-slate-300 text-slate-900 focus:ring-border focus:dark:ring-slate-900 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-700">كراج سيارة</span>
                </label>

                <label className="flex items-center gap-2 px-3 py-2.5 bg-card hover:bg-muted rounded-xl cursor-pointer transition-colors border border select-none">
                  <input
                    type="checkbox"
                    checked={form.hasPool}
                    onChange={e => setForm((f: any) => ({ ...f, hasPool: e.target.checked }))}
                    className="rounded border-slate-300 text-slate-900 focus:ring-border focus:dark:ring-slate-900 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-700">مسبح</span>
                </label>

                <label className="flex items-center gap-2 px-3 py-2.5 bg-card hover:bg-muted rounded-xl cursor-pointer transition-colors border border select-none">
                  <input
                    type="checkbox"
                    checked={form.hasElevator}
                    onChange={e => setForm((f: any) => ({ ...f, hasElevator: e.target.checked }))}
                    className="rounded border-slate-300 text-slate-900 focus:ring-border focus:dark:ring-slate-900 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-700">مصعد</span>
                </label>
              </div>
            </div>
          )}

          {/* Media upload section */}
          <div className="calm-panel bg-muted/50 p-5 rounded-2xl border border-slate-200/80 space-y-4">
            <h3 className="text-xs font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">المرفقات والوسائط</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className={labelCls}>صور العقار</label>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    if (e.target.files) {
                      setImages(Array.from(e.target.files));
                    }
                  }}
                  className="w-full h-11 bg-card border border focus:border-slate-950 rounded-xl px-4 py-2 text-sm font-bold outline-none transition-all cursor-pointer"
                />
                {images.length > 0 && (
                  <p className="text-[10px] text-emerald-600 font-bold mt-1">
                    تم اختيار {images.length} صور
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className={labelCls}>فيديو ثلاثي الأبعاد (3D Video)</label>
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setVideoFile(e.target.files[0]);
                    }
                  }}
                  className="w-full h-11 bg-card border border focus:border-slate-950 rounded-xl px-4 py-2 text-sm font-bold outline-none transition-all cursor-pointer"
                />
                {videoFile && (
                  <p className="text-[10px] text-emerald-600 font-bold mt-1">
                    تم اختيار الفيديو: {videoFile.name}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className={labelCls}>حالة العرض</label>
              <select 
                value={form.status} 
                onChange={e => setForm((f: any) => ({...f, status: e.target.value}))} 
                className={inputCls}
              >
                <option value="published">منشور</option>
                <option value="draft">مسودة</option>
                <option value="sold">تم البيع</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className={labelCls}>ملاحظات إضافية</label>
              <textarea 
                value={form.additionalNotes} 
                onChange={e => setForm((f: any) => ({...f, additionalNotes: e.target.value}))} 
                className="w-full h-11 min-h-[44px] bg-muted border-transparent border focus:border-slate-950 rounded-xl px-4 py-2.5 text-sm font-bold outline-none transition-all resize-none"
                placeholder="أدخل أي ملاحظات إضافية عن العقار..."
              />
            </div>
          </div>

          <button 
            type="submit" 
            disabled={loading} 
            className="w-full h-14 bg-background dark:bg-slate-950 text-foreground dark:text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-black transition-all flex items-center justify-center gap-2 mt-4 shadow-sm dark:shadow-xl shadow-primary/5 dark:shadow-stone-400/20"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
            نشر العرض الآن
          </button>
        </form>
      </motion.div>
    </div>
  );
}


function EditOfferModal({ offer, onClose, onSuccess }: { offer: any; onClose: () => void; onSuccess: () => void }) {
  const { language, t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(true);

  const [images, setImages] = useState<File[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);

  const [form, setForm] = useState<any>({
    userId: offer.userId || "",
    clientName: offer.clientName || "",
    clientPhone: offer.clientPhone || "",
    mainCategory: offer.mainCategory || "residential",
    propertyType: offer.propertyType || "فيلا",
    dealType: offer.dealType || "بيع",
    price: offer.price || 0,
    area: offer.area || 1,
    length: offer.length || "",
    width: offer.width || "",
    streetWidth: offer.streetWidth || "",
    city: offer.city || "الرياض",
    neighborhood: offer.neighborhood || "",
    propertyAge: offer.propertyAge || "جديد",
    direction: offer.direction || "شمال",
    deedType: offer.deedType || "صك إلكتروني",
    propertyCondition: offer.propertyCondition || "جديد",
    rooms: offer.rooms || 0,
    bathrooms: offer.bathrooms || 0,
    livingRooms: offer.livingRooms || 0,
    kitchens: offer.kitchens || 0,
    floors: offer.floors || 0,
    apartments: offer.apartments || 0,
    hasMaidRoom: offer.hasMaidRoom || false,
    hasRoof: offer.hasRoof || false,
    hasExternalAnnex: offer.hasExternalAnnex || false,
    buildingArea: offer.buildingArea || 0,
    hasGarage: offer.hasGarage || false,
    hasPool: offer.hasPool || false,
    hasElevator: offer.hasElevator || false,
    furnitureStatus: offer.furnitureStatus || "unfurnished",
    locationUrl: offer.locationUrl || "",
    address: offer.address || "",
    status: offer.status || "published",
    additionalNotes: offer.additionalNotes || ""
  });

  const propertyTypeOptions: Record<string, string[]> = {
    residential: ["فيلا", "شقة", "قصر", "أرض", "بيت شعبي", "أرض سكنية"],
    commercial: ["محل", "مكتب", "عمارة", "مستودع", "محل تجاري", "برج", "مصنع", "فندق", "تجاري"]
  };

  useEffect(() => {
    usersApi.findAll().then(res => {
      const allUsers = res.data || [];
      setUsers(allUsers);
      if (offer.userId) {
        const found = allUsers.find((u: any) => u.id === offer.userId);
        if (found) {
          setUserSearch(`${found.firstName} ${found.lastName}`);
        }
      }
    }).finally(() => setLoadingUsers(false));
  }, [offer.userId]);

  const handleCategoryChange = (cat: "residential" | "commercial") => {
    setForm((f: any) => ({
      ...f,
      mainCategory: cat,
      propertyType: cat === "residential" ? "فيلا" : "عمارة"
    }));
  };

  const filteredUsers = users.filter(u => 
    `${u.firstName} ${u.lastName}`.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.phone?.includes(userSearch)
  ).slice(0, 5);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.neighborhood) return toast.error("يرجى إدخال الحي");
    if (!form.city) return toast.error("يرجى إدخال المدينة");
    if (form.price <= 0) return toast.error("يرجى إدخال سعر صحيح");
    if (form.area <= 0) return toast.error("يرجى إدخال مساحة صحيحة");

    setLoading(true);
    try {
      const payload: any = offerDescriptionFields(form);
      if (!payload.userId) {
        delete payload.userId;
      }
      
      // Parse numeric/boolean properties to match NestJS expectations
      payload.price = parseFloat(payload.price) || 0;
      payload.area = parseFloat(payload.area) || 0;
      payload.length = payload.length ? parseFloat(payload.length) : undefined;
      payload.width = payload.width ? parseFloat(payload.width) : undefined;
      payload.streetWidth = payload.streetWidth ? parseFloat(payload.streetWidth) : undefined;
      payload.rooms = payload.rooms ? parseInt(payload.rooms) : undefined;
      payload.bathrooms = payload.bathrooms ? parseInt(payload.bathrooms) : undefined;
      payload.livingRooms = payload.livingRooms ? parseInt(payload.livingRooms) : undefined;
      payload.kitchens = payload.kitchens ? parseInt(payload.kitchens) : undefined;
      payload.floors = payload.floors ? parseInt(payload.floors) : undefined;
      payload.apartments = payload.apartments ? parseInt(payload.apartments) : undefined;
      payload.buildingArea = payload.buildingArea ? parseFloat(payload.buildingArea) : undefined;

      await offersApi.update(offer.id, payload);

      // Upload media if present
      if (images.length > 0) {
        await offersApi.uploadMedia(offer.id, images);
      }
      
      // Upload 3D video if present
      if (videoFile) {
        await offersApi.upload3DVideos(offer.id, [videoFile]);
      }

      toast.success("تم تحديث العرض بنجاح");
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "فشل تحديث العرض");
    } finally {
      setLoading(false);
    }
  };

  const inputCls = "w-full h-11 bg-muted border-transparent border focus:border-slate-950 rounded-xl px-4 text-sm font-bold outline-none transition-all";
  const labelCls = "text-[10px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest block mb-1.5";

  // Check if detailed specifications should be shown based on property type
  const showDetailedFields = ["فيلا", "شقة", "قصر", "عمارة", "مكتب"].includes(form.propertyType);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/60 dark:bg-slate-950/60 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="calm-panel bg-card w-full max-w-4xl rounded-[1rem] p-4 sm:p-8 shadow-sm dark:shadow-2xl relative max-h-[90vh] overflow-y-auto hide-scrollbar">
        <button onClick={onClose} className="absolute left-8 top-8 p-2 text-muted-foreground dark:text-slate-300 hover:text-slate-950 transition-colors"><X className="w-5 h-5" /></button>
        
        <div className="flex items-center gap-3 mb-8">
          <div className="calm-icon w-12 h-12 rounded-2xl bg-background dark:bg-slate-950 flex items-center justify-center text-foreground dark:text-white">
            <Edit2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-950">تعديل العرض العقاري</h2>
            <p className="text-xs text-muted-foreground dark:text-slate-400 font-bold">تعديل بيانات العرض العقاري الحالي وحفظ التغييرات</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="calm-panel bg-muted/50 p-5 rounded-2xl border border-slate-200/80 space-y-4">
            <h3 className="text-xs font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">معلومات المعلن</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1 relative">
                <label className={labelCls}>المعلن (اختياري)</label>
                <div className="relative">
                  <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground dark:text-slate-400" />
                  <input 
                    value={userSearch} 
                    onChange={e => { 
                      setUserSearch(e.target.value); 
                      if(form.userId) setForm((f: any) => ({...f, userId: ""})) 
                    }} 
                    className="w-full h-11 bg-card border border focus:border-slate-950 rounded-xl pr-10 pl-4 text-sm font-bold outline-none transition-all" 
                    placeholder="ابحث بالاسم أو اترك فارغاً للمجهول..." 
                  />
                  {form.userId && (
                    <button 
                      type="button" 
                      onClick={() => {
                        setForm((f: any) => ({ ...f, userId: "" }));
                        setUserSearch("");
                      }}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 px-2 py-1 rounded-md"
                    >
                      إلغاء
                    </button>
                  )}
                </div>
                {userSearch && !form.userId && (
                  <div className="calm-panel absolute top-full left-0 right-0 z-50 mt-1 bg-card border border rounded-xl shadow-sm dark:shadow-xl overflow-hidden max-h-48 overflow-y-auto">
                    {filteredUsers.length > 0 ? filteredUsers.map(u => (
                      <button 
                        key={u.id} 
                        type="button" 
                        onClick={() => { 
                          setForm((f: any) => ({...f, userId: u.id, clientName: "", clientPhone: ""})); 
                          setUserSearch(`${u.firstName} ${u.lastName}`); 
                        }} 
                        className="w-full px-4 py-3 text-right hover:bg-muted flex items-center justify-between border-b border last:border-0"
                      >
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-slate-950">{u.firstName} {u.lastName}</span>
                          <span className="text-[10px] text-muted-foreground dark:text-slate-400 font-bold">{u.email || u.phone}</span>
                        </div>
                        <CheckCircle className="w-4 h-4 text-foreground dark:text-slate-200" />
                      </button>
                    )) : <div className="p-4 text-center text-[10px] font-bold text-muted-foreground dark:text-slate-400">لا يوجد نتائج</div>}
                  </div>
                )}
              </div>

              {!form.userId ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className={labelCls}>اسم العميل</label>
                    <input 
                      value={form.clientName} 
                      onChange={e => setForm((f: any) => ({...f, clientName: e.target.value}))} 
                      className="w-full h-11 bg-card border border focus:border-slate-950 rounded-xl px-4 text-sm font-bold outline-none transition-all" 
                      placeholder="اسم العميل..." 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className={labelCls}>هاتف العميل</label>
                    <input 
                      value={form.clientPhone} 
                      onChange={e => setForm((f: any) => ({...f, clientPhone: e.target.value}))} 
                      className="w-full h-11 bg-card border border focus:border-slate-950 rounded-xl px-4 text-sm font-bold outline-none transition-all" 
                      placeholder="05xxxxxxxx" 
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center bg-emerald-50/50 border border-emerald-100/50 rounded-2xl p-3 h-11 mt-6">
                  <span className="text-[11px] font-bold text-emerald-700">✓ هذا العرض مرتبط بالمستخدم المحدد أعلاه.</span>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">بيانات العقار الأساسية</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className={labelCls}>تصنيف العقار</label>
                <div className="flex gap-2 p-1 bg-muted rounded-xl h-11 items-center">
                  <button
                    type="button"
                    onClick={() => handleCategoryChange("residential")}
                    className={`flex-1 h-9 rounded-lg text-xs font-black transition-all ${
                      form.mainCategory === "residential"
                        ? "bg-card text-slate-950 shadow-sm"
                        : "text-muted-foreground dark:text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    سكني
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCategoryChange("commercial")}
                    className={`flex-1 h-9 rounded-lg text-xs font-black transition-all ${
                      form.mainCategory === "commercial"
                        ? "bg-card text-slate-950 shadow-sm"
                        : "text-muted-foreground dark:text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    تجاري
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className={labelCls}>نوع العقار</label>
                <select 
                  value={form.propertyType} 
                  onChange={e => setForm((f: any) => ({...f, propertyType: e.target.value}))} 
                  className={inputCls}
                >
                  {propertyTypeOptions[form.mainCategory].map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className={labelCls}>نوع الصفقة</label>
                <select 
                  value={form.dealType} 
                  onChange={e => setForm((f: any) => ({...f, dealType: e.target.value}))} 
                  className={inputCls}
                >
                  <option value="بيع">بيع</option>
                  <option value="إيجار">إيجار</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className={labelCls}>المدينة</label>
                <input 
                  value={form.city} 
                  onChange={e => setForm((f: any) => ({...f, city: e.target.value}))} 
                  className={inputCls} 
                />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>الحي</label>
                <input 
                  value={form.neighborhood} 
                  onChange={e => setForm((f: any) => ({...f, neighborhood: e.target.value}))} 
                  className={inputCls} 
                />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className={labelCls}>العنوان الكامل (يظهر في وصف الإعلان)</label>
                <input 
                  value={form.address} 
                  onChange={e => setForm((f: any) => ({...f, address: e.target.value}))} 
                  className={inputCls} 
                  placeholder=": شارع العليا العام، حي الورود..."
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className={labelCls}>المساحة (م²)</label>
                <input 
                  type="number" 
                  value={form.area || ''} 
                  onChange={e => setForm((f: any) => ({...f, area: parseFloat(e.target.value) || 0}))} 
                  className={inputCls} 
                  placeholder="0"
                />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>الطول (م)</label>
                <input 
                  type="number" 
                  value={form.length} 
                  onChange={e => setForm((f: any) => ({...f, length: e.target.value}))} 
                  className={inputCls} 
                  placeholder="اختياري"
                />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>العرض (م)</label>
                <input 
                  type="number" 
                  value={form.width} 
                  onChange={e => setForm((f: any) => ({...f, width: e.target.value}))} 
                  className={inputCls} 
                  placeholder="اختياري"
                />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>عرض الشارع (م)</label>
                <input 
                  type="number" 
                  value={form.streetWidth} 
                  onChange={e => setForm((f: any) => ({...f, streetWidth: e.target.value}))} 
                  className={inputCls} 
                  placeholder="اختياري"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className={labelCls}>السعر</label>
                <input 
                  type="number" 
                  value={form.price || ''} 
                  onChange={e => setForm((f: any) => ({...f, price: parseFloat(e.target.value) || 0}))} 
                  className={inputCls} 
                  placeholder="0"
                />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>عمر العقار</label>
                <input 
                  value={form.propertyAge} 
                  onChange={e => setForm((f: any) => ({...f, propertyAge: e.target.value}))} 
                  className={inputCls} 
                  placeholder=": جديد، سنتين..." 
                />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>الاتجاه</label>
                <select 
                  value={form.direction} 
                  onChange={e => setForm((f: any) => ({...f, direction: e.target.value}))} 
                  className={inputCls}
                >
                  <option value="شمال">شمال</option>
                  <option value="جنوب">جنوب</option>
                  <option value="شرق">شرق</option>
                  <option value="غرب">غرب</option>
                  <option value="شمال شرق">شمال شرق</option>
                  <option value="شمال غرب">شمال غرب</option>
                  <option value="جنوب شرق">جنوب شرق</option>
                  <option value="جنوب غرب">جنوب غرب</option>
                  <option value="3 شوارع">3 شوارع</option>
                  <option value="4 شوارع">4 شوارع</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className={labelCls}>نوع الصك</label>
                <select 
                  value={form.deedType} 
                  onChange={e => setForm((f: any) => ({...f, deedType: e.target.value}))} 
                  className={inputCls}
                >
                  <option value="صك إلكتروني">صك إلكتروني</option>
                  <option value="صك ورقي">صك ورقي</option>
                  <option value="أخرى">أخرى</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className={labelCls}>حالة العقار</label>
                <select 
                  value={form.propertyCondition} 
                  onChange={e => setForm((f: any) => ({...f, propertyCondition: e.target.value}))} 
                  className={inputCls}
                >
                  <option value="جديد">جديد</option>
                  <option value="مستعمل">مستعمل</option>
                  <option value="مجدد">مجدد</option>
                </select>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className={labelCls}>رابط الموقع الجغرافي (خرائط Google)</label>
                <input 
                  value={form.locationUrl} 
                  onChange={e => setForm((f: any) => ({...f, locationUrl: e.target.value}))} 
                  className={inputCls} 
                  placeholder="https://maps.google.com/..."
                />
              </div>
            </div>
          </div>

          {/* Detailed Property specifications (shown only when applicable) */}
          {showDetailedFields && (
            <div className="calm-panel bg-muted/50 p-5 rounded-2xl border border-slate-200/80 space-y-4">
              <h3 className="text-xs font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">المواصفات التفصيلية</h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className={labelCls}>عدد الغرف</label>
                  <input
                    type="number"
                    value={form.rooms || ''}
                    onChange={e => setForm((f: any) => ({ ...f, rooms: parseInt(e.target.value) || 0 }))}
                    className={inputCls}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>عدد دورات المياه</label>
                  <input
                    type="number"
                    value={form.bathrooms || ''}
                    onChange={e => setForm((f: any) => ({ ...f, bathrooms: parseInt(e.target.value) || 0 }))}
                    className={inputCls}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>غرف المعيشة (المجالس)</label>
                  <input
                    type="number"
                    value={form.livingRooms || ''}
                    onChange={e => setForm((f: any) => ({ ...f, livingRooms: parseInt(e.target.value) || 0 }))}
                    className={inputCls}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>المطابخ</label>
                  <input
                    type="number"
                    value={form.kitchens || ''}
                    onChange={e => setForm((f: any) => ({ ...f, kitchens: parseInt(e.target.value) || 0 }))}
                    className={inputCls}
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className={labelCls}>عدد الأدوار</label>
                  <input
                    type="number"
                    value={form.floors || ''}
                    onChange={e => setForm((f: any) => ({ ...f, floors: parseInt(e.target.value) || 0 }))}
                    className={inputCls}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>عدد الشقق</label>
                  <input
                    type="number"
                    value={form.apartments || ''}
                    onChange={e => setForm((f: any) => ({ ...f, apartments: parseInt(e.target.value) || 0 }))}
                    className={inputCls}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>مساحة البناء (م²)</label>
                  <input
                    type="number"
                    value={form.buildingArea || ''}
                    onChange={e => setForm((f: any) => ({ ...f, buildingArea: parseFloat(e.target.value) || 0 }))}
                    className={inputCls}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>حالة الأثاث</label>
                  <select
                    value={form.furnitureStatus}
                    onChange={e => setForm((f: any) => ({ ...f, furnitureStatus: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="unfurnished">غير مفروش</option>
                    <option value="furnished">مفروش</option>
                    <option value="semi-furnished">نصف مفروش</option>
                  </select>
                </div>
              </div>

              {/* Checkboxes for features */}
              <div className="grid grid-cols-2 md:grid-cols-6 gap-3 pt-2">
                <label className="flex items-center gap-2 px-3 py-2.5 bg-card hover:bg-muted rounded-xl cursor-pointer transition-colors border border select-none">
                  <input
                    type="checkbox"
                    checked={form.hasMaidRoom}
                    onChange={e => setForm((f: any) => ({ ...f, hasMaidRoom: e.target.checked }))}
                    className="rounded border-slate-300 text-slate-900 focus:ring-border focus:dark:ring-slate-900 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-700">غرفة خادمة</span>
                </label>

                <label className="flex items-center gap-2 px-3 py-2.5 bg-card hover:bg-muted rounded-xl cursor-pointer transition-colors border border select-none">
                  <input
                    type="checkbox"
                    checked={form.hasRoof}
                    onChange={e => setForm((f: any) => ({ ...f, hasRoof: e.target.checked }))}
                    className="rounded border-slate-300 text-slate-900 focus:ring-border focus:dark:ring-slate-900 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-700">روف / سطح</span>
                </label>

                <label className="flex items-center gap-2 px-3 py-2.5 bg-card hover:bg-muted rounded-xl cursor-pointer transition-colors border border select-none">
                  <input
                    type="checkbox"
                    checked={form.hasExternalAnnex}
                    onChange={e => setForm((f: any) => ({ ...f, hasExternalAnnex: e.target.checked }))}
                    className="rounded border-slate-300 text-slate-900 focus:ring-border focus:dark:ring-slate-900 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-700">ملحق خارجي</span>
                </label>

                <label className="flex items-center gap-2 px-3 py-2.5 bg-card hover:bg-muted rounded-xl cursor-pointer transition-colors border border select-none">
                  <input
                    type="checkbox"
                    checked={form.hasGarage}
                    onChange={e => setForm((f: any) => ({ ...f, hasGarage: e.target.checked }))}
                    className="rounded border-slate-300 text-slate-900 focus:ring-border focus:dark:ring-slate-900 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-700">كراج سيارة</span>
                </label>

                <label className="flex items-center gap-2 px-3 py-2.5 bg-card hover:bg-muted rounded-xl cursor-pointer transition-colors border border select-none">
                  <input
                    type="checkbox"
                    checked={form.hasPool}
                    onChange={e => setForm((f: any) => ({ ...f, hasPool: e.target.checked }))}
                    className="rounded border-slate-300 text-slate-900 focus:ring-border focus:dark:ring-slate-900 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-700">مسبح</span>
                </label>

                <label className="flex items-center gap-2 px-3 py-2.5 bg-card hover:bg-muted rounded-xl cursor-pointer transition-colors border border select-none">
                  <input
                    type="checkbox"
                    checked={form.hasElevator}
                    onChange={e => setForm((f: any) => ({ ...f, hasElevator: e.target.checked }))}
                    className="rounded border-slate-300 text-slate-900 focus:ring-border focus:dark:ring-slate-900 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-700">مصعد</span>
                </label>
              </div>
            </div>
          )}

          {/* Media upload section */}
          <div className="calm-panel bg-muted/50 p-5 rounded-2xl border border-slate-200/80 space-y-4">
            <h3 className="text-xs font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">المرفقات والوسائط الجديدة (اختياري)</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className={labelCls}>إضافة صور جديدة للعقار</label>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    if (e.target.files) {
                      setImages(Array.from(e.target.files));
                    }
                  }}
                  className="w-full h-11 bg-card border border focus:border-slate-950 rounded-xl px-4 py-2 text-sm font-bold outline-none transition-all cursor-pointer"
                />
                {images.length > 0 && (
                  <p className="text-[10px] text-emerald-600 font-bold mt-1">
                    تم اختيار {images.length} صور جديدة
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className={labelCls}>تحديث فيديو ثلاثي الأبعاد (3D Video)</label>
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setVideoFile(e.target.files[0]);
                    }
                  }}
                  className="w-full h-11 bg-card border border focus:border-slate-950 rounded-xl px-4 py-2 text-sm font-bold outline-none transition-all cursor-pointer"
                />
                {videoFile && (
                  <p className="text-[10px] text-emerald-600 font-bold mt-1">
                    تم اختيار الفيديو الجديد: {videoFile.name}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className={labelCls}>حالة العرض</label>
              <select 
                value={form.status} 
                onChange={e => setForm((f: any) => ({...f, status: e.target.value}))} 
                className={inputCls}
              >
                <option value="published">منشور</option>
                <option value="draft">مسودة</option>
                <option value="sold">تم البيع</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className={labelCls}>ملاحظات إضافية</label>
              <textarea 
                value={form.additionalNotes} 
                onChange={e => setForm((f: any) => ({...f, additionalNotes: e.target.value}))} 
                className="w-full h-11 min-h-[44px] bg-muted border-transparent border focus:border-slate-950 rounded-xl px-4 py-2.5 text-sm font-bold outline-none transition-all resize-none"
                placeholder="أدخل أي ملاحظات إضافية عن العقار..."
              />
            </div>
          </div>

          <button 
            type="submit" 
            disabled={loading} 
            className="w-full h-14 bg-background dark:bg-slate-950 text-foreground dark:text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-black transition-all flex items-center justify-center gap-2 mt-4 shadow-sm dark:shadow-xl shadow-primary/5 dark:shadow-stone-400/20"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
            حفظ التعديلات
          </button>
        </form>
      </motion.div>
    </div>
  );
}


export default function AdminOffersPage() {
  const { t, language } = useLanguage();
  const confirmDialog = useConfirmDialog();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [offers, setOffers] = useState<any[]>([]);
  const [editingOffer, setEditingOffer] = useState<any | null>(null);
  const [reports, setReports] = useState<OfferReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [propertyTypeFilter, setPropertyTypeFilter] = useState("all");
  const [publisherFilter, setPublisherFilter] = useState("all");
  const [activeFilter, setActiveFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [reportStatusFilter, setReportStatusFilter] = useState("pending");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const itemsPerPage = 10;

  const fetchOffers = async () => {
    try {
      setLoading(true);
      const res = await offersApi.findAll();
      if (res.data) {
        setOffers(res.data);
      }
    } catch (error) {
      console.error("Failed to fetch offers", error);
      toast.error(t('admin.error.fetch_failed') || "Failed to fetch data");
    } finally {
      setLoading(false);
    }
  };

  const fetchReports = async () => {
    try {
      setReportsLoading(true);
      const res = await offersApi.getReports(reportStatusFilter);
      setReports(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error("Failed to fetch offer reports", error);
      toast.error("فشل تحميل بلاغات العروض");
    } finally {
      setReportsLoading(false);
    }
  };

  useEffect(() => {
    fetchOffers();
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('user');
      if (stored) {
        try {
          setCurrentUser(JSON.parse(stored));
        } catch (e) {}
      }
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [reportStatusFilter]);

  const handleUpdateStatus = async (id: string, status: string) => {
    try {
      await offersApi.adminUpdateStatus(id, status);
      toast.success(t('admin.success.update') || "Updated successfully");
      fetchOffers();
    } catch (error) {
      toast.error(t('admin.error.update_failed') || "Update failed");
    }
  };

  const handleSetActive = async (id: string, isActive: boolean) => {
    try {
      await offersApi.setActive(id, isActive);
      toast.success(t('admin.success.update') || "Updated successfully");
      fetchOffers();
    } catch (error) {
      toast.error(t('admin.error.update_failed') || "Update failed");
    }
  };

  const handleDelete = async (id: string, hard: boolean = false) => {
    const confirmMsg = hard 
      ? (language === 'ar' ? 'هل أنت متأكد من الحذف النهائي؟ لا يمكن التراجع عن هذا الإجراء.' : 'Are you sure about permanent deletion? This cannot be undone.')
      : (language === 'ar' ? 'هل أنت متأكد من حذف هذا العرض؟' : 'Are you sure you want to delete this offer?');
    
    const ok = await confirmDialog({
      title: confirmMsg,
      confirmLabel: language === "ar" ? "تأكيد" : "Confirm",
      cancelLabel: language === "ar" ? "إلغاء" : "Cancel",
      destructive: hard,
    });
    if (!ok) return;

    try {
      if (hard) {
        await offersApi.delete(id);
      } else {
        await offersApi.remove(id);
      }
      toast.success(t('admin.success.delete') || "Deleted successfully");
      fetchOffers();
    } catch (error) {
      toast.error(t('admin.error.delete_failed') || "Deletion failed");
    }
  };

  const handleReportAction = async (reportId: string, action: 'reviewed' | 'dismissed' | 'stop') => {
    const stopOffer = action === 'stop';
    if (stopOffer) {
      const ok = await confirmDialog({
        title: "هل تريد إيقاف هذا العرض بسبب البلاغ؟",
        description: "سيتم إيقاف العرض وإغلاق ظهوره في الواجهة العامة.",
        confirmLabel: "إيقاف العرض",
        cancelLabel: "إلغاء",
        destructive: true,
      });
      if (!ok) return;
    }

    try {
      await offersApi.updateReport(reportId, {
        status: action === 'stop' ? 'resolved' : action,
        stopOffer,
      });
      toast.success("تم تحديث البلاغ");
      fetchReports();
      if (stopOffer) fetchOffers();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "فشل تحديث البلاغ");
    }
  };

  const isResidential = (type: string) => {
    const resTypes = ["فيلا", "شقة", "أرض", "عمارة", "أرض سكنية", "قصر", "بيت شعبي"];
    return resTypes.includes(type);
  };

  const isCommercial = (type: string) => {
    const commTypes = ["محل", "مكتب", "فندق", "برج", "مصنع", "مستودع", "محل تجاري", "تجاري"];
    return commTypes.includes(type);
  };

  const filteredOffers = offers.filter(offer => {
    const createdAt = offer.createdAt ? new Date(offer.createdAt) : null;
    const matchesStatus = statusFilter === "all" || offer.status === statusFilter;
    const matchesType = propertyTypeFilter === "all" || 
      (propertyTypeFilter === "residential" && isResidential(offer.propertyType)) ||
      (propertyTypeFilter === "commercial" && isCommercial(offer.propertyType));
    const matchesPublisher = publisherFilter === "all" || 
      (currentUser && (offer.userId === currentUser.id || offer.user?.id === currentUser.id));
    const matchesActive =
      activeFilter === "all" ||
      (activeFilter === "visible" && offer.isActive) ||
      (activeFilter === "hidden" && !offer.isActive);
    const matchesFrom = !dateFrom || (createdAt && createdAt >= new Date(dateFrom));
    const matchesTo = !dateTo || (createdAt && createdAt <= new Date(`${dateTo}T23:59:59`));
    const matchesSearch =
        offer.propertyType?.toLowerCase().includes(search.toLowerCase()) ||
        offer.city?.toLowerCase().includes(search.toLowerCase()) ||
        offer.neighborhood?.toLowerCase().includes(search.toLowerCase()) ||
        offer.user?.firstName?.toLowerCase().includes(search.toLowerCase()) ||
        offer.id.includes(search);
    return matchesStatus && matchesType && matchesActive && matchesFrom && matchesTo && matchesSearch && matchesPublisher;
  });
  const totalPages = Math.ceil(filteredOffers.length / itemsPerPage);
  const paginatedOffers = filteredOffers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);


  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, propertyTypeFilter, publisherFilter]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'published':
      case 'active': return <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-200 border-emerald-200">منشور</Badge>;
      case 'paused': return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-200 border-amber-200">متوقف</Badge>;
      case 'draft': return <Badge className="bg-muted text-slate-700 hover:bg-muted border">مسودة</Badge>;
      case 'rejected': return <Badge className="bg-red-100 text-red-700 hover:bg-red-200 border-red-200">مرفوض</Badge>;
      case 'sold': return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-200 border-blue-200">تم البيع</Badge>;
      default: return <Badge className="bg-muted text-slate-700">{status}</Badge>;
    }
  };

  const getReportReasonLabel = (reason: string) => {
    const labels: Record<string, string> = {
      spam: "إعلان مكرر أو بريد عشوائي",
      fake: "معلومات غير صحيحة",
      fraud: "احتيال أو محاولة نصب",
      offensive: "محتوى مسيء أو غير لائق",
      wrong_category: "تصنيف خاطئ",
      other: "سبب آخر",
    };
    return labels[reason] || reason;
  };

  const getReportStatusBadge = (status: string) => {
    switch (status) {
      case 'pending': return <Badge className="bg-red-100 text-red-700 hover:bg-red-200 border-red-200">جديد</Badge>;
      case 'reviewed': return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-200 border-blue-200">تمت المراجعة</Badge>;
      case 'resolved': return <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-200 border-emerald-200">تم الإجراء</Badge>;
      case 'dismissed': return <Badge className="bg-muted text-slate-700 hover:bg-muted border">مرفوض</Badge>;
      default: return <Badge className="bg-muted text-slate-700">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-8 p-6 lg:p-4 sm:p-8">
      <AnimatePresence>
        {isModalOpen && <CreateOfferModal onClose={() => setIsModalOpen(false)} onSuccess={fetchOffers} />}
        {editingOffer && <EditOfferModal offer={editingOffer} onClose={() => setEditingOffer(null)} onSuccess={fetchOffers} />}
      </AnimatePresence>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 md:gap-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-card dark:bg-slate-900 text-foreground dark:text-white text-[9px] font-black uppercase tracking-widest">
            <Tag className="w-3 h-3" />
            إدارة المحتوى
          </div>
          <h1 className="text-xl sm:text-3xl font-black tracking-tight text-slate-950">
            {t('admin.offers.title') || "إدارة العروض العقارية"}
          </h1>
          <p className="text-muted-foreground dark:text-slate-500 font-medium text-sm">
            عرض وتعديل والتحكم في جميع العروض المنشورة في المنصة
          </p>
        </div>
        
        <div className="grid w-full gap-3 md:w-auto md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <button 
            onClick={() => setIsModalOpen(true)}
            className="h-12 px-6 bg-background dark:bg-slate-950 text-foreground dark:text-white rounded-2xl font-black text-[11px] uppercase tracking-widest flex items-center gap-2 hover:bg-black transition-all shadow-lg shadow-primary/5 dark:shadow-stone-400/20"
          >
            <Plus className="w-4 h-4" />
            إضافة عرض
          </button>
          <div className="relative md:col-span-2">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground dark:text-slate-400" />
            <input 
              type="text" 
              placeholder={t('admin.search') || "بحث..."} 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-10 pl-4 py-2.5 rounded-2xl border border bg-card focus:outline-none focus:ring-2 focus:ring-border focus:dark:ring-slate-900 w-full md:w-64 text-sm font-bold shadow-sm transition-all"
            />
          </div>
          <select 
            value={statusFilter} 
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2.5 rounded-2xl border border bg-card focus:outline-none focus:ring-2 focus:ring-border focus:dark:ring-slate-900 text-sm font-bold shadow-sm cursor-pointer"
          >
            <option value="all">كل الحالات</option>
            <option value="published">منشور</option>
            <option value="paused">متوقف</option>
            <option value="draft">مسودة</option>
            <option value="sold">تم البيع</option>
          </select>
          <select value={propertyTypeFilter} onChange={(e) => setPropertyTypeFilter(e.target.value)} className="px-4 py-2.5 rounded-2xl border border bg-card focus:outline-none focus:ring-2 focus:ring-border focus:dark:ring-slate-900 text-sm font-bold shadow-sm cursor-pointer">
            <option value="all">الكل (سكني/تجاري)</option>
            <option value="residential">سكني</option>
            <option value="commercial">تجاري</option>
          </select>
          <select value={publisherFilter} onChange={(e) => setPublisherFilter(e.target.value)} className="px-4 py-2.5 rounded-2xl border border bg-card focus:outline-none focus:ring-2 focus:ring-border focus:dark:ring-slate-900 text-sm font-bold shadow-sm cursor-pointer">
            <option value="all">كل المعلنين</option>
            <option value="my_offers">العروض التي نشرتها</option>
          </select>
          <select value={activeFilter} onChange={(e) => setActiveFilter(e.target.value)} className="px-4 py-2.5 rounded-2xl border border bg-card focus:outline-none focus:ring-2 focus:ring-border focus:dark:ring-slate-900 text-sm font-bold shadow-sm">
            <option value="all">كل الظهور</option>
            <option value="visible">ظاهر</option>
            <option value="hidden">مخفي</option>
          </select>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="px-4 py-2.5 rounded-2xl border border bg-card text-sm font-bold shadow-sm" />
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="px-4 py-2.5 rounded-2xl border border bg-card text-sm font-bold shadow-sm" />
          <button type="button" onClick={() => { setSearch(""); setStatusFilter("all"); setPropertyTypeFilter("all"); setPublisherFilter("all"); setActiveFilter("all"); setDateFrom(""); setDateTo(""); }} className="px-4 py-2.5 rounded-2xl border border bg-card text-sm font-black shadow-sm">
            مسح
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
         <div className="calm-panel p-3 sm:p-6 bg-card border border rounded-3xl shadow-sm">
            <p className="text-[10px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest mb-1">إجمالي العروض</p>
            <p className="text-xl sm:text-3xl font-black text-slate-950 tabular-nums">{offers.length}</p>
         </div>
         <div className="calm-panel p-3 sm:p-6 bg-card border border rounded-3xl shadow-sm">
            <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-1">عروض نشطة</p>
            <p className="text-xl sm:text-3xl font-black text-emerald-600 tabular-nums">{offers.filter(o => o.status === 'published' || o.status === 'active').length}</p>
         </div>
         <div className="calm-panel p-3 sm:p-6 bg-card border border rounded-3xl shadow-sm">
            <p className="text-[10px] font-black text-amber-400 uppercase tracking-widest mb-1">بانتظار المراجعة</p>
            <p className="text-xl sm:text-3xl font-black text-amber-600 tabular-nums">{offers.filter(o => o.status === 'draft').length}</p>
         </div>
         <div className="calm-panel p-3 sm:p-6 bg-card border border-red-100 rounded-3xl shadow-sm">
            <p className="text-[10px] font-black text-red-400 uppercase tracking-widest mb-1">بلاغات العروض</p>
            <p className="text-xl sm:text-3xl font-black text-red-600 tabular-nums">{reports.length}</p>
         </div>
      </div>

      <div className="calm-panel bg-card border border rounded-[1.25rem] p-3 sm:p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
              <Flag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-950">بلاغات العروض</h2>
              <p className="text-xs font-bold text-muted-foreground dark:text-slate-400">مراجعة البلاغات واتخاذ إجراء على العرض عند الحاجة</p>
            </div>
          </div>
          <select
            value={reportStatusFilter}
            onChange={(e) => setReportStatusFilter(e.target.value)}
            className="h-11 px-4 rounded-2xl border border bg-card text-sm font-bold shadow-sm"
          >
            <option value="pending">بلاغات جديدة</option>
            <option value="reviewed">تمت المراجعة</option>
            <option value="resolved">تم الإجراء</option>
            <option value="dismissed">مرفوضة</option>
            <option value="all">كل البلاغات</option>
          </select>
        </div>

        {reportsLoading ? (
          <div className="py-10 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground dark:text-slate-400" />
          </div>
        ) : reports.length === 0 ? (
          <div className="rounded-2xl bg-muted py-10 text-center text-sm font-bold text-muted-foreground dark:text-slate-400">
            لا توجد بلاغات في هذه الحالة
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-1 md:grid-cols-2 gap-4">
            {reports.map((report) => (
              <div key={report.id} className="calm-panel rounded-3xl border border bg-muted/60 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      {getReportStatusBadge(report.status)}
                      <span className="text-[10px] font-black text-muted-foreground dark:text-slate-400">{new Date(report.createdAt).toLocaleString('ar-SA')}</span>
                    </div>
                    <h3 className="text-sm font-black text-slate-950 truncate">
                      {report.offer?.propertyType || "عرض عقاري"} - {report.offer?.city || "بدون مدينة"}
                    </h3>
                    <p className="text-xs font-bold text-muted-foreground dark:text-slate-500 mt-1">
                      السبب: {getReportReasonLabel(report.reason)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.open(`/offers/${report.offerId}`, '_blank')}
                    className="h-9 px-3 rounded-xl bg-card border border text-slate-700 text-[11px] font-black hover:bg-muted"
                  >
                    عرض
                  </button>
                </div>

                {report.message && (
                  <div className="calm-panel rounded-2xl bg-card border border p-3 text-sm font-bold text-slate-600 leading-relaxed">
                    {report.message}
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 text-xs font-bold text-muted-foreground dark:text-slate-500">
                  <span>المبلغ: {report.reporter ? `${report.reporter.firstName || ''} ${report.reporter.lastName || ''}`.trim() || report.reporter.email || 'مستخدم' : 'مستخدم غير معروف'}</span>
                  <span className="font-mono">#{report.id.slice(0, 8)}</span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleReportAction(report.id, 'reviewed')}
                    className="h-10 px-4 rounded-xl bg-blue-50 text-blue-700 text-[11px] font-black hover:bg-blue-100"
                  >
                    تمت المراجعة
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReportAction(report.id, 'stop')}
                    className="h-10 px-4 rounded-xl bg-red-600 text-white text-[11px] font-black hover:bg-red-700"
                  >
                    إيقاف العرض
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReportAction(report.id, 'dismissed')}
                    className="h-10 px-4 rounded-xl bg-card border border text-slate-700 text-[11px] font-black hover:bg-muted"
                  >
                    رفض البلاغ
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="calm-panel bg-card border border rounded-[1rem] overflow-hidden shadow-sm dark:shadow-xl">
        <div className="hidden md:block overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="px-3 py-3 sm:px-6 sm:py-4 font-black text-slate-900 text-[10px] uppercase tracking-widest">العرض</TableHead>
                <TableHead className="px-3 py-3 sm:px-6 sm:py-4 font-black text-slate-900 text-[10px] uppercase tracking-widest">المعلن</TableHead>
                <TableHead className="px-3 py-3 sm:px-6 sm:py-4 font-black text-slate-900 text-[10px] uppercase tracking-widest">الموقع</TableHead>
                <TableHead className="px-3 py-3 sm:px-6 sm:py-4 font-black text-slate-900 text-[10px] uppercase tracking-widest">السعر</TableHead>
                <TableHead className="px-3 py-3 sm:px-6 sm:py-4 font-black text-slate-900 text-[10px] uppercase tracking-widest">الحالة</TableHead>
                <TableHead className="px-3 py-3 sm:px-6 sm:py-4 font-black text-slate-900 text-[10px] uppercase tracking-widest text-left">إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                  <TableRow>
                      <TableCell colSpan={6} className="text-center py-20">
                        <div className="flex flex-col items-center gap-3">
                          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground dark:text-slate-400" />
                          <p className="text-xs font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">جاري تحميل البيانات...</p>
                        </div>
                      </TableCell>
                  </TableRow>
              ) : filteredOffers.length === 0 ? (
                  <TableRow>
                      <TableCell colSpan={6} className="text-center py-20">
                        <div className="flex flex-col items-center gap-3">
                          <AlertCircle className="w-12 h-12 text-foreground dark:text-slate-200" />
                          <p className="text-sm font-bold text-muted-foreground dark:text-slate-400">لا توجد عروض تطابق بحثك</p>
                        </div>
                      </TableCell>
                  </TableRow>
              ) : (
                  paginatedOffers.map((offer) => (
                  <TableRow key={offer.id} className="hover:bg-muted/50 group transition-colors">
                      <TableCell className="px-3 py-3 sm:px-6 sm:py-4">
                        <div className="flex flex-col">
                          <span className="font-black text-slate-900 text-sm">{offer.propertyType}</span>
                          <span className="font-mono text-[9px] text-muted-foreground dark:text-slate-400 uppercase tracking-tighter">ID: {offer.id.substring(0, 8)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="px-3 py-3 sm:px-6 sm:py-4">
                          <div className="flex items-center gap-3">
                              <div className="calm-icon w-9 h-9 rounded-2xl bg-muted flex items-center justify-center text-muted-foreground dark:text-slate-500 font-black text-xs border border-slate-200/50">
                                  {offer.user?.firstName?.[0] || <UserIcon className="w-4 h-4" />}
                              </div>
                              <div className="flex flex-col">
                                <span className="font-bold text-slate-700 text-xs">{offer.user?.firstName} {offer.user?.lastName}</span>
                                <span className="text-[9px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">{offer.user?.role}</span>
                              </div>
                          </div>
                      </TableCell>
                      <TableCell className="px-3 py-3 sm:px-6 sm:py-4">
                          <div className="flex items-center gap-2">
                              <MapPin className="w-3.5 h-3.5 text-muted-foreground dark:text-slate-400" />
                              <span className="font-bold text-slate-900 text-xs">{offer.city} - {offer.neighborhood}</span>
                          </div>
                      </TableCell>
                      <TableCell className="px-3 py-3 sm:px-6 sm:py-4">
                          <div className="flex flex-col">
                            <span className="font-black text-slate-950 text-sm">
                              {new Intl.NumberFormat('ar-SA').format(offer.price)}
                            </span>
                            <span className="text-[9px] font-black text-muted-foreground dark:text-slate-400 uppercase"><SaudiRiyalSymbol iconClassName="h-3 w-3" /></span>
                          </div>
                      </TableCell>
                      <TableCell className="px-3 py-3 sm:px-6 sm:py-4">
                        {getStatusBadge(offer.status)}
                      </TableCell>
                      <TableCell className="px-3 py-3 sm:px-6 sm:py-4 text-left">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="p-2 hover:bg-muted rounded-xl transition-colors text-muted-foreground dark:text-slate-400 hover:text-slate-950">
                              <MoreVertical className="w-5 h-5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-56 p-2 rounded-2xl shadow-sm dark:shadow-2xl border">
                            <DropdownMenuItem 
                              onClick={() => window.open(`/offers/${offer.id}`, '_blank')}
                              className="rounded-xl px-3 py-2.5 text-xs font-bold gap-3 cursor-pointer"
                            >
                              <Eye className="w-4 h-4" /> معاينة العرض
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => setEditingOffer(offer)}
                              className="rounded-xl px-3 py-2.5 text-xs font-bold gap-3 cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" /> تعديل البيانات
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="my-1 bg-muted" />
                            
                            {offer.status === 'published' || offer.status === 'active' ? (
                              <DropdownMenuItem 
                                onClick={() => handleUpdateStatus(offer.id, 'paused')}
                                className="rounded-xl px-3 py-2.5 text-xs font-bold gap-3 cursor-pointer text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                              >
                                <Pause className="w-4 h-4" /> إيقاف مؤقت
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem 
                                onClick={() => handleUpdateStatus(offer.id, 'published')}
                                className="rounded-xl px-3 py-2.5 text-xs font-bold gap-3 cursor-pointer text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                              >
                                <Play className="w-4 h-4" /> تفعيل العرض
                              </DropdownMenuItem>
                            )}

                            <DropdownMenuItem
                              onClick={() => handleSetActive(offer.id, !offer.isActive)}
                              className={`rounded-xl px-3 py-2.5 text-xs font-bold gap-3 cursor-pointer ${
                                offer.isActive
                                  ? "text-slate-600 hover:text-slate-800 hover:bg-muted"
                                  : "text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50"
                              }`}
                            >
                              {offer.isActive ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              {offer.isActive ? "إخفاء العرض" : "إظهار العرض"}
                            </DropdownMenuItem>

                            <DropdownMenuItem 
                              onClick={() => handleDelete(offer.id)}
                              className="rounded-xl px-3 py-2.5 text-xs font-bold gap-3 cursor-pointer text-red-500 hover:text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" /> حذف (أرشفة)
                            </DropdownMenuItem>
                            
                            <DropdownMenuItem 
                              onClick={() => handleDelete(offer.id, true)}
                              className="rounded-xl px-3 py-2.5 text-[10px] font-black gap-3 cursor-pointer text-red-700 uppercase tracking-tighter"
                            >
                              حذف نهائي من النظام
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                  </TableRow>
                  ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Mobile cards */}
        <div className="md:hidden space-y-3 p-4">
          {loading ? (
            <div className="py-12 text-center">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-muted-foreground dark:text-slate-400" />
            </div>
          ) : filteredOffers.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-bold text-muted-foreground dark:text-slate-400">لا توجد عروض تطابق بحثك</p>
            </div>
          ) : (
            paginatedOffers.map((offer) => (
              <div key={offer.id} className="calm-panel rounded-2xl border border bg-card p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <p className="font-black text-slate-900 text-sm">{offer.propertyType}</p>
                    <p className="font-mono text-[9px] text-muted-foreground dark:text-slate-400 uppercase tracking-tighter">ID: {offer.id.substring(0, 8)}</p>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="p-2 hover:bg-muted rounded-xl transition-colors text-muted-foreground dark:text-slate-400 hover:text-slate-950">
                        <MoreVertical className="w-5 h-5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56 p-2 rounded-2xl shadow-sm dark:shadow-2xl border">
                      <DropdownMenuItem 
                        onClick={() => window.open(`/offers/${offer.id}`, '_blank')}
                        className="rounded-xl px-3 py-2.5 text-xs font-bold gap-3 cursor-pointer"
                      >
                        <Eye className="w-4 h-4" /> معاينة العرض
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        onClick={() => setEditingOffer(offer)}
                        className="rounded-xl px-3 py-2.5 text-xs font-bold gap-3 cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" /> تعديل البيانات
                      </DropdownMenuItem>
                      <DropdownMenuSeparator className="my-1 bg-muted" />
                      {offer.status === 'published' || offer.status === 'active' ? (
                        <DropdownMenuItem 
                          onClick={() => handleUpdateStatus(offer.id, 'paused')}
                          className="rounded-xl px-3 py-2.5 text-xs font-bold gap-3 cursor-pointer text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                        >
                          <Pause className="w-4 h-4" /> إيقاف مؤقت
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem 
                          onClick={() => handleUpdateStatus(offer.id, 'published')}
                          className="rounded-xl px-3 py-2.5 text-xs font-bold gap-3 cursor-pointer text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                        >
                          <Play className="w-4 h-4" /> تفعيل العرض
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem
                        onClick={() => handleSetActive(offer.id, !offer.isActive)}
                        className={`rounded-xl px-3 py-2.5 text-xs font-bold gap-3 cursor-pointer ${
                          offer.isActive
                            ? "text-slate-600 hover:text-slate-800 hover:bg-muted"
                            : "text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50"
                        }`}
                      >
                        {offer.isActive ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        {offer.isActive ? "إخفاء العرض" : "إظهار العرض"}
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        onClick={() => handleDelete(offer.id)}
                        className="rounded-xl px-3 py-2.5 text-xs font-bold gap-3 cursor-pointer text-red-500 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" /> حذف (أرشفة)
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        onClick={() => handleDelete(offer.id, true)}
                        className="rounded-xl px-3 py-2.5 text-[10px] font-black gap-3 cursor-pointer text-red-700 uppercase tracking-tighter"
                      >
                        حذف نهائي من النظام
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-3">
                    <div className="calm-icon w-9 h-9 rounded-2xl bg-muted flex items-center justify-center text-muted-foreground dark:text-slate-500 font-black text-xs border border-slate-200/50">
                      {offer.user?.firstName?.[0] || <UserIcon className="w-4 h-4" />}
                    </div>
                    <div>
                      <p className="font-bold text-slate-700 text-xs">{offer.user?.firstName} {offer.user?.lastName}</p>
                      <p className="text-[9px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">{offer.user?.role}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <MapPin className="w-3.5 h-3.5 text-muted-foreground dark:text-slate-400" />
                    {offer.city} - {offer.neighborhood}
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-black text-slate-950 text-sm">{new Intl.NumberFormat('ar-SA').format(offer.price)}</p>
                      <p className="text-[9px] font-black text-muted-foreground dark:text-slate-400 uppercase"><SaudiRiyalSymbol iconClassName="h-3 w-3" /></p>
                    </div>
                    {getStatusBadge(offer.status)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          totalItems={filteredOffers.length}
          itemsLabel="عرض"
        />
      </div>
    </div>
  );
}
