// Liga o programa (WebAssembly) e sabe carregar as mãos 3D.
import iniciar from "./digitar.js";

iniciar({ module_or_path: "digitar_bg.wasm" }).catch(e => {
  console.error(e);
  document.getElementById("vista").textContent = "Não foi possível abrir o DIGITAR neste navegador. Atualize o navegador e tente de novo.";
});

const script = src => new Promise((ok, falhou) => {
  const s = document.createElement("script");
  Object.assign(s, { src, onload: ok, onerror: falhou });
  document.head.append(s);
});

// As mãos pesam mais que o resto do programa: só carregam na primeira vez em que aparecem.
window.ligarMaos = async (pele, translucida) => {
  const [THREE] = await Promise.all([import("./three/three.module.js"), script("mao_realista.js").then(() => script("maos3d.js"))]);
  window.Maos3D.iniciar(document.getElementById("cena3d"), THREE, { pele, translucida });
};
