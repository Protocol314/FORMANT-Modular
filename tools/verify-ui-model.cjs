// Lightweight DOM integration smoke check; not browser visual QA.
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const base = require('node:path').resolve(__dirname, '..') + require('node:path').sep;
function environment(favorites, savedPatch) {
  const elements = new Map(), events = {};
  function el(key) {
    if(elements.has(key))return elements.get(key);
    const item = { innerHTML:'', textContent:'', value:'', disabled:false, hidden:false, dataset:{}, open:false, clientWidth:1200,clientHeight:900,style:{setProperty(){}},classList:{toggle(){},add(){},remove(){}},getBoundingClientRect(){return {left:0,top:0,width:1200,height:900}},scrollTo(){},querySelectorAll(){return []},querySelector(selector){return el(key+' '+selector)},addEventListener(type,fn){this.events??={};this.events[type]=fn},setAttribute(){},removeAttribute(){},close(){this.open=false},showModal(){this.open=true},focus(){},click(){}};
    elements.set(key,item);return item;
  }
  const memory = new Map(); if(favorites!==undefined)memory.set('formant:favorites:v1',JSON.stringify(favorites));if(savedPatch!==undefined)memory.set('formant:patch:v1',JSON.stringify(savedPatch));
  const doc = {querySelector:s=>el(s),querySelectorAll(){return []},addEventListener(type,fn){(events[type]??=[]).push(fn)},activeElement:{tagName:'BODY'},createElement(tag){return el('new-'+tag)}};
  const sandbox = {document:doc,localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)},setTimeout:()=>1,clearTimeout(){},requestAnimationFrame:fn=>fn(),console,Blob,URL,Date,Math,JSON,Set,Map};
  sandbox.window=sandbox;sandbox.addEventListener=()=>{};sandbox.scrollTo=()=>{};
  vm.createContext(sandbox);
  for (const filename of ['js/modules-data.js', 'js/presets-data.js', 'js/patch-schema-data.js', 'js/patch-schema.js', 'js/patch-state.js', 'js/engine/graph-compiler.js', 'js/patch-core.js', 'js/app.js'])vm.runInContext(fs.readFileSync(base+filename,'utf8'),sandbox,{filename});
  function click(button){button.hasAttribute??=()=>false;for(const fn of events.click||[])fn({target:{closest(){return button}}})}
  function dispatch(type,target){for(const fn of events[type]||[])fn({target})}
  return {sandbox,events,elements,memory,click,dispatch};
}
for(const invalid of [42,'wrong',{items:[]},null,[2,{},'invalid-id']]) {
  const env=environment(invalid,{schemaVersion:'bad'});
  assert.equal(env.sandbox.FormantUI.getView(),'library');
  assert(env.sandbox.FormantUI.validate().valid,'restored fallback valid');
  assert.deepEqual(JSON.parse(env.memory.get('formant:favorites:v1')),[],'invalid favorite collection sanitized');
}
const env=environment();const app=env.sandbox.FormantUI;
assert.equal((env.elements.get('#preset-grid').innerHTML.match(/data-preset-card=/g)||[]).length,31);
for(const preset of env.sandbox.FORMANT_PRESETS){app.loadPreset(preset.id);assert(app.validate().valid,preset.id+': '+app.validate().errors.join(';'));assert.equal(app.getPatch().presetId,preset.id);for(const macro of app.getPatch().macros){env.dispatch('input',{dataset:{macro:macro.id},value:'0.82'});env.dispatch('change',{dataset:{macro:macro.id}});assert(app.validate().valid,'macro '+preset.id+'/'+macro.id);}}
env.click({id:'new-patch',dataset:{},hasAttribute(){return false}});
for(const module of env.sandbox.FORMANT_MODULES){env.click({dataset:{addModule:module.id}});assert(app.validate().valid,module.id+': '+app.validate().errors.join(';'));}
assert.equal(app.getPatch().nodes.length,72);
assert.equal(new Set(app.getPatch().nodes.map(n=>n.id)).size,72);
for(const module of env.sandbox.FORMANT_MODULES){env.click({dataset:{moduleDetail:module.id}});const html=env.elements.get('#dialog-content').innerHTML;assert(!html.includes('undefined'),'detail '+module.id);assert(html.includes(module.name.replaceAll('&','&amp;')),'detail name '+module.id);}
app.setView('modules');assert.equal((env.elements.get('#module-grid').innerHTML.match(/class="catalog-module"/g)||[]).length,72);
console.log(JSON.stringify({nonBrowserReview:true,malformedFavoriteCases:5,presetsLoaded:31,macroEdits:'all presets at 0.82',moduleAdds:72,moduleDetails:72,errors:0,notes:'Lightweight DOM stubs cover JavaScript integration and real catalog contracts only; no browser/render/accessibility validation.'},null,2));

