# órbita

App pessoal e offline de organização do André: tela Hoje, agenda, finanças, compras, notas e lembretes. Um único arquivo `index.html` (HTML + CSS + JS inline, sem dependências), dados no localStorage do aparelho, publicado como PWA pelo GitHub Pages a partir da branch `main`. Interface 100% em português brasileiro.

**Este repositório é a única fonte da verdade.** Não edite cópias anexadas em conversas, arquivos antigos ou o que estiver em outra pasta. Se o André mandar um arquivo, compare com o `index.html` daqui antes de usar.

## Regras invioláveis

1. **Nunca use travessão (o caractere U+2014)** em nada: código, textos da interface, CLAUDE.md, README, mensagens de commit e respostas no chat. Use vírgula, parênteses, dois-pontos ou frases separadas. Hífen (-) é normal para matemática, negativos e notação técnica. O `npm test` reprova se achar um.
2. **Dinheiro sempre em centavos inteiros** (R$ 1.300,00 = `130000`). Nunca float. `parseBRL` na entrada, `formatBRL` na exibição, percentuais com `pctBR` (vírgula decimal).
3. **Totais são sempre derivados, nunca guardados.** Saldo, fatura, limite usado, comprometido, disponível, patrimônio e rentabilidade são calculados na hora de desenhar a tela. Só se guardam saldoInicial, valorAplicado, valorAtual e lançamentos (inclusive ajustes).
4. **Arquivo único, sem dependências.** Nada de CDN, biblioteca ou framework no app. Gráficos em SVG escrito à mão. (O `package.json` existe só para os testes.)
5. **Edite por trechos.** Substituições cirúrgicas no `index.html`, nunca reescrever o arquivo inteiro.
6. **Nada vai para a `main` sem `npm test` passando e sem conferir as capturas.** Publicar na `main` é publicar no celular do André.

## Fluxo de trabalho (toda mudança)

1. `npm install` (só na primeira vez da sessão) e `npm test` para confirmar que a base está verde antes de mexer.
2. Localize o trecho com grep (o arquivo tem ~3.000 linhas; não leia inteiro) e edite.
3. Toda funcionalidade nova ou bug corrigido ganha verificação em `tests/` (no arquivo do módulo). Para um teste novo importante, quebre o app de propósito uma vez e confirme que ele falha.
4. `npm test` precisa terminar em "Tudo passou".
5. `npm run screens` gera capturas em `tests/screens-out/390` e `/360` e aponta rolagem horizontal, texto cortado e elementos vazando. Mesmo sem aviso, **olhe as imagens** das telas que você mudou, na largura de 360px. Testes de lógica não pegam layout.
6. Atualize este CLAUDE.md no mesmo commit se a mudança alterar dados, regras, funcionalidades ou pendências, e acrescente uma linha no Registro de mudanças (fim do arquivo).
7. Commit em português, descrevendo o que muda para o André, e push na `main`. O GitHub Pages publica em cerca de 1 minuto.
8. Responda ao André: o que mudou, resultado dos testes, o que conferiu nas capturas, e lembre que basta abrir o app com internet para atualizar. Toda resposta termina com o segmento **"O que depende de você"**: lista de ações com o que ele precisa decidir e o que só ele pode fazer (testar no iPhone, aprovar, escolher entre opções). Se não houver nada, diga isso em uma linha.

Endereço do app: https://abbhub.github.io/ORBITA/

## Memória do projeto

Cada conversa começa do zero e só enxerga este repositório. Este arquivo é a memória do órbita: o que não estiver aqui não existe na próxima conversa.

- **Decisão tomada na conversa vai para cá no mesmo commit.** Escolha de comportamento, algo descartado, preferência de interface: registre na seção certa ou nas pendências. Decisão que ficou só no chat se perde.
- **Pendências têm número fixo.** O André se refere a elas pelo número ("resolve a pendência 4"). Nunca renumere: ao resolver, mova para "Resolvidas" com a data e o mesmo número. Pendência nova usa o "Próximo número livre" e incrementa esse valor. O `00-estatico` reprova número repetido ou contador errado.
- **O Registro de mudanças é o histórico visível.** O clone das sessões é raso (`git clone --depth 1`), então o `git log` local mostra só o último commit. Uma linha por publicação, mais recente primeiro. Para histórico completo: `git fetch --depth=1000 origin main`.
- **Sem cópias fora do repositório.** Nada de memória do órbita em pasta local, documento do Projeto ou arquivo anexado: cópia fica velha e vira segunda fonte da verdade. A instrução do Projeto no claude.ai só aponta para cá.
- **Este arquivo precisa continuar curto.** Ele é lido inteiro em toda conversa. Descreva regras e estado atual, não a história de como se chegou nele (isso é o Registro, uma linha por item).

