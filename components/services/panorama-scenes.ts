import { type LucideIcon, Sparkles, Armchair, Calculator, Camera, Cctv, DoorOpen, DraftingCompass, Droplets, Ellipsis, FileSignature, Flame, GalleryHorizontalEnd, HardHat, Landmark, MapPinned, PaintRoller, Paintbrush, PanelsTopLeft, Ruler, Scale, ScrollText, Share2, ShieldCheck, Sofa, Trees, Wallet, Wrench, Zap } from "lucide-react";
import type { DirectoryItem } from "@/lib/service-directory";

const images = {
  garden: "services/garden",
  moving: "services/v3/moving",
  insurance: "services/v3/insurance",
  maintenance: "services/v3/maintenance",
  cleaning: "services/v3/cleaning",
  security: "services/v3/security",
  gas: "services/v3/gas",
  courtyard: "banan/04-atelier",
  contracts: "services/v3/contracts",
  disputes: "services/v3/disputes",
  notary: "services/v3/notary",
  legal: "legal-balance-v1",
  design: "services/v3/design",
  structural: "services/v3/structural",
  finishes: "services/v3/finishes",
  electric: "services/v3/electric",
  plumbing: "services/v3/plumbing",
  carpentry: "services/v3/carpentry",
  painting: "services/v3/painting",
  aluminium: "services/v3/aluminium",
  supervision: "services/v3/supervision",
  room: "banan/06-interior",
  house: "services-atelier-v1",
  photography: "services/v3/photography",
  social: "services/v3/social",
  billboard: "services/v3/billboard",
  terrace: "chat09-marketing-terrace",
  valuation: "services/v3/valuation",
  survey: "services/v3/survey",
  finance: "services/v3/finance",
  city: "noche/riyadh-cool-day",
} as const;

type Scene = [shortAr: string, shortEn: string, icon: LucideIcon, image: keyof typeof images, ar: string, en: string];

