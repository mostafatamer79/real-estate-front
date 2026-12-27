"use client";

import EmptyState from "@/components/kokonutui/empty-state";
import React, { useState } from "react";
import { Building, Plus, Trash2, Search, MapPin, Ruler, Bed, Bath, Home, Share2, Eye, EyeOff } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Property } from "@/types/api";

interface PropertyPortfolioProps {
  internal?: boolean;
  properties: Property[];
  loading: boolean;
  onToggleActive?: (id: string, isActive: boolean) => void;
  onView: (property: Property) => void;
  onCreate?: () => void;
  onExportOffer?: (property: Property) => void;
}

export function PropertyPortfolio({
  properties,
  internal = false,
  loading,
  onToggleActive,
  onView,
  onCreate,
  onExportOffer
}: PropertyPortfolioProps) {
  const { t, language } = useLanguage();
  const [searchTerm, setSearchTerm] = useState("");

  const filteredProperties = properties.filter(p => 
    p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.deedNumber?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div data-property-portfolio className="space-y-6">
      {/* Header & Search */}
      <div className="calm-panel bg-card p-4 sm:p-8 rounded-[1rem] border border shadow-sm dark:shadow-xl shadow-primary/5 dark:shadow-stone-400">
        <div className="flex flex-col md:flex-row gap-3 md:gap-6 justify-between items-center">
            <div>
                 <h2 className="text-xl sm:text-3xl font-black text-slate-900 mb-1 tracking-tight">{t('pm.tab.portfolio')}</h2>
                 <p className="text-muted-foreground dark:text-slate-500 text-sm font-medium">{t('pm.properties')}</p>
            </div>
          
           <div className="flex gap-4 w-full md:w-auto">
                <div className="relative w-full md:w-72">
                    <Search className={`absolute ${language === 'ar' ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground dark:text-slate-400`} />
                    <Input
                        type="text"
                        placeholder={t('pm.list.searchPlaceholder')}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className={`h-12 bg-muted border ${language === 'ar' ? 'pr-11' : 'pl-11'} focus:border-slate-300 focus:bg-card focus:ring-4 focus:ring-slate-500/5 transition-all font-bold text-slate-900 rounded-2xl text-xs`}
                    />
                </div>
                {onCreate && (
                <Button
                    onClick={onCreate}
                    aria-label={t('bm.offer.new')}
                    className="h-12 px-6 bg-card dark:bg-slate-900 hover:bg-muted hover:dark:bg-slate-800 text-foreground dark:text-white flex items-center gap-2 shadow-lg shadow-primary/5 dark:shadow-stone-400 rounded-2xl font-black text-[11px] uppercase tracking-wider transition-all hover:-translate-y-0.5"
                >
                    <Plus className="w-4 h-4" />
                    <span className="hidden sm:inline">{t('bm.offer.new')}</span>
                </Button>
                )}
           </div>
        </div>
      </div>

      {loading ? (
         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-8">
            {[1, 2, 3].map(i => (
               <div key={i} className="calm-panel h-72 bg-muted rounded-[1.25rem] animate-pulse border border" />
            ))}
         </div>
      ) : filteredProperties.length === 0 ? (
        internal ? <EmptyState title={t('pm.list.empty')} description={t('pm.list.emptyDesc')}>
          {onCreate && <Button onClick={onCreate}><Plus aria-hidden="true" className="size-4" />{t('pm.list.createFirst')}</Button>}
        </EmptyState> : <div className="calm-panel text-center py-12 sm:py-24 bg-muted/30 rounded-[1.25rem] border-2 border-dashed border">
            <div className="calm-panel w-24 h-24 bg-card shadow-sm dark:shadow-xl shadow-primary/5 dark:shadow-stone-400 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Building className="w-10 h-10 text-foreground dark:text-slate-200" />
            </div>
            <h3 className="text-xl font-black text-slate-900 mb-2">{t('pm.list.empty')}</h3>
            <p className="text-muted-foreground dark:text-slate-500 text-sm mb-8 max-w-xs mx-auto font-medium">{t('pm.list.emptyDesc')}</p>
            {onCreate && (
            <Button 
                onClick={onCreate} 
                className="bg-card hover:bg-muted text-slate-900 border border rounded-2xl font-black text-[11px] uppercase tracking-widest px-8 h-12 shadow-sm transition-all"
            >
               {t('pm.list.createFirst')}
            </Button>
            )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-8">
          {filteredProperties.map((property, index) => (
            <Card
                key={property.id}
                className="calm-panel calm-interactive animate-card-in bg-card border hover:border hover:shadow-2xl hover:shadow-stone-400 hover:-translate-y-2 transition-all duration-500 rounded-[1rem] overflow-hidden cursor-pointer shadow-sm dark:shadow-xl shadow-primary/5 dark:shadow-stone-400 group border-0"
                style={{ "--stagger-delay": `${Math.min(index, 8) * 60}ms` } as React.CSSProperties}
                onClick={() => onView(property)}
            >
              <CardContent className="p-0">
                 <div className="p-4 sm:p-8 pb-5">
                     <div className="flex justify-between items-start mb-6">
                        <div className="calm-icon w-14 h-14 bg-muted rounded-2xl flex items-center justify-center group-hover:bg-card group-hover:dark:bg-slate-900 group-hover:text-foreground group-hover:dark:text-white transition-all duration-500 shadow-sm">
                            <Building className="w-7 h-7" />
                        </div>
                        <div className="flex gap-2">
                            <span className="calm-panel px-3 py-1 bg-muted text-[10px] font-black uppercase tracking-wider rounded-lg text-slate-600 border border group-hover:border group-hover:bg-card transition-colors">
                                {t(`property.type.${property.type}`) || property.type}
                            </span>
                              {onExportOffer && (
                              <button 
                                 className="w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center bg-card border border rounded-lg shadow-sm hover:bg-indigo-50 hover:border-indigo-100 hover:text-indigo-600 transition-all opacity-100 sm:opacity-40 sm:group-hover:opacity-100" 
                                 title={t("pm.action.exportOffer")}
                                 onClick={(e) => { e.stopPropagation(); onExportOffer(property); }}
                             >
                                 <Share2 className="w-4 h-4" />
                             </button>
                             )}
                             {onToggleActive && (
                             <button 
                                className={`w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center bg-card border rounded-lg shadow-sm transition-all opacity-100 sm:opacity-40 sm:group-hover:opacity-100 ${
                                  property.isActive 
                                    ? 'hover:bg-muted hover:border hover:text-slate-900 border text-slate-900' 
                                    : 'hover:bg-amber-50 hover:border-amber-100 hover:text-amber-600 border text-muted-foreground dark:text-slate-300'
                                }`}
                                title={property.isActive ? (language === 'ar' ? 'تعطيل العقار' : 'Deactivate Property') : (language === 'ar' ? 'تفعيل العقار' : 'Activate Property')}
                                onClick={(e) => { e.stopPropagation(); onToggleActive(property.id, !property.isActive); }}
                             >
                                {property.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                             </button>
                             )}
                        </div>
                     </div>
                     
                     <h3 className="font-black text-xl sm:text-2xl text-slate-900 mb-2 line-clamp-1 tracking-tight">{property.name}</h3>
                     <div className="flex items-center gap-2 text-xs text-muted-foreground dark:text-slate-500 mb-6 font-bold">
                        <span className="calm-panel bg-muted px-3 py-1 rounded-lg text-slate-900 border border font-black tracking-wider">
                            {property.deedNumber || '-'}
                        </span>
                        <span className="uppercase tracking-widest text-[10px] opacity-70">{t('pm.field.deedNumber')}</span>
                     </div>
                 </div>

                 <div className="bg-muted/50 p-3 sm:p-6 px-8 border-t border flex justify-between items-center text-[11px] font-black uppercase tracking-widest">
                    <div className="text-muted-foreground dark:text-slate-400 group-hover:text-slate-900 transition-colors">
                        <span className="text-slate-900">{property.units?.length || 0}</span> {t('pm.tab.units')}
                    </div>
                    <div className={`flex items-center gap-2 text-slate-900 opacity-40 group-hover:opacity-100 transition-all ${language === 'ar' ? 'group-hover:translate-x-[-8px]' : 'group-hover:translate-x-[8px]'}`}>
                        {t('cards.details')}
                        <Plus className="w-3.5 h-3.5" />
                    </div>
                 </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