## Testes

- `npm test` roda `tests/run.js`, que executa todos os `tests/NN-nome.test.js` em ordem. `npm test agenda` roda só os arquivos cujo nome contém "agenda".
- Cada arquivo exporta `async (t, helpers) => { await t.ok("rótulo", () => condição) }`.
- `helpers.boot()` sobe uma instância limpa do app no jsdom (com `url` https, sem isso não existe localStorage) e devolve atalhos: `$`, `q`, `qa`, `click` (lança erro se o elemento não existir), `input`, `change`, `ST()` (estado principal), `FIN()` (financeiro), `shown(id)`, `tab(grupo)`, `finPane(aba)`, `toastText()`, `addMercado`, `novaConta`, `novoLancamento`, `thisMonth(dia)`, `ymd(data)`.
- Funções declaradas com `function` no app ficam em `window` (ex.: `w.catColor`, `w.buildBackupPayload`).
- `00-estatico` não sobe o app: sintaxe do JS e do sw.js, travessão em qualquer arquivo de texto, nenhuma dependência externa, consistência do manifest, do cache do service worker e dos links do head, numeração das pendências deste arquivo.
- `npm run auditoria` mede acessibilidade nas telas reais (390px, dados de `tests/exemplo.js`, os mesmos das capturas), nas 4 fases do dia (`AUDITORIA_FASES=noite` limita): contraste WCAG (4,5:1, ou 3:1 no texto grande, na bolinha "●" e nos dias de outro mês), área de toque (falha abaixo de 24px, aviso abaixo de 44px), campo com fonte abaixo de 16px (o iPhone dá zoom), botão sem nome e campo sem rótulo. O céu do fundo é lido na altura do texto; texto sobre degradê (cartão de crédito, dia destacado) não é medido e sai listado à parte. Precisa terminar com 0 falhas. Rode ao mexer em cor, tamanho de controle ou campo.
- `10-avisos-servidor` roda o Worker aqui com KV e serviço de push falsos (VAPID conferido com WebCrypto); `11-avisos-app` cobre `alertasFuturos`, o que vai para o servidor (nunca título) e a seção de Ajustes.
- `01-boot` reprova campo sem rótulo e botão de ícone sem `aria-label`. `00-estatico` reprova cor da paleta sem versão com 4,5:1 contra texto branco em `CAT_COLORS_TEXTO`.
- `npm run screens` captura com fase fixa (`?fase=dia`; a noite vai para `tests/screens-out/360-noite`) e também reprova controle segmentado (`.segmented`, `.fin-subnav`) com opção escondida em 390px e 360px, e em 320px confere a barra de abas (nada cortado) e as sub-abas do Financeiro (esmaecido na borda, aba tocada visível); capturas em `tests/screens-out/320`.
- `00-estatico` também reprova id repetido no HTML (`$(id)` pegaria o elemento errado sem erro) e só aceita, além do script do app, o script curto `<script data-fase-cedo>` no `<head>`.
- O jsdom não calcula layout (`scrollWidth`, `offsetLeft` valem 0). Para testar lógica que depende de medida, simule com `Object.defineProperty` no elemento, como em `06-financeiro-base`.
- Testes devem funcionar em qualquer data. Use datas do mês corrente (`thisMonth`) e evite depender do dia de hoje.

## Arquitetura e dados

Duas chaves de dados no localStorage, dois estados independentes, mais duas de apoio que não entram no backup:

- `orbita.meta` {ultimoBackup (ISO), backupAdiadoAte (YYYY-MM-DD), avisosUrl (opcional, troca o servidor), avisos {token, assinatura, agendados, ultimaSync}, fase (última fase do dia, lida pelo script do `<head>`)}: `metaLoad()` / `metaSet()`.
- IndexedDB `orbita-avisos` (stores `alertas` e `mostrados`): texto dos avisos dos próximos 30 dias, lido pelo `sw.js` quando chega o push.
- `orbita.antesImport` {em, principal, financeiro}: cópia dos dados gravada antes de cada importação, para "Desfazer importação" em Ajustes. Some sozinha depois de 30 dias.

