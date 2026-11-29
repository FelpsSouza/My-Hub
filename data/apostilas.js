// Lista das apostilas exibidas na área de trabalho.
// Para adicionar uma nova: coloque o arquivo em /apostilas e copie um bloco abaixo.
// Campos opcionais por entrada:
//   arquivo  -> o que é aberto e pré-visualizado (PDF, TXT...)
//   original -> arquivo editável para baixar (ex.: apostilas/minha.docx)
//   link     -> link do Google Docs/Slides/Sheets/Drive (pré-visualizado na janela)
// Normalmente você não edita à mão: use `python3 adicionar.py` (veja o README).
// (Este arquivo é .js em vez de .json para funcionar também ao abrir o index.html
// com duplo clique, sem servidor.)
window.APOSTILAS = [
  {
    id: "exemplo",
    titulo: "Apostila de exemplo",
    categoria: "Exemplo",
    icone: "📘",
    descricao:
      "Entrada de demonstração. Edite ou apague este bloco em data/apostilas.js e adicione as suas apostilas.",
    arquivo: "apostilas/exemplo.txt",
    tags: ["exemplo", "modelo"],
    atualizado: "2026-11-29",
  },
  // {{NOVAS-APOSTILAS}} (não apague esta linha: o script adicionar.py insere as novas entradas aqui)
];
