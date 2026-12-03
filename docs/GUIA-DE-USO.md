# Guia de uso: FS Digital

## 1. Abrindo o site

**Modo ao vivo (recomendado)**

```bash
python3 servidor.py                 # http://localhost:8000
python3 servidor.py --porta 9000    # outra porta
python3 servidor.py --rede          # acessível por outros aparelhos da sua rede (ex.: seu celular)
python3 servidor.py --rede --editar-na-rede   # idem, permitindo editar ícones de outros aparelhos
python3 servidor.py --gerar         # só atualiza data/manifesto.js e sai
```

Precisa só do Python 3 (nada para instalar). No modo ao vivo o selo do Meu Hub mostra **● ao vivo**, arquivos novos aparecem em cerca de 3 segundos e a edição de ícones é gravada em `data/icones.js`.

**Modo manifesto**: duplo clique em `index.html` (ou site hospedado). A lista de arquivos vem de `data/manifesto.js`, uma "foto" da pasta. O selo mostra **manifesto · data**. Edições de ícone ficam só no seu navegador (localStorage) e o site avisa isso.

> O manifesto é atualizado automaticamente a cada `git commit` pelo hook `.githooks/pre-commit`. Em um clone novo, ative com `git config core.hooksPath .githooks`. Também dá para rodar `python3 servidor.py --gerar` manualmente.

## 2. Estrutura da tela

- **Cabeçalho**: logo "FS Digital", slogan e links de exemplo (placeholders) e a busca. Digitar na busca leva ao Meu Hub e filtra os ícones.
- **Barra lateral** (esquerda): abas **Sobre mim** e **Meu Hub**, mais blocos de exemplo com lorem ipsum.
- **Sobre mim**: sua landing (hoje um modelo).
- **Meu Hub**: grade de ícones estilo celular.

No celular (telas até 860px) a barra lateral fica escondida; toque em **☰** para abrir e toque fora ou em uma aba para fechar.

## 3. Trocar o logo

O logo é o arquivo `assets/img/logo-fs-digital.svg` (placeholder tracejado).

1. Crie seu logo (SVG, PNG ou WebP; altura útil ~40px, proporção livre).
2. Salve com o **mesmo nome** em `assets/img/`, substituindo o placeholder; **ou** salve com outro nome e mude o `src` da tag `<img class="marca-logo">` em `index.html`.

## 4. Escrever a landing page (Sobre mim)

Abra `index.html` e procure `id="pagina-sobre-mim"`. Dentro há seções de exemplo (apresentação, habilidades, projetos, experiência, contato). Edite os textos, apague o que não quiser e remova o aviso `lp-aviso`. Estilos em `assets/css/sobre-mim.css`. Botões com `data-rolar="id-da-seção"` rolam até a seção indicada; botões com `href="#/meu-hub"` levam ao Hub.

## 5. Meu Hub: arquivos e pastas viram ícones

1. Copie arquivos/pastas para `apostilas/` (pelo gerenciador de arquivos, `git`, etc.).
2. Um ícone é criado para cada item. Pastas mostram miniaturas do conteúdo; arquivos mostram um emoji conforme o tipo e uma etiqueta com a extensão.
3. Itens novos ganham o selo **NOVO** e um aviso oferecendo **Editar ícone**. O selo some ao abrir ou editar o item.
4. Toque numa **pasta** para ver o conteúdo (há caminho clicável e botão voltar). Toque num **arquivo** para ver detalhes e prévia.

Prévias: PDF, imagens, áudio, vídeo e texto/código aparecem na página. Word, Excel, PowerPoint etc. não têm prévia no navegador; use **Abrir em nova aba** ou **Baixar**. **Dica:** salve uma cópia em PDF para visualizar na página (também serve para abrir em Google Docs/Word).

## 6. Editar um ícone

Três jeitos:

- botão **✎ Editar ícones** (os ícones balançam; tocar em qualquer um abre o editor; **✔ Concluir** sai);
- **botão direito** do mouse sobre o ícone;
- no celular, **pressionar e segurar** o ícone.

No editor você muda: **nome exibido**, **emoji** (ou 1–3 letras, como iniciais), **cor de fundo** e **imagem** (opcional). A prévia atualiza na hora. **Restaurar padrão** apaga a personalização. Salvar com tudo vazio também volta ao padrão. Quando houver outros itens novos, aparece **Salvar e próximo novo**.

**Imagem como ícone**: coloque o arquivo em `assets/img/icones/` e digite o caminho, por exemplo `assets/img/icones/python.png`. Também vale um endereço `https://`. Se a imagem falhar, o emoji é usado. A imagem tem prioridade sobre o emoji.

**Onde fica salvo**: em `data/icones.js` (modo ao vivo), indexado pelo caminho do item. Faça commit desse arquivo para levar as personalizações ao site hospedado. **Se você renomear ou mover um arquivo, a personalização dele se perde** (a chave é o caminho); edite de novo ou ajuste a chave em `data/icones.js`.

## 7. Segurança da edição

O servidor só aceita gravar ícones do próprio computador (`--editar-na-rede` libera outros aparelhos da rede), só para itens existentes em `apostilas/`, valida cor, emoji, nome e imagem, e não serve arquivos ocultos (nome começando com ponto). Não exponha o servidor à internet; para publicar use hospedagem estática (modo manifesto).

## 8. Problemas comuns

| Sintoma | Causa e solução |
|---|---|
| Selo "sem dados" | Nem servidor nem manifesto. Rode `python3 servidor.py` ou `python3 servidor.py --gerar`. |
| Ícone novo não aparece (hospedado) | Manifesto desatualizado: `python3 servidor.py --gerar` e commit. |
| "Ícone salvo só neste navegador" | Está sem servidor. Abra via `python3 servidor.py` para gravar no projeto. |
| "Não consegui salvar" | Edição de outro aparelho sem `--editar-na-rede`, ou nome de item mudou. |
| Prévia de texto não carrega | Abriu por duplo clique; use o servidor. |
| Todos os itens marcados NOVO | Limpou os dados do navegador; clique nos itens ou ignore. |
| Personalização sumiu | O arquivo foi renomeado/movido (ver seção 6). |
| Logo não muda | Cache do navegador (Ctrl+F5) ou nome diferente do arquivo. |

## 9. Lista de verificação

- [ ] `python3 servidor.py` abre; selo "ao vivo"
- [ ] Copiar um arquivo para `apostilas/` cria ícone com NOVO em ~3 s
- [ ] Editar ícone, recarregar a página: personalização mantida
- [ ] Restaurar padrão funciona
- [ ] No celular (ou janela estreita): sem rolagem horizontal, ☰ abre a gaveta, editor sobe como folha inferior
- [ ] Duplo clique em `index.html`: mostra os ícones (selo "manifesto")
