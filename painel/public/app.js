/* =========================================================
   PAINEL DA LOJA — SPA somente leitura (vanilla JS)
   O sistema de verdade e o programa em C. Aqui so visualizamos.
   ========================================================= */

const API = {
  state: () => fetch("/api/state").then((r) => r.json()),
  login: (b) =>
    fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(b),
    }).then((r) => r.json()),
};

/* ---------- estado global ---------- */
let USER = null;
let DATA = null;
let VIEW = "dashboard";
let LAST_SNAPSHOT = "";

const NAV = [
  { id: "dashboard",  label: "Dashboard",      ico: "📊", roles: ["ADMIN"] },
  { id: "produtos",   label: "Produtos",        ico: "📦", roles: ["ADMIN"] },
  { id: "caixa",      label: "Caixa",           ico: "💰", roles: ["ADMIN", "FUNC"] },
  { id: "relatorios", label: "Relatórios",      ico: "📈", roles: ["ADMIN"] },
  { id: "desempenho", label: "Meu Desempenho",  ico: "🎯", roles: ["FUNC"] },
  { id: "usuarios",   label: "Usuários",        ico: "👤", roles: ["ADMIN"] },
];

/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const fmt = (n) => brl.format(Number(n) || 0);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function nomeProduto(id) {
  const p = DATA?.produtos.find((x) => x.id === id);
  return p ? p.nome : `#${id}`;
}
function nomeFuncionario(idx) {
  const u = DATA?.usuarios.find((x) => x.index === idx);
  return u ? u.usuario : "—";
}
function statusValidade(v) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(v).trim());
  if (!m) return { tipo: "invalida" };
  const data = new Date(+m[3], +m[2] - 1, +m[1]);
  if (isNaN(data)) return { tipo: "invalida" };
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const dias = Math.round((data - hoje) / 86400000);
  if (dias < 0) return { tipo: "vencido", dias };
  if (dias <= 7) return { tipo: "vencendo", dias };
  return { tipo: "ok", dias };
}
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "toast ok";
  setTimeout(() => (t.className = "toast hidden"), 2400);
}

/* ---------- LOGIN ---------- */
$("#loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const r = await API.login({ usuario: $("#loginUser").value.trim(), senha: $("#loginPass").value });
  if (!r.ok) { $("#loginErro").textContent = r.erro || "Falha no login"; return; }
  USER = r;
  DATA = await API.state();
  LAST_SNAPSHOT = JSON.stringify(DATA);
  $("#login").classList.add("hidden");
  $("#app").classList.remove("hidden");
  iniciarApp();
});

function iniciarApp() {
  const isAdmin = USER.cargo === "ADMIN";
  $("#userNome").textContent = USER.usuario;
  $("#userAvatar").textContent = USER.usuario.charAt(0);
  $("#userCargo").textContent = USER.cargo;
  $("#userCargo").className = "badge " + (isAdmin ? "admin" : "func");

  const itens = NAV.filter((n) => n.roles.includes(USER.cargo));
  $("#nav").innerHTML = itens
    .map((n) => `<button class="nav-item" data-view="${n.id}"><span class="ico">${n.ico}</span>${n.label}</button>`)
    .join("");
  $("#nav").querySelectorAll(".nav-item").forEach((b) =>
    b.addEventListener("click", () => { irPara(b.dataset.view); fecharSidebar(); })
  );

  VIEW = isAdmin ? "dashboard" : "desempenho";
  irPara(VIEW);
  iniciarAutoRefresh();
}

function irPara(view) {
  VIEW = view;
  $("#nav").querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
  render();
}

/* ---------- atualizacao automatica ---------- */
function iniciarAutoRefresh() {
  setInterval(async () => {
    try {
      const novo = await API.state();
      const snap = JSON.stringify(novo);
      if (snap === LAST_SNAPSHOT) return;       // nada mudou
      LAST_SNAPSHOT = snap;
      DATA = novo;
      const ativo = document.activeElement;
      if (ativo && ativo.tagName === "INPUT") return; // nao atrapalha a digitacao
      render();
      toast("Dados atualizados (mudança feita no sistema em C)");
    } catch { /* servidor parou: ignora */ }
  }, 5000);
}

/* ---------- topbar / sidebar ---------- */
$("#logout").addEventListener("click", () => location.reload());
$("#refresh").addEventListener("click", async () => {
  DATA = await API.state();
  LAST_SNAPSHOT = JSON.stringify(DATA);
  render();
  toast("Atualizado");
});
$("#menuToggle").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
function fecharSidebar() { $("#sidebar").classList.remove("open"); }

const TITULOS = {
  dashboard: "Dashboard", produtos: "Produtos", caixa: "Caixa",
  relatorios: "Relatórios", desempenho: "Meu Desempenho", usuarios: "Usuários",
};

