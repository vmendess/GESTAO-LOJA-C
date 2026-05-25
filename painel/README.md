# 🛒 Painel da Loja — visualização web (somente leitura)

Interface web **dark, minimalista e responsiva** para acompanhar o *Sistema de Gestão de Loja em C*.

> 🔒 **Este painel NÃO grava nada e NÃO altera o projeto em C.**
> Ele apenas **lê** os arquivos que o `Sistema.c` produz (`dados.txt`, `vendas.txt`)
> e mostra tudo de forma moderna, **atualizando sozinho** quando você muda algo no programa em C.
>
> O sistema "de verdade" continua sendo o **programa em C** (`Sistema.exe`): é nele
> que se cadastra produto, registra venda, fecha caixa, etc. O painel é a janela bonita por cima.

## Fluxo de uso

1. Abra o **programa em C** (`Sistema.exe`) e use normalmente (cadastrar, vender...).
2. Abra o **painel** (este projeto) para visualizar os dados em um dashboard moderno.
3. Ao fazer uma operação no C, o painel se atualiza **automaticamente** (a cada 5s).

## Como ligar o painel

Precisa apenas do **Node.js** instalado (já detectado: v24). **Zero dependências** externas.

1. Dê **duplo-clique** em `Iniciar Painel.bat`
   *(ou abra o terminal nesta pasta e rode `node server.js` / `npm start`)*
2. O navegador abre sozinho em **http://localhost:3000**
3. Faça login com um usuário do `dados.txt` (ex.: `admin` / `123`)

Para **desligar**, feche a janela do terminal.

## O que o painel mostra

| Tela | Quem vê | Conteúdo |
|------|---------|----------|
| **Dashboard** | ADMIN | Faturamento, lucro, vendas, alertas de estoque/validade, últimas vendas |
| **Produtos** | ADMIN | Lista com busca, preço, custo, estoque e validade (com alertas) |
| **Caixa** | ADMIN + FUNC | Total em caixa e todas as movimentações |
| **Relatórios** | ADMIN | Mais vendidos e desempenho/comissão (5%) por funcionário |
| **Meu Desempenho** | FUNC | Total vendido, comissão e histórico próprio |
| **Usuários** | ADMIN | Lista de usuários e cargos |

O acesso por cargo (ADMIN / FUNC) espelha o `menuAdmin` / `menuFunc` do programa em C.

## Estrutura

```
painel/
├── server.js          # servidor Node (somente leitura dos arquivos do C)
├── package.json
├── Iniciar Painel.bat # atalho para abrir no Windows
└── public/
    ├── index.html
    ├── styles.css     # tema dark
    └── app.js         # SPA
```
