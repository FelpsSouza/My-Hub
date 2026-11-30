# Meu Hub

Site estático pessoal em formato de **área de trabalho** (desktop) para guardar
e consultar minhas apostilas de estudo. Cada arquivo ou pasta colocado em
`apostilas/` vira um ícone sozinho, sem cadastro e sem editar código.

Por enquanto é só a base de arquivos: não há hospedagem. Funciona no seu
computador, com o código todo comentado para estudo e manutenção.

## Início rápido

```bash
cd meu-hub
python3 servidor.py          # no Windows: py servidor.py
```

Abra **http://localhost:8000** no navegador. Pronto.

Para adicionar uma apostila, copie o arquivo (ou uma pasta inteira) para dentro
de `apostilas/`. O ícone aparece sozinho em poucos segundos.

## O que tem aqui

```
meu-hub/
├── index.html              Esqueleto da página (comentado)
├── servidor.py             Servidor local + gerador do manifesto (comentado)
├── apostilas/              ← COLOQUE SEUS ARQUIVOS E PASTAS AQUI
├── assets/
│   ├── css/desktop.css     Aparência: cores, ícones, janelas (comentado)
│   └── js/desktop.js       Lógica da página (comentado)
├── data/
│   └── manifesto.js        "Foto" da pasta apostilas/ (gerado, não edite)
├── .githooks/pre-commit    Atualiza o manifesto a cada commit
└── docs/
    ├── GUIA-DE-USO.md      Como usar o site, passo a passo
    └── MANUTENCAO.md       Como o código funciona e como alterá-lo
```

## Documentação

| Quero…                                              | Leia                                        |
| --------------------------------------------------- | ------------------------------------------- |
| Usar o site, adicionar apostilas, resolver problemas | [docs/GUIA-DE-USO.md](docs/GUIA-DE-USO.md)   |
| Entender ou alterar o código                        | [docs/MANUTENCAO.md](docs/MANUTENCAO.md)     |

## Resumo das decisões

- **Ícones automáticos:** o servidor lista `apostilas/` na hora e a página
  consulta a lista a cada poucos segundos.
- **Sem servidor também funciona:** abrir o `index.html` por duplo clique usa o
  `data/manifesto.js`, uma lista gravada pelo comando `python3 servidor.py --gerar`
  (o hook de commit faz isso sozinho).
- **Sem dependências:** só Python 3 (biblioteca padrão) e um navegador.
- **Código sempre comentado:** regra do projeto, em todos os arquivos.

## Atenção antes de publicar

Tudo dentro de `apostilas/` vai para o repositório. Se o repositório for público
(ou o site for hospedado), as apostilas ficam públicas. Não coloque ali tokens,
chaves de API, URLs de webhooks do n8n nem material de terceiros que você não
possa compartilhar.
