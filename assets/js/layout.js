/* ============================================================================
 * layout.js - navegação do site: abas, barra lateral no celular e busca
 * ----------------------------------------------------------------------------
 * O QUE ESTE ARQUIVO FAZ
 *   1. ROTAS: alterna entre as páginas "Sobre mim" e "Meu Hub" conforme o
 *      endereço (#/sobre-mim ou #/meu-hub), sem recarregar a página.
 *   2. ABA ATIVA: marca a aba correspondente na barra lateral.
 *   3. GAVETA: no celular, abre e fecha a barra lateral pelo botão ☰.
 *   4. BUSCA: ao digitar na busca do cabeçalho, leva o usuário ao Meu Hub
 *      (o filtro em si é feito pelo hub.js).
 *   5. ROLAGEM: elementos com data-rolar="id" rolam até a seção indicada.
 *
 * COMO ADICIONAR UMA NOVA PÁGINA/ABA
 *   a) No index.html: crie <section id="pagina-xxx" class="pagina" hidden> e
 *      uma aba <a id="aba-xxx" class="aba" href="#/xxx"> na barra lateral.
 *   b) Aqui, em ROTAS, acrescente: "xxx": { pagina: "pagina-xxx", aba: "aba-xxx", titulo: "..." }.
 *
 * Por que "#/" (hash)? Mudar só a parte depois do # não recarrega a página e
 * funciona também ao abrir o index.html por duplo clique ou em hospedagem simples.
 * ========================================================================== */

(() => {
  "use strict";

  /* ==========================================================================
   * 1. CONFIGURAÇÃO DAS ROTAS
   * ======================================================================== */

  // chave = o que vem depois de "#/" no endereço.
  const ROTAS = {
    "sobre-mim": { pagina: "pagina-sobre-mim", aba: "aba-sobre-mim", titulo: "Sobre mim" },
    "meu-hub":   { pagina: "pagina-meu-hub",   aba: "aba-meu-hub",   titulo: "Meu Hub" },
  };
  const ROTA_PADRAO = "sobre-mim";   // página inicial do site
  const NOME_DO_SITE = "FS Digital";

  const conteudo = document.getElementById("conteudo");
  const lateral = document.getElementById("lateral");
  const fundoLateral = document.getElementById("fundo-lateral");
  const botaoMenu = document.getElementById("btn-menu");
  const campoBusca = document.getElementById("busca");


  /* ==========================================================================
   * 2. ROTAS E ABAS
   * ======================================================================== */

  /** Lê a rota do endereço. "#/meu-hub" -> "meu-hub". Qualquer coisa desconhecida -> página inicial. */
  function rotaAtual() {
    const nome = location.hash.replace(/^#\/?/, "");
    return Object.prototype.hasOwnProperty.call(ROTAS, nome) ? nome : ROTA_PADRAO;
  }

  /** Mostra a página da rota atual, esconde as outras e marca a aba ativa. */
  function mostrarRota() {
    const atual = rotaAtual();
    for (const [nome, rota] of Object.entries(ROTAS)) {
      const ativa = nome === atual;
      document.getElementById(rota.pagina).hidden = !ativa;
      const aba = document.getElementById(rota.aba);
      if (ativa) aba.setAttribute("aria-current", "page");
      else aba.removeAttribute("aria-current");
    }
    document.title = `${ROTAS[atual].titulo} · ${NOME_DO_SITE}`;
    conteudo.scrollTop = 0;     // cada página começa do topo
    fecharMenu();               // no celular, fecha a gaveta depois de escolher uma aba
  }

  window.addEventListener("hashchange", mostrarRota);


  /* ==========================================================================
   * 3. BARRA LATERAL COMO GAVETA (CELULAR)
   * ======================================================================== */

  function abrirMenu() {
    lateral.classList.add("aberta");
    fundoLateral.hidden = false;
    botaoMenu.setAttribute("aria-expanded", "true");
    botaoMenu.setAttribute("aria-label", "Fechar menu");
  }

  function fecharMenu() {
    lateral.classList.remove("aberta");
    fundoLateral.hidden = true;
    botaoMenu.setAttribute("aria-expanded", "false");
    botaoMenu.setAttribute("aria-label", "Abrir menu");
  }

  botaoMenu.addEventListener("click", () => {
    if (lateral.classList.contains("aberta")) fecharMenu();
    else abrirMenu();
  });
  fundoLateral.addEventListener("click", fecharMenu);

  // Esc fecha a gaveta.
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && lateral.classList.contains("aberta")) fecharMenu();
  });

  // Ao girar o celular ou alargar a janela (volta ao layout de computador),
  // garantimos que a gaveta não fique "presa" aberta.
  window.matchMedia("(min-width: 861px)").addEventListener("change", fecharMenu);


  /* ==========================================================================
   * 4. BUSCA DO CABEÇALHO E 5. ROLAGEM INTERNA
   * ======================================================================== */

  // Digitar na busca leva ao Meu Hub (quem filtra os ícones é o hub.js, que
  // também escuta este mesmo campo).
  campoBusca.addEventListener("input", () => {
    if (rotaAtual() !== "meu-hub") location.hash = "#/meu-hub";
  });

  // <button data-rolar="id"> rola suavemente até o elemento com esse id.
  document.addEventListener("click", (e) => {
    const gatilho = e.target.closest("[data-rolar]");
    if (!gatilho) return;
    const alvo = document.getElementById(gatilho.getAttribute("data-rolar"));
    if (alvo) alvo.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // O link "pular para o conteúdo" usa href="#conteudo", que não é uma rota:
  // em vez de mexer no endereço, apenas movemos o foco.
  document.querySelector("[data-sem-rota]").addEventListener("click", (e) => {
    e.preventDefault();
    conteudo.focus();
  });


  /* ==========================================================================
   * INICIALIZAÇÃO
   * ======================================================================== */
  mostrarRota();
})();
