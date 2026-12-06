#!/usr/bin/env python3
"""Rebuild the specified 72-module registry and Korean module reference.

This is a metadata generator, not an audio renderer. No DSP is implemented here.
"""
from pathlib import Path
import json
from collections import Counter

ROOT = Path(__file__).resolve().parents[1]
CATEGORIES = {
    "source": ("음원 / 오실레이터", "SRC", 8),
    "filter": ("필터", "FLT", 6),
    "modulation": ("엔벌로프 / 모듈레이션", "MOD", 9),
    "random": ("랜덤 / 논리", "RND", 10),
    "sequencer": ("피치 / 시퀀서", "SEQ", 8),
    "effects": ("딜레이 / 공간 / 이펙트", "FX", 12),
    "utility": ("수학 / 유틸리티", "UTL", 10),
    "output": ("믹서 / 출력 / 분석", "OUT", 9),
}
MODULES = []


def port(id, label, type="audio", unit=None, rate=None, channels=None):
    return dict(id=id, label=label, type=type,
                unit={"Hz":"hz", "s":"seconds", "semitones":"midi", "Q":"q"}.get(unit, unit) if unit else {"audio":"amplitude", "cv":"normalized", "gate":"boolean", "pitch":"midi", "clock":"boolean"}[type],
                rate=rate or "audio", channels=channels if channels is not None else (2 if type=="audio" else 1))


def num(id, label, default, min, max, step, unit="", scale="linear", modulatable=True):
    return dict(id=id, label=label, type="number", min=min, max=max, step=step,
                default=default, unit=unit, scale=scale, modulatable=modulatable)


def sel(id, label, default, values):
    values = [(v, v) if isinstance(v, str) else v for v in values]
    return dict(id=id, label=label, type="select", min=0, max=len(values)-1, step=1,
                default=default, unit="", scale="linear", modulatable=False,
                options=[dict(value=v,label=l) for v,l in values])


def boolean(id, label, default=False):
    return dict(id=id, label=label, type="boolean", min=0, max=1, step=1,
                default=default, unit="", scale="linear", modulatable=False)


def add(category, id, name, ko, description, beginner, engine, milestone, inputs, outputs, parameters,
        algorithm, notes, acceptance, cost="낮음"):
    index = 1+sum(m["category"]==category for m in MODULES)
    MODULES.append(dict(id=id,name=name,nameKo=ko,category=category,categoryName=CATEGORIES[category][0],
                        code=f"{CATEGORIES[category][1]}-{index:02}", description=description,beginner=beginner,
                        engine=engine,milestone=milestone,status="specified",inputs=inputs,outputs=outputs,
                        parameters=parameters,cost=cost,algorithm=algorithm,notes=notes,acceptance=acceptance))


ain = lambda id="in", label="IN": port(id,label)
aout = lambda id="out", label="OUT", ch=2: port(id,label,channels=ch)
cv = lambda id="in", label="CV", unit="normalized": port(id,label,"cv",unit=unit)
gate = lambda id="gate", label="GATE": port(id,label,"gate")
pitch = lambda id="pitch", label="PITCH": port(id,label,"pitch")
clock = lambda id="clock", label="CLOCK": port(id,label,"clock")
frequency = lambda default=220: num("frequency","주파수",default,20,18000,.01,"Hz","log")
volume = lambda default=-18: num("volume","출력 레벨",default,-60,0,.1,"dB")
cutoff = lambda default=1200: num("frequency","차단 / 중심 주파수",default,20,20000,1,"Hz","log")
q = lambda default=.707: num("q","Q",default,.1,20,.01)
wet = lambda default=.35: num("wet","효과 비율",default,0,1,.01)

# SOURCE · 8
for id,name,ko,wave,notes in [
    ("osc-sine","Sine VCO","사인파 발진기","sine","배음이 적은 베이스·드론의 출발점. phase 리셋은 재트리거 정책과 함께 구현한다."),
    ("osc-triangle","Triangle VCO","삼각파 발진기","triangle","홀수 배음이 약하게 포함되는 기본 파형. 고역 에일리어싱은 네이티브 오실레이터 구현을 먼저 사용한다."),
    ("osc-saw","Saw VCO","톱니파 발진기","sawtooth","패드·리드·베이스에 쓰는 풍부한 배음. 비선형 후단을 추가하면 별도의 에일리어싱 시험이 필요하다."),
]:
    add("source",id,name,ko,f"{ko}로 지속적인 원음을 만든다.","다른 모듈을 거치지 않아도 소리의 재료가 되는 블록입니다.",
        "Tone.Oscillator", "M2", [pitch(),cv("detune","DETUNE","cents"), cv("fm","LINEAR FM","volts")],[aout(ch=1)],
        [frequency(),volume(),num("phase","시작 위상",0,0,360,1,"deg",modulatable=False)],
        f"Tone.Oscillator의 {wave} 파형을 사용한다. pitch 입력이 연결되면 f = 440 × 2^((p−69)/12)로 변환하고 기본 frequency를 대체한다. detune은 cents 단위로 더한다.",
        notes,
        ["48 kHz / 1초 렌더에서 440 Hz 출력의 주파수 추정 오차가 0.1% 이내일 것.","pitch 69와 81 입력의 주파수 비가 1:2일 것.","생성·삭제 후 잔존 연결이나 실행 중인 노드가 남지 않을 것."])

add("source","osc-pulse","Pulse VCO","펄스파 발진기","펄스 폭으로 배음 구성을 바꾸는 발진기.","폭을 줄이면 얇고 날카로운 음색이 됩니다.",
    "Tone.PulseOscillator", "M2",[pitch(),cv("width","WIDTH"), cv("fm","LINEAR FM","volts")],[aout(ch=1)],
    [frequency(),num("width","펄스 폭",.5,.05,.95,.01),volume()],
    "UI의 width는 듀티 비율 0.05…0.95이다. Tone 버전의 width 파라미터 범위를 확인하여 어댑터에서 변환한다. 0 또는 1 듀티에 가까운 퇴화 상태는 차단한다.",
    "Tone의 width 값에 UI 값을 그대로 대입하지 않는다. 오디오 레이트 PWM의 음질은 별도 측정하며 처음부터 아날로그 회로 동일성을 주장하지 않는다.",
    ["width=0.5에서 대칭 펄스이고 DC 성분이 허용 범위 안일 것.","width 스윕이 범위 밖 듀티나 비유한 값을 만들지 않을 것.","pitch 변환 규칙이 다른 VCO와 일치할 것."],"중간")

add("source","osc-wavetable","Wavetable VCO","웨이브테이블 발진기","여러 단일 주기 파형 사이를 부드럽게 이동한다.","파형을 고르는 것에 더해 파형 사이를 움직이며 음색을 바꿉니다.",
    "AudioWorklet · band-limited table bank", "M5",[pitch(),cv("position","POSITION")],[aout(ch=1)],
    [frequency(),num("position","테이블 위치",.3,0,1,.001),volume(),sel("bank","파형 뱅크","harmonic",["harmonic","hollow","metallic"])],
    "MIP 또는 대역 제한 테이블 뱅크에서 주파수에 맞는 테이블을 고르고 주기 내 선형/고차 보간 및 테이블 간 크로스페이드를 수행한다. assetRef가 없는 기본 뱅크는 수학적으로 생성한다.",
    "Tone.Oscillator의 partials 지정만으로 연속 웨이브테이블 스캐닝이 완성되는 것은 아니다. 테이블 생성·정규화와 전환 매끄러움이 수용 기준에 포함된다.",
    ["position 0…1 스캔 중 클릭·NaN이 발생하지 않을 것.","동일 뱅크·seed·주파수로 같은 버전에서 재현할 수 있을 것.","최고 음역에서 에일리어싱 성분을 측정하고 기본 VCO와 비교 기록할 것."],"중간")

add("source","osc-fm","FM Voice","FM 발진기","캐리어와 모듈레이터의 비율·깊이로 금속성 음색을 만든다.","부드러운 종부터 날카로운 금속성 톤까지 만드는 소리 재료입니다.",
    "Tone.FMOscillator", "M2",[pitch(),cv("index","INDEX")],[aout(ch=1)],
    [frequency(),num("harmonicity","주파수 비",2,.125,16,.125),num("modulationIndex","변조 지수",2,0,20,.1),volume()],
    "캐리어 주파수의 harmonicity 배로 모듈레이터 주파수를 정하고 modulationIndex를 제한·평활한다. 초기 구현은 두 사인파 연산자만 제공한다.",
    "이것은 다중 연산자 FM 신디사이저 전체가 아니다. 고역·큰 변조에서의 에일리어싱이 개별 검증 대상이다.",
    ["modulationIndex=0에서 캐리어 사인파로 수렴할 것.","harmonicity를 바꾸어도 캐리어 기준 pitch가 정의된 규칙을 유지할 것.","모듈레이션 지수 변경 시 출력이 유한하며 레벨 급증 기준을 만족할 것."],"중간")

add("source","noise","Noise","노이즈 생성기","백색·분홍·갈색 노이즈를 만든다.","바람, 파도, 타격음의 재료를 만듭니다.",
    "AudioWorklet · seeded PRNG + color filter", "M2",[],[aout(ch=1)],
    [sel("color","색상","pink",["white","pink","brown"]),volume(-30),num("seed","랜덤 시드",42,1,2147483647,1,modulatable=False)],
    "노드 ID와 패치 seed에서 고유한 난수 스트림을 파생한다. 백색 노이즈에 색상 필터를 적용하고 버퍼 경계에서도 난수와 필터 상태를 보존한다.",
    "Tone.Noise도 시제품에 쓸 수 있으나 v1의 재현성 계약에는 명시적 seed 제어가 필요하다. Math.random()의 전역 순서에 의존하지 않는다.",
    ["같은 seed와 버전의 오프라인 두 출력이 일치할 것.","white/pink/brown의 평균 스펙트럼 기울기를 측정하고 경향을 기록할 것.","장시간 동작 중 DC와 RMS가 정의한 범위를 벗어나지 않을 것."])

add("source","sampler","Sampler","샘플 플레이어","사용자가 선택한 오디오 자산을 음높이·속도와 함께 재생한다.","직접 녹음한 소리나 보유한 파일을 음원 재료로 사용합니다.",
    "Tone.Player / Tone.Sampler + asset registry", "M6",[pitch(),gate()],[aout()],
    [num("rate","재생 속도",1,.125,4,.001),num("start","시작 위치",0,0,.99,.001),num("end","종료 위치",1,.01,1,.001),boolean("loop","루프"),volume()],
    "assetRef로 AudioBuffer를 참조한다. start/end는 자산 길이의 비율이며 start<end를 보장한다. pitch 입력은 rootNote에 상대적인 재생 속도로 변환한다. 파일 데이터는 파라미터 JSON에 넣지 않는다.",
    "원본 파일을 선택하지 않은 프리셋은 '샘플 필요' 상태다. 단순 rate 변경은 길이도 바꾼다. 고품질 독립 시간 신축은 v1 기본 범위 밖이다.",
    ["자산 누락 시 원인을 표시하고 임의 대체 소리를 재생하지 않을 것.","루프 경계 페이드가 적용되고 start/end 역전이 거부될 것.","패치 내보내기·불러오기에서 assetRef와 rootNote가 유지될 것."],"중간")

