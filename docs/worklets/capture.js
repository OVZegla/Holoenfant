// Capture micro : regroupe les échantillons par blocs de 1024 et les envoie au thread principal.
// Rien n'est enregistré : les blocs servent à détecter la parole puis sont transcrits et oubliés.
class NinoCapture extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(1024); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      for (let i = 0; i < ch.length; i++) {
        this.buf[this.n++] = ch[i];
        if (this.n === this.buf.length) { this.port.postMessage(this.buf); this.buf = new Float32Array(1024); this.n = 0; }
      }
    }
    return true;
  }
}
registerProcessor('nino-capture', NinoCapture);
