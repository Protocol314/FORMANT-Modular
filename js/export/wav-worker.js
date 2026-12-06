'use strict';
importScripts('wav-encoder.js');

self.onmessage = ({data:{samples, format}}) => {
  try {
    const bytes = self.FormantWav.encodeChunk(samples, format);
    self.postMessage({bytes}, [bytes]);
  } catch (error) {
    self.postMessage({error:error.message});
  }
};