// Regression: units must not invalidate an already connected graph.
const baseEnv=environment();
const core=baseEnv.sandbox.FormantCore;
const source=core.createNode('constant','unit-source',40,40);source.params.unit='Hz';
const target=core.createNode('filter-lowpass','unit-target',300,40);
const patch={schemaVersion:'1.0.0',id:'unit-rollback',name:'Unit rollback',presetId:null,bpm:90,key:'C',seed:1,nodes:[source,target],connections:[{id:'edge-unit',from:{node:source.id,port:'out'},to:{node:target.id,port:'cutoff'},kind:'cv'}],macros:[]};
assert(core.validatePatch(patch).valid);
const connected=environment(undefined,patch);
connected.dispatch('change',{dataset:{inspectorNode:source.id,param:'unit'},type:'select-one',value:'normalized'});
assert.equal(connected.sandbox.FormantUI.getPatch().nodes[0].params.unit,'Hz');
assert(connected.sandbox.FormantUI.validate().valid);
assert(connected.elements.get('#toast').textContent.includes('케이블을 먼저 해제'));
patch.connections=[];
const disconnected=environment(undefined,patch);
disconnected.dispatch('change',{dataset:{inspectorNode:source.id,param:'unit'},type:'select-one',value:'normalized'});
assert.equal(disconnected.sandbox.FormantUI.getPatch().nodes[0].params.unit,'normalized');
assert(disconnected.sandbox.FormantUI.validate().valid);
console.log('PASS: connected unit edit rolls back with guidance; disconnected unit edit succeeds. Non-browser DOM stub.');

async function checkImport() {
  const importEnv = environment();
  const ui = importEnv.sandbox.FormantUI;
  const input = importEnv.elements.get('#patch-file-input');
  function chooseFile(text, size = Buffer.byteLength(text)) {
    input.value = 'test.json';
    input.files = [{ size, text: async () => text }];
    return input.events.change({target: input});
  }

  ui.loadPreset('quiet-architecture');
  const toast = importEnv.elements.get('#toast');
  const original = JSON.stringify(ui.getPatch());
  const revision = ui.compile().plan.revision;
  const persisted = importEnv.memory.get('formant:patch:v1');
  const invalid = [
    '{',
    JSON.stringify({...ui.getPatch(), extra: true}),
    JSON.stringify({...ui.getPatch(), connections: [
      {...ui.getPatch().connections[0], to: {node: 'n02', port: 'missing'}}
    ]}),
  ];
  for (const text of invalid) {
    await chooseFile(text);
    assert.match(toast.textContent, /불러오기 실패/);
    assert.equal(input.value, '');
    assert.equal(JSON.stringify(ui.getPatch()), original);
    assert.equal(ui.compile().plan.revision, revision);
    assert.equal(importEnv.memory.get('formant:patch:v1'), persisted);
  }
  await chooseFile(original, 2 * 1024 * 1024 + 1);
  assert.match(toast.textContent, /2 MB/);
  assert.equal(JSON.stringify(ui.getPatch()), original);

  const sample = importEnv.sandbox.FORMANT_PRESETS.find(preset => preset.id === 'memory-fragments').patch;
  let finishEarlierRead;
  input.files = [{
    size: Buffer.byteLength(original),
    text: () => new Promise(resolve => { finishEarlierRead = resolve; })
  }];
  const staleImport = input.events.change({target: input});
  await chooseFile(JSON.stringify(sample));
  finishEarlierRead(original);
  await staleImport;
  assert.equal(JSON.stringify(ui.getPatch()), JSON.stringify(sample));
  assert.equal(ui.compile().plan.revision, revision + 1);
  importEnv.click({id: 'undo', dataset: {}});
  assert.equal(JSON.stringify(ui.getPatch()), original);
  assert.equal(ui.compile().plan.revision, revision + 2);
  console.log('PASS: invalid and superseded imports preserve the patch, storage, revision and undo history. Non-browser DOM stub.');
}

checkImport().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
