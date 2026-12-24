/* =====================================================================
   DIGITAR — teclado e mãos em 3D (three.js)
   Duas mãos completas — antebraço, pulso, palma, as três falanges de
   cada dedo, polegar e unhas — apoiadas na posição base (ASDF / JKLÇ)
   de um teclado ABNT2. O dedo certo acende, vai até a próxima tecla e
   aperta quando o aluno acerta.

   Uso:  Maos3D.iniciar(container, THREE)  →  true | lança erro
         Maos3D.alvo(c)    próxima tecla (ou null)
         Maos3D.tocar(c)   tecla certa digitada (anima o toque)
         Maos3D.erro(c)    tecla errada digitada (pisca em vermelho)
         Maos3D.tema()     relê as cores do CSS (claro / escuro)
         Maos3D.pele(hex)  tom de pele
   Unidades: centímetros. x → direita, y ↑, z → em direção ao aluno.
   ===================================================================== */
(function(){
"use strict";

const U = 1.9;              // passo entre teclas
const BASE_TOPO = 1.0;      // topo da carcaça do teclado
const CURSO = 0.32;         // quanto a tecla afunda no toque
const ESCALA_MAO = 0.74;    // mão um pouco menor que a real para não esconder o teclado

/* cores vivas por dedo — mesmas famílias de cor das teclas do teclado 2D */
const COR_DEDO = { pinky:"#a46fd8", ring:"#4a8be0", middle:"#35ad66", index:"#eea12a", index2:"#e2604f", thumb:"#8f98a3" };
const COR_REALCE = { ...COR_DEDO, thumb:"#dc4a93" };   // na pele, o cinza do polegar pareceria mão sem vida
const TONS_PELE = ["#f0cbb2","#dcaa88","#c08463","#8f5c40","#5b3b2a"];

/* ---------- teclado ABNT2: [base, superior, largura(u), tipo] ---------- */
const FILEIRAS = [
  [["'",'"'],["1","!"],["2","@"],["3","#"],["4","$"],["5","%"],["6","¨"],["7","&"],["8","*"],["9","("],["0",")"],["-","_"],["=","+"],["Backspace",null,2,"mod"]],
  [["Tab",null,1.5,"mod"],["q"],["w"],["e"],["r"],["t"],["y"],["u"],["i"],["o"],["p"],["´","`"],["[","{"],["Enter",null,1.5,"enter"]],
  [["Caps",null,1.75,"mod"],["a"],["s"],["d"],["f"],["g"],["h"],["j"],["k"],["l"],["ç"],["~","^"],["]","}"],["",null,1.25,"enter2"]],
  [["Shift",null,1.25,"mod"],["\\","|"],["z"],["x"],["c"],["v"],["b"],["n"],["m"],[",","<"],[".",">"],[";",":"],["/","?"],["Shift",null,1.75,"mod"]],
  [["Ctrl",null,1.25,"mod"],["Win",null,1.25,"mod"],["Alt",null,1.25,"mod"],[" ",null,6.25],["AltGr",null,1.25,"mod"],["Win",null,1.25,"mod"],["Menu",null,1.25,"mod"],["Ctrl",null,1.25,"mod"]],
];

/* dedo de cada tecla: [lado, dedo] */
const DEDO_TECLA = {};
(function(){
  const g = (lado, dedo, teclas) => [...teclas].forEach(k => DEDO_TECLA[k] = [lado, dedo]);
  g("E","pinky","'1qaz\\");  g("E","ring","2wsx");  g("E","middle","3edc");  g("E","index","45rtfgvb");
  g("D","index","67yuhjnm"); g("D","middle","8ik,"); g("D","ring","9ol.");  g("D","pinky","0-=p´[ç~];/");
  DEDO_TECLA[" "] = ["D","thumb"];
})();
const CASA = { E:{ pinky:"a", ring:"s", middle:"d", index:"f" }, D:{ index:"j", middle:"k", ring:"l", pinky:"ç" } };

/* anatomia da mão direita, palma para baixo: x → mindinho, z → pulso.
   mcp = nó do dedo; L = falanges (proximal, média, distal); r = raios */
const ANATOMIA = {
  index:  { mcp:[-3.00, 0.15,-9.00], L:[4.10,2.45,1.95], r:[0.86,0.79,0.73] },
  middle: { mcp:[-0.95, 0.22,-9.55], L:[4.60,2.85,2.05], r:[0.90,0.81,0.75] },
  ring:   { mcp:[ 1.15, 0.12,-9.20], L:[4.30,2.65,1.95], r:[0.84,0.77,0.71] },
  pinky:  { mcp:[ 3.05,-0.10,-8.20], L:[3.40,2.00,1.75], r:[0.74,0.67,0.61] },
  thumb:  { mcp:[-2.70,-0.70,-3.60], L:[3.70,2.75,2.40], r:[1.02,0.93,0.86], pitch:-0.85, roll:0.7, acopla:0.85 },
};
const DEDOS = ["pinky","ring","middle","index","thumb"];

let T = null;                       // THREE
let cena, camera, render, cont, rel;
let tecMesh = {};                   // char → { grupo, mat, x, z, topo, w, press }
let maos = {};                      // E / D → { externo, interno, digitos:{} }
let anel, anelMat, letra, luzDedo;
let estado = { alvo:null, dig:null };
let corPele = TONS_PELE[1];
let vis = true, rodando = false, ultimo = 0, tempo = 0;
let reduz = false;
const POL0 = 0.56;
const orb = { yaw:0, pol:POL0, yawA:0, polA:POL0, arr:null, zoom:1, zoomA:1 };

/* ================= utilidades ================= */
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || "#888";
function retArred(w, h, r){
  const s = new T.Shape(), x = -w/2, y = -h/2;
  s.moveTo(x+r, y); s.lineTo(x+w-r, y); s.quadraticCurveTo(x+w, y, x+w, y+r);
  s.lineTo(x+w, y+h-r); s.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
  s.lineTo(x+r, y+h); s.quadraticCurveTo(x, y+h, x, y+h-r);
  s.lineTo(x, y+r); s.quadraticCurveTo(x, y, x+r, y);
  return s;
}
/* bloco arredondado deitado: largura x, profundidade z, altura y (base em y=0) */
function blocoArred(w, d, h, r, bevel){
  const g = new T.ExtrudeGeometry(retArred(w, d, r), { depth:h - 2*bevel, bevelEnabled:true,
    bevelThickness:bevel, bevelSize:bevel*0.9, bevelSegments:3, curveSegments:6 });
  g.rotateX(-Math.PI/2);
  g.computeBoundingBox();
  g.translate(0, -g.boundingBox.min.y, 0);
  return g;
}

/* ================= teclado ================= */
function rotuloTextura(def, w){
  const ppu = 160, cw = Math.round(ppu*w), ch = ppu;
  const cv = document.createElement("canvas"); cv.width = cw; cv.height = ch;
  const x = cv.getContext("2d");
  const tinta = css("--ink"), suave = css("--muted");
  const [base, sup, , tipo] = def;
  x.textBaseline = "middle";
  if (tipo === "mod" || tipo === "enter"){
    x.fillStyle = suave; x.font = "600 30px system-ui,Segoe UI,sans-serif"; x.textAlign = "left";
    const nome = { Backspace:"⌫", Tab:"Tab ⇥", Caps:"Caps ⇪", Shift:"⇧ Shift", Enter:"Enter ⏎" }[base] || base;
    x.fillText(nome, 22, ch - 34);
  } else if (base === " "){
    /* barra de espaço sem legenda */
  } else if (sup != null){
    x.fillStyle = suave; x.font = "600 44px ui-monospace,Consolas,monospace"; x.textAlign = "left";
    x.fillText(sup, 26, 42);
    x.fillStyle = tinta; x.font = "700 56px ui-monospace,Consolas,monospace";
    x.fillText(base, 26, ch - 44);
  } else {
    x.fillStyle = tinta; x.font = "700 78px system-ui,Segoe UI,sans-serif"; x.textAlign = "center";
    x.fillText(base.toUpperCase(), cw/2, ch/2 + 2);
    if (base === "f" || base === "j"){            // relevo das teclas guia
      x.fillStyle = suave; x.beginPath(); x.roundRect(cw/2 - 22, ch - 34, 44, 9, 5); x.fill();
    }
  }
  const tx = new T.CanvasTexture(cv);
  tx.colorSpace = T.SRGBColorSpace;
  tx.anisotropy = render.capabilities.getMaxAnisotropy();
  return tx;
}
function corTecla(base){
  const d = DEDO_TECLA[base];
  if (!d || d[1] === "thumb") return css("--key-bg");
  const z = d[1] === "index" ? (d[0] === "D" ? "index2" : "index") : d[1];
  return css("--f-" + z);
}
function construirTeclado(){
  const grupo = new T.Group();
  /* carcaça */
  const larg = 15*U + 1.4, prof = 5*U + 1.4;
  const carc = new T.Mesh(blocoArred(larg, prof, BASE_TOPO, 0.9, 0.3),
    new T.MeshStandardMaterial({ color:css("--surface-2"), roughness:0.55, metalness:0.05 }));
  carc.receiveShadow = true; carc.castShadow = true; carc.name = "carcaca";
  grupo.add(carc);
  const geoCache = {};
  FILEIRAS.forEach((fila, r) => {
    let col = 0;
    fila.forEach(def => {
      const w = def[2] || 1, tipo = def[3];
      const cx = (col + w/2 - 7.5)*U, cz = (r - 2)*U;
      col += w;
      let gw = w*U - 0.24, gd = U - 0.24, oz = 0;
      if (tipo === "enter2"){ gd = U + 0.02; oz = -0.13; }   // metade de baixo do Enter ISO, colada à de cima
      const chave = gw.toFixed(2) + "x" + gd.toFixed(2);
      const geo = geoCache[chave] || (geoCache[chave] = blocoArred(gw, gd, 0.78, 0.26, 0.13));
      const mat = new T.MeshStandardMaterial({ color:tipo ? css("--key-bg") : corTecla(def[0]), roughness:0.5,
        emissive:new T.Color(0), emissiveIntensity:1 });
      const g = new T.Group(); g.position.set(cx, BASE_TOPO - 0.3, cz + oz);
      const m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; g.add(m);
      const topo = 0.78;
      if (tipo !== "enter2"){
        const pl = new T.Mesh(new T.PlaneGeometry(gw - 0.34, gd - 0.34),
          new T.MeshStandardMaterial({ map:rotuloTextura(def, w), transparent:true, roughness:0.6, depthWrite:false }));
        pl.rotation.x = -Math.PI/2; pl.position.y = topo + 0.004; pl.name = "rotulo"; pl.userData.def = def; pl.userData.w = w;
        g.add(pl);
      }
      grupo.add(g);
      const k = def[0] === " " ? " " : def[0];
      const reg = { grupo:g, mat, x:cx, z:cz, topo:BASE_TOPO - 0.3 + topo, w:w*U, press:0, erro:0, tipo, base:g.position.y, rotulo:g.getObjectByName("rotulo") };
      if (!tipo) tecMesh[k] = reg;
      else (tecMesh["__" + k + r + col] = reg);
    });
  });
  return grupo;
}

/* ================= mãos ================= */
function materialPele(){
  return new T.MeshPhysicalMaterial({ color:corPele, roughness:0.58, metalness:0,
    sheen:0.55, sheenRoughness:0.45, sheenColor:new T.Color("#ffd8c4"),
    clearcoat:0.06, clearcoatRoughness:0.6, emissive:new T.Color(0), emissiveIntensity:0 });
}
function capsula(r, L, mat){
  const g = new T.CapsuleGeometry(r, L, 8, 20);
  g.rotateX(Math.PI/2);            // eixo Y → Z
  g.translate(0, 0, -L/2);
  const m = new T.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true;
  m.scale.set(1, 0.9, 1);
  return m;
}
function esfera(mat, sx, sy, sz){
  const m = new T.Mesh(new T.SphereGeometry(1, 32, 20), mat);
  m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; return m;
}
/* palma: esfera deformada num bloco arredondado que afina para o pulso
   e acompanha a linha inclinada dos nós dos dedos */
function geometriaPalma(){
  const g = new T.SphereGeometry(1, 56, 36), p = g.attributes.position, v = new T.Vector3();
  const quad = (a, e) => Math.sign(a)*Math.pow(Math.abs(a), e);
  for (let i = 0; i < p.count; i++){
    v.fromBufferAttribute(p, i);
    const s = (1 - quad(v.z, 0.6))/2;                     // 0 = pulso, 1 = nós dos dedos
    const sm = s*s*(3 - 2*s);
    const W = 2.55 + 1.45*sm;
    const xs = quad(v.x, 0.62);
    const x = xs*W + 0.15;
    const frente = -9.55 + 0.12*(x + 0.7)*(x + 0.7);
    const z = 0.6 + (frente - 0.6)*s;
    const esp = 1.12 - 0.2*s;
    let y = v.y*esp*(v.y > 0 ? 1.0 : 1.12);
    y += 0.32*(1 - xs*xs) - 0.1*s;                       // arco do dorso
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}
/* ---------- mão realista modelada no Blender (ferramentas/blender/mao_natural.py) ---------- */
const MAO = window.DIGITAR_MAO || null;
if (MAO) for (const k in MAO.digitos){
  const d = MAO.digitos[k];
  Object.assign(ANATOMIA[k], { mcp:d.mcp, L:d.L, r:d.r, pitch:d.pitch, roll:d.roll, acopla:k === "thumb" ? d.acopla : 0.5, rep:[d.yaw0, d.a1, d.a2, d.a3] });
}
let recursosMao = null;                       // geometria e texturas compartilhadas pelas duas mãos
function decodificar(b64, Tipo){
  const bin = atob(b64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Tipo(u8.buffer);
}
function carregarRecursosMao(){
  if (recursosMao) return recursosMao;
  const P = MAO.pele, g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(decodificar(P.pos, Float32Array), 3));
  g.setAttribute("normal", new T.BufferAttribute(decodificar(P.nor, Int8Array), 3, true));
  g.setAttribute("uv", new T.BufferAttribute(decodificar(P.uv, Uint16Array), 2, true));
  g.setAttribute("skinIndex", new T.BufferAttribute(decodificar(P.ossos, Uint8Array), 4));
  g.setAttribute("skinWeight", new T.BufferAttribute(decodificar(P.pesos, Uint8Array), 4, true));
  g.setIndex(new T.BufferAttribute(decodificar(P.ind, P.ind32 ? Uint32Array : Uint16Array), 1));
  g.computeBoundingSphere();
  const carregador = new T.TextureLoader(), aniso = render.capabilities.getMaxAnisotropy();
  const tex = (url, cor) => carregador.load(url, t => { t.anisotropy = aniso; if (cor) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; acordar(); });
  const unhas = {};
  for (const nome in MAO.unhas){
    const U_ = MAO.unhas[nome], gu = new T.BufferGeometry();
    gu.setAttribute("position", new T.BufferAttribute(decodificar(U_.pos, Float32Array), 3));
    gu.setIndex(new T.BufferAttribute(decodificar(U_.ind, Uint16Array), 1));
    gu.computeVertexNormals();
    unhas[nome] = { geo:gu, borda:decodificar(U_.borda, Uint8Array) };
  }
  recursosMao = { geo:g, mapa:tex(MAO.mapaCor, true), normal:tex(MAO.mapaNormal, false), unhas };
  return recursosMao;
}
/* pele: o brilho do dedo ativo é calculado no shader a partir dos pesos de pele dos ossos daquele dedo */
function materialPeleRealista(){
  const R = carregarRecursosMao();
  const uni = { ini:{ value:-9 }, fim:{ value:-9 }, brilho:{ value:0 }, cor:{ value:new T.Color() }, borda:{ value:0 } };
  /* pele: especular baixo e quente, leve oleosidade (clearcoat), sheen avermelhado nas bordas */
  const m = new T.MeshPhysicalMaterial({ color:corPele, map:R.mapa, normalMap:R.normal, normalScale:new T.Vector2(1.5, 1.5),
    roughness:0.56, metalness:0, specularIntensity:0.42, specularColor:new T.Color("#fff0e6"),
    sheen:0.18, sheenRoughness:0.55, sheenColor:new T.Color("#ffb9a4"),
    clearcoat:0.08, clearcoatRoughness:0.45, emissive:new T.Color(0) });
  m.userData.uni = uni;
  m.onBeforeCompile = sh => {
    sh.uniforms.uIni = uni.ini; sh.uniforms.uFim = uni.fim; sh.uniforms.uBrilho = uni.brilho; sh.uniforms.uCorDedo = uni.cor;
    sh.uniforms.uBorda = uni.borda;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uIni; uniform float uFim; varying float vPeso;")
      .replace("#include <skinning_vertex>", `#include <skinning_vertex>
        vPeso = 0.0;
        for (int i = 0; i < 4; i++){ float b = skinIndex[i]; vPeso += (b > uIni - 0.5 && b < uFim + 0.5) ? skinWeight[i]*mix(0.42, 1.0, (b - uIni)*0.5) : 0.0; }   // cresce do nó até a ponta`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uBrilho; uniform vec3 uCorDedo; uniform float uBorda; varying float vPeso;")
      /* mão translúcida: o centro deixa ver as teclas; as bordas (de raspão) ficam mais opacas e desenham o contorno */
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>
        float rasp = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
        gl_FragColor.a = mix(gl_FragColor.a, 1.0, uBorda * max(pow(rasp, 2.2), 0.62 * tinta));   // o dedo da vez fica mais presente`)
      /* dedo da vez: a cor tinge a pele (mantendo a luz e o relevo) e só um pouco dela brilha */
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float tinta = uBrilho * smoothstep(0.0, 0.95, vPeso);
        diffuseColor.rgb = mix(diffuseColor.rgb, uCorDedo * (0.35 + 0.65*dot(diffuseColor.rgb, vec3(0.45))), 0.80 * tinta);
        totalEmissiveRadiance += uCorDedo * 0.16 * tinta;`)
      /* translucidez (subsuperfície aproximada): a luz "vaza" avermelhada no terminador, como na pele de verdade */
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        for (int i = 0; i < NUM_DIR_LIGHTS; i++){
          float nl = dot(normal, directionalLights[i].direction);
          float envolve = clamp((nl + 0.5) / 1.5, 0.0, 1.0) - clamp(nl, 0.0, 1.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[i].color * vec3(0.52, 0.24, 0.16) * max(envolve, 0.0) * 0.5;
        }
        #endif
        reflectedLight.indirectDiffuse *= vec3(1.04, 0.98, 0.96);`);
  };
  return m;
}
function construirMaoRealista(lado){
  const R = carregarRecursosMao();
  const externo = new T.Group(), interno = new T.Group();
  externo.rotation.order = "YXZ";
  if (lado === "E") interno.scale.x = -1;
  externo.add(interno);
  vestirManga(interno);
  const mat = materialPeleRealista();
  const raiz = new T.Bone(), ossos = [raiz], digitos = {};
  DEDOS.forEach((nome, i) => {
    const a = ANATOMIA[nome], [yaw0, a1, a2, a3] = a.rep, k = a.acopla || 0.72;
    const zona = nome === "index" ? (lado === "D" ? "index2" : "index") : nome;
    const base = new T.Bone(); base.position.set(...a.mcp); base.rotation.order = "YXZ";
    base.rotation.set(a.pitch || 0, yaw0, a.roll || 0, "YXZ");
    raiz.add(base); ossos.push(base);
    const piv = []; let pai = base;
    [a1, a2, a3 === undefined ? k*a2 : a3].forEach((ang, j) => {
      const b = new T.Bone();
      if (j > 0) b.position.z = -a.L[j-1];
      b.rotation.x = -ang;
      pai.add(b); piv.push(b); ossos.push(b); pai = b;
    });
    /* unha: lâmina modelada no Blender, na cor do dedo; borda livre e lúnula mais claras */
    const U_ = R.unhas[nome], cor = new T.Color("#f2c8ba"), branco = new T.Color("#f6efe8"), c = new T.Color();
    const cores = new Float32Array(U_.borda.length*3);
    U_.borda.forEach((b, j) => { c.copy(cor).lerp(branco, b/255*0.9); cores.set([c.r, c.g, c.b], j*3); });
    const gu = U_.geo.clone(); gu.setAttribute("color", new T.BufferAttribute(cores, 3));
    const matUnha = new T.MeshPhysicalMaterial({ vertexColors:true, roughness:0.32, envMapIntensity:2.2, clearcoat:0.35, clearcoatRoughness:0.2,
      sheen:0.0, specularIntensity:0.45, emissive:new T.Color(COR_REALCE[zona]), emissiveIntensity:0 });
    corUnha(matUnha);
    const unha = new T.Mesh(gu, matUnha); unha.castShadow = true;
    piv[2].add(unha);
    digitos[nome] = { nome, lado, zona, a, base, piv, mat:null, matUnha, ossoIni:2 + 4*i, ossoFim:4 + 4*i,
      p:nome === "thumb" ? [yaw0, a1, 0.45] : [yaw0*0.5, 0.25, 0.9], cur:new T.Vector3(), goal:new T.Vector3(), press:0, brilho:0 };
  });
  const pele = new T.SkinnedMesh(R.geo, mat);
  pele.castShadow = true; pele.receiveShadow = true; pele.frustumCulled = false;
  pele.add(raiz);
  interno.add(pele);
  pele.bind(new T.Skeleton(ossos));
  /* passada só de profundidade, desenhada antes da pele: com a mão translúcida só aparece a camada da frente
     (sem dedos e palma se embaralhando). Fica na fila transparente para não esconder os rótulos das teclas. */
  const profundidade = new T.SkinnedMesh(R.geo, new T.MeshBasicMaterial({ colorWrite:false, transparent:true, depthWrite:true }));
  profundidade.frustumCulled = false; profundidade.renderOrder = 1;
  interno.add(profundidade);
  profundidade.bind(pele.skeleton, pele.bindMatrix);
  pele.renderOrder = 2;
  const unhas = Object.values(digitos).map(d => d.matUnha);
  if (MAO.pelos){
    if (!R.pelos){
      R.pelos = new T.BufferGeometry();
      R.pelos.setAttribute("position", new T.Float32BufferAttribute(MAO.pelos.pos, 3));
      R.pelos.setIndex(MAO.pelos.ind);
    }
    interno.add(new T.Mesh(R.pelos, new T.MeshBasicMaterial({
      color:"#604534", side:T.DoubleSide, transparent:true, opacity:0.45, depthWrite:false
    })));
  }
  const mao = { externo, interno, digitos, matPele:mat, profundidade, unhas, posBase:new T.Vector3(), desloc:new T.Vector3(), deslocAlvo:new T.Vector3() };
  aplicarTranslucidez(mao);
  return mao;
}
/* a unha deixa ver o tom da pele por baixo */
const corUnha = m => m.color.set("#ffffff").lerp(new T.Color(corPele), 0.28);
/* liga/desliga a translucidez numa mão realista */
let translucida = true;
const OPACIDADE_MAO = 0.56;
function aplicarTranslucidez(m){
  if (!m.matPele) return;
  m.matPele.transparent = translucida;
  m.matPele.opacity = translucida ? OPACIDADE_MAO : 1;
  m.matPele.userData.uni.borda.value = translucida ? 0.85 : 0;
  m.matPele.needsUpdate = true;
  m.profundidade.visible = translucida;
  m.unhas.forEach(u => { u.transparent = translucida; u.opacity = translucida ? 0.75 : 1; u.needsUpdate = true; });
  m.interno.traverse(o => { if (o.isMesh && m.unhas.includes(o.material)) o.renderOrder = 3; });   // unhas por cima da pele
}
/* manga moldada no antebraço da malha: mede o braço e folga um pouco em volta */
let geoManga = null;
function mangaDoBraco(mat){
  if (!geoManga){
    const p = carregarRecursosMao().geo.attributes.position, Z0 = 14.6, Z1 = 22, N = 14, G = 40;
    const medir = z => {
      const l = [1e9, -1e9, 1e9, -1e9];
      for (let j = 0; j < p.count; j++) if (Math.abs(p.getZ(j) - z) < 0.8){
        l[0] = Math.min(l[0], p.getX(j)); l[1] = Math.max(l[1], p.getX(j)); l[2] = Math.min(l[2], p.getY(j)); l[3] = Math.max(l[3], p.getY(j));
      }
      return { cx:(l[0] + l[1])/2, cy:(l[2] + l[3])/2, rx:(l[1] - l[0])/2, ry:(l[3] - l[2])/2 };
    };
    const perto = medir(Z0 - 5), barra = medir(Z0), fatias = [];                       // o braço engrossa em linha reta até o cotovelo
    for (let i = 0; i <= N; i++){
      const z = Z0 + (Z1 - Z0)*i/N, k = (z - Z0)/5, f = { z };
      for (const c of ["cx", "cy", "rx", "ry"]) f[c] = barra[c] + (barra[c] - perto[c])*k;
      fatias.push(f);
    }
    const u = fatias[N], pos = [], ind = [], aneis = [];
    const f0 = fatias[0], anel = (f, z, k, fo) => aneis.push({ cx:f.cx, cy:f.cy, z, rx:f.rx*k + fo, ry:f.ry*k + fo });
    anel(f0, Z0 + 0.9, 1.0, 0.10); anel(f0, Z0 + 0.05, 1.04, 0.22); anel(f0, Z0, 1.06, 0.36); anel(f0, Z0 + 0.12, 1.07, 0.48);   // barra dobrada
    anel(f0, Z0 + 1.1, 1.07, 0.48); anel(f0, Z0 + 1.25, 1.06, 0.36);
    fatias.slice(3).forEach((f, i) => anel(f, f.z, 1.07, 0.42 + 0.07*Math.sin(i*1.9)));
    anel(u, Z1 + 14, 1.15, 0.6);                                                       // segue para fora do quadro
    aneis.forEach(a => { for (let g = 0; g < G; g++){ const an = g/G*2*Math.PI; pos.push(a.cx + a.rx*Math.cos(an), a.cy + a.ry*Math.sin(an), a.z); } });
    for (let i = 0; i < aneis.length - 1; i++) for (let g = 0; g < G; g++){
      const a = i*G + g, b = i*G + (g + 1)%G; ind.push(a, b, a + G, b, b + G, a + G);
    }
    geoManga = new T.BufferGeometry();
    geoManga.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geoManga.setIndex(ind); geoManga.computeVertexNormals();
  }
  const m = new T.Mesh(geoManga, mat); m.castShadow = true; m.receiveShadow = true; return m;
}
function vestirManga(interno){
  const matManga = new T.MeshStandardMaterial({ color:"#2c3e55", roughness:0.85, side:T.DoubleSide });
  if (MAO){ interno.add(mangaDoBraco(matManga)); return; }
  const manga = new T.Mesh(new T.CylinderGeometry(3.9, 4.15, 9, 40, 1, true), matManga);
  manga.rotation.x = Math.PI/2; manga.position.set(0.15, 0.0, 20.6); manga.scale.set(1.1, 1, 0.8); manga.castShadow = true;
  interno.add(manga);
  const bainha = new T.Mesh(new T.TorusGeometry(3.75, 0.28, 12, 48), matManga);
  bainha.position.set(0.15, 0.0, 16.2); bainha.scale.set(1.1, 0.8, 1); interno.add(bainha);
}

function construirMao(lado){
  if (MAO) return construirMaoRealista(lado);
  const externo = new T.Group(), interno = new T.Group();
  externo.rotation.order = "YXZ";
  if (lado === "E") interno.scale.x = -1;               // espelho da mão direita
  externo.add(interno);
  const matPalma = materialPele();
  const palma = new T.Mesh(geometriaPalma(), matPalma); palma.castShadow = true; palma.receiveShadow = true;
  interno.add(palma);
  /* eminências tenar e hipotenar, osso do pulso */
  const tenar = esfera(matPalma, 1.5, 1.05, 2.7); tenar.position.set(-2.35, -0.42, -3.4); tenar.rotation.y = 0.38; interno.add(tenar);
  const hipo = esfera(matPalma, 1.25, 0.92, 3.0); hipo.position.set(2.3, -0.4, -3.8); interno.add(hipo);
  const ulna = esfera(matPalma, 0.85, 0.75, 0.95); ulna.position.set(1.95, 0.55, 1.6); interno.add(ulna);
  /* pulso e antebraço numa peça só: perfil girado (lathe) e achatado */
  const perfil = [];
  for (let i = 0; i <= 24; i++){
    const t = i/24, z = 0.2 + t*17.5;
    const r = 2.2 + 0.45*Math.sin(Math.min(1, t*1.6)*Math.PI/2) + 0.55*t*t;   // pulso fino, antebraço mais cheio
    perfil.push(new T.Vector2(r, z));
  }
  const geoAnte = new T.LatheGeometry(perfil, 48);
  geoAnte.rotateX(Math.PI/2); geoAnte.scale(1.12, 0.74, 1);
  geoAnte.translate(0.15, 0.0, 0);
  const ante = new T.Mesh(geoAnte, matPalma); ante.castShadow = true; ante.receiveShadow = true;
  interno.add(ante);
  vestirManga(interno);

  const digitos = {};
  DEDOS.forEach(nome => {
    const a = ANATOMIA[nome];
    const zona = nome === "index" ? (lado === "D" ? "index2" : "index") : nome;
    const mat = materialPele();
    const base = new T.Group(); base.position.set(...a.mcp); base.rotation.order = "YXZ";
    interno.add(base);
    if (nome !== "thumb"){                                   // nó do dedo
      const no = esfera(matPalma, a.r[0]*1.12, a.r[0]*0.95, a.r[0]*1.25); no.position.set(...a.mcp); no.position.z += 0.25;
      interno.add(no);
    }
    const piv = []; let pai = base;
    for (let i = 0; i < 3; i++){
      const pv = new T.Group();
      if (i > 0) pv.position.z = -a.L[i-1];
      pai.add(pv); piv.push(pv);
      const seg = capsula(a.r[i], a.L[i], i === 0 && nome === "thumb" ? matPalma : mat);
      if (i === 0 && nome === "thumb") seg.scale.set(1.25, 1.0, 1);
      pv.add(seg);
      pai = pv;
    }
    /* unha, na cor do dedo (como um esmalte que mostra a zona do teclado) */
    const matUnha = new T.MeshPhysicalMaterial({ color:COR_DEDO[zona], roughness:0.28, clearcoat:1, clearcoatRoughness:0.15,
      emissive:new T.Color(COR_DEDO[zona]), emissiveIntensity:0.08 });
    const unha = new T.Mesh(new T.SphereGeometry(1, 28, 14), matUnha);
    const r3 = a.r[2], L3 = a.L[2];
    unha.scale.set(r3*0.74, 0.16, L3*0.36);
    unha.position.set(0, r3*0.8, -L3*0.66); unha.rotation.x = 0.06;
    piv[2].add(unha);
    digitos[nome] = { nome, lado, zona, a, base, piv, mat, matUnha,
      p:[0, 0.6, 0.6], cur:new T.Vector3(), goal:new T.Vector3(), press:0, pronto:false, brilho:0 };
  });
  return { externo, interno, digitos, posBase:new T.Vector3(), desloc:new T.Vector3(), deslocAlvo:new T.Vector3() };
}

/* ---------- cinemática inversa: ângulos (yaw, a1, a2) até a ponta tocar o alvo ---------- */
const _e = new T_lazyEuler(), _v = new T_lazyVec();
function T_lazyEuler(){ return { o:null, get(){ return this.o || (this.o = new T.Euler()); } }; }
function T_lazyVec(){ return { o:null, get(){ return this.o || (this.o = new T.Vector3()); } }; }
function pontaFK(d, yaw, a1, a2, out){
  const L = d.a.L, k = d.a.acopla || 0.72;
  const f1 = a1, f2 = a1 + a2, f3 = f2 + k*a2;
  const fw = L[0]*Math.cos(f1) + L[1]*Math.cos(f2) + L[2]*Math.cos(f3);
  const dn = L[0]*Math.sin(f1) + L[1]*Math.sin(f2) + L[2]*Math.sin(f3);
  out.set(0, -dn, -fw).applyEuler(_e.get().set(d.a.pitch || 0, yaw, d.a.roll || 0, "YXZ"));
  out.x += d.a.mcp[0]; out.y += d.a.mcp[1]; out.z += d.a.mcp[2];
  return out;
}
const LIM = { yaw:[-0.7, 0.6], a1:[-0.45, 1.45], a2:[0.05, 1.85] };
const LIM_POL = { yaw:[-1.1, 1.1], a1:[-1.0, 1.4], a2:[0.0, 1.4] };
function resolverIK(d, alvoLocal){
  const rep = d.a.rep, lim = d.nome !== "thumb" ? LIM : !rep ? LIM_POL :
    { yaw:[rep[0]-0.75, rep[0]+0.75], a1:[rep[1]-0.7, rep[1]+0.7], a2:[0.08, 1.1] };   // polegar: em torno do repouso medido na malha
  const p = d.p, r0 = new T.Vector3(), r1 = new T.Vector3(), J = [[0,0,0],[0,0,0],[0,0,0]];
  const cl = (v, l) => Math.min(l[1], Math.max(l[0], v));
  for (let it = 0; it < 14; it++){
    pontaFK(d, p[0], p[1], p[2], r0).sub(alvoLocal);
    const err = r0.lengthSq();
    if (err < 1e-4) break;
    for (let j = 0; j < 3; j++){
      const q = p.slice(); q[j] += 1e-3;
      pontaFK(d, q[0], q[1], q[2], r1).sub(alvoLocal).sub(r0).multiplyScalar(1e3);
      J[0][j] = r1.x; J[1][j] = r1.y; J[2][j] = r1.z;
    }
    /* Levenberg–Marquardt: (JᵀJ + λI) Δ = −Jᵀr */
    const A = [[0,0,0],[0,0,0],[0,0,0]], b = [0,0,0], r = [r0.x, r0.y, r0.z], lam = 0.02 + err*0.01;
    for (let i = 0; i < 3; i++){
      for (let j = 0; j < 3; j++) A[i][j] = J[0][i]*J[0][j] + J[1][i]*J[1][j] + J[2][i]*J[2][j] + (i === j ? lam : 0);
      b[i] = -(J[0][i]*r[0] + J[1][i]*r[1] + J[2][i]*r[2]);
    }
    const det = m => m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1]) - m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0]) + m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);
    const D = det(A); if (Math.abs(D) < 1e-12) break;
    for (let c = 0; c < 3; c++){
      const M = A.map((lin, i) => lin.map((v, j) => j === c ? b[i] : v));
      p[c] += T.MathUtils.clamp(det(M)/D, -0.15, 0.15);
    }
    p[0] = cl(p[0], lim.yaw); p[1] = cl(p[1], lim.a1); p[2] = cl(p[2], lim.a2);
  }
  const k = d.a.acopla || 0.72;
  d.base.rotation.set(d.a.pitch || 0, p[0], d.a.roll || 0, "YXZ");
  d.piv[0].rotation.x = -p[1]; d.piv[1].rotation.x = -p[2]; d.piv[2].rotation.x = -k*p[2];
}