const scenes = new Map<string, Scene>([
  ["postPurchase/تنسيق حدائق", ["تنسيق الحدائق", "Landscaping", Trees, "garden",
    "خطّط للمساحات الخضراء في حديقتك، من اختيار النباتات إلى توزيع الريّ والإضاءة.", "Plan your garden, from choosing plants to laying out irrigation and lighting."]],
  ["postPurchase/نقل وتركيب الأثاث", ["نقل الأثاث", "Furniture moving", Sofa, "moving",
    "رتّب نقل الأثاث وفكّه وتركيبه في منزلك الجديد.", "Arrange packing, moving and assembly at your new home."]],
  ["postPurchase/التأمين على المنزل", ["تأمين المنزل", "Home insurance", ShieldCheck, "insurance",
    "حدّد احتياجاتك التأمينية للعقار ومحتوياته.", "Choose cover for your property and its contents."]],
  ["postPurchase/الصيانة (سباكة / كهرباء)", ["الصيانة", "Maintenance", Wrench, "maintenance",
    "اطلب فني سباكة أو كهرباء، وصف المشكلة ومكانها في المنزل.", "Describe the plumbing or electrical issue and where it is in your home."]],
  ["postPurchase/خدمة التنظيف", ["التنظيف", "Cleaning", Sparkles, "cleaning",
    "حدّد المساحات التي تحتاج إلى تنظيف وتجهيز قبل السكن.", "Choose the rooms to clean and prepare before you move in."]],
  ["postPurchase/أنظمة أمنية", ["أنظمة أمنية", "Security systems", Cctv, "security",
    "اختر نقاط المراقبة والمداخل التي تحتاج إلى تأمين.", "Choose the entrances and areas that need monitoring."]],
  ["postPurchase/الغاز", ["الغاز", "Gas", Flame, "gas",
    "اطلب توصيل الغاز أو تركيب التجهيزات اللازمة للمنزل.", "Request a gas connection or installation for your property."]],
  ["postPurchase/أخرى", ["خدمة أخرى", "Other service", Ellipsis, "courtyard",
    "اكتب ما تحتاجه للعناية بعقارك بعد الشراء.", "Tell us what your new home needs."]],
  ["legal/العقود", ["العقود", "Contracts", FileSignature, "contracts",
    "اختر نوع العقد لإعداده أو أرفق عقدًا قائمًا للمراجعة.", "Prepare a new contract or send an existing agreement for review."]],
  ["legal/المنازعات العقارية", ["المنازعات العقارية", "Property disputes", Scale, "disputes",
    "أضف بيانات الأطراف وحدّد نوع النزاع والمستندات المتوفرة.", "Describe the dispute, the parties involved and the documents you have."]],
  ["legal/التوثيق", ["التوثيق", "Documentation", ScrollText, "notary",
    "جهّز بيانات الأطراف وصك الملكية والمستندات المطلوبة.", "Provide ownership documents and information about the parties."]],
  ["legal/أخرى", ["خدمات قانونية أخرى", "Legal advice", Landmark, "legal",
    "استعرض خيارات الاستشارات والتقارير القانونية.", "Request legal advice or a property report."]],
  ["construction/تصميم هندسي", ["تصميم هندسي", "Engineering design", DraftingCompass, "design",
    "ابدأ من أبعاد الأرض وحدّد المساحات والأدوار المطلوبة.", "Start with the plot dimensions, floor plan and number of storeys."]],
  ["construction/مقاول عظم", ["مقاول عظم", "Structural work", HardHat, "structural",
    "صف نطاق أعمال الهيكل الإنشائي ومرحلة المشروع.", "Define the structural work and the current stage of construction."]],
  ["construction/تشطيبات", ["تشطيبات", "Finishing", PaintRoller, "finishes",
    "حدّد مستوى التشطيب والخامات المفضّلة.", "Choose the finish and materials for your property."]],
  ["construction/كهرباء", ["كهرباء", "Electrical work", Zap, "electric",
    "صف احتياجات العقار من تمديدات ونقاط إنارة.", "Specify the wiring, sockets and lighting points you need."]],
  ["construction/سباكة", ["سباكة", "Plumbing", Droplets, "plumbing",
    "حدّد أعمال المياه والصرف المطلوبة.", "List the water supply and drainage work you need."]],
  ["construction/نجارة", ["نجارة", "Carpentry", DoorOpen, "carpentry",
    "اطلب تنفيذ أبواب أو خزائن بالمقاسات المناسبة.", "Order doors or cabinets to your measurements."]],
  ["construction/دهانات", ["دهانات", "Painting", Paintbrush, "painting",
    "حدّد المساحات الداخلية أو الخارجية المطلوب دهانها.", "Specify the indoor or outdoor areas you want painted."]],
  ["construction/ألمنيوم", ["ألمنيوم", "Aluminium", PanelsTopLeft, "aluminium",
    "أضف مقاسات النوافذ والأبواب التي تريد تنفيذها.", "Provide dimensions for the windows or doors."]],
  ["construction/إشراف هندسي", ["إشراف هندسي", "Site supervision", Ruler, "supervision",
    "حدّد مرحلة التنفيذ ونطاق الإشراف على المشروع.", "Choose the project stage and scope of supervision."]],
  ["construction/تصميم داخلي", ["تصميم داخلي", "Interior design", Armchair, "room",
    "صف طابع المنزل واستخدام كل مساحة.", "Describe your preferred style and how you plan to use each room."]],
  ["construction/أخرى", ["خدمة أخرى", "Other service", Ellipsis, "house",
    "وضّح الأعمال التي يحتاجها مشروعك.", "Tell us what your construction project needs."]],
  ["marketing/تصوير فوتوغرافي للعقار", ["تصوير العقار", "Photography", Camera, "photography",
    "حدّد كود الوحدة واختر التاريخ والوقت المناسبين لتصوير العقار.", "Choose a property and schedule a photo shoot."]],
  ["marketing/حملة إعلانية (وسائل التواصل الاجتماعي)", ["التواصل الاجتماعي", "Social media", Share2, "social",
    "عرّف بالعقار والجمهور الذي تريد الوصول إليه عبر المنصات الاجتماعية.", "Describe your property and the audience you want to reach."]],
  ["marketing/حملة إعلانية (إعلانات طرق/تقليدية)", ["إعلانات الطرق", "Outdoor ads", GalleryHorizontalEnd, "billboard",
    "اختر مواقع عرض الإعلان والمدة المقترحة للحملة.", "Choose the locations and duration of your campaign."]],
  ["marketing/أخرى", ["خدمة أخرى", "Other service", Ellipsis, "terrace",
    "صف ما ترغب في تنفيذه لتسويق العقار.", "Tell us how you would like to market your property."]],
  ["other/التقييم العقاري", ["التقييم العقاري", "Valuation", Calculator, "valuation",
    "حدّد الغرض من التقييم ونوع العقار ومساحته.", "Specify the type, size and purpose of the valuation."]],
  ["other/المسح الهندسي", ["المسح الهندسي", "Surveying", MapPinned, "survey",
    "أضف موقع الأرض ومساحتها ونوع الرفع المطلوب.", "Provide the plot location, area and type of survey."]],
  ["other/تمويل عقاري", ["تمويل عقاري", "Financing", Wallet, "finance",
    "صف العقار والمرحلة التي وصلت إليها في الشراء.", "Tell us about the property and your stage in the buying process."]],
  ["other/أخرى", ["خدمة أخرى", "Other service", Ellipsis, "city",
    "اكتب تفاصيل الخدمة العقارية التي تبحث عنها.", "Describe the property service you need."]],
]);

type ImageId = keyof typeof images;
const defaults = new Map<string, ImageId>([
  ["postPurchase", "courtyard"], ["construction", "house"], ["legal", "legal"],
  ["marketing", "terrace"], ["other", "city"],
]);

function artwork(image: ImageId) {
  const base = "/artworks/services/v3/" + image;
  return {
    id: image,
    src: "/artworks/" + images[image] + ".webp",
    mobile: base + "-mobile.webp",
    thumbnail: base + "-small.webp",
  };
}

const captions = new Map<string, string>([
  ["courtyard", "فناء المنزل"], ["house", "فيلا"], ["terrace", "شرفة"], ["city", "المدينة"],
]);
export const sceneLibrary = Array.from(scenes.values(), ([title, , , image]) => ({
  ...artwork(image), caption: captions.get(image) ?? title,
}));

// Only trusted library entries can become URLs, even with older or malformed settings.
export function serviceArtwork(category: string, name: string, sceneId?: string) {
  const chosen = sceneId && sceneLibrary.find(option => option.id === sceneId);
  return chosen || artwork(scenes.get(category + "/" + name)?.[3] ?? defaults.get(category) ?? "city");
}

export function sceneFor(id: string, item: DirectoryItem, ar: boolean) {
  const scene = scenes.get(id + "/" + item.name);
  return {
    ...serviceArtwork(id, item.name, item.sceneId),
    title: scene && !item.renamed ? scene[ar ? 0 : 1] : item.label,
    icon: scene?.[2] ?? Sparkles,
    description: item.description || scene?.[ar ? 4 : 5],
  };
}