# FILTER · 6
for id,name,ko,kind,defaultQ in [
    ("filter-lowpass","Low-pass","로우패스","lowpass",.707),
    ("filter-highpass","High-pass","하이패스","highpass",.707),
    ("filter-bandpass","Band-pass","밴드패스","bandpass",1),
    ("filter-notch","Notch","노치 필터","notch",1),
]:
    add("filter",id,name,ko,{"lowpass":"고주파를 줄여 따뜻하고 어두운 음색을 만든다.","highpass":"저주파를 줄여 가볍고 얇은 음색을 만든다.","bandpass":"중심 주파수 주변만 통과시킨다.","notch":"중심 주파수 주변의 좁은 대역을 줄인다."}[kind],
        "입력 소리의 주파수 성분을 골라내는 음색 조절 블록입니다.","Tone.Filter / BiquadFilterNode","M2",
        [ain(),cv("cutoff","CUTOFF","Hz"),cv("resonance","Q","Q")],[aout()],
        [cutoff(),q(defaultQ),sel("rolloff","기울기","-12",["-12","-24","-48"])],
        f"기본 구현은 {kind} Biquad 단계이며 rolloff 옵션은 직렬 단계 수로 구현한다. frequency 입력은 Hz 단위로 대체되며 실제 값은 10 Hz…0.45×sampleRate 범위로 제한한다.",
        "톤 조절 노브와 CV 입력의 단위를 별도로 관리한다. Q의 UI 값과 네이티브 타입별 의미·스케일은 어댑터에서 검증한다. 프리셋은 sampleRate 의존 clamp를 저장하지 않는다.",
        ["정적 파라미터의 임펄스 응답 FFT를 이론적 Biquad 응답과 비교할 것.","frequency를 빠르게 바꿔도 불연속 클릭이나 NaN을 만들지 않을 것.","모노 입력의 스테레오 업믹스와 스테레오 채널 독립 처리가 문서와 일치할 것."],"낮음")

add("filter","filter-ladder","Ladder Filter","래더 필터","공진과 포화가 결합된 4단 로우패스 필터.","공진을 올리면 필터 자체의 울림이 강해집니다.","AudioWorklet · nonlinear ladder model","M5",
    [ain(),cv("cutoff","CUTOFF","Hz"),cv("resonance","RESONANCE")],[aout()],
    [cutoff(900),num("resonance","공진",.2,0,.95,.01),num("drive","입력 드라이브",1,.1,5,.01),sel("quality","품질","standard",["standard","high"])],
    "4단 비선형 래더의 선택한 이산화 모델을 구현하고 적분기 상태를 보존한다. high 품질 모드에 선택적 오버샘플링을 적용한다. 모델과 안정성 경계를 ADR로 확정한다.",
    "Tone.Filter를 연결한 근사 모델을 동일한 회로 에뮬레이션이라고 표기하지 않는다. 특정 하드웨어 브랜드와 동일한 음색은 목표가 아니다.",
    ["입력 레벨·cutoff·resonance 전 범위의 impulse/sweep 시험에서 발산하지 않을 것.","high/standard 모드의 에일리어싱과 CPU 비용을 함께 보고할 것.","두 스테레오 채널의 상태가 의도치 않게 공유되지 않을 것."],"높음")

add("filter","filter-comb","Comb Resonator","콤 공진기","짧은 지연 피드백으로 현·관 같은 공진을 만든다.","짧은 소리를 길게 울리는 공명체처럼 사용할 수 있습니다.","AudioWorklet · fractional-delay comb","M5",
    [ain(),pitch(),cv("feedback","FEEDBACK")],[aout()],
    [frequency(110),num("feedback","피드백",.75,-.98,.98,.01),num("damping","고역 감쇠",.3,0,1,.01),wet(.75)],
    "주파수에서 fractional delay 길이를 구하고 피드백 경로의 감쇠 필터와 함께 샘플 단위로 처리한다. 블록 지연에 맡기지 않고 내부 ring buffer로 작은 지연을 구현한다.",
    "분수 지연 보간은 튜닝 정확도와 감쇠율에 영향을 준다. UI feedback 한계는 완전한 안정성 증명이 아니며 경계조건 시험이 필요하다.",
    ["pitch 57/69/81에서 지정한 튜닝 오차 목표를 검증할 것.","입력이 끝난 후 feedback 절댓값<1에서 에너지가 감소할 것.","작은 지연이 렌더 quantum 길이로 강제 양자화되지 않을 것."],"중간")

# MODULATION · 9
add("modulation","env-ad","AD Envelope","AD 엔벌로프","트리거 뒤 상승과 감쇠를 수행한다.","소리가 천천히 피어나거나 짧게 튀도록 만드는 곡선입니다.","AudioWorklet · gate edge + envelope","M3",
    [gate()],[cv("out","OUT")],[num("attack","어택",.1,.001,20,.001,"s","log"),num("decay","디케이",2,.005,60,.005,"s","log"),num("peak","피크",1,0,1,.01),sel("curve","곡선","exponential",["linear","exponential"])],
    "gate의 상승 에지에서 현재 값부터 attack를 시작한 후 decay로 0까지 이동한다. 재트리거는 현재 값에서 시작하는 soft retrigger를 기본으로 한다. 입력 펄스의 길이와 decay는 독립이다.",
    "네이티브 Tone.Envelope의 이벤트 방식도 쓸 수 있지만 케이블 gate를 메인 스레드에서 폴링하여 호출하지 않는다. gate→이벤트 변환이 없으면 worklet 내부에서 처리한다.",
    ["1샘플 gate 펄스를 놓치지 않을 것.","연속 재트리거에서 파형이 순간 0으로 떨어지지 않을 것.","attack/decay 지정 시간 오차가 엔진 1샘플 이내일 것."])
add("modulation","env-adsr","ADSR Envelope","ADSR 엔벌로프","게이트가 열려 있는 동안 유지하고 닫히면 릴리스한다.","건반을 누르고 있는 시간에 따라 소리의 길이가 달라집니다.","AudioWorklet · gate-driven ADSR","M3",
    [gate()],[cv("out","OUT")],[num("attack","어택",2,.001,20,.001,"s","log"),num("decay","디케이",1,.005,30,.005,"s","log"),num("sustain","서스테인",.65,0,1,.01),num("release","릴리스",4,.005,60,.005,"s","log")],
    "상승 에지에서 attack→decay→sustain, 하강 에지에서 현재 값부터 release를 실행한다. voice별 독립 상태를 갖고 release 완료를 보이스 관리자에게 알려준다.",
    "음소거/정지/보이스 스틸링 시 릴리스 정책을 명시한다. sustain은 시간 단위가 아니라 유지 레벨이다.",
    ["attack 도중 note-off가 와도 현재 레벨에서 release할 것.","보이스마다 gate 상태가 격리될 것.","release 종료 후 0으로 수렴하고 보이스가 회수될 것."])
add("modulation","env-multi","Multi Envelope","다단 엔벌로프","복수 구간을 연결한 자유 곡선을 재생한다.","한 번의 노트 동안 밝기나 음량이 복잡하게 변하도록 설계합니다.","AudioWorklet · breakpoint envelope","M3",
    [gate()],[cv("out","OUT")],[num("duration","전체 길이",8,.01,120,.01,"s","log"),num("depth","깊이",1,0,1,.01),boolean("loop","반복")],
    "정규화 시간·값·곡률의 breakpoint 배열을 node.state.shape 필드에 저장한다. 단조 증가 시간 좌표를 검증하고 각 구간을 샘플 카운터로 보간한다. 기본 shape는 rise/hold/fall 4점이다.",
    "점 편집 UI는 M3 후속 구현이다. 프로토타입의 duration/depth 조절만으로 실제 곡선 편집이 구현됐다고 간주하지 않는다.",
    ["정렬되지 않은 시간 좌표·빈 곡선이 가져오기에서 거부될 것.","마지막 점에서 loop 시작점으로 넘어가는 정책이 명시될 것.","shape와 duration이 JSON 왕복에서 보존될 것."],"중간")
add("modulation","lfo","LFO","저주파 발진기","규칙적으로 움직이는 제어 신호를 만든다.","필터나 팬 노브를 자동으로 천천히 움직이는 손과 같습니다.","Tone.LFO / AudioWorklet adapter","M3",
    [gate("reset","RESET")],[cv("out","OUT")],[num("frequency","속도",.05,.001,40,.001,"Hz","log"),num("depth","깊이",.6,0,1,.01),num("offset","중심",.5,-1,1,.01),sel("shape","파형","sine",["sine","triangle","sawtooth","square"]),num("phase","위상",0,0,360,1,"deg")],
    "출력은 offset+depth×wave이다. 연결 시 대상 단위로 바꾸는 edge adapter를 둔다. reset 게이트를 사용할 경우 해당 신호 경로는 sample-accurate phase reset을 지원해야 한다.",
    "여기서 cv는 정규화 값이며 Hz가 아니다. 필터 cutoff에 직접 연결할 때 예를 들어 200…2000 Hz의 매핑을 연결 속성으로 저장한다.",
    ["0.05 Hz 출력의 20초 주기가 sampleRate와 일치할 것.","프로토타입에 저장된 depth/offset/phase가 로드 후 유지될 것.","정규화 CV를 Hz로 해석하지 않고 어댑터를 통해 변환할 것."])
add("modulation","lfo-quadrature","Quadrature LFO","직교 LFO","90도 차이의 네 개 변조 신호를 제공한다.","여러 소리가 서로 다른 타이밍으로 움직이게 합니다.","AudioWorklet · shared phase oscillator","M3",
    [gate("reset","RESET")],[cv("out","0°"),cv("q90","90°"),cv("q180","180°"),cv("q270","270°")],[num("frequency","속도",.03,.001,40,.001,"Hz","log"),num("depth","깊이",.5,0,1,.01),num("offset","중심",.5,-1,1,.01)],
    "하나의 phase accumulator에서 0,¼,½,¾ 주기 오프셋을 읽는다. 네 개를 독립 clock으로 실행하여 시간이 지나며 어긋나게 만들지 않는다.",
    "out 외 3개 출력은 별도 포트다. 완전한 스테레오 CV 규격을 뜻하는 것은 아니다.",
    ["4개 출력의 상대 위상 오차가 1샘플 이내일 것.","리셋 시 4개 위상이 함께 이동할 것.","4개 LFO 인스턴스 대비 비용을 측정할 것."])
add("modulation","sample-hold","Sample & Hold","샘플 앤 홀드","게이트 순간 입력값을 포착해 다음 게이트까지 유지한다.","계속 바뀌는 값을 일정한 계단형 값으로 바꿉니다.","AudioWorklet · sample latch","M3",
    [cv(),gate()],[cv("out","OUT")],[num("initial","초기 값",.5,-1,1,.01),num("glide","글라이드",0,0,5,.001,"s")],
    "상승 에지의 입력 샘플을 latch에 저장한다. glide=0이면 즉시, 그 외에는 고정한 시간 동안 이전 값에서 새 값으로 보간한다. 입력이 없으면 initial을 유지한다.",
    "랜덤 생성기 자체가 아니다. 무작위 계단 신호는 Random 또는 Noise의 제어 변환과 함께 구성한다.",
    ["정해진 샘플의 입력값을 오차 없이 포착할 것.","gate high가 유지되어도 매 샘플 재포착하지 않을 것.","glide 중 재트리거의 출발값은 현재 출력일 것."])
add("modulation","slew","Slew Limiter","슬루 리미터","급격한 제어값 변화를 부드럽게 연결한다.","계단형 움직임을 미끄러지듯 바꿉니다.","AudioWorklet · asymmetric slew","M3",
    [cv()],[cv("out","OUT")],[num("rise","상승 시간",.2,.001,20,.001,"s","log"),num("fall","하강 시간",.4,.001,20,.001,"s","log")],
    "상승·하강 방향에 따라 서로 다른 시간 상수를 적용한다. v1은 1차 지수 응답으로 정의하고 UI 시간은 63.2% 도달 시정수로 문서화한다.",
    "피치 포르타멘토에 쓰려면 pitch↔cv 어댑터로 반음 단위를 보존한다. 시간 의미를 선형 full-scale ramp와 혼동하지 않는다.",
    ["단위 계단 응답의 시정수가 지정값과 일치할 것.","극단 rise/fall 설정에서 overshoot가 없을 것.","sampleRate 변경 시 시간 거동이 유지될 것."])