/* ---------- posição de repouso e metas de cada dedo ---------- */
function pontoTecla(k, alt){
  const t = tecMesh[k]; if (!t) return null;
  return new T.Vector3(t.x, t.topo + alt, t.z);
}
const POLEGAR_X = { E:-3.4, D:0.55 };
function metaDigito(m, d){
  const ativo = estado.dig === d;
  let p;
  if (ativo){
    p = estado.alvo === " " ? new T.Vector3(POLEGAR_X[d.lado], tecMesh[" "].topo + 0.75, tecMesh[" "].z)
                            : pontoTecla(estado.alvo, 0.55);
  } else if (d.nome === "thumb"){
    p = new T.Vector3(POLEGAR_X[d.lado], tecMesh[" "].topo + 0.12, tecMesh[" "].z + 0.15);
  } else {
    p = pontoTecla(CASA[d.lado][d.nome], 0.06);
    p.z += 0.12;
  }
  if (!ativo){                                            // mão fora da base: os outros dedos vão junto, soltos sobre as teclas
    const s = 0.92*T.MathUtils.smoothstep(m.desloc.length(), 0.1, 1.5);
    p.addScaledVector(m.desloc, s); p.y += 0.35*s;
  }
  p.y += d.a.r[2]*0.8*ESCALA_MAO;                         // eixo do dedo fica acima do ponto de contato
  return p;
}
/* põe a mão no lugar, deslocada; o punho acompanha, de leve, a direção da tecla */
function porMao(m, desloc){
  m.externo.position.copy(m.posBase).add(desloc);
  m.externo.rotation.y = m.giroBase - desloc.x*0.035;
  m.externo.updateMatrixWorld(true);
}
/* quanto a mão precisa andar para o dedo alcançar a tecla: o menor passo em que a ponta chega lá.
   Assim ela quase não sai da posição base nas teclas vizinhas e avança só nas distantes. */
