# Manutenção: como o código funciona

## Mapa de arquivos

```
index.html              estrutura: cabeçalho, barra lateral, páginas, janelas (folhas)
servidor.py             servidor local (stdlib) + geração do manifesto + API de ícones
assets/css/base.css     variáveis, cabeçalho, barra lateral, botões, versão celular
assets/css/sobre-mim.css  estilos da landing
assets/css/hub.css      ícones, pastas, folhas (janelas), editor, avisos
assets/js/layout.js     rotas (abas), gaveta no celular, busca → Hub, data-rolar
assets/js/hub.js        todo o Meu Hub (dados, ícones, folhas, editor, itens novos)
assets/img/             logo, favicon, imagens de ícones
data/manifesto.js       foto da pasta apostilas (gerado)
data/icones.js          ícones personalizados (gerado pelo servidor)
.githooks/pre-commit    regenera o manifesto a cada commit
```

Sem frameworks, sem build. Edite e recarregue.

## Fluxo de dados

1. `hub.js` tenta `GET api/arvore` (servidor) → `{raiz, icones}`; a cada 3 s repete e só redesenha se algo mudou.
2. Sem servidor, usa `window.MANIFESTO` e `window.ICONES`.
3. Salvar ícone: `POST api/icones {caminho, dados}`; `dados: null` apaga. O servidor grava `data/icones.js` de forma atômica. Sem servidor: `localStorage` (`fsdigital.hub.iconesLocais`).
4. Itens "vistos": `localStorage` (`fsdigital.hub.vistos`). Primeira visita registra tudo como visto.

Formato de `data/icones.js`:

```js
window.ICONES = {
  "apostilas/Python/Aula 1.pdf": { "emoji": "🐍", "cor": "#3e63dd", "nome": "Aula 1", "imagem": "assets/img/icones/py.png" }
};
```

Todos os campos são opcionais. Dá para editar à mão (mantenha JSON válido).

## Tarefas comuns

**Nova aba/página**: em `index.html` crie `<section id="pagina-xxx" class="pagina" hidden>` e `<a id="aba-xxx" class="aba" href="#/xxx">`; em `layout.js` acrescente a entrada em `ROTAS`.

**Novo tipo de arquivo**: em `hub.js`, tabela `TIPOS` (emoji, cor, extensões, tipo de prévia).

**Cores/medidas do site**: variáveis em `:root` de `base.css`. **Tamanho dos ícones**: `.app-moldura` e `.app-icone` em `hub.css` (e o bloco `@media (max-width: 640px)`).

**Sugestões do editor**: `PALETA_CORES` e `PALETA_EMOJIS` em `hub.js`.

**Ponto de quebra do celular**: 860px (`base.css`, e o mesmo valor em `layout.js`: `min-width: 861px`); 640px para o Hub (`hub.css`).

**Tempo de "pressionar e segurar"**: `TEMPO_PRESSAO_MS`. **Intervalo de consulta**: `INTERVALO_MS`.

## Regras de segurança do código (mantenha)

- Nomes de arquivo nunca entram via `innerHTML`; use `h()`/`textContent` (já é o padrão em `hub.js`).
- `imagemSegura()` (JS) e `imagem_valida()` (Python) devem ter as MESMAS regras: caminho relativo a imagem do projeto ou `https://`; sem `..`, `:`, `\` ou `/` inicial.
- O servidor valida origem (Origin = Host), Content-Type JSON, tamanho (≤ 20000 bytes), caminho existente dentro de `apostilas/`, cor `#rrggbb`.
- Arquivos que começam com `.` não são servidos; symlinks são ignorados.

## Armadilhas

- A personalização é por **caminho**: renomear/mover um arquivo a perde.
- `[hidden]` tem `!important` no CSS; para esconder/mostrar use o atributo `hidden`, não `display`.
- O corpo da página não rola; quem rola é `#conteudo`. Com uma folha aberta, `body.sem-rolagem` trava o fundo.
- Campos de texto no celular precisam de `font-size: 16px` para o iPhone não dar zoom.
- Se alterar `index.html`, mantenha os `id`s usados em `hub.js` (função `el("...")`) e `layout.js`.

## Testes manuais

Siga a lista de verificação do `GUIA-DE-USO.md` (seção 9). Verificações extras: console do navegador sem erros; `node --check assets/js/hub.js`; `python3 -m py_compile servidor.py`; depois de testar edições, confira em `git diff data/icones.js` que não sobrou lixo de teste.

## Publicação futura

Hospedagem estática (GitHub Pages, Netlify etc.): publique o repositório com `data/manifesto.js` e `data/icones.js` atualizados. O Hub funcionará em modo manifesto (somente leitura; edições locais só no navegador de quem edita).