add("modulation","env-follower","Envelope Follower","엔벌로프 추적기","입력 소리의 크기를 제어 신호로 추출한다.","소리가 커질수록 다른 효과도 강해지게 만들 수 있습니다.","AudioWorklet · rectifier + follower","M3",
    [ain()],[cv("out","OUT")],[num("attack","추적 어택",.01,.001,1,.001,"s","log"),num("release","추적 릴리스",.2,.005,5,.005,"s","log"),num("sensitivity","민감도",1,.1,10,.1)],
    "좌우 입력의 peak 절댓값을 합의된 방식(max)으로 통합하고 attack/release 지수 추적을 적용한다. sensitivity 후 0…1로 제한한다.",
    "FFT 시각화 프레임에서 RMS를 읽어 제어하지 않는다. 신호 처리 경로에 있어 샘플 시점과 독립 상태가 유지되어야 한다.",
    ["동일 진폭의 좌우 반대 위상 신호가 합산 소거되지 않을 것.","무음에서 잔류 출력이 허용 epsilon 이하로 감소할 것.","attack/release 응답 시간이 명세와 일치할 것."])
add("modulation","macro","Macro Control","매크로 컨트롤","하나의 값으로 여러 파라미터를 함께 조절한다.","초보자는 밝기·밀도·공간 같은 큰 손잡이부터 사용할 수 있습니다.","Tone.Signal / graph macro mapper","M3",
    [cv("in","MOD")],[cv("out","OUT")],[num("value","값",.5,0,1,.01),num("smoothing","평활",.05,.001,2,.001,"s")],
    "매크로 기본값과 CV 변조를 합산·클램프·평활한 뒤 내보낸다. 각 목적지의 단위·min/max·곡선·극성은 patch.macros[].targets에 따로 저장한다.",
    "모듈 수가 추가되지 않는 UI 매크로와 실제 macro 노드를 구분한다. preset 상단 매크로도 동일한 매핑 계약을 공유한다.",
    ["하나의 매크로가 여러 대상에 정해진 범위·곡선으로 적용될 것.","대상 모듈 삭제 시 dangling target을 검출할 것.","macro.value 변경이 패치 저장·undo에 포함될 것."])

# RANDOM / LOGIC · 10
add("random","random","Random Voltage","랜덤 값","트리거마다 재현 가능한 난수를 생성한다.","같은 시드를 쓰면 같은 우연을 다시 들을 수 있습니다.","AudioWorklet · seeded PRNG","M4",
    [gate()],[cv("out","OUT")],[num("min","최소",0,-1,1,.01),num("max","최대",1,-1,1,.01),num("seed","시드",314,1,2147483647,1,modulatable=False)],
    "게이트 상승 에지마다 독립 PRNG 스트림을 한 번 소비해 [min,max] 구간에 사상한다. min≤max를 보장하며 노드 ID에 기반한 seed 파생 규칙을 버전화한다.",
    "오프라인과 실시간의 렌더 블록 분할이 바뀌어도 gate 순서가 같으면 결과가 같아야 한다.",
    ["동일 seed·gate 시퀀스에서 출력값 배열이 일치할 것.","gate high 지속 중 RNG를 추가 소비하지 않을 것.","min=max인 경우 상수 출력으로 동작할 것."])
add("random","chance","Chance Gate","확률 게이트","확률에 따라 입력 게이트를 통과시킨다.","모든 박자에 소리가 나지 않도록 여백을 만듭니다.","AudioWorklet · seeded gate mask","M4",
    [gate(),cv("probability","PROBABILITY")],[gate("out","OUT")],[num("probability","발생 확률",.65,0,1,.01),num("seed","시드",521,1,2147483647,1,modulatable=False)],
    "상승 에지에서 한 번 추첨하고 그 gate가 내려올 때까지 통과 여부를 유지한다. probability는 연결 시 대체되며 0…1로 제한한다.",
    "트리거 펄스 생성기가 아니라 입력 gate의 폭을 보존하는 마스크다.",
    ["확률 0에서는 모두 차단하고 1에서는 모두 통과할 것.","통과된 gate의 길이가 원본과 같을 것.","고정 seed에서 이진 선택 결과를 재현할 것."])
add("random","random-walk","Random Walk","랜덤 워크","직전 값에서 조금씩 이동하는 불규칙 곡선을 만든다.","갑자기 튀는 난수보다 유기적인 변화를 만듭니다.","AudioWorklet · bounded seeded walk","M4",
    [gate()],[cv("out","OUT")],[num("step","보폭",.1,.001,1,.001),num("initial","시작 값",.5,0,1,.01),num("glide","글라이드",1,0,20,.01,"s"),num("seed","시드",2101,1,2147483647,1,modulatable=False)],
    "상승 에지마다 ±step의 난수 증분을 더하고 0…1 경계에서 반사한다. glide는 목표값까지의 보간이며 RNG 소비와 분리한다.",
    "경계 클리핑으로 끝에 붙는 분포를 만들지 않도록 반사 규칙을 사용한다.",
    ["긴 시퀀스에서도 0…1 범위를 벗어나지 않을 것.","step=0에 가까울수록 변화가 줄어들 것.","같은 seed에서 경계 반사까지 동일하게 재현할 것."])
add("random","comparator","Comparator","비교기","입력이 임계값을 넘으면 게이트를 켠다.","특정 값에 도달했을 때만 이벤트를 발생시킵니다.","AudioWorklet · Schmitt comparator","M3",
    [cv()],[gate("out","OUT")],[num("threshold","임계값",.5,-1,1,.01),num("hysteresis","히스테리시스",.02,0,.5,.001)],
    "threshold±hysteresis/2의 상·하 임계로 상태를 전환한다. 초기 상태는 low이며 boundary 포함 규칙을 고정한다.",
    "히스테리시스는 경계 근처의 작은 흔들림으로 인한 불필요한 gate 토글을 억제한다.",
    ["임계 주변 작은 잡음에서 gate가 과도하게 떨리지 않을 것.","상승/하강 임계값이 구별될 것.","초기 상태가 저장된 입력 유무와 무관하게 결정적일 것."])
for id,name,ko,expression in [("logic-and","AND","논리 AND","A && B"),("logic-or","OR","논리 OR","A || B"),("logic-xor","XOR","논리 XOR","A !== B")]:
    add("random",id,name,ko,"두 게이트 입력을 논리 연산한다.","두 리듬을 겹치거나 서로 다른 순간만 선택합니다.","AudioWorklet · sample logic","M3",
        [gate("a","A"),gate("b","B")],[gate("out","OUT")],[num("threshold","임계값",.5,0,1,.01)],
        f"입력은 threshold 이상이면 high로 해석한다. 매 샘플 {expression}을 계산하여 0 또는 1을 출력한다. 미연결 입력은 0이다.",
        "이벤트 목록의 논리와 지속 gate 신호의 논리가 다르다. 여기서는 매 샘플 gate 상태에 적용한다.",
        ["입력 00/01/10/11 진리표를 모두 만족할 것.","1샘플 펄스가 블록 경계에 있어도 보존할 것.","연결되지 않은 입력이 true로 취급되지 않을 것."])
add("random","gate-delay","Gate Delay","게이트 지연","게이트의 시작과 끝을 함께 지연한다.","같은 리듬이 조금 뒤따라 나오게 만듭니다.","AudioWorklet · gate ring buffer","M3",
    [gate()],[gate("out","OUT")],[num("time","지연 시간",.125,0,4,.001,"s"),sel("changeMode","시간 변경","nextGate",[("nextGate","다음 게이트부터"),("immediate","즉시")])],
    "gate의 양 에지를 일정 시간 지연해 폭을 보존한다. 기본 모드에서는 현재 high pulse의 delay를 유지하며 새 delay는 다음 상승 에지부터 적용한다.",
    "단순 setTimeout으로 구현하지 않는다. 엔진 샘플 카운터 기준으로 지연 이벤트나 신호 버퍼를 관리한다.",
    ["지연 후 gate 폭이 입력과 같을 것.","0초와 최대 지연에서 버퍼 경계가 정상일 것.","정지·리셋 때 대기 gate가 해제될 것."])
add("random","clock-divider","Clock Divider","클록 분주기","N번의 입력 클록 중 한 번씩 펄스를 출력한다.","빠른 리듬에서 느린 리듬을 얻습니다.","AudioWorklet · edge counter","M4",
    [clock(),gate("reset","RESET")],[clock("out","OUT")],[num("division","분주",4,1,32,1,modulatable=False),num("offset","오프셋",0,0,31,1,modulatable=False),num("width","펄스 폭",.01,.001,.1,.001,"s")],
    "clock 상승 에지를 센다. count mod division=offset mod division에서 pulse를 출력한다. 리셋은 다음 clock을 0번째로 처리하며 동시에 reset/clock이면 reset이 먼저다.",
    "듀티를 반으로 나누는 frequency divider와 구분한다. 출력은 명시된 짧은 트리거 펄스다.",
    ["division=4에서 16개 clock에 4개 펄스를 생성할 것.","reset과 clock 동시 도착의 우선순위가 결정적일 것.","offset이 division 이상이어도 정의된 modulo 결과를 낼 것."])
add("random","bernoulli","Bernoulli Gate","베르누이 게이트","각 게이트를 A 또는 B 출력으로 확률 분배한다.","같은 시작점에서 서로 다른 두 흐름을 만듭니다.","AudioWorklet · seeded route switch","M4",
    [gate(),cv("probability","P(B)")],[gate("a","A"),gate("b","B")],[num("probability","B 확률",.5,0,1,.01),num("seed","시드",813,1,2147483647,1,modulatable=False)],
    "상승 에지마다 한 출력을 선택하고 입력 gate가 low가 될 때까지 선택을 유지한다. 선택하지 않은 출력은 0이다.",
    "두 출력의 OR는 입력 gate와 일치해야 하며 동시에 high가 되는 상태를 만들지 않는다.",
    ["a OR b가 입력 gate와 같고 a AND b는 항상 0일 것.","확률 0/1이 항상 A/B로 라우팅할 것.","원래 gate 길이와 seed 재현성을 보존할 것."])

# SEQUENCER / PITCH · 8
add("sequencer","clock","Clock","마스터 클록","템포에 맞춘 샘플 정확한 클록 펄스를 만든다.","모든 시퀀서가 함께 움직이는 박자입니다.","AudioWorklet clock + Tone.Transport boundary adapter","M4",
    [gate("reset","RESET")],[clock("out","OUT")],[num("bpm","템포",72,20,300,.1,"BPM"),num("division","비트당 펄스",4,1,16,1,modulatable=False),num("swing","스윙",0,0,.5,.01),num("width","펄스 폭",.01,.001,.1,.001,"s")],
    "worklet의 frame counter에서 BPM과 pulses-per-beat를 누적 위상으로 변환한다. Tone.Transport는 UI/타임라인 이벤트의 기준이며 직접 오디오 케이블을 내보내지 않는다. 두 시계의 시작 frame과 tempo map을 공유한다.",
    "한 패치의 tempo owner는 하나다. 여러 clock 노드가 있어도 patch.bpm을 따르는 동기 모드와 local/free mode를 구분하며 임의로 전역 BPM을 덮어쓰지 않는다.",
    ["60 BPM·division=4에서 펄스 간격이 0.25초일 것.","템포 변경에서 위상 연속 정책이 유지될 것.","오프라인과 실시간의 같은 tempo map에서 펄스 frame 목록이 일치할 것."])