const cacheDesloc = {};
function deslocamentoPara(m, d, k){
  const chave = d.lado + d.nome + k;
  if (cacheDesloc[chave]) return cacheDesloc[chave];
  const casa = tecMesh[CASA[d.lado][d.nome]], t = tecMesh[k], v = new T.Vector3();
  if (!casa || !t) return v;
  const dx = t.x - casa.x, dz = t.z - casa.z, meta = metaDigito(m, d), p0 = d.p.slice(), local = new T.Vector3(), ponta = new T.Vector3();
  const melhor = { erro:1e9, v:new T.Vector3() };
  for (let f = 0.25; f <= 1.401; f += 0.05){
    v.set(dx*f, -1.4*Math.max(0, f - 0.8), dz*f);            // teclas dos cantos: a mão também baixa um pouco
    porMao(m, v);
    d.p = p0.slice();
    m.interno.worldToLocal(local.copy(meta));
    resolverIK(d, local); resolverIK(d, local);
    const erro = pontaFK(d, ...d.p, ponta).distanceTo(local);
    if (erro < melhor.erro - 0.02){ melhor.erro = erro; melhor.v.copy(v); }
    if (erro < 0.05) break;
  }
  d.p = p0; porMao(m, m.desloc);
  return (cacheDesloc[chave] = melhor.v);
}
function posicionarMaos(){
  ["E","D"].forEach(l => {
    const m = maos[l];
    m.externo.rotation.set(0.184, l === "D" ? 0.341 : -0.341, l === "D" ? -0.148 : 0.148, "YXZ");
    m.giroBase = m.externo.rotation.y;
    m.externo.scale.setScalar(ESCALA_MAO);
    m.externo.position.set(0, 0, 0); m.externo.updateMatrixWorld(true);
    const mcp = new T.Vector3(...ANATOMIA.middle.mcp);
    m.interno.localToWorld(mcp);
    const alvo = pontoTecla(CASA[l].middle, 0);
    const desejo = new T.Vector3(alvo.x + (l === "D" ? 1.74 : -1.74), alvo.y + 3.73, alvo.z + 3.66);   // pose calculada: os cinco dedos na base com ângulos de quem digita
    m.posBase.copy(desejo.sub(mcp));
    m.externo.position.copy(m.posBase);
    m.externo.updateMatrixWorld(true);
    Object.values(m.digitos).forEach(d => { d.goal.copy(metaDigito(m, d)); d.cur.copy(d.goal); });
  });
}