**`orbita.v1`** (variável `state`; `save()` é chamado dentro de `renderAll()`):
- `sections[]` {id, name, collapsed}: seções do mercado
- `mercado[]` {id, name, qty, sectionId, done} e `varejo[]` {id, name, note, done}
- `recorrentes[]` (de compras) {id, name, every, unit, lastDate}
- `notas[]` {id, title, body, pinned, color, folderId, created, updated} e `folders[]` {id, name}
- `categories[]` (agenda) {id, name, color, hidden}
- `events[]` {id, title, categoryId, date, allDay, start, end, alertBase, repeat, alerts[3], notes, done, highlight}
- `lembretes[]` {id, title, date, time, importance 1-5, alerts[3], notes, done}
- `history{mercado[], varejo[]}`: autocomplete

**`orbita_financeiro`** (variável `finState`; `finLoad()` / `finSave()`; o financeiro chama `renderFinanceiro()`, não `renderAll()`):
- `contas[]` {id, nome, instituicao, tipo, origem, saldoInicial, cor, arquivada, criadoEm}
- `cartoes[]` {id, nome, bandeira, contaPagamentoId, limite, diaFechamento, diaVencimento, cor, arquivado, criadoEm}
- `transacoes[]` {id, tipo: receita|despesa|ajuste, valor, descricao, categoriaId, data, origemTipo: conta|cartao, origemId, status: realizada|prevista, recorrenteId, parcela: {atual, total, grupoId}, fatura: {cartaoId, comp} | null}. `fatura` marca o pagamento de fatura.
- `recorrentes[]` (financeiros) {id, descricao, valor, tipo, categoriaId, origemTipo: conta|cartao (cartão só para despesa), origemId, frequencia: mensal|semanal|anual, diaDoMes, diaDaSemana, ativo, proximaData, criadoEm}
- `categorias[]` {id, nome, cor, icone (emoji), tipo, orcamento (centavos por mês, 0 = sem limite)}: 13 padrão, inclui "Ajuste de saldo"
- `investimentos[]` {id, nome, classe, instituicao, valorAplicado, valorAtual, atualizadoEm, criadoEm}

Migração do financeiro em `finMigra(o)` (chamada pelo `finLoad`): orcamento 0, origemTipo conta, e reconhece pagamentos de fatura antigos pela descrição "Fatura " + nome do cartão na conta de pagamento.

Convenções: ids com `uid()`; datas como texto `YYYY-MM-DD` (`todayStr()`, `dateStrOf()`, `parse()`); `esc()` para escapar HTML; o `load()` migra estados antigos dando valor padrão a campos novos (todo campo novo precisa de migração lá). O backup (`buildBackupPayload`) exporta `{app:"orbita", formato:1, exportadoEm, dados:{principal, financeiro}}`; mudar a forma dos dados exige manter a importação de backups antigos funcionando.

## Notificações (servidor de avisos)

- O padrão web não agenda notificação local; no iPhone só existe web push (app na tela de início, permissão pedida num toque). Por isso há um servidor nosso: `servidor/avisos.js`, um Cloudflare Worker com KV (chave `estado`) e cron a cada minuto. Rotas: `GET /chave` (chave pública VAPID, gerada no próprio Worker na primeira chamada; a privada nunca sai do KV), `POST /registrar` (inscrição de push, só de serviços conhecidos, até 5 aparelhos), `/agenda`, `/teste`, `/desligar` (todas com o token do aparelho). CORS só para abbhub.github.io.
- **Privacidade:** o servidor recebe só `{id, quando}`. O push vai vazio; o `sw.js` lê título e texto no IndexedDB e mostra uma notificação por aviso devido (se não achar nada, mostra uma genérica, porque o iPhone exige notificação a cada push). Toque na notificação abre o app.
- App: `alertasFuturos(agora)` gera os avisos dos próximos 30 dias (compromissos com repetição e lembretes pendentes; lembrete sem hora = 12:00; concluído não avisa); `sincronizarAvisos()` roda 2 s depois de cada `save()`, ao abrir e ao voltar para o app, e só manda de novo se a lista mudou. Endereço do Worker em `AVISOS_URL_PADRAO` (ou `orbita.meta.avisosUrl`). Ajustes > Notificações: ativar, enviar teste, desativar, e explica quando o iPhone não permite (fora da tela de início, permissão negada).
- Publicação: `.github/workflows/avisos.yml` roda no push que mexe em `servidor/`, cria o KV se não existir e publica com `wrangler@4`. Precisa dos secrets `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` no repositório; sem eles o workflow só avisa. Validar localmente com `npx wrangler@4 deploy --dry-run` dentro de `servidor/`.
- Limite conhecido: se o app ficar mais de 30 dias sem abrir, avisos de compromissos que repetem param até a próxima abertura. Risco não testado em aparelho: push sem conteúdo no iPhone; se não chegar, cifrar um conteúdo mínimo (RFC 8291).

