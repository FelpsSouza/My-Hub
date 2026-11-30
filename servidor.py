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

Mais detalhes: docs/GUIA-DE-USO.md e docs/MANUTENCAO.md.
"""

import argparse
import json
import os
import re
import sys
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

# ---------------------------------------------------------------------------
# CONFIGURAÇÃO
# ---------------------------------------------------------------------------

# Pasta onde está este script = raiz do projeto.
BASE = Path(__file__).resolve().parent

# Pasta que funciona como "disco" da área de trabalho: tudo que estiver aqui
# vira ícone. Para mudar o nome, altere também NOME_RAIZ no desktop.js.
PASTA = BASE / "apostilas"

# Arquivo gerado pelo comando --gerar.
MANIFESTO = BASE / "data" / "manifesto.js"

# Texto que marca o começo do JSON dentro do manifesto (usado para gerar e ler).
PREFIXO_MANIFESTO = "window.MANIFESTO = "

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
# SERVIDOR HTTP
# ---------------------------------------------------------------------------

class ManipuladorDoHub(SimpleHTTPRequestHandler):
    """Entrega os arquivos do projeto e responde à rota especial /api/arvore."""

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
        elif self.caminho_bloqueado(self.path):
            self.send_error(404, "Não encontrado")
        else:
            super().do_GET()  # arquivo estático comum (html, css, js, apostilas...)

    def do_HEAD(self):
        if self.caminho_bloqueado(self.path):
            self.send_error(404, "Não encontrado")
        else:
            super().do_HEAD()

    def responder_arvore(self):
        """Devolve a árvore ATUAL de apostilas/ em JSON (com datas e tamanhos)."""
        corpo = json.dumps({"raiz": construir_arvore(com_datas=True)}, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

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
    args = ap.parse_args()

    if args.gerar:
        gerar_manifesto()
        return 0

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