add("sequencer","seq-step","Step Sequencer","스텝 시퀀서","정해진 음높이와 게이트 패턴을 순차 재생한다.","반복되는 베이스나 멜로디를 구성합니다.","AudioWorklet · step state machine","M4",
    [clock(),gate("reset","RESET")],[pitch("pitch","PITCH"),gate("gate","GATE")],[num("length","스텝 수",8,1,32,1,modulatable=False),num("gateLength","게이트 비율",.5,.05,.95,.01),num("transpose","전체 이조",0,-36,36,1,"st")],
    "node.state.steps에 {pitch,enabled,velocity,tie} 배열을 저장한다. clock 상승 에지마다 스텝을 진행하고 pitch는 MIDI 반음으로 출력한다. gateLength는 직전 클록 간격 기준이며 첫 pulse의 기본 간격은 tempo map에서 얻는다.",
    "velocity는 v1 데이터 계약에 저장하되 출력 포트 확장 전에는 amplitude 매핑으로 적용한다. step 데이터가 없는 시제품은 지정 기본 패턴을 사용한다.",
    ["32스텝까지 저장·로드 시 내용이 손실되지 않을 것.","tie와 비활성 스텝의 gate 처리를 검증할 것.","reset 후 첫 출력 스텝이 명세와 일치할 것."],"중간")
add("sequencer","seq-probability","Probability Sequencer","확률 시퀀서","스텝마다 발생 확률을 가진 반복 패턴.","반복되는 틀 안에서 조금씩 다른 음악을 만듭니다.","AudioWorklet · seeded probability steps","M4",
    [clock(),gate("reset","RESET")],[pitch("pitch","PITCH"),gate("gate","GATE")],[num("length","스텝 수",8,1,32,1,modulatable=False),num("density","전체 밀도",.7,0,1,.01),num("gateLength","게이트 비율",.4,.05,.95,.01),num("seed","시드",101,1,2147483647,1,modulatable=False)],
    "node.state.steps의 probability와 density를 곱해 각 스텝 발생 확률을 결정한다. gate를 생략해도 위치 카운터는 진행하고 RNG 소비 규칙은 고정한다.",
    "랜덤 pitch를 생성하는 블록이 아니라 지정 음표의 발생 여부를 바꾸는 시퀀서다. pitch가 필요하면 Random→Map→Quantizer 경로를 사용한다.",
    ["density=0/1에서 정의된 확률 동작을 만족할 것.","게이트 생략 후에도 스텝 길이가 바뀌지 않을 것.","동일 seed·step table로 생성한 frame/음표 로그를 재현할 것."],"중간")
add("sequencer","quantizer","Pitch Quantizer","음계 양자화기","입력 음높이를 지정 음계의 가까운 음으로 맞춘다.","우연한 값도 선택한 조성 안에서 음악적으로 움직이게 합니다.","AudioWorklet · semitone scale quantizer","M4",
    [pitch("in","IN")],[pitch("out","OUT")],[num("root","루트",0,0,11,1,"pitch class",modulatable=False),sel("scale","음계","minorPentatonic",[("chromatic","반음계"),("major","장음계"),("minor","자연 단음계"),("majorPentatonic","장조 오음계"),("minorPentatonic","단조 오음계"),("dorian","도리안")]),num("hysteresis","히스테리시스",.05,0,.49,.01,"st")],
    "입력은 Hz가 아니라 실수 MIDI 반음이다. 루트와 음계의 pitch-class 집합으로 후보를 만들고 가장 가까운 음을 고른다. 동일 거리이면 낮은 음을 선택하며 경계 떨림에 히스테리시스를 적용한다.",
    "0…1 CV는 Map(outputUnit=semitones)으로 MIDI 반음 범위에 사상한 뒤, 동일 수치를 보존하는 cv→pitch 타입 태그 어댑터를 거쳐 연결한다. 이 경우 두 번째 범위 매핑은 하지 않는다. 또는 Random 출력에서 직접 cv-to-pitch 범위 어댑터 하나로 변환할 수 있다.",
    ["음계 밖 입력이 항상 허용 pitch class로 이동할 것.","음수 MIDI 값과 octave 경계에서도 모듈로 연산이 정확할 것.","동률·히스테리시스 경계의 결과가 결정적일 것."])
add("sequencer","transpose","Transpose","이조","반음과 옥타브 단위로 음높이를 이동한다.","멜로디를 유지하면서 전체 높이만 바꿉니다.","AudioWorklet · pitch adder","M4",
    [pitch("in","IN"),cv("mod","MOD","semitones")],[pitch("out","OUT")],[num("semitones","반음",0,-24,24,1,"st"),num("octaves","옥타브",0,-4,4,1,"oct",modulatable=False)],
    "out=in+semitones+12×octaves+mod이다. MIDI 범위로 무조건 clamp하지 않고 출력 단계의 악기 pitch 한계에서 clamp한다.",
    "음성·샘플의 주파수 스펙트럼을 옮기는 Pitch Shift 이펙트와 구분한다.",
    ["octaves=1이 정확히 12반음 이동할 것.","소수 반음의 mod 입력을 보존할 것.","음계 양자화기 전/후 배치의 차이가 일관될 것."])
add("sequencer","arpeggiator","Arpeggiator","아르페지에이터","코드의 음들을 클록에 맞춰 한 음씩 나열한다.","코드 하나로 흐르는 멜로디를 만듭니다.","AudioWorklet · chord event state","M4",
    [clock(),gate("reset","RESET")],[pitch("pitch","PITCH"),gate("gate","GATE")],[sel("mode","순서","up",["up","down","upDown","random"]),num("octaves","옥타브 범위",2,1,4,1,modulatable=False),num("gateLength","게이트 비율",.5,.05,.95,.01),num("seed","시드",510,1,2147483647,1,modulatable=False)],
    "node.state.notes의 MIDI 반음 배열 또는 Note Input의 큐 이벤트로 코드를 받는다. clock마다 순서 규칙에 맞는 한 음과 gate를 출력한다. note 배열은 적어도 하나이고 중복 제거·정렬 정책을 고정한다.",
    "단일 pitch 케이블로 코드 전체를 전송하지 않는다. 복수 note 이벤트와 연속 pitch 신호는 별도 계약이다.",
    ["up/down/upDown의 종단 반복 정책을 확인할 것.","빈 코드에서 gate를 내리지 않은 채 유지하지 않을 것.","random 모드의 note 순서를 seed로 재현할 것."],"중간")
add("sequencer","euclidean","Euclidean Rhythm","유클리드 리듬","정해진 스텝 수에 펄스를 고르게 분배한다.","몇 개의 타격만 정하면 균등한 리듬을 만듭니다.","AudioWorklet · Euclidean pattern table","M4",
    [clock(),gate("reset","RESET")],[gate("out","OUT")],[num("steps","스텝",16,1,32,1,modulatable=False),num("pulses","펄스 수",5,0,32,1,modulatable=False),num("rotation","회전",0,0,31,1,modulatable=False),num("gateLength","게이트 비율",.3,.05,.95,.01)],
    "pulses≤steps를 보장하고 E(k,n) 패턴을 사전 계산한다. rotation은 modulo steps이며 파라미터 변경은 다음 스텝 경계에 적용한다.",
    "패턴 알고리즘의 시작점/회전은 구현마다 다를 수 있으므로 golden pattern 배열을 저장한다.",
    ["E(0,n)은 무음, E(n,n)은 매 스텝 gate일 것.","한 주기 펄스 수가 정확히 k일 것.","정지·재시작 후 rotation과 reset 정책이 유지될 것."])
add("sequencer","note-input","Note Input","노트 입력","화면 건반·키보드·선택적 MIDI 입력을 pitch/gate로 바꾼다.","직접 연주하거나 외부 MIDI 건반으로 패치를 조절합니다.","Main-thread event queue → AudioWorklet voice input","M4",
    [],[pitch("pitch","PITCH"),gate("gate","GATE"),cv("velocity","VELOCITY")],[num("octave","옥타브 이동",0,-3,3,1,"oct",modulatable=False),sel("priority","모노 우선순위","last",["last","low","high"]),boolean("legato","레가토",True)],
    "사용자 이벤트의 시점을 audio frame으로 매핑해 큐에 넣는다. 노트 ID별 note-on/off를 추적하고 pitch/gate/velocity를 출력한다. v1 mono 우선순위가 기본이며 다성 처리는 voice allocator 경계에서 이루어진다.",
    "Web MIDI는 지원 여부·권한을 런타임 검사한다. 화면 건반과 QWERTY 입력은 외부 장치 없이도 사용할 수 있어야 한다.",
    ["브라우저 포커스 상실과 all-notes-off에서 stuck note가 없을 것.","동일 음높이의 복수 note-on을 식별할 것.","MIDI 미지원 브라우저에서도 화면 건반을 사용할 수 있을 것."],"중간")

# EFFECTS · 12
add("effects","delay","Delay","피드백 딜레이","원음을 지연하고 일부를 되먹임한다.","반복되는 메아리를 만듭니다.","Tone.FeedbackDelay","M2",
    [ain(),cv("time","TIME","s"),cv("feedback","FEEDBACK")],[aout()],
    [num("time","지연 시간",.6,.01,8,.001,"s","log"),num("feedback","피드백",.35,0,.95,.01),wet()],
    "입력과 지연 버퍼, 피드백 gain, wet/dry 블렌드를 구성한다. time 변조는 abrupt jump를 평활하거나 두 delay head를 crossfade하는 정책을 선택한다.",
    "feedback<1만으로 모든 비선형 네트워크의 안정성이 보장되는 것은 아니다. 출력 계측과 panic mute를 공통 계층에 둔다.",
    ["임펄스의 첫 echo가 지정 time에 나타날 것.","feedback=0에서 반복 echo가 생기지 않을 것.","테일 종료까지 렌더해 잘림이 없는지 검증할 것."],"중간")
add("effects","delay-pingpong","Ping-pong Delay","핑퐁 딜레이","지연음이 좌우를 번갈아 이동한다.","메아리가 귀 사이를 왕복하며 공간을 넓힙니다.","Tone.PingPongDelay","M2",
    [ain(),cv("time","TIME","s"),cv("feedback","FEEDBACK")],[aout()],
    [num("time","지연 시간",.375,.01,4,.001,"s","log"),num("feedback","피드백",.4,0,.95,.01),wet(.4)],
    "좌우 delay line의 cross-feedback을 구성한다. 모노 입력의 첫 echo 방향을 고정하며 stereo 입력의 합산 정책은 공개한다.",
    "mono downmix 후 위상 상쇄·과도 레벨이 생기지 않는지 확인한다.",
    ["임펄스 echo가 좌우를 번갈아 이동할 것.","dry=100%에서 채널 위치가 바뀌지 않을 것.","모노 합산에도 수용 가능한 레벨을 유지할 것."],"중간")
add("effects","delay-mod","Modulated Delay","변조 딜레이","지연 시간을 천천히 변화시켜 흔들림을 만든다.","테이프가 흔들리듯 부드러운 움직임을 더합니다.","Tone.Delay + LFO or AudioWorklet interpolated delay","M5",
    [ain(),cv("time","TIME","s"),cv("depth","DEPTH")],[aout()],
    [num("time","기본 지연",.08,.005,1,.001,"s","log"),num("rate","변조 속도",.15,.01,8,.01,"Hz","log"),num("depth","변조 폭",.005,0,.05,.0001,"s"),num("feedback","피드백",.25,-.9,.9,.01),wet(.4)],
    "fractional delay의 read position을 LFO로 변화시킨다. time−depth가 0 이하가 되지 않도록 clamp하고 보간을 적용한다. 변조로 생기는 도플러 피치 변화는 의도된 효과다.",
    "read head를 정수 샘플로만 이동하면 잡음이 생긴다. 내부 feedback은 명시한 안정 범위를 사용한다.",
    ["time/depth 조합이 음의 read index를 만들지 않을 것.","rate=낮음에서 주기적 변조가 연속적일 것.","32/44.1/48/96 kHz 지원 범위에서 시간 값이 동일할 것."],"중간")
