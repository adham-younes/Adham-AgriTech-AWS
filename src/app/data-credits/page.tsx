"use client"

import { useTranslation } from "@/lib/i18n/use-language"

const sources = [
  { name: "Mapbox Satellite · © Maxar · © OpenStreetMap", link: "https://www.mapbox.com/about/maps/", ar: "التصوير المرجعي لخريطة الحقول. يختلف تاريخ التصوير حسب الموقع.", en: "Reference imagery for the field map. Capture dates vary by location." },
  { name: "Copernicus Sentinel data", link: "https://dataspace.copernicus.eu/terms-and-conditions", ar: "صور بصرية ورادارية، وطبقات مشتقة بعد قصها بحدود الحقل.", en: "Optical and radar imagery, with derived values clipped to the field boundary." },
  { name: "EOxCloudless 2016 · EOX IT Services GmbH", link: "https://cloudless.eox.at/license-non-commercial", ar: "فسيفساء صور مرجعية عند عرض مساحات واسعة. تتضمن بيانات مصوّرة في عامي 2016 و2017.", en: "Wide-area reference mosaic incorporating modified Copernicus Sentinel data from 2016 and 2017." },
  { name: "ESA WorldCover project 2021", link: "https://esa-worldcover.org/en/data-access", ar: "صورة مرجعية بالألوان الطبيعية مركّبة من مشاهد عام 2021 بدقة عشرة أمتار.", en: "A 10-metre true-colour annual composite. Contains modified Copernicus Sentinel data (2021) processed by the ESA WorldCover consortium." },
  { name: "USDA NAIP · USGS The National Map", link: "https://www.usgs.gov/national-map-supporting-themes", ar: "تصوير جوي مرجعي عند التقريب ضمن نطاق التغطية. يختلف تاريخ التصوير حسب الموقع.", en: "Aerial photography at close zoom where available. Acquisition dates vary by location." },
  { name: "ArcGIS World Imagery · Powered by Esri", link: "https://developers.arcgis.com/rest/basemap-styles/service-data/", ar: "صور جوية وفضائية عالية الدقة عند التقريب في مناطق التغطية. تظهر أسماء مزوّدي الصور على الخريطة بحسب الموقع ومستوى التكبير، ويختلف تاريخ التصوير بين المناطق.", en: "Detailed aerial and satellite reference imagery at close zoom where available. Provider credits follow the visible area and zoom level. Capture dates vary by location." },
  { name: "Geoapify · © OpenStreetMap contributors", link: "https://www.geoapify.com/terms-and-conditions/", ar: "خريطة الطرق التي يمكن اختيارها من مبدّل الخلفية.", en: "Optional street map. The active layer also carries its attribution on the map." },
  { name: "NASA POWER", link: "https://power.larc.nasa.gov/docs/", ar: "متغيرات الطقس التاريخية المستخدمة في حسابات الموسم.", en: "Historical weather variables used for seasonal calculations." },
  { name: "ISRIC SoilGrids", link: "https://docs.isric.org/globaldata/soilgrids/", ar: "تقديرات خصائص التربة حسب العمق.", en: "Regional predictions of soil properties by depth." },
  { name: "OpenWeather", link: "https://openweathermap.org/", ar: "الرصد الجوي الحالي وتوقعات الطقس.", en: "Current weather and short-term forecasts." },
]
export default function DataCredits() {
  const ar = useTranslation().language === "ar"
  return <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl space-y-5 px-4 py-10">
    <h1 className="text-3xl font-semibold">{ar ? "مصادر البيانات وحقوق الاستخدام" : "Data sources and attribution"}</h1>
    <ul className="divide-y divide-border">{sources.map(source => <li className="space-y-1 py-3" key={source.name}>
      <a className="inline-flex min-h-11 items-center text-primary underline" href={source.link}><bdi>{source.name}</bdi></a>
      <p>{ar ? source.ar : source.en}</p>
    </li>)}</ul>
  </main>
}