/* ================= cena ================= */
function montarCena(){
  cena = new T.Scene();
  camera = new T.PerspectiveCamera(24, 2, 1, 400);
  /* ambiente de estúdio para a iluminação por imagem: caixa escura com três painéis de luz */
  const sala = new T.Scene();
  sala.add(new T.Mesh(new T.BoxGeometry(80, 50, 80), new T.MeshBasicMaterial({ color:0x2a2622, side:T.BackSide })));
  [[0, 24, 0, 40, 30, 5.0], [-38, 10, 10, 20, 30, 2.2], [30, 12, -30, 24, 18, 1.4]].forEach(([x, y, z, w, h, k]) => {
    const pn = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color:new T.Color(1, 0.97, 0.93).multiplyScalar(k), side:T.DoubleSide }));
    pn.position.set(x, y, z); pn.lookAt(0, 0, 0); sala.add(pn);
  });
  const pmrem = new T.PMREMGenerator(render);
  cena.environment = pmrem.fromScene(sala, 0.04).texture;
  cena.environmentIntensity = 0.46;
  pmrem.dispose();
  const hemi = new T.HemisphereLight(0xfff6ee, 0x8a7566, 0.38); cena.add(hemi);
  const sol = new T.DirectionalLight(0xfff4e8, 2.5);
  sol.position.set(-15, 30, 10); sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left:-26, right:26, top:26, bottom:-26, near:5, far:90 });
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.03; sol.shadow.radius = 4;
  cena.add(sol);
  const contra = new T.DirectionalLight(0xc8dcff, 0.9); contra.position.set(6, 14, -30); cena.add(contra);
  const frente = new T.DirectionalLight(0xfff2ea, 0.5); frente.position.set(4, 10, 34); cena.add(frente);   // clareia unhas e dobras voltadas para o aluno
  luzDedo = new T.PointLight(0xffffff, 0, 9, 1.6); cena.add(luzDedo);

  const mesa = new T.Mesh(new T.PlaneGeometry(300, 300), new T.ShadowMaterial({ opacity:0.16 }));
  mesa.rotation.x = -Math.PI/2; mesa.receiveShadow = true; cena.add(mesa);

  cena.add(construirTeclado());
  anelMat = new T.MeshBasicMaterial({ color:css("--accent"), transparent:true, opacity:0.0, depthWrite:false });
  anel = new T.Mesh(new T.RingGeometry(0.93, 1.13, 48), anelMat);
  anel.rotation.x = -Math.PI/2; cena.add(anel);
  anelMat.depthTest = false; anel.renderOrder = 8;             // sempre visível, mesmo com o dedo na frente
  letra = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ transparent:true, opacity:0.0, depthTest:false, depthWrite:false, toneMapped:false }));
  letra.rotation.x = -Math.PI/2; letra.renderOrder = 9; cena.add(letra);

  ["E","D"].forEach(l => { maos[l] = construirMao(l); cena.add(maos[l].externo); });
  posicionarMaos();
}

