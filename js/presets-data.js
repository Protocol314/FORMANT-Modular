/* Generated design presets; no audio buffers included. */
window.FORMANT_PRESETS = [
  {
    "id": "quiet-architecture",
    "name": "Quiet Architecture",
    "subtitle": "낮은 울림과 천천히 빛나는 건반",
    "genre": "ambient",
    "genreLabel": "엠비언트",
    "description": "낮은 음이 천천히 움직이고, 부드러운 삼각파 위로 건반 같은 FM 음과 잔향이 번집니다.",
    "tags": [
      "soft",
      "slow",
      "resonant"
    ],
    "difficulty": "beginner",
    "bpm": 60,
    "key": "C major",
    "seed": 281126,
    "color": "#adc59d",
    "art": "atmos",
    "estimatedDuration": "120초 설계",
    "guide": [
      "낮은 음의 구절과 위쪽 건반 음이 어떻게 겹치는지 여러 마디 들어보세요.",
      "밝기를 조절하면 기본 음색과 건반 타격 직후의 배음이 함께 바뀝니다.",
      "공간을 조절하며 건반 음이 사라지고 잔향이 남는 길이를 들어보세요.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 21,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-quiet-architecture",
      "name": "Quiet Architecture",
      "presetId": "quiet-architecture",
      "bpm": 60,
      "key": "C major",
      "seed": 281126,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-triangle",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 130.8127826502993,
            "volume": -21,
            "phase": 0
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 1660,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 0
          }
        },
        {
          "id": "n05",
          "moduleId": "env-adsr",
          "x": 290,
          "y": 1660,
          "params": {
            "attack": 0.65,
            "decay": 1.2,
            "sustain": 0.34,
            "release": 3.6
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 1660,
          "params": {
            "bpm": 60,
            "division": 1,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "clock-divider",
          "x": 790,
          "y": 1660,
          "params": {
            "division": 4,
            "offset": 0,
            "width": 0.04
          }
        },
        {
          "id": "n08",
          "moduleId": "seq-step",
          "x": 40,
          "y": 2065,
          "params": {
            "length": 12,
            "gateLength": 0.57,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 48,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 55,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 48,
                "enabled": false,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 60,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 52,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 48,
                "enabled": false,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 57,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 62,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 48,
                "enabled": false,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 55,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 64,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 48,
                "enabled": false,
                "velocity": 0.75,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n09",
          "moduleId": "transpose",
          "x": 290,
          "y": 2065,
          "params": {
            "semitones": 0,
            "octaves": 1
          }
        },
        {
          "id": "n10",
          "moduleId": "osc-fm",
          "x": 790,
          "y": 40,
          "params": {
            "frequency": 261.6255653005986,
            "harmonicity": 2.01,
            "modulationIndex": 0,
            "volume": -24
          }
        },
        {
          "id": "n11",
          "moduleId": "env-ad",
          "x": 540,
          "y": 2065,
          "params": {
            "attack": 0.016,
            "decay": 2.8,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n12",
          "moduleId": "env-ad",
          "x": 790,
          "y": 2065,
          "params": {
            "attack": 0.008,
            "decay": 0.31,
            "peak": 0.64,
            "curve": "exponential"
          }
        },
        {
          "id": "n13",
          "moduleId": "vca",
          "x": 40,
          "y": 445,
          "params": {
            "gain": 0.88,
            "smoothing": 0.005
          }
        },
        {
          "id": "n14",
          "moduleId": "filter-comb",
          "x": 290,
          "y": 445,
          "params": {
            "frequency": 261.6255653005986,
            "feedback": 0.72,
            "damping": 0.52,
            "wet": 0.18
          }
        },
        {
          "id": "n15",
          "moduleId": "pan",
          "x": 540,
          "y": 445,
          "params": {
            "pan": 0.16
          }
        },
        {
          "id": "n16",
          "moduleId": "seq-step",
          "x": 40,
          "y": 2470,
          "params": {
            "length": 12,
            "gateLength": 0.45,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 36,
                "enabled": true,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 36,
                "enabled": false,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 43,
                "enabled": true,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 36,
                "enabled": false,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 40,
                "enabled": true,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 36,
                "enabled": false,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 45,
                "enabled": true,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 36,
                "enabled": false,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 41,
                "enabled": true,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 36,
                "enabled": false,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 43,
                "enabled": true,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 36,
                "enabled": false,
                "velocity": 0.7,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n17",
          "moduleId": "osc-triangle",
          "x": 790,
          "y": 445,
          "params": {
            "frequency": 65.40639132514966,
            "volume": -26,
            "phase": 0
          }
        },
        {
          "id": "n18",
          "moduleId": "env-ad",
          "x": 290,
          "y": 2470,
          "params": {
            "attack": 0.18,
            "decay": 4.2,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n19",
          "moduleId": "vca",
          "x": 40,
          "y": 850,
          "params": {
            "gain": 0.82,
            "smoothing": 0.005
          }
        },
        {
          "id": "n20",
          "moduleId": "mixer",
          "x": 290,
          "y": 850,
          "params": {
            "level1": 0.92,
            "level2": 0.65,
            "level3": 0.6,
            "level4": 0,
            "master": 0.94
          }
        },
        {
          "id": "n21",
          "moduleId": "reverb",
          "x": 540,
          "y": 850,
          "params": {
            "decay": 8.4,
            "preDelay": 0.044,
            "wet": 0.46
          }
        },
        {
          "id": "n22",
          "moduleId": "limiter",
          "x": 790,
          "y": 850,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n23",
          "moduleId": "output",
          "x": 40,
          "y": 1255,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c07",
          "from": {
            "node": "n08",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c09",
          "from": {
            "node": "n08",
            "port": "pitch"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "pitch"
        },
        {
          "id": "c10",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c11",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n14",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c12",
          "from": {
            "node": "n08",
            "port": "gate"
          },
          "to": {
            "node": "n11",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c13",
          "from": {
            "node": "n08",
            "port": "gate"
          },
          "to": {
            "node": "n12",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c14",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "index"
          },
          "kind": "cv"
        },
        {
          "id": "c15",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c16",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c17",
          "from": {
            "node": "n13",
            "port": "out"
          },
          "to": {
            "node": "n14",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c18",
          "from": {
            "node": "n14",
            "port": "out"
          },
          "to": {
            "node": "n15",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c19",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n16",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c20",
          "from": {
            "node": "n16",
            "port": "pitch"
          },
          "to": {
            "node": "n17",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c21",
          "from": {
            "node": "n16",
            "port": "gate"
          },
          "to": {
            "node": "n18",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c22",
          "from": {
            "node": "n18",
            "port": "out"
          },
          "to": {
            "node": "n19",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c23",
          "from": {
            "node": "n17",
            "port": "out"
          },
          "to": {
            "node": "n19",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c24",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n20",
            "port": "in1"
          },
          "kind": "audio"
        },
        {
          "id": "c25",
          "from": {
            "node": "n15",
            "port": "out"
          },
          "to": {
            "node": "n20",
            "port": "in2"
          },
          "kind": "audio"
        },
        {
          "id": "c26",
          "from": {
            "node": "n19",
            "port": "out"
          },
          "to": {
            "node": "n20",
            "port": "in3"
          },
          "kind": "audio"
        },
        {
          "id": "c27",
          "from": {
            "node": "n20",
            "port": "out"
          },
          "to": {
            "node": "n21",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c28",
          "from": {
            "node": "n21",
            "port": "out"
          },
          "to": {
            "node": "n22",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c29",
          "from": {
            "node": "n22",
            "port": "out"
          },
          "to": {
            "node": "n23",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            },
            {
              "node": "n12",
              "param": "peak",
              "min": 0.2,
              "max": 1,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n21",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n23",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "atmos",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "soft-horizon",
    "name": "Soft Horizon",
    "subtitle": "수평선 너머의 패드",
    "genre": "ambient",
    "genreLabel": "엠비언트",
    "description": "웨이브테이블을 얇게 펼치고 코러스로 온기를 더하는 패드입니다.",
    "tags": [
      "warm",
      "wide",
      "evolving"
    ],
    "difficulty": "beginner",
    "bpm": 54,
    "key": "F major",
    "seed": 289045,
    "color": "#a3bda8",
    "art": "atmos",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 23,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-soft-horizon",
      "name": "Soft Horizon",
      "presetId": "soft-horizon",
      "bpm": 54,
      "key": "F major",
      "seed": 289045,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-wavetable",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 174.61411571650194,
            "position": 0.3,
            "volume": -21,
            "bank": "harmonic"
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 23
          }
        },
        {
          "id": "n05",
          "moduleId": "env-adsr",
          "x": 290,
          "y": 850,
          "params": {
            "attack": 2.8,
            "decay": 1.5,
            "sustain": 0.6,
            "release": 7
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 850,
          "params": {
            "bpm": 54,
            "division": 1,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "clock-divider",
          "x": 790,
          "y": 850,
          "params": {
            "division": 8,
            "offset": 0,
            "width": 0.04
          }
        },
        {
          "id": "n08",
          "moduleId": "seq-step",
          "x": 40,
          "y": 1255,
          "params": {
            "length": 4,
            "gateLength": 0.8,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 53,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 60,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 67,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 62,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n09",
          "moduleId": "chorus",
          "x": 790,
          "y": 40,
          "params": {
            "rate": 0.7,
            "depth": 0.5,
            "delayTime": 3.5,
            "wet": 0.35
          }
        },
        {
          "id": "n10",
          "moduleId": "reverb",
          "x": 40,
          "y": 445,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n11",
          "moduleId": "limiter",
          "x": 290,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n12",
          "moduleId": "output",
          "x": 540,
          "y": 445,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c07",
          "from": {
            "node": "n08",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c09",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c10",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c11",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c12",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n10",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n12",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "atmos",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "glass-garden",
    "name": "Glass Garden",
    "subtitle": "작은 유리 정원",
    "genre": "ambient",
    "genreLabel": "엠비언트",
    "description": "FM의 맑은 배음이 느린 멜로디와 투명한 딜레이를 만납니다.",
    "tags": [
      "glass",
      "bells",
      "delay"
    ],
    "difficulty": "intermediate",
    "bpm": 66,
    "key": "D major pentatonic",
    "seed": 296964,
    "color": "#95bbae",
    "art": "atmos",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 19,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-glass-garden",
      "name": "Glass Garden",
      "presetId": "glass-garden",
      "bpm": 66,
      "key": "D major pentatonic",
      "seed": 296964,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-fm",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 146.8323839587038,
            "harmonicity": 2.01,
            "modulationIndex": 1.4,
            "volume": -21
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 46
          }
        },
        {
          "id": "n05",
          "moduleId": "env-adsr",
          "x": 290,
          "y": 850,
          "params": {
            "attack": 2.8,
            "decay": 1.5,
            "sustain": 0.6,
            "release": 7
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 850,
          "params": {
            "bpm": 66,
            "division": 1,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "clock-divider",
          "x": 790,
          "y": 850,
          "params": {
            "division": 8,
            "offset": 0,
            "width": 0.04
          }
        },
        {
          "id": "n08",
          "moduleId": "seq-step",
          "x": 40,
          "y": 1255,
          "params": {
            "length": 4,
            "gateLength": 0.8,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 50,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 57,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 62,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 66,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n09",
          "moduleId": "delay-pingpong",
          "x": 790,
          "y": 40,
          "params": {
            "time": 0.375,
            "feedback": 0.4,
            "wet": 0.4
          }
        },
        {
          "id": "n10",
          "moduleId": "reverb",
          "x": 40,
          "y": 445,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n11",
          "moduleId": "limiter",
          "x": 290,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n12",
          "moduleId": "output",
          "x": 540,
          "y": 445,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c07",
          "from": {
            "node": "n08",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c09",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c10",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c11",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c12",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n10",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n12",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "atmos",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "below-the-surface",
    "name": "Below the Surface",
    "subtitle": "수면 아래의 울림",
    "genre": "dark-ambient",
    "genreLabel": "다크 엠비언트",
    "description": "낮은 지속음과 어두운 필터 움직임으로 깊이를 만듭니다.",
    "tags": [
      "dark",
      "low",
      "drone"
    ],
    "difficulty": "beginner",
    "bpm": 48,
    "key": "C minor",
    "seed": 304883,
    "color": "#89939c",
    "art": "drone",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "세 음원의 상대 레벨과 음정 차이로 지속음의 두께를 설계합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 29,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-below-the-surface",
      "name": "Below the Surface",
      "presetId": "below-the-surface",
      "bpm": 48,
      "key": "C minor",
      "seed": 304883,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-saw",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 65.40639132514966,
            "volume": -21,
            "phase": 0
          }
        },
        {
          "id": "n02",
          "moduleId": "osc-saw",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 97.99885899543733,
            "volume": -26,
            "phase": 0
          }
        },
        {
          "id": "n03",
          "moduleId": "osc-sine",
          "x": 540,
          "y": 40,
          "params": {
            "frequency": 65.60261049912509,
            "volume": -30,
            "phase": 0
          }
        },
        {
          "id": "n04",
          "moduleId": "mixer",
          "x": 790,
          "y": 40,
          "params": {
            "level1": 0.65,
            "level2": 0.45,
            "level3": 0.3,
            "level4": 0,
            "master": 0.7
          }
        },
        {
          "id": "n05",
          "moduleId": "filter-lowpass",
          "x": 40,
          "y": 445,
          "params": {
            "frequency": 600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n06",
          "moduleId": "vca",
          "x": 290,
          "y": 445,
          "params": {
            "gain": 0.6,
            "smoothing": 0.005
          }
        },
        {
          "id": "n07",
          "moduleId": "lfo",
          "x": 40,
          "y": 1255,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": -0.35,
            "shape": "sine",
            "phase": 69
          }
        },
        {
          "id": "n08",
          "moduleId": "reverb",
          "x": 540,
          "y": 445,
          "params": {
            "decay": 14,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n09",
          "moduleId": "limiter",
          "x": 790,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n10",
          "moduleId": "output",
          "x": 40,
          "y": 850,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n04",
            "port": "in1"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n04",
            "port": "in2"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n04",
            "port": "in3"
          },
          "kind": "audio"
        },
        {
          "id": "c04",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c05",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n06",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 120,
            "outMax": 1400,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c07",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c09",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.25,
          "targets": [
            {
              "node": "n07",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n08",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n07",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n07",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n10",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "drone",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "iron-cathedral",
    "name": "Iron Cathedral",
    "subtitle": "금속의 대성당",
    "genre": "dark-ambient",
    "genreLabel": "다크 엠비언트",
    "description": "폴딩된 파형과 올패스 확산을 긴 잔향으로 엮습니다.",
    "tags": [
      "metallic",
      "diffusion",
      "slow"
    ],
    "difficulty": "advanced",
    "bpm": 44,
    "key": "D minor",
    "seed": 312802,
    "color": "#999f9b",
    "art": "atmos",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 25,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-iron-cathedral",
      "name": "Iron Cathedral",
      "presetId": "iron-cathedral",
      "bpm": 44,
      "key": "D minor",
      "seed": 312802,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-fm",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 73.41619197935188,
            "harmonicity": 2.01,
            "modulationIndex": 5,
            "volume": -21
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": -0.35,
            "shape": "sine",
            "phase": 92
          }
        },
        {
          "id": "n05",
          "moduleId": "env-adsr",
          "x": 290,
          "y": 850,
          "params": {
            "attack": 2.8,
            "decay": 1.5,
            "sustain": 0.6,
            "release": 7
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 850,
          "params": {
            "bpm": 44,
            "division": 1,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "clock-divider",
          "x": 790,
          "y": 850,
          "params": {
            "division": 8,
            "offset": 0,
            "width": 0.04
          }
        },
        {
          "id": "n08",
          "moduleId": "seq-step",
          "x": 40,
          "y": 1255,
          "params": {
            "length": 4,
            "gateLength": 0.8,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 38,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 45,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 52,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 46,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n09",
          "moduleId": "wavefolder",
          "x": 790,
          "y": 40,
          "params": {
            "fold": 2,
            "bias": 0,
            "output": -12,
            "wet": 1
          }
        },
        {
          "id": "n10",
          "moduleId": "allpass",
          "x": 40,
          "y": 445,
          "params": {
            "time": 0.017,
            "coefficient": 0.6,
            "wet": 1
          }
        },
        {
          "id": "n11",
          "moduleId": "reverb",
          "x": 290,
          "y": 445,
          "params": {
            "decay": 14,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n12",
          "moduleId": "limiter",
          "x": 540,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n13",
          "moduleId": "output",
          "x": 790,
          "y": 445,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 120,
            "outMax": 1400,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c07",
          "from": {
            "node": "n08",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c09",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c10",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c11",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c12",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.25,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n11",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n13",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "atmos",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "distant-machinery",
    "name": "Distant Machinery",
    "subtitle": "먼 곳의 기계",
    "genre": "dark-ambient",
    "genreLabel": "다크 엠비언트",
    "description": "거친 노이즈를 공진 필터와 변조 지연에 통과시킵니다.",
    "tags": [
      "noise",
      "industrial",
      "motion"
    ],
    "difficulty": "intermediate",
    "bpm": 50,
    "key": "Unpitched",
    "seed": 320721,
    "color": "#90978b",
    "art": "texture",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 42,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-distant-machinery",
      "name": "Distant Machinery",
      "presetId": "distant-machinery",
      "bpm": 50,
      "key": "Unpitched",
      "seed": 320721,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "noise",
          "x": 40,
          "y": 40,
          "params": {
            "color": "pink",
            "volume": -25,
            "seed": 320721
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-bandpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 600,
            "q": 1.2,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.6,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": -0.35,
            "shape": "sine",
            "phase": 115
          }
        },
        {
          "id": "n05",
          "moduleId": "distortion",
          "x": 790,
          "y": 40,
          "params": {
            "drive": 0.2,
            "output": -6,
            "oversample": "2x",
            "wet": 0.5
          }
        },
        {
          "id": "n06",
          "moduleId": "delay-mod",
          "x": 40,
          "y": 445,
          "params": {
            "time": 0.08,
            "rate": 0.15,
            "depth": 0.005,
            "feedback": 0.25,
            "wet": 0.4
          }
        },
        {
          "id": "n07",
          "moduleId": "reverb",
          "x": 290,
          "y": 445,
          "params": {
            "decay": 14,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n08",
          "moduleId": "limiter",
          "x": 540,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n09",
          "moduleId": "output",
          "x": 790,
          "y": 445,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 120,
            "outMax": 1400,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c05",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n06",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c06",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c07",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.25,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n07",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n09",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "texture",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "orbital-bloom",
    "name": "Orbital Bloom",
    "subtitle": "궤도 위의 개화",
    "genre": "space-ambient",
    "genreLabel": "스페이스 엠비언트",
    "description": "옥타브 잔향과 좌우 움직임이 넓은 공간을 그립니다.",
    "tags": [
      "space",
      "shimmer",
      "wide"
    ],
    "difficulty": "beginner",
    "bpm": 56,
    "key": "A minor",
    "seed": 328640,
    "color": "#a1afd1",
    "art": "atmos",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 19,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-orbital-bloom",
      "name": "Orbital Bloom",
      "presetId": "orbital-bloom",
      "bpm": 56,
      "key": "A minor",
      "seed": 328640,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-sine",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 110,
            "volume": -21,
            "phase": 0
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 138
          }
        },
        {
          "id": "n05",
          "moduleId": "env-adsr",
          "x": 290,
          "y": 850,
          "params": {
            "attack": 2.8,
            "decay": 1.5,
            "sustain": 0.6,
            "release": 7
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 850,
          "params": {
            "bpm": 56,
            "division": 1,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "clock-divider",
          "x": 790,
          "y": 850,
          "params": {
            "division": 8,
            "offset": 0,
            "width": 0.04
          }
        },
        {
          "id": "n08",
          "moduleId": "seq-step",
          "x": 40,
          "y": 1255,
          "params": {
            "length": 4,
            "gateLength": 0.8,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 45,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 52,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 59,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 53,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n09",
          "moduleId": "reverb-shimmer",
          "x": 790,
          "y": 40,
          "params": {
            "decay": 15,
            "shift": 12,
            "feedback": 0.22,
            "wet": 0.46
          }
        },
        {
          "id": "n10",
          "moduleId": "pan",
          "x": 40,
          "y": 445,
          "params": {
            "pan": 0
          }
        },
        {
          "id": "n11",
          "moduleId": "limiter",
          "x": 290,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n12",
          "moduleId": "output",
          "x": 540,
          "y": 445,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c07",
          "from": {
            "node": "n08",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c09",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c10",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c11",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "pan"
          },
          "kind": "cv"
        },
        {
          "id": "c12",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n09",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n12",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "atmos",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "event-horizon",
    "name": "Event Horizon",
    "subtitle": "사건의 지평선",
    "genre": "space-ambient",
    "genreLabel": "스페이스 엠비언트",
    "description": "어두운 저음 위로 느린 위상 변화와 반사음을 쌓습니다.",
    "tags": [
      "deep",
      "orbital",
      "phase"
    ],
    "difficulty": "advanced",
    "bpm": 40,
    "key": "E minor",
    "seed": 336559,
    "color": "#919fc3",
    "art": "drone",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "세 음원의 상대 레벨과 음정 차이로 지속음의 두께를 설계합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 27,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-event-horizon",
      "name": "Event Horizon",
      "presetId": "event-horizon",
      "bpm": 40,
      "key": "E minor",
      "seed": 336559,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-wavetable",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 82.4068892282175,
            "position": 0.3,
            "volume": -21,
            "bank": "harmonic"
          }
        },
        {
          "id": "n02",
          "moduleId": "osc-wavetable",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 123.47082531403103,
            "position": 0.3,
            "volume": -26,
            "bank": "harmonic"
          }
        },
        {
          "id": "n03",
          "moduleId": "osc-sine",
          "x": 540,
          "y": 40,
          "params": {
            "frequency": 82.65410989590214,
            "volume": -30,
            "phase": 0
          }
        },
        {
          "id": "n04",
          "moduleId": "mixer",
          "x": 790,
          "y": 40,
          "params": {
            "level1": 0.65,
            "level2": 0.45,
            "level3": 0.3,
            "level4": 0,
            "master": 0.7
          }
        },
        {
          "id": "n05",
          "moduleId": "filter-lowpass",
          "x": 40,
          "y": 445,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n06",
          "moduleId": "vca",
          "x": 290,
          "y": 445,
          "params": {
            "gain": 0.6,
            "smoothing": 0.005
          }
        },
        {
          "id": "n07",
          "moduleId": "lfo",
          "x": 40,
          "y": 1255,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 161
          }
        },
        {
          "id": "n08",
          "moduleId": "phaser",
          "x": 540,
          "y": 445,
          "params": {
            "rate": 0.2,
            "baseFrequency": 400,
            "octaves": 3,
            "wet": 0.5
          }
        },
        {
          "id": "n09",
          "moduleId": "allpass",
          "x": 790,
          "y": 445,
          "params": {
            "time": 0.017,
            "coefficient": 0.6,
            "wet": 1
          }
        },
        {
          "id": "n10",
          "moduleId": "reverb-shimmer",
          "x": 40,
          "y": 850,
          "params": {
            "decay": 15,
            "shift": 12,
            "feedback": 0.22,
            "wet": 0.46
          }
        },
        {
          "id": "n11",
          "moduleId": "limiter",
          "x": 290,
          "y": 850,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n12",
          "moduleId": "output",
          "x": 540,
          "y": 850,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n04",
            "port": "in1"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n04",
            "port": "in2"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n04",
            "port": "in3"
          },
          "kind": "audio"
        },
        {
          "id": "c04",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c05",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n06",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c07",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c09",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c10",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c11",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n07",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n10",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n07",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n07",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n12",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "drone",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "lunar-signals",
    "name": "Lunar Signals",
    "subtitle": "달에서 온 신호",
    "genre": "space-ambient",
    "genreLabel": "스페이스 엠비언트",
    "description": "희소한 확률 음표를 핑퐁 딜레이로 멀리 퍼뜨립니다.",
    "tags": [
      "sparse",
      "signal",
      "echo"
    ],
    "difficulty": "intermediate",
    "bpm": 72,
    "key": "D dorian",
    "seed": 344478,
    "color": "#aebbd3",
    "art": "generative",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "난수 seed와 음계, 확률을 함께 저장하면 같은 구조를 다시 만들 수 있습니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 23,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-lunar-signals",
      "name": "Lunar Signals",
      "presetId": "lunar-signals",
      "bpm": 72,
      "key": "D dorian",
      "seed": 344478,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-fm",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 73.41619197935188,
            "harmonicity": 2.01,
            "modulationIndex": 1.4,
            "volume": -21
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 184
          }
        },
        {
          "id": "n05",
          "moduleId": "env-ad",
          "x": 290,
          "y": 850,
          "params": {
            "attack": 0.03,
            "decay": 2.8,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 850,
          "params": {
            "bpm": 72,
            "division": 1,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "clock-divider",
          "x": 790,
          "y": 850,
          "params": {
            "division": 2,
            "offset": 0,
            "width": 0.04
          }
        },
        {
          "id": "n08",
          "moduleId": "random",
          "x": 40,
          "y": 1255,
          "params": {
            "min": 0,
            "max": 1,
            "seed": 344478
          }
        },
        {
          "id": "n09",
          "moduleId": "quantizer",
          "x": 290,
          "y": 1255,
          "params": {
            "root": 2,
            "scale": "dorian",
            "hysteresis": 0.05
          }
        },
        {
          "id": "n10",
          "moduleId": "chance",
          "x": 540,
          "y": 1255,
          "params": {
            "probability": 0.61,
            "seed": 344479
          }
        },
        {
          "id": "n11",
          "moduleId": "delay-pingpong",
          "x": 790,
          "y": 40,
          "params": {
            "time": 0.375,
            "feedback": 0.4,
            "wet": 0.4
          }
        },
        {
          "id": "n12",
          "moduleId": "reverb",
          "x": 40,
          "y": 445,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n13",
          "moduleId": "limiter",
          "x": 290,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n14",
          "moduleId": "output",
          "x": 540,
          "y": 445,
          "params": {
            "volume": -10,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "gate"
          },
          "kind": "clock",
          "adapter": "clock-to-gate"
        },
        {
          "id": "c07",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "cv",
          "adapter": "cv-to-pitch",
          "mapping": {
            "inMin": 0,
            "inMax": 1,
            "outMin": 38,
            "outMax": 62,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c08",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c09",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "gate"
          },
          "kind": "clock",
          "adapter": "clock-to-gate"
        },
        {
          "id": "c10",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c11",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c12",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c14",
          "from": {
            "node": "n13",
            "port": "out"
          },
          "to": {
            "node": "n14",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n12",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "발생 밀도",
          "value": 0.55,
          "targets": [
            {
              "node": "n10",
              "param": "probability",
              "min": 0.2,
              "max": 0.95,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "generative",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "still-current",
    "name": "Still Current",
    "subtitle": "움직이는 정적",
    "genre": "drone",
    "genreLabel": "드론 뮤직",
    "description": "세 개의 지속음을 겹쳐 미세한 떨림을 느끼는 패치입니다.",
    "tags": [
      "sustain",
      "minimal",
      "beating"
    ],
    "difficulty": "beginner",
    "bpm": 60,
    "key": "C / fifth",
    "seed": 352397,
    "color": "#a9b98d",
    "art": "drone",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "세 음원의 상대 레벨과 음정 차이로 지속음의 두께를 설계합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 31,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-still-current",
      "name": "Still Current",
      "presetId": "still-current",
      "bpm": 60,
      "key": "C / fifth",
      "seed": 352397,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-sine",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 65.40639132514966,
            "volume": -21,
            "phase": 0
          }
        },
        {
          "id": "n02",
          "moduleId": "osc-sine",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 97.99885899543733,
            "volume": -26,
            "phase": 0
          }
        },
        {
          "id": "n03",
          "moduleId": "osc-sine",
          "x": 540,
          "y": 40,
          "params": {
            "frequency": 65.60261049912509,
            "volume": -30,
            "phase": 0
          }
        },
        {
          "id": "n04",
          "moduleId": "mixer",
          "x": 790,
          "y": 40,
          "params": {
            "level1": 0.65,
            "level2": 0.45,
            "level3": 0.3,
            "level4": 0,
            "master": 0.7
          }
        },
        {
          "id": "n05",
          "moduleId": "filter-lowpass",
          "x": 40,
          "y": 445,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n06",
          "moduleId": "vca",
          "x": 290,
          "y": 445,
          "params": {
            "gain": 0.6,
            "smoothing": 0.005
          }
        },
        {
          "id": "n07",
          "moduleId": "lfo",
          "x": 40,
          "y": 1255,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 207
          }
        },
        {
          "id": "n08",
          "moduleId": "reverb",
          "x": 540,
          "y": 445,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n09",
          "moduleId": "limiter",
          "x": 790,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n10",
          "moduleId": "output",
          "x": 40,
          "y": 850,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n04",
            "port": "in1"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n04",
            "port": "in2"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n04",
            "port": "in3"
          },
          "kind": "audio"
        },
        {
          "id": "c04",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c05",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n06",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c07",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c09",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n07",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n08",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n07",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n07",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n10",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "drone",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "fifth-horizon",
    "name": "Fifth Horizon",
    "subtitle": "완전5도의 지평",
    "genre": "drone",
    "genreLabel": "드론 뮤직",
    "description": "근음과 완전5도를 넓은 코러스 안에 고정합니다.",
    "tags": [
      "fifth",
      "warm",
      "stable"
    ],
    "difficulty": "beginner",
    "bpm": 52,
    "key": "D / fifth",
    "seed": 360316,
    "color": "#bbc59b",
    "art": "drone",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "세 음원의 상대 레벨과 음정 차이로 지속음의 두께를 설계합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 25,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-fifth-horizon",
      "name": "Fifth Horizon",
      "presetId": "fifth-horizon",
      "bpm": 52,
      "key": "D / fifth",
      "seed": 360316,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-triangle",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 73.41619197935188,
            "volume": -21,
            "phase": 0
          }
        },
        {
          "id": "n02",
          "moduleId": "osc-triangle",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 110,
            "volume": -26,
            "phase": 0
          }
        },
        {
          "id": "n03",
          "moduleId": "osc-sine",
          "x": 540,
          "y": 40,
          "params": {
            "frequency": 73.63644055528992,
            "volume": -30,
            "phase": 0
          }
        },
        {
          "id": "n04",
          "moduleId": "mixer",
          "x": 790,
          "y": 40,
          "params": {
            "level1": 0.65,
            "level2": 0.45,
            "level3": 0.3,
            "level4": 0,
            "master": 0.7
          }
        },
        {
          "id": "n05",
          "moduleId": "filter-lowpass",
          "x": 40,
          "y": 445,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n06",
          "moduleId": "vca",
          "x": 290,
          "y": 445,
          "params": {
            "gain": 0.6,
            "smoothing": 0.005
          }
        },
        {
          "id": "n07",
          "moduleId": "lfo",
          "x": 40,
          "y": 1255,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 230
          }
        },
        {
          "id": "n08",
          "moduleId": "chorus",
          "x": 540,
          "y": 445,
          "params": {
            "rate": 0.7,
            "depth": 0.5,
            "delayTime": 3.5,
            "wet": 0.35
          }
        },
        {
          "id": "n09",
          "moduleId": "reverb",
          "x": 790,
          "y": 445,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n10",
          "moduleId": "limiter",
          "x": 40,
          "y": 850,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n11",
          "moduleId": "output",
          "x": 290,
          "y": 850,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n04",
            "port": "in1"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n04",
            "port": "in2"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n04",
            "port": "in3"
          },
          "kind": "audio"
        },
        {
          "id": "c04",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c05",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n06",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c07",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c09",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c10",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n07",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n09",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n07",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n07",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n11",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "drone",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "slow-voltage",
    "name": "Slow Voltage",
    "subtitle": "느린 전압",
    "genre": "drone",
    "genreLabel": "드론 뮤직",
    "description": "펄스파의 폭과 필터를 천천히 움직여 질감을 바꿉니다.",
    "tags": [
      "pulse",
      "evolving",
      "motion"
    ],
    "difficulty": "intermediate",
    "bpm": 46,
    "key": "A minor",
    "seed": 368235,
    "color": "#9fab80",
    "art": "drone",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "세 음원의 상대 레벨과 음정 차이로 지속음의 두께를 설계합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 25,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-slow-voltage",
      "name": "Slow Voltage",
      "presetId": "slow-voltage",
      "bpm": 46,
      "key": "A minor",
      "seed": 368235,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-pulse",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 110,
            "width": 0.5,
            "volume": -21
          }
        },
        {
          "id": "n02",
          "moduleId": "osc-pulse",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 164.81377845643496,
            "width": 0.5,
            "volume": -26
          }
        },
        {
          "id": "n03",
          "moduleId": "osc-sine",
          "x": 540,
          "y": 40,
          "params": {
            "frequency": 110.32999999999998,
            "volume": -30,
            "phase": 0
          }
        },
        {
          "id": "n04",
          "moduleId": "mixer",
          "x": 790,
          "y": 40,
          "params": {
            "level1": 0.65,
            "level2": 0.45,
            "level3": 0.3,
            "level4": 0,
            "master": 0.7
          }
        },
        {
          "id": "n05",
          "moduleId": "filter-lowpass",
          "x": 40,
          "y": 445,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n06",
          "moduleId": "vca",
          "x": 290,
          "y": 445,
          "params": {
            "gain": 0.6,
            "smoothing": 0.005
          }
        },
        {
          "id": "n07",
          "moduleId": "lfo",
          "x": 40,
          "y": 1255,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 253
          }
        },
        {
          "id": "n08",
          "moduleId": "delay-mod",
          "x": 540,
          "y": 445,
          "params": {
            "time": 0.08,
            "rate": 0.15,
            "depth": 0.005,
            "feedback": 0.25,
            "wet": 0.4
          }
        },
        {
          "id": "n09",
          "moduleId": "phaser",
          "x": 790,
          "y": 445,
          "params": {
            "rate": 0.2,
            "baseFrequency": 400,
            "octaves": 3,
            "wet": 0.5
          }
        },
        {
          "id": "n10",
          "moduleId": "reverb",
          "x": 40,
          "y": 850,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n11",
          "moduleId": "limiter",
          "x": 290,
          "y": 850,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n12",
          "moduleId": "output",
          "x": 540,
          "y": 850,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n04",
            "port": "in1"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n04",
            "port": "in2"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n04",
            "port": "in3"
          },
          "kind": "audio"
        },
        {
          "id": "c04",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c05",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n06",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c07",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c09",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c10",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c11",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n07",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n10",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n07",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n07",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n12",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "drone",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "chance-garden",
    "name": "Chance Garden",
    "subtitle": "우연의 정원",
    "genre": "generative",
    "genreLabel": "제너레이티브 뮤직",
    "description": "난수를 음계로 제한하고 확률 게이트로 음표 사이를 비웁니다.",
    "tags": [
      "random",
      "pentatonic",
      "seeded"
    ],
    "difficulty": "beginner",
    "bpm": 72,
    "key": "C minor pentatonic",
    "seed": 376154,
    "color": "#bac39c",
    "art": "generative",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "난수 seed와 음계, 확률을 함께 저장하면 같은 구조를 다시 만들 수 있습니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 22,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-chance-garden",
      "name": "Chance Garden",
      "presetId": "chance-garden",
      "bpm": 72,
      "key": "C minor pentatonic",
      "seed": 376154,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-triangle",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 130.8127826502993,
            "volume": -21,
            "phase": 0
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 276
          }
        },
        {
          "id": "n05",
          "moduleId": "env-ad",
          "x": 290,
          "y": 850,
          "params": {
            "attack": 0.03,
            "decay": 2.8,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 850,
          "params": {
            "bpm": 72,
            "division": 1,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "clock-divider",
          "x": 790,
          "y": 850,
          "params": {
            "division": 2,
            "offset": 0,
            "width": 0.04
          }
        },
        {
          "id": "n08",
          "moduleId": "random",
          "x": 40,
          "y": 1255,
          "params": {
            "min": 0,
            "max": 1,
            "seed": 376154
          }
        },
        {
          "id": "n09",
          "moduleId": "quantizer",
          "x": 290,
          "y": 1255,
          "params": {
            "root": 0,
            "scale": "minorPentatonic",
            "hysteresis": 0.05
          }
        },
        {
          "id": "n10",
          "moduleId": "chance",
          "x": 540,
          "y": 1255,
          "params": {
            "probability": 0.61,
            "seed": 376155
          }
        },
        {
          "id": "n11",
          "moduleId": "delay",
          "x": 790,
          "y": 40,
          "params": {
            "time": 0.625,
            "feedback": 0.38,
            "wet": 0.3
          }
        },
        {
          "id": "n12",
          "moduleId": "reverb",
          "x": 40,
          "y": 445,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n13",
          "moduleId": "limiter",
          "x": 290,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n14",
          "moduleId": "output",
          "x": 540,
          "y": 445,
          "params": {
            "volume": -10,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "gate"
          },
          "kind": "clock",
          "adapter": "clock-to-gate"
        },
        {
          "id": "c07",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "cv",
          "adapter": "cv-to-pitch",
          "mapping": {
            "inMin": 0,
            "inMax": 1,
            "outMin": 48,
            "outMax": 72,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c08",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c09",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "gate"
          },
          "kind": "clock",
          "adapter": "clock-to-gate"
        },
        {
          "id": "c10",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c11",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c12",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c14",
          "from": {
            "node": "n13",
            "port": "out"
          },
          "to": {
            "node": "n14",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n12",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "발생 밀도",
          "value": 0.55,
          "targets": [
            {
              "node": "n10",
              "param": "probability",
              "min": 0.2,
              "max": 0.95,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "generative",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "clockwork-moss",
    "name": "Clockwork Moss",
    "subtitle": "짧은 건반과 엇갈리는 낮은 음",
    "genre": "generative",
    "genreLabel": "제너레이티브 뮤직",
    "description": "확률 시퀀스와 유클리드 펄스 위에 짧은 FM 건반과 독립적인 저음 구절을 얹습니다.",
    "tags": [
      "euclidean",
      "resonant",
      "seeded"
    ],
    "difficulty": "intermediate",
    "bpm": 84,
    "key": "F major pentatonic",
    "seed": 384073,
    "color": "#a9ba83",
    "art": "probability",
    "estimatedDuration": "120초 설계",
    "guide": [
      "낮은 음의 구절과 위쪽 건반 음이 어떻게 겹치는지 여러 마디 들어보세요.",
      "밝기를 조절하면 기본 음색과 건반 타격 직후의 배음이 함께 바뀝니다.",
      "발생 밀도로 윗선율의 빈자리와 반복 간격을 바꿔보세요.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 21,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-clockwork-moss",
      "name": "Clockwork Moss",
      "presetId": "clockwork-moss",
      "bpm": 84,
      "key": "F major pentatonic",
      "seed": 384073,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-sine",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 174.61411571650194,
            "volume": -21,
            "phase": 0
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 1660,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 299
          }
        },
        {
          "id": "n05",
          "moduleId": "env-ad",
          "x": 290,
          "y": 1660,
          "params": {
            "attack": 0.042,
            "decay": 2.2,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 1660,
          "params": {
            "bpm": 84,
            "division": 1,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "clock-divider",
          "x": 790,
          "y": 1660,
          "params": {
            "division": 2,
            "offset": 0,
            "width": 0.04
          }
        },
        {
          "id": "n08",
          "moduleId": "seq-probability",
          "x": 40,
          "y": 2065,
          "params": {
            "length": 12,
            "density": 0.61,
            "gateLength": 0.65,
            "seed": 384073
          },
          "state": {
            "steps": [
              {
                "pitch": 53,
                "enabled": true,
                "velocity": 0.55,
                "tie": false,
                "probability": 1
              },
              {
                "pitch": 60,
                "enabled": true,
                "velocity": 0.65,
                "tie": false,
                "probability": 0.9
              },
              {
                "pitch": 57,
                "enabled": true,
                "velocity": 0.75,
                "tie": false,
                "probability": 1
              },
              {
                "pitch": 62,
                "enabled": true,
                "velocity": 0.55,
                "tie": false,
                "probability": 0.75
              },
              {
                "pitch": 65,
                "enabled": true,
                "velocity": 0.65,
                "tie": false,
                "probability": 0.95
              },
              {
                "pitch": 53,
                "enabled": false,
                "velocity": 0.75,
                "tie": false,
                "probability": 1
              },
              {
                "pitch": 60,
                "enabled": true,
                "velocity": 0.55,
                "tie": false,
                "probability": 1
              },
              {
                "pitch": 67,
                "enabled": true,
                "velocity": 0.65,
                "tie": false,
                "probability": 0.8
              },
              {
                "pitch": 57,
                "enabled": true,
                "velocity": 0.75,
                "tie": false,
                "probability": 0.9
              },
              {
                "pitch": 69,
                "enabled": true,
                "velocity": 0.55,
                "tie": false,
                "probability": 0.8
              },
              {
                "pitch": 53,
                "enabled": false,
                "velocity": 0.65,
                "tie": false,
                "probability": 1
              },
              {
                "pitch": 62,
                "enabled": true,
                "velocity": 0.75,
                "tie": false,
                "probability": 1
              }
            ]
          }
        },
        {
          "id": "n09",
          "moduleId": "euclidean",
          "x": 290,
          "y": 2065,
          "params": {
            "steps": 16,
            "pulses": 7,
            "rotation": 3,
            "gateLength": 0.3
          }
        },
        {
          "id": "n10",
          "moduleId": "logic-and",
          "x": 540,
          "y": 2065,
          "params": {
            "threshold": 0.5
          }
        },
        {
          "id": "n11",
          "moduleId": "transpose",
          "x": 790,
          "y": 2065,
          "params": {
            "semitones": 0,
            "octaves": 1
          }
        },
        {
          "id": "n12",
          "moduleId": "osc-fm",
          "x": 790,
          "y": 40,
          "params": {
            "frequency": 349.2282314330039,
            "harmonicity": 2.01,
            "modulationIndex": 0,
            "volume": -22
          }
        },
        {
          "id": "n13",
          "moduleId": "env-ad",
          "x": 40,
          "y": 2470,
          "params": {
            "attack": 0.009,
            "decay": 1.85,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n14",
          "moduleId": "env-ad",
          "x": 290,
          "y": 2470,
          "params": {
            "attack": 0.008,
            "decay": 0.22,
            "peak": 0.64,
            "curve": "exponential"
          }
        },
        {
          "id": "n15",
          "moduleId": "vca",
          "x": 40,
          "y": 445,
          "params": {
            "gain": 0.88,
            "smoothing": 0.005
          }
        },
        {
          "id": "n16",
          "moduleId": "filter-comb",
          "x": 290,
          "y": 445,
          "params": {
            "frequency": 349.2282314330039,
            "feedback": 0.72,
            "damping": 0.52,
            "wet": 0.18
          }
        },
        {
          "id": "n17",
          "moduleId": "pan",
          "x": 540,
          "y": 445,
          "params": {
            "pan": -0.14
          }
        },
        {
          "id": "n18",
          "moduleId": "seq-step",
          "x": 540,
          "y": 2470,
          "params": {
            "length": 13,
            "gateLength": 0.45,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 41,
                "enabled": true,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 41,
                "enabled": false,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 41,
                "enabled": false,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 48,
                "enabled": true,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 41,
                "enabled": false,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 41,
                "enabled": false,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 38,
                "enabled": true,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 41,
                "enabled": false,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 43,
                "enabled": true,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 41,
                "enabled": false,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 41,
                "enabled": false,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 41,
                "enabled": true,
                "velocity": 0.7,
                "tie": false
              },
              {
                "pitch": 41,
                "enabled": false,
                "velocity": 0.7,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n19",
          "moduleId": "osc-triangle",
          "x": 790,
          "y": 445,
          "params": {
            "frequency": 87.30705785825097,
            "volume": -27,
            "phase": 0
          }
        },
        {
          "id": "n20",
          "moduleId": "env-ad",
          "x": 790,
          "y": 2470,
          "params": {
            "attack": 0.085,
            "decay": 2.75,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n21",
          "moduleId": "vca",
          "x": 40,
          "y": 850,
          "params": {
            "gain": 0.82,
            "smoothing": 0.005
          }
        },
        {
          "id": "n22",
          "moduleId": "mixer",
          "x": 290,
          "y": 850,
          "params": {
            "level1": 0.92,
            "level2": 0.65,
            "level3": 0.56,
            "level4": 0,
            "master": 0.94
          }
        },
        {
          "id": "n23",
          "moduleId": "delay-pingpong",
          "x": 540,
          "y": 850,
          "params": {
            "time": 0.35714285714285715,
            "feedback": 0.27,
            "wet": 0.21
          }
        },
        {
          "id": "n24",
          "moduleId": "reverb",
          "x": 790,
          "y": 850,
          "params": {
            "decay": 5.6,
            "preDelay": 0.026,
            "wet": 0.46
          }
        },
        {
          "id": "n25",
          "moduleId": "limiter",
          "x": 40,
          "y": 1255,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n26",
          "moduleId": "output",
          "x": 290,
          "y": 1255,
          "params": {
            "volume": -10,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c07",
          "from": {
            "node": "n08",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c08",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c09",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "a"
          },
          "kind": "gate"
        },
        {
          "id": "c10",
          "from": {
            "node": "n08",
            "port": "gate"
          },
          "to": {
            "node": "n10",
            "port": "b"
          },
          "kind": "gate"
        },
        {
          "id": "c11",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c12",
          "from": {
            "node": "n08",
            "port": "pitch"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "pitch"
        },
        {
          "id": "c13",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c14",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n16",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c15",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c16",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n14",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c17",
          "from": {
            "node": "n14",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "index"
          },
          "kind": "cv"
        },
        {
          "id": "c18",
          "from": {
            "node": "n13",
            "port": "out"
          },
          "to": {
            "node": "n15",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c19",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n15",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c20",
          "from": {
            "node": "n15",
            "port": "out"
          },
          "to": {
            "node": "n16",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c21",
          "from": {
            "node": "n16",
            "port": "out"
          },
          "to": {
            "node": "n17",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c22",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n18",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c23",
          "from": {
            "node": "n18",
            "port": "pitch"
          },
          "to": {
            "node": "n19",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c24",
          "from": {
            "node": "n18",
            "port": "gate"
          },
          "to": {
            "node": "n20",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c25",
          "from": {
            "node": "n20",
            "port": "out"
          },
          "to": {
            "node": "n21",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c26",
          "from": {
            "node": "n19",
            "port": "out"
          },
          "to": {
            "node": "n21",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c27",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n22",
            "port": "in1"
          },
          "kind": "audio"
        },
        {
          "id": "c28",
          "from": {
            "node": "n17",
            "port": "out"
          },
          "to": {
            "node": "n22",
            "port": "in2"
          },
          "kind": "audio"
        },
        {
          "id": "c29",
          "from": {
            "node": "n21",
            "port": "out"
          },
          "to": {
            "node": "n22",
            "port": "in3"
          },
          "kind": "audio"
        },
        {
          "id": "c30",
          "from": {
            "node": "n22",
            "port": "out"
          },
          "to": {
            "node": "n23",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c31",
          "from": {
            "node": "n23",
            "port": "out"
          },
          "to": {
            "node": "n24",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c32",
          "from": {
            "node": "n24",
            "port": "out"
          },
          "to": {
            "node": "n25",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c33",
          "from": {
            "node": "n25",
            "port": "out"
          },
          "to": {
            "node": "n26",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            },
            {
              "node": "n14",
              "param": "peak",
              "min": 0.2,
              "max": 1,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n24",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "발생 밀도",
          "value": 0.55,
          "targets": [
            {
              "node": "n08",
              "param": "density",
              "min": 0.2,
              "max": 0.95,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "probability",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "fractal-steps",
    "name": "Fractal Steps",
    "subtitle": "흩어지는 계단",
    "genre": "generative",
    "genreLabel": "제너레이티브 뮤직",
    "description": "제한된 랜덤 워크가 익숙한 음형을 서서히 벗어납니다.",
    "tags": [
      "random-walk",
      "quantized",
      "evolving"
    ],
    "difficulty": "advanced",
    "bpm": 90,
    "key": "D dorian",
    "seed": 391992,
    "color": "#c0c59d",
    "art": "walk",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "난수 seed와 음계, 확률을 함께 저장하면 같은 구조를 다시 만들 수 있습니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 22,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-fractal-steps",
      "name": "Fractal Steps",
      "presetId": "fractal-steps",
      "bpm": 90,
      "key": "D dorian",
      "seed": 391992,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-fm",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 146.8323839587038,
            "harmonicity": 2.01,
            "modulationIndex": 1.4,
            "volume": -21
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 322
          }
        },
        {
          "id": "n05",
          "moduleId": "env-ad",
          "x": 290,
          "y": 850,
          "params": {
            "attack": 0.03,
            "decay": 2.8,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 850,
          "params": {
            "bpm": 90,
            "division": 1,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "clock-divider",
          "x": 790,
          "y": 850,
          "params": {
            "division": 2,
            "offset": 0,
            "width": 0.04
          }
        },
        {
          "id": "n08",
          "moduleId": "random-walk",
          "x": 40,
          "y": 1255,
          "params": {
            "step": 0.18,
            "initial": 0.5,
            "glide": 0,
            "seed": 391992
          }
        },
        {
          "id": "n09",
          "moduleId": "quantizer",
          "x": 290,
          "y": 1255,
          "params": {
            "root": 2,
            "scale": "dorian",
            "hysteresis": 0.05
          }
        },
        {
          "id": "n10",
          "moduleId": "chance",
          "x": 540,
          "y": 1255,
          "params": {
            "probability": 0.61,
            "seed": 391993
          }
        },
        {
          "id": "n11",
          "moduleId": "allpass",
          "x": 790,
          "y": 40,
          "params": {
            "time": 0.017,
            "coefficient": 0.6,
            "wet": 1
          }
        },
        {
          "id": "n12",
          "moduleId": "delay-pingpong",
          "x": 40,
          "y": 445,
          "params": {
            "time": 0.375,
            "feedback": 0.4,
            "wet": 0.4
          }
        },
        {
          "id": "n13",
          "moduleId": "reverb",
          "x": 290,
          "y": 445,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n14",
          "moduleId": "limiter",
          "x": 540,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n15",
          "moduleId": "output",
          "x": 790,
          "y": 445,
          "params": {
            "volume": -10,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "gate"
          },
          "kind": "clock",
          "adapter": "clock-to-gate"
        },
        {
          "id": "c07",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "cv",
          "adapter": "cv-to-pitch",
          "mapping": {
            "inMin": 0,
            "inMax": 1,
            "outMin": 50,
            "outMax": 74,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c08",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c09",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "gate"
          },
          "kind": "clock",
          "adapter": "clock-to-gate"
        },
        {
          "id": "c10",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c11",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c12",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c14",
          "from": {
            "node": "n13",
            "port": "out"
          },
          "to": {
            "node": "n14",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c15",
          "from": {
            "node": "n14",
            "port": "out"
          },
          "to": {
            "node": "n15",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n13",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "발생 밀도",
          "value": 0.55,
          "targets": [
            {
              "node": "n10",
              "param": "probability",
              "min": 0.2,
              "max": 0.95,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "walk",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "neon-afterglow",
    "name": "Neon Afterglow",
    "subtitle": "네온의 잔광",
    "genre": "synthwave",
    "genreLabel": "신스웨이브",
    "description": "펄스 아르페지오에 베이스와 짧은 타격을 더한 밤의 리듬입니다.",
    "tags": [
      "arp",
      "neon",
      "bass"
    ],
    "difficulty": "beginner",
    "bpm": 96,
    "key": "A minor",
    "seed": 399911,
    "color": "#d09da9",
    "art": "rhythmic",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 23,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-neon-afterglow",
      "name": "Neon Afterglow",
      "presetId": "neon-afterglow",
      "bpm": 96,
      "key": "A minor",
      "seed": 399911,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-pulse",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 110,
            "width": 0.5,
            "volume": -21
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 1255,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 345
          }
        },
        {
          "id": "n05",
          "moduleId": "env-adsr",
          "x": 290,
          "y": 1255,
          "params": {
            "attack": 0.008,
            "decay": 0.18,
            "sustain": 0.35,
            "release": 0.25
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 1255,
          "params": {
            "bpm": 96,
            "division": 4,
            "swing": 0.08,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "seq-step",
          "x": 790,
          "y": 1255,
          "params": {
            "length": 8,
            "gateLength": 0.45,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 45,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 52,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 57,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 55,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 52,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 48,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 50,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 52,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n08",
          "moduleId": "osc-sine",
          "x": 790,
          "y": 40,
          "params": {
            "frequency": 55,
            "volume": -16,
            "phase": 0
          }
        },
        {
          "id": "n09",
          "moduleId": "vca",
          "x": 40,
          "y": 445,
          "params": {
            "gain": 0.6,
            "smoothing": 0.005
          }
        },
        {
          "id": "n10",
          "moduleId": "env-ad",
          "x": 40,
          "y": 1660,
          "params": {
            "attack": 0.002,
            "decay": 0.23,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n11",
          "moduleId": "clock-divider",
          "x": 290,
          "y": 1660,
          "params": {
            "division": 4,
            "offset": 0,
            "width": 0.01
          }
        },
        {
          "id": "n12",
          "moduleId": "mixer",
          "x": 290,
          "y": 445,
          "params": {
            "level1": 0.6,
            "level2": 0.55,
            "level3": 0,
            "level4": 0,
            "master": 0.75
          }
        },
        {
          "id": "n13",
          "moduleId": "chorus",
          "x": 540,
          "y": 445,
          "params": {
            "rate": 0.7,
            "depth": 0.5,
            "delayTime": 3.5,
            "wet": 0.35
          }
        },
        {
          "id": "n14",
          "moduleId": "delay",
          "x": 790,
          "y": 445,
          "params": {
            "time": 0.46875,
            "feedback": 0.38,
            "wet": 0.46
          }
        },
        {
          "id": "n15",
          "moduleId": "limiter",
          "x": 40,
          "y": 850,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n16",
          "moduleId": "output",
          "x": 290,
          "y": 850,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c07",
          "from": {
            "node": "n07",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c09",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c10",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c11",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "gate"
          },
          "kind": "clock",
          "adapter": "clock-to-gate"
        },
        {
          "id": "c12",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in1"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in2"
          },
          "kind": "audio"
        },
        {
          "id": "c14",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c15",
          "from": {
            "node": "n13",
            "port": "out"
          },
          "to": {
            "node": "n14",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c16",
          "from": {
            "node": "n14",
            "port": "out"
          },
          "to": {
            "node": "n15",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c17",
          "from": {
            "node": "n15",
            "port": "out"
          },
          "to": {
            "node": "n16",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n14",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n16",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "rhythmic",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered",
        "percussion": "Synthesized sine transient with AD; not a mastered drum kit"
      }
    }
  },
  {
    "id": "midnight-drive",
    "name": "Midnight Drive",
    "subtitle": "자정의 드라이브",
    "genre": "synthwave",
    "genreLabel": "신스웨이브",
    "description": "톱니파 리드와 일정한 킥이 앞으로 움직이는 느낌을 만듭니다.",
    "tags": [
      "drive",
      "bass",
      "retro"
    ],
    "difficulty": "intermediate",
    "bpm": 108,
    "key": "D minor",
    "seed": 407830,
    "color": "#bc94b9",
    "art": "rhythmic",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 29,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-midnight-drive",
      "name": "Midnight Drive",
      "presetId": "midnight-drive",
      "bpm": 108,
      "key": "D minor",
      "seed": 407830,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-saw",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 73.41619197935188,
            "volume": -21,
            "phase": 0
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 1255,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 8
          }
        },
        {
          "id": "n05",
          "moduleId": "env-adsr",
          "x": 290,
          "y": 1255,
          "params": {
            "attack": 0.008,
            "decay": 0.18,
            "sustain": 0.35,
            "release": 0.25
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 1255,
          "params": {
            "bpm": 108,
            "division": 4,
            "swing": 0.08,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "seq-step",
          "x": 790,
          "y": 1255,
          "params": {
            "length": 8,
            "gateLength": 0.45,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 38,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 45,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 50,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 48,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 45,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 41,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 43,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 45,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n08",
          "moduleId": "osc-sine",
          "x": 790,
          "y": 40,
          "params": {
            "frequency": 55,
            "volume": -16,
            "phase": 0
          }
        },
        {
          "id": "n09",
          "moduleId": "vca",
          "x": 40,
          "y": 445,
          "params": {
            "gain": 0.6,
            "smoothing": 0.005
          }
        },
        {
          "id": "n10",
          "moduleId": "env-ad",
          "x": 40,
          "y": 1660,
          "params": {
            "attack": 0.002,
            "decay": 0.23,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n11",
          "moduleId": "clock-divider",
          "x": 290,
          "y": 1660,
          "params": {
            "division": 4,
            "offset": 0,
            "width": 0.01
          }
        },
        {
          "id": "n12",
          "moduleId": "mixer",
          "x": 290,
          "y": 445,
          "params": {
            "level1": 0.6,
            "level2": 0.55,
            "level3": 0,
            "level4": 0,
            "master": 0.75
          }
        },
        {
          "id": "n13",
          "moduleId": "chorus",
          "x": 540,
          "y": 445,
          "params": {
            "rate": 0.7,
            "depth": 0.5,
            "delayTime": 3.5,
            "wet": 0.35
          }
        },
        {
          "id": "n14",
          "moduleId": "reverb",
          "x": 790,
          "y": 445,
          "params": {
            "decay": 3,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n15",
          "moduleId": "limiter",
          "x": 40,
          "y": 850,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n16",
          "moduleId": "output",
          "x": 290,
          "y": 850,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c07",
          "from": {
            "node": "n07",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c09",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c10",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c11",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "gate"
          },
          "kind": "clock",
          "adapter": "clock-to-gate"
        },
        {
          "id": "c12",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in1"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in2"
          },
          "kind": "audio"
        },
        {
          "id": "c14",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c15",
          "from": {
            "node": "n13",
            "port": "out"
          },
          "to": {
            "node": "n14",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c16",
          "from": {
            "node": "n14",
            "port": "out"
          },
          "to": {
            "node": "n15",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c17",
          "from": {
            "node": "n15",
            "port": "out"
          },
          "to": {
            "node": "n16",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n14",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n16",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "rhythmic",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered",
        "percussion": "Synthesized sine transient with AD; not a mastered drum kit"
      }
    }
  },
  {
    "id": "tape-skyline",
    "name": "Tape Skyline",
    "subtitle": "테이프 속 스카이라인",
    "genre": "synthwave",
    "genreLabel": "신스웨이브",
    "description": "느린 펄스 시퀀스에 변조 지연과 넓은 잔향을 더합니다.",
    "tags": [
      "tape",
      "slow-groove",
      "warm"
    ],
    "difficulty": "intermediate",
    "bpm": 88,
    "key": "E minor",
    "seed": 415749,
    "color": "#cba5bb",
    "art": "rhythmic",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 28,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-tape-skyline",
      "name": "Tape Skyline",
      "presetId": "tape-skyline",
      "bpm": 88,
      "key": "E minor",
      "seed": 415749,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-pulse",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 82.4068892282175,
            "width": 0.5,
            "volume": -21
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 1255,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 31
          }
        },
        {
          "id": "n05",
          "moduleId": "env-adsr",
          "x": 290,
          "y": 1255,
          "params": {
            "attack": 0.008,
            "decay": 0.18,
            "sustain": 0.35,
            "release": 0.25
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 1255,
          "params": {
            "bpm": 88,
            "division": 4,
            "swing": 0.08,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "seq-step",
          "x": 790,
          "y": 1255,
          "params": {
            "length": 8,
            "gateLength": 0.45,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 40,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 47,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 52,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 50,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 47,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 43,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 45,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 47,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n08",
          "moduleId": "osc-sine",
          "x": 790,
          "y": 40,
          "params": {
            "frequency": 55,
            "volume": -16,
            "phase": 0
          }
        },
        {
          "id": "n09",
          "moduleId": "vca",
          "x": 40,
          "y": 445,
          "params": {
            "gain": 0.6,
            "smoothing": 0.005
          }
        },
        {
          "id": "n10",
          "moduleId": "env-ad",
          "x": 40,
          "y": 1660,
          "params": {
            "attack": 0.002,
            "decay": 0.23,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n11",
          "moduleId": "clock-divider",
          "x": 290,
          "y": 1660,
          "params": {
            "division": 4,
            "offset": 0,
            "width": 0.01
          }
        },
        {
          "id": "n12",
          "moduleId": "mixer",
          "x": 290,
          "y": 445,
          "params": {
            "level1": 0.6,
            "level2": 0.55,
            "level3": 0,
            "level4": 0,
            "master": 0.75
          }
        },
        {
          "id": "n13",
          "moduleId": "delay-mod",
          "x": 540,
          "y": 445,
          "params": {
            "time": 0.08,
            "rate": 0.15,
            "depth": 0.005,
            "feedback": 0.25,
            "wet": 0.4
          }
        },
        {
          "id": "n14",
          "moduleId": "chorus",
          "x": 790,
          "y": 445,
          "params": {
            "rate": 0.7,
            "depth": 0.5,
            "delayTime": 3.5,
            "wet": 0.35
          }
        },
        {
          "id": "n15",
          "moduleId": "reverb",
          "x": 40,
          "y": 850,
          "params": {
            "decay": 3,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n16",
          "moduleId": "limiter",
          "x": 290,
          "y": 850,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n17",
          "moduleId": "output",
          "x": 540,
          "y": 850,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c07",
          "from": {
            "node": "n07",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c09",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c10",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c11",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "gate"
          },
          "kind": "clock",
          "adapter": "clock-to-gate"
        },
        {
          "id": "c12",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in1"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in2"
          },
          "kind": "audio"
        },
        {
          "id": "c14",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c15",
          "from": {
            "node": "n13",
            "port": "out"
          },
          "to": {
            "node": "n14",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c16",
          "from": {
            "node": "n14",
            "port": "out"
          },
          "to": {
            "node": "n15",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c17",
          "from": {
            "node": "n15",
            "port": "out"
          },
          "to": {
            "node": "n16",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c18",
          "from": {
            "node": "n16",
            "port": "out"
          },
          "to": {
            "node": "n17",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n15",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n17",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "rhythmic",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered",
        "percussion": "Synthesized sine transient with AD; not a mastered drum kit"
      }
    }
  },
  {
    "id": "pulse-engine",
    "name": "Pulse Engine",
    "subtitle": "펄스 엔진",
    "genre": "edm",
    "genreLabel": "EDM",
    "description": "짧은 FM 음표와 4비트 킥으로 전자 리듬의 뼈대를 만듭니다.",
    "tags": [
      "four-on-floor",
      "fm",
      "rhythm"
    ],
    "difficulty": "beginner",
    "bpm": 124,
    "key": "C minor",
    "seed": 423668,
    "color": "#aeb0d3",
    "art": "rhythmic",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 22,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-pulse-engine",
      "name": "Pulse Engine",
      "presetId": "pulse-engine",
      "bpm": 124,
      "key": "C minor",
      "seed": 423668,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-fm",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 65.40639132514966,
            "harmonicity": 1.5,
            "modulationIndex": 1.4,
            "volume": -21
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 1255,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 54
          }
        },
        {
          "id": "n05",
          "moduleId": "env-adsr",
          "x": 290,
          "y": 1255,
          "params": {
            "attack": 0.008,
            "decay": 0.18,
            "sustain": 0.35,
            "release": 0.25
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 1255,
          "params": {
            "bpm": 124,
            "division": 4,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "seq-step",
          "x": 790,
          "y": 1255,
          "params": {
            "length": 8,
            "gateLength": 0.45,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 36,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 43,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 48,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 46,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 43,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 39,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 41,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 43,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n08",
          "moduleId": "osc-sine",
          "x": 790,
          "y": 40,
          "params": {
            "frequency": 55,
            "volume": -16,
            "phase": 0
          }
        },
        {
          "id": "n09",
          "moduleId": "vca",
          "x": 40,
          "y": 445,
          "params": {
            "gain": 0.6,
            "smoothing": 0.005
          }
        },
        {
          "id": "n10",
          "moduleId": "env-ad",
          "x": 40,
          "y": 1660,
          "params": {
            "attack": 0.002,
            "decay": 0.23,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n11",
          "moduleId": "clock-divider",
          "x": 290,
          "y": 1660,
          "params": {
            "division": 4,
            "offset": 0,
            "width": 0.01
          }
        },
        {
          "id": "n12",
          "moduleId": "mixer",
          "x": 290,
          "y": 445,
          "params": {
            "level1": 0.6,
            "level2": 0.55,
            "level3": 0,
            "level4": 0,
            "master": 0.75
          }
        },
        {
          "id": "n13",
          "moduleId": "compressor",
          "x": 540,
          "y": 445,
          "params": {
            "threshold": -18,
            "ratio": 3,
            "attack": 0.01,
            "release": 0.25,
            "knee": 12
          }
        },
        {
          "id": "n14",
          "moduleId": "delay",
          "x": 790,
          "y": 445,
          "params": {
            "time": 0.3629032258064516,
            "feedback": 0.38,
            "wet": 0.46
          }
        },
        {
          "id": "n15",
          "moduleId": "limiter",
          "x": 40,
          "y": 850,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n16",
          "moduleId": "output",
          "x": 290,
          "y": 850,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c07",
          "from": {
            "node": "n07",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c09",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c10",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c11",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "gate"
          },
          "kind": "clock",
          "adapter": "clock-to-gate"
        },
        {
          "id": "c12",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in1"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in2"
          },
          "kind": "audio"
        },
        {
          "id": "c14",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c15",
          "from": {
            "node": "n13",
            "port": "out"
          },
          "to": {
            "node": "n14",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c16",
          "from": {
            "node": "n14",
            "port": "out"
          },
          "to": {
            "node": "n15",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c17",
          "from": {
            "node": "n15",
            "port": "out"
          },
          "to": {
            "node": "n16",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n14",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n16",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "rhythmic",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered",
        "percussion": "Synthesized sine transient with AD; not a mastered drum kit"
      }
    }
  },
  {
    "id": "acid-current",
    "name": "Acid Current",
    "subtitle": "움직이는 공진",
    "genre": "edm",
    "genreLabel": "EDM",
    "description": "래더 필터의 공진과 16스텝 베이스를 조합한 패치입니다.",
    "tags": [
      "acid",
      "resonance",
      "sequence"
    ],
    "difficulty": "intermediate",
    "bpm": 132,
    "key": "A minor",
    "seed": 431587,
    "color": "#c4bf9c",
    "art": "acid",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 31,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-acid-current",
      "name": "Acid Current",
      "presetId": "acid-current",
      "bpm": 132,
      "key": "A minor",
      "seed": 431587,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-saw",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 110,
            "volume": -21,
            "phase": 0
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-ladder",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 900,
            "resonance": 0.65,
            "drive": 1.4,
            "quality": "standard"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 1255,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 77
          }
        },
        {
          "id": "n05",
          "moduleId": "env-adsr",
          "x": 290,
          "y": 1255,
          "params": {
            "attack": 0.008,
            "decay": 0.18,
            "sustain": 0.35,
            "release": 0.25
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 1255,
          "params": {
            "bpm": 132,
            "division": 4,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "seq-step",
          "x": 790,
          "y": 1255,
          "params": {
            "length": 8,
            "gateLength": 0.45,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 45,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 52,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 57,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 55,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 52,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 48,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 50,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 52,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n08",
          "moduleId": "osc-sine",
          "x": 790,
          "y": 40,
          "params": {
            "frequency": 55,
            "volume": -16,
            "phase": 0
          }
        },
        {
          "id": "n09",
          "moduleId": "vca",
          "x": 40,
          "y": 445,
          "params": {
            "gain": 0.6,
            "smoothing": 0.005
          }
        },
        {
          "id": "n10",
          "moduleId": "env-ad",
          "x": 40,
          "y": 1660,
          "params": {
            "attack": 0.002,
            "decay": 0.23,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n11",
          "moduleId": "clock-divider",
          "x": 290,
          "y": 1660,
          "params": {
            "division": 4,
            "offset": 0,
            "width": 0.01
          }
        },
        {
          "id": "n12",
          "moduleId": "mixer",
          "x": 290,
          "y": 445,
          "params": {
            "level1": 0.6,
            "level2": 0.55,
            "level3": 0,
            "level4": 0,
            "master": 0.75
          }
        },
        {
          "id": "n13",
          "moduleId": "distortion",
          "x": 540,
          "y": 445,
          "params": {
            "drive": 0.2,
            "output": -6,
            "oversample": "2x",
            "wet": 0.5
          }
        },
        {
          "id": "n14",
          "moduleId": "delay",
          "x": 790,
          "y": 445,
          "params": {
            "time": 0.3409090909090909,
            "feedback": 0.38,
            "wet": 0.46
          }
        },
        {
          "id": "n15",
          "moduleId": "limiter",
          "x": 40,
          "y": 850,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n16",
          "moduleId": "output",
          "x": 290,
          "y": 850,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c07",
          "from": {
            "node": "n07",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c09",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c10",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c11",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "gate"
          },
          "kind": "clock",
          "adapter": "clock-to-gate"
        },
        {
          "id": "c12",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in1"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in2"
          },
          "kind": "audio"
        },
        {
          "id": "c14",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c15",
          "from": {
            "node": "n13",
            "port": "out"
          },
          "to": {
            "node": "n14",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c16",
          "from": {
            "node": "n14",
            "port": "out"
          },
          "to": {
            "node": "n15",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c17",
          "from": {
            "node": "n15",
            "port": "out"
          },
          "to": {
            "node": "n16",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n14",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n16",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "acid",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered",
        "percussion": "Synthesized sine transient with AD; not a mastered drum kit"
      }
    }
  },
  {
    "id": "afterhours",
    "name": "Afterhours",
    "subtitle": "새벽의 리듬",
    "genre": "edm",
    "genreLabel": "EDM",
    "description": "유클리드 타격과 차분한 시퀀스, 짧은 잔향으로 그루브를 만듭니다.",
    "tags": [
      "groove",
      "euclidean",
      "night"
    ],
    "difficulty": "advanced",
    "bpm": 118,
    "key": "D dorian",
    "seed": 439506,
    "color": "#afadd0",
    "art": "rhythmic",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 28,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-afterhours",
      "name": "Afterhours",
      "presetId": "afterhours",
      "bpm": 118,
      "key": "D dorian",
      "seed": 439506,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-wavetable",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 73.41619197935188,
            "position": 0.3,
            "volume": -21,
            "bank": "harmonic"
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 1255,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 100
          }
        },
        {
          "id": "n05",
          "moduleId": "env-adsr",
          "x": 290,
          "y": 1255,
          "params": {
            "attack": 0.008,
            "decay": 0.18,
            "sustain": 0.35,
            "release": 0.25
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 1255,
          "params": {
            "bpm": 118,
            "division": 4,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "seq-step",
          "x": 790,
          "y": 1255,
          "params": {
            "length": 8,
            "gateLength": 0.45,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 38,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 45,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 50,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 48,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 45,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 41,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 43,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 45,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n08",
          "moduleId": "osc-sine",
          "x": 790,
          "y": 40,
          "params": {
            "frequency": 55,
            "volume": -16,
            "phase": 0
          }
        },
        {
          "id": "n09",
          "moduleId": "vca",
          "x": 40,
          "y": 445,
          "params": {
            "gain": 0.6,
            "smoothing": 0.005
          }
        },
        {
          "id": "n10",
          "moduleId": "env-ad",
          "x": 40,
          "y": 1660,
          "params": {
            "attack": 0.002,
            "decay": 0.23,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n11",
          "moduleId": "clock-divider",
          "x": 290,
          "y": 1660,
          "params": {
            "division": 4,
            "offset": 0,
            "width": 0.01
          }
        },
        {
          "id": "n12",
          "moduleId": "mixer",
          "x": 290,
          "y": 445,
          "params": {
            "level1": 0.6,
            "level2": 0.55,
            "level3": 0,
            "level4": 0,
            "master": 0.75
          }
        },
        {
          "id": "n13",
          "moduleId": "delay-pingpong",
          "x": 540,
          "y": 445,
          "params": {
            "time": 0.375,
            "feedback": 0.4,
            "wet": 0.4
          }
        },
        {
          "id": "n14",
          "moduleId": "compressor",
          "x": 790,
          "y": 445,
          "params": {
            "threshold": -18,
            "ratio": 3,
            "attack": 0.01,
            "release": 0.25,
            "knee": 12
          }
        },
        {
          "id": "n15",
          "moduleId": "reverb",
          "x": 40,
          "y": 850,
          "params": {
            "decay": 3,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n16",
          "moduleId": "limiter",
          "x": 290,
          "y": 850,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n17",
          "moduleId": "output",
          "x": 540,
          "y": 850,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c07",
          "from": {
            "node": "n07",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c09",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c10",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c11",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "gate"
          },
          "kind": "clock",
          "adapter": "clock-to-gate"
        },
        {
          "id": "c12",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in1"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in2"
          },
          "kind": "audio"
        },
        {
          "id": "c14",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c15",
          "from": {
            "node": "n13",
            "port": "out"
          },
          "to": {
            "node": "n14",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c16",
          "from": {
            "node": "n14",
            "port": "out"
          },
          "to": {
            "node": "n15",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c17",
          "from": {
            "node": "n15",
            "port": "out"
          },
          "to": {
            "node": "n16",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c18",
          "from": {
            "node": "n16",
            "port": "out"
          },
          "to": {
            "node": "n17",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n15",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n17",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "rhythmic",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered",
        "percussion": "Synthesized sine transient with AD; not a mastered drum kit"
      }
    }
  },
  {
    "id": "airlock",
    "name": "Airlock",
    "subtitle": "에어록의 문",
    "genre": "sfx",
    "genreLabel": "효과음",
    "description": "노이즈의 짧은 분출과 대역 필터로 공압 장치의 질감을 설계합니다.",
    "tags": [
      "one-shot",
      "air",
      "mechanical"
    ],
    "difficulty": "beginner",
    "bpm": 60,
    "key": "Unpitched",
    "seed": 447425,
    "color": "#c8ad84",
    "art": "sfx",
    "estimatedDuration": "20초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "Note Input의 단발 트리거와 엔벌로프 길이를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 41,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-airlock",
      "name": "Airlock",
      "presetId": "airlock",
      "bpm": 60,
      "key": "Unpitched",
      "seed": 447425,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "noise",
          "x": 40,
          "y": 40,
          "params": {
            "color": "pink",
            "volume": -25,
            "seed": 447425
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 123
          }
        },
        {
          "id": "n05",
          "moduleId": "env-ad",
          "x": 290,
          "y": 850,
          "params": {
            "attack": 0.005,
            "decay": 1.2,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n06",
          "moduleId": "note-input",
          "x": 540,
          "y": 850,
          "params": {
            "octave": 0,
            "priority": "last",
            "legato": true
          }
        },
        {
          "id": "n07",
          "moduleId": "delay",
          "x": 790,
          "y": 40,
          "params": {
            "time": 0.75,
            "feedback": 0.38,
            "wet": 0.3
          }
        },
        {
          "id": "n08",
          "moduleId": "reverb",
          "x": 40,
          "y": 445,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n09",
          "moduleId": "limiter",
          "x": 290,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n10",
          "moduleId": "output",
          "x": 540,
          "y": 445,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c06",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c07",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c09",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n08",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n10",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "sfx",
        "renderSeconds": 20,
        "tailSeconds": 8,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered",
        "trigger": {
          "kind": "note-on",
          "pitch": 48,
          "velocity": 0.7,
          "timeSeconds": 0.1
        },
        "triggerPolicy": "One explicit audition trigger; no repeating clock"
      }
    }
  },
  {
    "id": "rising-tension",
    "name": "Rising Tension",
    "subtitle": "상승하는 긴장",
    "genre": "sfx",
    "genreLabel": "효과음",
    "description": "긴 AD와 고역 이동으로 영상 전환용 상승음을 설계합니다.",
    "tags": [
      "riser",
      "transition",
      "sweep"
    ],
    "difficulty": "intermediate",
    "bpm": 60,
    "key": "C minor",
    "seed": 455344,
    "color": "#cbb28b",
    "art": "riser",
    "estimatedDuration": "20초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 상승 엔벌로프의 깊이를 바꾸어 필터가 열리는 정도를 조절합니다.",
      "Note Input의 단발 트리거와 엔벌로프 길이를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 29,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-rising-tension",
      "name": "Rising Tension",
      "presetId": "rising-tension",
      "bpm": 60,
      "key": "C minor",
      "seed": 455344,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-saw",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 130.8127826502993,
            "volume": -21,
            "phase": 0
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0,
            "shape": "sine",
            "phase": 146
          }
        },
        {
          "id": "n05",
          "moduleId": "env-ad",
          "x": 290,
          "y": 850,
          "params": {
            "attack": 6,
            "decay": 4,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n06",
          "moduleId": "note-input",
          "x": 540,
          "y": 850,
          "params": {
            "octave": 0,
            "priority": "last",
            "legato": true
          }
        },
        {
          "id": "n07",
          "moduleId": "env-multi",
          "x": 790,
          "y": 850,
          "params": {
            "duration": 10,
            "depth": 0.69,
            "loop": false
          },
          "state": {
            "shape": [
              {
                "time": 0,
                "value": 0
              },
              {
                "time": 0.6,
                "value": 1
              },
              {
                "time": 1,
                "value": 0
              }
            ]
          }
        },
        {
          "id": "n08",
          "moduleId": "wavefolder",
          "x": 790,
          "y": 40,
          "params": {
            "fold": 2,
            "bias": 0,
            "output": -12,
            "wet": 1
          }
        },
        {
          "id": "n09",
          "moduleId": "reverb",
          "x": 40,
          "y": 445,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n10",
          "moduleId": "limiter",
          "x": 290,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n11",
          "moduleId": "output",
          "x": 540,
          "y": 445,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c04",
          "from": {
            "node": "n06",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c06",
          "from": {
            "node": "n06",
            "port": "gate"
          },
          "to": {
            "node": "n07",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c07",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": 0,
            "inMax": 1,
            "outMin": 250,
            "outMax": 10000,
            "curve": "log",
            "clamp": true
          }
        },
        {
          "id": "c08",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n01",
            "port": "detune"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": -7,
            "outMax": 7,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c09",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c10",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c11",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c12",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n07",
              "param": "depth",
              "min": 0.3,
              "max": 1,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n09",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n11",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "riser",
        "renderSeconds": 20,
        "tailSeconds": 8,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered",
        "trigger": {
          "kind": "note-on",
          "pitch": 48,
          "velocity": 0.7,
          "timeSeconds": 0.1
        },
        "triggerPolicy": "One explicit audition trigger; no repeating clock"
      }
    }
  },
  {
    "id": "impact-field",
    "name": "Impact Field",
    "subtitle": "충격의 잔상",
    "genre": "sfx",
    "genreLabel": "효과음",
    "description": "저음과 노이즈 타격을 섞고 공진과 확산을 더합니다.",
    "tags": [
      "impact",
      "sub",
      "cinematic"
    ],
    "difficulty": "intermediate",
    "bpm": 60,
    "key": "C2",
    "seed": 463263,
    "color": "#bda080",
    "art": "impact",
    "estimatedDuration": "20초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "Note Input의 단발 트리거와 엔벌로프 길이를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 23,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-impact-field",
      "name": "Impact Field",
      "presetId": "impact-field",
      "bpm": 60,
      "key": "C2",
      "seed": 463263,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-sine",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 130.8127826502993,
            "volume": -21,
            "phase": 0
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 1255,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 169
          }
        },
        {
          "id": "n05",
          "moduleId": "env-ad",
          "x": 290,
          "y": 1255,
          "params": {
            "attack": 0.005,
            "decay": 2.4,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n06",
          "moduleId": "note-input",
          "x": 540,
          "y": 1255,
          "params": {
            "octave": 0,
            "priority": "last",
            "legato": true
          }
        },
        {
          "id": "n07",
          "moduleId": "osc-sine",
          "x": 790,
          "y": 40,
          "params": {
            "frequency": 45,
            "volume": -16,
            "phase": 0
          }
        },
        {
          "id": "n08",
          "moduleId": "vca",
          "x": 40,
          "y": 445,
          "params": {
            "gain": 0.6,
            "smoothing": 0.005
          }
        },
        {
          "id": "n09",
          "moduleId": "env-ad",
          "x": 790,
          "y": 1255,
          "params": {
            "attack": 0.002,
            "decay": 1.2,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n10",
          "moduleId": "mixer",
          "x": 290,
          "y": 445,
          "params": {
            "level1": 0.6,
            "level2": 0.55,
            "level3": 0,
            "level4": 0,
            "master": 0.75
          }
        },
        {
          "id": "n11",
          "moduleId": "filter-comb",
          "x": 540,
          "y": 445,
          "params": {
            "frequency": 68,
            "feedback": 0.72,
            "damping": 0.3,
            "wet": 0.6
          }
        },
        {
          "id": "n12",
          "moduleId": "allpass",
          "x": 790,
          "y": 445,
          "params": {
            "time": 0.017,
            "coefficient": 0.6,
            "wet": 1
          }
        },
        {
          "id": "n13",
          "moduleId": "reverb",
          "x": 40,
          "y": 850,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n14",
          "moduleId": "limiter",
          "x": 290,
          "y": 850,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n15",
          "moduleId": "output",
          "x": 540,
          "y": 850,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c06",
          "from": {
            "node": "n06",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c07",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c08",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c09",
          "from": {
            "node": "n06",
            "port": "gate"
          },
          "to": {
            "node": "n09",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c10",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in1"
          },
          "kind": "audio"
        },
        {
          "id": "c11",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in2"
          },
          "kind": "audio"
        },
        {
          "id": "c12",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c14",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c15",
          "from": {
            "node": "n13",
            "port": "out"
          },
          "to": {
            "node": "n14",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c16",
          "from": {
            "node": "n14",
            "port": "out"
          },
          "to": {
            "node": "n15",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n13",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n15",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "impact",
        "renderSeconds": 20,
        "tailSeconds": 8,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered",
        "trigger": {
          "kind": "note-on",
          "pitch": 36,
          "velocity": 0.7,
          "timeSeconds": 0.1
        },
        "triggerPolicy": "One explicit audition trigger; no repeating clock",
        "percussion": "Synthesized sine transient with AD; not a mastered drum kit"
      }
    }
  },
  {
    "id": "rain-circuit",
    "name": "Rain Circuit",
    "subtitle": "회로 속 빗소리",
    "genre": "synthetic",
    "genreLabel": "합성음",
    "description": "노이즈를 대역 제한하고 천천히 흔들어 인공적인 비를 만듭니다.",
    "tags": [
      "noise",
      "rain",
      "texture"
    ],
    "difficulty": "beginner",
    "bpm": 60,
    "key": "Unpitched",
    "seed": 471182,
    "color": "#89bcb0",
    "art": "texture",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 40,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-rain-circuit",
      "name": "Rain Circuit",
      "presetId": "rain-circuit",
      "bpm": 60,
      "key": "Unpitched",
      "seed": 471182,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "noise",
          "x": 40,
          "y": 40,
          "params": {
            "color": "pink",
            "volume": -25,
            "seed": 471182
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-bandpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 2200,
            "q": 1.2,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.6,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 192
          }
        },
        {
          "id": "n05",
          "moduleId": "delay-mod",
          "x": 790,
          "y": 40,
          "params": {
            "time": 0.08,
            "rate": 0.15,
            "depth": 0.005,
            "feedback": 0.25,
            "wet": 0.4
          }
        },
        {
          "id": "n06",
          "moduleId": "reverb",
          "x": 40,
          "y": 445,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n07",
          "moduleId": "limiter",
          "x": 290,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n08",
          "moduleId": "output",
          "x": 540,
          "y": 445,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c05",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n06",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c06",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c07",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n06",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n08",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "texture",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "electric-choir",
    "name": "Electric Choir",
    "subtitle": "전기의 합창",
    "genre": "synthetic",
    "genreLabel": "합성음",
    "description": "웨이브테이블과 대역 필터, 코러스로 모음 같은 질감을 만듭니다.",
    "tags": [
      "formant",
      "vowel-like",
      "pad"
    ],
    "difficulty": "intermediate",
    "bpm": 58,
    "key": "G minor",
    "seed": 479101,
    "color": "#93c2b4",
    "art": "atmos",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 32,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-electric-choir",
      "name": "Electric Choir",
      "presetId": "electric-choir",
      "bpm": 58,
      "key": "G minor",
      "seed": 479101,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-wavetable",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 195.99771799087463,
            "position": 0.3,
            "volume": -21,
            "bank": "harmonic"
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 215
          }
        },
        {
          "id": "n05",
          "moduleId": "env-adsr",
          "x": 290,
          "y": 850,
          "params": {
            "attack": 2.8,
            "decay": 1.5,
            "sustain": 0.6,
            "release": 7
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 850,
          "params": {
            "bpm": 58,
            "division": 1,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "clock-divider",
          "x": 790,
          "y": 850,
          "params": {
            "division": 8,
            "offset": 0,
            "width": 0.04
          }
        },
        {
          "id": "n08",
          "moduleId": "seq-step",
          "x": 40,
          "y": 1255,
          "params": {
            "length": 4,
            "gateLength": 0.8,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 55,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 62,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 69,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 63,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n09",
          "moduleId": "filter-bandpass",
          "x": 790,
          "y": 40,
          "params": {
            "frequency": 900,
            "q": 2.2,
            "rolloff": "-12"
          }
        },
        {
          "id": "n10",
          "moduleId": "chorus",
          "x": 40,
          "y": 445,
          "params": {
            "rate": 0.7,
            "depth": 0.5,
            "delayTime": 3.5,
            "wet": 0.35
          }
        },
        {
          "id": "n11",
          "moduleId": "reverb",
          "x": 290,
          "y": 445,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n12",
          "moduleId": "limiter",
          "x": 540,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n13",
          "moduleId": "output",
          "x": 790,
          "y": 445,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c07",
          "from": {
            "node": "n08",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c09",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c10",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c11",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c12",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n11",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n13",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "atmos",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "crystal-resonance",
    "name": "Crystal Resonance",
    "subtitle": "결정의 공명",
    "genre": "synthetic",
    "genreLabel": "합성음",
    "description": "FM과 콤 필터로 음정이 있는 반짝이는 질감을 만듭니다.",
    "tags": [
      "resonator",
      "fm",
      "crystal"
    ],
    "difficulty": "advanced",
    "bpm": 76,
    "key": "E minor pentatonic",
    "seed": 487020,
    "color": "#a3c7bc",
    "art": "generative",
    "estimatedDuration": "120초 설계",
    "guide": [
      "음원 모듈에서 시작해 주황색 오디오 경로를 따라가 보세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "난수 seed와 음계, 확률을 함께 저장하면 같은 구조를 다시 만들 수 있습니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 16,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-crystal-resonance",
      "name": "Crystal Resonance",
      "presetId": "crystal-resonance",
      "bpm": 76,
      "key": "E minor pentatonic",
      "seed": 487020,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "osc-fm",
          "x": 40,
          "y": 40,
          "params": {
            "frequency": 164.81377845643496,
            "harmonicity": 2.01,
            "modulationIndex": 1.4,
            "volume": -21
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 238
          }
        },
        {
          "id": "n05",
          "moduleId": "env-ad",
          "x": 290,
          "y": 850,
          "params": {
            "attack": 0.03,
            "decay": 2.8,
            "peak": 1,
            "curve": "exponential"
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 850,
          "params": {
            "bpm": 76,
            "division": 1,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "clock-divider",
          "x": 790,
          "y": 850,
          "params": {
            "division": 2,
            "offset": 0,
            "width": 0.04
          }
        },
        {
          "id": "n08",
          "moduleId": "random",
          "x": 40,
          "y": 1255,
          "params": {
            "min": 0,
            "max": 1,
            "seed": 487020
          }
        },
        {
          "id": "n09",
          "moduleId": "quantizer",
          "x": 290,
          "y": 1255,
          "params": {
            "root": 4,
            "scale": "minorPentatonic",
            "hysteresis": 0.05
          }
        },
        {
          "id": "n10",
          "moduleId": "chance",
          "x": 540,
          "y": 1255,
          "params": {
            "probability": 0.61,
            "seed": 487021
          }
        },
        {
          "id": "n11",
          "moduleId": "filter-comb",
          "x": 790,
          "y": 40,
          "params": {
            "frequency": 220,
            "feedback": 0.72,
            "damping": 0.3,
            "wet": 0.6
          }
        },
        {
          "id": "n12",
          "moduleId": "pitch-shift",
          "x": 40,
          "y": 445,
          "params": {
            "shift": 7,
            "windowSize": 0.1,
            "feedback": 0,
            "wet": 1
          }
        },
        {
          "id": "n13",
          "moduleId": "reverb",
          "x": 290,
          "y": 445,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n14",
          "moduleId": "limiter",
          "x": 540,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n15",
          "moduleId": "output",
          "x": 790,
          "y": 445,
          "params": {
            "volume": -10,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "gate"
          },
          "kind": "clock",
          "adapter": "clock-to-gate"
        },
        {
          "id": "c07",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "cv",
          "adapter": "cv-to-pitch",
          "mapping": {
            "inMin": 0,
            "inMax": 1,
            "outMin": 52,
            "outMax": 76,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c08",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c09",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "gate"
          },
          "kind": "clock",
          "adapter": "clock-to-gate"
        },
        {
          "id": "c10",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c11",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c12",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c14",
          "from": {
            "node": "n13",
            "port": "out"
          },
          "to": {
            "node": "n14",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c15",
          "from": {
            "node": "n14",
            "port": "out"
          },
          "to": {
            "node": "n15",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n13",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "발생 밀도",
          "value": 0.55,
          "targets": [
            {
              "node": "n10",
              "param": "probability",
              "min": 0.2,
              "max": 0.95,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "generative",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "memory-fragments",
    "name": "Memory Fragments",
    "subtitle": "기억의 조각",
    "genre": "sample",
    "genreLabel": "샘플 기반",
    "description": "직접 선택한 짧은 녹음을 음표 단위로 잘라 이어 붙입니다.",
    "tags": [
      "user-sample",
      "slices",
      "memory"
    ],
    "difficulty": "beginner",
    "bpm": 70,
    "key": "C major",
    "seed": 494939,
    "color": "#c0bc9a",
    "art": "sample",
    "estimatedDuration": "120초 설계",
    "guide": [
      "샘플 자산에서 사용 권한이 있는 파일을 연결하고 재생하세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": true,
    "monitorGainDb": 30,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-memory-fragments",
      "name": "Memory Fragments",
      "presetId": "memory-fragments",
      "bpm": 70,
      "key": "C major",
      "seed": 494939,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "sampler",
          "x": 40,
          "y": 40,
          "params": {
            "rate": 1,
            "start": 0,
            "end": 1,
            "loop": false,
            "volume": -20
          },
          "state": {
            "assetRef": "asset-memory-fragments",
            "rootNote": 60
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 261
          }
        },
        {
          "id": "n05",
          "moduleId": "env-adsr",
          "x": 290,
          "y": 850,
          "params": {
            "attack": 2.8,
            "decay": 1.5,
            "sustain": 0.6,
            "release": 7
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 850,
          "params": {
            "bpm": 70,
            "division": 1,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "clock-divider",
          "x": 790,
          "y": 850,
          "params": {
            "division": 8,
            "offset": 0,
            "width": 0.04
          }
        },
        {
          "id": "n08",
          "moduleId": "seq-step",
          "x": 40,
          "y": 1255,
          "params": {
            "length": 4,
            "gateLength": 0.8,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 48,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 55,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 62,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 57,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n09",
          "moduleId": "delay",
          "x": 790,
          "y": 40,
          "params": {
            "time": 0.6428571428571428,
            "feedback": 0.38,
            "wet": 0.3
          }
        },
        {
          "id": "n10",
          "moduleId": "reverb",
          "x": 40,
          "y": 445,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n11",
          "moduleId": "limiter",
          "x": 290,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n12",
          "moduleId": "output",
          "x": 540,
          "y": 445,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c07",
          "from": {
            "node": "n08",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c09",
          "from": {
            "node": "n08",
            "port": "gate"
          },
          "to": {
            "node": "n01",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c10",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c11",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c12",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n10",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n12",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [
        {
          "id": "asset-memory-fragments",
          "name": "사용자가 선택한 짧은 WAV/오디오 클립",
          "required": true,
          "role": "sampler source",
          "license": "User-provided; confirm permission before redistribution",
          "sha256": null
        }
      ],
      "performance": {
        "strategy": "sample",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "granular-coast",
    "name": "Granular Coast",
    "subtitle": "그레인의 해안",
    "genre": "sample",
    "genreLabel": "샘플 기반",
    "description": "환경음을 작은 그레인으로 흩뜨려 지속적인 질감으로 펼칩니다.",
    "tags": [
      "user-sample",
      "grains",
      "field-recording"
    ],
    "difficulty": "advanced",
    "bpm": 48,
    "key": "Unpitched",
    "seed": 502858,
    "color": "#b0bea1",
    "art": "granular",
    "estimatedDuration": "120초 설계",
    "guide": [
      "샘플 자산에서 사용 권한이 있는 파일을 연결하고 재생하세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": true,
    "monitorGainDb": 32,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-granular-coast",
      "name": "Granular Coast",
      "presetId": "granular-coast",
      "bpm": 48,
      "key": "Unpitched",
      "seed": 502858,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "sampler",
          "x": 40,
          "y": 40,
          "params": {
            "rate": 1,
            "start": 0,
            "end": 1,
            "loop": true,
            "volume": -20
          },
          "state": {
            "assetRef": "asset-granular-coast",
            "rootNote": 60
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.6,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 284
          }
        },
        {
          "id": "n05",
          "moduleId": "note-input",
          "x": 290,
          "y": 850,
          "params": {
            "octave": 0,
            "priority": "last",
            "legato": true
          }
        },
        {
          "id": "n06",
          "moduleId": "granular",
          "x": 790,
          "y": 40,
          "params": {
            "grainSize": 0.15,
            "density": 12,
            "position": 0.5,
            "spread": 0.3,
            "pitch": 0,
            "wet": 0.6
          },
          "state": {
            "sourceMode": "live",
            "bufferSeconds": 4,
            "seed": 502860
          }
        },
        {
          "id": "n07",
          "moduleId": "reverb",
          "x": 40,
          "y": 445,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n08",
          "moduleId": "limiter",
          "x": 290,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n09",
          "moduleId": "output",
          "x": 540,
          "y": 445,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "gate"
          },
          "to": {
            "node": "n01",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c05",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n06",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c06",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c07",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n07",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n09",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [
        {
          "id": "asset-granular-coast",
          "name": "직접 녹음한 환경음 10~30초",
          "required": true,
          "role": "granular source",
          "license": "User-provided; confirm permission before redistribution",
          "sha256": null
        }
      ],
      "performance": {
        "strategy": "granular",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered",
        "trigger": {
          "kind": "note-on",
          "pitch": 60,
          "velocity": 0.7,
          "timeSeconds": 0.1,
          "durationSeconds": 120
        },
        "triggerPolicy": "Explicit transport-start sustained gate; release when source section ends"
      }
    }
  },
  {
    "id": "tape-postcard",
    "name": "Tape Postcard",
    "subtitle": "테이프 엽서",
    "genre": "sample",
    "genreLabel": "샘플 기반",
    "description": "사용자 루프의 속도와 지연을 바꾸어 느슨한 콜라주를 만듭니다.",
    "tags": [
      "user-sample",
      "loop",
      "collage"
    ],
    "difficulty": "intermediate",
    "bpm": 82,
    "key": "Source dependent",
    "seed": 510777,
    "color": "#c9bda4",
    "art": "sample",
    "estimatedDuration": "120초 설계",
    "guide": [
      "샘플 자산에서 사용 권한이 있는 파일을 연결하고 재생하세요.",
      "밝기는 LFO의 중심값을 바꾸어 연결된 필터의 동작 범위를 이동합니다.",
      "공간과 움직임 매크로를 바꾸고 실제 대상 파라미터를 확인합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": true,
    "monitorGainDb": 34,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-tape-postcard",
      "name": "Tape Postcard",
      "presetId": "tape-postcard",
      "bpm": 82,
      "key": "Source dependent",
      "seed": 510777,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "sampler",
          "x": 40,
          "y": 40,
          "params": {
            "rate": 1,
            "start": 0,
            "end": 1,
            "loop": true,
            "volume": -20
          },
          "state": {
            "assetRef": "asset-tape-postcard",
            "rootNote": 60
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 307
          }
        },
        {
          "id": "n05",
          "moduleId": "env-adsr",
          "x": 290,
          "y": 850,
          "params": {
            "attack": 2.8,
            "decay": 1.5,
            "sustain": 0.6,
            "release": 7
          }
        },
        {
          "id": "n06",
          "moduleId": "clock",
          "x": 540,
          "y": 850,
          "params": {
            "bpm": 82,
            "division": 1,
            "swing": 0,
            "width": 0.01
          }
        },
        {
          "id": "n07",
          "moduleId": "clock-divider",
          "x": 790,
          "y": 850,
          "params": {
            "division": 8,
            "offset": 0,
            "width": 0.04
          }
        },
        {
          "id": "n08",
          "moduleId": "seq-step",
          "x": 40,
          "y": 1255,
          "params": {
            "length": 4,
            "gateLength": 0.8,
            "transpose": 0
          },
          "state": {
            "steps": [
              {
                "pitch": 48,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              },
              {
                "pitch": 55,
                "enabled": true,
                "velocity": 0.65,
                "tie": false
              },
              {
                "pitch": 62,
                "enabled": true,
                "velocity": 0.75,
                "tie": false
              },
              {
                "pitch": 57,
                "enabled": true,
                "velocity": 0.55,
                "tie": false
              }
            ]
          }
        },
        {
          "id": "n09",
          "moduleId": "delay-mod",
          "x": 790,
          "y": 40,
          "params": {
            "time": 0.08,
            "rate": 0.15,
            "depth": 0.005,
            "feedback": 0.25,
            "wet": 0.4
          }
        },
        {
          "id": "n10",
          "moduleId": "chorus",
          "x": 40,
          "y": 445,
          "params": {
            "rate": 0.7,
            "depth": 0.5,
            "delayTime": 3.5,
            "wet": 0.35
          }
        },
        {
          "id": "n11",
          "moduleId": "reverb",
          "x": 290,
          "y": 445,
          "params": {
            "decay": 10,
            "preDelay": 0.04,
            "wet": 0.46
          }
        },
        {
          "id": "n12",
          "moduleId": "limiter",
          "x": 540,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n13",
          "moduleId": "output",
          "x": 790,
          "y": 445,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 200,
            "outMax": 3600,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "gain"
          },
          "kind": "cv"
        },
        {
          "id": "c05",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c06",
          "from": {
            "node": "n07",
            "port": "out"
          },
          "to": {
            "node": "n08",
            "port": "clock"
          },
          "kind": "clock"
        },
        {
          "id": "c07",
          "from": {
            "node": "n08",
            "port": "pitch"
          },
          "to": {
            "node": "n01",
            "port": "pitch"
          },
          "kind": "pitch"
        },
        {
          "id": "c08",
          "from": {
            "node": "n08",
            "port": "gate"
          },
          "to": {
            "node": "n05",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c09",
          "from": {
            "node": "n08",
            "port": "gate"
          },
          "to": {
            "node": "n01",
            "port": "gate"
          },
          "kind": "gate"
        },
        {
          "id": "c10",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n09",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c11",
          "from": {
            "node": "n09",
            "port": "out"
          },
          "to": {
            "node": "n10",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c12",
          "from": {
            "node": "n10",
            "port": "out"
          },
          "to": {
            "node": "n11",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c13",
          "from": {
            "node": "n11",
            "port": "out"
          },
          "to": {
            "node": "n12",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c14",
          "from": {
            "node": "n12",
            "port": "out"
          },
          "to": {
            "node": "n13",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n11",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n13",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [
        {
          "id": "asset-tape-postcard",
          "name": "사용자가 선택한 짧은 WAV/오디오 클립",
          "required": true,
          "role": "sampler source",
          "license": "User-provided; confirm permission before redistribution",
          "sha256": null
        }
      ],
      "performance": {
        "strategy": "sample",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "mono per oscillator; independent sources are distinct voices",
        "audioStatus": "not-rendered"
      }
    }
  },
  {
    "id": "quiet-architecture-piano",
    "name": "Quiet Architecture · Piano",
    "subtitle": "낮은 피아노와 긴 잔향",
    "genre": "ambient",
    "genreLabel": "엠비언트",
    "description": "실제 그랜드 피아노 녹음으로 낮은 진행과 뜸하게 이어지는 선율을 연주합니다.",
    "tags": [
      "piano",
      "acoustic",
      "slow"
    ],
    "difficulty": "beginner",
    "bpm": 60,
    "key": "C major",
    "seed": 518696,
    "color": "#b4c6a1",
    "art": "piano",
    "estimatedDuration": "120초 설계",
    "guide": [
      "재생을 누르면 내장 피아노 녹음으로 48박의 선율과 저음 구절을 연주합니다.",
      "밝기는 피아노의 고음을, 공간은 방의 잔향을 조절합니다.",
      "템포를 바꾸면 새 속도로 구절을 처음부터 연주합니다.",
      "편집한 구성은 패치 저장으로 보관하고, 소리는 오디오 저장에서 WAV로 내보내세요."
    ],
    "assetsRequired": false,
    "monitorGainDb": 24,
    "patch": {
      "schemaVersion": "1.0.0",
      "id": "patch-quiet-architecture-piano",
      "name": "Quiet Architecture · Piano",
      "presetId": "quiet-architecture-piano",
      "bpm": 60,
      "key": "C major",
      "seed": 518696,
      "nodes": [
        {
          "id": "n01",
          "moduleId": "sampler",
          "x": 40,
          "y": 40,
          "params": {
            "rate": 1,
            "start": 0,
            "end": 1,
            "loop": false,
            "volume": -5
          },
          "state": {
            "instrument": "salamander-grand-v3",
            "pattern": {
              "beats": 48,
              "notes": [
                {
                  "beat": 0,
                  "pitch": 36,
                  "velocity": 0.61,
                  "duration": 6.5
                },
                {
                  "beat": 0.33,
                  "pitch": 48,
                  "velocity": 0.67,
                  "duration": 3.4
                },
                {
                  "beat": 4,
                  "pitch": 55,
                  "velocity": 0.57,
                  "duration": 3.3
                },
                {
                  "beat": 8,
                  "pitch": 43,
                  "velocity": 0.43,
                  "duration": 4.7
                },
                {
                  "beat": 12,
                  "pitch": 60,
                  "velocity": 0.52,
                  "duration": 3.8
                },
                {
                  "beat": 12.2,
                  "pitch": 67,
                  "velocity": 0.34,
                  "duration": 2.7
                },
                {
                  "beat": 16,
                  "pitch": 40,
                  "velocity": 0.54,
                  "duration": 6
                },
                {
                  "beat": 16.4,
                  "pitch": 52,
                  "velocity": 0.58,
                  "duration": 4.2
                },
                {
                  "beat": 24,
                  "pitch": 45,
                  "velocity": 0.56,
                  "duration": 6
                },
                {
                  "beat": 24.28,
                  "pitch": 57,
                  "velocity": 0.57,
                  "duration": 3.8
                },
                {
                  "beat": 28,
                  "pitch": 62,
                  "velocity": 0.54,
                  "duration": 3.6
                },
                {
                  "beat": 32,
                  "pitch": 41,
                  "velocity": 0.48,
                  "duration": 5.6
                },
                {
                  "beat": 32.6,
                  "pitch": 60,
                  "velocity": 0.4,
                  "duration": 3
                },
                {
                  "beat": 36,
                  "pitch": 55,
                  "velocity": 0.54,
                  "duration": 3.2
                },
                {
                  "beat": 40,
                  "pitch": 43,
                  "velocity": 0.47,
                  "duration": 5.5
                },
                {
                  "beat": 40.3,
                  "pitch": 64,
                  "velocity": 0.56,
                  "duration": 4.2
                }
              ]
            }
          }
        },
        {
          "id": "n02",
          "moduleId": "filter-lowpass",
          "x": 290,
          "y": 40,
          "params": {
            "frequency": 1600,
            "q": 0.8,
            "rolloff": "-12"
          }
        },
        {
          "id": "n03",
          "moduleId": "vca",
          "x": 540,
          "y": 40,
          "params": {
            "gain": 0.75,
            "smoothing": 0.005
          }
        },
        {
          "id": "n04",
          "moduleId": "lfo",
          "x": 40,
          "y": 850,
          "params": {
            "frequency": 0.027,
            "depth": 0.19,
            "offset": 0.07,
            "shape": "sine",
            "phase": 330
          }
        },
        {
          "id": "n05",
          "moduleId": "reverb",
          "x": 790,
          "y": 40,
          "params": {
            "decay": 8.4,
            "preDelay": 0.044,
            "wet": 0.46
          }
        },
        {
          "id": "n06",
          "moduleId": "limiter",
          "x": 40,
          "y": 445,
          "params": {
            "threshold": -1,
            "release": 0.1
          }
        },
        {
          "id": "n07",
          "moduleId": "output",
          "x": 290,
          "y": 445,
          "params": {
            "volume": -13.2,
            "muted": false
          }
        }
      ],
      "connections": [
        {
          "id": "c01",
          "from": {
            "node": "n01",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c02",
          "from": {
            "node": "n02",
            "port": "out"
          },
          "to": {
            "node": "n03",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c03",
          "from": {
            "node": "n04",
            "port": "out"
          },
          "to": {
            "node": "n02",
            "port": "cutoff"
          },
          "kind": "cv",
          "adapter": "cv-range",
          "mapping": {
            "inMin": -1,
            "inMax": 1,
            "outMin": 700,
            "outMax": 8500,
            "curve": "linear",
            "clamp": true
          }
        },
        {
          "id": "c04",
          "from": {
            "node": "n03",
            "port": "out"
          },
          "to": {
            "node": "n05",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c05",
          "from": {
            "node": "n05",
            "port": "out"
          },
          "to": {
            "node": "n06",
            "port": "in"
          },
          "kind": "audio"
        },
        {
          "id": "c06",
          "from": {
            "node": "n06",
            "port": "out"
          },
          "to": {
            "node": "n07",
            "port": "in"
          },
          "kind": "audio"
        }
      ],
      "macros": [
        {
          "id": "brightness",
          "name": "밝기",
          "value": 0.55,
          "targets": [
            {
              "node": "n04",
              "param": "offset",
              "min": -0.7,
              "max": 0.7,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "space",
          "name": "공간",
          "value": 0.55,
          "targets": [
            {
              "node": "n05",
              "param": "wet",
              "min": 0.05,
              "max": 0.8,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "movement",
          "name": "움직임",
          "value": 0.35,
          "targets": [
            {
              "node": "n04",
              "param": "frequency",
              "min": 0.008,
              "max": 0.25,
              "curve": "log"
            },
            {
              "node": "n04",
              "param": "depth",
              "min": 0.05,
              "max": 0.45,
              "curve": "linear"
            }
          ]
        },
        {
          "id": "density",
          "name": "존재감",
          "value": 0.55,
          "targets": [
            {
              "node": "n07",
              "param": "volume",
              "min": -22,
              "max": -6,
              "curve": "linear"
            }
          ]
        }
      ],
      "assets": [],
      "performance": {
        "strategy": "piano",
        "renderSeconds": 120,
        "tailSeconds": 16,
        "notePolicy": "MIDI semitones; sample-indexed events; seeded randomness",
        "voicePolicy": "Recorded piano notes with independent attacks and releases",
        "audioStatus": "not-rendered"
      }
    }
  }
];
