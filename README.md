# Meu Hub

Site estático pessoal que serve como hub de projetos e portfólio de TI.
Por enquanto existe só a base de arquivos, sem hospedagem.

## Estado atual

- **Área de trabalho de apostilas** (`index.html`): página em estilo desktop,
  onde cada apostila de estudo é um ícone. Clique no ícone para abrir uma
  janela com descrição, tags e o link para o arquivo.

## Estrutura

```
meu-hub/
├── index.html            # página desktop
├── adicionar.py          # importa um arquivo/link e registra a apostila
├── assets/
│   ├── css/desktop.css   # visual (papel de parede, ícones, janelas, barra de tarefas)
│   └── js/desktop.js     # lógica (ícones, janelas arrastáveis, busca, relógio)
├── data/
│   └── apostilas.js      # lista das apostilas (edite aqui)
└── apostilas/            # os arquivos em si (PDF, TXT, HTML...)
```

## Como ver a página

Abra o `index.html` direto no navegador (duplo clique). Nada precisa ser instalado.

Se preferir um servidor local:

```bash
python3 -m http.server 8000
# depois acesse http://localhost:8000
```

## Como adicionar uma apostila

### Pelo script (recomendado)

```bash
# Word, ODT ou RTF: gera o PDF de pré-visualização e guarda o original para baixar
python3 adicionar.py ~/Downloads/gramatica.docx --categoria Idiomas --icone 📗 --tags inglês,gramática

# PDF ou TXT: só copia e registra
python3 adicionar.py resumo.pdf --titulo "Resumo de redes" --categoria TI

# Google Docs/Slides/Sheets/Drive: guarda o link e mostra a pré-visualização na janela
python3 adicionar.py --link "https://docs.google.com/document/d/ID/edit" --titulo "Minhas anotações"
```

Opções: `--titulo`, `--categoria`, `--icone`, `--descricao`, `--tags a,b,c`, `--sem-pdf`.
Requisitos: Python 3 e, para converter Word em PDF, o LibreOffice (`soffice`).
Sem ele a apostila é registrada mesmo assim, só que sem o PDF de pré-visualização.

Para os links do Google aparecerem dentro da janela, o documento precisa estar
com acesso "qualquer pessoa com o link" e você precisa estar online.

### À mão

1. Coloque o arquivo (de preferência PDF) dentro de `apostilas/`.
2. Em `data/apostilas.js`, copie um bloco existente e ajuste os campos:

| Campo        | O que é                                                   |
| ------------ | --------------------------------------------------------- |
| `id`         | identificador único, sem espaços (ex.: `ingles-book3`)    |
| `titulo`     | nome que aparece embaixo do ícone                         |
| `categoria`  | agrupamento (ex.: `Idiomas`, `Programação`)               |
| `icone`      | um emoji                                                  |
| `descricao`  | texto curto que aparece na janela                         |
| `arquivo`    | caminho relativo, ex.: `apostilas/ingles-book3.pdf`       |
| `original`   | (opcional) arquivo editável para baixar, ex.: o `.docx`   |
| `link`       | (opcional) link do Google Docs/Slides/Sheets/Drive        |
| `tags`       | lista de palavras para a busca                            |
| `atualizado` | data no formato `AAAA-MM-DD`                              |

PDFs e links do Google aparecem com pré-visualização dentro da janela.

> O navegador não abre `.docx` sozinho, por isso o script gera um PDF ao lado do
> original. Depois que o site for hospedado, dá para exibir o `.docx` direto com
> o visualizador do Google/Microsoft (exige endereço público) ou com uma
> biblioteca JavaScript.

## Versionamento

```bash
git add .
git commit -m "feat: descreva a mudança"
```

Sugestão de mensagens: `feat:` (novidade), `fix:` (correção), `docs:` (texto),
`content:` (novas apostilas).

## Atenção

Este repositório é pensado para conteúdo **público** no futuro. Não coloque aqui
tokens, chaves de API, URLs de webhooks do n8n nem apostilas com direitos
autorais de terceiros que você não possa compartilhar. O `.gitignore` já ignora
`.env` e chaves, mas confira antes de cada `git push`.