add("effects","allpass","All-pass Delay","올패스 지연","지연 기반 위상 확산으로 반향의 밀도를 높인다.","여러 개를 연결하면 소리의 시작이 퍼지고 잔향이 복잡해집니다.","AudioWorklet · Schroeder delay allpass","M5",
    [ain(),cv("time","TIME","s"),cv("coefficient","G")],[aout()],
    [num("time","지연 시간",.017,.0001,.25,.0001,"s","log"),num("coefficient","계수 g",.6,-.95,.95,.01),wet(1)],
    "고정 정수 지연에서 y[n]=−g·x[n]+x[n−M]+g·y[n−M]를 구현한다. |g|<1로 제한하고 내부 상태를 보존한다. 분수 지연·시간 변조를 추가하면 정적 이상 allpass 성질과의 차이를 측정한다.",
    "BiquadFilterNode(type='allpass')는 같은 모듈이 아니다. 변조 중 또는 dry/wet 혼합 상태에서는 전체 출력이 평탄하다고 보장하지 않는다.",
    ["wet=1·고정 정수 M에서 주파수 응답 크기가 허용 오차 안에서 평탄할 것.","|g|<1의 무입력 꼬리가 감쇠할 것.","1샘플보다 짧은 지연은 금지하거나 명확한 보간 정책을 둘 것."],"중간")
add("effects","reverb","Reverb","리버브","잔향으로 가상의 공간을 만든다.","소리가 방 안이나 넓은 홀에서 울리는 느낌을 줍니다.","Tone.Reverb / ConvolverNode + pinned IR generation","M2",
    [ain()],[aout()],
    [num("decay","잔향 시간",8,.1,30,.1,"s","log"),num("preDelay","프리딜레이",.04,0,.3,.001,"s"),wet(.5)],
    "초기 버전은 Tone.Reverb의 준비 완료를 기다린 뒤 그래프를 활성화한다. 재현 가능한 export를 위해 생성 IR의 seed/알고리즘 또는 고정된 IR asset을 패치와 연계한다.",
    "IR 재생성 비용이 크므로 decay를 오디오 레이트로 변조하지 않는다. 준비 도중 노브를 연속 변경하면 이전 생성 작업을 취소/대체한다.",
    ["ready 이전 재생 시 무음 원인을 감추지 않고 준비 상태를 표시할 것.","비동기 IR 교체가 클릭 없이 이루어질 것.","export 길이에 preDelay·잔향 테일이 반영될 것."],"높음")
add("effects","reverb-shimmer","Shimmer Reverb","쉬머 리버브","피치가 올라간 잔향을 되먹임해 밝은 공간을 만든다.","반짝이는 높은 잔향이 원음 뒤로 번집니다.","AudioWorklet delay network + pitch shift","M5",
    [ain(),cv("feedback","FEEDBACK")],[aout()],
    [num("decay","잔향 길이",10,.5,30,.1,"s","log"),num("shift","이동 반음",12,-12,24,1,"st"),num("feedback","피드백",.25,0,.75,.01),wet(.45)],
    "확산/잔향 네트워크의 내부 피드백 일부에 pitch shift를 삽입하고 damping·gain compensation을 적용한다. 전체 루프 경로를 같은 worklet island에서 처리한다.",
    "고음 누적과 무한 테일을 막기 위해 피드백 경로의 대역 제한 및 에너지 모니터가 필요하다. 단순 Reverb 프리셋을 쉬머로 이름만 바꾸지 않는다.",
    ["shift=12에서 잔향의 옥타브 상승 성분을 확인할 것.","feedback 최대치에서 수 분 무입력 안정성을 검증할 것.","무음·정지·panic 시 내부 버퍼가 안전하게 정리될 것."],"높음")
add("effects","chorus","Chorus","코러스","짧은 변조 딜레이를 혼합해 여러 소리처럼 만든다.","얇은 소리를 두껍고 넓게 만듭니다.","Tone.Chorus","M2",
    [ain()],[aout()],[num("rate","속도",.7,.01,10,.01,"Hz","log"),num("depth","깊이",.5,0,1,.01),num("delayTime","지연",3.5,1,20,.1,"ms"),wet(.35)],
    "Tone.Chorus의 내부 LFO를 명시적으로 start/stop한다. delayTime의 UI 단위는 ms이며 다른 delay 노드의 s 단위와 어댑터에서 구분한다.",
    "stereo 확장이 mono fold-down에서 과도하게 사라지지 않도록 프리셋 값과 검사 범위를 정한다.",
    ["start 누락으로 효과가 정지한 채 보이지 않을 것.","wet=0에서 입력이 유지될 것.","모노 합산 시 위상·레벨 특성을 기록할 것."],"중간")
add("effects","phaser","Phaser","페이저","여러 위상 필터를 움직여 스펙트럼의 골을 만든다.","소리가 회전하거나 물결치는 느낌을 만듭니다.","Tone.Phaser","M2",
    [ain()],[aout()],[num("rate","속도",.2,.01,8,.01,"Hz","log"),num("baseFrequency","중심 기준",400,40,4000,1,"Hz","log"),num("octaves","변조 범위",3,.5,6,.1,"oct"),wet(.5)],
    "여러 allpass biquad의 중심 주파수를 LFO로 변조하고 원음과 합친다. 이 allpass는 지연 확산용 allpass 모듈과 용도가 다르다.",
    "stage 수는 v1에서 고정하여 CPU·음질 기준을 명확히 한다.",
    ["정적 설정에서 comb-like notch 구조를 측정할 것.","baseFrequency×범위가 Nyquist 안전 범위를 넘지 않도록 제한할 것.","wet=0의 원음 무변화 시험을 통과할 것."],"중간")
add("effects","distortion","Distortion","디스토션","비선형 포화로 배음을 추가한다.","소리를 거칠고 밀도 있게 바꿉니다.","Tone.Distortion / WaveShaperNode","M2",
    [ain(),cv("drive","DRIVE")],[aout()],[num("drive","드라이브",.2,0,1,.01),num("output","출력 보정",-6,-24,6,.1,"dB"),sel("oversample","오버샘플","2x",["none","2x","4x"]),wet(.5)],
    "선택한 waveshaper transfer curve에 drive를 적용하고 oversample 설정을 노드에 전달한다. 출력 gain을 따로 두어 단순 음량 차이로 음색을 평가하지 않게 한다.",
    "WaveShaper의 oversampling은 해당 노드 범위다. 전체 그래프 4배 처리라고 표시하지 않는다.",
    ["0 입력의 DC 오프셋이 허용 오차 이내일 것.","drive sweep의 출력값이 유한하고 상한이 정의될 것.","oversample 옵션별 에일리어싱과 처리시간을 기록할 것."],"중간")
add("effects","wavefolder","Wavefolder","웨이브폴더","파형을 접어 풍부하고 복잡한 배음을 만든다.","사인파처럼 단순한 소리를 복잡한 질감으로 바꿉니다.","AudioWorklet · folding curve + optional oversampling","M5",
    [ain(),cv("fold","FOLD")],[aout()],[num("fold","접힘 깊이",2,1,10,.01),num("bias","바이어스",0,-1,1,.01),num("output","출력",-12,-30,0,.1,"dB"),wet(1)],
    "연속적인 folding transfer curve를 정의하고 fold/bias를 평활한다. 선택적 oversampling과 다운샘플 lowpass는 DSP 내부 구현이며 필터 지연을 보고한다.",
    "curve를 급히 갈아 끼우는 UI 방식은 클릭을 만들 수 있다. 모듈 자체가 DC를 만들 수 있어 출력 경로의 DC 대책이 필요하다.",
    ["입력 sweep에서 transfer curve와 수치 출력이 일치할 것.","bias=0의 대칭성이 정의된 오차 이내일 것.","고주파 입력의 alias spectrum을 기록할 것."],"높음")
add("effects","pitch-shift","Pitch Shift","피치 시프트","오디오의 음높이를 이동한다.","이미 만들어진 소리를 더 높거나 낮게 옮깁니다.","Tone.PitchShift; advanced windowed DSP later","M5",
    [ain(),cv("shift","SHIFT","semitones")],[aout()],[num("shift","이동 반음",7,-24,24,.1,"st"),num("windowSize","윈도 크기",.1,.02,.3,.001,"s"),num("feedback","피드백",0,0,.7,.01),wet(1)],
    "초기 Tone.PitchShift 래퍼는 windowSize와 pitch를 매핑한다. 알고리즘의 지연·주기적 아티팩트를 문서화하고 필요하면 windowed/granular worklet으로 교체한다.",
    "보컬 폼ант 보존·스튜디오급 시간 신축을 기본 보장하지 않는다. Transpose의 제어값 이동과 구분한다.",
    ["사인파 입력의 출력 주파수 비가 2^(shift/12)에 근접할 것.","실제 지연과 과도 신호 아티팩트를 측정할 것.","shift=0의 드라이/웨트 경로 레벨을 검증할 것."],"높음")
add("effects","granular","Granular Cloud","그래뉼러 클라우드","짧은 음 조각을 겹쳐 질감을 재구성한다.","원음을 안개처럼 흩뿌려 새로운 질감을 만듭니다.","AudioWorklet · bounded grain pool","M6",
    [ain(),cv("position","POSITION"),gate("freeze","FREEZE")],[aout()],
    [num("grainSize","그레인 길이",.15,.01,1,.001,"s","log"),num("density","초당 그레인",12,1,64,1,"grains/s"),num("position","버퍼 위치",.5,0,1,.001),num("spread","흩어짐",.3,0,1,.01),num("pitch","피치",0,-24,24,.1,"st"),wet(.6)],
    "v1은 실시간 4초 rolling buffer 또는 assetRef의 read-only 버퍼를 입력 재료로 쓴다. 최대 동시 grain 수를 고정하고 Hann window·seeded offset·보간으로 합성한다. freeze high에서 쓰기를 중지한다.",
    "새 grain마다 객체 할당하지 않고 풀을 재사용한다. density×grainSize와 overlap으로 연산량이 달라진다. 자산이 없고 입력도 없으면 무음이 정상이다.",
    ["최대 grain 수를 초과해도 메모리가 증가하지 않을 것.","freeze에서 read/write 버퍼 상태가 안정적으로 유지될 것.","동일 seed·재료·event log로 grain 시작 시점을 재현할 것."],"높음")

# UTILITY · 10
add("utility","constant","Constant","상수","일정한 제어 신호를 제공한다.","케이블로 고정 값을 전달할 때 사용합니다.","Tone.Signal / ConstantSourceNode","M2",
    [],[cv("out","OUT")],[num("value","값",.5,-10000,10000,.01),sel("unit","단위","normalized",["normalized","Hz","semitones","seconds",("volts","V")])],
    "선택한 unit을 포트의 런타임 단위 메타데이터로 반영한다. 값이 바뀌면 smoothing policy를 적용한다. 단위 변경은 연결 유효성 재검사를 수행한다.",
    "UI unit 표시만 바꾸고 수치 환산을 하지 않는다. unit 변경은 사용자가 의미를 바꾸는 동작이며 자동 환산은 edge adapter에 명시한다.",
    ["연결된 여러 목적지에 같은 값을 전달할 것.","unit 변경으로 부적합해진 연결을 표시할 것.","삭제 시 ConstantSource가 중지될 것."])
add("utility","attenuverter","Attenuverter","감쇠·반전","제어 신호의 크기를 줄이거나 극성을 뒤집는다.","움직임이 너무 크면 줄이고 반대로 움직이게 할 수 있습니다.","Tone.Multiply / AudioWorklet scalar","M3",
    [cv()],[cv("out","OUT")],[num("amount","배율",.5,-2,2,.01)],
    "out=in×amount이다. 단위는 입력을 보존한다. audio 신호에도 같은 곱셈을 적용하고 싶으면 VCA를 사용한다.",
    "연산 후 임의 클리핑하지 않는다. 목적지 허용 범위는 edge/destination 정책에서 처리한다.",
    ["amount=0/1/−1에서 각각 0/원본/반전 결과일 것.","입력 단위를 유지할 것.","스무딩을 적용한 amount 변경이 클릭을 줄일 것."])
