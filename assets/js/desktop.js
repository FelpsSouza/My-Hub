/* ============================================================================
 * desktop.js - lógica da área de trabalho do Meu Hub
 * ----------------------------------------------------------------------------
 * O QUE ESTE ARQUIVO FAZ
 *   1. Descobre quais arquivos e pastas existem em apostilas/ (a "árvore").
 *   2. Desenha um ícone para cada item na área de trabalho.
 *   3. Abre pastas num "explorador" e arquivos num "visualizador" (janelas).
 *   4. Fica de olho na pasta e cria/remove ícones sozinho quando ela muda.
 *
 * DE ONDE VEM A LISTA DE ARQUIVOS (duas fontes, nesta ordem)
 *   a) AO VIVO: o servidor (python3 servidor.py) responde em api/arvore com o
 *      conteúdo atual da pasta. A página consulta isso a cada poucos segundos.
 *   b) MANIFESTO: se não há servidor (duplo clique no index.html, site
 *      hospedado), usa a "foto" gravada em data/manifesto.js (window.MANIFESTO).
 *
 * FORMATO DE CADA ITEM DA ÁRVORE (igual nas duas fontes)
 *   { nome, tipo: "pasta"|"arquivo", caminho, filhos?, tamanho?, modificado? }
 *
 * ORGANIZAÇÃO DO ARQUIVO (use as seções para se localizar)
 *   1. Configurações e tabela de tipos de arquivo
 *   2. Funções utilitárias
 *   3. Estado da página
 *   4. Carregar e atualizar a árvore
 *   5. Ícones da área de trabalho
 *   6. Gerenciador de janelas
 *   7. Explorador de pastas
 *   8. Visualizador de arquivos
 *   9. Relógio e inicialização
 *
 * Guia completo para manutenção: docs/MANUTENCAO.md
 * ========================================================================== */

