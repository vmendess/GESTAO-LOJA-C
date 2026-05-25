# 🛒 Sistema de Gestão de Loja em C + Painel Web

Projeto acadêmico de um **sistema de gestão de loja/mercadinho** escrito em **C** (rodando no
terminal), acompanhado de um **painel web moderno** (dark, responsivo) que serve como uma
**vitrine de visualização** dos dados gerados pelo sistema.

> **Como os dois se relacionam:** o programa em C é o **motor** — é nele que se cadastra
> produto, registra venda, fecha caixa, etc. Ele grava tudo em arquivos de texto. O **painel
> web** apenas **lê** esses arquivos e mostra os dados de forma bonita, **atualizando sozinho**.
> O painel **não grava nada** e **não altera** a lógica em C.

```
   ┌──────────────────────┐        grava         ┌─────────────────────────┐
   │   Sistema.c / .exe   │ ───────────────────► │  dados.txt / vendas.txt │
   │  (motor: faz tudo)   │                       │  (fonte da verdade)     │
   └──────────────────────┘                       └─────────────┬───────────┘
                                                                 │ lê
                                                                 ▼
                                                  ┌─────────────────────────┐
                                                  │  painel/ (Node + web)   │
                                                  │  só visualiza, dark UI  │
                                                  └─────────────────────────┘
```

---

## 📁 Estrutura do projeto

```
GESTAO-LOJA-C/
├── Sistema.c              # Sistema principal INTEGRADO (é o que roda de verdade)
├── Sistema.exe            # Binário já compilado (Windows)
├── dados.txt              # Dados persistidos: produtos + usuários (seed/demo)
├── Partes_separadas/      # Protótipos por módulo (trabalho individual da equipe)
│   ├── Gestão de Produtos
│   ├── Sistema_de_venda.cpp
│   ├── controle de caixa
│   ├── Gestao_Funcionarios.cpp
│   ├── Sistema de login.cpp
│   ├── comissao de funcionarios
│   └── metas e desempenhos
├── painel/                # ⭐ Front-end web (Node, sem dependências) — SOMENTE LEITURA
│   ├── server.js
│   ├── package.json
│   ├── Iniciar Painel.bat
│   └── public/
│       ├── index.html
│       ├── styles.css     # tema dark
│       └── app.js
└── README.md
```

A pasta `Partes_separadas/` contém as versões individuais de cada módulo (cada arquivo tem o
seu próprio `main()`). O **`Sistema.c`** é a integração de todos esses módulos em um único
programa — **é ele o sistema final**.

---

## ▶️ Como executar

### 1) O sistema em C (o motor)

**Opção A — usar o binário pronto (Windows):**
```bat
Sistema.exe
```

**Opção B — compilar do código-fonte:**
```bash
gcc Sistema.c -o Sistema      # Linux/macOS
gcc Sistema.c -o Sistema.exe  # Windows (MinGW)
```

Ao abrir, faça login (veja as credenciais abaixo) e use os menus.

### 2) O painel web (a vitrine)

Precisa apenas do **Node.js** instalado. **Zero dependências externas.**

1. Entre na pasta `painel/`
2. **Duplo-clique** em `Iniciar Painel.bat`
   *(ou, no terminal: `node server.js` — também vale `npm start`)*
3. O navegador abre sozinho em **http://localhost:3000**
4. Faça login com um usuário do `dados.txt`

Para **desligar** o painel, feche a janela do terminal.

> 💡 **Fluxo recomendado:** deixe o painel aberto e use o `Sistema.exe` em paralelo.
> Cada operação feita no C aparece no painel em até 5 segundos, automaticamente.

### 🔑 Credenciais de exemplo (do `dados.txt`)

| Usuário  | Senha | Cargo  | Acesso                                      |
|----------|-------|--------|---------------------------------------------|
| `admin`  | `123` | ADMIN  | Total                                       |
| `Daniel` | `123` | ADMIN  | Total                                       |
| `dn`     | `123` | FUNC   | Restrito (venda, caixa, desempenho próprio) |

---

## 🧠 Lógica do sistema em C

### Estruturas de dados (em memória, arrays de tamanho fixo `MAX = 100`)

| Struct           | Campos                                                            |
|------------------|------------------------------------------------------------------|
| `Produto`        | `id`, `nome`, `preco`, `custo`, `estoque`, `validade`            |
| `Usuario`        | `usuario`, `senha`, `cargo` (ADMIN/FUNC)                         |
| `Caixa`          | `tipo`, `valor`                                                  |
| `HistoricoVenda` | `vendaId`, `produtoId`, `funcionarioId`, `quantidade`, `total`, `data` |
| `Comissao`       | `funcionarioId`, `totalVendido`, `comissao`                     |
| `Meta`           | `funcionarioId`, `meta`, `atingido`                            |