## Motor financeiro

- Saldo da conta = saldoInicial + lançamentos realizados (receita soma, despesa subtrai, ajuste soma com sinal).
- Ajuste manual ("o saldo real é X") cria um lançamento `ajuste` com a diferença, sem apagar histórico.
- Comprometido = despesas previstas em conta até o fim do mês + parcelas de cartão cuja fatura vence até o fim do mês + recorrentes de despesa ativos cujo `recVencimento` cai no período (em conta: a próxima data; no cartão: o vencimento da fatura em que a cobrança vai cair). Disponível = saldo total menos comprometido. Investimento não entra no disponível.
- Cartão: `faturaComp(data, diaFechamento)` define a competência (compra depois do fechamento vai para o mês seguinte); `faturaVenc` dá o vencimento (se o dia de vencimento é menor que o de fechamento, vence no mês seguinte; dia limitado ao último do mês). Limite usado = soma das parcelas previstas do cartão.
- Parcelamento: N lançamentos previstos em meses seguidos, valor dividido igual com o resto na parcela 1, mesmo `grupoId`. Excluir uma parcela exclui a compra inteira.
- Pagar fatura: cria UMA despesa realizada na conta de pagamento (data = vencimento, `fatura: {cartaoId, comp}`) e marca as parcelas daquela competência como realizadas. Ela entra no saldo da conta, mas fica fora de `txInMonth`, então não conta nos gastos por categoria (donut, barras, orçamento): as compras do cartão já contaram cada uma na sua categoria, pela data da compra.
- Orçamento: `gastoPorCategoria(ym)` soma as despesas do mês (realizadas e previstas, conta e cartão, sem pagamento de fatura). Até 79% verde, de 80% a 100% laranja, acima de 100% vermelho.
- Recorrente "marcar pago": em conta, lança a transação realizada; no cartão, lança prevista no cartão (entra na fatura do ciclo e só vira realizada quando a fatura é paga). Nos dois casos avança `proximaData`.
- Excluir conta apaga em cascata cartões pagos por ela, recorrentes (da conta e desses cartões) e todos os lançamentos ligados (com confirmação). Excluir cartão apaga as compras, parcelas e recorrentes dele.

## Funcionalidades por módulo

