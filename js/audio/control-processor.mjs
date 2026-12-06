import { CONTROL_SLOTS, createControlBlock } from '../dsp/control-block.mjs';
import { createAdvancedBlock } from '../dsp/advanced-block.mjs';
import { createSampleBlock, SAMPLE_SLOTS } from '../dsp/sample-block.mjs';

const runParameter = {name:'run', defaultValue:0, minValue:0, maxValue:1, automationRate:'a-rate'};

class FormantControlProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      runParameter,
      ...CONTROL_SLOTS.map(name => ({name, defaultValue:0, automationRate:'a-rate'})),
    ];
  }

  constructor({processorOptions}) {
    super();
    this.control = createControlBlock(processorOptions, sampleRate);
    this.port.onmessage = event => this.control.receive(event.data);
  }

  process(inputs, outputs, parameters) {
    return this.control.processBlock(inputs, outputs, parameters, currentFrame);
  }
}

registerProcessor('formant-m3-control', FormantControlProcessor);

class FormantAdvancedProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [runParameter]; }

  constructor({processorOptions}) {
    super();
    this.advanced = createAdvancedBlock(processorOptions, sampleRate);
    this.port.onmessage = event => this.advanced.receive(event.data);
  }

  process(inputs, outputs, parameters) {
    return this.advanced.processBlock(inputs, outputs, parameters, currentFrame);
  }
}

registerProcessor('formant-m5-advanced', FormantAdvancedProcessor);

class FormantSampleProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [runParameter, {...runParameter, name:'excite'},
      ...SAMPLE_SLOTS.map(name => ({name, defaultValue:0, automationRate:'a-rate'}))];
  }

  constructor({processorOptions}) {
    super();
    this.sample = createSampleBlock(processorOptions, sampleRate);
    this.port.onmessage = event => this.sample.receive(event.data);
  }

  process(inputs, outputs, parameters) {
    return this.sample.processBlock(inputs, outputs, parameters, currentFrame);
  }
}

registerProcessor('formant-m6-sample', FormantSampleProcessor);