/* ---------- RENDER ---------- */
function render() {
  $("#viewTitulo").textContent = TITULOS[VIEW] || "";
  const v = $("#view");
  if (VIEW === "dashboard") v.innerHTML = viewDashboard();
  else if (VIEW === "produtos") { v.innerHTML = viewProdutos(); bindProdutos(); }
  else if (VIEW === "caixa") v.innerHTML = viewCaixa();
  else if (VIEW === "relatorios") v.innerHTML = viewRelatorios();
  else if (VIEW === "desempenho") v.innerHTML = viewDesempenho();
  else if (VIEW === "usuarios") v.innerHTML = viewUsuarios();
}

/* ===================== DASHBOARD ===================== */
function viewDashboard() {
  const m = DATA.metricas;
  const alertasBaixo = DATA.produtos.filter((p) => p.estoque < 5);
  const alertasVal = DATA.produtos.filter((p) => ["vencido", "vencendo"].includes(statusValidade(p.validade).tipo));
  const ultimas = [...DATA.vendas].slice(-8).reverse();

  return `
    <div class="info-banner">🔒 Painel de visualização. Cadastros e vendas são feitos no programa em C — aqui os dados aparecem automaticamente.</div>
    <div class="kpi-grid">
      ${kpi("💵 Faturamento", fmt(m.faturamento), "green")}
      ${kpi("📈 Lucro estimado", fmt(m.lucro), m.lucro >= 0 ? "green" : "red")}
      ${kpi("🧾 Vendas", m.totalVendas)}
      ${kpi("📦 Produtos", m.totalProdutos)}
      ${kpi("⚠️ Estoque baixo", m.estoqueBaixo, m.estoqueBaixo ? "amber" : "")}
    </div>

    <div class="grid-2" style="margin-top:24px">
      <div class="card">
        <div class="section-title" style="margin:0 0 12px">Últimas vendas</div>
        ${ultimas.length ? tabela(
          ["Data", "Produto", "Func.", "Qtd", "Total"],
          ultimas.map((v) => [esc(v.data), esc(nomeProduto(v.produtoId)), esc(nomeFuncionario(v.funcionarioId)),
            { num: v.quantidade }, { num: fmt(v.total) }])
        ) : `<div class="empty">Nenhuma venda registrada ainda.</div>`}
      </div>
      <div class="card">
        <div class="section-title" style="margin:0 0 12px">Alertas</div>
        ${alertasBaixo.length || alertasVal.length ? `
          ${alertasBaixo.map((p) => `<div class="alerta-row"><span class="badge danger">Estoque ${p.estoque}</span> ${esc(p.nome)}</div>`).join("")}
          ${alertasVal.map((p) => { const s = statusValidade(p.validade);
            return `<div class="alerta-row"><span class="badge ${s.tipo === "vencido" ? "danger" : "warn"}">${s.tipo === "vencido" ? "Vencido" : "Vence em " + s.dias + "d"}</span> ${esc(p.nome)}</div>`; }).join("")}
        ` : `<div class="empty">Tudo certo! Sem alertas. ✅</div>`}
      </div>
    </div>`;
}
function kpi(label, value, cor = "") {
  return `<div class="card kpi"><div class="kpi-label">${label}</div><div class="kpi-value ${cor}">${value}</div></div>`;
}

/* ===================== PRODUTOS (leitura) ===================== */
function viewProdutos() {
  return `
    <div class="toolbar">
      <input id="buscaProd" class="input search" placeholder="🔎 Buscar por nome ou ID..." />
    </div>
    <div id="tabelaProd"></div>`;
}
function renderTabelaProd(filtro = "") {
  const f = filtro.toLowerCase();
  const lista = DATA.produtos.filter((p) => p.nome.toLowerCase().includes(f) || String(p.id).includes(f));
  $("#tabelaProd").innerHTML = lista.length
    ? tabela(
        ["ID", "Nome", "Preço", "Custo", "Estoque", "Validade"],
        lista.map((p) => {
          const s = statusValidade(p.validade);
          const val = s.tipo === "vencido" ? `<span class="badge danger">${esc(p.validade)}</span>`
            : s.tipo === "vencendo" ? `<span class="badge warn">${esc(p.validade)}</span>` : esc(p.validade);
          const est = p.estoque < 5 ? `<span class="badge danger">${p.estoque}</span>` : p.estoque;
          return [p.id, esc(p.nome), { num: fmt(p.preco) }, { num: fmt(p.custo) }, { num: est }, val];
        })
      )
    : `<div class="empty">Nenhum produto encontrado.</div>`;
}
function bindProdutos() {
  renderTabelaProd();
  $("#buscaProd").addEventListener("input", (e) => renderTabelaProd(e.target.value));
}