- **Hoje** (primeira aba, abre por padrão): dia da semana, data em Georgia grande e o caminho do sol (`desenhaOrbita`, referências: gráfico do sol do app Tempo do iPhone, Sloww, Solar Arc): x é o relógio de 0h a 24h, linha do horizonte, curva acima dela entre o nascer e o pôr (faixa de luz laranja com brilho) e tracejada abaixo à noite, sol laranja com halo de dia e contorno discreto à noite (a faixa de luz apaga à noite), "nascer HH:MM" e "pôr HH:MM" escritos, marcos laranja no horizonte no nascer e no pôr, pontinhos abaixo do horizonte no começo e fim dos crepúsculos civil, náutico e astronômico (como no app Tempo; `solDoDia` devolve `civil`, `nautico`, `astronomico`), compromissos com hora na cor da categoria, `aria-label` com o resumo; redesenha a cada minuto e vira o dia sozinho. Nascer e pôr vêm de `solDoDia` (fórmula da NOAA) com a coordenada da cidade de referência do fuso do aparelho (`FUSO_COORD`, fusos do Brasil; fora da tabela usa o equador e o meridiano do fuso): sem GPS e sem dado pessoal no código, busca no app inteiro e cartões: aviso de dados (falha ao salvar ou backup atrasado), agenda do dia, lembretes de hoje e atrasados (concluir com Desfazer), "A pagar em 7 dias" (faturas, recorrentes de despesa e despesas previstas em conta, atrasados incluídos), orçamento a partir de 80% e contagem de compras. Tocar num item abre o sheet dele por cima do Hoje; "abrir" leva para a aba. Redesenha em `renderAll`, `renderFinanceiro` e ao voltar para o app (`visibilitychange`).
- **Busca** (no Hoje, a partir de 2 caracteres, sem acento/maiúscula via `mercNorm`): notas, agenda, lembretes, compras (mercado, varejo, recorrentes), lançamentos e financeiro (contas, cartões, recorrentes, investimentos). Até 6 por grupo. `abrirItem(k,id)` abre o item.
- **Compras** (Mercado, Varejo, Recorrentes): seções com arrastar, recolher e autocomplete; seções vazias ou com tudo marcado descem para o fim. Anti-duplicado em toda a lista (sem diferença de acento ou maiúscula): adicionar algo que já existe desmarca o existente e avisa, nunca duplica. Categoria automática offline pelo dicionário `MERC_DICT` (vence a palavra-chave mais longa: "leite condensado" vai para Doces, não Proteína); opção "✨ Automático" no seletor; o que não reconhece vai para "Outros"; cria a seção se não existir (sinônimos em `MERC_ALIASES`). Tocar no item abre a edição (nome, quantidade, seção), sem permitir renomear para um nome que já existe.
- **Notas**: excluir sai na hora e o aviso oferece Desfazer por 6 s (`excluirNota`, volta na mesma posição); composer, fixar, cores pastel, pastas (chips e arrastar), copiar com um toque, listas numeradas automáticas, busca por título e conteúdo sem diferença de acento.
- **Agenda**: visões Mês, Semana e Dia (semana e dia no estilo Google, faixa de dia inteiro fixa, colunas com `minmax(0,1fr)` para não alargar, eventos sobrepostos lado a lado via `layoutColumns`); compromisso novo já vem com o alerta 1 em "No horário" (pedido do André); categorias gerenciáveis; destaque do dia por evento (`ev.highlight`, na cor da categoria; vários destaques viram pizza em conic-gradient); repetição; 3 alertas; seletor de hora 24h próprio (dois selects, passos de 5 min). Sheet do "+" (padrão `.fm`): título grande, categoria em chips (o `<select id="evCat">` escondido guarda o valor), grupo Data/Dia inteiro (chave)/Início/Fim/Repetir, um alerta por padrão e "Adicionar alerta" abre o 2º e o 3º já preenchidos, horário dos alertas só no dia inteiro, Notas, Destacar e Concluído (só ao editar) como chaves; mudar o início leva o fim junto mantendo a duração.
- **Lembretes**: estilo iPhone, importância 1 a 5 com bandeira, data e hora opcionais, 3 alertas (alerta sem hora assume 12:00), concluídos recolhíveis, ordenar por data ou importância só na visualização (arrastar desliga a ordenação).
- **Financeiro**: cabeçalho sempre visível (Disponibilidade real, Saldo total, Comprometido, olho que troca valores por ••••). Sub-abas num controle segmentado (`#fin-nav` dentro de `.fin-subnav-box`) que cabe inteiro a partir de ~345px; mais estreito que isso, rola e `finNavFit` esmaece a borda do lado onde há mais, e tocar numa aba a traz para a tela. Sheet de lançamento do "+" (padrão `.fm`): Despesa/Receita no topo, valor grande (vermelho na despesa, verde na receita; ao sair do campo vira "R$ 1.300,00", o que deixa visível um "1.300" lido como R$ 1,30), descrição, categorias em chips (`#txCat` escondido guarda o valor), "Pagar com" Conta/Cartão (some na receita, que vira "Receber em"), no cartão a fatura em que a compra cai e quanto fica cada parcela, e "Situação" Paga/A pagar (Recebida/A receber) só em conta. Abas: Resumo (contas, orçamento do mês e lançamentos; "Limites" abre o editor de orçamento por categoria), Cartões (visual de cartão, limite, fatura aberta, pagar; lançamento no "+" com origem conta ou cartão e parcelas), Recorrentes (conta ou cartão de crédito, marcar pago, pausar, total mensal de fixos), Gráficos (donuts de despesa e receita por categoria, barras de 6 meses, navegação por mês), Investir (rentabilidade em R$ e %, donut por classe).
- **Proteção dos dados**: `save()` e `finSave()` avisam quando o aparelho recusa gravar (`falhaAoSalvar`, um aviso por sequência de falhas, por cima do aviso da ação, e alerta no Hoje até voltar a gravar). Exportar registra o último backup; o Hoje lembra depois de 14 dias sem backup (`BACKUP_DIAS`, "Lembrar em 3 dias" adia). Importar guarda a cópia de antes e não importa se não conseguir guardá-la; se gravar o importado falhar, regrava os dados atuais. No boot, pede armazenamento persistente (`navigator.storage.persist`) e Ajustes mostra o resultado.
- **Transversal**: aviso (`toast(msg, {label, fn})`, com botão de ação opcional por 6 s), confirmação antes de excluir conta e cartão (`askConfirm`), botão X colocado automaticamente em todo `.scrim > .sheet` (sheets novos ganham X sozinhos), engrenagem na barra de abas abre Ajustes com Exportar e Importar dados.

