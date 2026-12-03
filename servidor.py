#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
servidor.py - servidor local e gerador de manifesto do Meu Hub
==============================================================

Este arquivo faz DUAS coisas e usa apenas a biblioteca padrão do Python
(não é preciso instalar nada):

1) SERVIDOR LOCAL (uso do dia a dia)

       python3 servidor.py

   Sobe um servidor em http://localhost:8000 que entrega o site e, além disso,
   responde em /api/arvore com a lista ATUAL de arquivos e pastas de apostilas/.
   A página consulta essa lista a cada poucos segundos, então qualquer arquivo
   ou pasta que você colocar em apostilas/ aparece sozinho na área de trabalho,
   sem recarregar a página e sem registrar nada em lugar nenhum.

2) GERADOR DE MANIFESTO (para abrir sem servidor ou para hospedar depois)

       python3 servidor.py --gerar

   Varre apostilas/ e grava a lista em data/manifesto.js. Esse arquivo é uma
   "foto" da pasta. A página o usa quando não há servidor (duplo clique no
   index.html, GitHub Pages, etc.). O hook de pre-commit em .githooks/ roda
   este comando antes de cada commit, para o manifesto nunca ficar desatualizado.

3) ÍCONES PERSONALIZADOS (emoji, cor, nome e imagem de cada arquivo/pasta)

   Quando você edita um ícone na página, ela envia a escolha para este servidor
   (POST /api/icones) e ele grava em data/icones.js. Esse arquivo vai para o git
   junto com o resto, então a personalização também aparece no site hospedado.
   Por segurança, só o próprio computador pode editar (veja --editar-na-rede).

