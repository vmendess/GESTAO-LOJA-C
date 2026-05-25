/*
 * ============================================================
 *  PAINEL WEB (SOMENTE LEITURA) - Sistema de Gestao de Loja
 *  Servidor Node.js puro (sem dependencias externas).
 *
 *  IMPORTANTE: este painel NAO grava nada e NAO executa o C.
 *  Ele apenas LE os arquivos que o Sistema.c produz e mostra
 *  os dados de forma moderna, atualizando em tempo real.
 *
 *  O sistema "de verdade" continua sendo o programa em C
 *  (Sistema.exe): e nele que se cadastra produto, vende, etc.
 *  Este painel e so uma janela bonita para visualizar tudo.
 *
 *    - dados.txt   (secoes PRODUTOS / USUARIOS, separado por ';')
 *    - vendas.txt  (historico de vendas)
 *
 *  Como rodar:  node server.js   (ou  npm start)
 * ============================================================
 */

const http = require("http");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");

const PORT = 3000;

const DATA_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(__dirname, "public");

const DADOS = path.join(DATA_DIR, "dados.txt");
const VENDAS = path.join(DATA_DIR, "vendas.txt");

const PERCENTUAL_COMISSAO = 0.05; // mesmo valor do Sistema.c

function num(v, fallback = 0) {
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : fallback;
}

/* ─────────────────────────────────────────────
   LEITURA DOS ARQUIVOS (mesmo formato do C)
   ───────────────────────────────────────────── */
function lerDados() {
  const produtos = [];
  const usuarios = [];
  if (!fs.existsSync(DADOS)) return { produtos, usuarios };

  const linhas = fs.readFileSync(DADOS, "utf8").split(/\r?\n/);
  let secao = "";

  for (const raw of linhas) {
    const linha = raw.replace(/\r$/, "");
    if (linha === "PRODUTOS") { secao = "PRODUTOS"; continue; }
    if (linha === "USUARIOS") { secao = "USUARIOS"; continue; }
    if (linha.trim() === "") continue;

    if (secao === "PRODUTOS") {
      const p = linha.split(";");
      if (p.length >= 6 && p[0].trim() !== "" && Number.isFinite(Number(p[0]))) {
        produtos.push({
          id: parseInt(p[0], 10),
          nome: p[1],
          preco: num(p[2]),
          custo: num(p[3]),
          estoque: parseInt(p[4], 10) || 0,
          validade: p[5],
        });
      }
    } else if (secao === "USUARIOS") {
      const u = linha.split(";");
      if (u.length >= 3 && u[0].trim() !== "") {
        usuarios.push({ usuario: u[0], senha: u[1], cargo: u[2] });
      }
    }
  }
  return { produtos, usuarios };
}

function lerVendas() {
  const vendas = [];
  if (!fs.existsSync(VENDAS)) return vendas;
  const linhas = fs.readFileSync(VENDAS, "utf8").split(/\r?\n/);
  for (const raw of linhas) {
    const linha = raw.replace(/\r$/, "").trim();
    if (linha === "") continue;
    const v = linha.split(";");
    if (v.length >= 6) {
      vendas.push({
        vendaId: parseInt(v[0], 10) || 0,
        produtoId: parseInt(v[1], 10) || 0,
        funcionarioId: parseInt(v[2], 10),
        quantidade: parseInt(v[3], 10) || 0,
        total: num(v[4]),
        data: v[5],
      });
    }
  }
  return vendas;
}

/* ─────────────────────────────────────────────
   METRICAS DERIVADAS (so calculo, nada e gravado)
   ───────────────────────────────────────────── */
function montarEstado() {
  const { produtos, usuarios } = lerDados();
  const vendas = lerVendas();

  const faturamento = vendas.reduce((s, v) => s + v.total, 0);

  const mapaProd = new Map(produtos.map((p) => [p.id, p]));
  let lucro = 0;
  for (const v of vendas) {
    const p = mapaProd.get(v.produtoId);
    if (p) lucro += v.total - p.custo * v.quantidade;
  }

  const agg = new Map();
  for (const v of vendas) {
    agg.set(v.produtoId, (agg.get(v.produtoId) || 0) + v.quantidade);
  }
  const maisVendidos = [...agg.entries()]
    .map(([id, qtd]) => ({ id, nome: mapaProd.get(id)?.nome || `#${id}`, qtd }))
    .sort((a, b) => b.qtd - a.qtd);

  const desempenho = usuarios.map((u, idx) => {
    const totalVendido = vendas
      .filter((v) => v.funcionarioId === idx)
      .reduce((s, v) => s + v.total, 0);
    return {
      usuario: u.usuario,
      cargo: u.cargo,
      totalVendido,
      comissao: totalVendido * PERCENTUAL_COMISSAO,
    };
  });

  return {
    produtos,
    usuarios: usuarios.map((u, idx) => ({ index: idx, usuario: u.usuario, cargo: u.cargo })),
    vendas,
    metricas: {
      faturamento,
      lucro,
      totalVendas: vendas.length,
      totalProdutos: produtos.length,
      estoqueBaixo: produtos.filter((p) => p.estoque < 5).length,
      percentualComissao: PERCENTUAL_COMISSAO,
    },
    maisVendidos,
    desempenho,
  };
}

function login(body) {
  const { usuarios } = lerDados();
  const u = String(body.usuario || "").trim();
  const s = String(body.senha || "");
  const idx = usuarios.findIndex((x) => x.usuario === u && x.senha === s);
  if (idx === -1) return { ok: false, erro: "Usuario ou senha invalidos" };
  return { ok: true, index: idx, usuario: usuarios[idx].usuario, cargo: usuarios[idx].cargo };
}

/* ─────────────────────────────────────────────
   HTTP (apenas GET de leitura + login)
   ───────────────────────────────────────────── */
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function enviarJSON(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
}

function servirEstatico(res, urlPath) {
  let rel = urlPath === "/" ? "/index.html" : urlPath;
  const filePath = path.join(PUBLIC_DIR, path.normalize(rel).replace(/^(\.\.[/\\])+/, ""));
  if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end("Forbidden"); }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Nao encontrado"); }
    res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
    res.end(data);
  });
}

function lerBody(req) {
  return new Promise((resolve) => {
    let dados = "";
    req.on("data", (c) => (dados += c));
    req.on("end", () => { try { resolve(dados ? JSON.parse(dados) : {}); } catch { resolve({}); } });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const p = url.pathname;
  try {
    if (p === "/api/state" && req.method === "GET") return enviarJSON(res, 200, montarEstado());
    if (p === "/api/login" && req.method === "POST") return enviarJSON(res, 200, login(await lerBody(req)));
    if (p.startsWith("/api/")) return enviarJSON(res, 404, { ok: false, erro: "Painel somente leitura" });
    servirEstatico(res, p);
  } catch (e) {
    enviarJSON(res, 500, { ok: false, erro: e.message });
  }
});

server.listen(PORT, () => {
  const endereco = `http://localhost:${PORT}`;
  console.log("\n  ====================================");
  console.log("   PAINEL DA LOJA (somente leitura)");
  console.log("   " + endereco);
  console.log("   Lendo: " + DADOS);
  console.log("  ====================================\n");
  if (process.platform === "win32") exec(`start "" "${endereco}"`);
});
