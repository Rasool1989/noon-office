/* Noon Writer — Arabic spelling worker: Hunspell (WebAssembly) with the Ayaspell Arabic dictionary.
   Runs after hunspell-glue.js in the same worker script. Messages: init, check, suggest, add. */
(function () {
  'use strict';
  let M = null, H = 0;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const str = (s) => { const b = enc.encode(s); const p = M._malloc(b.length + 1); M.HEAPU8.set(b, p); M.HEAPU8[p + b.length] = 0; return p; };
  const read = (p) => { let e = p; const h = M.HEAPU8; while (h[e]) e++; return dec.decode(h.subarray(p, e)); };
  const gunzip = async (bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const list = (fn, word) => {
    const w = str(word), out = M._malloc(4);
    const n = fn(H, out, w);
    const res = [];
    if (n > 0) { const lp = M.HEAPU32[out >> 2]; for (let i = 0; i < n; i++) res.push(read(M.HEAPU32[(lp >> 2) + i])); M._Hunspell_free_list(H, out, n); }
    M._free(out); M._free(w);
    return res;
  };
  // in a worker: self; on a page (fallback): the stand-in port Noon set up before loading this file
  const PORT = typeof window === 'object' && window.__noonSpellPort ? window.__noonSpellPort : null;
  const send = (m) => PORT ? PORT.deliver(m) : self.postMessage(m);
  const handler = async (e) => {
    const { id, op } = e.data;
    try {
      let result = null;
      if (op === 'init') {
        M = await self.HunspellModule({ wasmBinary: e.data.wasm, print() {}, printErr() {} });
        const dic = e.data.dicGz ? await gunzip(e.data.dicGz) : e.data.dic;
        M.FS.writeFile('/ar.aff', e.data.aff);
        M.FS.writeFile('/ar.dic', dic);
        const a = str('/ar.aff'), d = str('/ar.dic');
        H = M._Hunspell_create(a, d);
        M._free(a); M._free(d);
        M.FS.unlink('/ar.aff'); M.FS.unlink('/ar.dic');
        if (!H) throw new Error('Hunspell could not load the dictionary');
        for (const w of e.data.custom || []) { const p = str(w); M._Hunspell_add(H, p); M._free(p); }
        result = true;
      } else if (op === 'check') {
        result = e.data.words.map(w => { const p = str(w); const ok = M._Hunspell_spell(H, p); M._free(p); return !!ok; });
      } else if (op === 'suggest') {
        result = list(M._Hunspell_suggest, e.data.word);
      } else if (op === 'add') {
        const p = str(e.data.word); M._Hunspell_add(H, p); M._free(p); result = true;
      }
      send({ id, result });
    } catch (err) { send({ id, error: String(err && err.message || err) }); }
  };
  if (PORT) PORT.handle = handler; else self.onmessage = handler;
})();
