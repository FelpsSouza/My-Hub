#!/usr/bin/env python3
"""Adiciona uma apostila ao Meu Hub.

Exemplos:
  python3 adicionar.py ~/Downloads/gramatica.docx --categoria Idiomas --icone 📗
  python3 adicionar.py relatorio.pdf --titulo "Resumo de redes" --tags redes,ti
  python3 adicionar.py --link "https://docs.google.com/document/d/ID/edit" --titulo "Minhas anotações"

O que ele faz:
  1. Copia o arquivo para a pasta apostilas/
  2. Se for Word/ODT/RTF, gera um PDF para a pré-visualização (precisa do LibreOffice)
     e mantém o original para download
  3. Registra a entrada em data/apostilas.js
Usa apenas a biblioteca padrão do Python.
"""
import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
from datetime import date
from pathlib import Path

BASE = Path(__file__).resolve().parent
PASTA = BASE / "apostilas"
DADOS = BASE / "data" / "apostilas.js"
MARCADOR = "// {{NOVAS-APOSTILAS}}"
CONVERTER = {".docx", ".doc", ".odt", ".rtf"}


def slug(texto: str) -> str:
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    texto = re.sub(r"[^a-zA-Z0-9]+", "-", texto).strip("-").lower()
    return texto or "apostila"


def titulo_a_partir_do_nome(nome: str) -> str:
    limpo = re.sub(r"[_\-]+", " ", nome).strip()
    return limpo[:1].upper() + limpo[1:]


def ids_existentes(conteudo: str) -> set:
    return set(re.findall(r'^\s*id:\s*"([^"]+)"', conteudo, flags=re.M))


def converter_para_pdf(origem: Path, destino_dir: Path) -> Path | None:
    exe = shutil.which("soffice") or shutil.which("libreoffice")
    if not exe:
        print("aviso: LibreOffice não encontrado; a apostila ficará sem PDF de pré-visualização.")
        return None
    with tempfile.TemporaryDirectory() as perfil:
        try:
            subprocess.run(
                [exe, f"-env:UserInstallation=file://{perfil}", "--headless",
                 "--convert-to", "pdf", "--outdir", str(destino_dir), str(origem)],
                check=True, capture_output=True, timeout=180,
            )
        except (subprocess.SubprocessError, OSError) as erro:
            print(f"aviso: não consegui converter para PDF ({erro}).")
            return None
    pdf = destino_dir / (origem.stem + ".pdf")
    return pdf if pdf.exists() else None


def bloco_js(entrada: dict) -> str:
    linhas = ["  {"]
    for chave, valor in entrada.items():
        linhas.append(f"    {chave}: {json.dumps(valor, ensure_ascii=False)},")
    linhas.append("  },")
    return "\n".join(linhas)


def main() -> int:
    ap = argparse.ArgumentParser(description="Adiciona uma apostila ao Meu Hub.")
    ap.add_argument("arquivo", nargs="?", help="arquivo a importar (.docx, .pdf, .txt...)")
    ap.add_argument("--link", help="link do Google Docs/Slides/Sheets/Drive")
    ap.add_argument("--titulo", help="título (padrão: nome do arquivo)")
    ap.add_argument("--categoria", default="Geral")
    ap.add_argument("--icone", default="📄", help="um emoji")
    ap.add_argument("--descricao", default="")
    ap.add_argument("--tags", default="", help="separadas por vírgula")
    ap.add_argument("--sem-pdf", action="store_true", help="não gerar PDF de pré-visualização")
    args = ap.parse_args()

    if not args.arquivo and not args.link:
        ap.error("informe um arquivo ou --link")
    if args.link and not re.match(r"^https://(docs|drive)\.google\.com/", args.link):
        ap.error("--link deve ser um endereço de docs.google.com ou drive.google.com")

    origem = None
    if args.arquivo:
        origem = Path(args.arquivo).expanduser().resolve()
        if not origem.is_file():
            ap.error(f"arquivo não encontrado: {origem}")

    titulo = args.titulo or titulo_a_partir_do_nome(origem.stem if origem else "Apostila do Google Docs")
    id_ = slug(titulo)
    conteudo = DADOS.read_text(encoding="utf-8")
    if MARCADOR not in conteudo:
        print(f"erro: o marcador {MARCADOR} não está em data/apostilas.js", file=sys.stderr)
        return 1
    if id_ in ids_existentes(conteudo):
        print(f'erro: já existe uma apostila com id "{id_}". Use outro --titulo.', file=sys.stderr)
        return 1

    entrada = {
        "id": id_,
        "titulo": titulo,
        "categoria": args.categoria,
        "icone": args.icone,
        "descricao": args.descricao,
    }

    if origem:
        PASTA.mkdir(exist_ok=True)
        ext = origem.suffix.lower()
        copia = PASTA / f"{id_}{ext}"
        if copia.exists():
            print(f"erro: {copia.relative_to(BASE)} já existe.", file=sys.stderr)
            return 1
        shutil.copy2(origem, copia)
        rel = lambda p: p.relative_to(BASE).as_posix()
        if ext in CONVERTER:
            entrada["original"] = rel(copia)
            pdf = None if args.sem_pdf else converter_para_pdf(copia, PASTA)
            entrada["arquivo"] = rel(pdf) if pdf else rel(copia)
        else:
            entrada["arquivo"] = rel(copia)
    if args.link:
        entrada["link"] = args.link

    entrada["tags"] = [t.strip() for t in args.tags.split(",") if t.strip()]
    entrada["atualizado"] = date.today().isoformat()

    novo = conteudo.replace(MARCADOR, bloco_js(entrada).lstrip() + "\n  " + MARCADOR, 1)
    DADOS.write_text(novo, encoding="utf-8")

    print(f'ok: "{titulo}" adicionada (id: {id_}).')
    for campo in ("arquivo", "original", "link"):
        if campo in entrada:
            print(f"  {campo}: {entrada[campo]}")
    print('Próximo passo: git add . && git commit -m "content: adiciona apostila"')
    return 0


if __name__ == "__main__":
    sys.exit(main())
