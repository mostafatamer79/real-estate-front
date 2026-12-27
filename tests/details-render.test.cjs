const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const ts=require('typescript');const React=require('react');const {renderToStaticMarkup}=require('react-dom/server');
const root=path.resolve(__dirname,'..');let savedDesign='{}';let language='ar';
function compile(file,mocks={}){const module={exports:{}};const code=ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2020}}).outputText;new Function('require','module','exports',code)(name=>name in mocks?mocks[name]:require(name),module,module.exports);return module.exports;}
const config=compile('lib/details-design.ts');const copy=compile('lib/details-copy.ts').DETAILS_COPY;
const uiImports={'@/lib/utils':compile('lib/utils.ts')};
let nearViewport = false;
let stateIndex = 0;
let mapProps;
const mocks={
  react: {...React, useState(initial) { return React.useState(stateIndex++ === 0 ? nearViewport : initial); }},
  'next/link':{default:({href,children})=>React.createElement('a',{href},children)},
  '@/lib/api':{offersApi:{}},
  '@/lib/property-map':compile('lib/property-map.ts'),
  '@/components/ui/button':compile('components/ui/button.tsx',uiImports),
  '@/components/ui/tabs':compile('components/ui/tabs.tsx',uiImports),
  'next/dynamic':{default:load=>props=>{
    mapProps=props;
    return React.createElement('div',{'data-real-map':String(load).includes('GeographicMap')?'geographic':'leaflet'});
  }},
  'next/navigation':{useRouter:()=>({push(){}})},
  '@/context/LanguageContext':{useLanguage:()=>({language,t:key=>copy[language][key]||key})},
  '@/context/SettingsContext':{useSettings:()=>({settings:{isDark:false,textOverrides:{[config.DETAILS_DESIGN_KEY]:savedDesign}}}),resolveSurfaceColor:color=>color},
  '@/lib/details-design':config,
  './details-explorer.module.css':new Proxy({},{get:(_,key)=>key}),
};
const Neighborhood=compile('components/details/DetailsNeighborhood.tsx',mocks).default;
const Controls=compile('components/details/DetailsDesignControls.tsx',mocks).default;
function renderMap(design, props = {}, visible = true) {
  stateIndex = 0;
  nearViewport = visible;
  mapProps = undefined;
  savedDesign = JSON.stringify(design);
  return renderToStaticMarkup(React.createElement(Neighborhood, props));
}

test('the map loads near the viewport and respects admin view and pin availability', () => {
  assert.doesNotMatch(renderMap({}, {}, false), /data-real-map/);
  assert.match(renderMap({enable3d:false}), /data-real-map="leaflet"/);
  assert.deepEqual(mapProps.center, mapProps.markerPosition);
  const html = renderMap({showPins:false,showPropertyPin:false});
  assert.match(html, /data-real-map="geographic"/);
  assert.equal(mapProps.showPlaces, false);
  assert.equal(mapProps.showPropertyPin, false);
  assert.doesNotMatch(html, /illustrative location|aria-label="حديقة/);
  const themed = renderMap({propertyPinColor:'#aa2222',showPropertyPin:true});
  assert.equal(mapProps.showPropertyPin, true);
  assert.equal(mapProps.propertyPinColor, '#aa2222');
  assert.match(themed, /#aa2222/);
});

test('language, mobile size and administrator labels come from the saved design', () => {
  language = 'en';
  const html = renderMap({mobileHeight:270,places:[{id:'park',ar:'حديقة الاختبار',en:'Test park',enabled:true}]});
  assert.equal(mapProps.language, 'en');
  assert.match(html, /--scene-mobile:270px/);
  assert.doesNotMatch(html, /place-filters/);
  const admin=renderToStaticMarkup(React.createElement(Controls,{value:savedDesign,onChange(){},order:'quick_actions,map,charts,stats',onOrderChange(){}}));
  assert.match(admin, /Test park/);
  assert.match(admin, /حديقة الاختبار/);
  assert.match(admin, /value="270"/);
  assert.ok(admin.indexOf('الوصول السريع') < admin.indexOf('إحصائيات العمليات'));
});

test('the listings map links to the full map and scanner without an illustrative property pin', () => {
  language = 'ar';
  const html = renderMap({showPins:true,showPropertyPin:true}, {showOffers:true});
  assert.match(html, /<a[^>]*href="\/scan-map"[^>]*>/);
  assert.match(html, /<a[^>]*href="\/map"[^>]*>/);
  assert.match(html, /استكشف العقارات القريبة/);
  assert.equal(mapProps.showPlaces, true);
  assert.equal(mapProps.showPropertyPin, false);
  assert.deepEqual(mapProps.properties, []);
  assert.doesNotMatch(html, /role="tablist"|أدوات المشهد|المواقع حول المبنى/);
});