/* ================= câmera orbital (arrastar para girar) ================= */
function enquadrar(){
  const w = cont.clientWidth || 600, h = cont.clientHeight || 300;
  camera.aspect = w/h; camera.updateProjectionMatrix();
  render.setSize(w, h, false);
  const tv = Math.tan(T.MathUtils.degToRad(camera.fov/2)), th = tv*camera.aspect;
  orb.dist = Math.max(15.6/th, 11.5/tv);
}
function aplicarCamera(){
  const alvo = new T.Vector3(0, 2.0, 2.4);
  const s = Math.sin(orb.polA), c = Math.cos(orb.polA);
  const dist = orb.dist*orb.zoomA;
  camera.position.set(alvo.x + dist*s*Math.sin(orb.yawA), alvo.y + dist*c, alvo.z + dist*s*Math.cos(orb.yawA));
  camera.lookAt(alvo);
}
function ligarOrbita(el){
  el.addEventListener("pointerdown", e => { orb.arr = { x:e.clientX, y:e.clientY, yaw:orb.yaw, pol:orb.pol }; el.setPointerCapture(e.pointerId); el.classList.add("arrastando"); acordar(); });
  el.addEventListener("pointermove", e => {
    if (!orb.arr) return;
    orb.yaw = Math.max(-1.0, Math.min(1.0, orb.arr.yaw - (e.clientX - orb.arr.x)*0.006));
    orb.pol = Math.max(0.22, Math.min(1.2, orb.arr.pol - (e.clientY - orb.arr.y)*0.005));
    acordar();
  });
  const fim = () => { orb.arr = null; el.classList.remove("arrastando"); };
  el.addEventListener("pointerup", fim); el.addEventListener("pointercancel", fim);
  el.addEventListener("dblclick", () => Maos3D.centralizar());
}