Mais detalhes: docs/GUIA-DE-USO.md e docs/MANUTENCAO.md.
"""

import argparse
import json
import os
import re
import sys
import threading
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

# ---------------------------------------------------------------------------
# CONFIGURAÇÃO
# ---------------------------------------------------------------------------

# Pasta onde está este script = raiz do projeto.
BASE = Path(__file__).resolve().parent

# Pasta que funciona como "disco" do Meu Hub: tudo que estiver aqui
# vira ícone. Para mudar o nome, altere também NOME_RAIZ no hub.js.
PASTA = BASE / "apostilas"

# Arquivo gerado pelo comando --gerar.
MANIFESTO = BASE / "data" / "manifesto.js"

# Texto que marca o começo do JSON dentro do manifesto (usado para gerar e ler).
PREFIXO_MANIFESTO = "window.MANIFESTO = "

# Arquivo com os ícones personalizados (gravado quando você edita um ícone).
ICONES = BASE / "data" / "icones.js"

# Texto que marca o começo do JSON dentro de icones.js (usado para gravar e ler).
PREFIXO_ICONES = "window.ICONES = "

# Nomes que nunca aparecem como ícone (comparados em minúsculas).
NOMES_IGNORADOS = {".ds_store", "thumbs.db", "desktop.ini"}

# Limite de profundidade de subpastas, para evitar varreduras gigantes por engano.
PROFUNDIDADE_MAXIMA = 8


# ---------------------------------------------------------------------------
# VARREDURA DA PASTA apostilas/
# ---------------------------------------------------------------------------

def deve_ignorar(nome: str) -> bool:
    """Diz se um arquivo/pasta deve ser escondido da área de trabalho.

    Ficam de fora:
      - nomes que começam com ponto (.gitkeep, .git, .DS_Store...);
      - arquivos temporários do Word, que começam com "~$";
      - lixo comum de sistemas (Thumbs.db, desktop.ini).
    """
    return (
        nome.startswith(".")
        or nome.startswith("~$")
        or nome.lower() in NOMES_IGNORADOS
    )


def chave_de_ordenacao(entrada: os.DirEntry):
    """Define a ordem de exibição: pastas primeiro, depois em ordem "natural".

    "Natural" significa que "Lição 2" vem antes de "Lição 10" (comparamos os
    números como números, não como texto). O re.split com parênteses devolve
    uma lista que alterna texto e número, sempre começando por texto, então a
    comparação entre duas listas sempre compara tipos iguais nas mesmas posições.
    """
    partes = re.split(r"(\d+)", entrada.name.casefold())
    natural = [int(p) if p.isdigit() else p for p in partes]
    return (0 if entrada.is_dir() else 1, natural)


def ler_pasta(pasta: Path, com_datas: bool, nivel: int = 0) -> list:
    """Devolve a lista de itens de uma pasta, descendo recursivamente nas subpastas.

    Cada item é um dicionário simples (vira JSON):
        {"nome": "...", "tipo": "pasta"|"arquivo", "caminho": "apostilas/...",
         "filhos": [...]            # só nas pastas
         "tamanho": 123,            # só em arquivos e só com com_datas=True
         "modificado": "2026-..."}  # só com com_datas=True

    com_datas=False é usado no manifesto: assim o arquivo só muda quando a
    estrutura muda de verdade (datas mudam a cada clonagem do repositório e
    gerariam diferenças inúteis no git).
    """
    itens = []
    try:
        with os.scandir(pasta) as it:
            entradas = sorted(it, key=chave_de_ordenacao)
    except OSError:
        return itens  # pasta sem permissão ou removida durante a leitura

    for entrada in entradas:
        # Links simbólicos são ignorados: poderiam apontar para fora do projeto
        # ou criar laços infinitos.
        if deve_ignorar(entrada.name) or entrada.is_symlink():
            continue

        caminho = Path(entrada.path).relative_to(BASE).as_posix()

        if entrada.is_dir():
            filhos = []
            if nivel < PROFUNDIDADE_MAXIMA:
                filhos = ler_pasta(Path(entrada.path), com_datas, nivel + 1)
            item = {"nome": entrada.name, "tipo": "pasta", "caminho": caminho, "filhos": filhos}
        elif entrada.is_file():
            item = {"nome": entrada.name, "tipo": "arquivo", "caminho": caminho}
        else:
            continue  # tipos especiais (sockets etc.)

        if com_datas:
            info = entrada.stat()
            item["modificado"] = datetime.fromtimestamp(info.st_mtime, tz=timezone.utc).isoformat(timespec="seconds")
            if item["tipo"] == "arquivo":
                item["tamanho"] = info.st_size

        itens.append(item)
    return itens


def construir_arvore(com_datas: bool) -> dict:
    """Monta a árvore completa, com a pasta apostilas/ como raiz."""
    PASTA.mkdir(exist_ok=True)  # se alguém apagou a pasta, recria vazia
    return {
        "nome": "Apostilas",
        "tipo": "pasta",
        "caminho": PASTA.relative_to(BASE).as_posix(),
        "filhos": ler_pasta(PASTA, com_datas),
    }


# ---------------------------------------------------------------------------
# MANIFESTO (data/manifesto.js)
# ---------------------------------------------------------------------------

def ler_manifesto_atual():
    """Lê a árvore gravada no manifesto atual, ou None se não existir/estiver quebrado."""
    try:
        texto = MANIFESTO.read_text(encoding="utf-8")
        inicio = texto.index(PREFIXO_MANIFESTO) + len(PREFIXO_MANIFESTO)
        return json.loads(texto[inicio:].strip().rstrip(";"))
    except (OSError, ValueError):
        return None


def gerar_manifesto() -> bool:
    """Grava data/manifesto.js. Devolve True se o arquivo mudou, False se já estava em dia."""
    nova = construir_arvore(com_datas=False)

    atual = ler_manifesto_atual()
    if atual is not None and atual.get("raiz") == nova:
        print("Manifesto já está atualizado (nenhuma mudança em apostilas/).")
        return False

    dados = {
        "geradoEm": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "raiz": nova,
    }
    cabecalho = (
        "// ARQUIVO GERADO AUTOMATICAMENTE por: python3 servidor.py --gerar\n"
        "// NÃO edite à mão: suas alterações seriam apagadas na próxima geração.\n"
        "// Ele é uma \"foto\" da pasta apostilas/, usada quando a página é aberta\n"
        "// sem o servidor (duplo clique no index.html ou site hospedado).\n"
    )
    MANIFESTO.parent.mkdir(exist_ok=True)
    MANIFESTO.write_text(
        cabecalho + PREFIXO_MANIFESTO + json.dumps(dados, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )
    print(f"Manifesto gerado: {MANIFESTO.relative_to(BASE)}")
    return True


# ---------------------------------------------------------------------------
# ÍCONES PERSONALIZADOS (data/icones.js)
# ---------------------------------------------------------------------------
# Formato do arquivo: um objeto JSON dentro de um .js, igual ao manifesto.
# A chave é o caminho do item e o valor são os campos que você personalizou:
#
#   {
#     "apostilas/Inglês/Lição 19.pdf": {
#       "emoji": "📗", "cor": "#12a594", "nome": "Lição 19",
#       "imagem": "assets/img/icones/licao.png"
#     }
#   }
#
# Todos os campos são opcionais; o que faltar usa o padrão do tipo de arquivo.
# Atenção: a chave é o CAMINHO. Se você renomear ou mover o arquivo, o ícone
# volta ao padrão (a personalização antiga fica sem uso, sem causar problemas).

# O servidor atende vários pedidos ao mesmo tempo; a trava impede que duas
# gravações simultâneas se misturem e estraguem o arquivo.
TRAVA_ICONES = threading.Lock()

# Cor aceita: "#" seguido de 6 dígitos hexadecimais (ex.: #12a594).
COR_VALIDA = re.compile(r"^#[0-9a-fA-F]{6}$")

# Extensões aceitas para imagens de ícone locais.
EXTENSOES_IMAGEM = (".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".avif")

# Tamanho máximo do pedido de gravação (bytes). Um ícone ocupa menos de 1 KB.
LIMITE_CORPO_POST = 20_000


def ler_icones() -> dict:
    """Lê data/icones.js. Se não existir ou estiver quebrado, devolve {}."""
    try:
        texto = ICONES.read_text(encoding="utf-8")
        inicio = texto.index(PREFIXO_ICONES) + len(PREFIXO_ICONES)
        dados = json.loads(texto[inicio:].strip().rstrip(";"))
        return dados if isinstance(dados, dict) else {}
    except (OSError, ValueError):
        return {}


def gravar_icones(icones: dict) -> None:
    """Grava data/icones.js de forma segura.

    Escrevemos primeiro num arquivo temporário e depois trocamos pelo definitivo
    (os.replace é atômico): se o computador desligar no meio, o arquivo antigo
    continua inteiro em vez de ficar pela metade.
    """
    cabecalho = (
        "// ÍCONES PERSONALIZADOS do Meu Hub. Gravado pelo servidor.py quando você\n"
        "// edita um ícone na página. Pode ser editado à mão com cuidado (é JSON).\n"
        "// Chave = caminho do item; campos opcionais: emoji, cor, nome, imagem.\n"
    )
    ICONES.parent.mkdir(exist_ok=True)
    temporario = ICONES.with_suffix(".js.tmp")
    temporario.write_text(
        cabecalho + PREFIXO_ICONES + json.dumps(icones, ensure_ascii=False, indent=2, sort_keys=True) + ";\n",
        encoding="utf-8",
    )
    os.replace(temporario, ICONES)


def garantir_arquivo_icones() -> None:
    """Cria data/icones.js vazio se ainda não existir (o index.html carrega esse arquivo)."""
    if not ICONES.exists():
        gravar_icones({})


def imagem_valida(caminho: str) -> bool:
    """Aceita só um endereço https:// ou um caminho RELATIVO a uma imagem do projeto.

    Rejeita caminhos absolutos, com "..", com "\\" ou com ":" (como "javascript:"
    ou "file:"), para a imagem nunca apontar para fora do site.
    """
    if not caminho or len(caminho) > 300:
        return False
    if any(ord(c) < 32 for c in caminho):          # caracteres de controle (quebra de linha etc.)
        return False
    if caminho.lower().startswith("https://"):
        # Endereço externo: precisa ter domínio e não pode ter espaços.
        return " " not in caminho and bool(urlsplit(caminho).netloc)
    # Caminho relativo: nada de ":", "..", "\" nem começar com "/".
    if ":" in caminho or ".." in caminho or "\\" in caminho or caminho.startswith("/"):
        return False
    return caminho.lower().endswith(EXTENSOES_IMAGEM)


def limpar_dados_icone(dados) -> dict:
    """Valida e normaliza os campos de um ícone. Campos vazios são descartados.

    Levanta ValueError (com mensagem em português) se algum campo for inválido.
    Chaves desconhecidas são ignoradas, para o arquivo nunca guardar lixo.
    """
    if not isinstance(dados, dict):
        raise ValueError("os dados do ícone devem ser um objeto")
    limpo = {}

    emoji = dados.get("emoji")
    if isinstance(emoji, str) and emoji.strip():
        emoji = emoji.strip()
        if len(emoji) > 16 or any(ord(c) < 32 for c in emoji):
            raise ValueError("emoji inválido")
        limpo["emoji"] = emoji
    elif emoji not in (None, ""):
        raise ValueError("emoji inválido")

    cor = dados.get("cor")
    if cor not in (None, ""):
        if not isinstance(cor, str) or not COR_VALIDA.match(cor):
            raise ValueError("cor inválida (use o formato #rrggbb)")
        limpo["cor"] = cor.lower()

    nome = dados.get("nome")
    if isinstance(nome, str) and nome.strip():
        nome = nome.strip()
        if len(nome) > 60 or any(ord(c) < 32 for c in nome):
            raise ValueError("nome inválido (máximo de 60 caracteres)")
        limpo["nome"] = nome
    elif nome not in (None, ""):
        raise ValueError("nome inválido")

    imagem = dados.get("imagem")
    if imagem not in (None, ""):
        if not isinstance(imagem, str) or not imagem_valida(imagem.strip()):
            raise ValueError("imagem inválida (use um caminho relativo do projeto ou um endereço https://)")
        limpo["imagem"] = imagem.strip()

    return limpo


def caminho_de_item_valido(caminho) -> bool:
    """Confere se o caminho recebido é mesmo de um item que existe em apostilas/."""
    if not isinstance(caminho, str) or len(caminho) > 500 or "\\" in caminho:
        return False
    partes = caminho.split("/")
    if partes[0] != PASTA.name or len(partes) < 2:
        return False
    if any(p in ("", ".", "..") or deve_ignorar(p) for p in partes):
        return False
    alvo = BASE / caminho
    try:
        return PASTA in alvo.resolve().parents and alvo.exists()
    except OSError:
        return False


def atualizar_icone(caminho, dados) -> dict:
    """Grava (ou apaga, se dados for None/vazio) a personalização de um item.

    Devolve o dicionário COMPLETO de ícones já atualizado, para a página
    sincronizar de uma vez.
    """
    if not caminho_de_item_valido(caminho):
        raise ValueError("item não encontrado em apostilas/")
    limpo = None if dados is None else limpar_dados_icone(dados)
    with TRAVA_ICONES:
        icones = ler_icones()
        if limpo:
            icones[caminho] = limpo
        else:
            icones.pop(caminho, None)   # volta ao padrão
        gravar_icones(icones)
        return icones


# ---------------------------------------------------------------------------
# SERVIDOR HTTP
# ---------------------------------------------------------------------------

class ManipuladorDoHub(SimpleHTTPRequestHandler):
    """Entrega os arquivos do projeto e responde às rotas /api/arvore e /api/icones."""

    # Se False (padrão), só quem acessa pelo próprio computador pode editar ícones.
    # É ligado pela opção --editar-na-rede (veja a função principal).
    editar_na_rede = False

    def __init__(self, *args, **kwargs):
        # "directory" define de onde os arquivos estáticos são servidos.
        super().__init__(*args, directory=str(BASE), **kwargs)

    # -- bloqueios de segurança ---------------------------------------------

    @staticmethod
    def caminho_bloqueado(caminho_url: str) -> bool:
        """Bloqueia qualquer caminho com um trecho começando por ponto.

        Isso impede que alguém acesse /.git/ (histórico, configurações) ou
        /.githooks/ pela rede, caso o servidor seja aberto com --rede.
        """
        caminho = unquote(urlsplit(caminho_url).path)
        return any(parte.startswith(".") for parte in caminho.split("/") if parte)

    def list_directory(self, path):
        """Desativa a listagem automática de pastas (a página faz a sua própria)."""
        self.send_error(404, "Listagem de pastas desativada")
        return None

    # -- rotas ----------------------------------------------------------------

    def do_GET(self):
        rota = urlsplit(self.path).path
        if rota == "/api/arvore":
            self.responder_arvore()
        elif rota == "/api/icones":
            self.responder_json({"icones": ler_icones()})
        elif self.caminho_bloqueado(self.path):
            self.send_error(404, "Não encontrado")
        else:
            super().do_GET()  # arquivo estático comum (html, css, js, apostilas...)

    def do_HEAD(self):
        if self.caminho_bloqueado(self.path):
            self.send_error(404, "Não encontrado")
        else:
            super().do_HEAD()

    def responder_json(self, dados, status=200):
        """Envia qualquer estrutura Python como JSON, com o código HTTP indicado."""
        corpo = json.dumps(dados, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def responder_arvore(self):
        """Devolve a árvore ATUAL de apostilas/ (com datas e tamanhos) e os ícones personalizados."""
        self.responder_json({"raiz": construir_arvore(com_datas=True), "icones": ler_icones()})

    def do_POST(self):
        """Recebe a edição de um ícone: {"caminho": "...", "dados": {...} ou null}.

        Antes de gravar, confere (nesta ordem): quem está pedindo, de que site o
        pedido veio, o tipo do conteúdo, o tamanho e, por fim, os próprios campos.
        """
        if urlsplit(self.path).path != "/api/icones":
            self.send_error(404, "Não encontrado")
            return

        # 1) Quem pode editar: por padrão, só o próprio computador.
        ip = self.client_address[0]
        local = ip in ("127.0.0.1", "::1") or ip.startswith("::ffff:127.")
        if not (local or self.editar_na_rede):
            self.responder_json({"erro": "Edição liberada só no próprio computador "
                                         "(use --editar-na-rede para liberar na sua rede)."}, 403)
            return

        # 2) De onde veio o pedido: se um OUTRO site tentar enviar dados para
        #    este servidor (CSRF), o navegador informa a origem e nós recusamos.
        origem = self.headers.get("Origin")
        if origem and urlsplit(origem).netloc != self.headers.get("Host", ""):
            self.responder_json({"erro": "Origem não permitida."}, 403)
            return

        # 3) Só JSON. Isso também obriga outros sites a pedir permissão (preflight) antes.
        tipo = self.headers.get("Content-Type", "").split(";")[0].strip().lower()
        if tipo != "application/json":
            self.responder_json({"erro": "Envie o conteúdo como application/json."}, 415)
            return

        # 4) Tamanho do corpo do pedido.
        try:
            tamanho = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            tamanho = 0
        if tamanho <= 0 or tamanho > LIMITE_CORPO_POST:
            self.responder_json({"erro": "Tamanho do pedido inválido."}, 413)
            return

        # 5) Conteúdo: valida e grava.
        try:
            pedido = json.loads(self.rfile.read(tamanho).decode("utf-8"))
            if not isinstance(pedido, dict):
                raise ValueError("o pedido deve ser um objeto JSON")
            icones = atualizar_icone(pedido.get("caminho"), pedido.get("dados"))
        except (json.JSONDecodeError, UnicodeDecodeError):
            self.responder_json({"erro": "JSON inválido."}, 400)
            return
        except ValueError as erro:      # mensagens já escritas em português acima
            self.responder_json({"erro": str(erro)}, 400)
            return
        except OSError:
            self.responder_json({"erro": "Não consegui gravar data/icones.js."}, 500)
            return
        self.responder_json({"icones": icones})

    # -- ajustes -------------------------------------------------------------

    def end_headers(self):
        # Impede o navegador de guardar versões antigas: você sempre vê o estado atual.
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, formato, *args):
        # A página consulta /api/arvore a cada poucos segundos; não poluir o terminal.
        if "/api/arvore" in (self.path or ""):
            return
        super().log_message(formato, *args)


# ---------------------------------------------------------------------------
# PROGRAMA PRINCIPAL
# ---------------------------------------------------------------------------

def principal() -> int:
    ap = argparse.ArgumentParser(
        description="Servidor local do Meu Hub e gerador de manifesto."
    )
    ap.add_argument("--porta", type=int, default=8000, help="porta do servidor (padrão: 8000)")
    ap.add_argument(
        "--rede",
        action="store_true",
        help="aceita conexões de outros aparelhos da sua rede (ex.: celular). "
             "Por padrão só o próprio computador acessa.",
    )
    ap.add_argument(
        "--gerar",
        action="store_true",
        help="apenas gera data/manifesto.js e sai (não inicia o servidor)",
    )
    ap.add_argument(
        "--editar-na-rede",
        action="store_true",
        help="com --rede, permite que outros aparelhos da rede também editem ícones. "
             "Por padrão só o próprio computador pode editar.",
    )
    args = ap.parse_args()

    # O index.html carrega data/icones.js; garantimos que o arquivo exista.
    garantir_arquivo_icones()

    if args.gerar:
        gerar_manifesto()
        return 0

    ManipuladorDoHub.editar_na_rede = args.editar_na_rede
    endereco = "0.0.0.0" if args.rede else "127.0.0.1"
    try:
        servidor = ThreadingHTTPServer((endereco, args.porta), ManipuladorDoHub)
    except OSError as erro:
        print(f"Não consegui abrir a porta {args.porta}: {erro}", file=sys.stderr)
        print("Tente outra porta, por exemplo: python3 servidor.py --porta 8001", file=sys.stderr)
        return 1

    print(f"Meu Hub rodando em http://localhost:{args.porta}")
    if args.rede:
        print("Modo rede ligado: outros aparelhos da sua rede também conseguem acessar.")
        print("Edição de ícones: " + ("liberada na rede (--editar-na-rede)." if args.editar_na_rede
                                      else "só neste computador."))
    print(f"Observando: {PASTA.relative_to(BASE)}/   (Ctrl+C para encerrar)")
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor encerrado.")
    finally:
        servidor.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(principal())