/* ===================== CAIXA (leitura) ===================== */
function viewCaixa() {
  const total = DATA.vendas.reduce((s, v) => s + v.total, 0);
  const linhas = [...DATA.vendas].reverse();
  return `
    <div class="kpi-grid" style="margin-bottom:22px">
      ${kpi("💰 Total em caixa", fmt(total), "green")}
      ${kpi("🧾 Movimentações", DATA.vendas.length)}
    </div>
    ${linhas.length ? tabela(
      ["Data", "Tipo", "Produto", "Func.", "Qtd", "Valor"],
      linhas.map((v) => [esc(v.data), `<span class="badge func">VENDA</span>`, esc(nomeProduto(v.produtoId)),
        esc(nomeFuncionario(v.funcionarioId)), { num: v.quantidade }, { num: fmt(v.total) }])
    ) : `<div class="empty">Nenhuma movimentação no caixa.</div>`}`;
}

/* ===================== RELATÓRIOS (admin) ===================== */
function viewRelatorios() {
  const m = DATA.metricas;
  const mv = DATA.maisVendidos;
  const maxQtd = mv.reduce((mx, x) => Math.max(mx, x.qtd), 0) || 1;
  return `
    <div class="kpi-grid">
      ${kpi("💵 Faturamento", fmt(m.faturamento), "green")}
      ${kpi("📈 Lucro estimado", fmt(m.lucro), m.lucro >= 0 ? "green" : "red")}
      ${kpi("🧾 Total de vendas", m.totalVendas)}
      ${kpi("% Comissão", (m.percentualComissao * 100).toFixed(0) + "%")}
    </div>

    <div class="section-title">🏆 Produtos mais vendidos</div>
    ${mv.length ? `<div class="card">${mv.slice(0, 10).map((x) => `
      <div style="padding:10px 0;border-top:1px solid var(--border)">
        <div style="display:flex;justify-content:space-between"><span>${esc(x.nome)}</span><strong>${x.qtd} un.</strong></div>
        <div class="bar"><span style="width:${(x.qtd / maxQtd) * 100}%"></span></div>
      </div>`).join("")}</div>` : `<div class="empty">Sem vendas registradas.</div>`}

    <div class="section-title">👥 Desempenho por funcionário</div>
    ${tabela(
      ["Funcionário", "Cargo", "Total vendido", "Comissão (5%)"],
      DATA.desempenho.map((d) => [esc(d.usuario),
        `<span class="badge ${d.cargo === "ADMIN" ? "admin" : "func"}">${esc(d.cargo)}</span>`,
        { num: fmt(d.totalVendido) }, { num: fmt(d.comissao) }])
    )}`;
}

/* ===================== MEU DESEMPENHO (func) ===================== */
function viewDesempenho() {
  const d = DATA.desempenho.find((x) => x.usuario === USER.usuario) || { totalVendido: 0, comissao: 0 };
  const minhas = DATA.vendas.filter((v) => v.funcionarioId === USER.index).reverse();
  return `
    <div class="kpi-grid">
      ${kpi("💵 Total vendido", fmt(d.totalVendido), "green")}
      ${kpi("🎯 Comissão (5%)", fmt(d.comissao), "green")}
      ${kpi("🧾 Minhas vendas", minhas.length)}
    </div>
    <div class="section-title">Minhas vendas</div>
    ${minhas.length ? tabela(
      ["Data", "Produto", "Qtd", "Total"],
      minhas.map((v) => [esc(v.data), esc(nomeProduto(v.produtoId)), { num: v.quantidade }, { num: fmt(v.total) }])
    ) : `<div class="empty">Você ainda não registrou vendas.</div>`}`;
}

/* ===================== USUÁRIOS (admin, leitura) ===================== */
function viewUsuarios() {
  return tabela(
    ["#", "Usuário", "Cargo"],
    DATA.usuarios.map((u) => [u.index, esc(u.usuario),
      `<span class="badge ${u.cargo === "ADMIN" ? "admin" : "func"}">${esc(u.cargo)}</span>`])
  );
}

/* ---------- componente de tabela ---------- */
function tabela(cols, linhas) {
  const th = cols.map((c) => `<th class="${/Total|Preço|Custo|Qtd|Comiss|Valor|vendido/.test(c) ? "num" : ""}">${c}</th>`).join("");
  const tr = linhas.map((row) =>
    `<tr>${row.map((cell) => {
      if (cell && typeof cell === "object" && "num" in cell) return `<td class="num">${cell.num}</td>`;
      return `<td>${cell}</td>`;
    }).join("")}</tr>`
  ).join("");
  return `<div class="table-wrap"><table><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
}
