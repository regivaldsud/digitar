/* Contador de visitas do DIGITAR 3 no site (só entra em site/app; o programa do Windows não conta nada).
 * O programa é WebAssembly e não avisa a página: aqui se observa o progresso que ele grava no navegador e, quando
 * surge um exercício ou teste novo, marca-se a fase. Nada do conteúdo do progresso sai do computador. */
(function () {
  "use strict";
  var CHAVE = "digitar.v2", vistos = null;
  function medir(texto) {
    var a = JSON.parse(texto), d = (a.alunos[a.ativo] || {}).dados || {}, s = d.sessoes || [], t = d.testes || [];
    var ultima = s[s.length - 1];
    return { aluno: a.ativo, s: ultima ? ultima.data : 0, licao: ultima ? ultima.licao : null, t: t.length ? t[t.length - 1].data : 0 };
  }
  try { vistos = medir(localStorage.getItem(CHAVE)); } catch (e) {}
  function fase(id) { if (window.Contador) window.Contador.fase(id); }
  var gravar = Storage.prototype.setItem;
  Storage.prototype.setItem = function (chave, valor) {
    gravar.call(this, chave, valor);                         // primeiro o progresso, sempre
    if (chave !== CHAVE) return;
    try {
      var agora = medir(valor), antes = vistos;
      vistos = agora;
      if (antes && antes.aluno !== agora.aluno) return;      // trocou de aluno: nada foi concluído
      if (agora.s && agora.s !== (antes ? antes.s : 0)) {
        fase("exercicio");
        if (typeof agora.licao === "number") fase("licao-" + agora.licao);          // já é o número da lição, a partir de 1
      }
      if (agora.t && agora.t !== (antes ? antes.t : 0)) fase("teste");
    } catch (e) {}
  };
})();
