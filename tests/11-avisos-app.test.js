/* Notificações no app: avisos calculados dos alertas, o que vai para o servidor e a seção de Ajustes. */
module.exports = async (t, { boot, ymd }) => {
  const h = await boot();
  const { w, $, q, click, ST, tab } = h;
  const d1 = new Date(); d1.setDate(d1.getDate() + 1); const amanha = ymd(d1);
  const quando = (ds, hh, mm) => { const d = new Date(ds + "T00:00:00"); d.setHours(hh, mm, 0, 0); return d.getTime(); };

  tab("agenda");
  const evento = (titulo, a1, a2, extra) => {
    click($("agenda-fab")); $("evTitle").value = titulo; $("evDate").value = amanha; $("evCat").value = ST().categories[0].id;
    $("evStartH").value = "10"; $("evStartM").value = "00"; $("evEndH").value = "11"; $("evEndM").value = "00";
    $("evAlert1").value = a1; $("evAlert2").value = a2 || "none"; if (extra) extra(); click($("evSave"));
  };
  evento("Dentista", "at", "30m");
  evento("Já foi", "at", "none", () => { $("evDone").checked = true; });
  evento("Diário", "5m", "none", () => { $("evRepeat").value = "daily"; });
  tab("lembretes"); $("lem-name").value = "Pagar conta"; click($("lem-add"));
  const lem = ST().lembretes.find(l => l.title === "Pagar conta");
  click(q(`li.lem[data-lem="${lem.id}"] .lem-title`)); $("lemDate").value = amanha; $("lemAlert1").value = "1h"; $("lemHasTime").checked = false; click($("lemSave"));

  const agora = Date.now(), lista = w.alertasFuturos(agora);
  const de = titulo => lista.filter(a => a.titulo === titulo);
  await t.ok("compromisso com 2 alertas gera 2 avisos no horário certo (10:00 e 9:30)", () => { const a = de("Dentista").map(x => x.quando).sort(); return a.length === 2 && a[0] === quando(amanha, 9, 30) && a[1] === quando(amanha, 10, 0); });
  await t.ok("texto do aviso diz quanto falta e a hora", () => de("Dentista").some(x => x.corpo === "Agora, às 10:00") && de("Dentista").some(x => x.corpo === "30 minutos para começar, às 10:00"));
  await t.ok("compromisso concluído não avisa", () => de("Já foi").length === 0);
  await t.ok("compromisso que repete todo dia avisa em cada dia da janela de 30 dias", () => de("Diário").length >= 29 && de("Diário").length <= 31 && new Set(de("Diário").map(a => a.id)).size === de("Diário").length);
  await t.ok("lembrete sem hora assume meio-dia (alerta de 1 hora antes às 11:00)", () => de("Pagar conta").length === 1 && de("Pagar conta")[0].quando === quando(amanha, 11, 0) && /^Lembrete · /.test(de("Pagar conta")[0].corpo));
  await t.ok("nada do passado e tudo em ordem de horário", () => lista.every(a => a.quando > agora) && lista.every((a, i) => !i || lista[i - 1].quando <= a.quando));

  /* sincronização: só id e horário vão para o servidor */
  const corpos = []; let resposta = { status: 200, j: { ok: true, agendados: 3 } };
  w.fetch = async (url, op) => { corpos.push({ url, corpo: JSON.parse(op.body) }); return { status: resposta.status, json: async () => resposta.j }; };
  w.localStorage.setItem("orbita.meta", JSON.stringify({ avisosUrl: "https://orbita-avisos.exemplo.workers.dev/", avisos: { token: "tk123" } }));
  await w.sincronizarAvisos(true);
  await t.ok("sincronizar manda token, ids e horários para /agenda, sem título nem texto", () => corpos.length === 1 && corpos[0].url === "https://orbita-avisos.exemplo.workers.dev/agenda" && corpos[0].corpo.token === "tk123"
    && corpos[0].corpo.alertas.length === lista.length && corpos[0].corpo.alertas.every(a => Object.keys(a).sort().join() === "id,quando") && !JSON.stringify(corpos[0].corpo).includes("Dentista"));
  await w.sincronizarAvisos();
  await t.ok("sem mudança nos alertas, não manda de novo", () => corpos.length === 1);
  resposta = { status: 401, j: {} };
  await w.sincronizarAvisos(true);
  await t.ok("servidor sem o aparelho (401) desliga o token local", () => !JSON.parse(w.localStorage.getItem("orbita.meta")).avisos);

  /* seção Notificações em Ajustes */
  const status = () => { w.renderAvisos(); return $("avisoStatus").textContent; };
  const visivel = id => $(id).style.display !== "none";
  w.localStorage.setItem("orbita.meta", JSON.stringify({}));
  await t.ok("sem servidor configurado, avisa e esconde os botões", () => /ainda não foi configurado/.test(status()) && !visivel("btnAvisoAtivar"));
  w.localStorage.setItem("orbita.meta", JSON.stringify({ avisosUrl: "https://orbita-avisos.exemplo.workers.dev" }));
  await t.ok("navegador sem push explica que não recebe", () => /não recebe notificações/.test(status()) && !visivel("btnAvisoAtivar"));
  w.PushManager = function () {}; w.Notification = { permission: "default" }; Object.defineProperty(w.navigator, "serviceWorker", { value: { ready: Promise.resolve({}) }, configurable: true });
  await t.ok("com push e sem ativar, oferece Ativar e explica a privacidade", () => /só guarda os horários/.test(status()) && visivel("btnAvisoAtivar") && !visivel("btnAvisoTeste"));
  w.Notification.permission = "denied";
  await t.ok("permissão negada explica onde liberar no iPhone", () => /Ajustes do iPhone > Notificações > órbita/.test(status()) && !visivel("btnAvisoAtivar"));
  w.Notification.permission = "granted";
  w.localStorage.setItem("orbita.meta", JSON.stringify({ avisosUrl: "https://orbita-avisos.exemplo.workers.dev", avisos: { token: "x", agendados: 4 } }));
  await t.ok("ativo mostra quantos avisos estão agendados e oferece Teste e Desativar", () => /Ativas neste aparelho\. 4 avisos agendados/.test(status()) && visivel("btnAvisoTeste") && visivel("btnAvisoDesligar") && !visivel("btnAvisoAtivar"));
  await t.ok("sem erro de script", () => h.scriptErrors().length === 0);
};