/* ================= laço de animação ================= */
const _w = new T_lazyVec();
function passo(ts){
  rodando = false;
  if (!vis) return;
  const dt = Math.min(0.05, ultimo ? (ts - ultimo)/1000 : 0.016); ultimo = ts; tempo += dt;
  const sua = k => reduz ? 1 : 1 - Math.exp(-dt*k);
  let mexendo = false;

  orb.yawA += (orb.yaw - orb.yawA)*sua(14); orb.polA += (orb.pol - orb.polA)*sua(14); orb.zoomA += (orb.zoom - orb.zoomA)*sua(12);
  if (Math.abs(orb.zoom - orb.zoomA) > 1e-4) mexendo = true;
  if (Math.abs(orb.yaw - orb.yawA) + Math.abs(orb.pol - orb.polA) > 1e-4) mexendo = true;
  aplicarCamera();

  /* teclas: afundar no toque, piscar no erro */
  for (const k in tecMesh){
    const t = tecMesh[k];
    if (t.press > 0){ t.press = Math.max(0, t.press - dt/0.17); mexendo = true; }
    if (t.erro > 0){ t.erro = Math.max(0, t.erro - dt/0.45); mexendo = true; }
    t.grupo.position.y = t.base - CURSO*Math.sin(Math.PI*Math.min(1, t.press > 0 ? 1 - t.press : 0));
    const alvo = estado.alvo === k && k in tecMesh;
    if (t.erro > 0) t.mat.emissive.set(css("--bad")).multiplyScalar(0.7*t.erro);
    else if (alvo) t.mat.emissive.set(css("--accent")).multiplyScalar(reduz ? 0.35 : 0.22 + 0.16*Math.sin(tempo*5));
    else t.mat.emissive.setRGB(0, 0, 0);
  }

  /* mãos: desloca a mão do dedo ativo um pouco na direção de teclas distantes */
  ["E","D"].forEach(l => {
    const m = maos[l];
    m.deslocAlvo.set(0, 0, 0);
    const d = estado.dig;
    if (d && d.lado === l && d.nome !== "thumb"){
      m.deslocAlvo.copy(deslocamentoPara(m, d, estado.alvo));
    }
    m.desloc.lerp(m.deslocAlvo, sua(9));
    if (m.desloc.distanceTo(m.deslocAlvo) > 1e-3) mexendo = true;
    porMao(m, m.desloc);
    Object.values(m.digitos).forEach(dg => {
      dg.goal.copy(metaDigito(m, dg));
      if (!reduz) dg.goal.y += Math.min(0.7, 0.4*Math.hypot(dg.goal.x - dg.cur.x, dg.goal.z - dg.cur.z));   // vai de uma tecla a outra em arco
      if (dg.press > 0){ dg.press = Math.max(0, dg.press - dt/0.17); mexendo = true; }
      const desce = Math.sin(Math.PI*(dg.press > 0 ? 1 - dg.press : 0));
      dg.goal.y -= desce*(estado.dig === dg ? 0.55 + CURSO : 0.5 + CURSO);
      dg.cur.lerp(dg.goal, sua(dg.press > 0 ? 40 : 15));
      if (dg.cur.distanceTo(dg.goal) > 2e-3) mexendo = true;
      const local = m.interno.worldToLocal(_w.get().copy(dg.cur));
      resolverIK(dg, local);
      /* brilho do dedo ativo */
      const alvoB = estado.dig === dg ? 1 : 0;
      dg.brilho += (alvoB - dg.brilho)*sua(10);
      if (Math.abs(alvoB - dg.brilho) > 1e-3) mexendo = true;
      const pulso = reduz ? 1 : 0.8 + 0.2*Math.sin(tempo*5);
      if (dg.mat){ dg.mat.emissive.set(COR_DEDO[dg.zona]); dg.mat.emissiveIntensity = 0.75*dg.brilho*pulso; }
      dg.matUnha.emissiveIntensity = (dg.mat ? 0.05 : 0) + 0.9*dg.brilho*pulso;
    });
    /* mão realista: um só material de pele — o shader acende os ossos do dedo que mais brilha */
    if (m.matPele){
      const u = m.matPele.userData.uni;
      let melhor = null;
      Object.values(m.digitos).forEach(dg => { if (!melhor || dg.brilho > melhor.brilho) melhor = dg; });
      const pulso = reduz ? 1 : 0.8 + 0.2*Math.sin(tempo*5);
      if (melhor && melhor.brilho > 0.002){
        u.ini.value = melhor.ossoIni; u.fim.value = melhor.ossoFim;
        u.cor.value.set(COR_REALCE[melhor.zona]); u.brilho.value = melhor.brilho*pulso;
      } else u.brilho.value = 0;
    }
  });

  /* anel de mira e luz sobre a tecla-alvo */
  const t = estado.alvo != null ? tecMesh[estado.alvo] : null;
  if (t){
    anel.position.set(t.x, t.topo + 0.02 - CURSO*Math.sin(Math.PI*Math.min(1, t.press > 0 ? 1 - t.press : 0)), t.z);
    const sx = Math.max(1, t.w/U*0.7);
    const pul = reduz ? 0 : (tempo*1.4) % 1;
    anel.scale.set(sx*(1 + pul*0.35), 1 + pul*0.35, 1);
    anelMat.opacity = reduz ? 0.6 : 0.75*(1 - pul);
    const rot = t.rotulo;                                       // a letra da tecla-alvo aparece por cima da mão
    letra.visible = !!rot;
    if (rot){
      if (letra.material.map !== rot.material.map){ letra.material.map = rot.material.map; letra.material.needsUpdate = true; }
      letra.scale.set(rot.geometry.parameters.width, rot.geometry.parameters.height, 1);
      letra.position.set(t.x, t.grupo.position.y + rot.position.y + 0.01, t.z);
      letra.material.opacity = 0.62;
    }
    luzDedo.position.set(t.x, t.topo + 3, t.z + 0.5);
    luzDedo.color.set(estado.dig ? COR_DEDO[estado.dig.zona] : "#ffffff");
    luzDedo.intensity = 18;
  } else { anelMat.opacity = 0; letra.visible = false; luzDedo.intensity = 0; }

  render.render(cena, camera);
  /* com uma tecla-alvo a pulsar continua animando; parado, só redesenha quando algo muda */
  if (mexendo || (t && !reduz)) acordar();
}
function acordar(){
  if (rodando || !vis || !render) return;
  rodando = true; requestAnimationFrame(passo);
}

