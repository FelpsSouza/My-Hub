# Guia de uso do Meu Hub

Este guia explica, passo a passo, como usar o site no dia a dia. Para entender
ou alterar o código, veja [MANUTENCAO.md](MANUTENCAO.md).

## Sumário

1. [O que é](#1-o-que-é)
2. [O que você precisa](#2-o-que-você-precisa)
3. [Primeiros passos](#3-primeiros-passos)
4. [Dois jeitos de abrir o site](#4-dois-jeitos-de-abrir-o-site)
5. [Adicionando apostilas](#5-adicionando-apostilas)
6. [Usando a área de trabalho](#6-usando-a-área-de-trabalho)
7. [Formatos de arquivo](#7-formatos-de-arquivo)
8. [Versionamento com git](#8-versionamento-com-git)
9. [Acessando pelo celular](#9-acessando-pelo-celular)
10. [Solução de problemas](#10-solução-de-problemas)
11. [Limites e privacidade](#11-limites-e-privacidade)

---

## 1. O que é

Uma página que imita a área de trabalho de um computador. Tudo o que estiver
dentro da pasta `apostilas/` do projeto aparece como **ícone**:

- cada **arquivo** vira um ícone (PDF, Word, texto, imagem…);
- cada **pasta** vira um ícone de pasta, que abre numa janela de explorador.

Você não cadastra nada. Colocou o arquivo na pasta, o ícone surge.

## 2. O que você precisa

| Item                  | Para quê                                    | Obrigatório? |
| --------------------- | ------------------------------------------- | ------------ |
| Navegador atual       | Chrome, Edge, Firefox ou Safari             | Sim          |
| Python 3.8 ou superior | Rodar o servidor local (`servidor.py`)      | Recomendado  |
| Git                   | Versionar o projeto                         | Opcional     |

O Python não precisa de nenhuma biblioteca extra. Para conferir se está
instalado, rode `python3 --version` (no Windows, `py --version`).

## 3. Primeiros passos

1. **Abra um terminal** dentro da pasta do projeto (`meu-hub`).
2. **Ligue o servidor:**

   ```bash
   python3 servidor.py
   ```

   No Windows use `py servidor.py`. O terminal mostrará:
   `Meu Hub rodando em http://localhost:8000`.
3. **Abra o endereço** `http://localhost:8000` no navegador.
4. Para **encerrar** o servidor, volte ao terminal e aperte `Ctrl + C`.

Opções do servidor:

| Comando                              | O que faz                                              |
| ------------------------------------ | ------------------------------------------------------ |
| `python3 servidor.py`                | Liga na porta 8000, só para o seu computador           |
| `python3 servidor.py --porta 8001`   | Usa outra porta (útil se a 8000 estiver ocupada)       |
| `python3 servidor.py --rede`         | Permite acesso de outros aparelhos da sua rede         |
| `python3 servidor.py --gerar`        | Só atualiza o manifesto (`data/manifesto.js`) e sai    |

## 4. Dois jeitos de abrir o site

O selo na barra de tarefas (canto inferior) diz em qual modo você está.

| Modo                    | Como abrir                                  | Selo                       | Arquivos novos aparecem…              |
| ----------------------- | ------------------------------------------- | -------------------------- | ------------------------------------- |
| **Ao vivo** (recomendado) | `python3 servidor.py` e abrir `localhost`   | verde: **● ao vivo**       | sozinhos, em cerca de 3 segundos      |
| **Manifesto**           | duplo clique no `index.html` ou site hospedado | amarelo: **manifesto · data** | depois de rodar `servidor.py --gerar` (ou de um commit com o hook ativo) |

Por que existem dois modos? Um navegador não tem permissão para "olhar dentro"
de uma pasta do seu computador. No modo ao vivo, o `servidor.py` faz isso por
ele. No modo manifesto, usamos uma lista já gravada em `data/manifesto.js`.

Diferenças do modo manifesto:

- a lista só muda quando o manifesto é regenerado;
- as colunas de **data** e **tamanho** ficam em branco;
- a prévia de **arquivos de texto** não funciona (o navegador bloqueia a leitura
  de arquivos locais). PDFs e imagens continuam funcionando.

## 5. Adicionando apostilas

### Adicionar

Copie ou arraste o arquivo para dentro da pasta `apostilas/` (pelo gerenciador
de arquivos do seu sistema). Com o servidor ligado, o ícone aparece em cerca
de 3 segundos, sem recarregar a página.

### Organizar em pastas

Crie subpastas dentro de `apostilas/` e coloque arquivos dentro delas:

```
apostilas/
├── Inglês/
│   ├── Lição 19.pdf
│   └── Lição 20.pdf
├── Programação/
│   └── Python/
│       └── Resumo de listas.md
└── Leia-me (comece aqui).txt
```

Na área de trabalho aparecem os ícones **Inglês**, **Programação** e o arquivo
**Leia-me**. Clicar numa pasta abre uma janela; dentro dela, clicar numa
subpasta navega para dentro, e **Subir** (ou o caminho no topo) volta.

### Renomear, mover e apagar

Faça pelo próprio gerenciador de arquivos. O site acompanha: ícone renomeado
muda de nome, ícone apagado desaparece. Se você apagar um arquivo cuja janela
está aberta, a janela se fecha sozinha.

### Regras de nomes

- Pode usar espaços e acentos (`Lição 19.pdf`).
- Ordem de exibição: **pastas primeiro**, depois arquivos, em ordem alfabética
  "natural" (`Lição 2` vem antes de `Lição 10`). Para controlar a ordem, comece
  os nomes com números (`01 - Introdução.pdf`).
- **Não aparecem** (ficam escondidos de propósito): nomes que começam com ponto
  (`.gitkeep`, `.DS_Store`), arquivos temporários do Word (`~$...`), `Thumbs.db`
  e `desktop.ini`. Atalhos (links simbólicos) também são ignorados.
- Até 8 níveis de subpastas.

### Pasta vazia e git

O git **não guarda pastas vazias**. Se quiser versionar uma pasta ainda sem
arquivos, coloque dentro dela um arquivo chamado `.gitkeep` (vazio). Ele fica
escondido na área de trabalho.

## 6. Usando a área de trabalho

### Ícones

- Os ícones ficam em coluna no lado esquerdo e continuam na coluna seguinte
  quando a primeira enche.
- Arquivos mostram uma etiqueta com a extensão (PDF, DOCX…) no canto.
- Passe o mouse sobre um ícone para ver o caminho completo.
- **Clique** para abrir.

### Janelas

| Ação                         | Como                                                      |
| ---------------------------- | --------------------------------------------------------- |
| Mover                        | Arraste pela barra de título                              |
| Minimizar                    | Botão **–** (a janela continua na barra de tarefas)       |
| Reabrir uma minimizada       | Clique no botão dela na barra de tarefas ou no ícone      |
| Fechar                       | Botão **✕** ou tecla **Esc** (fecha a janela em foco)     |
| Trazer para a frente         | Clique em qualquer parte da janela                        |

Abrir de novo algo que já está aberto não duplica a janela: ela só vem para a
frente.

### Explorador de pastas

Lista o conteúdo da pasta com ícone, nome, tamanho e data de modificação.

- Clique numa subpasta para entrar nela.
- Clique num arquivo para abrir o visualizador.
- **⬆ Subir** volta um nível; o caminho no topo (`Apostilas › Inglês`) leva
  direto a qualquer nível.

### Visualizador de arquivo

Mostra nome, tipo, tamanho, data e caminho, mais dois botões:

- **Abrir em nova aba**: abre o arquivo no navegador, em tela cheia.
- **Baixar**: salva uma cópia no seu computador.

Abaixo vem a pré-visualização, quando o formato permite (veja a próxima seção).

### Busca

O campo na barra de tarefas filtra **por nome, em todas as pastas e subpastas**.
Enquanto houver texto na busca, a área de trabalho mostra os resultados
(arquivos e pastas de qualquer nível) como ícones. Apague o texto para voltar à
visão normal.

### Selo e relógio

O selo mostra o modo (ao vivo ou manifesto; passe o mouse para ver a explicação).
O relógio fica à direita.

## 7. Formatos de arquivo

| Tipo                      | Extensões                                   | O que acontece ao abrir                      |
| ------------------------- | ------------------------------------------- | -------------------------------------------- |
| PDF                       | pdf                                         | Prévia dentro da janela                      |
| Imagem                    | png, jpg, jpeg, gif, webp, svg, bmp, avif   | Prévia dentro da janela                      |
| Áudio                     | mp3, wav, ogg, m4a, flac                    | Player dentro da janela                      |
| Vídeo                     | mp4, webm, mov                              | Player dentro da janela                      |
| Texto                     | txt, md, csv, log, ini, yml, yaml, toml, xml, json | Texto dentro da janela (só no modo ao vivo) |
| Código                    | py, js, ts, css, html, sh, sql, java, c, cpp… | Texto dentro da janela (só no modo ao vivo); HTML aparece como texto, não é executado |
| Word / documento          | doc, docx, odt, rtf                         | Botões Abrir/Baixar (sem prévia)             |
| Planilha                  | xls, xlsx, ods                              | Botões Abrir/Baixar (sem prévia)             |
| Apresentação              | ppt, pptx, odp                              | Botões Abrir/Baixar (sem prévia)             |
| Compactado                | zip, rar, 7z, tar, gz                       | Botões Abrir/Baixar                          |
| Qualquer outro            |                                             | Botões Abrir/Baixar                          |

Observações:

- Arquivos de texto devem estar em **UTF-8** (o padrão atual). Em outras
  codificações, acentos podem aparecer errados na prévia.
- A prévia de texto mostra até 200.000 caracteres; para ver tudo, use
  "Abrir em nova aba".

### Word e Google Docs

O navegador **não consegue exibir `.docx` sozinho**. Por isso, documentos do
Word aparecem como ícone com botões **Abrir em nova aba** e **Baixar** (o
arquivo abre no Word, LibreOffice ou aplicativo equivalente do seu computador).

Para ter **prévia dentro do site**, a recomendação é guardar também uma versão
em PDF:

- **Word:** *Arquivo → Salvar como → PDF*.
- **Google Docs:** *Arquivo → Fazer download → Documento PDF (.pdf)* (ou
  *Microsoft Word (.docx)* se quiser o arquivo editável).

Coloque o PDF e o `.docx` lado a lado em `apostilas/`: dois ícones, um com
prévia e outro editável. Quando o site for hospedado, será possível exibir
`.docx` direto com o visualizador online do Google ou da Microsoft (eles exigem
um endereço público).

## 8. Versionamento com git

O projeto já é um repositório git. Fluxo básico:

```bash
git status                       # o que mudou
git add .                        # prepara tudo
git commit -m "content: nova apostila de inglês"
git log --oneline                # histórico
```

### Ativar o hook (uma vez por cópia do projeto)

```bash
git config core.hooksPath .githooks
```

A partir daí, **antes de cada commit** o git roda `servidor.py --gerar`, atualiza
`data/manifesto.js` e o inclui no commit. Assim o manifesto nunca fica
desatualizado em relação às suas apostilas. O hook nunca impede um commit: se
algo falhar, só mostra um aviso.

Sugestão de prefixos nas mensagens de commit: `content:` (apostilas novas),
`feat:` (funcionalidade do site), `fix:` (correção), `docs:` (documentação).

### Enviar para o GitHub

1. Crie um repositório **vazio** no GitHub (sem README).
2. No terminal do projeto:

   ```bash
   git remote add origin https://github.com/SEU-USUARIO/meu-hub.git
   git push -u origin main
   ```

   Para enviar as próximas mudanças: `git push`.

> Atenção: o que está em `apostilas/` vai junto. Em repositório **público**,
> as apostilas ficam públicas. Prefira um repositório **privado** enquanto houver
> material que não possa ser compartilhado.

### Hospedar depois (resumo)

Quando for hospedar (GitHub Pages, Cloudflare Pages etc.), o site funcionará no
**modo manifesto**: a lista vem de `data/manifesto.js`, que o hook mantém em dia
a cada commit. Publicar uma apostila nova = colocar o arquivo, commitar e enviar.

## 9. Acessando pelo celular

Com computador e celular na **mesma rede Wi-Fi**:

1. No computador: `python3 servidor.py --rede`.
2. Descubra o IP do computador na rede (por exemplo `192.168.0.15`).
3. No celular, abra `http://192.168.0.15:8000`.

Cuidado: com `--rede`, **qualquer aparelho da mesma rede** consegue abrir o site e
suas apostilas. Use só em redes de confiança e desligue quando terminar.
Sem `--rede`, apenas o próprio computador acessa.

## 10. Solução de problemas

**O selo está amarelo ("manifesto") e eu queria "ao vivo".**
Você abriu o `index.html` por duplo clique, ou o servidor não está rodando.
Rode `python3 servidor.py` e abra `http://localhost:8000`.

**Adicionei um arquivo e o ícone não aparece.**
- Confirme que o selo está verde (ao vivo). No modo manifesto, rode
  `python3 servidor.py --gerar` e recarregue a página (F5).
- Confirme que o arquivo está **dentro** de `apostilas/` e que o nome não começa
  com ponto nem com `~$`.
- Se a busca tiver texto, apague-o: com busca ativa, só os resultados aparecem.

**A mensagem "Não encontrei a lista de arquivos" aparece.**
Não há servidor nem manifesto. Rode `python3 servidor.py --gerar` ou use o servidor.

**"Não consegui abrir a porta 8000".**
Outro programa usa a porta. Escolha outra: `python3 servidor.py --porta 8001`.

**A prévia de texto diz "Não foi possível carregar".**
Você está no modo manifesto (duplo clique). Use o servidor, ou clique em
"Abrir em nova aba".

**Acentos aparecem errados na prévia de texto.**
O arquivo não está em UTF-8. Salve-o novamente como UTF-8 no seu editor.

**O PDF aparece em branco ou pede download em vez de exibir.**
Alguns navegadores móveis não exibem PDF dentro de páginas. Use
"Abrir em nova aba".

**Apaguei a pasta `apostilas/` sem querer.**
O servidor a recria vazia. Para recuperar os arquivos, use o git:
`git checkout -- apostilas` (restaura o que estava no último commit).

**O comando `python3` não existe (Windows).**
Use `py servidor.py` ou `python servidor.py`.

**Quero reiniciar do zero a lista.**
Basta recarregar a página (F5). Se necessário, `Ctrl + F5`.

## 11. Limites e privacidade

- O servidor só lê a pasta `apostilas/` e os arquivos do site. Caminhos que
  começam com ponto (como `.git`) são bloqueados.
- Sem `--rede`, o servidor atende só o seu computador.
- O site não envia nada para a internet e não usa bibliotecas externas.
- Pré-visualizações de texto não executam código: o conteúdo é sempre exibido
  como texto.
- Limite de 8 níveis de subpastas na varredura.
