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
| `tags`       | lista de palavras para a busca                            |
| `atualizado` | data no formato `AAAA-MM-DD`                              |

PDFs aparecem com pré-visualização dentro da janela.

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