## Identidade visual

**O dia como cenário** (pendência 7): a paleta acompanha a fase do dia. `faseDoDia(h, sol)` dá amanhecer (do começo do crepúsculo civil até 1h depois do nascer), dia, entardecer (de 1h antes do pôr até o fim do crepúsculo civil) e noite; `aplicaFase()` põe `data-fase` no `<html>` no boot, a cada minuto e ao voltar para o app, troca o `theme-color` e guarda a fase em `orbita.meta` para o script do `<head>` aplicar antes da primeira pintura. `?fase=noite` (ou amanhecer, dia, entardecer) força uma fase: capturas, auditoria e conferência. Cada fase redefine os tokens em `:root[data-fase=...]`; a noite é escura (`color-scheme:dark`). O fundo tem um céu em degradê de `--ceu` até `--bg` nos primeiros 360px, e fora do Hoje o cabeçalho mostra o caminho do sol em miniatura (`#miniOrbita`, mesmo desenho, degradês com id próprio).

Tokens no `:root` (valores sem fase, antes do primeiro cálculo): fundo creme `#fbf5e9` (--bg), superfície branca, verde `#407770` (--green, cor principal), laranja `#fb7e00` (--orange, destaque), vermelho `#c0492f`, tinta `#243029`, cinza secundário `#5f6d63` (--ink-soft). Tokens de tema: `--campo` (fundo de campo, caixa de marcar e botão secundário), `--on-green` (texto sobre fundo verde: branco de dia, escuro à noite), `--abas`, `--scrim`, `--toast-bg/-ink/-act`, `--ceu`. Nunca escreva `#fff` como fundo nem como texto sobre verde: use esses tokens, senão quebra à noite. Branco fixo só sobre cor de categoria (`corFundoTexto`), cartão e cabeçalho do Financeiro. Tons de texto: `--orange-ink #a85400` (com `--orange-bg`), `--green-deep #305c56` (texto verde sobre `--green-ghost`), `--amber-ink`. Escala de tipo: `--fs-xs` 12, `--fs-sm` 13,5, `--fs-md` 15, `--fs-lg` 17 (títulos de bloco), `--fs-xl` 22, `--fs-hero` 30 (data do Hoje). Georgia (--font-display) nos títulos, system-ui (--font-ui) no resto. Raio 14px, sombras suaves. Cabeçalho: "órbita." em todas as abas; o slogan só aparece no Hoje (`body[data-grupo]`, marcado no `applyView`).

