/* O app sobe limpo, navega entre as abas e os elementos transversais existem. */
module.exports = async (t, { boot }) => {
  const h = await boot();
  const { $, q, qa, click, tab } = h;

  await t.ok("boot sem erro de script", () => h.scriptErrors().length === 0);
  await t.ok("abre no Hoje por padrão, com a aba Hoje ativa", () => $("view-hoje").classList.contains("show") && qa(".view.show").length === 1 && q('.tab[data-group="hoje"]').classList.contains("active"));

  const views = { hoje: "view-hoje", agenda: "view-agenda", financeiro: "view-financeiro", notas: "view-notas", lembretes: "view-lembretes" };
  for (const [g, v] of Object.entries(views)) {
    await t.ok("aba " + g + " mostra só a própria tela", () => {
      tab(g);
      return $(v).classList.contains("show") && qa(".view.show").length === 1;
    });
  }
  await t.ok("aba compras abre o Mercado", () => { tab("compras"); return $("view-mercado").classList.contains("show"); });
  await t.ok("FAB da agenda só aparece na Agenda", () => { tab("agenda"); const a = $("agenda-fab").style.display === "flex"; tab("notas"); return a && $("agenda-fab").style.display === "none"; });
  await t.ok("FAB do financeiro só aparece no Financeiro", () => { tab("financeiro"); return $("fin-fab").style.display === "flex"; });

  await t.ok("todo sheet tem botão X", () => {
    const sheets = qa(".scrim").filter(s => s.querySelector(".sheet"));
    return sheets.length >= 10 && sheets.every(s => s.querySelector(".sheet-x"));
  });
  await t.ok("X fecha o sheet", () => {
    tab("compras"); click($("m-sections"));
    const abriu = h.shown("secScrim");
    click(q("#secScrim .sheet-x"));
    return abriu && !h.shown("secScrim");
  });
  await t.ok("tocar fora fecha o sheet", () => {
    click($("m-sections"));
    click($("secScrim"));
    return !h.shown("secScrim");
  });
  await t.ok("botões de teste antigos não existem mais", () => !$("fin-seed") && !$("fin-clear"));
  await t.ok("engrenagem abre Ajustes", () => { click($("open-settings")); return h.shown("setScrim"); });

  /* Acessibilidade estática (a medida real de contraste, toque e zoom fica no npm run auditoria) */
  await t.ok("todo campo tem rótulo (label, aria-label ou title)", () => {
    const sem = qa("input,select,textarea").filter(el => !/^(hidden|file)$/.test(el.type) && !(el.getAttribute("aria-label") || el.getAttribute("title") || (el.id && q(`label[for="${el.id}"]`)) || el.closest("label") || (el.parentElement && el.parentElement.querySelector(":scope > label"))));
    if (sem.length) console.log("        sem rótulo: " + sem.map(e => e.id || e.className).join(", "));
    return sem.length === 0;
  });
  await t.ok("todo botão sem texto tem aria-label", () => qa("button").filter(b => !b.textContent.trim() && !b.getAttribute("aria-label") && !b.getAttribute("title")).length === 0);
  await t.ok("body marca a aba atual (cabeçalho compacto fora do Hoje)", () => { tab("hoje"); const a = h.d.body.dataset.grupo === "hoje"; tab("notas"); const b = h.d.body.dataset.grupo === "notas"; tab("hoje"); return a && b; });
};
