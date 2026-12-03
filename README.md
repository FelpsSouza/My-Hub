# FS Digital

Site pessoal estático (HTML + CSS + JavaScript, sem frameworks) com duas páginas:

| Aba (barra lateral) | Endereço | O que é |
|---|---|---|
| **Sobre mim** | `#/sobre-mim` | Página inicial: sua landing page / currículo (hoje é um modelo com texto de exemplo). |
| **Meu Hub** | `#/meu-hub` | Uma "tela de celular": cada arquivo/pasta de `apostilas/` vira um ícone editável. |

Além disso: **cabeçalho** (logo, slogan, links e busca) e **barra lateral** com blocos de exemplo (lorem ipsum) para você preencher depois. No celular a barra lateral vira uma gaveta aberta pelo botão ☰.

## Começando

```bash
python3 servidor.py          # abra http://localhost:8000
```

Sem servidor também funciona: dê duplo clique em `index.html` (modo "manifesto", só leitura; veja o guia).

Coloque arquivos ou pastas em `apostilas/` e os ícones aparecem sozinhos. Para mudar um ícone: **✎ Editar ícones**, botão direito do mouse, ou pressionar e segurar no celular.

## Onde mexer (resumo)

| Quero... | Arquivo |
|---|---|
| Trocar o logo | `assets/img/logo-fs-digital.svg` (mesmo nome) |
| Escrever minha landing | `index.html`, dentro de `<section id="pagina-sobre-mim">` |
| Mudar textos da barra lateral e do cabeçalho | `index.html` |
| Mudar cores e medidas | `assets/css/base.css` (variáveis no topo) |
| Estilo da landing / do Hub | `assets/css/sobre-mim.css` / `assets/css/hub.css` |
| Ícones personalizados (gerado) | `data/icones.js` |
| Imagens para usar como ícone | `assets/img/icones/` |

## Documentação

- [`docs/GUIA-DE-USO.md`](docs/GUIA-DE-USO.md): passo a passo de uso (leia primeiro).
- [`docs/MANUTENCAO.md`](docs/MANUTENCAO.md): como o código funciona e como alterá-lo.

Todo o código é comentado em português para estudo e manutenção manual.