// Envolvemos tudo numa função que se executa sozinha ( () => { ... } )() para
// que nossas variáveis não vazem para o escopo global da página.
(() => {
  "use strict"; // modo estrito: o navegador avisa de erros comuns em vez de ignorá-los


  /* ==========================================================================
   * 1. CONFIGURAÇÕES E TABELA DE TIPOS DE ARQUIVO
   * ======================================================================== */

  const URL_API = "api/arvore";      // rota do servidor com a lista ao vivo (relativa à página)
  const INTERVALO_MS = 3000;         // de quanto em quanto tempo consultar o servidor (3 s)
  const LIMITE_TEXTO = 200000;       // máximo de caracteres exibidos na prévia de texto
  const NOME_RAIZ = "Apostilas";     // nome exibido para a pasta raiz (apostilas/)

  /**
   * Tabela de tipos de arquivo. Para suportar uma nova extensão, basta
   * acrescentá-la na lista `ext` do tipo certo (ou criar um tipo novo aqui).
   *
   *   id     - nome interno do tipo
   *   icone  - emoji mostrado no ícone
   *   rotulo - nome amigável, usado nas mensagens
   *   ext    - extensões (minúsculas, sem ponto) que pertencem ao tipo
   *   previa - como mostrar dentro da janela:
   *            "pdf" | "imagem" | "audio" | "video" | "texto" | null (sem prévia)
   */
  const TIPOS = [
    { id: "pdf",          icone: "📕", rotulo: "PDF",                 previa: "pdf",    ext: ["pdf"] },
    { id: "imagem",       icone: "🖼️", rotulo: "imagem",              previa: "imagem", ext: ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif"] },
    { id: "audio",        icone: "🎵", rotulo: "áudio",               previa: "audio",  ext: ["mp3", "wav", "ogg", "m4a", "flac"] },
    { id: "video",        icone: "🎬", rotulo: "vídeo",               previa: "video",  ext: ["mp4", "webm", "mov"] },
    { id: "texto",        icone: "📝", rotulo: "texto",               previa: "texto",  ext: ["txt", "md", "csv", "log", "ini", "yml", "yaml", "toml", "xml", "json"] },
    { id: "codigo",       icone: "💻", rotulo: "código",              previa: "texto",  ext: ["py", "js", "ts", "jsx", "tsx", "css", "html", "htm", "sh", "bat", "ps1", "sql", "java", "c", "cpp", "cs", "php", "rb", "go"] },
    { id: "documento",    icone: "📘", rotulo: "documento do Word",   previa: null,     ext: ["doc", "docx", "odt", "rtf"] },
    { id: "planilha",     icone: "📗", rotulo: "planilha",            previa: null,     ext: ["xls", "xlsx", "ods"] },
    { id: "apresentacao", icone: "📙", rotulo: "apresentação",        previa: null,     ext: ["ppt", "pptx", "odp"] },
    { id: "compactado",   icone: "🗜️", rotulo: "arquivo compactado",  previa: null,     ext: ["zip", "rar", "7z", "tar", "gz"] },
  ];

  const TIPO_PASTA = { id: "pasta", icone: "📁", rotulo: "pasta", previa: null };
  const TIPO_OUTRO = { id: "outro", icone: "📄", rotulo: "arquivo", previa: null }; // extensão desconhecida


  /* ==========================================================================
   * 2. FUNÇÕES UTILITÁRIAS
   * ======================================================================== */

  /**
   * Cria um elemento HTML de forma segura.
   *   h("button", { class: "x", text: "Oi", onclick: fn }, filho1, filho2)
   * - "text" usa textContent: o texto NUNCA é interpretado como HTML, então um
   *   arquivo chamado "<img onerror=...>" não executa nada (evita injeção de código).
   * - chaves que começam com "on" viram ouvintes de evento (onclick -> "click").
   * - qualquer outra chave vira atributo HTML.
   * - filhos "vazios" (null/undefined) são ignorados, o que facilita condicionais.
   */
  function h(tag, props = {}, ...filhos) {
    const no = document.createElement(tag);
    for (const [chave, valor] of Object.entries(props)) {
      if (chave === "class") no.className = valor;
      else if (chave === "text") no.textContent = valor;
      else if (chave.startsWith("on")) no.addEventListener(chave.slice(2), valor);
      else no.setAttribute(chave, valor);
    }
    for (const filho of filhos) if (filho) no.append(filho);
    return no;
  }

  /** Extensão em minúsculas, sem o ponto. "Aula 1.PDF" -> "pdf". Sem extensão -> "". */
  function extensaoDe(nome) {
    const i = nome.lastIndexOf(".");
    return i > 0 ? nome.slice(i + 1).toLowerCase() : "";
  }

  /** Descobre o tipo (da tabela TIPOS) de um item da árvore. */
  function tipoDe(item) {
    if (item.tipo === "pasta") return TIPO_PASTA;
    const ext = extensaoDe(item.nome);
    return TIPOS.find((t) => t.ext.includes(ext)) || TIPO_OUTRO;
  }

  /** Nome para exibir sob o ícone: arquivos sem a extensão (ela vai na etiqueta). */
  function nomeSemExtensao(item) {
    if (item.tipo === "pasta") return item.nome;
    const ext = extensaoDe(item.nome);
    return ext ? item.nome.slice(0, -(ext.length + 1)) : item.nome;
  }

  /**
   * Converte um caminho do projeto em endereço (URL) seguro.
   * Nomes com espaço, acento ou "#" precisam ser codificados: cada pedaço do
   * caminho passa por encodeURIComponent ("Lição 1.pdf" -> "Li%C3%A7%C3%A3o%201.pdf").
   */
  function urlDoCaminho(caminho) {
    return caminho.split("/").map(encodeURIComponent).join("/");
  }

  /** Caminho da pasta que contém o item: "apostilas/a/b" -> "apostilas/a". */
  function paiDe(caminho) {
    return caminho.split("/").slice(0, -1).join("/");
  }

  /** Nome exibido de uma pasta a partir do seu caminho (a raiz usa NOME_RAIZ). */
  function nomeDaPasta(caminho) {
    return caminho.includes("/") ? caminho.split("/").pop() : NOME_RAIZ;
  }

  /** Bytes -> texto legível: 1536 -> "1,5 KB". */
  function formatarTamanho(bytes) {
    if (typeof bytes !== "number") return "";
    const unidades = ["B", "KB", "MB", "GB"];
    let valor = bytes;
    let i = 0;
    while (valor >= 1024 && i < unidades.length - 1) { valor /= 1024; i++; }
    return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: i === 0 ? 0 : 1 })} ${unidades[i]}`;
  }

  /** Data ISO -> "29/11/2026". Devolve "" se não houver data (modo manifesto). */
  function formatarData(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  }

  /** Data ISO -> "29/11 15:05" (usada no selo do manifesto). */
  function formatarDataHora(iso) {
    return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  }


  /* ==========================================================================
   * 3. ESTADO DA PÁGINA
   * Variáveis que guardam "o que está acontecendo agora".
   * ======================================================================== */

  // Referências aos elementos fixos do index.html (buscados uma única vez).
  const areaIcones = document.getElementById("icones");
  const camadaJanelas = document.getElementById("janelas");
  const barraTarefas = document.getElementById("tarefas");
  const campoBusca = document.getElementById("busca");
  const mensagemVazia = document.getElementById("vazio");
  const selo = document.getElementById("selo");
  const relogio = document.getElementById("relogio");

  let arvore = null;            // pasta raiz atual (resultado de carregarArvore)
  let assinatura = "";          // a árvore em texto JSON: serve para detectar mudanças
  let modoAtual = null;         // "ao-vivo" ou "manifesto"
  const indice = new Map();     // caminho -> item (busca rápida de qualquer item)
  const janelas = new Map();    // id da janela -> objeto da janela (ver novaJanela)
  let ordemZ = 10;              // controla qual janela fica por cima (z-index)
  let cascata = 0;              // desloca cada nova janela um pouco, para não empilhar exatas


  /* ==========================================================================
   * 4. CARREGAR E ATUALIZAR A ÁRVORE
   * ======================================================================== */

  /**
   * Busca a árvore de arquivos. Tenta o servidor primeiro; se não houver,
   * usa o manifesto. Devolve { raiz, modo, geradoEm } ou null se nada funcionar.
   */
  async function carregarArvore() {
    // fetch() só funciona com http(s). Abrindo o arquivo por duplo clique
    // (protocolo file://) pulamos direto para o manifesto.
    if (location.protocol === "http:" || location.protocol === "https:") {
      try {
        const resposta = await fetch(URL_API, { cache: "no-store" });
        if (resposta.ok) {
          const dados = await resposta.json();
          if (dados && dados.raiz) return { raiz: dados.raiz, modo: "ao-vivo" };
        }
      } catch (erro) {
        // Servidor ausente (ex.: GitHub Pages): sem problema, cai no manifesto.
      }
    }
    if (window.MANIFESTO && window.MANIFESTO.raiz) {
      return { raiz: window.MANIFESTO.raiz, modo: "manifesto", geradoEm: window.MANIFESTO.geradoEm };
    }
    return null;
  }

  /** Reconstrói o índice caminho -> item, percorrendo a árvore inteira. */
  function indexar(item) {
    indice.set(item.caminho, item);
    for (const filho of item.filhos || []) indexar(filho);
  }

  /** Lista plana com TODOS os itens abaixo de uma pasta (usada na busca). */
  function achatar(pasta, saida = []) {
    for (const filho of pasta.filhos || []) {
      saida.push(filho);
      if (filho.tipo === "pasta") achatar(filho, saida);
    }
    return saida;
  }

  /**
   * Consulta a árvore e, SE ela mudou desde a última vez, redesenha tudo o que
   * depende dela (ícones e janelas abertas). É chamada ao iniciar e depois
   * repetidamente (a cada INTERVALO_MS) quando estamos no modo ao vivo.
   */
  async function atualizar() {
    const dados = await carregarArvore();
    if (!dados) {
      mostrarErroSemDados();
      return;
    }
    modoAtual = dados.modo;
    atualizarSelo(dados);

    const nova = JSON.stringify(dados.raiz);
    if (nova === assinatura) return;       // nada mudou: não redesenha à toa

    assinatura = nova;
    arvore = dados.raiz;
    indice.clear();
    indexar(arvore);
    desenharIcones();
    atualizarJanelas();
  }

  /** Mensagem exibida quando não há servidor nem manifesto. */
  function mostrarErroSemDados() {
    selo.textContent = "sem dados";
    selo.className = "selo erro";
    mensagemVazia.hidden = false;
    mensagemVazia.textContent =
      "Não encontrei a lista de arquivos. Rode \"python3 servidor.py\" e abra http://localhost:8000, " +
      "ou gere o manifesto com \"python3 servidor.py --gerar\".";
  }

  /** Atualiza o selo da barra de tarefas (ao vivo x manifesto). */
  function atualizarSelo(dados) {
    if (dados.modo === "ao-vivo") {
      selo.textContent = "● ao vivo";
      selo.className = "selo vivo";
      selo.title = "Conectado ao servidor: novos arquivos aparecem sozinhos em poucos segundos.";
    } else {
      selo.textContent = "manifesto" + (dados.geradoEm ? " · " + formatarDataHora(dados.geradoEm) : "");
      selo.className = "selo estatico";
      selo.title =
        "Sem servidor: mostrando a lista gravada em data/manifesto.js. " +
        "Para ver mudanças na hora, use python3 servidor.py.";
    }
  }


  /* ==========================================================================
   * 5. ÍCONES DA ÁREA DE TRABALHO
   * ======================================================================== */

  /** Cria o botão de ícone de um arquivo ou pasta. */
  function criarIcone(item) {
    const tipo = tipoDe(item);
    const ext = item.tipo === "arquivo" ? extensaoDe(item.nome) : "";
    return h(
      "button",
      {
        class: "icone",
        type: "button",
        title: item.caminho,                       // dica ao passar o mouse: caminho completo
        onclick: () => abrir(item.caminho),
      },
      h("span", { class: "glifo", text: tipo.icone, "aria-hidden": "true" }),
      h("span", { class: "rotulo", text: nomeSemExtensao(item) }),
      ext ? h("span", { class: "ext", text: ext }) : null
    );
  }

  /**
   * Redesenha todos os ícones.
   * - Sem busca: mostra o conteúdo da pasta raiz (apostilas/).
   * - Com busca: mostra TODOS os itens, de qualquer pasta, cujo nome contenha o texto.
   */
  function desenharIcones() {
    const consulta = campoBusca.value.trim().toLowerCase();
    const itens = consulta
      ? achatar(arvore).filter((item) => item.nome.toLowerCase().includes(consulta))
      : arvore.filhos;

    // replaceChildren troca todo o conteúdo da área de uma vez.
    areaIcones.replaceChildren(...itens.map(criarIcone));

    mensagemVazia.hidden = itens.length > 0;
    mensagemVazia.textContent = consulta
      ? "Nada encontrado para essa busca."
      : "A pasta apostilas está vazia. Copie arquivos ou pastas para dentro dela e os ícones aparecem aqui.";
  }

  /** Abre um item: pasta -> explorador; arquivo -> visualizador. */
  function abrir(caminho) {
    const item = indice.get(caminho);
    if (!item) return;
    if (item.tipo === "pasta") abrirExplorador(caminho);
    else abrirVisualizador(caminho);
  }

  // Digitar na busca refiltra os ícones imediatamente.
  campoBusca.addEventListener("input", () => { if (arvore) desenharIcones(); });


  /* ==========================================================================
   * 6. GERENCIADOR DE JANELAS
   * Cada janela é um objeto: { id, el, tituloEl, corpo, tarefa, atualizar }
   *   el        - o elemento HTML da janela
   *   corpo     - onde o conteúdo é colocado
   *   tarefa    - o botão dela na barra de tarefas
   *   atualizar - função opcional chamada quando a árvore muda
   * ======================================================================== */

  /** Cria uma janela vazia (moldura + barra de título + botão na barra de tarefas). */
  function novaJanela(id, titulo) {
    const tituloEl = h("span", { class: "titulo", text: titulo });
    const botaoMin = h("button", { type: "button", "aria-label": "Minimizar", text: "–", onclick: () => minimizar(id, true) });
    const botaoFechar = h("button", { class: "fechar", type: "button", "aria-label": "Fechar", text: "✕", onclick: () => fechar(id) });
    const barra = h("div", { class: "barra" }, tituloEl, botaoMin, botaoFechar);
    const corpo = h("div", { class: "corpo" });
    const el = h("section", { class: "janela", role: "dialog", "aria-label": titulo }, barra, corpo);

    posicionarNova(el);
    el.addEventListener("pointerdown", () => focar(id));   // clicar na janela a traz para a frente

    const tarefa = h("button", { class: "tarefa", type: "button", text: titulo, onclick: () => alternarTarefa(id) });

    camadaJanelas.append(el);
    barraTarefas.append(tarefa);

    const janela = { id, el, tituloEl, corpo, tarefa, atualizar: null };
    janelas.set(id, janela);
    tornarArrastavel(el, barra);
    focar(id);
    return janela;
  }

  /** Posiciona a janela nova à direita dos ícones, com um leve deslocamento em cascata. */
  function posicionarNova(el) {
    // Última coluna de ícones: a janela abre depois dela para não cobrir outros ícones.
    const bordaIcones = [...areaIcones.children].reduce(
      (maior, icone) => Math.max(maior, icone.offsetLeft + icone.offsetWidth), 0
    );
    const x = Math.min(bordaIcones + 20, window.innerWidth * 0.35);  // nunca passa de 35% da tela
    const deslocamento = (cascata++ % 6) * 28;
    el.style.left = x + deslocamento + "px";
    el.style.top = 36 + deslocamento + "px";
  }

  /** Muda o título de uma janela (barra, botão da tarefa e acessibilidade). */
  function definirTitulo(janela, titulo) {
    janela.tituloEl.textContent = titulo;
    janela.tarefa.textContent = titulo;
    janela.el.setAttribute("aria-label", titulo);
  }

  /** Traz a janela para a frente e marca como ativa (barra escura e botão destacado). */
  function focar(id) {
    for (const [chave, j] of janelas) {
      const ativa = chave === id;
      j.el.classList.toggle("ativa", ativa);
      j.tarefa.classList.toggle("ativa", ativa && !j.el.classList.contains("minimizada"));
    }
    const janela = janelas.get(id);
    if (janela) janela.el.style.zIndex = ++ordemZ;   // z-index maior = mais à frente
  }

  /** Esconde (true) ou mostra (false) a janela, sem fechá-la. */
  function minimizar(id, minimizada) {
    const janela = janelas.get(id);
    if (!janela) return;
    janela.el.classList.toggle("minimizada", minimizada);
    if (minimizada) janela.tarefa.classList.remove("ativa");
    else focar(id);
  }

  /** Reabre uma janela minimizada ou traz para a frente uma já visível. */
  function restaurar(id) {
    minimizar(id, false);
  }

  /** Clique no botão da barra de tarefas: minimiza se estiver ativa, senão mostra. */
  function alternarTarefa(id) {
    const janela = janelas.get(id);
    if (!janela) return;
    const escondida = janela.el.classList.contains("minimizada");
    const ativa = janela.el.classList.contains("ativa");
    minimizar(id, !escondida && ativa);
  }

  /** Fecha e remove a janela. */
  function fechar(id) {
    const janela = janelas.get(id);
    if (!janela) return;
    janela.el.remove();
    janela.tarefa.remove();
    janelas.delete(id);
  }

  /**
   * Permite arrastar a janela pela barra de título.
   * Usa "pointer events", que funcionam igual para mouse, toque e caneta.
   */
  function tornarArrastavel(el, alca) {
    alca.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;         // clicar em minimizar/fechar não arrasta
      alca.setPointerCapture(e.pointerId);            // continua recebendo o movimento mesmo fora da barra
      const inicioX = e.clientX, inicioY = e.clientY; // onde o mouse estava
      const origemX = el.offsetLeft, origemY = el.offsetTop; // onde a janela estava

      const mover = (ev) => {
        // Limites: a janela nunca some totalmente da tela.
        const maxX = window.innerWidth - 80;
        const maxY = window.innerHeight - 48 - 40;
        const x = Math.min(Math.max(origemX + ev.clientX - inicioX, -el.offsetWidth + 80), maxX);
        const y = Math.min(Math.max(origemY + ev.clientY - inicioY, 0), maxY);
        el.style.left = x + "px";
        el.style.top = y + "px";
      };
      const soltar = () => {
        alca.removeEventListener("pointermove", mover);
        alca.removeEventListener("pointerup", soltar);
      };
      alca.addEventListener("pointermove", mover);
      alca.addEventListener("pointerup", soltar);
    });
  }

  /**
   * Chamada sempre que a árvore muda: cada janela se atualiza.
   * - Janelas de arquivo cujo arquivo sumiu são fechadas.
   * - Janelas de pasta redesenham a lista (e sobem de nível se a pasta sumiu).
   */
  function atualizarJanelas() {
    for (const [id, janela] of [...janelas]) {
      if (janela.caminhoArquivo && !indice.has(janela.caminhoArquivo)) {
        fechar(id);
      } else if (janela.atualizar) {
        janela.atualizar();
      }
    }
  }

  // Tecla Esc fecha a janela que está em foco.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    for (const [id, janela] of janelas) {
      if (janela.el.classList.contains("ativa")) { fechar(id); break; }
    }
  });


  /* ==========================================================================
   * 7. EXPLORADOR DE PASTAS
   * Janela que lista o conteúdo de uma pasta. Clicar numa subpasta navega
   * dentro da mesma janela; clicar num arquivo abre o visualizador.
   * ======================================================================== */

  /** Abre (ou traz para a frente) o explorador de uma pasta. */
  function abrirExplorador(caminho) {
    const id = "pasta:" + caminho;
    if (janelas.has(id)) { restaurar(id); return; }   // já aberta: só mostra

    const janela = novaJanela(id, nomeDaPasta(caminho));
    janela.pasta = caminho;                           // pasta que está sendo exibida agora
    janela.atualizar = () => desenharExplorador(janela);
    desenharExplorador(janela);
  }

  /** (Re)desenha o conteúdo do explorador com base na árvore atual. */
  function desenharExplorador(janela) {
    // Se a pasta foi apagada enquanto estava aberta, sobe até uma que ainda exista.
    while (!indice.has(janela.pasta) && janela.pasta.includes("/")) {
      janela.pasta = paiDe(janela.pasta);
    }
    const pasta = indice.get(janela.pasta);
    if (!pasta) { fechar(janela.id); return; }

    definirTitulo(janela, nomeDaPasta(janela.pasta));

    // --- Topo: botão "Subir" + caminho clicável (migalhas) ---
    const partes = janela.pasta.split("/");           // ["apostilas", "Pasta", "Subpasta"]
    const irPara = (novoCaminho) => { janela.pasta = novoCaminho; desenharExplorador(janela); };

    const atributosSubir = { class: "botao contorno", type: "button", text: "⬆ Subir", onclick: () => irPara(paiDe(janela.pasta)) };
    if (partes.length <= 1) atributosSubir.disabled = "";  // na raiz não há para onde subir

    const migalhas = h("div", { class: "migalhas" });
    partes.forEach((parte, i) => {
      if (i > 0) migalhas.append(h("span", { class: "separador", text: "›" }));
      migalhas.append(h("button", {
        class: "migalha",
        type: "button",
        text: i === 0 ? NOME_RAIZ : parte,
        onclick: () => irPara(partes.slice(0, i + 1).join("/")),
      }));
    });
    const topo = h("div", { class: "topo-explorador" }, h("button", atributosSubir), migalhas);

    // --- Lista de itens ---
    let lista;
    if (pasta.filhos.length === 0) {
      lista = h("p", { class: "aviso", text: "Esta pasta está vazia." });
    } else {
      lista = h("div", { class: "lista" }, ...pasta.filhos.map((filho) => {
        const tipo = tipoDe(filho);
        const info = filho.tipo === "pasta" ? "pasta" : formatarTamanho(filho.tamanho);
        return h(
          "button",
          {
            class: "linha",
            type: "button",
            onclick: () => (filho.tipo === "pasta" ? irPara(filho.caminho) : abrirVisualizador(filho.caminho)),
          },
          h("span", { class: "glifo", text: tipo.icone, "aria-hidden": "true" }),
          h("span", { class: "nome", text: filho.nome }),
          h("span", { class: "info", text: info }),
          h("span", { class: "info", text: formatarData(filho.modificado) })
        );
      }));
    }

    janela.corpo.replaceChildren(topo, lista);
  }


  /* ==========================================================================
   * 8. VISUALIZADOR DE ARQUIVOS
   * Mostra os dados do arquivo e, quando o navegador sabe exibir o formato,
   * uma pré-visualização (PDF, imagem, áudio, vídeo, texto/código).
   * Outros formatos (Word, Excel...) ganham botões para abrir/baixar.
   * ======================================================================== */

  /** Abre (ou traz para a frente) a janela de um arquivo. */
  function abrirVisualizador(caminho) {
    const item = indice.get(caminho);
    if (!item) return;

    const id = "arquivo:" + caminho;
    if (janelas.has(id)) { restaurar(id); return; }

    const tipo = tipoDe(item);
    const url = urlDoCaminho(caminho);
    const ext = extensaoDe(item.nome);

    const janela = novaJanela(id, item.nome);
    janela.caminhoArquivo = caminho;   // permite fechar a janela se o arquivo for apagado

    // Cabeçalho: ícone, nome e detalhes (tipo, tamanho, data).
    const detalhes = [
      ext ? ext.toUpperCase() : tipo.rotulo,
      formatarTamanho(item.tamanho),
      item.modificado ? "modificado em " + formatarDataHora(item.modificado) : "",
    ].filter(Boolean).join(" · ");

    const cabecalho = h(
      "div",
      { class: "cabecalho-arquivo" },
      h("span", { class: "glifo", text: tipo.icone, "aria-hidden": "true" }),
      h("div", {}, h("h2", { text: item.nome }), h("p", { class: "meta", text: detalhes }), h("p", { class: "meta", text: caminho }))
    );

    // Botões: abrir em nova aba e baixar (o atributo "download" força o download).
    const acoes = h(
      "div",
      { class: "acoes" },
      h("a", { class: "botao", href: url, target: "_blank", rel: "noopener", text: "Abrir em nova aba" }),
      h("a", { class: "botao contorno", href: url, download: item.nome, text: "Baixar" })
    );

    janela.corpo.replaceChildren(cabecalho, acoes, criarPrevia(tipo, url, item));
  }

  /** Monta a pré-visualização adequada ao tipo do arquivo. */
  function criarPrevia(tipo, url, item) {
    switch (tipo.previa) {
      case "pdf":
        // O próprio navegador exibe PDFs dentro de um <iframe>.
        return h("iframe", { class: "previa", src: url, title: "Pré-visualização de " + item.nome });
      case "imagem":
        return h("img", { class: "previa-midia", src: url, alt: item.nome });
      case "audio":
        return h("audio", { class: "previa-midia", src: url, controls: "" });
      case "video":
        return h("video", { class: "previa-midia", src: url, controls: "" });
      case "texto":
        return criarPreviaDeTexto(url);
      default:
        // Sem prévia no navegador (Word, Excel, compactados, desconhecidos).
        return h("p", {
          class: "aviso",
          text:
            `O navegador não consegue exibir este formato (${tipo.rotulo}) dentro da página. ` +
            "Use \"Abrir em nova aba\" ou \"Baixar\". Dica: salvar o documento também como PDF " +
            "permite a pré-visualização aqui.",
        });
    }
  }

  /**
   * Prévia de arquivos de texto: baixa o conteúdo com fetch e coloca num <pre>.
   * Usamos textContent, então até um .html é mostrado como texto (nunca executado).
   */
  function criarPreviaDeTexto(url) {
    const caixa = h("pre", { class: "texto", text: "Carregando…" });
    fetch(url, { cache: "no-store" })
      .then((resposta) => {
        if (!resposta.ok) throw new Error("HTTP " + resposta.status);
        return resposta.text();
      })
      .then((texto) => {
        caixa.textContent = texto.length > LIMITE_TEXTO
          ? texto.slice(0, LIMITE_TEXTO) + "\n\n… (prévia cortada; use \"Abrir em nova aba\" para ver tudo)"
          : texto;
      })
      .catch(() => {
        // Acontece, por exemplo, ao abrir a página por duplo clique (file://).
        caixa.textContent =
          "Não foi possível carregar a prévia. Para ver arquivos de texto aqui, " +
          "abra o site pelo servidor (python3 servidor.py). Você ainda pode usar \"Abrir em nova aba\".";
      });
    return caixa;
  }


  /* ==========================================================================
   * 9. RELÓGIO E INICIALIZAÇÃO
   * ======================================================================== */

  /** Atualiza o relógio da barra de tarefas. */
  function atualizarRelogio() {
    const agora = new Date();
    relogio.textContent = agora.toLocaleString("pt-BR", {
      weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
    });
    relogio.dateTime = agora.toISOString();
  }

  /** Ponto de partida: carrega a árvore e liga a atualização automática. */
  async function iniciar() {
    atualizarRelogio();
    setInterval(atualizarRelogio, 30000);

    await atualizar();

    // No modo ao vivo, consultamos o servidor de tempos em tempos. É isso que faz
    // um arquivo novo "aparecer sozinho". Abas escondidas não consultam (economiza recursos).
    if (modoAtual === "ao-vivo") {
      setInterval(() => { if (!document.hidden) atualizar(); }, INTERVALO_MS);
      // Ao voltar para a aba, atualiza na hora.
      document.addEventListener("visibilitychange", () => { if (!document.hidden) atualizar(); });
    }
  }

  iniciar();
})();
