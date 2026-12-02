/* Tela Hoje (abre por padrão) e busca no app inteiro. */
module.exports = async (t, { boot, ymd }) => {
  const h = await boot();
  const { w, $, q, qa, click, input, ST, FIN, tab } = h;
  const hoje = ymd(new Date());
  const ontem = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return ymd(d); })();
  const cards = () => $("hojeCards").textContent;

  await t.ok("Hoje vazio: data por extenso e agenda e lembretes vazios", () =>
    /\d+ de [a-zç]+/.test($("hojeData").textContent) && /Nada na agenda hoje/.test(cards()) && /Nenhum lembrete para hoje/.test(cards()) && !/Hora do backup/.test(cards()));
  await t.ok("sem conta nem cartão, não mostra bloco financeiro", () => !/A pagar em 7 dias/.test(cards()));

  // agenda: evento de hoje
  tab("agenda");
  click($("agenda-fab")); $("evTitle").value = "Dentista"; $("evDate").value = hoje; $("evCat").value = ST().categories[0].id; click($("evSave"));
  // lembretes: um de hoje, um atrasado, um concluído
  tab("lembretes");
  const addLem = v => { $("lem-name").value = v; click($("lem-add")); };
  addLem("Ligar para o banco"); addLem("Renovar CNH"); addLem("Já feito");
  const L = ST().lembretes;
  // ajusta datas direto no armazenamento e recarrega o estado pelo app (o lembrete atrasado foi criado hoje)
  click(q(`li.lem[data-lem="${L.find(l => l.title === "Renovar CNH").id}"] .lem-title`)); $("lemDate").value = ontem; click($("lemSave"));
  click(q(`li.lem[data-lem="${L.find(l => l.title === "Já feito").id}"] .lem-check`));
  // compras
  tab("compras"); h.addMercado("Leite"); h.addMercado("Pão");
  // financeiro: despesa prevista amanhã e recorrente
  h.novaConta("Banco", "1000");
  h.novoLancamento({ valor: 80, desc: "Conta de luz", status: "prevista", data: hoje });
  tab("hoje");

  await t.ok("hero: dia da semana e data em linhas separadas", () => /^(Segunda|Terça|Quarta|Quinta|Sexta)-feira$|^(Sábado|Domingo)$/.test($("hojeSem").textContent) && /^\d{1,2} de [a-zç]+$/.test($("hojeData").textContent));
  await t.ok("sol: nascer e pôr em São Paulo batem com o almanaque (21/dez 05:17 e 18:52, 21/jun 06:47 e 17:28)", () => {
    const [lat, lon] = w.coordFuso("America/Sao_Paulo", -3), perto = (a, b) => Math.abs(a - b) <= 4 / 60;
    const dez = w.solDoDia(new Date(2026, 11, 21), lat, lon, -3), jun = w.solDoDia(new Date(2026, 5, 21), lat, lon, -3);
    return perto(dez.nascer, 5 + 17 / 60) && perto(dez.por, 18 + 52 / 60) && perto(jun.nascer, 6 + 47 / 60) && perto(jun.por, 17 + 28 / 60);
  });
  await t.ok("crepúsculos: em São Paulo em 21/dez, civil 04:51 e 19:17, náutico 04:21 e 19:48, astronômico 03:49 e 20:20 (tolerância 4 min)", () => {
    const [lat, lon] = w.coordFuso("America/Sao_Paulo", -3), s = w.solDoDia(new Date(2026, 11, 21), lat, lon, -3);
    const perto = (a, hh, mm) => Math.abs(a - (hh + mm / 60)) <= 4 / 60;
    return perto(s.civil[0], 4, 51) && perto(s.civil[1], 19, 17) && perto(s.nautico[0], 4, 21) && perto(s.nautico[1], 19, 48) && perto(s.astronomico[0], 3, 49) && perto(s.astronomico[1], 20, 20);
  });
  await t.ok("crepúsculos: seis pontinhos abaixo do horizonte e um marco no nascer e outro no pôr", () => {
    const hz = +q("#hojeOrbita .horizonte").getAttribute("y1"), crep = qa("#hojeOrbita circle.crep"), marcos = qa("#hojeOrbita circle.marco");
    return crep.length === 6 && crep.every(c => +c.getAttribute("cy") > hz) && marcos.length === 2 && marcos.every(c => +c.getAttribute("cy") === hz);
  });
  await t.ok("sol: fuso fora da tabela usa o meridiano do fuso e o equador", () => { const c = w.coordFuso("Europe/Lisbon", 0); return c[0] === 0 && c[1] === 0; });
  await t.ok("caminho do sol: horizonte, faixa de luz, nascer e pôr escritos, um ponto por compromisso com hora", () => {
    const comHora = w.eventsOnDate(hoje).filter(e => !e.allDay && e.start).length;
    const txt = $("hojeOrbita").textContent;
    return !!q("#hojeOrbita .horizonte") && !!q("#hojeOrbita .luz") && /nascer \d\d:\d\d/.test(txt) && /pôr \d\d:\d\d/.test(txt)
      && qa("#hojeOrbita circle.ev").length === comHora && comHora >= 1
      && /^Agora são \d\d:\d\d, o sol está (acima|abaixo) do horizonte\. Nascer do sol às \d\d:\d\d e pôr às \d\d:\d\d\. 1 compromisso com hora hoje/.test($("hojeOrbita").getAttribute("aria-label"));
  });
  await t.ok("caminho do sol: ao meio-dia o sol fica acima do horizonte com halo; às 2h, abaixo e sem halo", () => {
    const desenha = (hh, mm) => { const d = new Date(); d.setHours(hh, mm, 0, 0); w.desenhaOrbita(d); };
    const hz = () => +q("#hojeOrbita .horizonte").getAttribute("y1"), sol = () => q("#hojeOrbita .sol");
    desenha(12, 0); const meioDia = +sol().getAttribute("cy") < hz() && sol().classList.contains("dia") && !!q("#hojeOrbita .halo") && !$("hojeOrbita").classList.contains("e-noite");
    desenha(2, 0); const madrugada = +sol().getAttribute("cy") > hz() && sol().classList.contains("lua") && !q("#hojeOrbita .halo") && $("hojeOrbita").classList.contains("e-noite");
    w.desenhaOrbita(new Date());
    return meioDia && madrugada;
  });
  await t.ok("caminho do sol: a posição na horizontal é o relógio (6h a um quarto, 18h a três quartos)", () => {
    const x = (hh) => { const d = new Date(); d.setHours(hh, 0, 0, 0); w.desenhaOrbita(d); return +q("#hojeOrbita .sol").getAttribute("cx"); };
    const ok = x(6) === 85 && x(18) === 235 && x(0) === 10;
    w.desenhaOrbita(new Date());
    return ok;
  });
  await t.ok("fase do dia em São Paulo em 21/dez: 04:00 noite, 05:30 amanhecer, 12:00 dia, 18:30 entardecer, 19:30 noite", () => {
    const [lat, lon] = w.coordFuso("America/Sao_Paulo", -3), s = w.solDoDia(new Date(2026, 11, 21), lat, lon, -3), f = h => w.faseDoDia(h, s);
    return f(4) === "noite" && f(5.5) === "amanhecer" && f(12) === "dia" && f(18.5) === "entardecer" && f(19.5) === "noite" && f(23) === "noite";
  });
  await t.ok("fase do dia: sol que não se põe é dia, sol que não nasce é noite", () => w.faseDoDia(3, { horasDeLuz: 24, nascer: 0, por: 24, civil: null }) === "dia" && w.faseDoDia(12, { horasDeLuz: 0, nascer: 12, por: 12, civil: null }) === "noite");
  await t.ok("o app marca a fase no <html> e guarda a última no orbita.meta (o script do <head> usa antes da primeira pintura)", () => {
    const fase = w.aplicaFase(new Date());
    return ["amanhecer", "dia", "entardecer", "noite"].includes(fase) && w.document.documentElement.dataset.fase === fase && JSON.parse(w.localStorage.getItem("orbita.meta")).fase === fase;
  });
  await t.ok("mini caminho do sol no cabeçalho: mesmo desenho, com degradês de id próprio (sem id repetido)", () => {
    w.desenhaOrbita(new Date());
    return !!q("#miniOrbita .horizonte") && !!q("#miniOrbita #orbCeuM") && !q("#miniOrbita #orbCeu") && qa("#orbCeu").length === 1;
  });
  await t.ok("agenda mostra o evento de hoje", () => /Dentista/.test(cards()) && !/Nada na agenda hoje/.test(cards()));
  await t.ok("lembretes: hoje e atrasado aparecem, concluído não", () => /Ligar para o banco/.test(cards()) && /Renovar CNH/.test(cards()) && /atrasado/.test(cards()) && !/Já feito/.test(cards()));
  await t.ok("atrasado vem antes do de hoje", () => cards().indexOf("Renovar CNH") < cards().indexOf("Ligar para o banco"));
  await t.ok("a pagar em 7 dias lista a despesa prevista", () => /A pagar em 7 dias/.test(cards()) && /Conta de luz/.test(cards()) && /80,00/.test(cards()));
  await t.ok("compras mostra a contagem do mercado", () => /2 itens no mercado/.test(cards()));
  await t.ok("concluir lembrete pelo Hoje e Desfazer", () => {
    const id = ST().lembretes.find(l => l.title === "Ligar para o banco").id;
    click(q(`#hojeCards [data-k="lemok"][data-id="${id}"]`));
    const feito = ST().lembretes.find(l => l.id === id).done === true && !/Ligar para o banco/.test(cards());
    click(q("#toast .toast-act"), "Desfazer");
    return feito && ST().lembretes.find(l => l.id === id).done === false && /Ligar para o banco/.test(cards());
  });
  await t.ok("tocar no evento abre o compromisso", () => { click(q('#hojeCards [data-k="evento"]')); const ok = h.shown("eventScrim") && $("evTitle").value === "Dentista"; click(q("#eventScrim .sheet-x")); return ok; });
  await t.ok("abrir leva para a aba certa", () => { click(q('#hojeCards [data-k="ir"][data-id="lembretes"]')); const ok = $("view-lembretes").classList.contains("show"); tab("hoje"); return ok; });

  // busca
  tab("notas"); $("n-title").value = "Receita de pão"; $("n-body").value = "farinha, fermento"; click($("n-add"));
  tab("hoje");
  const buscar = v => { $("busca").value = v; input($("busca")); return $("buscaRes").textContent; };
  await t.ok("busca: 1 letra não busca, mostra o Hoje", () => { buscar("p"); return $("buscaRes").hidden && !$("hojeCards").hidden; });
  await t.ok("busca sem acento acha nota, compra e lançamento", () => { const r = buscar("pao"); return /Notas/.test(r) && /Receita de pão/.test(r) && /Compras/.test(r) && /Pão/.test(r) && $("hojeCards").hidden; });
  await t.ok("busca acha lançamento com valor", () => { const r = buscar("LUZ"); return /Lançamentos/.test(r) && /Conta de luz/.test(r) && /80,00/.test(r); });
  await t.ok("busca acha conta, evento e lembrete", () => /Banco/.test(buscar("banco")) && /Ligar para o banco/.test(buscar("banco")) && /Dentista/.test(buscar("dent")));
  await t.ok("busca sem resultado avisa", () => /Nada encontrado/.test(buscar("xyzw")));
  await t.ok("tocar num resultado abre o item", () => { buscar("receita"); click(q('#buscaRes [data-k="nota"]')); const ok = h.shown("noteScrim") && $("noteETitle").value === "Receita de pão"; click(q("#noteScrim .sheet-x")); return ok; });
  await t.ok("limpar a busca volta ao Hoje", () => { buscar(""); return $("buscaRes").hidden && !$("hojeCards").hidden; });
  await t.ok("sem erro de script", () => h.scriptErrors().length === 0);
};
