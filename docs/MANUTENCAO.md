# Manutenção e estudo do código

Este documento explica **como o site funciona por dentro** e como alterá-lo.
Para o uso do dia a dia, veja [GUIA-DE-USO.md](GUIA-DE-USO.md).

## Regra do projeto

**Todo código deve ser sempre comentado**, para estudo e manutenção manual.
Ao criar ou alterar um arquivo, mantenha: um comentário de cabeçalho dizendo o
que ele faz, comentários por seção, e explicações nas partes que não são óbvias
(o *porquê*, não só o *quê*).

## 1. Visão geral

Não há framework nem dependências: apenas HTML, CSS, JavaScript puro e um
script Python que usa só a biblioteca padrão.

```
  apostilas/  (seus arquivos)
       │
       ├──► servidor.py (rota /api/arvore) ──► ao vivo ─┐
       │                                                ▼
       └──► servidor.py --gerar ──► data/manifesto.js ─► desktop.js ──► ícones e janelas
                                    (foto da pasta)        (escolhe a fonte)
```

Fluxo ao abrir a página:

1. `index.html` carrega `data/manifesto.js` (define `window.MANIFESTO`) e depois `desktop.js`.
2. `desktop.js` tenta `fetch("api/arvore")`. Se o servidor responder, usa essa
   lista (**modo ao vivo**) e passa a consultá-la a cada 3 s.
3. Se não houver servidor, usa `window.MANIFESTO` (**modo manifesto**).
4. Com a árvore em mãos, desenha os ícones. Clicar abre o explorador (pasta) ou o
   visualizador (arquivo).
5. A cada consulta, o JavaScript compara a árvore nova com a anterior (como texto
   JSON). Só redesenha se mudou.

## 2. Mapa dos arquivos

| Arquivo                  | Papel                                                         |
| ------------------------ | ------------------------------------------------------------- |
| `index.html`             | Esqueleto: `#icones`, `#vazio`, `#janelas`, barra de tarefas  |
| `assets/css/desktop.css` | Toda a aparência                                              |
| `assets/js/desktop.js`   | Toda a lógica da página                                       |
| `servidor.py`            | Servidor local, rota `/api/arvore` e gerador do manifesto     |
| `data/manifesto.js`      | **Gerado**. Não edite à mão                                   |
| `.githooks/pre-commit`   | Regenera o manifesto antes de cada commit                     |
| `apostilas/`             | Conteúdo do usuário (os "arquivos do disco")                  |
| `.gitignore`             | O que o git ignora (segredos, `__pycache__`…)                 |

## 3. O formato da árvore

Servidor e manifesto usam o mesmo formato. Exemplo (modo ao vivo, com datas):

```json
{
  "raiz": {
    "nome": "Apostilas",
    "tipo": "pasta",
    "caminho": "apostilas",
    "filhos": [
      { "nome": "Inglês", "tipo": "pasta", "caminho": "apostilas/Inglês",
        "modificado": "2026-11-29T18:00:00+00:00",
        "filhos": [
          { "nome": "Lição 19.pdf", "tipo": "arquivo",
            "caminho": "apostilas/Inglês/Lição 19.pdf",
            "tamanho": 120394, "modificado": "2026-11-29T18:00:00+00:00" }
        ] }
    ]
  }
}
```

- `caminho` é sempre relativo à raiz do projeto, com `/` (mesmo no Windows).
- `tamanho` e `modificado` só existem no modo ao vivo. O manifesto os omite de
  propósito, para só mudar quando a **estrutura** mudar (datas mudam ao clonar o
  repositório e sujariam o histórico do git).
- O manifesto é o arquivo `data/manifesto.js`: `window.MANIFESTO = { "geradoEm": "...", "raiz": {...} };`.

## 4. servidor.py

Funções (na ordem em que aparecem):

| Função / classe          | O que faz                                                          |
| ------------------------ | ------------------------------------------------------------------ |
| `deve_ignorar`           | Esconde nomes com ponto, `~$`, `Thumbs.db`, `desktop.ini`          |
| `chave_de_ordenacao`     | Pastas primeiro, depois ordem "natural" (`2` antes de `10`)        |
| `ler_pasta`              | Percorre uma pasta recursivamente e monta a lista de itens         |
| `construir_arvore`       | Monta a raiz (cria `apostilas/` se não existir)                    |
| `ler_manifesto_atual`    | Lê o JSON do manifesto existente                                   |
| `gerar_manifesto`        | Grava `data/manifesto.js` **só se a estrutura mudou**              |
| `ManipuladorDoHub`       | Servidor HTTP: estáticos, `/api/arvore`, bloqueios, sem cache      |
| `principal`              | Lê as opções (`--porta`, `--rede`, `--gerar`) e inicia             |

Constantes no topo: `PASTA` (a pasta de apostilas), `MANIFESTO`,
`NOMES_IGNORADOS`, `PROFUNDIDADE_MAXIMA`.

Segurança embutida: por padrão escuta só em `127.0.0.1`; qualquer caminho com um
trecho que começa por ponto (`/.git/...`) retorna 404; a listagem automática de
pastas está desativada; links simbólicos são ignorados na varredura.

## 5. desktop.js

O arquivo é dividido em 9 seções numeradas (veja o cabeçalho dele). Resumo:

