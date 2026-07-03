// leaflet-global.ts
// Plugins do Leaflet (ex.: leaflet.markercluster) assumem que `L` existe como
// variavel GLOBAL. Com bundling ESM, `import L from "leaflet"` cria apenas um
// binding local do modulo — nao coloca nada em globalThis.L. Ao avaliar o plugin,
// o bundle bate em `ReferenceError: L is not defined` e o React nao chega a
// montar (tela preta em TODAS as rotas, nao so no mapa).
//
// Este modulo expoe o Leaflet no escopo global e DEVE ser importado ANTES de
// qualquer plugin. Precisa ficar num arquivo SEPARADO: dentro de um mesmo modulo
// os imports estaticos sao icados (hoisted) e o plugin rodaria antes da
// atribuicao. Como este modulo e importado antes do plugin em mapa/index.tsx, a
// ordem de avaliacao entre modulos garante que globalThis.L ja esteja definido.
import L from "leaflet";

if (typeof globalThis !== "undefined") {
  (globalThis as unknown as { L?: typeof L }).L = L;
}

export { L };
export default L;