add("utility","offset","Offset","오프셋","제어 신호에 고정 값을 더한다.","움직임의 중심점을 바꿉니다.","Tone.Add / AudioWorklet add","M3",
    [cv()],[cv("out","OUT")],[num("value","오프셋",.5,-10000,10000,.01)],
    "out=in+value이다. 입력의 단위에 따라 value를 해석하며 자동으로 0…1에 제한하지 않는다.",
    "입력과 더하는 값의 단위가 일치해야 한다. 이조는 pitch 타입의 Transpose 모듈을 우선 사용한다.",
    ["상수·램프 입력의 출력이 이론식과 일치할 것.","음수와 1을 넘는 출력이 소실되지 않을 것.","파라미터 왕복에서 단위와 수치가 유지될 것."])
for id,name,ko,algorithm in [
    ("add","Add","덧셈","out=A+B이다. 두 입력의 단위가 같아야 하며 미연결 입력은 0이다."),
    ("multiply","Multiply","곱셈","out=A×B이다. v1은 B를 무차원 배율로 제한하며 A의 단위를 유지한다. 미연결 B는 기본 gain을 사용한다."),
]:
    params=[num("gain","미연결 B 값",1,-10,10,.01)] if id=="multiply" else []
    add("utility",id,name,ko,"두 연속 제어 신호를 수학적으로 결합한다.","여러 움직임을 합치거나 서로의 크기에 영향을 줍니다.","AudioWorklet · scalar arithmetic","M3",
        [cv("a","A"),cv("b","B")],[cv("out","OUT")],params,algorithm,
        "일반 오디오 합산은 Mixer, 진폭 곱셈은 VCA를 사용한다. 제어 연산기의 타입·단위 정책을 느슨한 전압 연결과 혼동하지 않는다.",
        ["양수·음수·0의 기준 벡터가 기대 수치와 일치할 것.","입력 비유한 값이 엔진 전체에 전파되지 않을 것.","작은 CV 값이 UI 반올림으로 소실되지 않을 것."])
add("utility","minmax","Min / Max","최솟값·최댓값","두 입력 중 더 작거나 큰 값을 선택한다.","두 움직임을 비교해 한쪽 경계를 따라갑니다.","AudioWorklet · min/max","M3",
    [cv("a","A"),cv("b","B")],[cv("min","MIN"),cv("max","MAX")],[],
    "매 샘플 min(A,B), max(A,B)를 두 포트에 출력한다. 같은 단위의 신호만 비교한다. 미연결 입력은 0이다.",
    "out이라는 단일 기본 포트가 없으므로 UI와 serializer가 명시 포트 ID를 사용해야 한다.",
    ["두 출력의 합이 A+B와 일치할 것.","A=B일 때 두 출력이 같을 것.","단위 불일치 연결을 차단하거나 어댑터를 요구할 것."])
add("utility","clamp","Clamp","범위 제한","제어값을 최소·최대 범위 안으로 제한한다.","노브가 지나치게 움직이지 않도록 경계를 둡니다.","AudioWorklet · clamp","M3",
    [cv()],[cv("out","OUT")],[num("min","최소",0,-10000,10000,.01),num("max","최대",1,-10000,10000,.01)],
    "out=min(max(in,min),max)이며 min≤max를 검증한다. 단위는 입력을 보존하고 bounds도 같은 단위를 사용한다.",
    "이 모듈은 오디오 피크 limiter를 대체하지 않는다. 신호를 잘라내므로 모듈레이션 곡선의 모양이 바뀐다.",
    ["경계 아래/내부/위 입력이 정확히 처리될 것.","min=max에서 상수 출력이 될 것.","역전 경계는 import 및 UI 모두에서 거부될 것."])
add("utility","map","Range Map","범위 매핑","입력 범위를 다른 단위·범위로 바꾼다.","0~1 움직임을 실제 음높이나 필터 주파수로 바꿉니다.","AudioWorklet · unit-aware range map","M3",
    [cv()],[cv("out","OUT")],[num("inMin","입력 최소",0,-10000,10000,.01),num("inMax","입력 최대",1,-10000,10000,.01),num("outMin","출력 최소",48,-10000,20000,.01),num("outMax","출력 최대",72,-10000,20000,.01),sel("curve","곡선","linear",["linear","exponential"]),sel("outputUnit","출력 단위","semitones",["normalized","Hz","semitones","seconds",("volts","V")])],
    "입력을 정규화 후 clamp하여 출력 범위로 사상한다. exponential은 양의 출력 경계만 허용한다. outputUnit=semitones이면 어댑터가 pitch 입력과 호환되도록 명시한다.",
    "input span=0을 금지한다. 출력 min>max는 반전 매핑으로 허용한다. 연결 타입 전환은 명시된 unit adapter를 통해 처리한다.",
    ["입력 양 끝점이 출력 양 끝점으로 정확히 매핑될 것.","0 폭 입력·부적합 지수 범위에서 오류를 표시할 것.","반전 매핑과 MIDI pitch 변환이 JSON에 보존될 것."])
add("utility","crossfade","Crossfade","크로스페이드","두 오디오 경로의 비율을 연속 조절한다.","두 음색 사이를 자연스럽게 이동합니다.","Tone.CrossFade","M2",
    [ain("a","A"),ain("b","B"),cv("mix","MIX")],[aout()],[num("mix","혼합 비율",.5,0,1,.01),sel("curve","혼합 법칙","equalPower",["equalPower","linear"])],
    "equalPower는 cos/sin 계열 gain, linear는 1−mix/mix gain을 사용한다. UI curve 지원 여부에 따라 Tone 래퍼 또는 Gain 조합으로 구현한다.",
    "동일 상관 신호는 equalPower 중앙에서 레벨이 올라갈 수 있다. 믹서가 이를 몰래 정규화하지 않는다.",
    ["mix=0/1에서 A/B만 출력할 것.","linear 중앙에서 동일 입력 레벨이 유지될 것.","equalPower가 비상관 입력의 에너지 균형 목표를 만족할 것."])
add("utility","switch","Signal Switch","신호 스위치","두 제어 입력 중 하나를 선택한다.","게이트로 서로 다른 움직임을 전환합니다.","AudioWorklet · control selector","M3",
    [cv("a","A"),cv("b","B"),gate("select","SELECT")],[cv("out","OUT")],[sel("default","기본 입력","a",["a","b"]),num("fade","전환 시간",.005,0,.1,.001,"s")],
    "select가 연결되어 있으면 low=A, high=B이다. 미연결이면 default를 사용한다. fade는 CV 전환의 램프 길이이며 0이면 즉시 전환한다.",
    "audio 신호를 교체하려면 Crossfade를 사용한다. gate 길이 보존이 필요한 경우 fade를 0으로 둔 별도 gate 라우팅을 선택한다.",
    ["미연결 select에서 default가 적용될 것.","select의 low/high와 A/B 매핑이 일치할 것.","fade 도중 재전환이 현재 출력에서 시작할 것."])

# OUTPUT · 9
add("output","vca","VCA","진폭 제어기","제어 신호로 오디오 크기를 바꾼다.","엔벌로프를 연결하면 소리의 시작과 끝이 생깁니다.","Tone.Gain / GainNode","M2",
    [ain(),cv("gain","GAIN")],[aout()],[num("gain","게인",.7,0,2,.01),num("smoothing","평활",.005,0,.1,.001,"s")],
    "gain 입력이 연결되면 effectiveGain=clamp(baseGain×CV,0,2)로 적용한다. 미연결 CV의 곱셈 항등값은 1이다. 오디오×gain 연산은 audio-rate이며 노브 변경만 smoothing한다. envelope 파형에 추가 smoothing을 무조건 중첩하지 않는다.",
    "VCA를 Ring Modulator와 구분하기 위해 v1 기본은 음수 gain을 허용하지 않는다. 다른 GainNode 경로의 연결 정책과 일관되게 만든다.",
    ["CV 미연결에서 gain=0이면 무음, gain=1이면 원본일 것.","baseGain=0.5, CV=0.4일 때 effectiveGain=0.2일 것.","CV 연결 시 기본 gain이 가산되거나 대체되지 않을 것."])
add("output","mixer","Mixer 4","4채널 믹서","네 개 오디오 입력을 레벨별로 합친다.","여러 소리 층을 하나로 모읍니다.","Tone.Gain buses / native AudioNode summing","M2",
    [ain(f"in{i}",f"IN {i}") for i in range(1,5)],[aout()],
    [num(f"level{i}",f"채널 {i}",.5,0,1.5,.01) for i in range(1,5)]+[num("master","마스터",.7,0,1,.01)],
    "out=master×Σ(level_i×in_i)이다. 각 입력은 mono/stereo를 받아 프로젝트의 stereo bus 규칙으로 확장하고 합한다. v1은 자동 정규화하지 않는다.",
    "동일 신호를 여러 입력에 연결하면 레벨이 합산된다. 헤드룸과 peak meter를 제공하며 limiter는 별도 모듈이다.",
    ["입력 4개에 동일 사인파를 넣었을 때 예측 합산 gain과 일치할 것.","미연결 채널이 0으로 처리될 것.","채널 레벨을 바꿔도 다른 채널의 상태를 재시작하지 않을 것."])
add("output","pan","Stereo Pan","스테레오 팬","소리를 좌우 사이에 배치한다.","소리가 어느 방향에서 들릴지 정합니다.","Tone.Panner / StereoPannerNode","M2",
    [ain(),cv("pan","PAN")],[aout()],[num("pan","팬",0,-1,1,.01)],
    "mono 입력에는 equal-power panning을 적용하고 stereo 입력은 네이티브 stereo panning 규칙을 사용한다. pan 범위는 −1…1이다.",
    "스테레오 폭을 줄이거나 넓히는 Width와 다르다. 입력 채널 구성이 바뀌면 공간 인식이 달라진다.",
    ["모노 입력에서 pan=−1/1은 좌/우에만 나타날 것.","중앙 팬의 gain 법칙을 측정할 것.","빠른 pan 변조에서 클릭이 없을 것."])
add("output","width","Stereo Width","스테레오 폭","Mid/Side 비율로 좌우 폭을 조절한다.","공간감을 좁히거나 넓히면서 중앙 소리를 유지합니다.","Tone.StereoWidener / explicit M/S matrix","M2",
    [ain(),cv("width","WIDTH")],[aout()],[num("width","폭",.65,0,1,.01)],
    "Tone의 width 범위와 center 의미를 버전 검증 후 어댑터에 고정한다. 직접 구현이면 M=(L+R)/2, S=(L−R)/2, L'=M+kS, R'=M−kS와 UI→k 맵을 명시한다.",
    "mono 입력에서 없던 공간 정보가 생긴다고 표현하지 않는다. 최대 폭의 mono compatibility를 측정한다.",
    ["width=0에서 좌우가 동일한 mono가 될 것.","동일 좌우 입력이 width 변경으로 불필요하게 이동하지 않을 것.","설정값에 따른 mono sum·상관도를 기록할 것."])
add("output","compressor","Compressor","컴프레서","큰 소리의 다이내믹을 줄인다.","소리 층이 겹칠 때 레벨 변화를 정돈합니다.","Tone.Compressor / DynamicsCompressorNode","M2",
    [ain()],[aout()],[num("threshold","임계값",-18,-60,0,.1,"dB"),num("ratio","압축비",3,1,20,.1),num("attack","어택",.01,.001,1,.001,"s","log"),num("release","릴리스",.25,.005,2,.005,"s","log"),num("knee","니",12,0,40,.1,"dB")],
    "native compressor를 래핑하고 입력/출력 및 reduction 계측을 제공한다. 내장 파라미터의 automation rate를 확인해 지원 범위만 노출한다.",
    "v1은 sidechain 입력이 없다. future ducking을 가짜 external sidechain 기능으로 표기하지 않는다.",
    ["정적 입력 레벨 sweep에서 threshold/ratio의 예상 변화가 나타날 것.","attack/release 단위가 초로 올바르게 매핑될 것.","변경 가능한 파라미터와 k-rate 제한을 문서화할 것."])