| Seção | Conteúdo                                                                    |
| ----- | --------------------------------------------------------------------------- |
| 1     | Constantes (`URL_API`, `INTERVALO_MS`, `NOME_RAIZ`) e a tabela `TIPOS`     |
| 2     | Utilitários (`h`, `extensaoDe`, `tipoDe`, `urlDoCaminho`, formatadores…)   |
| 3     | Estado: `arvore`, `assinatura`, `indice`, `janelas`                        |
| 4     | `carregarArvore`, `atualizar` (compara e redesenha), selo                   |
| 5     | `criarIcone`, `desenharIcones` (inclui a busca), `abrir`                    |
| 6     | Janelas: `novaJanela`, `focar`, `minimizar`, `fechar`, arrastar             |
| 7     | Explorador de pastas: `abrirExplorador`, `desenharExplorador`               |
| 8     | Visualizador: `abrirVisualizador`, `criarPrevia`, `criarPreviaDeTexto`      |
| 9     | Relógio e `iniciar`                                                         |

Ideias importantes para quem está estudando:

- **`h()` (seção 2)** cria elementos HTML usando `textContent`. Assim, nomes de
  arquivo nunca são interpretados como HTML (evita injeção de código). **Não
  use `innerHTML` com nomes de arquivo.**
- **`indice` (um `Map`)** guarda caminho → item, para achar qualquer item sem
  percorrer a árvore.
- **`assinatura`** é a árvore transformada em texto. Comparar texto é a forma
  simples de saber se algo mudou.
- Cada **janela** é um objeto com uma função opcional `atualizar`. Quando a
  árvore muda, `atualizarJanelas()` chama essa função em cada janela aberta.
- A **busca** usa `achatar()` para listar todos os itens de todas as pastas.

### Receitas

**Suportar uma nova extensão** (ex.: `.epub`): na tabela `TIPOS`, acrescente
`"epub"` à lista `ext` do tipo desejado, ou crie um tipo novo com `icone`,
`rotulo`, `previa` e `ext`.

**Criar uma nova forma de prévia**: coloque um novo valor em `previa` na tabela
`TIPOS` e trate esse valor no `switch` de `criarPrevia` (seção 8).

**Mudar a frequência de atualização**: altere `INTERVALO_MS` (seção 1).

**Renomear a pasta de apostilas**: altere `PASTA` em `servidor.py` **e**
`NOME_RAIZ` em `desktop.js` (o nome exibido). Os caminhos da árvore passam a
começar pelo novo nome automaticamente.

**Mudar a ordem dos ícones**: edite `chave_de_ordenacao` em `servidor.py`.

**Mostrar/esconder tipos de arquivo**: edite `deve_ignorar` em `servidor.py`.

## 6. desktop.css

Seções: 1 variáveis · 2 base · 3 área de trabalho e ícones · 4 janelas ·
5 conteúdo das janelas · 6 barra de tarefas · 7 telas pequenas e animações.

- **Trocar cores**: edite as variáveis no bloco `:root` (seção 1). O papel de
  parede está em `body` (seção 2).
- **Tamanho dos ícones**: `grid-auto-columns` e `grid-template-rows` em `#icones`
  (a célula é 104 × 112 px) e `.glifo` (tamanho do emoji).
- Os ícones se enfileiram **por colunas** (`grid-auto-flow: column`), como numa
  área de trabalho de computador.
- A regra `.janela { left: 12px !important }` em telas pequenas usa `!important`
  porque o JavaScript posiciona a janela com estilo inline.

## 7. O hook de pre-commit

`.githooks/pre-commit` roda `python3 servidor.py --gerar` e adiciona
`data/manifesto.js` ao commit. É ativado com:

```bash
git config core.hooksPath .githooks
```

Essa configuração é **local** (não vai para o repositório), por isso precisa ser
repetida em cada cópia/clone. O hook termina sempre com `exit 0`: nunca bloqueia
um commit.

## 8. Checklist de testes manuais

Depois de alterar algo, confira:

1. `python3 servidor.py` e abra `http://localhost:8000`: selo verde "ao vivo".
2. Copie um arquivo para `apostilas/`: o ícone aparece em cerca de 3 s.
3. Crie uma pasta com um arquivo dentro: ícone de pasta; abra, entre, use "Subir".
4. Apague o arquivo: o ícone some (e a janela dele, se aberta, fecha).
5. Digite na busca o nome de um arquivo dentro de uma subpasta: ele aparece.
6. Abra um `.txt`, um `.pdf` e um `.docx`: texto, prévia e botões, respectivamente.
7. `python3 servidor.py --gerar` duas vezes seguidas: na segunda deve dizer que o
   manifesto já está atualizado.
8. Abra o `index.html` por duplo clique: selo amarelo "manifesto" e ícones corretos.
9. Em tela estreita (menos de 720 px): janelas ocupam quase toda a largura.
10. Console do navegador (F12): sem erros em vermelho.

## 9. Ideias para o futuro

- Prévia de `.docx` dentro da página (biblioteca JavaScript ou visualizador do
  Google/Microsoft, após hospedar).
- Suporte a atalhos para documentos do Google (arquivos `.gdoc`/`.url`).
- Seção de projetos do GitHub como ícones de "programas", com selo de status.
- Hospedagem estática (GitHub Pages / Cloudflare Pages) usando o modo manifesto.
- Área privada para dashboards do n8n (por exemplo, com Cloudflare Access).