/* ================= API ================= */
function normalizar(c){
  if (c == null) return null;
  if (c === " ") return " ";
  let k = c === "Ç" || c === "ç" ? "ç" : c.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (!(k in tecMesh)){
    const sup = {}; FILEIRAS.flat().forEach(d => { if (d[1]) sup[d[1]] = d[0]; });
    if (sup[c]) k = sup[c];
  }
  return k in tecMesh ? k : null;
}
function digitoDe(k){
  const d = DEDO_TECLA[k]; if (!d) return null;
  return maos[d[0]].digitos[d[1]];
}
const Maos3D = {
  ativo:false,
  TONS_PELE,
  COR_DEDO,
  iniciar(container, THREE, opc){
    T = THREE; cont = container; opc = opc || {};
    if (opc.pele) corPele = opc.pele;
    if (opc.translucida !== undefined) translucida = !!opc.translucida;
    reduz =matchMedia("(prefers-reduced-motion: reduce)").matches;
    render = new T.WebGLRenderer({ antialias:true, alpha:true, powerPreference:"high-performance" });
    if (!render.getContext()) throw new Error("WebGL indisponível");
    render.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    render.shadowMap.enabled = true; render.shadowMap.type = T.PCFShadowMap;
    render.toneMapping = T.ACESFilmicToneMapping; render.toneMappingExposure = 0.98;
    render.domElement.setAttribute("aria-hidden", "true");
    cont.appendChild(render.domElement);
    montarCena();
    enquadrar(); aplicarCamera();
    ligarOrbita(render.domElement);
    new ResizeObserver(() => { enquadrar(); acordar(); }).observe(cont);
    new IntersectionObserver(es => { vis = es[0].isIntersecting && !document.hidden; ultimo = 0; acordar(); }).observe(cont);
    document.addEventListener("visibilitychange", () => { vis = !document.hidden; ultimo = 0; acordar(); });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => Maos3D.tema());
    this.ativo = true;
    acordar();
    return true;
  },
  alvo(c){
    if (!this.ativo) return;
    const k = normalizar(c);
    estado.alvo = k;
    estado.dig = k != null ? digitoDe(k) : null;
    acordar();
  },
  tocar(c){
    if (!this.ativo) return;
    const k = normalizar(c); if (k == null) return;
    tecMesh[k].press = 1;
    const d = digitoDe(k); if (d) d.press = 1;
    acordar();
  },
  erro(c){
    if (!this.ativo) return;
    const k = normalizar(c); if (k == null) return;
    tecMesh[k].erro = 1; tecMesh[k].press = 1;
    acordar();
  },
  tema(){
    if (!this.ativo) return;
    cena.traverse(o => {
      if (o.name === "carcaca") o.material.color.set(css("--surface-2"));
      if (o.name === "rotulo"){ o.material.map.dispose(); o.material.map = rotuloTextura(o.userData.def, o.userData.w); o.material.needsUpdate = true; }
    });
    for (const k in tecMesh){ const t = tecMesh[k]; t.mat.color.set(t.tipo ? css("--key-bg") : corTecla(k)); }
    anelMat.color.set(css("--accent"));
    acordar();
  },
  centralizar(){ orb.yaw = 0; orb.pol = POL0; orb.zoom = 1; acordar(); },
  /* mão translúcida (deixa ver as teclas por baixo) ou opaca */
  translucida(on){
    translucida = !!on;
    if (this.ativo) ["E","D"].forEach(l => aplicarTranslucidez(maos[l]));
    acordar();
  },
  /* aproximar(0.5) = câmera na metade da distância; limites entre 0.35 e 1.3 */
  aproximar(f){ orb.zoom = Math.max(0.35, Math.min(1.3, f)); acordar(); },
  get zoom(){ return orb.zoom; },
  pele(hex){
    corPele = hex;
    if (!this.ativo) return;
    ["E","D"].forEach(l => maos[l].interno.traverse(o => {
      if (o.isMesh && o.material.sheen !== undefined && o.material.sheen > 0) o.material.color.set(hex);
    }));
    ["E","D"].forEach(l => maos[l].unhas && maos[l].unhas.forEach(corUnha));
    acordar();
  },
};
Maos3D._depurar = () => cena;   // inspeção pelo console (testes)
/* distância (cm) entre a ponta de cada dedo e a meta dela, e os ângulos usados (testes) */
Maos3D._medir = () => ["E","D"].flatMap(l => Object.values(maos[l].digitos).map(d => {
  const f = maos[l].interno.localToWorld(pontaFK(d, ...d.p, new T.Vector3()));
  return { lado:l, dedo:d.nome, ativo:estado.dig === d, erro:f.distanceTo(d.cur), falta:d.cur.distanceTo(metaDigito(maos[l], d)), p:d.p.map(v => +v.toFixed(2)) };
}));
window.Maos3D = Maos3D;
})();
