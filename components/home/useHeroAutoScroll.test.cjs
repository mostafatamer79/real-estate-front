const assert=require('node:assert/strict');
const fs=require('node:fs');
const Module=require('node:module');
const root=require('node:path').resolve(__dirname,'../..');
const req=Module.createRequire(root+'/package.json');
const ts=req('typescript');
function harness(reduce=false) {
 const effects=[],states=[],frames=new Map();let nextId=1;
 const win=new EventTarget();win.scrollY=0;win.location={hash:''};win.scrollTo=({top})=>{win.scrollY=top};
 const media=new EventTarget();media.matches=reduce;win.matchMedia=()=>media;
 const doc=new EventTarget();doc.hidden=false;doc.getElementById=()=>({getBoundingClientRect:()=>({top:2600-win.scrollY})});
 class FakeElement {closest(){return null}}
 class FakeKeyboard extends Event {constructor(key){super('keydown');this.key=key}}
 const context={window:win,document:doc,Element:FakeElement,KeyboardEvent:FakeKeyboard,performance:{now:()=>0},getComputedStyle:()=>({getPropertyValue:()=> '80'}),requestAnimationFrame:fn=>{const id=nextId++;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id)};
 const react={useCallback:fn=>fn,useEffect:fn=>effects.push(fn),useRef:value=>({current:value}),useState:value=>[value,next=>states.push(next)]};
 const transpile=file=>ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const math={exports:{}};new Function('exports',transpile(root+'/components/home/noche-motion.ts'))(math.exports);
 const mod={exports:{}};new Function('require','module','exports',...Object.keys(context),transpile(root+'/components/home/useHeroAutoScroll.ts'))(id=>id==='react'?react:math.exports,mod,mod.exports,...Object.values(context));
 const api=mod.exports.useHeroAutoScroll({current:{offsetHeight:2600,querySelector:()=>({offsetHeight:1000}),getBoundingClientRect:()=>({top:-win.scrollY})}},true);
 const cleanups=effects.map(fn=>fn());
 const tick=now=>{const fn=frames.values().next().value;assert.ok(fn,'an animation frame is scheduled');frames.clear();fn(now);};
 return {win,doc,frames,states,api,FakeKeyboard,tick,cleanup:()=>cleanups.forEach(fn=>fn?.())};
}
const h=harness();assert.equal(h.frames.size,1,'starts on the first frame after opening without a timer or click');h.tick(0);assert.equal(h.states.at(-1),true);
h.tick(7000);assert.equal(h.win.scrollY,800,'first half moves steadily through the scene');
h.tick(14000);assert.equal(h.win.scrollY,1600,'street animation finishes before the fast exit');
h.tick(14650);assert.equal(h.win.scrollY,2520,'fast exit aligns About Us below the header');assert.equal(h.states.at(-1),false);h.cleanup();
const user=harness();user.win.dispatchEvent(new Event('wheel'));assert.equal(user.frames.size,0);assert.equal(user.states.at(-1),false);
user.api.skipToAbout();user.tick(650);assert.equal(user.win.scrollY,2520,'arrow button fast-forwards directly to About Us');
user.win.scrollY=0;user.api.skipToAbout();user.win.dispatchEvent(new user.FakeKeyboard('ArrowDown'));assert.equal(user.frames.size,0);user.cleanup();
const hidden=harness();hidden.doc.hidden=true;hidden.doc.dispatchEvent(new Event('visibilitychange'));assert.equal(hidden.frames.size,0);hidden.cleanup();
const r=harness(true);assert.equal(r.frames.size,0,'reduced motion disables automatic movement');r.api.skipToAbout();assert.equal(r.win.scrollY,2520);r.cleanup();
console.log('PASS: immediate default playback, steady animation, fast About Us exit, fast arrow action, input/visibility cancellation, reduced motion and cleanup.');