add("output","limiter","Limiter","리미터","출력의 큰 피크를 억제한다.","억제 기준과 릴리스로 피크의 크기와 회복 시간을 조절합니다.","Web Audio DynamicsCompressorNode; measured peak/true-peak policy","M2",
    [ain()],[aout()],[num("threshold","억제 기준",-1,-12,0,.1,"dB"),num("release","릴리스",.1,.01,1,.01,"s")],
    "고정 20:1 비율과 1ms 어택의 네이티브 다이내믹스가 신호를 압축한다. threshold와 release는 브라우저 오디오 파라미터에 반영한다.",
    "억제 기준은 압축이 시작되는 레벨이다. 샘플 피크와 보간 true peak는 시험에서 따로 기록한다. 마스터의 비유한 값 차단·panic mute와 역할을 분리한다.",
    ["임펄스·사각파·서브베이스로 실제 sample/true peak를 측정할 것.","threshold 변경 후 출력 gain이 예상 범위로 회복할 것.","UI release가 동작하지 않는 장식 파라미터로 남지 않을 것."],"중간")
add("output","output","Master Output","마스터 출력","최종 오디오 버스와 렌더 대상을 정의한다.","이 블록까지 연결된 소리가 최종 결과가 됩니다.","Tone.Destination + master safety bus","M2",
    [ain()],[],[num("volume","마스터 레벨",-6,-60,0,.1,"dB"),boolean("muted","음소거",False)],
    "패치당 활성 출력은 하나다. 클릭 이후 AudioContext를 시작하고 gain ramp·DC/비유한 값 대응·출력 meter를 거쳐 destination 또는 recorder로 전달한다. 렌더 시 speaker destination 대신 OfflineContext destination을 쓴다.",
    "프로토타입은 오디오 엔진이 연결되지 않으며 움직이는 가짜 meter를 표시하지 않는다. M2에서 실제 오디오를 연결할 때 status를 전환한다.",
    ["사용자 gesture 이전 자동 소리 재생이 발생하지 않을 것.","panic mute가 모든 활성 voice와 tail에 적용될 것.","출력 누락·중복은 패치 validation에서 명확히 보고할 것."])
add("output","scope","Oscilloscope","오실로스코프","연결된 오디오 또는 CV 파형을 관찰한다.","소리가 어떤 모양인지 눈으로 확인합니다.","AnalyserNode / AudioWorklet decimated telemetry","M2",
    [ain()],[],[num("window","시간 창",.04,.001,1,.001,"s","log"),num("gain","표시 배율",1,.1,10,.1),sel("channel","채널","left",["left","right","mono"])],
    "audio 포트가 기본이고 CV 검사에는 명시적 probe adapter를 사용한다. DSP에서는 작은 일정 크기의 snapshot만 전송하고 UI는 별도 프레임 속도로 그린다. 관측기는 audio graph를 변경하지 않는다.",
    "프로토타입은 실제 데이터가 없으므로 empty state 또는 '예시 파형'만 사용한다. canvas 그림을 실제 계측값처럼 표기하지 않는다.",
    ["알려진 사인파의 주기/진폭 표시가 입력과 일치할 것.","스코프를 여러 개 열어도 오디오 출력이 달라지지 않을 것.","탭 비활성화 시 UI 그리기만 줄이고 DSP 상태를 흔들지 않을 것."],"중간")
add("output","spectrum","Spectrum","스펙트럼 분석기","오디오의 주파수별 크기를 보여준다.","저음·중음·고음이 얼마나 포함되는지 확인합니다.","Tone.FFT / AnalyserNode","M2",
    [ain()],[],[sel("fftSize","FFT 크기","2048",["1024","2048","4096","8192"]),num("smoothing","표시 평활",.8,0,.99,.01),num("floor","표시 하한",-90,-120,-30,1,"dB")],
    "실제 sampleRate로 bin 주파수를 계산하고 로그 주파수 축에 표시한다. 입력 채널의 downmix 정책을 명시하고 dBFS amplitude 기준과 window 보정을 정의한다.",
    "FFT 크기는 주파수 해상도와 시간 관측 길이의 tradeoff다. 스펙트럼 표시를 실시간 정밀 loudness 측정기로 소개하지 않는다.",
    ["440 Hz와 1 kHz 사인파의 peak bin이 해상도 이내에 위치할 것.","sampleRate 변경 후 축이 올바르게 갱신될 것.","무음에서 -Infinity를 UI 오류 없이 표시할 것."],"중간")


def enrich_signal_contract():
    """Declare how signal ports affect parameters, without relying on library defaults."""
    bindings = {
        "osc-pulse": {"width": ("width", "absolute")},
        "osc-wavetable": {"position": ("position", "absolute")},
        "osc-fm": {"index": ("modulationIndex", "absolute")},
        "filter-lowpass": {"cutoff": ("frequency", "absolute"), "resonance": ("q", "absolute")},
        "filter-highpass": {"cutoff": ("frequency", "absolute"), "resonance": ("q", "absolute")},
        "filter-bandpass": {"cutoff": ("frequency", "absolute"), "resonance": ("q", "absolute")},
        "filter-notch": {"cutoff": ("frequency", "absolute"), "resonance": ("q", "absolute")},
        "filter-ladder": {"cutoff": ("frequency", "absolute"), "resonance": ("resonance", "absolute")},
        "filter-comb": {"feedback": ("feedback", "absolute")},
        "macro": {"in": ("value", "offset")},
        "chance": {"probability": ("probability", "absolute")},
        "bernoulli": {"probability": ("probability", "absolute")},
        "transpose": {"mod": ("semitones", "offset")},
        "delay": {"time": ("time", "absolute"), "feedback": ("feedback", "absolute")},
        "delay-pingpong": {"time": ("time", "absolute"), "feedback": ("feedback", "absolute")},
        "delay-mod": {"time": ("time", "absolute"), "depth": ("depth", "absolute")},
        "allpass": {"time": ("time", "absolute"), "coefficient": ("coefficient", "absolute")},
        "reverb-shimmer": {"feedback": ("feedback", "absolute")},
        "distortion": {"drive": ("drive", "absolute")},
        "wavefolder": {"fold": ("fold", "absolute")},
        "pitch-shift": {"shift": ("shift", "absolute")},
        "granular": {"position": ("position", "absolute")},
        "crossfade": {"mix": ("mix", "absolute")},
        "vca": {"gain": ("gain", "multiply")},
        "pan": {"pan": ("pan", "absolute")},
        "width": {"width": ("width", "absolute")},
    }
    safe_zero_one = {"env-ad", "env-adsr", "env-multi", "env-follower", "macro", "random-walk"}
    for m in MODULES:
        for p in m['inputs']:
            p['parameter'] = None
            p['mode'] = 'signal'
            if p['id'] in bindings.get(m['id'], {}):
                p['parameter'],p['mode'] = bindings[m['id']][p['id']]
            if m['id'].startswith('osc-') and p['id']=='pitch' or m['id']=='filter-comb' and p['id']=='pitch':
                p.update(parameter='frequency',mode='absolute',transform='midi-to-hz')
            if m['id'].startswith('osc-') and p['id']=='detune':
                p.update(parameter='frequency',mode='offset',transform='cents-detune',applicationUnit='cents',defaultOffset=0,
                         applicationOrder='after-pitch-frequency',formula='fEffective = fPitch * 2 ** (cents / 1200)')
            if m['id']=='sampler' and p['id']=='pitch':
                p.update(parameter='rate',mode='multiply',transform='relative-midi-to-ratio',
                         formula='rateEffective = baseRate * 2 ** ((pitch - state.rootNote) / 12)')
        for p in m['outputs']:
            if p['type'] in ('gate','clock') or m['id'] in safe_zero_one or m['id']=='note-input' and p['id']=='velocity':
                p['range'] = dict(min=0,max=1,basis='guaranteed')
            elif m['id'] in ('lfo','lfo-quadrature'):
                p['range'] = dict(min=-2,max=2,basis='parameter-envelope',
                                  minExpression='offset - depth',maxExpression='offset + depth')
            elif m['id']=='random':
                p['range'] = dict(min=-1,max=1,basis='parameter-envelope',minParameter='min',maxParameter='max')
            if m['id'] in ('constant','map'):
                p['unitFromParameter'] = 'unit' if m['id']=='constant' else 'outputUnit'
                p['unitMapping'] = {'normalized':'normalized','Hz':'hz','semitones':'midi','seconds':'seconds','volts':'volts'}
                p['unitResolution'] = 'Resolve instance parameter before edge validation; do not use static unit as the final unit.'
        if m['id']=='vca':
            m['notes'] += ' gain CV는 baseGain의 곱셈 배율이다. macro가 baseGain을 바꾸면 엔벌로프 연결 상태에서도 음량 변화가 반영된다.'


def validate():
    assert len(MODULES)==72, len(MODULES)
    assert len({m['id'] for m in MODULES})==72
    counts=Counter(m['category'] for m in MODULES)
    assert counts=={k:v[2] for k,v in CATEGORIES.items()}, counts
    for m in MODULES:
        for kind in ["inputs","outputs","parameters"]:
            assert len({p['id'] for p in m[kind]})==len(m[kind]), (m['id'],kind)
        assert len(m['acceptance'])>=3, m['id']
        parameter_ids={p['id'] for p in m['parameters']}
        for p in m['inputs']:
            assert p['mode'] in ('absolute','offset','multiply','signal')
            assert p['parameter'] is None or p['parameter'] in parameter_ids,(m['id'],p)
        for p in m['parameters']:
            if p['type']=='number':
                assert p['min']<=p['default']<=p['max'],(m['id'],p)
                assert p['step']>0
            elif p['type']=='select':
                assert p['default'] in [v['value'] for v in p['options']]


def cell(value):
    return str(value).replace('|',' / ').replace('\n',' ')