### Fluxo principal (`main`)

1. Carrega `dados.txt` (produtos + usuários) e `vendas.txt` (histórico).
2. Se não houver nenhum usuário, cria automaticamente `admin / 123` (ADMIN).
3. Pede **login**. Conforme o cargo, abre:
   - **Menu ADMIN** (15 opções): produtos, usuários, vendas, caixa, relatórios, metas, etc.
   - **Menu FUNC** (4 opções): vender, ver caixa, histórico próprio, desempenho.

### Módulos / funcionalidades

- **Produtos** — cadastrar (ID automático = maior ID + 1), listar, buscar por nome, atualizar
  estoque, remover. Alerta de **estoque baixo** (`< 5`) e de **validade** (vence em até 7 dias).
- **Vendas** — venda com **múltiplos itens**: para cada produto informa-se quantidade, o sistema
  valida o estoque, dá baixa, calcula o subtotal (`quantidade × preço`) e soma o total. Cada item
  vira uma linha no histórico.
- **Caixa** — registra cada venda como movimentação; consulta de total; **fechar caixa** grava o
  total em `fechamento.txt`.
- **Comissão** — percentual fixo de **5%** sobre o total vendido por cada funcionário.
- **Metas e desempenho** — define meta por funcionário e compara com o que foi atingido.
- **Relatórios** — faturamento total, **lucro estimado** (`total − custo × quantidade`),
  produtos mais vendidos, desempenho por funcionário.
- **Histórico** — todas as vendas e o histórico individual de cada funcionário.

### Formato dos arquivos de dados

**`dados.txt`** — duas seções separadas por cabeçalhos, campos separados por `;`:
```
PRODUTOS
<id>;<nome>;<preco>;<custo>;<estoque>;<validade>
USUARIOS
<usuario>;<senha>;<cargo>
```
Exemplo:
```
PRODUTOS
1;Arroz 5kg;25.50;18.00;30;31/12/2026
USUARIOS
admin;123;ADMIN
```

**`vendas.txt`** — uma linha por item vendido (modo append):
```
<vendaId>;<produtoId>;<funcionarioId>;<quantidade>;<total>;<data>
```
> `funcionarioId` é o **índice** do usuário na lista de usuários (mesmo critério do `Sistema.c`).

**`fechamento.txt`** — total acumulado a cada fechamento de caixa:
```
FECHAMENTO: <total>
```

---

## 🖥️ Como o painel funciona

O painel é um pequeno servidor **Node.js puro** (`painel/server.js`, sem nenhuma dependência)
que serve uma **SPA** (HTML/CSS/JS vanilla) e expõe duas rotas de **leitura**:

- `GET /api/state` — lê `dados.txt` e `vendas.txt`, calcula métricas (faturamento, lucro,
  mais vendidos, comissão por funcionário) e devolve em JSON.
- `POST /api/login` — valida usuário/senha contra o `dados.txt` (apenas para controlar o que
  cada cargo enxerga; nada é gravado).

Qualquer rota de escrita é **bloqueada** — o painel é, por design, somente leitura.

### Telas do painel

| Tela              | Quem vê       | Conteúdo                                                       |
|-------------------|---------------|---------------------------------------------------------------|
| **Dashboard**     | ADMIN         | Faturamento, lucro, nº de vendas, alertas, últimas vendas     |
| **Produtos**      | ADMIN         | Lista com busca, preço, custo, estoque e validade (com alertas) |
| **Caixa**         | ADMIN + FUNC  | Total em caixa e todas as movimentações                       |
| **Relatórios**    | ADMIN         | Produtos mais vendidos e desempenho/comissão por funcionário  |
| **Meu Desempenho**| FUNC          | Total vendido, comissão e histórico próprio                   |
| **Usuários**      | ADMIN         | Lista de usuários e cargos                                     |

O controle de acesso por cargo espelha o `menuAdmin` / `menuFunc` do `Sistema.c`.
O painel faz **polling** a cada 5s: se os arquivos mudarem (porque você usou o C), a tela
se atualiza sozinha.

---

## 📝 Observações técnicas

- O painel calcula a **comissão (5%)** e o **faturamento** a partir do `vendas.txt`, que é
  persistido — então esses números sobrevivem ao fechar o programa.
- O `Sistema.c` grava a data da venda de forma fixa; o painel exibe sempre o que está gravado
  no arquivo, no formato `dd/mm/aaaa`.
- O painel **não roda o código C** e **não escreve** em arquivo nenhum: ele só reflete o estado
  real produzido pelo sistema em C.

---

## 👥 Projeto

Trabalho acadêmico — sistema em C desenvolvido em equipe (módulos em `Partes_separadas/`,
integrados em `Sistema.c`) e painel web de visualização por cima.