Regras de acessibilidade (medidas pelo `npm run auditoria`): texto com contraste de pelo menos 4,5:1, então laranja e verde puros só em fundo, ícone e destaque, e para texto use os tons `-ink`/`-deep`; controle com pelo menos 24px de lado e, se o desenho for menor, área de toque ampliada por `::after`; campo com fonte de 16px ou mais; todo campo com rótulo (`label` ou `aria-label`) e todo botão de ícone com `aria-label`; foco visível por `:focus-visible`. Cuidado com nomes de classe genéricos: `.add` é a barra de adicionar e já vazou margem para `.chip.add`. Barra de abas embaixo (Hoje, Agenda, Financeiro, Compras, Notas, Lembretes e engrenagem; abaixo de 340px a fonte cai para 10px), modais em bottom sheet, chips e controles segmentados. Formulários novos seguem o padrão `.fm` dos sheets de compromisso e de lançamento (`.fm-titulo`, `.fm-chips`, `.fm-grupo` com `.fm-row`, `.fm-switch`, Salvar fixo no rodapé). Sem emoji na interface, exceto ícones das categorias financeiras e o "✨ Automático". Tudo novo segue esses tokens, precisa caber em 360px de largura e passar na auditoria nas 4 fases.

## PWA e publicação

- Arquivos na raiz: `index.html`, `manifest.webmanifest`, `sw.js` e ícones (192, 512, 512 maskable, apple-touch, favicon 32).
- `sw.js` ignora requisições de outros domínios (servidor de avisos passa direto, sem cache) e trata `push` e `notificationclick`.
- `sw.js` é network-first no HTML e cache-first no resto. Mudou só o `index.html`: nada a fazer no sw. Mudou ícone ou manifest: troque `const CACHE = "orbita-vN"` para o número seguinte e atualize a lista de arquivos do cache se for o caso.
- Os dados do André ficam no localStorage do domínio e sobrevivem a qualquer atualização.
- O service worker só ativa em HTTPS; aberto como arquivo local o app funciona normal, sem cache offline.
- O repositório é público (exigência do Pages gratuito). Nenhum dado pessoal vai para o código.
- Risco não testado em aparelho: barra de status do iPhone à noite. Com `apple-mobile-web-app-status-bar-style` "default" ela tende a ficar clara; o app troca o `theme-color` por fase, mas o iOS pode ignorar. Trocar para "black-translucent" deixaria o relógio branco sobre o céu claro de dia.

## Pendências conhecidas

Número fixo, nunca renumerar (ver Memória do projeto). Próximo número livre: 9

### Abertas

1. **Notificações** (próximo passo grande, não iniciado): alertas de eventos e lembretes hoje são só dados. No iPhone, notificação web exige o PWA instalado (iOS 16.4+), e disparar com o app fechado exigiria servidor, o que vai contra o app sem servidor. Em 2026-12-02 o André escolheu web push com servidor próprio na Cloudflare (descartou ntfy e .ics). Código pronto (ver seção Notificações). Falta: ele criar a conta na Cloudflare (subdomínio workers.dev neutro), gerar o token de API (modelo "Edit Cloudflare Workers") e cadastrar `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` nos secrets do repositório; depois rodar o workflow, preencher `AVISOS_URL_PADRAO` e testar em Ajustes > Notificações > Enviar teste. Fecha quando o teste chegar no iPhone.
3. **Dicionário de categorias**: cresce com o uso; quando algo cair em "Outros" com frequência, adicionar ao `MERC_DICT` (e um caso no teste de compras).
5. Descartado por enquanto: modo escuro e sincronização entre aparelhos (exigiria servidor).
8. **Padrão `.fm` nos outros formulários** (aberta em 2026-12-02): só os sheets do "+" da Agenda e do Financeiro foram redesenhados. Lembrete, conta, cartão, recorrente e investimento seguem no layout antigo (rótulo pequeno ao lado do campo). Aguardando o André dizer se quer levar o padrão para eles.

### Resolvidas