def write_docs():
    index = ["# 72개 모듈 카탈로그", "", "> 이 문서는 모듈의 설계 기준을 담고 있다. 실제 실행·음향 검증은 [M7 모듈 수락표](module-implementation-matrix.md)에서 확인한다.", "", "등록 메타데이터의 원본은 `tools/generate_catalog.py`, 생성 결과는 `data/modules.json`과 `js/modules-data.js`다. 수정 후 생성기를 실행하여 JSON·UI·문서를 함께 갱신한다.", "", "## 범위와 분류", "", "| 분류 | 수 | 상세 문서 |", "|---|---:|---|"]
    for cat,(title,prefix,count) in CATEGORIES.items():
        index.append(f"| {title} | {count} | [{title}](modules/{cat}.md) |")
    index += ["| **합계** | **72** | 기능 단위의 고유 ID 72개 |", "", "서로 다른 파형을 제공하는 VCO 4종은 초보자의 발견성과 학습을 위해 별도 모듈로 센다. 같은 모듈을 여러 번 배치해도 카탈로그 개수는 늘지 않는다. 파생 프리셋·매크로 노브·패치 인스턴스는 모듈 수에 추가하지 않는다.", "", "## 공통 신호 계약", "", "| 항목 | v1 정의 |", "|---|---|", "| audio | 부동소수점 PCM, 권장 기준 −1…1, 내부 합산은 이를 넘을 수 있음. 모노/스테레오 명시 |", "| cv | 기본은 정규화 제어값. Hz·초·반음 등을 쓰는 포트에는 unit을 명시 |", "| pitch | 실수 MIDI 반음. 69=440 Hz, f=440×2^((p−69)/12). Bitwig의 0.1/옥타브를 사용하지 않음 |", "| gate | 0/1 연속 신호. 기본 high 판단 ≥0.5, 상승 에지 0→1 감지 |", "| clock | 반복되는 0/1 펄스. gate 목적지에는 명시된 clock→gate 호환 연결 허용 |", "| 제어 채널 | 기본 1채널. stereo CV는 v1 범위 밖이며 명시적인 두 경로로 구성 |", "| 오디오 채널 | 소스는 1 또는 2채널, 후단은 기본 stereo. mono→stereo 복제, stereo→mono는 목적지 규칙 명시 |", "| AudioParam 연결 | 네이티브 입력의 downmix/base-value 합산과 별개로 목적지 inputs[].mode(absolute/offset/multiply/signal)를 어댑터에서 구현 |", "| 미연결 입력 | audio=0, control은 모듈 기본값, gate/clock=low. Multiply의 미연결 B=기본 gain 등 예외는 개별 명세 |", "| 시간 | 초 단위가 기본. Chorus.delayTime만 ms로 명시. BPM·MIDI 반음·Hz 혼동 금지 |", "| 범위 변경 | min/max는 초기 UI 허용 범위. sampleRate, 상호 제약, 안정 범위는 runtime 검증이 추가로 필요 |", "", "### 타입 간 연결", "", "UI 선과 오디오 선을 동일시하지 않는다. 연결마다 `{id,from:{node,port},to:{node,port},kind,adapter?,mapping?}`를 저장하고 목적지 type/unit을 검증한다. 예를 들어 LFO의 0…1을 cutoff 200…2000 Hz로 보내려면 연결의 범위 매핑이 필요하다. pitch→Hz는 목적지 pitch 입력의 변환 계약을 따르고, normalized→pitch와 clock→gate는 연결에 명시된 어댑터로 처리한다. native AudioParam은 stereo CV를 자동 보존하지 않는다.", "", "`rate: audio`는 예정된 DSP 신호의 처리 계약이다. 현재 정적 프로토타입이 audio-rate 계산을 한다는 뜻이 아니다. 이벤트 기반 Tone.Transport와 케이블로 흐르는 clock/gate 신호 사이에는 스케줄러·worklet 어댑터가 필요하다.", "", "### CV 적용 모드", "", "목적지 입력의 `parameter`는 적용 대상이며 `mode`는 연산 규칙이다. `absolute`: 연결된 CV가 기본값을 대체, `offset`: 같은 단위로 변환한 CV를 기본값에 더함, `multiply`: 기본값×CV, `signal`: 일반 신호/논리 입력으로 전달. 각 모드는 목적지 입력에 저장되며 케이블 색상이나 Tone 기본 동작으로 추측하지 않는다. 미연결 시 absolute/offset/multiply 모두 원래 기본 파라미터로 되돌아간다. 제한(clamp)은 목적지의 범위 계약에 따른다.", "", "| 입력 | 대상 | 규칙 |", "|---|---|---|", "| filter.cutoff | frequency | absolute: Hz CV가 기본 cutoff를 대체 |", "| osc.pitch | frequency | absolute: MIDI 반음을 Hz로 변환하여 대체 |", "| osc.detune | frequency | offset: 0 cents 기준 detune를 더한 뒤 f×2^(cents/1200), pitch 변환 뒤 적용 |", "| vca.gain | gain | multiply: baseGain×CV; CV 미연결의 항등 배율은 1 |", "| chance/bernoulli.probability | probability | absolute: CV가 확률을 대체하고 0…1 clamp |", "| macro.in | value | offset: 기본 매크로 값에 CV를 더해 0…1 clamp |", "| transpose.mod | semitones | offset: 기본 이조량에 반음 CV를 더함 |", "", "연결된 absolute 대상의 기본 노브는 케이블 연결 동안 유효값을 직접 바꾸지 않는다. 프리셋 매크로가 연결된 cutoff를 움직여야 한다면 cutoff 기본값 대신 상류 LFO의 offset/depth 또는 연결 어댑터 범위를 목표로 지정한다.", "", "### 출력 범위와 파생 단위", "", "`outputs[].range`는 값이 증명 가능한 경우에만 제공한다. `basis=guaranteed`는 고정 범위다. `basis=parameter-envelope`는 카탈로그 전체 허용 파라미터에서의 최외곽이며 실제 노드의 정상 범위로 자동 사용하지 않는다. LFO는 실제로 offset−depth…offset+depth이고 허용 파라미터 전체 외곽은 −2…2다. 범위 매핑은 프리셋/연결에 명시한 inMin/inMax를 우선한다. audio 출력이나 일반 CV에 무조건 −1…1을 가정하지 않는다.", "", "Constant.out의 유효 단위는 params.unit, Map.out은 params.outputUnit에서 `unitMapping`으로 해석한다. 예: outputUnit=semitones이면 실제 단위는 midi이고 기본 descriptor.unit=normalized는 최종 단위가 아니다. compiler/validator는 인스턴스 기본값까지 병합한 뒤 파생 단위를 먼저 해결한다. 단위 변경 시 모든 기존 연결을 재검증한다. Map으로 이미 반음 범위에 사상한 다음 Quantizer에 연결할 때는 cv→pitch identity 태그 변환만 사용하여 두 번 스케일하지 않는다.", "", "### 파라미터와 확장 데이터", "", "`parameters`는 일반 노브·선택·토글 UI에 표시할 수 있는 값이다. `steps`, `shape`, `notes`, `assetRef`, `rootNote`는 모듈 인스턴스의 `state` 객체에 저장한다. 매크로 target은 패치의 `macros` 필드에 저장한다. 이를 문자열 노브나 임의 수치로 위장하지 않는다. 아직 UI가 없는 확장 데이터는 프리셋의 선언된 값과 schema validation으로 유지한다.", "", "### 생명주기", "", "모든 실제 모듈은 create → prepare → connect → start → update → disconnect → stop → dispose를 가진다. prepare는 샘플 decode·IR 준비 등 비동기 작업을 포함한다. audio thread에서는 객체/배열 할당, 네트워크 호출, 무한 loop를 금지한다. 프리셋 전환은 그래프 검증과 준비를 마친 후 짧은 gain ramp로 교체하고 기존 tail 정책을 적용한다.", "", "## 전체 등록표", "", "| 코드 | ID | 모듈 | 구현 대상 | 마일스톤 |", "|---|---|---|---|---|"]
    for m in MODULES:
        index.append(f"| {m['code']} | `{m['id']}` | {m['name']} / {m['nameKo']} | {cell(m['engine'])} | {m['milestone']} |")
    index += ["", "## 완료 판정", "", "카탈로그 등록만으로 완료되지 않는다. 각 모듈은 (1) API/파라미터 어댑터, (2) 오디오 또는 제어 처리, (3) 직렬화와 자원 해제, (4) 개별 수용 시험, (5) 최소 한 개 smoke patch를 통과한 뒤에만 `implemented` 상태가 된다. 최종 72개 완료는 M7 통합 검사에서 확인한다.", "", "선택적 AudioWorklet 구현은 같은 island 안에서 순환 피드백을 처리한다. 서로 다른 AudioNode 사이 순환 연결의 block delay와 worklet 내부 샘플 피드백을 구별한다. 전체 그래프의 4× oversampling을 v1 기본 기능으로 약속하지 않는다.", "", "## 기술 근거", "", "- [Tone.js 공식 소개와 연결·Signal·Transport](https://tonejs.github.io/)", "- [Tone.js API](https://tonejs.github.io/docs/latest/index.html)", "- [MDN AudioNode.connect](https://developer.mozilla.org/en-US/docs/Web/API/AudioNode/connect)", "- [MDN AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Using_AudioWorklet)", "- [Web Audio API 표준](https://www.w3.org/TR/webaudio/)", "", "라이브러리 버전에 따라 API의 파라미터명·단위·지원 범위가 달라질 수 있다. 실제 구현 시작 때 패키지를 고정하고 위 설계 파라미터와 API 사이 어댑터를 검증한다. 특정 버전을 '최신'이라고 가정하지 않는다.", ""]
    (ROOT/'docs/03-module-catalog.md').write_text('\n'.join(index),encoding='utf-8',newline='\n')
    for cat,(title,prefix,count) in CATEGORIES.items():
        lines=[f"# {title} · {count}개 모듈", "", "[전체 카탈로그](../03-module-catalog.md)", "", "> 아래는 개발 예정인 DSP·신호·검증 계약이다. 현재 제공되는 프로토타입의 구현 상태는 UI와 패치 데이터 수준이다.", ""]
        for m in [x for x in MODULES if x['category']==cat]:
            lines += [f"## {m['code']} · {m['name']} / {m['nameKo']}", "", f"**ID:** `{m['id']}` · **예정 단계:** {m['milestone']} · **예상 비용:** {m['cost']} · **상태:** specified", "", m['description'], "", f"초보자 설명: {m['beginner']}", "", f"**구현 방식:** {m['engine']}", "", "### 포트", "", "| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |", "|---|---|---|---|---|---|---:|---|"]
            for direction,key in [("입력","inputs"),("출력","outputs")]:
                for p in m[key]:
                    lines.append(f"| {direction} | `{p['id']}` | {cell(p['label'])} | {p['type']} | {cell(p['unit'])} | {p['rate']} | {p['channels']} | {cell(str(p.get('parameter') or '—'))} / {p.get('mode','output')} |")
            for signal in m['inputs']:
                if signal.get('transform'):
                    lines.append(f"\n`{signal['id']}` 변환: `{signal['transform']}`. {signal.get('formula','MIDI 69=440 Hz로 변환한다.')} 최종 적용 모드: `{signal['mode']}`.")
            for signal in m['outputs']:
                if signal.get('range'):
                    r=signal['range']
                    lines.append(f"\n`{signal['id']}` 출력 외곽: {r['min']}…{r['max']} ({r['basis']})."+(f" 실제 범위: {r['minExpression']}…{r['maxExpression']}." if 'minExpression' in r else ''))
                if signal.get('unitFromParameter'):
                    lines.append(f"\n`{signal['id']}` 유효 단위는 `params.{signal['unitFromParameter']}`에서 파생한다. 변환표: `{signal['unitMapping']}`. 연결 검증 전에 적용한다.")
            if not m['inputs']:
                lines.append("\n입력 포트 없음. 사용자 파라미터 또는 자체 발생 상태로 작동한다.")
            if not m['outputs']:
                lines.append("\n출력 포트 없음. 오디오 목적지 또는 관측 종단이다.")
            lines += ["", "### 파라미터", "", "| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |", "|---|---|---|---|---|---|---|"]
            for p in m['parameters']:
                rang = ' / '.join(f"{v['value']} ({v['label']})" for v in p['options']) if p['type']=='select' else ("false / true" if p['type']=='boolean' else f"{p['min']}…{p['max']} · step {p['step']}")
                lines.append(f"| `{p['id']}` | {p['label']} | `{p['default']}` | {rang} | {p['unit'] or '—'} | {p['scale']} | {'허용' if p['modulatable'] else '구조/설정'} |")
            if not m['parameters']:
                lines.append("| — | 별도 노브 없음 | — | — | — | — | — |")
            lines += ["", "### 알고리즘 / 동작", "", m['algorithm'], "", "### 구현 주의점", "", m['notes'], "", "### 수용 시험", ""]
            lines += [f"- [ ] {a}" for a in m['acceptance']]
            lines += ["- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.", "", "---", ""]
        (ROOT/f'docs/modules/{cat}.md').write_text('\n'.join(lines),encoding='utf-8',newline='\n')


def main():
    enrich_signal_contract()
    validate()
    for folder in ['data','js','docs/modules']:
        (ROOT/folder).mkdir(parents=True,exist_ok=True)
    raw=json.dumps(MODULES,ensure_ascii=False,indent=2)
    (ROOT/'data/modules.json').write_text(raw+'\n',encoding='utf-8',newline='\n')
    (ROOT/'js/modules-data.js').write_text('// Generated by tools/generate_catalog.py. Design metadata only; no audio DSP.\nwindow.FORMANT_MODULES = '+raw+';\n',encoding='utf-8',newline='\n')
    write_docs()
    print(json.dumps(dict(modules=len(MODULES),categories=dict(Counter(m['category'] for m in MODULES)),parameters=sum(len(m['parameters']) for m in MODULES),inputs=sum(len(m['inputs']) for m in MODULES),outputs=sum(len(m['outputs']) for m in MODULES)),ensure_ascii=False))


if __name__=='__main__':
    main()
