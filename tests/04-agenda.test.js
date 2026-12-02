/* Agenda: criar compromisso, destaque por evento, repetição, concluir, visões semana/dia, excluir. */
module.exports = async (t, { boot, thisMonth }) => {
  const h = await boot();
  const { w, $, q, qa, click, change, ST, tab } = h;
  tab("agenda");

  const dia10 = thisMonth(10), dia3 = thisMonth(3), dia17 = thisMonth(17);
  const cell = ds => q(`.cal-cell[data-date="${ds}"]`);
  const cats = () => ST().categories;

  function novoEvento({ titulo, data, catIdx = 0, destacar = false, repetir = "none" }) {
    click($("agenda-fab"));
    $("evTitle").value = titulo; $("evDate").value = data;
    $("evCat").value = cats()[catIdx].id;
    $("evRepeat").value = repetir;
    $("evHighlight").checked = destacar;
    click($("evSave"));
  }

  await t.ok("FAB abre o sheet de compromisso", () => { click($("agenda-fab")); const ok = h.shown("eventScrim"); click(q("#eventScrim .sheet-x")); return ok; });
  await t.ok("compromisso novo já vem com o alerta 1 em \"No horário\" e os outros dois vazios", () => { click($("agenda-fab")); const ok = $("evAlert1").value === "at" && $("evAlert2").value === "none" && $("evAlert3").value === "none"; click(q("#eventScrim .sheet-x")); return ok; });

  novoEvento({ titulo: "Reunião", data: dia10, catIdx: 0, destacar: true });
  const ev = () => ST().events.find(e => e.title === "Reunião");
  await t.ok("salva o compromisso", () => ev() && ev().date === dia10 && ev().highlight === true);
  await t.ok("dia destacado com a cor da categoria (no tom que dá contraste com o número branco)", () => {
    const c = cell(dia10), estilo = c.querySelector(".dnum").getAttribute("style"), cor = w.catColor(ev().categoryId), tom = w.corFundoTexto(cor);
    return c.classList.contains("important") && estilo.includes(tom) && (tom === cor || !estilo.includes(cor));
  });
  await t.ok("dois destaques de cores diferentes viram pizza", () => {
    novoEvento({ titulo: "Prova", data: dia10, catIdx: 2, destacar: true });
    return cell(dia10).querySelector(".dnum").getAttribute("style").includes("conic-gradient");
  });
  await t.ok("compromisso sem destaque não pinta o dia", () => {
    novoEvento({ titulo: "Café", data: thisMonth(20), catIdx: 0, destacar: false });
    return !cell(thisMonth(20)).classList.contains("important") && cell(thisMonth(20)).querySelector(".cal-dot");
  });
  await t.ok("repetição semanal aparece 7 dias depois", () => {
    novoEvento({ titulo: "Academia", data: dia3, repetir: "weekly" });
    return !!cell(dia10).querySelector(".cal-dot") && !!cell(dia17).querySelector(".cal-dot");
  });

  await t.ok("tocar no dia lista os compromissos", () => {
    click(cell(dia10), "célula dia 10");
    const txt = $("day-events").textContent;
    return txt.includes("Reunião") && txt.includes("Prova") && txt.includes("Academia");
  });
  await t.ok("concluir direto na lista", () => {
    click(q(`#day-events .ev-card[data-ev="${ev().id}"] [data-act="evtoggle"]`), "check reunião");
    return ev().done === true;
  });
  await t.ok("tocar no card abre a edição", () => {
    click(q(`#day-events .ev-card[data-ev="${ev().id}"] .ev-title`));
    return h.shown("eventScrim") && $("evTitle").value === "Reunião";
  });
  await t.ok("excluir pela edição", () => { click($("evDelete")); return !ev(); });

  await t.ok("visão Semana mostra 7 colunas", () => {
    click(q('#cal-views .seg[data-calview="week"]'));
    return $("cal-time-view").style.display === "" && $("cal-month-view").style.display === "none" && qa("#tg-grid .tg-col").length === 7;
  });
  await t.ok("visão Dia mostra 1 coluna", () => { click(q('#cal-views .seg[data-calview="day"]')); return qa("#tg-grid .tg-col").length === 1; });
  await t.ok("volta pra visão Mês", () => { click(q('#cal-views .seg[data-calview="month"]')); return qa(".cal-cell").length === 42; });
  await t.ok("hora em formato 24h (sem AM/PM)", () => {
    click($("agenda-fab"));
    const opts = qa("#evStartTp select option").map(o => o.textContent);
    click(q("#eventScrim .sheet-x"));
    return opts.includes("23") && !opts.some(o => /AM|PM/i.test(o));
  });

  await t.ok("compromisso salvo sem alerta continua sem alerta ao reabrir", () => {
    click($("agenda-fab")); $("evTitle").value = "Sem aviso"; $("evDate").value = dia3; $("evCat").value = cats()[0].id; $("evAlert1").value = "none"; click($("evSave"));
    const e = ST().events.find(x => x.title === "Sem aviso");
    w.openEventSheet(e); const ok = $("evAlert1").value === "none"; click(q("#eventScrim .sheet-x"));
    return e && e.alerts[0] === "none" && ok;
  });
};
