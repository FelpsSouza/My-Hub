/* ============================================================================
 * hub.js - lógica da aba "Meu Hub" (ícones estilo celular)
 * ----------------------------------------------------------------------------
 * O QUE ESTE ARQUIVO FAZ
 *   1. Descobre quais arquivos e pastas existem em apostilas/ (a "árvore") e
 *      quais ícones você personalizou.
 *   2. Desenha um ícone para cada item, no estilo de tela de celular.
 *   3. Abre pastas (folha com os ícones de dentro) e arquivos (visualizador).
 *   4. Deixa você EDITAR cada ícone (nome, emoji, cor, imagem) e salva a escolha.
 *   5. Fica de olho na pasta: arquivo novo aparece sozinho, com selo "NOVO" e um
 *      aviso oferecendo personalizar o ícone na hora.
 *
 * DE ONDE VÊM OS DADOS (duas fontes, nesta ordem)
 *   a) AO VIVO: o servidor (python3 servidor.py) responde em api/arvore com a
 *      lista atual da pasta e os ícones salvos. A página consulta a cada poucos
 *      segundos. Edições de ícone são enviadas ao servidor (api/icones), que
 *      grava em data/icones.js.
 *   b) MANIFESTO: sem servidor (duplo clique no index.html ou site hospedado),
 *      usa a "foto" da pasta em data/manifesto.js (window.MANIFESTO) e os ícones
 *      de data/icones.js (window.ICONES). Edições ficam SÓ neste navegador
 *      (localStorage), porque uma página sozinha não consegue gravar arquivos.
 *
 * FORMATO DE CADA ITEM DA ÁRVORE
 *   { nome, tipo: "pasta"|"arquivo", caminho, filhos?, tamanho?, modificado? }
 * FORMATO DOS ÍCONES PERSONALIZADOS (chave = caminho do item)
 *   { emoji?, cor?, nome?, imagem? }   (todos opcionais)
 *
 * ORGANIZAÇÃO (use os títulos numerados para se localizar)
 *   1. Configurações, tipos de arquivo e paletas
 *   2. Utilitários
 *   3. Estado da página
 *   4. Armazenamento no navegador
 *   5. Carregar e atualizar a árvore
 *   6. Personalização dos ícones (ler e salvar)
 *   7. Desenho dos ícones
 *   8. Hub (grade principal) e busca
 *   9. Folhas (janelas por cima da página)
 *  10. Folha de pasta
 *  11. Folha de arquivo (visualizador)
 *  12. Editor de ícone
 *  13. Itens novos e avisos
 *  14. Modo de edição e pressionar-e-segurar
 *  15. Inicialização
 *
 * Guia completo para manutenção: docs/MANUTENCAO.md
 * ========================================================================== */

