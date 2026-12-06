/** Generate design patches; no sound is rendered or claimed by this script. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const monitorLevels = JSON.parse(fs.readFileSync(path.join(root, 'tools', 'preset-monitor-levels.json'), 'utf8'));
const ctx = { console }; ctx.window = ctx;
vm.createContext(ctx);
for (const file of ['modules-data.js', 'patch-schema-data.js', 'patch-schema.js', 'patch-state.js', 'engine/graph-compiler.js', 'patch-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'js', file), 'utf8'), ctx, { filename: file });
}
const core = ctx.FormantCore;
const metadata = [
 ['quiet-architecture','Quiet Architecture','낮은 울림과 천천히 빛나는 건반','ambient','낮은 음이 천천히 움직이고, 부드러운 삼각파 위로 건반 같은 FM 음과 잔향이 번집니다.','beginner',60,'C major', 'atmos','osc-triangle',['reverb'],'#adc59d',['soft','slow','resonant']],
 ['soft-horizon','Soft Horizon','수평선 너머의 패드','ambient','웨이브테이블을 얇게 펼치고 코러스로 온기를 더하는 패드입니다.','beginner',54,'F major','atmos','osc-wavetable',['chorus','reverb'],'#a3bda8',['warm','wide','evolving']],
 ['glass-garden','Glass Garden','작은 유리 정원','ambient','FM의 맑은 배음이 느린 멜로디와 투명한 딜레이를 만납니다.','intermediate',66,'D major pentatonic','atmos','osc-fm',['delay-pingpong','reverb'],'#95bbae',['glass','bells','delay']],
 ['below-the-surface','Below the Surface','수면 아래의 울림','dark-ambient','낮은 지속음과 어두운 필터 움직임으로 깊이를 만듭니다.','beginner',48,'C minor','drone','osc-saw',['reverb'],'#89939c',['dark','low','drone']],
 ['iron-cathedral','Iron Cathedral','금속의 대성당','dark-ambient','폴딩된 파형과 올패스 확산을 긴 잔향으로 엮습니다.','advanced',44,'D minor','atmos','osc-fm',['wavefolder','allpass','reverb'],'#999f9b',['metallic','diffusion','slow']],
 ['distant-machinery','Distant Machinery','먼 곳의 기계','dark-ambient','거친 노이즈를 공진 필터와 변조 지연에 통과시킵니다.','intermediate',50,'Unpitched','texture','noise',['distortion','delay-mod','reverb'],'#90978b',['noise','industrial','motion']],
 ['orbital-bloom','Orbital Bloom','궤도 위의 개화','space-ambient','옥타브 잔향과 좌우 움직임이 넓은 공간을 그립니다.','beginner',56,'A minor','atmos','osc-sine',['reverb-shimmer','pan'],'#a1afd1',['space','shimmer','wide']],
 ['event-horizon','Event Horizon','사건의 지평선','space-ambient','어두운 저음 위로 느린 위상 변화와 반사음을 쌓습니다.','advanced',40,'E minor','drone','osc-wavetable',['phaser','allpass','reverb-shimmer'],'#919fc3',['deep','orbital','phase']],
 ['lunar-signals','Lunar Signals','달에서 온 신호','space-ambient','희소한 확률 음표를 핑퐁 딜레이로 멀리 퍼뜨립니다.','intermediate',72,'D dorian','generative','osc-fm',['delay-pingpong','reverb'],'#aebbd3',['sparse','signal','echo']],
 ['still-current','Still Current','움직이는 정적','drone','세 개의 지속음을 겹쳐 미세한 떨림을 느끼는 패치입니다.','beginner',60,'C / fifth','drone','osc-sine',['reverb'],'#a9b98d',['sustain','minimal','beating']],
 ['fifth-horizon','Fifth Horizon','완전5도의 지평','drone','근음과 완전5도를 넓은 코러스 안에 고정합니다.','beginner',52,'D / fifth','drone','osc-triangle',['chorus','reverb'],'#bbc59b',['fifth','warm','stable']],
 ['slow-voltage','Slow Voltage','느린 전압','drone','펄스파의 폭과 필터를 천천히 움직여 질감을 바꿉니다.','intermediate',46,'A minor','drone','osc-pulse',['delay-mod','phaser','reverb'],'#9fab80',['pulse','evolving','motion']],
 ['chance-garden','Chance Garden','우연의 정원','generative','난수를 음계로 제한하고 확률 게이트로 음표 사이를 비웁니다.','beginner',72,'C minor pentatonic','generative','osc-triangle',['delay','reverb'],'#bac39c',['random','pentatonic','seeded']],
 ['clockwork-moss','Clockwork Moss','짧은 건반과 엇갈리는 낮은 음','generative','확률 시퀀스와 유클리드 펄스 위에 짧은 FM 건반과 독립적인 저음 구절을 얹습니다.','intermediate',84,'F major pentatonic','probability','osc-sine',['delay-pingpong','reverb'],'#a9ba83',['euclidean','resonant','seeded']],
 ['fractal-steps','Fractal Steps','흩어지는 계단','generative','제한된 랜덤 워크가 익숙한 음형을 서서히 벗어납니다.','advanced',90,'D dorian','walk','osc-fm',['allpass','delay-pingpong','reverb'],'#c0c59d',['random-walk','quantized','evolving']],
 ['neon-afterglow','Neon Afterglow','네온의 잔광','synthwave','펄스 아르페지오에 베이스와 짧은 타격을 더한 밤의 리듬입니다.','beginner',96,'A minor','rhythmic','osc-pulse',['chorus','delay'],'#d09da9',['arp','neon','bass']],
 ['midnight-drive','Midnight Drive','자정의 드라이브','synthwave','톱니파 리드와 일정한 킥이 앞으로 움직이는 느낌을 만듭니다.','intermediate',108,'D minor','rhythmic','osc-saw',['chorus','reverb'],'#bc94b9',['drive','bass','retro']],
 ['tape-skyline','Tape Skyline','테이프 속 스카이라인','synthwave','느린 펄스 시퀀스에 변조 지연과 넓은 잔향을 더합니다.','intermediate',88,'E minor','rhythmic','osc-pulse',['delay-mod','chorus','reverb'],'#cba5bb',['tape','slow-groove','warm']],
 ['pulse-engine','Pulse Engine','펄스 엔진','edm','짧은 FM 음표와 4비트 킥으로 전자 리듬의 뼈대를 만듭니다.','beginner',124,'C minor','rhythmic','osc-fm',['compressor','delay'],'#aeb0d3',['four-on-floor','fm','rhythm']],
 ['acid-current','Acid Current','움직이는 공진','edm','래더 필터의 공진과 16스텝 베이스를 조합한 패치입니다.','intermediate',132,'A minor','acid','osc-saw',['distortion','delay'],'#c4bf9c',['acid','resonance','sequence']],
 ['afterhours','Afterhours','새벽의 리듬','edm','유클리드 타격과 차분한 시퀀스, 짧은 잔향으로 그루브를 만듭니다.','advanced',118,'D dorian','rhythmic','osc-wavetable',['delay-pingpong','compressor','reverb'],'#afadd0',['groove','euclidean','night']],
 ['airlock','Airlock','에어록의 문','sfx','노이즈의 짧은 분출과 대역 필터로 공압 장치의 질감을 설계합니다.','beginner',60,'Unpitched','sfx','noise',['delay','reverb'],'#c8ad84',['one-shot','air','mechanical']],
 ['rising-tension','Rising Tension','상승하는 긴장','sfx','긴 AD와 고역 이동으로 영상 전환용 상승음을 설계합니다.','intermediate',60,'C minor','riser','osc-saw',['wavefolder','reverb'],'#cbb28b',['riser','transition','sweep']],
 ['impact-field','Impact Field','충격의 잔상','sfx','저음과 노이즈 타격을 섞고 공진과 확산을 더합니다.','intermediate',60,'C2','impact','osc-sine',['filter-comb','allpass','reverb'],'#bda080',['impact','sub','cinematic']],
 ['rain-circuit','Rain Circuit','회로 속 빗소리','synthetic','노이즈를 대역 제한하고 천천히 흔들어 인공적인 비를 만듭니다.','beginner',60,'Unpitched','texture','noise',['delay-mod','reverb'],'#89bcb0',['noise','rain','texture']],
 ['electric-choir','Electric Choir','전기의 합창','synthetic','웨이브테이블과 대역 필터, 코러스로 모음 같은 질감을 만듭니다.','intermediate',58,'G minor','atmos','osc-wavetable',['filter-bandpass','chorus','reverb'],'#93c2b4',['formant','vowel-like','pad']],
 ['crystal-resonance','Crystal Resonance','결정의 공명','synthetic','FM과 콤 필터로 음정이 있는 반짝이는 질감을 만듭니다.','advanced',76,'E minor pentatonic','generative','osc-fm',['filter-comb','pitch-shift','reverb'],'#a3c7bc',['resonator','fm','crystal']],
 ['memory-fragments','Memory Fragments','기억의 조각','sample','직접 선택한 짧은 녹음을 음표 단위로 잘라 이어 붙입니다.','beginner',70,'C major','sample','sampler',['delay','reverb'],'#c0bc9a',['user-sample','slices','memory']],
 ['granular-coast','Granular Coast','그레인의 해안','sample','환경음을 작은 그레인으로 흩뜨려 지속적인 질감으로 펼칩니다.','advanced',48,'Unpitched','granular','sampler',['granular','reverb'],'#b0bea1',['user-sample','grains','field-recording']],
 ['tape-postcard','Tape Postcard','테이프 엽서','sample','사용자 루프의 속도와 지연을 바꾸어 느슨한 콜라주를 만듭니다.','intermediate',82,'Source dependent','sample','sampler',['delay-mod','chorus','reverb'],'#c9bda4',['user-sample','loop','collage']],
 ['quiet-architecture-piano','Quiet Architecture · Piano','낮은 피아노와 긴 잔향','ambient','실제 그랜드 피아노 녹음으로 낮은 진행과 뜸하게 이어지는 선율을 연주합니다.','beginner',60,'C major','piano','sampler',['reverb'],'#b4c6a1',['piano','acoustic','slow']]
];
const genreLabels = {ambient:'엠비언트','dark-ambient':'다크 엠비언트','space-ambient':'스페이스 엠비언트',drone:'드론 뮤직',generative:'제너레이티브 뮤직',synthwave:'신스웨이브',edm:'EDM',sfx:'효과음',synthetic:'합성음',sample:'샘플 기반'};

function build(row,index) {
  const [id,name,subtitle,genre,description,difficulty,bpm,key,strategy,sourceId,fxIds,color,tags]=row;
  const seed=281126+index*7919;
  const patch={schemaVersion:'1.0.0',id:'patch-'+id,name,presetId:id,bpm,key,seed,nodes:[],connections:[],macros:[],assets:[],performance:{strategy,renderSeconds:['sfx','riser','impact'].includes(strategy)?20:120,tailSeconds:['sfx','riser','impact'].includes(strategy)?8:16,notePolicy:'MIDI semitones; sample-indexed events; seeded randomness',voicePolicy:'mono per oscillator; independent sources are distinct voices',audioStatus:'not-rendered'}};
  const roles=new Map();
  function add(moduleId,params={},state,role='audio') {
    const n=core.createNode(moduleId,'n'+String(patch.nodes.length+1).padStart(2,'0'),40,40);
    const spec=ctx.FORMANT_MODULES.find(m=>m.id===moduleId);
    for (const [k,v] of Object.entries(params)) { if (!spec.parameters.some(p=>p.id===k)) throw Error(moduleId+' unknown '+k); n.params[k]=v; }
    if(state)n.state=state; patch.nodes.push(n);roles.set(n.id,role);return n;
  }
  function wire(a,out,b,input,mapping) {
    const from={node:a.id,port:out},to={node:b.id,port:input};
    const check=core.connectionCheck(patch,from,to);if(!check.valid)throw Error(name+': '+check.error+' '+a.moduleId+'→'+b.moduleId);
    const c={id:'c'+String(patch.connections.length+1).padStart(2,'0'),from,to,kind:check.kind};
    if(check.adapter)c.adapter=check.adapter;if(check.mapping)c.mapping=mapping||check.mapping;
    patch.connections.push(c);return c;
  }
  function audio(a,b,input='in'){wire(a,'out',b,input);return b;}
  function range(inMin,inMax,outMin,outMax,curve='linear'){return {inMin,inMax,outMin,outMax,curve,clamp:true};}
  function macro(id,name,value,targets){patch.macros.push({id,name,value,targets:targets.map(([n,param,min,max,curve='linear'])=>({node:n.id,param,min,max,curve}))});}
  const dark=genre==='dark-ambient';
  const quiet=id==='quiet-architecture', moss=id==='clockwork-moss', piano=strategy==='piano';
  const pitchClass=({C:0,D:2,E:4,F:5,G:7,A:9,B:11})[key[0]]??0;
  const rootNote=(dark||['drone','space-ambient','synthwave','edm'].includes(genre)?36:48)+pitchClass;
  const freq=m=>440*Math.pow(2,(m-69)/12);
  const source=add(sourceId,sourceId==='noise'?{color:'pink',volume:-25,seed:seed}:{...(sourceId==='sampler'?{loop:strategy==='granular'||id==='tape-postcard',volume:piano?-5:-20}:{frequency:freq(rootNote),volume:-21})},sourceId==='sampler'&&!piano?{assetRef:'asset-'+id,rootNote:60}:undefined);
  if (piano) {
    const notes = [
      [0,36,.61,6.5], [.33,48,.67,3.4], [4,55,.57,3.3], [8,43,.43,4.7],
      [12,60,.52,3.8], [12.2,67,.34,2.7], [16,40,.54,6], [16.4,52,.58,4.2],
      [24,45,.56,6], [24.28,57,.57,3.8], [28,62,.54,3.6], [32,41,.48,5.6],
      [32.6,60,.4,3], [36,55,.54,3.2], [40,43,.47,5.5], [40.3,64,.56,4.2],
    ].map(([beat,pitch,velocity,duration]) => ({beat,pitch,velocity,duration}));
    source.state = {instrument:'salamander-grand-v3', pattern:{beats:48,notes}};
    patch.performance.voicePolicy = 'Recorded piano notes with independent attacks and releases';
  }
  if(sourceId==='osc-fm')Object.assign(source.params,{harmonicity:genre==='edm'?1.5:2.01,modulationIndex:dark?5:1.4});
  let voice=source;
  if(strategy==='drone') {
    const s2=add(sourceId,{frequency:freq(rootNote+7),volume:-26});
    const s3=add('osc-sine',{frequency:freq(rootNote)*1.003,volume:-30});
    const mix=add('mixer',{level1:.65,level2:.45,level3:.3,level4:0,master:.7});
    audio(source,mix,'in1');audio(s2,mix,'in2');audio(s3,mix,'in3');voice=mix;
  }
  const filter=add(strategy==='acid'?'filter-ladder':strategy==='texture'?'filter-bandpass':'filter-lowpass',strategy==='acid'?{frequency:900,resonance:.65,drive:1.4}:{frequency:dark?600:strategy==='texture'?2200:1600,q:strategy==='texture'?1.2:.8});
  audio(voice,filter);
  const vca=add('vca',{gain:strategy==='drone'||strategy==='texture'||strategy==='granular'?.6:0.75});audio(filter,vca);
  const lfo=add('lfo',{frequency:dark?.017:0.035,depth:.3,offset:0,phase:index*23%360},undefined,'control');
  if(strategy!=='riser')wire(lfo,'out',filter,'cutoff',range(-1,1,piano?700:dark?120:200,piano?8500:dark?1400:3600));
  let densityTarget=null,env=null,clock=null,seq=null,riseEnvelope=null;
  let phraseClock=null,leadGate=null,keyBrightness=null;
  if(!['drone','texture','granular','piano'].includes(strategy)) {
    const short=['rhythmic','acid'].includes(strategy),oneShot=['sfx','riser','impact'].includes(strategy);
    const generative=['generative','walk','probability'].includes(strategy);
    env=add(oneShot||generative?'env-ad':'env-adsr',oneShot?{attack:strategy==='riser'?6:.005,decay:strategy==='impact'?2.4:strategy==='riser'?4:1.2}:generative?{attack:.03,decay:2.8}:short?{attack:.008,decay:.18,sustain:.35,release:.25}:{attack:2.8,decay:1.5,sustain:.6,release:7},undefined,'control');
    if(quiet)Object.assign(env.params,{attack:.65,decay:1.2,sustain:.34,release:3.6});
    if(moss)Object.assign(env.params,{attack:.042,decay:2.2});
    wire(env,'out',vca,'gain');
    if(oneShot) {
      const note=add('note-input',{},undefined,'control');wire(note,'gate',env,'gate');
      if(sourceId!=='noise')wire(note,'pitch',source,'pitch');
      patch.performance.trigger={kind:'note-on',pitch:strategy==='impact'?36:48,velocity:.7,timeSeconds:0.1};
      patch.performance.triggerPolicy='One explicit audition trigger; no repeating clock';
      if(strategy==='riser'){
        riseEnvelope=add('env-multi',{duration:10,depth:1,loop:false},{shape:[{time:0,value:0},{time:.6,value:1},{time:1,value:0}]},'control');
        wire(note,'gate',riseEnvelope,'gate');wire(riseEnvelope,'out',filter,'cutoff',range(0,1,250,10000,'log'));
        wire(lfo,'out',source,'detune',range(-1,1,-7,7));
      }
    } else {
      clock=add('clock',{bpm,division:short?4:1,swing:genre==='synthwave'?.08:0},undefined,'control');
      let pulse=clock;
      if(!short){const div=add('clock-divider',{division:quiet?4:['generative','walk','probability'].includes(strategy)?2:8,width:.04},undefined,'control');wire(clock,'out',div,'clock');pulse=div;}
      if(['generative','walk'].includes(strategy)) {
        const random=add(strategy==='walk'?'random-walk':'random',strategy==='walk'?{seed,step:.18,glide:0}:{seed,min:0,max:1},undefined,'control');
        wire(pulse,'out',random,'gate');
        const quant=add('quantizer',{root:pitchClass,scale:key.includes('dorian')?'dorian':key.includes('major')?'majorPentatonic':'minorPentatonic'},undefined,'control');
        wire(random,'out',quant,'in',range(0,1,rootNote,rootNote+24));wire(quant,'out',source,'pitch');
        const chance=add('chance',{probability:.65,seed:seed+1},undefined,'control');wire(pulse,'out',chance,'gate');wire(chance,'out',env,'gate');densityTarget=[chance,'probability',.2,.95];
      } else {
        const intervals=short?(key.includes('major')?[0,7,12,11,7,4,5,7]:[0,7,12,10,7,3,5,7]):key.includes('pentatonic')?(key.includes('major')?[0,7,12,16]:[0,7,12,15]):key.includes('minor')?[0,7,14,8]:[0,7,14,9];
        const notes=quiet?[48,55,null,60,52,null,57,62,null,55,64,null]
          :moss?[53,60,57,62,65,null,60,67,57,69,null,62]:intervals.map(n=>rootNote+n);
        const mossProbability=[1,.9,1,.75,.95,1,1,.8,.9,.8,1,1];
        const steps=notes.map((pitch,i)=>({pitch:pitch??rootNote,enabled:pitch!==null,velocity:.55+(i%3)*.1,tie:false,
          ...(moss?{probability:mossProbability[i]}:{})}));
        seq=add(strategy==='probability'?'seq-probability':'seq-step',strategy==='probability'?{length:notes.length,gateLength:.65,density:.7,seed}:{length:notes.length,gateLength:quiet?.57:short?.45:.8},{steps},'control');
        wire(pulse,'out',seq,'clock');wire(seq,'pitch',source,'pitch');
        if(strategy==='probability'){
          const eu=add('euclidean',{steps:16,pulses:moss?7:5,rotation:3},undefined,'control');wire(pulse,'out',eu,'clock');
          const both=add('logic-and',{},undefined,'control');wire(eu,'out',both,'a');wire(seq,'gate',both,'b');wire(both,'out',env,'gate');densityTarget=[seq,'density',.2,.95];
          leadGate=both;
        }else{wire(seq,'gate',env,'gate');leadGate=seq;}
        phraseClock=pulse;
        if(sourceId==='sampler')wire(seq,'gate',source,'gate');
      }
    }
  }
  if(strategy==='granular') {
    const note=add('note-input',{},undefined,'control');wire(note,'gate',source,'gate');
    patch.performance.trigger={kind:'note-on',pitch:60,velocity:.7,timeSeconds:0.1,durationSeconds:patch.performance.renderSeconds};
    patch.performance.triggerPolicy='Explicit transport-start sustained gate; release when source section ends';
  }
  let last=vca;
  if(quiet||moss) {
    // A short brightness envelope decays before the note's amplitude envelope.
    const upperPitch=add('transpose',{octaves:1},undefined,'control');
    const keys=add('osc-fm',{frequency:freq(rootNote+12),harmonicity:2.01,modulationIndex:0,volume:quiet?-24:-22});
    const strike=add('env-ad',{attack:quiet?.016:.009,decay:quiet?2.8:1.85},undefined,'control');
    keyBrightness=add('env-ad',{attack:.008,decay:quiet?.31:.22,peak:.72},undefined,'control');
    const keyVca=add('vca',{gain:.88});
    const resonance=add('filter-comb',{frequency:freq(rootNote+12),feedback:.72,damping:.52,wet:.18});
    const keyPan=add('pan',{pan:quiet?.16:-.14});
    const gatePort=moss?'out':'gate';
    wire(seq,'pitch',upperPitch,'in');
    wire(upperPitch,'out',keys,'pitch');wire(upperPitch,'out',resonance,'pitch');
    wire(leadGate,gatePort,strike,'gate');wire(leadGate,gatePort,keyBrightness,'gate');
    wire(keyBrightness,'out',keys,'index');wire(strike,'out',keyVca,'gain');
    audio(keys,keyVca);audio(keyVca,resonance);audio(resonance,keyPan);

    const bassNotes=quiet?[36,null,43,null,40,null,45,null,41,null,43,null]
      :[41,null,null,48,null,null,38,null,43,null,null,41,null];
    const bassSteps=bassNotes.map(pitch=>({pitch:pitch??bassNotes[0],enabled:pitch!==null,velocity:.7,tie:false}));
    const bassPhrase=add('seq-step',{length:bassSteps.length,gateLength:.45},{steps:bassSteps},'control');
    const bass=add('osc-triangle',{frequency:freq(bassNotes[0]),volume:quiet?-26:-27});
    const bassEnvelope=add('env-ad',{attack:quiet?.18:.085,decay:quiet?4.2:2.75},undefined,'control');
    const bassVca=add('vca',{gain:.82});
    wire(phraseClock,'out',bassPhrase,'clock');wire(bassPhrase,'pitch',bass,'pitch');
    wire(bassPhrase,'gate',bassEnvelope,'gate');wire(bassEnvelope,'out',bassVca,'gain');audio(bass,bassVca);

    const mix=add('mixer',{level1:.92,level2:.65,level3:quiet?.6:.56,level4:0,master:.94});
    audio(vca,mix,'in1');audio(keyPan,mix,'in2');audio(bassVca,mix,'in3');last=mix;
  }
  if(['rhythmic','acid','impact'].includes(strategy)) {
    const sub=add('osc-sine',{frequency:strategy==='impact'?45:55,volume:-16});
    const subVca=add('vca',{gain:.6});audio(sub,subVca);
    const subEnv=add('env-ad',{attack:.002,decay:strategy==='impact'?1.2:.23},undefined,'control');wire(subEnv,'out',subVca,'gain');
    if(clock){const kick=add('clock-divider',{division:4},undefined,'control');wire(clock,'out',kick,'clock');wire(kick,'out',subEnv,'gate');}
    else {const trigger=patch.nodes.find(n=>n.moduleId==='note-input');wire(trigger,'gate',subEnv,'gate');}
    const mix=add('mixer',{level1:.6,level2:.55,level3:0,level4:0,master:.75});audio(last,mix,'in1');audio(subVca,mix,'in2');last=mix;
    patch.performance.percussion='Synthesized sine transient with AD; not a mastered drum kit';
  }
  let reverb=null;
  for (const fxId of fxIds) {
    let params={};
    if(fxId==='reverb')params={decay:['rhythmic','acid'].includes(strategy)?3:dark?14:10,wet:['rhythmic','acid'].includes(strategy)?.25:.55};
    if(fxId==='reverb'&&(quiet||moss||piano))params={decay:moss?5.6:8.4,preDelay:moss?.026:.044};
    if(fxId==='reverb-shimmer')params={decay:15,feedback:.22,wet:.55};
    if(fxId==='delay')params={time:60/bpm*.75,feedback:.38,wet:.3};
    if(fxId==='delay-pingpong'&&moss)params={time:60/bpm*.5,feedback:.27,wet:.21};
    if(fxId==='filter-bandpass')params={frequency:900,q:2.2};
    if(fxId==='filter-comb')params={frequency:strategy==='impact'?68:220,feedback:.72,wet:.6};
    const fx=add(fxId,params,fxId==='granular'?{sourceMode:'live',bufferSeconds:4,seed:seed+2}:undefined);audio(last,fx);last=fx;
    if(fxId.startsWith('reverb'))reverb=fx;
    if(fxId==='pan')wire(lfo,'out',fx,'pan');
  }
  const limiter=add('limiter',{threshold:-1});audio(last,limiter);
  const output=add('output',{volume:-10});audio(limiter,output);
  const assetsRequired=sourceId==='sampler'&&!piano;
  if(assetsRequired)patch.assets.push({id:'asset-'+id,name:id==='granular-coast'?'직접 녹음한 환경음 10~30초':'사용자가 선택한 짧은 WAV/오디오 클립',required:true,role:strategy==='granular'?'granular source':'sampler source',license:'User-provided; confirm permission before redistribution',sha256:null});
  macro('brightness','밝기',dark?.25:.55,riseEnvelope?[[riseEnvelope,'depth',.3,1]]:
    keyBrightness?[[lfo,'offset',-.7,.7],[keyBrightness,'peak',.20,1]]:[[lfo,'offset',-.7,.7]]);
  const spaceNode=reverb||patch.nodes.find(n=>n.moduleId==='delay')||filter;
  macro('space','공간',.55,[[spaceNode,spaceNode===filter?'q':'wet',spaceNode===filter?.5:.05,spaceNode===filter?2:.8]]);
  macro('movement','움직임',.35,[[lfo,'frequency',.008,.25,'log'],[lfo,'depth',.05,.45]]);
  macro('density',densityTarget?'발생 밀도':'존재감',.55,densityTarget?[densityTarget]:[[output,'volume',-22,-6]]);
  for(const m of patch.macros)core.applyMacro(patch,m.id,m.value);
  const audioNodes=patch.nodes.filter(n=>roles.get(n.id)==='audio');
  const controlNodes=patch.nodes.filter(n=>roles.get(n.id)!=='audio');
  const cols=4;
  audioNodes.forEach((n,i)=>{n.x=40+(i%cols)*250;n.y=40+Math.floor(i/cols)*405;});
  const controlY=40+Math.ceil(audioNodes.length/cols)*405;
  controlNodes.forEach((n,i)=>{n.x=40+(i%cols)*250;n.y=controlY+Math.floor(i/cols)*405;});
  const status=core.validatePatch(patch);if(!status.valid)throw Error(name+'\n'+status.errors.join('\n'));
  const guide=piano?[
    '재생을 누르면 내장 피아노 녹음으로 48박의 선율과 저음 구절을 연주합니다.',
    '밝기는 피아노의 고음을, 공간은 방의 잔향을 조절합니다.',
    '템포를 바꾸면 새 속도로 구절을 처음부터 연주합니다.',
    '편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요.'
  ]:(quiet||moss)?[
    '낮은 음의 구절과 위쪽 건반 음이 어떻게 겹치는지 여러 마디 들어보세요.',
    '밝기를 조절하면 기본 음색과 건반 타격 직후의 배음이 함께 바뀝니다.',
    moss?'발생 밀도로 윗선율의 빈자리와 반복 간격을 바꿔보세요.':'공간을 조절하며 건반 음이 사라지고 잔향이 남는 길이를 들어보세요.',
    '편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요.'
  ]:[
    sourceId==='sampler'?'샘플 자산에서 사용 권한이 있는 파일을 연결하고 재생하세요.':'음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.',
    riseEnvelope?'밝기는 상승 엔벌로프의 깊이를 바꾸어 필터가 열리는 정도를 조절합니다.':'밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.',
    ['generative','walk','probability'].includes(strategy)?'난수 seed와 음계, 확률을 함께 저장하면 같은 구조를 다시 만들 수 있습니다.':strategy==='drone'?'세 음원의 상대 레벨과 음정 차이로 지속음의 두께를 설계합니다.':['sfx','riser','impact'].includes(strategy)?'Note Input의 단발 트리거와 엔벌로프 길이를 확인합니다.':'공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.',
    '편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요.'
  ];
  const monitorGainDb = monitorLevels[id];
  if (!Number.isInteger(monitorGainDb) || monitorGainDb < -36 || monitorGainDb > 42) throw Error(id + ': invalid monitor gain');
  return {id,name,subtitle,genre,genreLabel:genreLabels[genre],description,tags,difficulty,bpm,key,seed,color,art:strategy,estimatedDuration:patch.performance.renderSeconds+'초 설계',guide,assetsRequired,monitorGainDb,patch};
}
const presets=metadata.map(build);
fs.writeFileSync(path.join(root,'data','presets.json'),JSON.stringify(presets,null,2)+'\n');
fs.writeFileSync(path.join(root,'js','presets-data.js'),'/* Generated design presets; no audio buffers included. */\nwindow.FORMANT_PRESETS = '+JSON.stringify(presets,null,2)+';\n');
fs.mkdirSync(path.join(root,'examples'),{recursive:true});
for(const p of presets)fs.writeFileSync(path.join(root,'examples',p.id+'.patch.json'),JSON.stringify(p.patch,null,2)+'\n');
console.log('Wrote '+presets.length+' presets, '+presets.reduce((n,p)=>n+p.patch.nodes.length,0)+' module instances.');