7. **Redesenho geral "O dia como cenário"** (resolvida em 2026-12-02): o André aprovou a prévia e a paleta por fase do dia foi aplicada no app inteiro (ver Identidade visual), com a noite passando na auditoria; no mesmo pedido, os sheets do "+" da Agenda e do Financeiro ficaram mais limpos (padrão `.fm`).
6. **Cores de categoria e de conta com texto branco por cima** (resolvida em 2026-12-02): 8 das 10 cores ficavam abaixo de 4,5:1. O André aprovou escurecer só as que reprovam; ficou `CAT_COLORS_TEXTO` (`corFundoTexto(hex)`), usada apenas atrás de texto branco (dia destacado, eventos da semana/dia, bolinha da conta, cartão, bolinha da categoria no cartão de evento). Pontos, barras e gráficos seguem com `CAT_COLORS`; dados guardados não mudam. Os dias de outros meses no calendário ficaram em 3:1 de propósito (desbotados, mas legíveis).
2. **Recorrente financeiro pago no cartão** (resolvida em 2026-12-02): recorrente de despesa pode ter origem cartão; "marcar pago" lança prevista na fatura e o comprometido usa o vencimento da fatura.
4. **Sub-abas do Financeiro em telas estreitas** (resolvida em 2026-12-01): viraram controle segmentado que cabe inteiro a partir de ~345px (antes escondiam 97px de opções já em 390px); abaixo disso, esmaecido na borda e a aba tocada entra na tela.

## Como o André trabalha

Português do Brasil, direto, sem enrolação, sem travessão. Ele testa no iPhone. Quer saber limitações e trade-offs sem rodeio, e prefere que você aponte quando discorda. Toda resposta termina com o segmento "O que depende de você" (decisões e ações dele), pedido em 2026-12-02.

## Registro de mudanças

Uma linha por publicação, mais recente primeiro.

- 2026-12-02: "O dia como cenário" no app inteiro (pendência 7): cores por fase do dia (amanhecer, dia, entardecer, noite escura), céu no topo e caminho do sol em miniatura no cabeçalho; sheets do "+" da Agenda e do Financeiro redesenhados (chips de categoria, linhas agrupadas, Salvar sempre à vista, alertas extras sob demanda, fim acompanha o início, fatura e valor das parcelas na compra no cartão). Auditoria nas 4 fases com 0 falhas. A prévia `design/` saiu (virou o app).
- 2026-12-02: prévia do redesenho "O dia como cenário" guardada em `design/dia-como-cenario.css` (não está no app).
- 2026-12-02: notificações por web push com servidor próprio (Cloudflare Worker em `servidor/`, publicação pelo GitHub Actions); o servidor guarda só horários, o texto fica no iPhone. Falta a conta na Cloudflare para ligar.
- 2026-12-02: caminho do sol com marcos no nascer e no pôr e pontinhos dos crepúsculos abaixo do horizonte; compromisso novo já vem com alerta "No horário". Pendências 1 (opções de notificação) e 7 (redesenho geral) aguardando escolha do André.
- 2026-12-02: a órbita do Hoje virou o caminho do sol: horizonte, nascer e pôr calculados pela data e pelo fuso, faixa de luz com brilho, sol com halo de dia e discreto à noite, compromissos no caminho.
- 2026-12-02: pendência 6: cores de categoria e de conta num tom mais fechado só atrás de texto branco (calendário, eventos, conta, cartão); caixa da fatura no cartão escurecida. A regra "O que depende de você" vale só para o órbita (o André disse não para estender às outras conversas).
- 2026-12-02: repaginação mantendo a identidade (hero do Hoje com a órbita do dia, cabeçalho compacto fora do Hoje, escala de tipo) e acessibilidade: auditoria nova (`npm run auditoria`) caiu de 81 para 12 falhas (as que sobram são falso positivo de degradê ou a pendência 6). Fim do zoom do iPhone nos seletores, botões e caixas de marcar com área de toque, contraste do cinza e dos textos laranja/verde, rótulos em todos os campos. Corrigidos: chip "+ Pasta" esticando a linha das pastas e campos dos sheets com larguras diferentes. Respostas passam a terminar com "O que depende de você".
- 2026-12-02: tela Hoje (primeira aba) com busca no app inteiro, orçamento por categoria, recorrente no cartão (pendência 2), proteção dos dados (aviso de falha ao salvar, lembrete de backup, cópia e Desfazer na importação, armazenamento persistente) e Desfazer ao excluir nota. Corrigidos: pagamento de fatura contado duas vezes nos gráficos e id repetido que trocava o título do sheet de recorrente.
- 2026-12-01: sub-abas do Financeiro cabem inteiras na tela (pendência 4). CLAUDE.md ganha a seção Memória do projeto, pendências com número fixo checado no `00-estatico` e este registro.
- 2026-12-01: testes automatizados (`npm test`, `npm run screens`), CLAUDE.md e correção de layout em telas estreitas.
