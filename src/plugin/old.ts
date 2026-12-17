// O SketchUp traz o próprio navegador, que nas versões antigas não tem estas funções.
if (!Array.prototype.at) {
  Object.defineProperty(Array.prototype, 'at', {
    configurable: true, writable: true,
    value(this: unknown[], index: number) { return this[index < 0 ? this.length + index : index] },
  })
}
if (!crypto.randomUUID) {
  crypto.randomUUID = () => '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (digit) =>
    (Number(digit) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(digit) / 4)))).toString(16)) as ReturnType<Crypto['randomUUID']>
}

// O aviso de saída do estúdio travaria o fechamento da janela dentro do SketchUp.
window.addEventListener('beforeunload', (event) => event.stopImmediatePropagation(), true)

export {}