// Tudo fica dentro de uma função que se executa sozinha, para que as nossas
// variáveis não vazem para o escopo global da página.
(() => {
  "use strict"; // modo estrito: o navegador avisa de erros comuns em vez de ignorá-los


  /* ==========================================================================
   * 1. CONFIGURAÇÕES, TIPOS DE ARQUIVO E PALETAS
   * ======================================================================== */

  const URL_API = "api/arvore";            // lista ao vivo (relativa à página)
  const URL_API_ICONES = "api/icones";     // onde enviamos a edição de um ícone
  const INTERVALO_MS = 3000;               // de quanto em quanto tempo consultar o servidor
  const LIMITE_TEXTO = 200000;             // máximo de caracteres na prévia de texto
  const NOME_RAIZ = "Apostilas";           // nome exibido da pasta raiz (apostilas/)
  const TEMPO_PRESSAO_MS = 550;            // quanto tempo segurar para editar (toque)
  const DURACAO_AVISO_NOVO_MS = 15000;     // quanto tempo o aviso de item novo fica na tela
  const CHAVE_VISTOS = "fsdigital.hub.vistos";          // localStorage: itens já vistos
  const CHAVE_LOCAIS = "fsdigital.hub.iconesLocais";    // localStorage: ícones editados sem servidor

  /**
   * Tabela de tipos de arquivo. Para suportar uma nova extensão, acrescente-a
   * na lista `ext` do tipo certo (ou crie um tipo novo aqui).
   *   icone  - emoji padrão do ícone
   *   cor    - cor padrão de fundo do ícone (#rrggbb)
   *   rotulo - nome amigável do tipo (usado nas mensagens)
   *   ext    - extensões (minúsculas, sem ponto) do tipo
   *   previa - como mostrar na folha de arquivo:
   *            "pdf" | "imagem" | "audio" | "video" | "texto" | null (sem prévia)
   */
  const TIPOS = [
    { id: "pdf",          icone: "📕", cor: "#e5484d", rotulo: "PDF",                previa: "pdf",    ext: ["pdf"] },
    { id: "imagem",       icone: "🖼️", cor: "#8e4ec6", rotulo: "imagem",             previa: "imagem", ext: ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif"] },
    { id: "audio",        icone: "🎵", cor: "#f76b15", rotulo: "áudio",              previa: "audio",  ext: ["mp3", "wav", "ogg", "m4a", "flac"] },
    { id: "video",        icone: "🎬", cor: "#e93d82", rotulo: "vídeo",              previa: "video",  ext: ["mp4", "webm", "mov"] },
    { id: "texto",        icone: "📝", cor: "#5b6b75", rotulo: "texto",              previa: "texto",  ext: ["txt", "md", "csv", "log", "ini", "yml", "yaml", "toml", "xml", "json"] },
    { id: "codigo",       icone: "💻", cor: "#30a46c", rotulo: "código",             previa: "texto",  ext: ["py", "js", "ts", "jsx", "tsx", "css", "html", "htm", "sh", "bat", "ps1", "sql", "java", "c", "cpp", "cs", "php", "rb", "go"] },
    { id: "documento",    icone: "📘", cor: "#3e63dd", rotulo: "documento do Word",  previa: null,     ext: ["doc", "docx", "odt", "rtf"] },
    { id: "planilha",     icone: "📗", cor: "#12a594", rotulo: "planilha",           previa: null,     ext: ["xls", "xlsx", "ods"] },
    { id: "apresentacao", icone: "📙", cor: "#f5a524", rotulo: "apresentação",       previa: null,     ext: ["ppt", "pptx", "odp"] },
    { id: "compactado",   icone: "🗜️", cor: "#8b8d98", rotulo: "arquivo compactado", previa: null,     ext: ["zip", "rar", "7z", "tar", "gz"] },
  ];
  const TIPO_PASTA = { id: "pasta", icone: "📁", cor: "#3f6f7d", rotulo: "pasta",   previa: null };
  const TIPO_OUTRO = { id: "outro", icone: "📄", cor: "#6e7b85", rotulo: "arquivo", previa: null }; // extensão desconhecida

  // Sugestões exibidas no editor de ícone (você pode digitar qualquer outro emoji/cor).
  const PALETA_CORES = ["#e5484d", "#f76b15", "#f5a524", "#30a46c", "#12a594", "#0091ff", "#3e63dd", "#8e4ec6", "#e93d82", "#5b6b75", "#1f2a30", "#f4f4f5"];
  const PALETA_EMOJIS = ["📁", "📚", "📖", "📝", "📄", "📕", "📗", "📘", "📙", "🧾", "💻", "🧠", "🐍", "⚙️", "📊", "📈", "🎓", "🌐", "🔧", "🎯", "⭐", "🔒", "🎵", "🎬", "🖼️", "🗂️", "💡", "🚀"];


  /* ==========================================================================
   * 2. UTILITÁRIOS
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

  /** Atalho para buscar um elemento do index.html pelo id. */
  const el = (id) => document.getElementById(id);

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

  /** Nome padrão sob o ícone: arquivos sem a extensão (ela vai na etiqueta). */
  function nomeSemExtensao(item) {
    if (item.tipo === "pasta") return item.nome;
    const ext = extensaoDe(item.nome);
    return ext ? item.nome.slice(0, -(ext.length + 1)) : item.nome;
  }

  /**
   * Converte um caminho do projeto em endereço (URL) seguro: cada pedaço passa
   * por encodeURIComponent ("Lição 1.pdf" -> "Li%C3%A7%C3%A3o%201.pdf").
   */
  function urlDoCaminho(caminho) {
    return caminho.split("/").map(encodeURIComponent).join("/");
  }

  /** Caminho da pasta que contém o item: "apostilas/a/b" -> "apostilas/a". */
  function paiDe(caminho) {
    return caminho.split("/").slice(0, -1).join("/");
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

  /** Data ISO -> "29/11 15:05" (ou "" se não houver data, como no manifesto). */
  function formatarDataHora(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  }

  /** Aceita só cores no formato #rrggbb; qualquer outra coisa vira "" (sem cor). */
  function corSegura(cor) {
    return typeof cor === "string" && /^#[0-9a-f]{6}$/i.test(cor) ? cor.toLowerCase() : "";
  }

  /**
   * Valida o campo "imagem" de um ícone e devolve o endereço pronto para uso
   * (ou "" se for inválido). Aceita só:
   *   - endereço https:// ; ou
   *   - caminho RELATIVO a uma imagem do projeto (png, jpg, gif, webp, svg, avif).
   * Recusa "..", ":", "\" e caminhos que começam com "/" (nada de sair do site
   * nem de "javascript:"). O servidor.py aplica as mesmas regras ao gravar.
   */
  function imagemSegura(caminho) {
    if (typeof caminho !== "string") return "";
    const c = caminho.trim();
    if (!c || c.length > 300 || /[\u0000-\u001f]/.test(c)) return "";
    if (/^https:\/\//i.test(c)) return /\s/.test(c) ? "" : c;
    if (c.includes(":") || c.includes("..") || c.includes("\\") || c.startsWith("/")) return "";
    if (!/\.(png|jpe?g|gif|webp|svg|avif)$/i.test(c)) return "";
    return urlDoCaminho(c);
  }

  // Segmenter conta "caracteres percebidos" (um emoji com variações conta 1).
  // Em navegadores sem ele, contamos pontos de código, que é quase igual.
  const segmentador = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter() : null;
  function contarGrafemas(texto) {
    return segmentador ? [...segmentador.segment(texto)].length : [...texto].length;
  }

  /** Classe CSS que reduz a fonte quando o "emoji" tem 2 ou mais caracteres (ex.: iniciais). */
  function classeTamanhoEmoji(texto) {
    const n = contarGrafemas(texto);
    return n <= 1 ? "" : n === 2 ? " e2" : " e3";
  }


  /* ==========================================================================
   * 3. ESTADO DA PÁGINA
   * Variáveis que guardam "o que está acontecendo agora".
   * ======================================================================== */

  // Elementos fixos do index.html (buscados uma única vez).
  const gradeHub = el("hub-icones");
  const resumo = el("hub-resumo");
  const vazio = el("vazio");
  const selo = el("selo");
  const btnEditar = el("btn-editar");
  const dica = el("hub-dica");
  const campoBusca = el("busca");
  const avisos = el("avisos");

  const folhaPasta = el("folha-pasta");
  const pastaTitulo = el("pasta-titulo");
  const pastaVoltar = el("pasta-voltar");
  const pastaMigalhas = el("pasta-migalhas");
  const pastaGrade = el("pasta-grade");
  const pastaVazia = el("pasta-vazia");

  const folhaArquivo = el("folha-arquivo");
  const arquivoTitulo = el("arquivo-titulo");
  const arquivoCorpo = el("arquivo-corpo");

  const folhaEditor = el("folha-editor");
  const edForm = el("ed-form");
  const edPrevia = el("ed-previa");
  const edPreviaNome = el("ed-previa-nome");
  const edCaminho = el("ed-caminho");
  const edNome = el("ed-nome");
  const edEmoji = el("ed-emoji");
  const edPaletaEmoji = el("ed-paleta-emoji");
  const edPaletaCor = el("ed-paleta-cor");
  const edCor = el("ed-cor");
  const edImagem = el("ed-imagem");
  const edErro = el("ed-erro");
  const edRestaurar = el("ed-restaurar");
  const edSalvarProx = el("ed-salvar-prox");

  let arvore = null;               // pasta raiz atual
  let icones = {};                 // ícones personalizados vindos do servidor/arquivo
  let locais = {};                 // ícones editados sem servidor (só neste navegador)
  let assinatura = "";             // árvore + ícones em texto JSON: serve para detectar mudanças
  let modoAtual = null;            // "ao-vivo" ou "manifesto"
  let consulta = "";               // texto da busca (minúsculas)
  let modoEdicao = false;          // true = tocar num ícone abre o editor
  let pastaAtual = null;           // caminho da pasta aberta na folha de pasta
  let arquivoAberto = null;        // caminho do arquivo aberto na folha de arquivo
  let edItem = null;               // item que está no editor de ícone
  let edCorEscolhida = "";         // cor escolhida no editor ("" = usar a padrão)
  let ignorarCliqueAte = 0;        // evita "clique fantasma" depois de pressionar e segurar
  let ultimaPressao = 0;           // idem, para o menu de contexto

  const indice = new Map();        // caminho -> item (busca rápida de qualquer item)
  const vistos = new Set();        // caminhos que o usuário já viu
  const novos = new Set();         // caminhos novos aguardando personalização
  const pilha = [];                // folhas abertas (a última é a do topo)
  let primeiraVisita = false;      // true se nunca houve registro de "vistos"
  let baselineFeito = false;       // true depois de registrar os itens da primeira visita


  /* ==========================================================================
   * 4. ARMAZENAMENTO NO NAVEGADOR (localStorage)
   * Pode falhar (janela anônima, armazenamento bloqueado); por isso sempre
   * dentro de try/catch e com valor padrão.
   * ======================================================================== */

  function lerLocal(chave, padrao) {
    try {
      const texto = localStorage.getItem(chave);
      return texto ? JSON.parse(texto) : padrao;
    } catch (erro) {
      return padrao;
    }
  }

  function gravarLocal(chave, valor) {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
      return true;
    } catch (erro) {
      return false;
    }
  }

  function salvarVistos() { gravarLocal(CHAVE_VISTOS, [...vistos]); }


  /* ==========================================================================
   * 5. CARREGAR E ATUALIZAR A ÁRVORE
   * ======================================================================== */

  /**
   * Busca árvore e ícones. Tenta o servidor primeiro; se não houver, usa o
   * manifesto. Devolve { raiz, icones, modo, geradoEm } ou null.
   */
  async function carregarDados() {
    // fetch() só funciona com http(s). Abrindo por duplo clique (file://)
    // pulamos direto para o manifesto.
    if (location.protocol === "http:" || location.protocol === "https:") {
      try {
        const resposta = await fetch(URL_API, { cache: "no-store" });
        if (resposta.ok) {
          const dados = await resposta.json();
          if (dados && dados.raiz) return { raiz: dados.raiz, icones: dados.icones || {}, modo: "ao-vivo" };
        }
      } catch (erro) {
        // Sem servidor (ex.: GitHub Pages): tudo bem, cai no manifesto.
      }
    }
    if (window.MANIFESTO && window.MANIFESTO.raiz) {
      return { raiz: window.MANIFESTO.raiz, icones: window.ICONES || {}, modo: "manifesto", geradoEm: window.MANIFESTO.geradoEm };
    }
    return null;
  }

  /** Reconstrói o índice caminho -> item percorrendo a árvore inteira. */
  function indexar(item) {
    indice.set(item.caminho, item);
    for (const filho of item.filhos || []) indexar(filho);
  }

  /** Lista plana com TODOS os itens abaixo de uma pasta (usada na busca e nas contagens). */
  function achatar(pasta, saida = []) {
    for (const filho of pasta.filhos || []) {
      saida.push(filho);
      if (filho.tipo === "pasta") achatar(filho, saida);
    }
    return saida;
  }

  /**
   * Consulta os dados e, SE algo mudou desde a última vez, redesenha tudo.
   * Chamada ao iniciar e, no modo ao vivo, de tempos em tempos.
   */
  async function atualizar() {
    const dados = await carregarDados();
    if (!dados) { mostrarErroSemDados(); return; }

    modoAtual = dados.modo;
    atualizarSelo(dados);

    const nova = JSON.stringify([dados.raiz, dados.icones]);
    if (nova === assinatura) return;     // nada mudou: não redesenha à toa

    assinatura = nova;
    arvore = dados.raiz;
    icones = dados.icones;
    indice.clear();
    indexar(arvore);

    const achados = detectarNovos();
    renderizarTudo();
    anunciarNovos(achados);
  }

  /** Mensagem exibida quando não há servidor nem manifesto. */
  function mostrarErroSemDados() {
    selo.textContent = "sem dados";
    selo.className = "selo erro";
    vazio.hidden = false;
    vazio.textContent =
      "Não encontrei a lista de arquivos. Rode \"python3 servidor.py\" e abra http://localhost:8000, " +
      "ou gere o manifesto com \"python3 servidor.py --gerar\".";
  }

  /** Atualiza o selo do topo (ao vivo x manifesto). */
  function atualizarSelo(dados) {
    if (dados.modo === "ao-vivo") {
      selo.textContent = "● ao vivo";
      selo.className = "selo vivo";
      selo.title = "Conectado ao servidor: novos arquivos aparecem sozinhos e os ícones editados são gravados no projeto.";
    } else {
      selo.textContent = "manifesto" + (dados.geradoEm ? " · " + formatarDataHora(dados.geradoEm) : "");
      selo.className = "selo estatico";
      selo.title =
        "Sem servidor: mostrando a lista gravada em data/manifesto.js. " +
        "Ícones editados ficam só neste navegador. Para gravar no projeto, use python3 servidor.py.";
    }
  }

  /** Redesenha tudo o que depende da árvore. */
  function renderizarTudo() {
    renderizarHub();
    renderizarFolhaPasta();
    if (arquivoAberto && !indice.has(arquivoAberto)) fecharFolha(folhaArquivo);   // arquivo apagado
    if (edItem && !indice.has(edItem.caminho)) fecharFolha(folhaEditor);          // item apagado
  }


  /* ==========================================================================
   * 6. PERSONALIZAÇÃO DOS ÍCONES (LER E SALVAR)
   * ======================================================================== */

  /**
   * Personalização salva de um item (ou null se não houver).
   * No modo manifesto, o que foi editado neste navegador tem prioridade; um
   * valor null ali significa "restaurado ao padrão".
   */
  function iconeSalvo(caminho) {
    if (modoAtual === "manifesto" && Object.prototype.hasOwnProperty.call(locais, caminho)) return locais[caminho];
    return icones[caminho] || null;
  }

  /** Personalização já validada, pronta para desenhar: { emoji, cor, nome, imagem(URL) }. */
  function personalizacao(item) {
    const s = iconeSalvo(item.caminho) || {};
    return {
      emoji: typeof s.emoji === "string" ? s.emoji : "",
      cor: corSegura(s.cor),
      nome: typeof s.nome === "string" ? s.nome : "",
      imagem: imagemSegura(s.imagem),
    };
  }

  /** Nome que aparece sob o ícone: o personalizado ou o padrão. */
  function nomeExibido(item) {
    return personalizacao(item).nome || nomeSemExtensao(item);
  }

  /**
   * Grava (ou apaga, se dados for null) a personalização de um item.
   * Devolve true se deu certo.
   */
  async function salvarIcone(caminho, dados) {
    if (modoAtual === "ao-vivo") {
      try {
        const resposta = await fetch(URL_API_ICONES, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ caminho, dados }),
        });
        const corpo = await resposta.json().catch(() => ({}));
        if (!resposta.ok) throw new Error(corpo.erro || "o servidor recusou a gravação");
        icones = corpo.icones || icones;
      } catch (erro) {
        mostrarAviso("Não consegui salvar o ícone: " + erro.message, [], 8000, "com-erro");
        return false;
      }
    } else {
      // Sem servidor: guardamos só neste navegador.
      locais[caminho] = dados;
      gravarLocal(CHAVE_LOCAIS, locais);
      mostrarAviso("Ícone salvo só neste navegador. Para gravar no projeto, abra o site pelo servidor (python3 servidor.py).", [], 7000);
    }
    renderizarTudo();
    return true;
  }


  /* ==========================================================================
   * 7. DESENHO DOS ÍCONES
   * ======================================================================== */

  /** Emoji padrão/personalizado do ícone (com tamanho ajustado ao nº de caracteres). */
  function criarEmoji(item, p) {
    const texto = p.emoji || tipoDe(item).icone;
    return h("span", { class: "app-emoji" + classeTamanhoEmoji(texto), text: texto, "aria-hidden": "true" });
  }

  /** Grade 2x2 com miniaturas dos primeiros 4 itens de uma pasta (visual de pasta de celular). */
  function criarMiniaturas(pasta) {
    const grade = h("span", { class: "mini-grade", "aria-hidden": "true" });
    const filhos = (pasta.filhos || []).slice(0, 4);
    for (let i = 0; i < 4; i++) {
      const filho = filhos[i];
      if (!filho) { grade.append(h("span", { class: "mini vazia" })); continue; }
      const p = personalizacao(filho);
      const mini = h("span", { class: "mini" });
      mini.style.setProperty("--cor-app", p.cor || tipoDe(filho).cor);
      if (p.imagem) mini.append(h("img", { src: p.imagem, alt: "" }));
      else mini.textContent = p.emoji || tipoDe(filho).icone;
      grade.append(mini);
    }
    return grade;
  }

  /**
   * Monta o quadrado colorido do ícone (sem nome e sem selos).
   * `p` = { emoji, cor, imagem } (campos vazios usam o padrão do tipo).
   * Também é usado na pré-visualização do editor.
   */
  function montarIcone(item, p) {
    const tipo = tipoDe(item);
    const icone = h("span", { class: "app-icone" });
    icone.style.setProperty("--cor-app", p.cor || tipo.cor);   // variável CSS lida pelo hub.css

    if (p.imagem) {
      const img = h("img", { class: "app-imagem", src: p.imagem, alt: "" });
      // Se a imagem não existir ou quebrar, volta para o emoji em vez de mostrar um "ícone quebrado".
      img.addEventListener("error", () => img.replaceWith(criarEmoji(item, { emoji: p.emoji })));
      icone.append(img);
    } else if (item.tipo === "pasta" && !p.emoji) {
      icone.classList.add("pasta");
      icone.append(criarMiniaturas(item));
    } else {
      icone.append(criarEmoji(item, p));
    }
    return icone;
  }

  /** Diz se alguma coisa DENTRO da pasta (em qualquer nível) é nova. */
  function temNovoDentro(pasta) {
    return (pasta.filhos || []).some((f) => novos.has(f.caminho) || (f.tipo === "pasta" && temNovoDentro(f)));
  }

  /** Cria o botão completo de um item: ícone, nome, selos e ações de edição. */
  function criarApp(item) {
    const p = personalizacao(item);
    const icone = montarIcone(item, p);

    // Etiqueta com a extensão (só em arquivos).
    const ext = item.tipo === "arquivo" ? extensaoDe(item.nome) : "";
    if (ext) {
      icone.classList.add("tem-ext");
      icone.append(h("span", { class: "app-ext", text: ext }));
    }

    const eNovo = novos.has(item.caminho) || (item.tipo === "pasta" && temNovoDentro(item));
    const moldura = h("span", { class: "app-moldura" }, icone,
      eNovo ? h("span", { class: "app-novo", text: "NOVO" }) : null,
      h("span", { class: "app-lapis", text: "✎", "aria-hidden": "true" }));

    const botao = h(
      "button",
      {
        class: "app",
        type: "button",
        title: item.caminho,                       // dica ao passar o mouse: caminho completo
        "data-caminho": item.caminho,
        onclick: () => aoClicar(item.caminho),
      },
      moldura,
      h("span", { class: "app-nome", text: nomeExibido(item) })
    );

    // Botão direito do mouse (ou menu de contexto) também abre o editor.
    botao.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (Date.now() - ultimaPressao > 800) abrirEditor(item.caminho);
    });
    ligarPressaoLonga(botao, item.caminho);
    return botao;
  }

  /** Clique num ícone: no modo de edição abre o editor; senão abre o item. */
  function aoClicar(caminho) {
    if (Date.now() < ignorarCliqueAte) return;     // clique gerado ao soltar um "pressionar e segurar"
    if (modoEdicao) { abrirEditor(caminho); return; }
    marcarVisto(caminho);
    abrir(caminho);
  }

  /** Abre um item: pasta -> folha de pasta; arquivo -> visualizador. */
  function abrir(caminho) {
    const item = indice.get(caminho);
    if (!item) return;
    if (item.tipo === "pasta") abrirPasta(caminho);
    else abrirArquivo(caminho);
  }


  /* ==========================================================================
   * 8. HUB (GRADE PRINCIPAL) E BUSCA
   * ======================================================================== */

  /**
   * Redesenha a grade principal.
   * - Sem busca: mostra o conteúdo da pasta raiz (apostilas/).
   * - Com busca: mostra TODOS os itens, de qualquer pasta, cujo nome (original
   *   ou personalizado) contenha o texto.
   */
  function renderizarHub() {
    if (!arvore) return;
    const todos = achatar(arvore);
    const itens = consulta
      ? todos.filter((i) => i.nome.toLowerCase().includes(consulta) || nomeExibido(i).toLowerCase().includes(consulta))
      : arvore.filhos;

    // replaceChildren troca todo o conteúdo da grade de uma vez.
    gradeHub.replaceChildren(...itens.map(criarApp));

    const pastas = todos.filter((i) => i.tipo === "pasta").length;
    const arquivos = todos.length - pastas;
    resumo.textContent = consulta
      ? `${itens.length} resultado(s) para “${campoBusca.value.trim()}”`
      : `${arquivos} arquivo(s) em ${pastas} pasta(s)`;

    vazio.hidden = itens.length > 0;
    vazio.textContent = consulta
      ? "Nada encontrado para essa busca."
      : "A pasta apostilas está vazia. Copie arquivos ou pastas para dentro dela e os ícones aparecem aqui.";
  }

  // Digitar na busca do cabeçalho refiltra os ícones (o layout.js leva à aba Meu Hub).
  campoBusca.addEventListener("input", () => {
    consulta = campoBusca.value.trim().toLowerCase();
    renderizarHub();
  });


  /* ==========================================================================
   * 9. FOLHAS (JANELAS POR CIMA DA PÁGINA)
   * Várias folhas podem estar abertas ao mesmo tempo (ex.: pasta -> arquivo ->
   * editor). `pilha` guarda a ordem; Esc e clique no fundo fecham a do topo.
   * ======================================================================== */

  /** Abre uma folha. `foco` é o elemento que recebe o foco do teclado. */
  function abrirFolha(folha, foco) {
    if (!folha.hidden) return;
    folha._anterior = document.activeElement;     // para devolver o foco ao fechar
    folha.hidden = false;
    pilha.push(folha);
    document.body.classList.add("sem-rolagem");   // trava a rolagem da página de trás
    if (foco) foco.focus({ preventScroll: true });
  }

  /** Fecha uma folha e limpa o que dependia dela. */
  function fecharFolha(folha) {
    if (folha.hidden) return;
    folha.hidden = true;
    const i = pilha.indexOf(folha);
    if (i >= 0) pilha.splice(i, 1);
    if (!pilha.length) document.body.classList.remove("sem-rolagem");

    if (folha === folhaPasta) pastaAtual = null;
    if (folha === folhaArquivo) { arquivoAberto = null; arquivoCorpo.replaceChildren(); } // para vídeo/áudio/PDF
    if (folha === folhaEditor) edItem = null;

    const volta = folha._anterior;
    if (volta && document.contains(volta) && typeof volta.focus === "function") volta.focus({ preventScroll: true });
  }

  // Qualquer elemento com data-fechar (fundo escuro, botão ✕) fecha a folha em que está.
  document.addEventListener("click", (e) => {
    const gatilho = e.target.closest("[data-fechar]");
    const folha = gatilho && gatilho.closest(".folha");
    if (folha) fecharFolha(folha);
  });

  // Esc fecha a folha do topo; se não houver folhas, sai do modo de edição.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (pilha.length) fecharFolha(pilha[pilha.length - 1]);
    else if (modoEdicao) definirModoEdicao(false);
  });


  /* ==========================================================================
   * 10. FOLHA DE PASTA
   * Mostra os ícones de dentro de uma pasta. Tocar numa subpasta navega dentro
   * da mesma folha; tocar num arquivo abre o visualizador por cima.
   * ======================================================================== */

  /** Abre a folha mostrando a pasta indicada (ou navega para ela se já estiver aberta). */
  function abrirPasta(caminho) {
    pastaAtual = caminho;
    renderizarFolhaPasta();
    abrirFolha(folhaPasta, folhaPasta.querySelector("[data-fechar].btn-icone"));
  }

  /** (Re)desenha a folha de pasta com base na árvore atual. */
  function renderizarFolhaPasta() {
    if (!pastaAtual) return;

    // Se a pasta foi apagada com a folha aberta, sobe até uma que ainda exista.
    while (!indice.has(pastaAtual) && pastaAtual.includes("/")) pastaAtual = paiDe(pastaAtual);
    const pasta = indice.get(pastaAtual);
    if (!pasta || pasta.tipo !== "pasta" || pasta.caminho === arvore.caminho) {
      fecharFolha(folhaPasta);
      return;
    }

    pastaTitulo.textContent = nomeExibido(pasta);

    // Botão "voltar": sobe uma pasta (desligado na primeira pasta, cujo pai é a raiz).
    const pai = paiDe(pastaAtual);
    pastaVoltar.disabled = pai === arvore.caminho;
    pastaVoltar.onclick = () => { pastaAtual = pai; renderizarFolhaPasta(); };

    // Caminho clicável: "Meu Hub › Inglês › Gramática".
    const partes = pastaAtual.split("/");                 // ["apostilas", "Inglês", "Gramática"]
    const migalhas = [h("button", { class: "migalha", type: "button", text: "Meu Hub", "data-fechar": "" })];
    for (let i = 1; i < partes.length; i++) {
      const caminhoParcial = partes.slice(0, i + 1).join("/");
      const itemParcial = indice.get(caminhoParcial);
      const nome = itemParcial ? nomeExibido(itemParcial) : partes[i];
      migalhas.push(h("span", { class: "sep", text: "›", "aria-hidden": "true" }));
      migalhas.push(i === partes.length - 1
        ? h("span", { class: "migalha-atual", text: nome, "aria-current": "page" })
        : h("button", { class: "migalha", type: "button", text: nome, onclick: () => { pastaAtual = caminhoParcial; renderizarFolhaPasta(); } }));
    }
    pastaMigalhas.replaceChildren(...migalhas);

    pastaGrade.replaceChildren(...pasta.filhos.map(criarApp));
    pastaVazia.hidden = pasta.filhos.length > 0;
  }


  /* ==========================================================================
   * 11. FOLHA DE ARQUIVO (VISUALIZADOR)
   * Mostra os dados do arquivo e, quando o navegador sabe exibir o formato,
   * uma pré-visualização. Outros formatos (Word, Excel...) ganham botões para
   * abrir/baixar.
   * ======================================================================== */

  /** Abre a folha de um arquivo. */
  function abrirArquivo(caminho) {
    const item = indice.get(caminho);
    if (!item) return;

    arquivoAberto = caminho;
    const tipo = tipoDe(item);
    const url = urlDoCaminho(caminho);
    const ext = extensaoDe(item.nome);

    arquivoTitulo.textContent = nomeExibido(item);

    const detalhes = [
      ext ? ext.toUpperCase() : tipo.rotulo,
      formatarTamanho(item.tamanho),
      item.modificado ? "modificado em " + formatarDataHora(item.modificado) : "",
    ].filter(Boolean).join(" · ");

    const cabecalho = h(
      "div",
      { class: "cabecalho-arquivo" },
      h("div", { class: "cabecalho-icone" }, montarIcone(item, personalizacao(item))),
      h("div", {}, h("h3", { text: item.nome }), h("p", { class: "meta", text: detalhes }), h("p", { class: "meta", text: caminho }))
    );

    // Botões: abrir em nova aba, baixar (o atributo "download" força o download) e editar o ícone.
    const acoes = h(
      "div",
      { class: "acoes" },
      h("a", { class: "botao", href: url, target: "_blank", rel: "noopener", text: "Abrir em nova aba" }),
      h("a", { class: "botao contorno", href: url, download: item.nome, text: "Baixar" }),
      h("button", { class: "botao contorno", type: "button", text: "✎ Editar ícone", onclick: () => abrirEditor(caminho) })
    );

    arquivoCorpo.replaceChildren(cabecalho, acoes, criarPrevia(tipo, url, item));
    abrirFolha(folhaArquivo, folhaArquivo.querySelector("[data-fechar].btn-icone"));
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
   * 12. EDITOR DE ÍCONE
   * Permite mudar nome exibido, emoji, cor e imagem de qualquer item. A
   * pré-visualização atualiza enquanto você digita.
   * ======================================================================== */

  /** Cria os botões de emojis e de cores sugeridos (uma única vez, ao iniciar). */
  function construirPaletas() {
    for (const emoji of PALETA_EMOJIS) {
      edPaletaEmoji.append(h("button", {
        type: "button", text: emoji, "aria-label": "Usar " + emoji,
        onclick: () => {
          edEmoji.value = emoji;
          edImagem.value = "";            // escolher um emoji desfaz a imagem (a imagem teria prioridade)
          atualizarPreviaEditor();
        },
      }));
    }
    for (const cor of PALETA_CORES) {
      const botao = h("button", {
        type: "button", "aria-label": "Cor " + cor, "aria-pressed": "false", "data-cor": cor,
        onclick: () => { edCorEscolhida = cor; edCor.value = cor; marcarCorSelecionada(); atualizarPreviaEditor(); },
      });
      botao.style.setProperty("--c", cor);
      edPaletaCor.append(botao);
    }
    edCor.addEventListener("input", () => { edCorEscolhida = edCor.value; marcarCorSelecionada(); atualizarPreviaEditor(); });
    for (const campo of [edNome, edEmoji, edImagem]) campo.addEventListener("input", atualizarPreviaEditor);
  }

  /** Destaca, na paleta, a cor atualmente escolhida. */
  function marcarCorSelecionada() {
    for (const botao of edPaletaCor.children) {
      botao.setAttribute("aria-pressed", String(botao.getAttribute("data-cor") === edCorEscolhida));
    }
  }

  /** Redesenha a pré-visualização do editor com o que está nos campos agora. */
  function atualizarPreviaEditor() {
    if (!edItem) return;
    const p = { emoji: edEmoji.value.trim(), cor: edCorEscolhida, imagem: imagemSegura(edImagem.value) };
    edPrevia.replaceChildren(montarIcone(edItem, p));
    edPreviaNome.textContent = edNome.value.trim() || nomeSemExtensao(edItem);
  }

  /** Abre o editor para o item indicado, preenchido com a personalização atual. */
  function abrirEditor(caminho) {
    const item = indice.get(caminho);
    if (!item) return;

    edItem = item;
    const tipo = tipoDe(item);
    const salvo = iconeSalvo(caminho) || {};

    edNome.value = typeof salvo.nome === "string" ? salvo.nome : "";
    edNome.placeholder = nomeSemExtensao(item);                    // mostra o nome padrão como dica
    edEmoji.value = typeof salvo.emoji === "string" ? salvo.emoji : "";
    edEmoji.placeholder = tipo.icone + "  (padrão)";
    edImagem.value = typeof salvo.imagem === "string" ? salvo.imagem : "";
    edCorEscolhida = corSegura(salvo.cor);
    edCor.value = edCorEscolhida || tipo.cor;
    edCaminho.textContent = caminho;
    edErro.hidden = true;
    edRestaurar.disabled = !iconeSalvo(caminho);                   // nada para restaurar se nunca foi editado
    edSalvarProx.hidden = !proximoNovo(caminho);                   // só se houver outro item novo esperando

    marcarCorSelecionada();
    atualizarPreviaEditor();

    // No computador o cursor já cai no nome; no celular evitamos abrir o teclado sozinho.
    const temMouse = window.matchMedia("(pointer: fine)").matches;
    abrirFolha(folhaEditor, temMouse ? edNome : edForm);
  }

  /** Lê o formulário e devolve só os campos preenchidos. Lança Error se algo for inválido. */
  function lerFormulario() {
    const dados = {};
    const nome = edNome.value.trim();
    if (nome) dados.nome = nome;
    const emoji = [...edEmoji.value.trim()].slice(0, 12).join("");
    if (emoji) dados.emoji = emoji;
    if (edCorEscolhida) dados.cor = edCorEscolhida;
    const imagem = edImagem.value.trim();
    if (imagem) {
      if (!imagemSegura(imagem)) {
        throw new Error("Imagem inválida: use um caminho do projeto (ex.: assets/img/icones/meu-icone.png) ou um endereço https://.");
      }
      dados.imagem = imagem;
    }
    return dados;
  }

  /** Salva o ícone em edição. Se `irParaProximo`, abre em seguida o próximo item novo. */
  async function confirmarEdicao(irParaProximo) {
    if (!edItem) return;
    const caminho = edItem.caminho;
    let dados;
    try {
      dados = lerFormulario();
    } catch (erro) {
      edErro.textContent = erro.message;
      edErro.hidden = false;
      return;
    }
    // Formulário todo vazio = voltar ao padrão (apaga a personalização).
    const ok = await salvarIcone(caminho, Object.keys(dados).length ? dados : null);
    if (!ok) return;
    marcarVisto(caminho);
    fecharFolha(folhaEditor);
    if (irParaProximo) {
      const proximo = proximoNovo(caminho);
      if (proximo) abrirEditor(proximo);
    }
  }

  edForm.tabIndex = -1;   // permite focar o formulário inteiro (usado no celular)
  edForm.addEventListener("submit", (e) => { e.preventDefault(); confirmarEdicao(false); });
  edSalvarProx.addEventListener("click", () => confirmarEdicao(true));
  edRestaurar.addEventListener("click", async () => {
    if (!edItem) return;
    const caminho = edItem.caminho;
    if (await salvarIcone(caminho, null)) { marcarVisto(caminho); fecharFolha(folhaEditor); }
  });


  /* ==========================================================================
   * 13. ITENS NOVOS E AVISOS
   * Um item é "novo" se nunca foi visto neste navegador e ainda não tem ícone
   * personalizado. Na primeira visita, tudo o que já existe vira "visto" para
   * não marcar tudo como novo. O selo NOVO some quando você abre ou edita o item.
   * ======================================================================== */

  /**
   * Compara a árvore atual com os itens já vistos. Devolve a lista de itens
   * que acabaram de ser descobertos como novos (para o aviso).
   */
  function detectarNovos() {
    const todos = [...indice.values()].filter((i) => i.caminho !== arvore.caminho);

    if (primeiraVisita && !baselineFeito) {      // primeira visita: registra tudo e não avisa nada
      todos.forEach((i) => vistos.add(i.caminho));
      baselineFeito = true;
      salvarVistos();
      return [];
    }
    baselineFeito = true;

    const achados = [];
    for (const item of todos) {
      if (vistos.has(item.caminho)) continue;
      if (iconeSalvo(item.caminho)) { vistos.add(item.caminho); continue; }  // já personalizado (ex.: veio do git)
      if (!novos.has(item.caminho)) { novos.add(item.caminho); achados.push(item); }
    }
    for (const caminho of [...novos]) if (!indice.has(caminho)) novos.delete(caminho); // sumiu da pasta
    salvarVistos();
    return achados;
  }

  /** Marca um item como visto (some o selo NOVO) e redesenha. */
  function marcarVisto(caminho) {
    const mudou = novos.delete(caminho) | !vistos.has(caminho);
    vistos.add(caminho);
    if (mudou) { salvarVistos(); renderizarTudo(); }
  }

  /** Caminho do primeiro item novo (diferente de `excluindo`) ou null. */
  function proximoNovo(excluindo) {
    for (const caminho of novos) if (caminho !== excluindo && indice.has(caminho)) return caminho;
    return null;
  }

  /** Mostra o aviso oferecendo personalizar os ícones dos itens recém-descobertos. */
  function anunciarNovos(achados) {
    if (!achados.length) return;
    const primeiro = achados[0];
    const unico = achados.length === 1;
    mostrarAviso(
      unico
        ? `Novo item: “${nomeExibido(primeiro)}”. Quer personalizar o ícone?`
        : `${achados.length} itens novos encontrados. Quer personalizar os ícones?`,
      [
        { rotulo: unico ? "Editar ícone" : "Editar o primeiro", acao: () => abrirEditor(primeiro.caminho) },
        { rotulo: "Depois", contorno: true },
      ],
      DURACAO_AVISO_NOVO_MS
    );
  }

  /**
   * Mostra um aviso rápido (toast) na base da tela.
   *   botoes: [{ rotulo, acao?, contorno? }]   duracaoMs: 0 = só fecha ao clicar
   */
  function mostrarAviso(texto, botoes = [], duracaoMs = 5000, classe = "") {
    let temporizador = 0;
    const caixa = h("div", { class: "aviso-flutuante" + (classe ? " " + classe : "") }, h("p", { text: texto }));
    const remover = () => { clearTimeout(temporizador); caixa.remove(); };

    for (const b of botoes) {
      caixa.append(h("button", {
        class: "botao" + (b.contorno ? " contorno" : ""),
        type: "button",
        text: b.rotulo,
        onclick: () => { remover(); if (b.acao) b.acao(); },
      }));
    }
    if (!botoes.length) caixa.addEventListener("click", remover);   // aviso simples: clicar dispensa

    avisos.append(caixa);
    while (avisos.children.length > 3) avisos.firstElementChild.remove();   // no máximo 3 de uma vez
    if (duracaoMs > 0) temporizador = setTimeout(remover, duracaoMs);
    return caixa;
  }


  /* ==========================================================================
   * 14. MODO DE EDIÇÃO E PRESSIONAR-E-SEGURAR
   * Três jeitos de editar um ícone:
   *   1) botão "Editar ícones" (modo de edição): tocar em qualquer ícone edita;
   *   2) botão direito do mouse;
   *   3) no celular, pressionar e segurar o ícone.
   * ======================================================================== */

  function definirModoEdicao(ativo) {
    modoEdicao = ativo;
    document.body.classList.toggle("modo-edicao", ativo);   // o CSS mostra lápis e balança os ícones
    btnEditar.setAttribute("aria-pressed", String(ativo));
    btnEditar.textContent = ativo ? "✔ Concluir" : "✎ Editar ícones";
    dica.hidden = !ativo;
  }
  btnEditar.addEventListener("click", () => definirModoEdicao(!modoEdicao));

  /** Faz o botão abrir o editor quando o dedo fica pressionado por TEMPO_PRESSAO_MS. */
  function ligarPressaoLonga(botao, caminho) {
    let temporizador = null;
    let x0 = 0, y0 = 0;
    const cancelar = () => { clearTimeout(temporizador); temporizador = null; };

    botao.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;      // o mouse usa o botão direito ou o modo de edição
      x0 = e.clientX; y0 = e.clientY;
      temporizador = setTimeout(() => {
        temporizador = null;
        ultimaPressao = Date.now();
        ignorarCliqueAte = Date.now() + 700;      // ignora o clique que o navegador gera ao soltar o dedo
        abrirEditor(caminho);
      }, TEMPO_PRESSAO_MS);
    });
    // Se o dedo se mexer (rolando a tela), não era um "segurar".
    botao.addEventListener("pointermove", (e) => {
      if (temporizador && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) cancelar();
    });
    for (const evento of ["pointerup", "pointercancel", "pointerleave"]) botao.addEventListener(evento, cancelar);
  }


  /* ==========================================================================
   * 15. INICIALIZAÇÃO
   * ======================================================================== */

  async function iniciar() {
    // Recupera o que foi guardado neste navegador.
    locais = lerLocal(CHAVE_LOCAIS, {});
    const guardados = lerLocal(CHAVE_VISTOS, null);
    primeiraVisita = guardados === null;
    if (guardados) guardados.forEach((c) => vistos.add(c));

    construirPaletas();
    await atualizar();

    // No modo ao vivo, consultamos o servidor de tempos em tempos: é isso que faz
    // um arquivo novo "aparecer sozinho". Abas escondidas não consultam (economiza recursos).
    if (modoAtual === "ao-vivo") {
      setInterval(() => { if (!document.hidden) atualizar(); }, INTERVALO_MS);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) atualizar(); });
    }
  }

  iniciar();
})();
