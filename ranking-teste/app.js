// Galera da Raquete · Ranking — app (PWA) ligado ao Supabase
import * as M from './motor.js?v=20270102130236';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js?v=20270102130236';
import { REGULAMENTO } from './regulamento.js?v=20270102130236';
import { PRIVACIDADE, PRIVACIDADE_DATA } from './privacidade.js?v=20270102130236';
import { TERMOS, TERMOS_DATA } from './termos.js?v=20270102130236';

const $app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const mesId = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const nomeMes = (id) => { const [a, m] = id.split('-').map(Number); return cap(MESES[m - 1]) + ' ' + a; };
const proxMes = (id) => { const [a, m] = id.split('-').map(Number); return mesId(new Date(a, m, 1)); };
const iniciais = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
const soDigitos = (s) => String(s || '').replace(/\D/g, '');
const zap = (cel, txt) => { let d = soDigitos(cel); if (!d) return ''; if (d.length <= 11) d = '55' + d; return 'https://wa.me/' + d + '?text=' + encodeURIComponent(txt); };
// no celular abre direto o app do WhatsApp (sem a tela do navegador com o X por cima do app); no computador, o wa.me
const abrirZap = (u) => { if (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)) location.href = u.replace('https://wa.me/', 'whatsapp://send?phone=').replace('?text=', '&text='); else window.open(u, '_blank'); };
const ehNoite = () => { const h = new Date().getHours(); return h >= 18 || h < 6; };
// gorrinho de Natal no logo: de 15 a 28 de dezembro (na versão de teste aparece sempre, pra conferir)
const ehNatal = () => { const d = new Date(); return d.getMonth() === 11 && d.getDate() >= 15 && d.getDate() <= 28; };
// Ano Novo: de 29/12 a 02/01 — fogos no topo, chapéu de festa no logo e Feliz Ano Novo na faixa (na versão de teste aparece sempre, pra conferir)
const anoQueVem = () => { const d = new Date(); return d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear(); };
const ehAnoNovo = () => { const d = new Date(); return (d.getMonth() === 11 && d.getDate() >= 29) || (d.getMonth() === 0 && d.getDate() <= 2) || /\/ranking-teste\//.test(location.pathname); };

let sb = null;
const S = {
  busca: {}, curtidas: {},
  eu: null, jogadores: [], meses: [], mesAtual: null, jogos: [], avisos: [], patros: [], config: {},
  jogosPorMes: {}, slide: 0, abaRk: 'D', abaFin: null, vistaFin: null, mesVer: null, msg: '', erro: '', admin: { confirmar: false, fin: {}, finConf: null, sorteio: {} },
  finals: [], fvagas: [], fjogos: [], emails: {}, niver: []
};

// ---------- utilidades de tela ----------
function toast(t) {
  const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = t;
  document.body.appendChild(el); setTimeout(() => el.remove(), 3200);
}
// fotos do jogo lá em cima na tela inicial: grandes o bastante pra reconhecer sem tocar
const AV_VS = 84;
const avatar = (j, tam) => `<span class="avatar"${j && j.id ? ` data-ver="${esc(j.id)}"` : ''} style="width:${tam}px;height:${tam}px;font-size:${Math.round(tam * 0.38)}px">${esc(iniciais(j && j.nome))}${j && j.foto_url ? `<img class="foto-av" src="${esc(j.foto_url)}" alt="" decoding="async">` : ''}</span>`;
const voltar = (titulo, sub, para = '#/') => `<header class="cab"><div class="cab-linha"><a class="ic-btn" href="${para}" aria-label="Voltar"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></a><div style="flex-grow:1;min-width:0"><h1>${esc(titulo)}</h1>${sub ? `<small>${esc(sub)}</small>` : ''}</div><img class="cab-logo" src="icones/logo.png" alt="Galera da Raquete Portal do Lago"></div></header>`;
const BOLA = (t, cor = '#D8F145') => `<svg width="${t}" height="${t}" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9.2" fill="${cor}" stroke="#B5CF22" stroke-width=".8"/><path d="M3.2 4.2c3.6 1.6 5.4 3.6 5.4 5.8s-1.8 4.2-5.4 5.8M16.8 4.2c-3.6 1.6-5.4 3.6-5.4 5.8s1.8 4.2 5.4 5.8" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg>`;

// busca por nome: o texto fica guardado por tela e é reaplicado a cada render
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const BUSCA = (ph) => `<input class="campo busca" type="search" data-busca placeholder="${esc(ph)}" aria-label="${esc(ph)}" value="${esc(S.busca[telaAtual()] || '')}" autocomplete="off">`;
const dn = (...nomes) => `data-nome="${esc(semAcento(nomes.filter(Boolean).join(' ')))}"`;
const telaAtual = () => location.hash.replace(/^#\/?/, '').split('/')[0] || 'inicio';
function aplicarBusca() {
  const q = semAcento(S.busca[telaAtual()] || '').trim();
  let vis = 0;
  document.querySelectorAll('[data-nome]').forEach((el) => { const ok = !q || el.dataset.nome.includes(q); el.hidden = !ok; if (ok) vis++; });
  const nada = document.getElementById('busca-nada'); if (nada) nada.hidden = !q || vis > 0;
}
const NADA = '<p class="dica" id="busca-nada" hidden>Ninguém com esse nome.</p>';

// ---------- dados ----------
const porId = (id) => S.jogadores.find((j) => j.id === id);
const voltando = (j) => !!(j && (j.posicao != null || j.tp || j.vi || j.de));
// ranking geral (Dynamics): quem joga e está ativo, pela posição definida na última rodada
function listaGeral() {
  return S.jogadores.filter((j) => j.ativo && j.joga)
    .sort((a, b) => (a.posicao ?? 9999) - (b.posicao ?? 9999) || b.tp - a.tp || a.nome.localeCompare(b.nome));
}
// pontuação ao vivo (como o Ranking Online): pontos gravados + os jogos do mês aberto que já têm placar ou WO.
// Ao rodar o mês esses jogos passam a fazer parte dos pontos gravados (não conta duas vezes).
function rankingVivo() {
  const jogos = S.mesAtual ? S.jogos.filter((g) => g.jogador_b && (g.wo_de ? g.wo_status !== 'anulado' : g.sets))
    .map((g) => ({ a: g.jogador_a, b: g.jogador_b, sets: g.sets, woDe: g.wo_de })) : [];
  // Finals em andamento: o bônus já aparece na pontuação a cada placar (oficial quando a coordenação encerrar)
  const bonus = {};
  S.finals.filter((fz) => fz.fase !== 'encerrado').forEach((fz) => {
    const { vg, semis, final } = dadosFinals(fz.ano, fz.grupo);
    if (vg.some((v) => 'bonus' in v)) return;   // banco novo: o bônus já está gravado nos pontos
    Object.assign(bonus, M.bonusParcial(vg.map((v) => v.jogador), semis.map(pg), final ? pg(final) : null));
  });
  // quem está em standby (parou por lesão grave ou vai sair) não aparece na classificação; os pontos ficam guardados pra quando voltar
  return M.rodarMes(listaGeral().map((j) => (bonus[j.id] ? { ...j, tp: j.tp + bonus[j.id] } : j)), jogos, [], null, M.pontosWO(S.mesAtual && S.mesAtual.id)).filter((j) => !j.standby);
}
function posicoes() {
  const geral = {}, grupo = {}, lista = listaGeral().filter((j) => !j.standby);
  lista.forEach((j, i) => { geral[j.id] = i + 1; });
  ['A', 'B', 'C'].forEach((g) => lista.filter((j) => j.grupo === g).forEach((j, i) => { grupo[j.id] = i + 1; }));
  return { geral, grupo };
}
// liga/desliga o standby; se ligar no meio do mês com o jogo ainda sem placar, o jogo vira WO pro adversário
// (ele ganha os pontos do WO: 27 a partir de 2027)
async function mudarStandby(j, liga) {
  let wo = false;
  if (liga && S.mesAtual) {
    const g = S.jogos.find((x) => x.jogador_b && !x.sets && !x.wo_de && (x.jogador_a === j.id || x.jogador_b === j.id));
    if (g) {
      const r = await sb.from('jogos').update({ wo_de: j.id, wo_motivo: 'ausencia', wo_obs: 'Entrou em standby', wo_status: 'confirmado', wo_por: S.eu.id, sets: null }).eq('id', g.id);
      if (r.error) throw r.error;
      wo = true;
    }
  }
  const r = await sb.from('jogadores').update({ standby: liga }).eq('id', j.id); if (r.error) throw r.error;
  return wo;
}
const msgStandby = (nome, liga, wo) => (liga ? (nome ? nome + ' em standby' : 'Standby ligado') + ': sai da classificação e fica sem jogo a partir da próxima rodada.' + (wo ? ' O jogo deste mês virou WO pro adversário (' + M.pontosWO(S.mesAtual.id) + ' pontos pra ele).' : '')
  : (nome ? nome + ' fora do standby' : 'Standby desligado') + ': volta à classificação e entra nos jogos da próxima rodada.');
// o Supabase devolve no máximo 1000 linhas por consulta: busca de 1000 em 1000 até acabar (a consulta precisa ter ordem fixa)
async function todas(consulta) {
  const out = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await consulta().range(de, de + 999);
    if (error) return { data: null, error };
    out.push(...data);
    if (data.length < 1000) return { data: out, error: null };
  }
}
async function jogosDoMes(id, forcar) {
  if (!id) return [];
  if (!sb || (!forcar && S.jogosPorMes[id])) return S.jogosPorMes[id] || [];
  const { data, error } = await todas(() => sb.from('jogos').select('*').eq('mes', id).order('criado_em').order('id'));
  if (error) throw error;
  S.jogosPorMes[id] = data;
  await carregarCurtidas(data.map((g) => g.id));
  return data;
}
// curtidas dos jogos; se a tabela ainda não existir no banco, segue sem curtidas
async function carregarCurtidas(ids) {
  if (!ids.length) return;
  // de 150 em 150 jogos: com muitos jogos a lista de ids no endereço ficaria grande demais
  const partes = [];
  for (let i = 0; i < ids.length; i += 150) partes.push(ids.slice(i, i + 150));
  const rs = await Promise.all(partes.map((p) => todas(() => sb.from('curtidas').select('jogo,jogador').in('jogo', p).order('jogo').order('jogador'))));
  if (rs.some((r) => r.error)) return;
  ids.forEach((id) => { S.curtidas[id] = []; });
  rs.forEach((r) => r.data.forEach((c) => S.curtidas[c.jogo].push(c.jogador)));
}
const CORACAO = '<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.9 4.5 6.6 4.5c2.1 0 3.6 1.1 5.4 3 1.8-1.9 3.3-3 5.4-3 3.7 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z" fill="currentColor"/></svg>';
function curtir(g) {
  const v = vencedor(g); if (!v) return '';
  const lista = S.curtidas[g.id] || [], eu = lista.includes(S.eu.id), meu = g.jogador_a === S.eu.id || g.jogador_b === S.eu.id;
  const botao = meu ? (lista.length ? `<span class="curtir-b on">${CORACAO} ${lista.length}</span>` : '')
    : `<button class="curtir-b${eu ? ' on' : ''}" data-acao="curtir" data-id="${g.id}" aria-pressed="${eu}" aria-label="Curtir a vitória de ${esc((porId(v) || {}).nome)}">${CORACAO} ${eu ? 'Curtiu' : 'Curtir'}${lista.length ? ' · ' + lista.length : ''}</button>`;
  return botao ? `<div class="curtir">${botao}</div>` : '';
}
// telefone formatado: (19) 99999-0000
function celTxt(c) { let d = soDigitos(c); if (d.length > 11 && d.startsWith('55')) d = d.slice(2); return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : String(c || '').trim(); }
// ícone verde de conversa (balão com telefone) pro link do WhatsApp
const IC_ZAP = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5z" fill="#25D366"/><path d="M9.2 7.4c.3 0 .5 0 .7.5l.8 1.9c.1.3 0 .5-.1.7l-.6.7c-.1.2-.2.4 0 .6.7 1.2 1.7 2.1 2.9 2.8.2.1.4.1.6-.1l.7-.8c.2-.2.4-.3.7-.2l1.9.9c.3.1.4.3.4.6 0 .9-.6 1.9-1.6 2.1-.8.2-1.9 0-3.4-.8a10 10 0 0 1-4.1-4.2c-.8-1.6-.7-2.7-.3-3.5.3-.8 1-1.2 1.4-1.2z" fill="#fff"/></svg>';
function linkZapFoto(j) {
  if (!j.celular || (S.eu && j.id === S.eu.id)) return '';
  const l = zap(j.celular, 'Oi, ' + String(j.nome || '').trim().split(/\s+/)[0] + '! Te achei no app do ranking da Galera da Raquete 🎾'); if (!l) return '';
  return `<a class="zoom-zap" href="${esc(l)}" target="_blank" rel="noopener" aria-label="Chamar ${esc(j.nome)} no WhatsApp: ${esc(celTxt(j.celular))}">${IC_ZAP}<span>${esc(celTxt(j.celular))}</span></a>`;
}
// foto grande ao tocar no avatar
function abrirFoto(id) {
  const j = porId(id); if (!j) return;
  const { geral } = posicoes();
  const d = document.createElement('div');
  d.className = 'zoom'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Foto de ' + j.nome);
  d.innerHTML = `<div class="zoom-c">${j.foto_url ? `<img class="foto-zoom" src="${esc(j.foto_url)}" alt="Foto de ${esc(j.nome)}">` : avatar({ nome: j.nome }, 220)}
    <b class="cond">${esc(j.nome)}</b><small>${geral[j.id] ? geral[j.id] + 'º lugar · ' : ''}${j.grupo ? 'Grupo ' + esc(j.grupo) : ''}</small>
    ${linkZapFoto(j)}</div>
    <button class="zoom-x" aria-label="Fechar">×</button>`;
  const volta = document.activeElement;
  const fechar = () => { d.remove(); document.removeEventListener('keydown', esc1); if (volta && volta.isConnected && volta.focus) volta.focus(); };
  const esc1 = (e) => { if (e.key === 'Escape') fechar(); };
  d.addEventListener('click', (e) => { if (!e.target.closest('.zoom-zap')) fechar(); }); document.addEventListener('keydown', esc1);
  document.body.appendChild(d); d.querySelector('.zoom-x').focus();
}
// e-mail e nascimento não vêm na lista (privacidade): só pelas funções meus_dados / admin_emails
const COLS = 'id,user_id,nome,grupo,celular,mostrar_niver,standby,foto_url,admin,dono,ativo,joga,pendente,senha_trocada,avisos_visto_em,tp,vi,de,sp,sc,gp,gc,posicao,criado_em,so_torneio';
async function rpcLista(nome) { const { data, error } = await sb.rpc(nome); if (error) throw error; return data || []; }
async function carregar() {
  // tudo que não depende de nada vai junto (menos idas e voltas = abre mais rápido)
  const extras = Promise.all([sb.from('cobrancas').select('*').order('criado_em'), todas(() => sb.from('pagamentos').select('*').order('cobranca').order('jogador')), todas(() => sb.from('finals_resposta').select('*').order('ano').order('jogador')), todas(() => sb.from('temporada_resposta').select('*').order('ano').order('jogador')), todas(() => sb.from('torneio_jogos').select('*').order('criado_em')), todas(() => sb.from('torneio_inscricao').select('*').order('torneio').order('jogador')), todas(() => sb.from('aceite_termos').select('*').order('ano').order('jogador')), todas(() => sb.from('comprovantes').select('*').order('enviado_em'))]);
  const [jg, ms, av, pt, cf, fi, fv, fj] = await Promise.all([
    // banco sem a coluna so_torneio (SQL do torneio ainda não rodado): carrega sem ela
    todas(() => sb.from('jogadores').select(COLS).order('id')).then((r) => (r.error && /so_torneio/.test(r.error.message || '') ? todas(() => sb.from('jogadores').select(COLS.replace(',so_torneio', '')).order('id')) : r)),
    sb.from('meses').select('*').order('id', { ascending: false }),
    sb.from('avisos').select('*').order('criado_em', { ascending: false }).limit(40),
    sb.from('patrocinadores').select('*').order('ordem'),
    sb.from('config').select('*'),
    sb.from('finals').select('*'),
    sb.from('finals_vagas').select('*'),
    sb.from('finals_jogos').select('*').order('criado_em')
  ]);
  for (const r of [jg, ms, av, pt, cf, fi, fv, fj]) if (r.error) throw r.error;
  S.finals = fi.data; S.fvagas = fv.data; S.fjogos = fj.data;
  S.jogadores = jg.data; S.meses = ms.data; S.avisos = av.data; S.patros = pt.data;
  S.config = Object.fromEntries(cf.data.map((c) => [c.chave, c.valor]));
  S.mesAtual = S.meses.find((m) => m.status === 'aberto') || null;
  S.jogosPorMes = {};
  S.eu = S.jogadores.find((j) => j.user_id === S.uid) || null;
  const [jogos, meus, niver, emails, backups] = await Promise.all([S.mesAtual ? jogosDoMes(S.mesAtual.id) : [], S.eu ? rpcLista('meus_dados') : [], S.eu ? rpcLista('aniversariantes_hoje') : [], S.eu && S.eu.admin ? rpcLista('admin_emails') : [], S.eu && S.eu.admin ? rpcLista('lista_backups').catch(() => []) : []]);
  S.backups = backups;
  const [cb, pg, fr, tr, tj, ti, at, cp] = await extras;
  S.comps = cp.error ? null : cp.data;   // null = tabela dos comprovantes ainda não existe: fica o jeito antigo (WhatsApp)
  S.tjogos = tj.error ? null : tj.data;   // jogos dos torneios (null = ainda não ativado no banco)
  S.cobrancas = cb.error ? [] : cb.data; S.pagamentos = pg.error ? [] : pg.data;
  S.fresp = fr.error ? null : fr.data;   // null = tabela ainda não existe: a pergunta não aparece
  S.tresp = tr.error ? null : tr.data;
  S.aceites = at.error ? null : at.data;
  // mostra os grupos já como ficam no ano que vem (só na tela, o banco muda quando a temporada começar)
  const P = planoTemporada(proxTemporada());
  if (/\/ranking-teste\//.test(location.pathname)) {
    // simulação do começo do ano que vem (Admin › prévia): pontos de partida e posições já como no 1º dia do 2027
    let sim = false; try { sim = localStorage.getItem('sim-temporada') === '1'; } catch (e) { /* sem simulação */ }
    if (sim && Number(S.config.temporada) < proxTemporada()) {
      const ini = Object.fromEntries(M.iniciarTemporada(P.ordem).map((j) => [j.id, j]));
      S.jogadores.forEach((j) => { if (ini[j.id]) CAMPOS_PONTOS.forEach((c) => { j[c] = ini[j.id][c]; }); else if (P.nao.has(j.id)) j.ativo = false; });
      S.simTemporada = proxTemporada();
    }
  }
  S.jogadores.forEach((j) => { if (P.mud[j.id]) { j.grupoOrig = j.grupo; j.grupo = P.mud[j.id]; } });   // aceite da política/termos por temporada (null = ainda não ativado no banco)
  S.tinsc = ti.error ? null : ti.data;   // inscrições dos torneios (null = ainda não ativado no banco)   // respostas "vou continuar no ranking do ano que vem" (null = ainda não ativado no banco)
  aquecerFotos();
  S.jogos = jogos;
  // sem mês aberto (ex.: época do Finals): o início mostra o último jogo de cada um
  S.ultJogos = !S.mesAtual && S.meses[0] ? await jogosDoMes(S.meses[0].id).catch(() => []) : [];
  if (!S.eu) return;
  Object.assign(S.eu, meus[0] || {});
  S.niver = niver;
  S.emails = Object.fromEntries(emails.map((e) => [e.id, e.email]));
  salvarCache();
}
// baixa as fotos de todo mundo em segundo plano: quando abrir Jogos ou Pontuação, já estão no celular
let fotosAquecidas = false;
function aquecerFotos() {
  if (fotosAquecidas) return; fotosAquecidas = true;
  const urls = [...new Set(S.jogadores.map((j) => j.foto_url).filter(Boolean))];
  const vai = () => urls.forEach((u, i) => setTimeout(() => { const im = new Image(); im.decoding = 'async'; im.src = u; }, i * 40));
  'requestIdleCallback' in window ? requestIdleCallback(vai, { timeout: 3000 }) : setTimeout(vai, 1500);
}
// cópia local do último carregamento: o app abre na hora e atualiza em seguida
// a versão de teste guarda a cópia em outro lugar (mesmo site do oficial: não pode misturar)
const CACHE = /\/ranking-teste\//.test(location.pathname) ? 'galera-cache-teste-v1' : 'galera-cache-v1', CAMPOS = ['uid', 'jogadores', 'meses', 'avisos', 'patros', 'config', 'finals', 'fvagas', 'fjogos', 'mesAtual', 'jogos', 'jogosPorMes', 'curtidas', 'eu', 'niver', 'cobrancas', 'pagamentos', 'fresp'];
function salvarCache() { try { localStorage.setItem(CACHE, JSON.stringify(Object.fromEntries(CAMPOS.map((k) => [k, S[k]])))); } catch (e) { /* sem espaço ou sem storage: segue */ } }
function lerCache() {
  try {
    const sess = JSON.parse(localStorage.getItem('sb-' + new URL(SUPABASE_URL).hostname.split('.')[0] + '-auth-token') || 'null');
    const c = JSON.parse(localStorage.getItem(CACHE) || 'null');
    return c && sess && sess.user && c.uid === sess.user.id && c.eu ? c : null;
  } catch (e) { return null; }
}
// ---------- Finals ----------
const ANO = () => new Date().getFullYear();
// ano da temporada em andamento = ano do último mês do ranking (o Finals de 2026 continua sendo 2026 mesmo se terminar em janeiro)
const anoRanking = () => { const anos = S.meses.map((m) => Number(m.id.slice(0, 4))); return anos.length ? Math.max(...anos) : ANO(); };
// ano que aparece nas telas: depois da final do Finals (sem mês aberto) já mostra o ano que vem, mesmo antes de rodar a temporada
const preTemporada = () => !S.mesAtual && new Date() >= fimFinals(anoRanking());
const anoTela = () => Math.max(anoRanking(), Number(S.config.temporada) || 0, preTemporada() ? anoRanking() + 1 : 0);
// botões de ano no topo das telas: só o ano atual e o anterior (quando vira o ano, o mais velho sai da tela; os dados continuam guardados)
const anosTela = () => [anoTela(), anoTela() - 1];
const anoEscolhido = (k) => (anosTela().includes(S[k]) ? S[k] : anoTela());
const chipsAno = (k) => `<div class="ano-chips" role="tablist" aria-label="Ano">${anosTela().map((a) => `<button type="button" role="tab" class="ano-chip${a === anoEscolhido(k) ? ' on' : ''}" aria-selected="${a === anoEscolhido(k)}" data-acao="anoTela" data-k="${k}" data-v="${a}">${a}</button>`).join('')}</div>`;
const anoFinals = () => (S.finals.length ? Math.max(...S.finals.map((x) => x.ano)) : ANO());
const FASE_ORD = { grupos: 1, semi: 2, final: 3 };
const FASES = { grupos: 'Fase de grupos', semi: 'Semifinais', final: 'Final', encerrado: 'Encerrado' };
const pg = (g) => ({ a: g.jogador_a, b: g.jogador_b, sets: g.sets, woDe: g.wo_de, woPts: M.pontosWO(g.ano + '-12') });
function minhaVaga() { const a = anoFinals(); return S.eu && S.fvagas.find((v) => v.ano === a && v.jogador === S.eu.id); }
// Confirmação do Finals: a partir de 31/10 os 8 primeiros de cada grupo dizem se vão jogar.
// Quem diz que não vai sai da lista e o próximo do ranking entra (e passa a ver a pergunta). Fecha quando a coordenação monta o Finals do grupo.
const respFinals = (id) => (S.fresp || []).find((r) => r.ano === anoRanking() && r.jogador === id);
function perguntaFinals(gr) {
  const a = anoRanking();
  return !!S.fresp && !!gr && new Date() >= new Date(a, 9, 31) && !S.finals.some((x) => x.ano === a && x.grupo === gr);
}
// as 8 vagas do grupo seguindo a ordem dada, pulando quem avisou que não vai
function vagasFinals(listaDoGrupo) {
  const fora = new Set((S.fresp || []).filter((r) => r.ano === anoRanking() && r.vai === false).map((r) => r.jogador));
  return listaDoGrupo.filter((j) => !fora.has(j.id)).slice(0, 8).map((j) => j.id);
}
// etiqueta ao lado do nome: ✓ vai · ? ainda não respondeu · não vai
function tagFinals(id, naVaga) {
  const r = respFinals(id);
  if (r && r.vai === false) return ' <span class="tag tag-fin nao" title="Avisou que não vai jogar o Finals">NÃO VAI</span>';
  if (!naVaga) return '';
  return r && r.vai ? ' <span class="tag tag-fin ok" title="Confirmou que vai jogar o Finals">FINALS ✓</span>' : ' <span class="tag tag-fin falta" title="Ainda não respondeu se vai jogar o Finals">FINALS ?</span>';
}
// Ranking do ano que vem: quando o Finals acaba (ou a partir de 10/12, nunca antes do dia seguinte à final), cada um diz se continua ("SIM, VAMOS!!!!").
// Ano com data fixa (INICIO_PERGUNTA): a pergunta só abre nesse dia, mesmo com o Finals já encerrado.
const INICIO_PERGUNTA = { 2026: new Date(2026, 11, 15) };   // terça 15/12/2026
const diaPergunta = (a) => INICIO_PERGUNTA[a] || new Date(Math.max(new Date(a, 11, 10), fimFinals(a)));
// Quem não vai fica em standby; ao iniciar a temporada só entram os que confirmaram (e os novos aprovados).
function perguntaTemporada() {
  if (!S.tresp || S.mesAtual) return false;
  const a = anoRanking(), T = a + 1;
  if (Number(S.config.temporada) >= T || S.meses.some((m) => m.id >= T + '-01')) return false;
  const acabou = ['A', 'B', 'C'].every((g) => (S.finals.find((f) => f.ano === a && f.grupo === g) || {}).fase === 'encerrado');
  if (INICIO_PERGUNTA[a]) return new Date() >= INICIO_PERGUNTA[a];
  return acabou || new Date() >= diaPergunta(a);
}
const respTemp = (id, T = anoRanking() + 1) => (S.tresp || []).find((r) => r.ano === T && r.jogador === id);
function tocarVamos() { try { const a = new Audio('vamos.mp3'); a.volume = 1; a.play().catch(() => {}); } catch (e) { /* sem som */ } }
// aceite da política de privacidade e dos termos (LGPD) ao confirmar a temporada; menor de 18 anos: com o responsável
const aceiteDe = (id, T = anoRanking() + 1) => (S.aceites || []).find((a) => a.ano === T && a.jogador === id);
const versaoTermos = () => 'privacidade ' + PRIVACIDADE_DATA + ' · termos ' + TERMOS_DATA;
function pedirAceite(T, depois, teste) {
  const d = document.createElement('div'); d.className = 'niver'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Antes de confirmar o ranking ' + T);
  d.innerHTML = `<div class="niver-c" style="text-align:left;gap:10px"><small style="align-self:center">RANKING ${T}</small><b class="cond" style="font-size:24px;align-self:center">Antes de confirmar</b>
    <p style="font-size:14px;line-height:1.45;margin:0">Pra jogar o ranking ${T}, o app usa seu <strong style="font:inherit;font-weight:800">nome, foto, grupo, resultados e celular</strong> (pra combinar os jogos). E-mail, data de nascimento e pagamentos só você e a coordenação veem. Não vendemos nem passamos seus dados pra ninguém, e você pode pedir pra corrigir ou apagar quando quiser.</p>
    <p style="font-size:14px;margin:0"><a href="#" data-texto="privacidade" style="color:var(--bola)">Política de privacidade</a> · <a href="#" data-texto="termos" style="color:var(--bola)">Termos de uso</a></p>
    <label style="display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.35"><input type="checkbox" id="acOk" style="width:22px;height:22px;flex:none;margin-top:1px"><span><strong style="font:inherit;font-weight:800">Li e concordo</strong> com a Política de privacidade e os Termos de uso do ranking ${T}.</span></label>
    <fieldset style="border:0;padding:0;margin:0;display:flex;flex-direction:column;gap:6px"><legend style="font-size:14px;font-weight:700;margin-bottom:4px">O jogador tem menos de 18 anos?</legend>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="btn btn-linha" style="gap:8px"><input type="radio" name="acMenor" value="nao" checked> Não</label><label class="btn btn-linha" style="gap:8px"><input type="radio" name="acMenor" value="sim"> Sim</label></div></fieldset>
    <div id="acResp" style="display:none;flex-direction:column;gap:8px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.22);border-radius:12px;padding:10px 12px">
      <label style="font-size:13px;font-weight:700">Nome do pai, da mãe ou do responsável legal<input id="acNome" class="campo" autocomplete="name" style="margin-top:4px;width:100%;box-sizing:border-box"></label>
      <label style="display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.35"><input type="checkbox" id="acAutorizo" style="width:22px;height:22px;flex:none"><span>Sou o pai, a mãe ou o responsável legal e <strong style="font:inherit;font-weight:800">autorizo</strong> o uso dos dados e da foto do jogador no ranking ${T}, como explicado na Política de privacidade.</span></label></div>
    <p class="erro" id="acErro" role="alert" style="margin:0;font-size:13px"></p>
    <button class="btn btn-bola btn-vamos" type="button" id="acSim">Concordo: VAMOS!!!!</button>
    <button class="btn btn-linha" type="button" id="acNao">Agora não</button></div>`;
  const fechar = () => d.remove();
  d.addEventListener('click', (e) => { if (e.target === d) fechar(); });
  d.querySelectorAll('[name=acMenor]').forEach((r) => r.addEventListener('change', () => { d.querySelector('#acResp').style.display = d.querySelector('[name=acMenor]:checked').value === 'sim' ? 'flex' : 'none'; }));
  d.querySelector('#acNao').onclick = fechar;
  d.querySelector('#acSim').onclick = async () => {
    const menor = d.querySelector('[name=acMenor]:checked').value === 'sim', nome = d.querySelector('#acNome').value.trim(), erro = (t) => { d.querySelector('#acErro').textContent = t; };
    if (!d.querySelector('#acOk').checked) return erro('Marque que leu e concorda pra continuar.');
    if (menor && nome.split(/\s+/).length < 2) return erro('Coloque o nome e sobrenome do responsável.');
    if (menor && !d.querySelector('#acAutorizo').checked) return erro('O responsável precisa marcar a autorização.');
    if (teste) { fechar(); return toast('Aceite OK (teste: nada foi salvo)' + (menor ? ' · responsável: ' + nome : '')); }
    const b = d.querySelector('#acSim'); b.disabled = true; erro('');
    const r = await sb.rpc('aceitar_termos', { p_ano: T, p_versao: versaoTermos(), p_menor: menor, p_responsavel: menor ? nome : null });
    if (r.error) { b.disabled = false; return erro('Não deu pra registrar o aceite agora. Tente de novo.'); }
    S.aceites = (S.aceites || []).filter((a) => !(a.ano === T && a.jogador === S.eu.id)).concat([{ ano: T, jogador: S.eu.id, versao: versaoTermos(), menor, responsavel_nome: menor ? nome : null, aceito_em: new Date().toISOString() }]);
    fechar(); depois();
  };
  document.body.appendChild(d); d.querySelector('#acOk').focus();
}
// quem responde que não vai continuar recebe uma mensagem de despedida (e o caminho pra mudar de ideia)
function janelaQuePena(T) {
  const nome = esc(String((S.eu && S.eu.nome) || '').trim().split(/\s+/)[0]);
  janela('Que pena', `<div class="niver-bolo" aria-hidden="true">😢</div><small>QUE PENA</small><b class="cond" style="font-size:28px">Poxa, ${nome}...</b>
    <p>Você estava indo tão bem! A Galera da Raquete vai sentir sua falta nas quadras em ${T}.</p>
    <p class="dica">Mudou de ideia? É só voltar aqui na tela inicial e trocar pra <b>VOU</b> antes do ranking ${T} começar. As portas estão sempre abertas! 🎾</p>
    <button class="btn btn-roxo">Fechar</button>`);
}
function responderTemporada(vai) {
  const T = anoRanking() + 1; S.tempConfirma = false;
  // o banco já tem o registro de aceite (S.aceites não é null) e eu ainda não aceitei: pede antes do SIM
  if (vai && S.aceites && S.eu && !aceiteDe(S.eu.id, T)) { document.querySelectorAll('.niver').forEach((x) => x.remove()); return pedirAceite(T, () => responderTemporada(true)); }
  if (vai) { tocarVamos(); fogos(''); }
  comTrava('', async () => { const r = await sb.rpc('responder_temporada', { p_ano: T, p_vai: vai }); if (r.error) throw r.error; if (!vai) janelaQuePena(T); },
    vai ? 'VAMOS!!!! Você está no ranking ' + T + '.' : 'Pronto: você fica em standby e não entra no ranking ' + T + '.');
}
// cartão do início: eu (com foto) VS 2027 · pergunta ou "aguardando rodar o ranking"
function blocoTemporada(eu, geral) {
  const T = anoRanking() + 1, r = respTemp(eu.id);
  const vs = `<div class="vs">
      <div class="lado">${avatar(eu, AV_VS)}<b>${esc(eu.nome)}</b><small style="font-size:11px;color:var(--bola)">${geral[eu.id] || '–'}º em ${T - 1}</small></div>
      <div class="lado"><span class="vs-txt" aria-hidden="true">VS</span><small class="${r && r.vai ? 'brilho' : ''}" style="font-size:10px;letter-spacing:1px;color:rgba(255,255,255,.6)">${r && r.vai ? 'AGUARDANDO' : r ? 'STANDBY' : 'VAI CONTINUAR?'}</small></div>
      <div class="lado"><span class="vs-ano" aria-hidden="true">${T}</span><b>Ranking ${T}</b><small style="font-size:11px;color:rgba(255,255,255,.7)">${r && r.vai ? 'confirmado ✓' : 'temporada nova'}</small></div>
    </div>`;
  let corpo;
  if (r && r.vai && S.aceites && !aceiteDe(eu.id, T)) corpo = `<div class="resultado" style="flex-direction:column;align-items:stretch;gap:8px"><div><b class="cond" style="font-size:18px">Falta só um passo pro ranking ${T}</b><div class="dica">Leia e aceite a Política de privacidade e os Termos de uso do ranking ${T}.</div></div>
      <button class="btn btn-bola" data-acao="tempTermo">Ler e aceitar</button></div>`;
  else if (r && r.vai) corpo = `<div class="resultado"><div style="flex-grow:1;min-width:0"><b class="cond" style="font-size:18px;color:var(--verde)">✓ Você está no ranking ${T}!</b><div class="dica">Aguardando rodar o ranking ${T}. Os confrontos de janeiro aparecem aqui.</div>
      <div class="dica" style="margin-top:4px">Não vai mais poder? <button type="button" class="link-btn" data-acao="tempNao">Avisar que não vou</button></div></div></div>`;
  else if (S.tempConfirma) corpo = `<div class="resultado" style="flex-direction:column;align-items:stretch;gap:8px"><b class="cond" style="font-size:18px;color:var(--verm)">Não vai continuar no ranking ${T}?</b>
      <span class="dica">Você fica em standby e sai do ranking quando a temporada ${T} começar. Se mudar de ideia antes disso, é só voltar aqui.</span>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" data-acao="tempVoltar">Voltar</button><button class="btn btn-roxo" style="background:var(--verm)" data-acao="tempResp" data-v="nao">Não vou</button></div></div>`;
  else if (r) corpo = `<div class="resultado" style="flex-direction:column;align-items:stretch;gap:8px"><div><b class="cond" style="font-size:18px">Você avisou que não vai continuar em ${T}</b><div class="dica">Está em standby e sai do ranking quando a temporada ${T} começar.</div></div>
      <button class="btn btn-bola btn-vamos" data-acao="tempResp" data-v="sim">Mudei de ideia: SIM, VAMOS!!!!</button></div>`;
  else corpo = `<div class="resultado" style="flex-direction:column;align-items:stretch;gap:8px"><div><b class="cond" style="font-size:19px">Bora pro ranking ${T}?</b><div class="dica">O Finals acabou! Confirme se você continua no ranking ${T}.</div></div>
      <button class="btn btn-bola btn-vamos" data-acao="tempResp" data-v="sim">SIM, VAMOS!!!!</button>
      <button type="button" class="link-btn" data-acao="tempNao" style="align-self:center">Não vou continuar</button></div>`;
  return { vs, corpo };
}
// lembrete ao abrir o app (uma vez por sessão) pra quem ainda não respondeu
function lembrarTemporada() {
  quandoLivre(() => {
    const eu = S.eu, T = anoRanking() + 1;
    if (!eu || !eu.ativo || !eu.joga || eu.pendente || !perguntaTemporada() || respTemp(eu.id)) return;
    try { if (sessionStorage.getItem('temporada-lembrada-' + T)) return; sessionStorage.setItem('temporada-lembrada-' + T, '1'); } catch (e) { /* mostra mesmo */ }
    janela('Ranking ' + T, `<div class="niver-bolo" aria-hidden="true">🎾</div><small>RANKING ${T}</small><b class="cond" style="font-size:26px">Bora pro ranking ${T}?</b>
      <span style="font-size:15px">O Finals acabou! Confirme se você continua no ranking ${T}.</span>
      <button class="btn btn-bola btn-vamos" type="button" data-acao="tempResp" data-v="sim" style="width:100%;margin-top:8px">SIM, VAMOS!!!!</button>
      <button class="link-btn" type="button" style="color:inherit;opacity:.8">Responder depois</button>`);
  }, 1500);
}
// Lembrete ao abrir o app (uma vez por sessão) pra quem está nas 8 vagas e ainda não respondeu,
// inclusive quem subiu (9º, 10º...) porque alguém dos 8 não vai
function lembrarFinals() {
  let tentativas = 0;
  const mostrar = () => {
    if (document.querySelector('.intro, .niver, .zoom, .tour') && tentativas++ < 240) return setTimeout(mostrar, 500);
    const eu = S.eu;
    if (!eu || !eu.joga || foraDoRanking() || !perguntaFinals(eu.grupo) || respFinals(eu.id)) return;
    const lista = rankingVivo().filter((j) => j.grupo === eu.grupo), pos = lista.findIndex((j) => j.id === eu.id) + 1;
    if (!vagasFinals(lista).includes(eu.id)) return;
    const chave = 'finals-lembrado-' + anoRanking() + '-' + (pos > 8 ? 'subiu' : 'top');
    try { if (sessionStorage.getItem(chave)) return; sessionStorage.setItem(chave, '1'); } catch (e) { /* mostra mesmo */ }
    const subiu = pos > 8, d = document.createElement('div');
    d.className = 'niver'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Finals ' + anoRanking());
    const pintar = (conf) => {
      d.innerHTML = `<div class="niver-c"><div style="font-size:40px" aria-hidden="true">🏆</div><small>FINALS ${anoRanking()}</small>
        <b class="cond" style="font-size:24px">${subiu ? 'Abriu uma vaga pra você!' : 'Você está no Finals!'}</b>
        <span style="font-size:15px">${subiu ? `Alguém dos 8 do Grupo ${esc(eu.grupo)} não vai jogar e você, ${pos}º, entrou na lista.` : `Você está entre os 8 do Grupo ${esc(eu.grupo)}.`} Vai jogar o Finals?</span>
        ${conf ? `<b style="font-size:14px">Não vai mesmo? A vaga passa pro próximo do ranking.</b>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;width:100%"><button class="btn btn-linha" type="button" data-f="voltar">Voltar</button><button class="btn btn-roxo" type="button" style="background:var(--verm)" data-f="nao">Não vou</button></div>`
        : `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;width:100%"><button class="btn btn-bola" type="button" data-f="sim">Sim, vou jogar</button><button class="btn btn-linha" type="button" data-f="pedirNao">Não vou poder</button></div>
          <button type="button" class="link-btn" data-f="depois" style="color:inherit;opacity:.8;margin-top:4px">Responder depois</button>`}</div>`;
      const b = d.querySelector('[data-f]'); if (b) b.focus();
    };
    const responder = (vai) => { d.remove(); comTrava('Salvando…', async () => { const r = await sb.rpc('responder_finals', { p_ano: anoRanking(), p_vai: vai }); if (r.error) throw r.error; }, vai ? 'Presença no Finals confirmada!' : 'Pronto: sua vaga passou pro próximo do ranking.'); };
    d.addEventListener('click', (e) => {
      const f = e.target.closest('[data-f]') && e.target.closest('[data-f]').dataset.f;
      if (e.target === d || f === 'depois') return d.remove();
      if (f === 'pedirNao') return pintar(true);
      if (f === 'voltar') return pintar(false);
      if (f === 'sim') return responder(true);
      if (f === 'nao') return responder(false);
    });
    pintar(false); document.body.appendChild(d); const b = d.querySelector('[data-f]'); if (b) b.focus();
  };
  setTimeout(mostrar, 1200);
}
// Sim / Não na própria linha da Pontuação
function respFinalsLinha() {
  return `<div class="fin-linha" role="group" aria-label="Vai jogar o Finals ${anoRanking()}?">${S.finConfirma
    ? `<span class="fin-linha-t" style="color:var(--verm)">Não vai mesmo? A vaga passa pro próximo.</span><button type="button" class="fin-q nao" data-acao="finResp" data-v="nao">Confirmar</button><button type="button" class="fin-q" data-acao="finVoltar">Voltar</button>`
    : `<span class="fin-linha-t">Vai jogar o Finals?</span><button type="button" class="fin-q sim" data-acao="finResp" data-v="sim">Sim</button><button type="button" class="fin-q nao" data-acao="finNaoVou">Não</button>`}</div>`;
}
// pergunta pro próprio jogador (início)
function cardFinals() {
  const eu = S.eu;
  if (!eu || !eu.joga || foraDoRanking() || !perguntaFinals(eu.grupo)) return '';
  const r = respFinals(eu.id), ano = anoRanking();
  const naVaga = vagasFinals(rankingVivo().filter((j) => j.grupo === eu.grupo)).includes(eu.id);
  if (r && r.vai === false) return `<div class="card fin-perg"><b class="cond" style="font-size:17px">Finals ${ano}</b><span class="dica">Você avisou que não vai jogar o Finals; sua vaga passou pro próximo do ranking. Mudou de ideia? Fale com a coordenação.</span></div>`;
  if (!naVaga) return '';
  if (r && r.vai) return `<div class="card fin-perg ok"><b class="cond" style="font-size:17px">✓ Você confirmou: vai jogar o Finals ${ano}</b><span class="dica">Não vai poder mais? <button type="button" class="link-btn" data-acao="finNaoVou">Avisar que não vou</button></span></div>`;
  return `<div class="card fin-perg"><b class="cond" style="font-size:18px">Finals ${ano}: você está entre os 8 do Grupo ${esc(eu.grupo)}!</b>
    <span class="dica" style="color:var(--tinta)">Vai jogar o Finals? Se não puder, sua vaga passa pro próximo do ranking.</span>
    ${S.finConfirma ? `<b style="font-size:14px;color:var(--verm)">Tem certeza que não vai? A vaga passa pro próximo e só a coordenação desfaz.</b>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" type="button" data-acao="finVoltar">Voltar</button><button class="btn btn-roxo" type="button" style="background:var(--verm)" data-acao="finResp" data-v="nao">Não vou</button></div>`
    : `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-roxo" type="button" data-acao="finResp" data-v="sim">Vou jogar</button><button class="btn btn-linha" type="button" data-acao="finNaoVou">Não vou poder</button></div>`}</div>`;
}
// Finals: quem traz as bolas. Sorteio "justo": quem trouxe menos vezes até aqui leva; empatou, não leva quem trouxe
// no jogo anterior dele; ainda empatado, sorteio (fixo pelo jogo, igual em todos os celulares)
const hashTxt = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const cacheBolas = new WeakMap();
function bolasFinals(ano, grupo) {
  const porLista = cacheBolas.get(S.fjogos) || {}, k = ano + grupo;
  if (porLista[k]) return porLista[k];
  cacheBolas.set(S.fjogos, porLista);
  return (porLista[k] = calcularBolas(ano, grupo));
}
function calcularBolas(ano, grupo) {
  const js = S.fjogos.filter((g) => g.ano === ano && g.grupo === grupo).slice()
    .sort((x, y) => (FASE_ORD[x.fase] - FASE_ORD[y.fase]) || ((x.chave || 0) - (y.chave || 0)) || String(x.criado_em).localeCompare(String(y.criado_em)) || String(x.id).localeCompare(String(y.id)));
  const cont = {}, hist = {}, quem = {};
  // cada lote (chave da fase de grupos, semifinais, final) testa todas as combinações e fica com a mais equilibrada
  const lotes = [];
  js.forEach((g) => { const k = g.fase + ':' + (g.fase === 'grupos' ? g.chave : ''), l = lotes[lotes.length - 1]; if (l && l.k === k) l.js.push(g); else lotes.push({ k, js: [g] }); });
  for (const { js: lote } of lotes) {
    let melhor = null;
    const n = Math.min(lote.length, 14);
    for (let m = 0; m < 1 << n; m++) {
      const c = { ...cont }, h = {}, ps = new Set();
      let seguidas = 0;
      lote.forEach((g, i) => {
        const t = i < n && (m >> i) & 1 ? g.jogador_b : g.jogador_a;
        [g.jogador_a, g.jogador_b].forEach((p) => { ps.add(p); const ant = (h[p] || hist[p] || []).slice(-1)[0], agora = t === p; if (ant && agora) seguidas++; h[p] = (h[p] || (hist[p] || []).slice()).concat(agora); });
        c[t] = (c[t] || 0) + 1;
      });
      const v = [...ps].map((p) => c[p] || 0), nota = [Math.max(...v) - Math.min(...v), seguidas, hashTxt(lote.map((g) => g.id).join() + ':' + m)];
      if (!melhor || nota[0] < melhor.nota[0] || (nota[0] === melhor.nota[0] && (nota[1] < melhor.nota[1] || (nota[1] === melhor.nota[1] && nota[2] < melhor.nota[2])))) melhor = { m, nota, c, h };
    }
    lote.forEach((g, i) => { quem[g.id] = i < n && (melhor.m >> i) & 1 ? g.jogador_b : g.jogador_a; });
    Object.assign(cont, melhor.c); Object.assign(hist, melhor.h);
  }
  return quem;
}
function dadosFinals(ano, grupo) {
  const fz = S.finals.find((x) => x.ano === ano && x.grupo === grupo);
  const vg = S.fvagas.filter((v) => v.ano === ano && v.grupo === grupo).sort((x, y) => x.seed - y.seed);
  const js = S.fjogos.filter((j) => j.ano === ano && j.grupo === grupo);
  const t = [1, 2].map((c) => M.tabelaChave(vg.filter((v) => v.chave === c).map((v) => v.jogador), js.filter((j) => j.fase === 'grupos' && j.chave === c).map(pg)));
  return { fz, vg, js, t, semis: js.filter((j) => j.fase === 'semi'), final: js.find((j) => j.fase === 'final') };
}

let recarregando = null, recarregarTudo = false;
function recarregarDepois(p) {
  // placar, WO e curtida só mexem nos jogos do mês: recarrega só eles (bem menos dados quando tem muita gente); o resto recarrega tudo
  const soJogos = p && ((p.table === 'jogos' && p.eventType === 'UPDATE') || p.table === 'curtidas');
  if (!soJogos) recarregarTudo = true;
  clearTimeout(recarregando);
  recarregando = setTimeout(async () => {
    const tudo = recarregarTudo || !S.mesAtual; recarregarTudo = false;
    try {
      if (tudo) await carregar();
      else { const id = S.mesAtual.id; S.jogosPorMes = {}; S.jogos = await jogosDoMes(id, true); salvarCache(); }
      render(); lembrarFinals();
    } catch (e) { console.error(e); }
  }, 600 + Math.floor(Math.random() * 2400));   // espalha: com 100 pessoas abertas, não recarregam todas no mesmo instante
}

// ---------- regras de exibição ----------
// WO confirmado: vence quem não deu o WO (regra 2.6); anulado ou em análise: ninguém
function vencedor(g) { if (g.wo_de && g.wo_status !== undefined) return g.wo_status === 'confirmado' ? (g.wo_de === g.jogador_a ? g.jogador_b : g.jogador_a) : null; if (!g.sets) return null; const r = M.resultado(g.sets); return r.aVenceu ? g.jogador_a : g.jogador_b; }
// regra 8.1: quem está classificado abaixo traz as bolinhas
function trazBola(g) {
  if (!g || !g.jogador_b) return null;
  if (g.traz_bola) return g.traz_bola;
  const a = porId(g.jogador_a), b = porId(g.jogador_b);
  return ((a && a.posicao) || 9999) > ((b && b.posicao) || 9999) ? g.jogador_a : g.jogador_b;
}
const BOLINHA = (quem, g) => (trazBola(g) === quem ? ` <span role="img" title="Traz as bolinhas (regra 8.1)" aria-label="traz as bolinhas" style="display:inline-flex;vertical-align:-2px;margin:0 4px">${BOLA(15)}</span>` : '');
function placarTxt(sets) { return (sets || []).map(([a, b]) => a + '/' + b).join(' '); }
// pneu = set 6×0: sempre mostra o pneu depois do placar
const temPneu = (sets) => (sets || []).some(([a, b]) => (a === 6 && b === 0) || (a === 0 && b === 6));
// pneu desenhado (borracha com cravos, rodas cromadas); cada desenho tem ids próprios pros degradês
let PNEU_N = 0;
const PNEU = (t) => {
  const k = 'pn' + (++PNEU_N);
  const cravos = Array.from({ length: 20 }, (_, i) => `<path d="M29.2 1.6h5.6l-.9 5.2h-3.8z" fill="url(#${k}c)" transform="rotate(${i * 18} 32 32)"/>`).join('');
  const sulcos = Array.from({ length: 20 }, (_, i) => `<path d="M32 2.5v6" stroke="#0B0B0E" stroke-width="1.1" transform="rotate(${i * 18 + 9} 32 32)"/>`).join('');
  const raios = Array.from({ length: 5 }, (_, i) => `<path d="M29.6 20.5 Q32 18.6 34.4 20.5 L33.3 28 H30.7 Z" fill="url(#${k}r)" transform="rotate(${i * 72} 32 32)"/>`).join('');
  const parafusos = Array.from({ length: 5 }, (_, i) => `<circle cx="32" cy="28.6" r=".85" fill="#3B3F46" transform="rotate(${i * 72 + 36} 32 32)"/>`).join('');
  return `<svg class="pneu-gira" width="${t}" height="${t}" viewBox="0 0 64 64" aria-hidden="true"><defs>
    <radialGradient id="${k}b" cx=".5" cy=".5" r=".5"><stop offset=".62" stop-color="#2B2B31"/><stop offset=".86" stop-color="#1A1A1F"/><stop offset="1" stop-color="#0E0E11"/></radialGradient>
    <linearGradient id="${k}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3C3C44"/><stop offset="1" stop-color="#22222A"/></linearGradient>
    <linearGradient id="${k}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".45" stop-color="#C9CED6"/><stop offset="1" stop-color="#7D838E"/></linearGradient>
    <linearGradient id="${k}r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#E9ECF1"/><stop offset=".5" stop-color="#FFFFFF"/><stop offset="1" stop-color="#AEB3BC"/></linearGradient>
    <radialGradient id="${k}h" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#F4F6F9"/><stop offset="1" stop-color="#8E949E"/></radialGradient></defs>
    <circle cx="32" cy="32" r="31" fill="#121216" stroke="#ffffff" stroke-opacity=".14" stroke-width="1"/>${cravos}${sulcos}
    <circle cx="32" cy="32" r="25" fill="url(#${k}b)"/>
    <circle cx="32" cy="32" r="22.6" fill="none" stroke="#ffffff" stroke-opacity=".07" stroke-width="1"/>
    <path d="M12.5 22 A21.5 21.5 0 0 1 30 10.6" fill="none" stroke="#ffffff" stroke-opacity=".16" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="32" cy="32" r="16.5" fill="url(#${k}a)"/>
    <circle cx="32" cy="32" r="14.6" fill="#4A4F57"/>
    <circle cx="32" cy="32" r="14.6" fill="none" stroke="#2E3238" stroke-width="1"/>
    ${raios}
    <circle cx="32" cy="32" r="5.4" fill="url(#${k}h)" stroke="#6B717B" stroke-width=".8"/>${parafusos}
    <circle cx="32" cy="32" r="1.6" fill="#5A606A"/></svg>`;
};
const pneuTag = (sets, t = 16) => (temPneu(sets) ? ` <span title="Pneu (6×0)" style="display:inline-flex;vertical-align:-3px">${PNEU(t)}</span>` : '');
// troféu dourado + "VENCEDOR" embaixo do nome de quem ganhou
const TROFEU = (t) => `<svg width="${t}" height="${t}" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="ouroV" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF1A6"/><stop offset=".45" stop-color="#E8B923"/><stop offset="1" stop-color="#A8740E"/></linearGradient></defs><path d="M14 10c-6 0-7 9 1 11M34 10c6 0 7 9-1 11" fill="none" stroke="url(#ouroV)" stroke-width="3" stroke-linecap="round"/><path d="M14 6h20v4c0 9-4 15-10 16-6-1-10-7-10-16z" fill="url(#ouroV)"/><path d="M22 26h4l1 6h-6z" fill="url(#ouroV)"/><rect x="15" y="33" width="18" height="9" rx="2" fill="#5A3E0A"/><rect x="13" y="41" width="22" height="4" rx="2" fill="#3A2806"/></svg>`;
const VENCEU = '<span class="venc">' + TROFEU(17) + 'VENCEDOR</span>';
// placar em texto; quando teve pneu (6×0) vai em dourado
const placarOuro = (sets) => (temPneu(sets) ? `<span class="ouro">${esc(placarTxt(sets))}</span>` : esc(placarTxt(sets)));
const placarHTML = (sets) => placarOuro(sets) + pneuTag(sets);
// placar estilo TV: cada set num quadrinho (número da esquerda = jogador da esquerda), quem venceu o set em verde-limão
const placarTV = (sets, href) => {
  const cols = sets.map(([a, b], i) => `<span class="ptv-set"><small>${i === 2 ? 'TIE-BREAK' : i + 1 + 'º SET'}</small><span><b class="${a > b ? 'w' : ''}">${a}</b><i>–</i><b class="${b > a ? 'w' : ''}">${b}</b></span></span>`).join('');
  const tag = href ? 'a' : 'div';
  return `<${tag} class="ptv"${href ? ` href="${href}" aria-label="Placar ${esc(placarTxt(sets))}, tocar pra corrigir"` : ` aria-label="Placar ${esc(placarTxt(sets))}"`}><span class="ptv-l">PLACAR</span><span class="ptv-sets">${cols}</span>${temPneu(sets) ? `<span class="ptv-pneu" title="Pneu (6×0)">${PNEU(20)}<small>PNEU</small></span>` : ''}</${tag}>`;
};
function prazo() {
  if (!S.mesAtual) return null;
  const [a, m] = S.mesAtual.id.split('-').map(Number);
  const ultimo = new Date(a, m, 0).getDate();
  const hoje = new Date();
  const fim = new Date(a, m - 1, ultimo, 22, 0);
  const dias = Math.max(0, Math.ceil((fim - hoje) / 864e5));
  // barra do prazo: proporção do mês que já passou (cheia depois do prazo, vazia antes de o mês começar)
  const ini = new Date(a, m - 1, 1), pct = Math.min(100, Math.max(0, Math.round(((hoje - ini) / (fim - ini)) * 100)));
  return { texto: ultimo + '/' + String(m).padStart(2, '0') + ' às 22h', dias: hoje > fim ? 'Prazo encerrado' : dias <= 1 ? 'Último dia!' : 'Faltam ' + dias + ' dias', pct };
}
const FRASES_V = ['Missão cumprida! Você venceu este mês.', 'Vitória na barragem. Sobe no ranking!', 'Boa! Venceu o jogo do mês.'];
const FRASES_D = ['Faz parte. Treina esse backhand e volta mais forte.', 'Não foi dessa vez. Mês que vem tem revanche.', 'Derrota hoje, mas ainda somou pontos.'];

// ---------- telas ----------
// menu de quadradinhos do início (cada um vê só o que pode abrir)
const menuHtml = () => `<nav class="menu" aria-label="Menu">${MENU.filter((t) => (!foraDoRanking() || LIVRE_FORA.includes(t.nome)) && (!soTorneio() || LIVRE_TORNEIO.includes(t.nome))).map((t) => `<${t.href ? 'a' : 'button'} class="tile${t.cls ? ' ' + t.cls : ''}" ${t.href ? `href="${t.href()}"${t.fora ? ' target="_blank" rel="noopener"' : ''}` : `data-acao="embreve"`}>${t.novo && t.novo() ? '<span class="novo">NOVO</span>' : ''}<span class="ic">${t.ic}</span>${t.rotulo ? t.rotulo() : t.nome}</${t.href ? 'a' : 'button'}>`).join('')}</nav>`;
// início do morador (conta só de torneio): só os torneios, o perfil e o fale conosco; nada do ranking
function telaInicioTorneio() {
  return `
  <header class="topo">
    <div class="topo-linha">
      ${botaoEu(S.eu)}
      <button class="logo-btn" data-acao="abertura" aria-label="Ver a abertura de novo"><img src="icones/logo.png" alt="Galera da Raquete Portal do Lago"></button>
      <div class="sino-box">${S.novaVersao ? BTN_ATUALIZAR : ''}<span style="width:44px"></span></div>
    </div>
    <h1 class="titulo">Portal do Lago Open de Tênis</h1>
    <p class="sub-ranking">TORNEIOS</p>
  </header>
  ${!S.eu.senha_trocada && !lembreteFechado() ? `<div class="lembrete" role="note"><a href="#/senha">🔒 Você ainda usa a senha inicial. <u>Trocar agora</u></a><button type="button" data-acao="fecharLembrete" aria-label="Fechar o lembrete">✕</button></div>` : ''}
  ${menuHtml()}`;
}
function telaInicio() {
  const { geral } = posicoes();
  let vsFin = '', cabFin = null;
  const eu = S.eu;
  const meu = eu && eu.ativo && S.jogos.find((g) => g.jogador_a === eu.id || g.jogador_b === eu.id);
  const p = prazo();
  let corpo;
  if (eu.so_torneio && !eu.joga) {
    const abertos = torneiosIds().filter((id) => torneioAberto(id) && torneioCfg(id).aberto);
    corpo = `<div class="resultado" style="flex-direction:column;align-items:stretch;gap:10px"><div><b class="cond" style="font-size:18px">Bem-vindo, ${esc(eu.nome.split(' ')[0])}!</b><div class="dica">Sua conta é de morador: você participa dos torneios do Portal do Lago, sem entrar no ranking.</div></div>
      <a class="btn btn-bola" href="${abertos.length === 1 ? '#/torneio/' + abertos[0] : '#/torneios'}">${abertos.length ? 'Fazer minha inscrição' : 'Ver os torneios'}</a></div>`;
  } else if (!eu.joga) {
    corpo = `<div class="resultado"><div style="flex-grow:1"><b class="cond" style="font-size:18px">Conta da coordenação</b><div class="dica">Você não entra no ranking. Use o Admin pelo botão ☰.</div></div></div>`;
  } else if (!eu.ativo) {
    corpo = `<div class="resultado" style="flex-direction:column;align-items:stretch;gap:10px"><div><b class="cond" style="font-size:18px">Você está fora do ranking</b><div class="dica">Quer voltar? A coordenação define seu grupo e sua posição.</div></div>
      <button class="btn btn-bola" data-acao="pedirVolta">Quero voltar ao ranking</button></div>`;
  } else if (!S.mesAtual && minhaVaga() && (S.finals.find((x) => x.ano === anoFinals() && x.grupo === minhaVaga().grupo) || {}).fase !== 'encerrado') {
    const v = minhaVaga(), fz = S.finals.find((x) => x.ano === v.ano && x.grupo === v.grupo);
    // meu jogo do Finals no mesmo layout do jogo do mês: o próximo sem placar; se não tiver, o último que joguei
    const meus = S.fjogos.filter((g) => g.ano === v.ano && g.grupo === v.grupo && (g.jogador_a === eu.id || g.jogador_b === eu.id))
      .sort((x, y) => (FASE_ORD[x.fase] - FASE_ORD[y.fase]) || String(x.criado_em).localeCompare(String(y.criado_em)) || String(x.id).localeCompare(String(y.id)));
    const daFase = meus.filter((g) => g.fase === fz.fase), pend = daFase.filter((g) => !g.sets);
    // não passou de fase: a tela "congela" nos últimos resultados e só acompanha o que vem
    const eliminado = fz.fase !== 'grupos' && meus.length > 0 && !meus.some((g) => g.fase === fz.fase);
    cabFin = { tit: 'FINALS ' + v.ano, chip: 'Grupo ' + v.grupo + ' · Chave ' + v.chave };
    if (meus.length) {
      // um "cartão" por jogo, lado a lado: arrasta pro lado pra ver/gravar cada um
      const slide = (fg) => {
        const adv = porId(fg.jogador_a === eu.id ? fg.jogador_b : fg.jogador_a), ven = fg.sets ? vencedor(fg) : null, meuLado = fg.jogador_a === eu.id;
        const sets = fg.sets ? (meuLado ? fg.sets : fg.sets.map(([x, y]) => [y, x])) : null;
        const grupoDaFase = meus.filter((x) => x.fase === fg.fase);
        const etapa = fg.fase === 'grupos' ? 'JOGO ' + (grupoDaFase.indexOf(fg) + 1) + ' DE ' + grupoDaFase.length : fg.fase === 'semi' ? 'SEMIFINAL' : 'FINAL';
        const sub = fg.sets ? (ven === eu.id ? 'VITÓRIA' : 'DERROTA') : etapa;
        const pode = fz.fase === fg.fase && !gravadoPorOutro(fg), bola = !fg.sets && bolasFinals(v.ano, v.grupo)[fg.id];
        const link = !fg.sets && adv && zap(adv.celular, 'E aí, bora marcar nosso jogo do Finals?');
        return `<div class="fin-slide" role="group" aria-label="${esc(etapa)}: você contra ${esc(adv ? adv.nome : '?')}">
          <div class="vs">
            <div class="lado">${avatar(eu, AV_VS)}<b>${esc(eu.nome)}</b><small style="font-size:11px;color:var(--bola)">${esc(fg.fase === 'grupos' ? etapa.charAt(0) + etapa.slice(1).toLowerCase() : FASES[fg.fase])}</small></div>
            <div class="lado"><span class="fin-vs-tag">FINALS</span><span class="vs-txt" aria-hidden="true">VS</span>${fg.sets
              ? `<small class="${ven === eu.id ? '' : 'derrota-pisca'}" style="font-size:10px;letter-spacing:1px;color:rgba(255,255,255,.6)">${ven === eu.id ? 'VITÓRIA' : 'DERROTA'}</small><b class="cond" style="font-size:15px;letter-spacing:.5px;color:#fff;white-space:nowrap">${fg.wo_de ? 'WO' : placarOuro(sets) + pneuTag(sets, 14)}</b>${fg.wo_de ? `<small style="font-size:10px;color:rgba(255,255,255,.6)">${fg.wo_de === eu.id ? 'você deu WO' : 'WO de ' + esc(adv ? adv.nome : '?')}</small>` : ''}`
              : `<small class="brilho" style="font-size:10px;letter-spacing:1px;color:rgba(255,255,255,.6)">${bola === eu.id ? 'VOCÊ TRAZ AS BOLAS' : 'ELE TRAZ AS BOLAS'}</small>`}</div>
            <div class="lado">${avatar(adv, AV_VS)}<b>${esc(adv ? adv.nome : '?')}</b><small style="font-size:11px;color:rgba(255,255,255,.7)">Grupo ${esc(v.grupo)}</small></div>
          </div>
          ${!fg.sets ? `<div class="acoes" style="grid-template-columns:1fr 1fr">
            ${link ? `<a class="btn btn-zap" href="${esc(link)}" target="_blank" rel="noopener">WhatsApp</a>` : `<button class="btn btn-linha" disabled title="Adversário sem celular cadastrado">Sem celular</button>`}
            ${pode ? `<a class="btn btn-bola" href="#/fplacar/${fg.id}">Gravar placar</a>` : '<button class="btn btn-linha" disabled>Aguardando a fase</button>'}</div>
            ${pode ? `<a href="#/fwo/${fg.id}" style="display:block;text-align:center;margin-top:8px;font-size:13px;font-weight:600;color:#FFB4B4">Não vai dar pra jogar? Registrar WO</a>` : ''}`
            : `<div class="acoes" style="grid-template-columns:1fr${pode ? ' 1fr' : ''}"><a class="btn btn-linha" href="#/finals">Ver chave</a>${pode ? `<a class="btn btn-linha" href="#/${fg.wo_de ? 'fwo' : 'fplacar'}/${fg.id}">${fg.wo_de ? 'Ver WO' : 'Corrigir'}</a>` : ''}</div>`}
        </div>`;
      };
      const ini = Math.max(0, meus.indexOf(pend[0] || meus[meus.length - 1]));
      vsFin = `<div class="fin-carrossel" data-ini="${ini}" tabindex="0" aria-label="Seus jogos do Finals (arraste pro lado)">${meus.map(slide).join('')}</div>
        ${meus.length > 1 ? `<div class="fin-pontos" aria-hidden="true">${meus.map((g, i) => `<i class="${i === ini ? 'on' : ''}${g.sets ? ' feito' : ''}"></i>`).join('')}</div>` : ''}
        <div class="fin-dica">${eliminado ? `<b style="color:#fff">🏁 Sua participação no Finals ${v.ano} terminou.</b> Seus resultados ficam aqui; acompanhe ${fz.fase === 'semi' ? 'as semifinais e a final' : 'a final'} na chave.`
          : (meus.length > 1 ? '◀ arraste pro lado pros outros jogos ▶ · ' : '') + (pend.length ? pend.length + (pend.length === 1 ? ' jogo pendente' : ' jogos pendentes') : fz.fase === 'grupos' ? 'fase de grupos concluída · as semifinais saem sozinhas' : fz.fase === 'final' ? 'final jogada · bônus já no ranking' : 'aguardando a outra semifinal')}</div>`;
      corpo = '';
    } else corpo = `<div class="resultado"><div style="flex-grow:1;min-width:0"><b class="cond" style="font-size:18px">Você está no Finals!</b><div class="dica">Grupo ${esc(v.grupo)} · Chave ${v.chave} · ${esc(FASES[fz.fase])}</div></div><a class="btn btn-bola" href="#/finals" style="height:44px;padding:0 14px;font-size:13px">Ver jogos</a></div>`;
  } else if (perguntaTemporada()) {
    const t = blocoTemporada(eu, geral); var vsTemp = t.vs;
    corpo = t.corpo;   // campeões só no carrossel e no ícone Campeões
  } else if (!S.mesAtual && campeoes()) {
    corpo = `<div class="resultado"><div style="flex-grow:1;min-width:0"><b class="cond" style="font-size:18px">Temporada ${campeoes().ano} encerrada</b><div class="dica">O ranking ${campeoes().ano + 1} vem aí.</div></div><a class="btn btn-bola" href="#/campeoes" style="height:44px;padding:0 14px;font-size:13px">Lendas do Portal</a></div>`;
  } else if (!S.mesAtual) {
    const fin = /-1[0-2]$/.test(S.meses[0] ? S.meses[0].id : '') && S.finals.some((f) => f.ano === anoRanking());
    corpo = fin ? `<div class="resultado"><div style="flex-grow:1;min-width:0"><b class="cond" style="font-size:18px">Época do Finals 🏆</b><div class="dica">O ranking ${anoRanking()} acabou em outubro. Acompanhe os jogos e os resultados do Finals.</div></div><a class="btn btn-bola" href="#/finals" style="height:44px;padding:0 14px;font-size:13px">Ver Finals</a></div>`
      : `<div class="resultado"><div style="flex-grow:1"><b class="cond" style="font-size:18px">Aguardando a coordenação</b><div class="dica">Os jogos do mês aparecem aqui quando o mês for aberto.</div></div></div>`;
  } else if (meu && !meu.jogador_b) {
    corpo = `<div class="resultado"><div style="flex-grow:1"><b class="cond" style="font-size:18px">Standby do mês: +25 pontos</b><div class="dica">Número ímpar de jogadores e você ficou sem adversário (regra 2.2).</div></div></div>`;
  } else if (!meu) {
    corpo = `<div class="resultado"><div style="flex-grow:1"><b class="cond" style="font-size:18px">${eu.standby ? 'Você está em standby' : 'Sem jogo neste mês'}</b><div class="dica">${eu.standby ? 'Desligue o standby no seu perfil para voltar na próxima rodada.' : 'Fale com a coordenação se achar que é um erro.'}</div></div></div>`;
  }
  let vs = typeof vsTemp === 'string' ? vsTemp : vsFin, ultimo = null;
  // sem mês aberto: o último jogo da pessoa no mesmo layout do jogo do mês (fica mais bonito que a tela vazia)
  if (!vs && !S.mesAtual && eu.joga && eu.ativo) {
    ultimo = (S.ultJogos || []).find((g) => g.jogador_b && (g.jogador_a === eu.id || g.jogador_b === eu.id)) || null;
    if (ultimo) {
      const adv = porId(ultimo.jogador_a === eu.id ? ultimo.jogador_b : ultimo.jogador_a), v = vencedor(ultimo);
      const sub = ultimo.wo_de ? 'WO · ' + (ultimo.wo_status === 'anulado' ? 'ANULADO' : v === eu.id ? 'VITÓRIA' : 'DERROTA') : ultimo.sets ? (v === eu.id ? 'VITÓRIA' : 'DERROTA') : 'SEM PLACAR';
      const meuLado = ultimo.jogador_a === eu.id, sets = ultimo.sets ? (meuLado ? ultimo.sets : ultimo.sets.map(([x, y]) => [y, x])) : null;
      vs = `<div class="vs">
      <div class="lado">${avatar(eu, AV_VS)}<b>${esc(eu.nome)}</b><small style="font-size:11px;color:var(--bola)">${geral[eu.id] || '–'}º lugar</small></div>
      <div class="lado"><span class="vs-txt" aria-hidden="true">VS</span><small class="${/DERROTA$/.test(sub) ? 'derrota-pisca' : ''}" style="font-size:10px;letter-spacing:1px;color:${v === eu.id ? 'var(--bola)' : 'rgba(255,255,255,.6)'};font-weight:700">${esc(sub)}</small>${sets && !ultimo.wo_de ? `<b class="cond" style="font-size:15px;letter-spacing:.5px;color:#fff;white-space:nowrap">${placarOuro(sets)}${pneuTag(sets, 14)}</b>` : ''}</div>
      <div class="lado">${avatar(adv, AV_VS)}<b>${esc(adv ? adv.nome : '?')}</b><small style="font-size:11px;color:rgba(255,255,255,.7)">${(adv && geral[adv.id]) || '–'}º lugar</small></div>
    </div>`;
    }
  }
  if (meu && meu.jogador_b) {
    const adv = porId(meu.jogador_a === eu.id ? meu.jogador_b : meu.jogador_a);
    const v = vencedor(meu);
    const sub = meu.wo_de ? 'WO · ' + (meu.wo_status === 'aguardando' ? 'AGUARDANDO' : meu.wo_status === 'anulado' ? 'CONTESTADO' : v === eu.id ? 'VITÓRIA' : 'DERROTA') : meu.sets ? (v === eu.id ? 'VITÓRIA' : 'DERROTA') : (trazBola(meu) === eu.id ? 'VOCÊ TRAZ AS BOLAS' : 'ELE TRAZ AS BOLAS');
    vs = `<div class="vs">
      <div class="lado">${avatar(eu, AV_VS)}<b>${esc(eu.nome)}${BOLINHA(eu.id, meu)}</b><small style="font-size:11px;color:var(--bola)">${geral[eu.id] || '–'}º lugar</small></div>
      <div class="lado"><span class="vs-txt" aria-hidden="true">VS</span><small class="${/DERROTA$/.test(sub) ? 'derrota-pisca' : meu.sets || meu.wo_de ? '' : 'brilho'}" style="font-size:10px;letter-spacing:1px;color:rgba(255,255,255,.6)">${esc(sub)}</small>${meu.sets && !meu.wo_de ? `<b class="cond" style="font-size:15px;letter-spacing:.5px;color:#fff;white-space:nowrap">${placarOuro(meu.sets)}${pneuTag(meu.sets, 14)}</b>` : ''}</div>
      <div class="lado">${avatar(adv, AV_VS)}<b>${esc(adv ? adv.nome : '?')}${BOLINHA(adv && adv.id, meu)}</b><small style="font-size:11px;color:rgba(255,255,255,.7)">${(adv && geral[adv.id]) || '–'}º lugar</small></div>
    </div>`;
    if (meu.wo_de && meu.wo_status === 'aguardando' && meu.wo_de === eu.id) {
      corpo = `<div class="resultado" style="flex-direction:column;align-items:stretch;gap:8px"><div><b class="cond" style="font-size:18px;color:var(--verm)">${esc(adv ? adv.nome : '?')} lançou WO pra você</b><div class="dica">${esc(meu.wo_obs || '')}</div></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" data-acao="woResp" data-v="confirmado" data-id="${meu.id}">Aceitar</button><button class="btn btn-roxo" data-acao="woResp" data-v="anulado" data-id="${meu.id}">Contestar</button></div>
        <span class="dica" style="font-size:11px">Contestar = 0 pontos pros dois (regra 2.7). Sem resposta até o fim do mês, vale o WO.</span></div>`;
    } else if (meu.wo_de) {
      corpo = `<div class="resultado"><div style="flex-grow:1;min-width:0"><b class="cond" style="font-size:18px">${esc(woTxt(meu))}</b><div class="dica">${meu.wo_status === 'aguardando' ? 'Esperando ' + esc(adv ? adv.nome : '?') + ' aceitar ou contestar.' : meu.wo_status === 'anulado' ? 'Contestado: zero pontos para os dois (regra 2.7).' : meu.wo_de === eu.id ? 'Você não soma pontos neste mês.' : 'Você ganha ' + M.pontosWO(meu.mes) + ' pontos.'}</div></div>
        <a class="btn btn-linha" href="#/wo/${meu.id}" style="height:44px;padding:0 12px;font-size:13px">Ver</a></div>`;
    } else if (!meu.sets) {
      const link = adv && zap(adv.celular, 'E aí, bora marcar nosso jogo do ranking?');
      corpo = `<div class="acoes" style="grid-template-columns:1fr 1fr 52px">
        ${link ? `<a class="btn btn-zap" href="${esc(link)}" target="_blank" rel="noopener">WhatsApp</a>` : `<button class="btn btn-linha" disabled title="Adversário sem celular cadastrado">Sem celular</button>`}
        <a class="btn btn-bola" href="#/placar/${meu.id}">Gravar placar</a>
        <a class="btn btn-linha" href="#/wo/${meu.id}" aria-label="Não vou poder jogar (WO)" title="WO" style="padding:0;flex-direction:column;gap:0;font-size:10px;font-weight:800;color:var(--verm)">${IC_WO}<span>WO</span></a></div>`;
    } else {
      const venci = v === eu.id, k = new Date().getMonth() % 3;
      corpo = `<div class="resultado">
        <div style="flex-grow:1;min-width:0"><b class="cond" style="font-size:20px;color:${venci ? 'var(--verde)' : 'var(--verm)'}">${venci ? 'Parabéns, ' + esc(eu.nome) + '!' : 'Você perdeu, bracinho de dinossauro!'}</b>${venci ? '' : dino(derrotasSeguidas(eu.id))}
        <div class="dica">${esc(venci ? FRASES_V[k] : FRASES_D[k])}</div>${venci && (S.curtidas[meu.id] || []).length ? `<div class="curtir" style="margin-top:6px"><span class="curtir-b on">${CORACAO} ${S.curtidas[meu.id].length}</span><small>curtiram sua vitória</small></div>` : ''}</div>
        ${gravadoPorOutro(meu) ? '' : `<a class="btn btn-linha" href="#/placar/${meu.id}" style="height:44px;padding:0 12px;font-size:13px">Corrigir</a>`}</div>`;
    }
  }
  const naoLidos = avisosNaoLidos();
  return `
  <header class="topo">
    <div class="topo-linha">
      ${botaoEu(eu)}
      <button class="logo-btn" data-acao="abertura" aria-label="Ver a abertura de novo"><img src="icones/logo.png" alt="Galera da Raquete Portal do Lago"></button>
      <div class="sino-box">${S.novaVersao ? BTN_ATUALIZAR : ''}${foraDoRanking() ? '<span style="width:44px"></span>' : `<a class="ic-btn" href="#/avisos" aria-label="Avisos da coordenação"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>${naoLidos ? `<span class="badge" aria-label="${naoLidos} aviso(s) novo(s)">${naoLidos > 9 ? '9+' : naoLidos}</span>` : ''}</a>`}</div>
    </div>
    <div class="titulo-box"><h1 class="titulo">Portal do Lago Open de Tênis</h1>
    ${(() => { const t = 'RANKING ' + anoTela(); return `<p class="sub-ranking sub-esticado" aria-label="${t}">${[...t].map((c) => `<span aria-hidden="true">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</p>`; })()}</div>
  </header>
  <section class="jogo" aria-label="Seu jogo do mês">
    <div class="jogo-top"><b class="cond" style="font-size:14px;letter-spacing:2px;color:var(--bola)">${cabFin ? cabFin.tit : perguntaTemporada() && eu.ativo && eu.joga ? 'RANKING ' + (anoRanking() + 1) : ultimo ? 'ÚLTIMO JOGO' : !S.mesAtual && campeoes() ? 'FIM DE TEMPORADA' : 'JOGO DO MÊS'}</b><span class="chip">${cabFin ? esc(cabFin.chip) : `Grupo ${esc(eu.grupo)} · ${S.mesAtual ? esc(MESES[Number(S.mesAtual.id.slice(5)) - 1]) : ultimo ? esc(MESES[Number(ultimo.mes.slice(5)) - 1]) : '—'}`}</span></div>
    ${vs}
    ${p && meu && meu.jogador_b ? `<div style="padding:0 14px 8px"><div style="display:flex;justify-content:space-between;font-size:11px;color:rgba(255,255,255,.75)"><span>Prazo: até ${p.texto}</span><b style="color:var(--bola)">${p.dias}</b></div>
      <div class="barra" aria-hidden="true"><i style="width:${p.pct}%"></i><svg style="left:${p.pct}%" width="18" height="18" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#D8F145" stroke="#1A0D33" stroke-width="1.5"/><path d="M3 4.5c4 1.5 6 3.5 6 5.5s-2 4-6 5.5M17 4.5c-4 1.5-6 3.5-6 5.5s2 4 6 5.5" fill="none" stroke="#1A0D33" stroke-width="1.5" stroke-linecap="round"/></svg></div></div>` : '<div style="height:8px"></div>'}
    ${S.dinoTeste ? corpoDinoTeste() : corpo || ''}
  </section>
  ${cardFinals()}
  ${!eu.senha_trocada && !lembreteFechado() ? `<div class="lembrete" role="note"><a href="#/senha">🔒 Você ainda usa a senha inicial. <u>Trocar agora</u></a><button type="button" data-acao="fecharLembrete" aria-label="Fechar o lembrete">✕</button></div>` : ''}
  ${menuHtml()}
  ${avisoCobranca()}
  <div id="carrossel"></div>
  ${comDesconto().length ? `<a class="desc-link" href="#/descontos"><span class="desc-ic" aria-hidden="true">%</span><span><b class="cond">DESCONTOS DA GALERA</b><small>${comDesconto().length} ${comDesconto().length === 1 ? 'patrocinador dá' : 'patrocinadores dão'} desconto pra quem é da Galera</small></span><span aria-hidden="true" style="margin-left:auto;font-size:20px">›</span></a>` : ''}
  <div class="faixa" role="marquee" aria-label="Notícias do ranking"><div class="tk">${faixa()}<span class="tk2" aria-hidden="true">${faixa()}</span></div></div>`;
}

// Lembrete da senha inicial: some por 7 dias ao fechar; nunca obriga a trocar.
function lembreteFechado() {
  try { return Date.now() - Number(localStorage.getItem('lembrete-senha') || 0) < 7 * 864e5; } catch (e) { return true; }
}

// prévia do dino na própria tela inicial (Admin › Ver o dino crescendo): só neste aparelho, nada salvo
function corpoDinoTeste() {
  const n = S.dinoTeste;
  return `<div class="resultado" style="flex-direction:column;align-items:stretch;gap:8px">
    <div style="min-width:0"><span class="tag" style="background:var(--bola);color:var(--noite)">PRÉVIA · SÓ VOCÊ VÊ</span>
      <b class="cond" style="display:block;margin-top:6px;font-size:20px;color:var(--verm)">Você perdeu, bracinho de dinossauro!</b>${dino(n)}
</div>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px">
      <button type="button" class="btn btn-linha" style="font-size:12px;padding:0 6px" data-acao="dinoMais">+1 derrota</button>
      <button type="button" class="btn btn-linha" style="font-size:12px;padding:0 6px" data-acao="dinoGanhou">Ganhou</button>
      <button type="button" class="btn btn-linha" style="font-size:12px;padding:0 6px" data-acao="dinoSair">Sair</button></div></div>`;
}
// derrotas seguidas no ranking (do mês mais recente pra trás; para na 1ª vitória). WO dado conta como derrota
function derrotasSeguidas(id) {
  const meus = S.jogos.filter((g) => (g.jogador_a === id || g.jogador_b === id) && vencedor(g))
    .sort((a, b) => (a.mes < b.mes ? 1 : a.mes > b.mes ? -1 : 0));
  let n = 0;
  for (const g of meus) { if (vencedor(g) === id) break; n++; }
  return n;
}
// dinossauro verde andando (desenho próprio) pra quem perdeu: um pouco maior, e cresce a cada derrota seguida (até ganhar)
function dino(n) {
  const k = Math.min(1 + 0.4 * (Math.max(1, n) - 1), 3), w = Math.round(64 * k), h = Math.round(w * 35 / 48);
  return DINO.replace('<div class="dino-trilha" aria-hidden="true">', `<div class="dino-trilha" aria-hidden="true" style="--dw:${w}px;height:${h + 2}px">`).replace('width="48" height="35"', `width="${w}" height="${h}"`)
;
}
const DINO = `<div class="dino-trilha" aria-hidden="true"><span class="dino"><svg viewBox="0 0 64 46" width="48" height="35">
  <path d="M6 30c6 1 12-2 16-6l3 9c-6 2-13 1-19-3z" fill="#2E8B3E"/>
  <ellipse cx="30" cy="27" rx="13" ry="10" fill="#3DA94F"/>
  <path d="M36 21c1-7 4-12 10-13h7c4 0 6 3 6 6v3c0 2-2 3-4 3h-6l-1 4z" fill="#3DA94F"/>
  <path d="M48 18h9" stroke="#1F5E2A" stroke-width="1.4" stroke-linecap="round"/>
  <circle cx="51" cy="11.5" r="1.6" fill="#10240F"/>
  <path d="M38 27l4 2" stroke="#2E8B3E" stroke-width="2.6" stroke-linecap="round"/>
  <g class="dino-raq"><path d="M42 29l5 2.2" stroke="#8B5A2B" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="52.5" cy="33.6" rx="4.6" ry="6" transform="rotate(-62 52.5 33.6)" fill="#F4F1E8" fill-opacity=".35" stroke="#E5484D" stroke-width="1.6"/><path d="M48.6 31.6l7.8 4M50.2 29.6l4.8 7.8M52.4 29l2.6 8.6" stroke="#E5484D" stroke-width=".5" opacity=".8"/><circle cx="58.5" cy="27" r="1.9" fill="#D8F145" stroke="#9BB52A" stroke-width=".5"/></g>
  <path d="M24 19l2-3 2 3 2-3 2 3" stroke="#2E8B3E" stroke-width="1.6" fill="none" stroke-linejoin="round"/>
  <g class="dino-p1"><path d="M26 34v8h4" stroke="#2E8B3E" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
  <g class="dino-p2"><path d="M34 34v8h4" stroke="#2E8B3E" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
</svg></span></div>`;
const IC_WO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".12"/><path d="M5.6 5.6l12.8 12.8"/></svg>';
const woTxt = (g) => 'WO de ' + ((porId(g.wo_de) || {}).nome || '?') + ' · ' + (g.wo_motivo === 'lesao' ? 'lesão' : 'não comparecimento') + (g.wo_status === 'aguardando' ? ' (aguardando resposta)' : g.wo_status === 'anulado' ? ' (contestado)' : '');
// WO na lista de jogos: etiqueta, quem levou e a justificativa, tudo junto
const woBloco = (g, editar) => {
  const quem = esc((porId(g.wo_de) || {}).nome || '?');
  return `<div class="wo-bloco">
    <div class="wo-linha"><span class="tag" style="background:#FDECEC;color:var(--verm)">WO · ${g.wo_motivo === 'lesao' ? 'LESÃO' : 'AUSÊNCIA'}${g.wo_status === 'aguardando' ? ' · AGUARDANDO' : g.wo_status === 'anulado' ? ' · CONTESTADO' : ''}</span>
      <span>${editar ? `<a href="#/wo/${g.id}">de ${quem}</a>` : 'de ' + quem}</span></div>
    ${g.wo_obs ? `<p class="wo-obs">“${esc(g.wo_obs)}”</p>` : ''}</div>`;
};
// WO no Finals: vale na hora (sem aceitar/contestar); quem lançou ou a coordenação desfaz enquanto a fase estiver aberta
const woTxtF = (g) => 'WO de ' + ((porId(g.wo_de) || {}).nome || '?') + ' · ' + (g.wo_motivo === 'lesao' ? 'lesão' : 'não comparecimento');
const woBlocoF = (g, editar) => `<div class="wo-bloco">
    <div class="wo-linha"><span class="tag" style="background:#FDECEC;color:var(--verm)">WO · ${g.wo_motivo === 'lesao' ? 'LESÃO' : 'AUSÊNCIA'}</span>
      <span>${editar ? `<a href="#/fwo/${g.id}">de ${esc((porId(g.wo_de) || {}).nome || '?')}</a>` : 'de ' + esc((porId(g.wo_de) || {}).nome || '?')}</span></div>
    ${g.wo_obs ? `<p class="wo-obs">“${esc(g.wo_obs)}”</p>` : ''}</div>`;
// botão do topo (três traços): abre o Meu perfil (na coordenação, o perfil tem o atalho do Admin)
const botaoEu = (eu) => `<a class="ic-btn" href="#/perfil" aria-label="${eu && eu.admin ? 'Meu perfil e Admin' : 'Meu perfil'}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></a>`;
const IC = (d) => `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// selo "NOVO" no Rei do Pneu: some quando a pessoa abre a tela (ou em fev/2027)
const novidadeRei = () => { if (hojeISO() > '2027-01-31') return false; try { return !localStorage.getItem('viu-rei-pneu'); } catch (e) { return true; } };
const MENU = [
  { nome: 'Lendas do Portal', cls: 'tile-camp', rotulo: () => '<span class="tile-ouro">Lendas do Portal</span>', href: () => '#/campeoes', ic: TROFEU(30) },
  { nome: 'Jogos do ranking', href: () => '#/jogos', ic: IC('<ellipse cx="8.3" cy="7.6" rx="3.9" ry="5" transform="rotate(-35 8.3 7.6)" fill="currentColor" fill-opacity=".18"/><path d="M10.9 11.6l7.6 8.6"/><ellipse cx="15.7" cy="7.6" rx="3.9" ry="5" transform="rotate(35 15.7 7.6)" fill="currentColor" fill-opacity=".18"/><path d="M13.1 11.6l-7.6 8.6"/><circle cx="12" cy="19.6" r="1.6" fill="currentColor" stroke="none"/>') },
  { nome: 'Pontuação', href: () => '#/ranking', ic: IC('<path d="M12 1.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2L8.8 3.8l2.2-.3z" fill="currentColor" stroke="none"/><rect x="9" y="8.5" width="6" height="12.5" rx="1" fill="currentColor" fill-opacity=".3"/><rect x="2.5" y="12" width="6.5" height="9" rx="1" fill="currentColor" fill-opacity=".12"/><rect x="15" y="14.5" width="6.5" height="6.5" rx="1" fill="currentColor" fill-opacity=".12"/>') },
  { nome: 'Programação', rotulo: () => 'Programação ' + anoProg(), href: () => '#/programacao', ic: IC('<rect x="3" y="5" width="18" height="16" rx="3" fill="currentColor" fill-opacity=".12"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="12" cy="15.5" r="3" fill="currentColor" fill-opacity=".35"/>') },
  { nome: 'Rei do Pneu', rotulo: () => '<span class="rei-l"><span class="rei">Rei</span> do Pneu</span>', novo: () => novidadeRei(), href: () => '#/resumo', ic: PNEU(30) },
  { nome: 'Desafio', rotulo: () => 'Desafio ' + anoDesafio(), href: () => '#/desafio', ic: IC('<rect x="3.5" y="9" width="17" height="11.5" rx="2" fill="currentColor" fill-opacity=".14"/><path d="M2.5 9h19v3.5h-19zM12 9v11.5"/><path d="M12 9c-1.5-3.6-5.6-4.6-5.6-2.1C6.4 8.6 9.8 9 12 9zm0 0c1.5-3.6 5.6-4.6 5.6-2.1C17.6 8.6 14.2 9 12 9z"/>') },
  { nome: 'Fale conosco', fora: true, href: () => zap(S.config.fale_conosco, 'Olá! Tenho uma dúvida ou sugestão sobre o app do ranking:') || '#/', ic: '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2a9.6 9.6 0 0 0-8.3 14.5L2.4 21.6l5-1.3A9.6 9.6 0 1 0 12 2.2z" fill="#25D366"/><path d="M9.1 7.3c-.2-.5-.4-.5-.6-.5h-.5c-.2 0-.5.1-.7.3-.3.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.9 4.5 4 2.2.9 2.7.7 3.2.6.5 0 1.6-.6 1.8-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3l-1.9-.9c-.3-.1-.4-.1-.6.1l-.8 1c-.2.2-.3.2-.6.1a7.7 7.7 0 0 1-3.8-3.3c-.3-.5.3-.5.8-1.6.1-.2 0-.3 0-.5l-.9-2.3z" fill="#fff"/></svg>' },
  { nome: 'Torneios', rotulo: () => (finalsAgora() ? '<span class="tile-tag" aria-label="Torneios: Finals rolando">FINALS</span>' : algumTorneioAberto() ? '<span class="tile-tag" aria-label="Torneios: inscrições abertas">INSCRIÇÕES</span>' : 'Torneios'), href: () => '#/torneios', ic: TROFEU(26) },
  { nome: 'Regulamento', href: () => '#/regulamento', ic: IC('<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H19v15H5.5A1.5 1.5 0 0 0 4 19.5z" fill="currentColor" fill-opacity=".14"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H19v-3"/><path d="M8.5 10.5l2 2 4-4.5"/>') }
];

// quem saiu do ranking (e não é da coordenação) só vê o próprio perfil e o básico; o banco também não entrega os dados do grupo
const foraDoRanking = () => !!(S.eu && !S.eu.ativo && !S.eu.admin);
const LIVRE_FORA = ['Meu perfil', 'Programação', 'Fale conosco', 'Regulamento'];
const ROTAS_FORA = ['', 'perfil', 'senha', 'privacidade', 'termos', 'regulamento', 'programacao', 'descontos'];
// morador (conta só de torneio): só os torneios e o próprio perfil; não vê nada do ranking (quem é do ranking vê tudo)
const soTorneio = () => !!(S.eu && S.eu.so_torneio && !S.eu.admin);
const LIVRE_TORNEIO = ['Meu perfil', 'Torneios', 'Fale conosco'];
const ROTAS_TORNEIO = ['', 'perfil', 'senha', 'privacidade', 'termos', 'torneios', 'torneio', 'duplas', 'tplacar'];

function faixa() {
  if (foraDoRanking() || soTorneio()) return '<span><b>GALERA DA RAQUETE</b>Portal do Lago Open de Tênis</span>';
  const itens = [];
  // só a coordenação vê quem está com o app aberto agora
  const nomesOnline = S.eu && S.eu.admin ? (S.online || []).map((id) => (porId(id) || {}).nome).filter(Boolean) : [];
  const online = nomesOnline.length ? ['🟢 ONLINE AGORA (' + nomesOnline.length + ')', nomesOnline.slice(0, 15).join(' · ') + (nomesOnline.length > 15 ? ' e mais ' + (nomesOnline.length - 15) : '')] : null;
  S.avisos.filter((a) => a.na_faixa && Date.now() - new Date(a.criado_em) < 30 * 864e5).forEach((a) => itens.push([a.tipo === 'AVISO' ? 'AVISO' : a.tipo, a.titulo]));
  (S.niver || []).forEach((j) => itens.push(['🎈🎈 ANIVERSARIANTE DO DIA', '🎂 Parabéns, ' + j.nome + '!']));
  const { geral } = posicoes();
  const lider = rankingVivo()[0];
  // líder da Dynamics venceu o jogo do mês (placar ou WO): fica na faixa o mês todo, logo no começo
  const jl = lider && S.jogos.find((g) => g.jogador_b && (g.sets || g.wo_de) && (g.jogador_a === lider.id || g.jogador_b === lider.id));
  if (jl && vencedor(jl) === lider.id) {
    const adv = porId(jl.jogador_a === lider.id ? jl.jogador_b : jl.jogador_a) || {};
    const placar = jl.sets ? ' ' + placarTxt(jl.jogador_a === lider.id ? jl.sets : jl.sets.map(([x, y]) => [y, x])) : ' (WO)';
    itens.unshift(['🏆 LÍDER DO RANKING', lider.nome + ' venceu ' + (adv.nome || '') + placar + ' e segue em 1º na Dynamics']);
  }
  S.jogos.filter((g) => g.jogador_b && Math.max(geral[g.jogador_a] || 99, geral[g.jogador_b] || 99) <= 6)
    .forEach((g) => itens.push(['JOGÃO DO MÊS', (porId(g.jogador_a) || {}).nome + ' x ' + (porId(g.jogador_b) || {}).nome + (g.sets ? ' · ' + placarTxt(g.sets) : '')]));
  // FINALS: em vermelho, na frente de tudo, com cada resultado assim que é gravado (mais recente primeiro)
  const fin = noticiasFinals();
  itens.unshift(...fin);
  itens.splice(fin.length, 0, ...noticiasPneus());
  const pn = patroNovo();
  if (pn) itens.unshift(['⭐ NOVO PATROCINADOR', 'Boas-vindas, ' + pn.nome + '! ' + (descontoDe(pn) ? 'Desconto pra Galera: ' + descontoDe(pn) : 'Valeu por apoiar o tênis do Portal do Lago'), 'faixa-patro']);
  if (ehNatal()) itens.unshift(['🎄 BOAS FESTAS', 'A Galera da Raquete deseja um Feliz Natal e um ótimo 2027 a todos!', 'faixa-natal']);
  if (ehAnoNovo()) itens.unshift(['🎆 FELIZ ' + anoQueVem(), 'Que venha um ano de muito tênis, Galera da Raquete! Feliz Ano Novo!', 'faixa-natal']);
  if (online) itens.unshift(online);   // pra coordenação, quem está online vem primeiro
  if (!itens.length) itens.push(['GALERA DA RAQUETE', 'Portal do Lago Open de Tênis']);
  return itens.map(([t, x, cls]) => `<span${cls ? ` class="${cls}"` : ''}><b>${esc(t)}</b>${esc(x)}</span>`).join('');
}
// notícias de pneu pra faixa, em dourado: quem aplicou 6×0 em quem (WO não conta)
function noticiasPneus() {
  const nome = (id) => (porId(id) || {}).nome || '?';
  const fin = S.mesAtual ? [] : S.fjogos.filter((g) => g.ano === anoFinals());
  return S.jogos.concat(fin)
    .filter((g) => g.jogador_b && g.sets && !g.wo_de && temPneu(g.sets))
    .sort((x, y) => String(y.gravado_em || y.criado_em).localeCompare(String(x.gravado_em || x.criado_em))).slice(0, 8)
    .map((g) => {
      const a = g.sets.some(([x, y]) => x === 6 && y === 0);
      const quem = a ? g.jogador_a : g.jogador_b, emQuem = a ? g.jogador_b : g.jogador_a;
      return ['🛞 PNEU!', nome(quem) + ' aplicou 6×0 em ' + nome(emQuem) + ' · ' + placarTxt(a ? g.sets : g.sets.map(([x, y]) => [y, x])), 'faixa-pneu'];
    });
}
// notícias do Finals pra faixa: chamada, resultados (do último gravado pro primeiro), próximos jogos decisivos e campeões
function noticiasFinals() {
  const ano = anoFinals(), fzs = S.finals.filter((f) => f.ano === ano);
  // depois do dia da final, os campeões ficam só no carrossel (e no ícone Campeões)
  if (!fzs.length || S.mesAtual || new Date() >= fimFinals(ano)) return [];
  const nome = (id) => (porId(id) || {}).nome || '?', R = 'faixa-fin', out = [];
  const fase = (g) => (g.fase === 'final' ? 'FINAL' : g.fase === 'semi' ? 'SEMIFINAL' : 'FASE DE GRUPOS');
  const andamento = fzs.filter((f) => f.fase !== 'encerrado');
  if (andamento.length) out.push(['🔥 FINALS ' + ano, andamento.map((f) => 'Grupo ' + f.grupo + ': ' + FASES[f.fase].toLowerCase()).join(' · '), R]);
  // campeões
  fzs.forEach((f) => { const { final } = dadosFinals(ano, f.grupo); if (final && final.sets) out.push(['🏆 CAMPEÃO FINALS ' + ano + ' · GRUPO ' + f.grupo, nome(vencedor(final)) + ' venceu ' + nome(vencedor(final) === final.jogador_a ? final.jogador_b : final.jogador_a) + ' ' + (final.wo_de ? 'por WO' : placarTxt(vencedor(final) === final.jogador_a ? final.sets : final.sets.map(([x, y]) => [y, x]))), R]); });
  // resultados, do mais recente pro mais antigo
  S.fjogos.filter((g) => g.ano === ano && g.sets && g.fase !== 'final')
    .sort((x, y) => String(y.gravado_em || y.criado_em).localeCompare(String(x.gravado_em || x.criado_em))).slice(0, 12)
    .forEach((g) => { const v = vencedor(g), a = v === g.jogador_a; out.push(['FINALS · ' + fase(g) + ' · GRUPO ' + g.grupo, nome(v) + ' venceu ' + nome(a ? g.jogador_b : g.jogador_a) + ' ' + (g.wo_de ? 'por WO' : placarTxt(a ? g.sets : g.sets.map(([x, y]) => [y, x]))), R]); });
  // semifinais e finais marcadas (ainda sem placar)
  S.fjogos.filter((g) => g.ano === ano && !g.sets && g.fase !== 'grupos')
    .forEach((g) => out.push(['FINALS · ' + fase(g) + ' · GRUPO ' + g.grupo, nome(g.jogador_a) + ' x ' + nome(g.jogador_b), R]));
  return out;
}

function slides() {
  const lista = S.patros.map((p) => ({ tipo: 'p', ...p }));
  const vivo = rankingVivo();
  const emJogo = S.mesAtual && !/-1[12]$/.test(S.mesAtual.id);
  const tops = !emJogo ? [] : ['A', 'B', 'C', 'D'].map((g) => ({ tipo: 't', g, js: (g === 'D' ? vivo : vivo.filter((j) => j.grupo === g)).slice(0, 4) })).filter((t) => t.js.length);
  const out = []; let t = 0;
  lista.forEach((p, i) => { out.push(p); if (i % 2 === 1 && tops[t]) out.push(tops[t++]); });
  while (tops[t]) out.push(tops[t++]);
  // Anuncie aqui abre o carrossel e volta a cada 4 slides; até o dia da festa, a propaganda da festa vem primeiro e reveza com o Anuncie
  // do último dia de inscrição até o dia da festa: a festa abre o carrossel e volta a cada 4 slides (sem revezar)
  const festa = hojeISO() <= FESTA_DIA, reta = hojeISO() >= FESTA_ATE;
  const mix = festa ? [{ tipo: 'festa' }, { tipo: 'anuncie' }] : [{ tipo: 'anuncie' }];
  const cont = contagemRanking(); if (cont) mix.unshift({ tipo: 'contagem', ...cont });
  // campeões do Finals: abrem o carrossel e voltam no lugar do Anuncie (um campeão de cada vez)
  const camps = [];   // campeões saíram do carrossel (ficam nas Lendas do Portal)
  if (camps.length) mix.unshift(...camps);
  let vez = 0, vc = 0;
  out.forEach((x, i) => { mix.push(x); if (i % 4 === 3 && i < out.length - 1) mix.push(camps.length ? camps[vc++ % camps.length] : { tipo: festa && (reta || vez++ % 2 === 0) ? 'festa' : 'anuncie' }); });
  const nv = patroNovo();
  if (nv) {   // semana do patrocinador novo: abre o carrossel e volta a cada 3 slides
    const resto = mix.filter((x) => !(x.tipo === 'p' && x.id === nv.id)), novo = { tipo: 'p', ...nv }, com = [];
    resto.forEach((x, i) => { if (i % 3 === 0) com.push(novo); com.push(x); });
    return com;
  }
  return mix;
}
// descontos dos patrocinadores pra quem é da Galera (config patro_descontos = {id do patrocinador: texto do desconto})
const descontoDe = (p) => String(((S.config.patro_descontos || {})[p.id]) || '').trim();
const comDesconto = () => S.patros.filter((p) => descontoDe(p));
const linkDesconto = (p) => {
  const m = /wa\.me\/(\d+)/.exec(p.link || '');
  return m ? 'https://wa.me/' + m[1] + '?text=' + encodeURIComponent('Olá! Sou da Galera da Raquete' + (S.eu ? ' (' + S.eu.nome + ')' : '') + ' e vi no app o desconto: ' + descontoDe(p) + '. Como faço pra usar?') : (p.link || '');
};
function telaDescontos() {
  const ps = comDesconto(), eu = S.eu, hoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  return voltar('Descontos da Galera', 'Vantagens dos patrocinadores pra quem é da Galera') + `<div class="conteudo">
    ${eu ? `<section class="cartao-membro" aria-label="Cartão de membro da Galera da Raquete"><span class="cm-brilho" aria-hidden="true"></span>
      <img src="icones/logo.png" alt="" class="cm-logo">
      <small class="cond">CARTÃO DE MEMBRO</small><b class="cond">${esc(eu.nome)}</b><span>Galera da Raquete · Portal do Lago</span>
      <span class="cm-data">Válido hoje: ${esc(hoje)}</span></section>
      <p class="dica" style="text-align:center">Na loja, mostre este cartão aberto no app (ele mostra a data de hoje e brilha, então print não vale).</p>` : ''}
    ${ps.length ? ps.map((p) => `<article class="card desc-card">
      <div class="patro cheia" style="margin:0;background:${esc(p.fundo || '#fff')}"><img src="${esc(p.logo_url)}" alt="${esc(p.nome)}"></div>
      <b class="cond" style="font-size:19px">${esc(p.nome)}</b>
      <span class="desc-txt">${esc(descontoDe(p))}</span>
      ${linkDesconto(p) ? `<a class="btn btn-roxo" href="${esc(linkDesconto(p))}" target="_blank" rel="noopener">Pegar o desconto no WhatsApp</a>` : ''}
    </article>`).join('') : '<p class="dica">Os descontos dos patrocinadores aparecem aqui em breve.</p>'}
  </div>`;
}
// patrocinador novo (config patro_novo = {id, ate}): até a data, abre o carrossel com selo NOVO e mostra um aviso uma vez em cada celular
const patroNovo = () => { const c = S.config.patro_novo; if (!c || !c.id || hojeISO() > String(c.ate || '')) return null; return S.patros.find((p) => p.id === c.id) || null; };
// semana do patrocinador novo: cartão em destaque na tela inicial, acima do menu
function destaquePatroNovo() {
  const p = patroNovo(); if (!p) return '';
  const link = descontoDe(p) ? linkDesconto(p) : p.link;
  return `<${link ? `a href="${esc(link)}" target="_blank" rel="noopener"` : 'div'} class="pn-destaque" aria-label="Novo patrocinador: ${esc(p.nome)}${link ? '. Tocar pra chamar no WhatsApp' : ''}">
    <span class="pn-d-brilho" aria-hidden="true"></span>
    <span class="pn-d-topo"><span class="pn-d-selo cond">NOVO PATROCINADOR DA GALERA</span></span>
    <span class="pn-d-img" style="background:${esc(p.fundo || '#fff')}"><img src="${esc(p.logo_url)}" alt=""></span>
    <span class="pn-d-pe"><span><b>${esc(p.nome)}</b>${descontoDe(p) ? `<small>Desconto pra Galera: ${esc(descontoDe(p))}</small>` : '<small>Valeu por apoiar o tênis do Portal do Lago!</small>'}</span>${link ? '<span class="pn-d-bt cond">WHATSAPP ›</span>' : ''}</span>
  </${link ? 'a' : 'div'}>`;
}
function anunciarPatroNovo() {
  const p = patroNovo(); if (!p || document.getElementById('patroNovoAviso')) return;
  const chave = 'patro-novo-visto-' + p.id;
  try { if (localStorage.getItem(chave)) return; localStorage.setItem(chave, '1'); } catch (_) { return; }
  const d = document.createElement('div');
  d.id = 'patroNovoAviso'; d.className = 'pn-fundo'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'pnTit');
  d.innerHTML = `<div class="pn-caixa"><div class="pn-confete" aria-hidden="true"></div>
    <small class="cond pn-kick">NOVIDADE NA GALERA</small>
    <b id="pnTit" class="cond pn-tit">Temos um novo patrocinador!</b>
    <div class="pn-img" style="background:${esc(p.fundo || '#fff')}"><img src="${esc(p.logo_url)}" alt="${esc(p.nome)}"></div>
    <span class="pn-tx">Boas-vindas, <b>${esc(p.nome)}</b>! Valeu por apoiar o tênis do Portal do Lago.</span>
    ${descontoDe(p) ? `<span class="pn-desc"><b class="cond">DESCONTO PRA GALERA</b>${esc(descontoDe(p))}</span>` : ''}
    ${p.link ? `<a class="btn btn-roxo" href="${esc(descontoDe(p) ? linkDesconto(p) : p.link)}" target="_blank" rel="noopener">${descontoDe(p) ? 'Pegar o desconto no WhatsApp' : 'Chamar no WhatsApp'}</a>` : ''}
    <button type="button" class="btn btn-linha" data-pn-fechar>Fechar</button></div>`;
  const fechar = () => { d.classList.add('sai'); setTimeout(() => d.remove(), 250); document.removeEventListener('keydown', esc_); };
  const esc_ = (e) => { if (e.key === 'Escape') fechar(); };
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-pn-fechar]') || e.target.closest('a.btn')) fechar(); });
  document.addEventListener('keydown', esc_);
  document.body.append(d);
  setTimeout(() => { const b = d.querySelector('a.btn, [data-pn-fechar]'); if (b) b.focus(); }, 300);
}
// propaganda da festa no carrossel: aparece até 30/11 (fim das inscrições) e abre a página do convite
const FESTA_ATE = '2026-12-03', FESTA_DIA = '2026-12-05', LINK_FESTA = 'https://galeradaraquete.github.io/';
// arte da festa: último dia de inscrição (03/12) → "amanhã é a festa da galera" (04/12) → "hoje é a festa da galera" (05/12)
const artesFesta = () => { const h = hojeISO(); return h >= FESTA_DIA ? ['icones/festa-hoje-galera.jpg', 'hoje é a festa da galera'] : h > FESTA_ATE ? ['icones/festa-amanha-galera.jpg', 'amanhã é a festa da galera'] : h === FESTA_ATE ? ['icones/festa-ultimo-dia.jpg', 'último dia pra se inscrever, até 23h59'] : ['icones/festa-2026.jpg', 'clique pra se inscrever na festa']; };
function renderCarrossel(dir) {
  const el = document.getElementById('carrossel'); if (!el) return;
  const sl = slides(); if (!sl.length) { el.innerHTML = ''; return; }
  const i = ((S.slide % sl.length) + sl.length) % sl.length, s = sl[i];
  const linkAnuncio = zap(S.config.anuncie || S.config.fale_conosco || '5519997781210', 'Olá! Quero anunciar no app da Galera da Raquete.');
  const corpo = s.tipo === 'campeao'
    ? `<a class="patro camp-slide" href="#/finals" data-acao="abaFin" data-v="campeoes" aria-label="${esc(s.j.nome)}, campeão do Finals ${s.ano}, grupo ${s.g}">
        <span class="cs-brilho" aria-hidden="true"></span><span class="cs-foto">${avatar(s.j, 96)}</span>
        <span class="cs-tx"><small>PARABÉNS, CAMPEÃO! · FINALS ${s.ano}</small><b class="cond">${esc(s.j.nome.trim().split(/\s+/)[0])}</b><em class="cond">${esc(s.j.nome.trim().split(/\s+/).slice(1).join(' ').toUpperCase())}${s.j.nome.trim().includes(' ') ? ' · ' : ''}GRUPO ${s.g}</em></span>
        <span class="cs-taca" aria-hidden="true">${TROFEU(46)}</span>${'<i class="cs-c" aria-hidden="true"></i>'.repeat(10)}</a>`
    : s.tipo === 'contagem'
    ? (s.dias === 0 ? `<div class="patro contagem" role="img" aria-label="Amanhã começa o Ranking ${s.ano}"><span class="cont-t" style="text-align:center"><small>É AMANHÃ!</small><b class="cond" style="font-size:26px">Ranking ${s.ano} começa amanhã 🎾</b></span></div>`
      : `<div class="patro contagem" role="img" aria-label="Faltam ${s.dias} dias pro Ranking ${s.ano}"><span class="cont-n cond">${s.dias}</span><span class="cont-t"><small>${s.dias === 1 ? 'FALTA' : 'FALTAM'}</small><b class="cond">${s.dias === 1 ? 'dia' : 'dias'} pro Ranking ${s.ano}</b></span></div>`)
    : s.tipo === 'festa'
    ? `<a class="patro anuncie-img" href="${LINK_FESTA}" target="_blank" rel="noopener" aria-label="Festa de Encerramento e Finals 2026, sábado 05/12 às 18h30: ${artesFesta()[1]}"><img src="${artesFesta()[0]}" alt="Festa de Encerramento e Finals 2026" width="1432" height="400"></a>`
    : s.tipo === 'anuncie'
    ? `<a class="patro anuncie-img" href="${esc(linkAnuncio)}" target="_blank" rel="noopener" aria-label="Anuncie aqui: falar no WhatsApp"><img src="icones/anuncie-5.jpg" alt="Anuncie aqui" width="1432" height="400"></a>`
    : s.tipo === 'anuncie-velho'
    ? `<a class="patro anuncie" href="${esc(linkAnuncio)}" target="_blank" rel="noopener"><span class="anuncie-ic" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z" fill="currentColor" fill-opacity=".25"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg></span><span class="anuncie-tx"><b class="cond">ANUNCIE AQUI</b><small>Sua marca pra toda a Galera</small></span></a>`
    : s.tipo === 'p'
    ? `<${s.link ? `a href="${esc(descontoDe(s) ? linkDesconto(s) : s.link)}" target="_blank" rel="noopener"` : 'div'} class="patro${/-(slide|faixa)\./.test(s.logo_url || '') ? ' cheia' : ''}${(patroNovo() || {}).id === s.id ? ' novo' : ''}" style="background:${esc(s.fundo || '#fff')}"><img src="${esc(s.logo_url)}" alt="${esc(s.nome)}">${(patroNovo() || {}).id === s.id ? '<span class="patro-selo cond">NOVO PATROCINADOR</span>' : ''}${descontoDe(s) ? `<span class="patro-desc"><b class="cond">DESCONTO PRA GALERA</b> ${esc(descontoDe(s))}</span>` : ''}</${s.link ? 'a' : 'div'}>`
    : `<div class="top4"><b class="cond" style="font-size:12px;letter-spacing:1.5px;color:var(--bola)">TOP 4 · ${s.g === 'D' ? 'DYNAMICS (GERAL)' : 'GRUPO ' + s.g}</b><div class="g">${s.js.map((j, k) => `<div><b class="cond" style="color:var(--bola)">${k + 1}º</b><span>${esc(j.nome)}</span><small>${j.tp}</small></div>`).join('')}</div></div>`;
  el.innerHTML = corpo + `<div class="pontos" aria-hidden="true">${sl.map((_, k) => `<i style="width:${k === i ? 22 : 6}px;${k === i ? 'background:var(--roxo)' : ''}"></i>`).join('')}</div>`;
  if (dir && el.firstElementChild) el.firstElementChild.classList.add(dir > 0 ? 'vem-dir' : 'vem-esq');
}
// arrastar o carrossel pro lado (volta ou avança); depois de mexer, ele espera um pouco antes de girar sozinho de novo
function ligarCarrossel() {
  const el = document.getElementById('carrossel'); if (!el || el.dataset.ligado) return;
  el.dataset.ligado = '1';
  let x0 = null, y0 = 0, arrastou = false;
  el.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; arrastou = false; });
  el.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) < 35 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    arrastou = true; S.slideMexido = Date.now();
    S.slide += dx < 0 ? 1 : -1; renderCarrossel(dx < 0 ? 1 : -1);
  });
  el.addEventListener('pointercancel', () => { x0 = null; });
  el.addEventListener('dragstart', (e) => e.preventDefault());   // no computador, arrastar o link não pode virar "arrastar arquivo"
  el.addEventListener('click', (e) => { if (arrastou) { e.preventDefault(); e.stopPropagation(); arrastou = false; } }, true);
}

// bolinha discreta no ranking: 'ok' = jogo do mês já resolvido (placar ou WO), 'falta' = ainda não; standby/sem jogo = nada
function situacaoMes(id) {
  if (!S.mesAtual) return '';
  const g = S.jogos.find((x) => x.jogador_b && (x.jogador_a === id || x.jogador_b === id));
  return !g ? '' : g.sets || g.wo_de ? 'ok' : 'falta';
}
function telaRanking() {
  const aba = S.abaRk, geral = aba === 'D';
  // ano escolhido no topo: ano que vem antes de rodar = prévia com os pontos de partida; ano passado = cópia guardada no início da temporada
  const anoSel = anoEscolhido('anoRk'), A0 = anoRanking();
  let modo, base;
  if (anoSel > A0) { const P = planoTemporada(anoSel); base = M.iniciarTemporada(P.ordem).map((j) => ({ ...j, grupo: (porId(j.id) || j).grupo })); modo = 'previa'; }
  else if (anoSel < A0) {
    const copia = Array.isArray(S.config['backup_temporada_' + anoSel]) ? S.config['backup_temporada_' + anoSel] : [];
    base = copia.filter((x) => x.posicao || x.tp).map((x) => ({ ...(porId(x.id) || {}), ...x })).sort((p, q) => (p.posicao || 999) - (q.posicao || 999) || q.tp - p.tp); modo = 'passado';
  } else { base = rankingVivo(); modo = preTemporada() ? 'final' : 'vivo'; }
  const lista = geral ? base : base.filter((j) => (modo === 'final' ? j.grupoOrig || j.grupo : j.grupo) === aba);
  // fora do ano corrente (classificação final, prévia ou ano passado): sem Finals; apagado = ainda não confirmou o ano seguinte
  const fimAno = modo !== 'vivo', T2 = modo === 'previa' ? anoSel : anoRanking() + 1, adm = S.eu.admin && (modo === 'vivo' || modo === 'final');
  const pergunta = !fimAno && !geral && perguntaFinals(aba), vagas = fimAno ? [] : pergunta ? vagasFinals(lista) : lista.slice(0, 8).map((j) => j.id);
  const conf = (id) => { if (modo === 'passado') return 'sim'; const r = respTemp(id, T2); return r ? (r.vai ? 'sim' : 'nao') : ''; };
  const ultimaVaga = lista.findIndex((j) => j.id === vagas[vagas.length - 1]);
  return voltar('Ranking', fimAno ? (modo === 'previa' ? 'Prévia do ranking ' : 'Classificação final ') + anoSel + (geral ? ' · Dynamics' : ' · Grupo ' + aba) : geral ? 'Dynamics · todos juntos, jogos pelo geral' : 'Grupo ' + aba + ' · 8 primeiros vão ao Finals') + `
  <div style="background:#2A1650;padding:0 16px 14px">${chipsAno('anoRk')}<div class="abas" role="tablist" style="grid-template-columns:1.4fr 1fr 1fr 1fr">
    ${[['D', 'DYNAMICS'], ['A', 'A'], ['B', 'B'], ['C', 'C']].map(([id, r]) => `<button class="aba" role="tab" aria-selected="${aba === id}" data-acao="abaRk" data-v="${id}">${r}</button>`).join('')}
  </div></div>
  <div class="conteudo">
    ${lista.length ? BUSCA('Buscar jogador…') + NADA : ''}
    ${modo === 'final' ? `<span class="dica"><b>Classificação final de ${anoSel}.</b> Bem nítido = já confirmou no ranking ${T2} · apagado = ainda não confirmou.</span>` : modo === 'previa' ? `<span class="dica"><b>Prévia do ranking ${anoSel}.</b> Pontos de partida: ${base.length} pro 1º, ${base.length - 1} pro 2º… até 1 pro último. Vale de verdade quando a coordenação iniciar a temporada. Apagado = ainda não confirmou no app.</span>` : modo === 'passado' ? `<span class="dica"><b>Classificação final de ${anoSel}.</b>${base.length ? '' : ' Não ficou guardada.'}</span>` : ''}
    <span class="dica">${fimAno || geral ? '' : pergunta ? 'Faixa verde = as 8 vagas do Finals (FINALS ✓ confirmou · FINALS ? ainda não respondeu; quem não vai sai e o próximo entra) · ' : 'Faixa verde = top 8, vão ao Finals · '}TP pontos · VI vitórias · SP sets pró · DE derrotas · SG saldo de games${S.mesAtual ? ` · <span class="pt-jogo ok" aria-hidden="true"></span> já jogou no mês · <span class="pt-jogo falta" aria-hidden="true"></span> ainda não` : ''}</span>
    ${lista.map((j, i) => { const fin = !geral && vagas.includes(j.id), sg = j.gp - j.gc, sj = situacaoMes(j.id); return `
      <div class="linha-rk${fin ? ' fin' : ''}${fimAno && conf(j.id) !== 'sim' ? ' rk-apagado' : ''}" ${dn(j.nome)}${adm ? ` data-arrasta="${j.id}"` : ''}>
        <div style="display:flex;align-items:center;gap:10px">
          <b class="cond" style="font-size:20px;width:30px;color:${fin ? 'var(--verde)' : 'var(--roxo)'}">${i + 1}º</b>${avatar(j, 40)}
          <div style="min-width:0;flex-grow:1"${adm ? ` class="nome-adm" data-adm-jog="${j.id}" role="button" tabindex="0" aria-label="Opções da coordenação para ${esc(j.nome)}"` : ''}><div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${sj ? `<span class="pt-jogo ${sj}" role="img" aria-label="${sj === 'ok' ? 'já jogou no mês' : 'ainda não jogou no mês'}" title="${sj === 'ok' ? 'Já jogou no mês' : 'Ainda não jogou no mês'}"></span>` : ''}${esc(j.nome)}${geral && i === 0 ? ` <span title="1º do ranking" style="display:inline-flex;vertical-align:-5px">${TROFEU(26)}</span>` : ''}${j.id === S.eu.id ? ' <span class="tag" style="background:#EFEAF8;color:var(--roxo)">VOCÊ</span>' : ''}${j.standby ? ' <span class="tag" style="background:#5B5470;color:#fff">STANDBY</span>' : ''}${fimAno && conf(j.id) === 'sim' ? ` <span class="tag" style="background:#E3F0E8;color:var(--verde)">✓ ${T2}</span>` : fimAno && conf(j.id) === 'nao' ? ' <span class="tag" style="background:#FDECEC;color:var(--verm)">NÃO VAI</span>' : ''}${pergunta && !(j.id === S.eu.id && fin && !respFinals(j.id)) ? tagFinals(j.id, fin) : ''}${pergunta && j.id === S.eu.id && fin && !respFinals(j.id) ? ' <span class="tag tag-fin falta pisca">FINALS?</span>' : ''}</div><small class="dica">Grupo ${esc(j.grupo)}</small></div>${adm ? `<button type="button" class="ic-mini rk-editar" data-acao="editarJog" data-id="${j.id}" aria-label="Editar posição e pontos de ${esc(j.nome)}">✎</button>` : ''}
        </div>${pergunta && j.id === S.eu.id && fin && !respFinals(j.id) ? respFinalsLinha() : ''}
        <div class="stats"><span><b style="color:var(--roxo)">${j.tp}</b><small>TP</small></span><span><b>${j.vi}</b><small>VI</small></span><span><b>${j.sp}</b><small>SP</small></span><span><b>${j.de}</b><small>DE</small></span><span><b style="color:${sg < 0 ? 'var(--verm)' : 'inherit'}">${sg > 0 ? '+' : ''}${sg}</b><small>SG</small></span></div>
      </div>${!geral && i === ultimaVaga && lista.length > i + 1 ? '<div class="corte" aria-hidden="true">LINHA DOS FINALS · 8 VAGAS</div>' : ''}`; }).join('') || '<p class="dica">Nenhum jogador ainda.</p>'}
  </div>`;
}

async function telaJogos() {
  // prévia de janeiro como uma "página" própria, antes dos meses (seta ‹ volta pros meses encerrados)
  // botões de ano no topo (ano atual e anterior); o ano que vem antes de rodar mostra a prévia de janeiro
  const pv = previaJaneiro(), anoSel = anoEscolhido('anoJg');
  const mesesAno = S.meses.filter((m) => m.id.startsWith(anoSel + '-'));
  if (pv && anoSel === pv.T && !mesesAno.length) return voltar('Jogos do ranking', 'Prévia dos confrontos de janeiro') + `
  <div style="background:#2A1650;padding:0 16px 4px">${chipsAno('anoJg')}</div>
  <div style="background:#2A1650;padding:0 16px 14px;display:flex;align-items:center;justify-content:space-between;color:#fff">
    <button class="ic-btn" disabled style="opacity:.3" aria-label="Mês anterior">‹</button>
    <div style="text-align:center"><b class="cond" style="font-size:22px">Janeiro ${pv.T}</b><br><small style="color:var(--bola);font-weight:600">PRÉVIA</small></div>
    <button class="ic-btn" disabled style="opacity:.3" aria-label="Próximo mês">›</button>
  </div>
  <div class="conteudo">
    <div class="prev-aviso"><b>Prévia dos jogos de janeiro</b><span>Pode mudar até a coordenação soltar o início da temporada: se alguém sair, quem está embaixo sobe e os jogos se ajustam sozinhos.</span></div>
    ${S.eu.admin && !pv.feita ? cardTemporada() : ''}${S.eu.admin && pv.feita ? painelMes(true) : ''}
    ${BUSCA('Buscar jogador…') + NADA}
    ${(() => { const pvNc = (id) => ((respTemp(id, pv.T) || {}).vai ? '' : ' nconf'), pos = Object.fromEntries(pv.lista.map((j, i) => [j.id, i + 1])), lado = (id, dir) => { const j = porId(id); return dir
      ? `<div class="p${pvNc(id)}" style="justify-content:flex-end"><span class="nm" style="align-items:flex-end;text-align:right"><span>${esc(j && j.nome)}</span><small>${pos[id]}º lugar</small></span>${avatar(j, 44)}</div>`
      : `<div class="p${pvNc(id)}">${avatar(j, 44)}<span class="nm"><span>${esc(j && j.nome)}</span><small>${pos[id]}º lugar</small></span></div>`; };
      const rodape = (meu) => `<div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid #F0EDF5;padding-top:8px;font-size:12px"><span class="tag" style="background:#EFEAF8;color:var(--roxo)">PRÉVIA · JANEIRO</span>${meu ? '<span class="tag" style="background:var(--bola);color:var(--noite)">SEU JOGO</span>' : ''}</div>`;
      return pv.pares.map(([a, b]) => { const meu = a === S.eu.id || b === S.eu.id; return `<div class="card${meu ? ' prev-meu' : ''}" ${dn((porId(a) || {}).nome, (porId(b) || {}).nome)} style="padding:12px;display:flex;flex-direction:column;gap:10px">
        <div class="confronto">${lado(a)}<span class="vs-mini" role="img" aria-label="contra"><span class="vs-txt" aria-hidden="true">VS</span></span>${lado(b, true)}</div>${rodape(meu)}</div>`; }).join('')
      + (pv.standby ? `<div class="card${pv.standby === S.eu.id ? ' prev-meu' : ''}" ${dn((porId(pv.standby) || {}).nome)} style="padding:12px;display:flex;flex-direction:column;gap:10px"><div style="display:flex;align-items:center;gap:8px">${avatar(porId(pv.standby), 44)}<span style="display:flex;flex-direction:column;line-height:1.2"><span>${esc((porId(pv.standby) || {}).nome)}</span><small class="dica">${pos[pv.standby]}º lugar</small></span></div>
        <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid #F0EDF5;padding-top:8px;font-size:12px"><span class="tag" style="background:#EFEAF8;color:var(--roxo)">STANDBY +25</span></div></div>` : ''); })()}
  </div>`;
  const idx = Math.max(0, mesesAno.findIndex((m) => m.id === S.mesVer));
  const mes = mesesAno[idx], gi = (i) => S.meses.indexOf(mesesAno[i]);
  const { geral } = posicoes();
  // ordem da barragem: pela posição do primeiro de cada par; standby no fim
  const jogos = (mes ? await jogosDoMes(mes.id) : []).slice().sort((x, y) => (!x.jogador_b) - (!y.jogador_b) || (geral[x.jogador_a] || 999) - (geral[y.jogador_a] || 999));
  // mês aberto do ano novo: quem ainda não confirmou no app aparece apagado
  const Tm = mes ? Number(mes.id.slice(0, 4)) : 0, temResp = mes && mes.status === 'aberto' && (S.tresp || []).some((r) => r.ano === Tm);
  const nc = (id) => (temResp && id && !(respTemp(id, Tm) || {}).vai ? ' nconf' : '');
  const pode = (g) => mes.status === 'aberto' && (S.eu.admin || ((g.jogador_a === S.eu.id || g.jogador_b === S.eu.id) && !gravadoPorOutro(g)));
  return voltar('Jogos do ranking', 'Pelo geral (Dynamics) · bolinha ao lado do nome = traz as bolinhas') + `
  <div style="background:#2A1650;padding:0 16px 4px">${chipsAno('anoJg')}</div>
  <div style="background:#2A1650;padding:0 16px 14px;display:flex;align-items:center;justify-content:space-between;color:#fff">
    <button class="ic-btn" data-acao="mesVer" data-v="${gi(idx + 1)}" ${idx >= mesesAno.length - 1 ? 'disabled style="opacity:.3"' : ''} aria-label="Mês anterior">‹</button>
    <div style="text-align:center"><b class="cond" style="font-size:22px">${mes ? nomeMes(mes.id) : '—'}</b><br><small style="color:var(--bola);font-weight:600">${mes ? (mes.status === 'aberto' ? 'MÊS ATUAL' : 'ENCERRADO') : ''}</small></div>
    <button class="ic-btn" data-acao="mesVer" data-v="${gi(idx - 1)}" ${idx <= 0 ? 'disabled style="opacity:.3"' : ''} aria-label="Próximo mês">›</button>
  </div>
  <div class="conteudo">
    ${S.verMeses && S.finals.some((f) => f.ano === anoRanking()) && !S.mesAtual ? '<button type="button" class="btn btn-roxo" data-acao="verMeses" data-v="0">🏆 Voltar pro Finals</button>' : ''}
    ${S.eu.admin && idx === 0 && anoSel === anoRanking() && (S.mesAtual || (() => { const u = S.meses.map((m) => m.id).sort().pop() || ''; return !/-10$/.test(u) || Number(S.config.temporada) > Number(u.slice(0, 4)); })()) ? painelMes(true) : ''}
    ${jogos.length ? BUSCA('Buscar jogador…') + NADA : ''}
    ${temResp && jogos.length ? `<span class="dica">Apagado = ainda não confirmou no app que vai jogar ${Tm}.</span>` : ''}
    ${jogos.map((g) => { const a = porId(g.jogador_a), b = porId(g.jogador_b), v = vencedor(g); return `
      <div class="card${g.jogador_a === S.eu.id || g.jogador_b === S.eu.id ? ' prev-meu' : ''}" ${dn(a && a.nome, b && b.nome)} style="padding:12px;display:flex;flex-direction:column;gap:10px">
        ${b ? `<div class="confronto">
          <div class="p${v === g.jogador_a ? ' v' : ''}${nc(g.jogador_a)}">${avatar(a, 44)}<span class="nm"><span>${esc(a && a.nome)}${BOLINHA(g.jogador_a, g)}</span><small>${geral[g.jogador_a] ? geral[g.jogador_a] + 'º lugar' : ''}</small>${v === g.jogador_a ? VENCEU : ''}</span></div>
          <span class="vs-mini" role="img" aria-label="contra"><span class="vs-txt" aria-hidden="true">VS</span></span>
          <div class="p${v === g.jogador_b ? ' v' : ''}${nc(g.jogador_b)}" style="justify-content:flex-end"><span class="nm" style="align-items:flex-end;text-align:right"><span>${BOLINHA(g.jogador_b, g)}${esc(b.nome)}</span><small>${geral[g.jogador_b] ? geral[g.jogador_b] + 'º lugar' : ''}</small>${v === g.jogador_b ? VENCEU : ''}</span>${avatar(b, 44)}</div>
        </div>` : `<div class="p${nc(g.jogador_a)}" style="display:flex;align-items:center;gap:8px">${avatar(a, 44)}<span style="display:flex;flex-direction:column;line-height:1.2"><span>${esc(a && a.nome)}</span><small class="dica">${geral[g.jogador_a] ? geral[g.jogador_a] + 'º lugar' : ''}</small></span></div>`}
        ${b && g.wo_de ? woBloco(g, pode(g)) : b && g.sets ? placarTV(g.sets, pode(g) ? '#/placar/' + g.id : '') : `<div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid #F0EDF5;padding-top:8px;font-size:12px">
          ${!b ? '<span class="tag" style="background:#EFEAF8;color:var(--roxo)">STANDBY +25</span>' : g.wo_de ? `<span class="tag" style="background:#FDECEC;color:var(--verm)">WO · ${g.wo_motivo === 'lesao' ? 'LESÃO' : 'AUSÊNCIA'}${g.wo_status === 'aguardando' ? ' · AGUARDANDO' : g.wo_status === 'anulado' ? ' · CONTESTADO' : ''}</span>` : g.sets ? '<span class="tag" style="background:#E3F0E8;color:var(--verde)">JOGADO</span>' : '<span class="tag" style="background:#FFF3E8;color:#7A3E0A">PENDENTE</span>'}
          <span style="font-weight:600;color:var(--tinta2)">${g.wo_de ? (pode(g) ? `<a href="#/wo/${g.id}">de ${esc((porId(g.wo_de) || {}).nome)}</a>` : `de ${esc((porId(g.wo_de) || {}).nome)}`) : g.sets ? placarHTML(g.sets) : b && pode(g) ? `<a href="#/placar/${g.id}">Gravar placar</a>` : ''}</span>
        </div>`}
        ${curtir(g)}
      </div>`; }).join('') || '<p class="dica">Nenhum jogo neste mês.</p>'}
  </div>`;
}

// um placar por jogo: depois que um dos dois grava, só ele (ou a coordenação) corrige
function gravadoPorOutro(g) {
  if (!g || !g.sets || !g.gravado_por || !S.eu || S.eu.admin || g.gravado_por === S.uid) return null;
  const q = S.jogadores.find((j) => j.user_id === g.gravado_por);
  return q ? q.nome : 'a coordenação';
}
async function telaPlacar(id, fin) {
  let g = (fin ? S.fjogos : S.jogos).find((x) => x.id === id);
  if (!g && !fin) { const r = await sb.from('jogos').select('*').eq('id', id).maybeSingle(); g = r.data; }
  if (!g || !g.jogador_b) return voltar('Gravar placar') + '<div class="conteudo"><p class="erro">Jogo não encontrado.</p></div>';
  const a = porId(g.jogador_a), b = porId(g.jogador_b);
  const mes = !fin && S.meses.find((m) => m.id === g.mes);
  const fz = fin && S.finals.find((x) => x.ano === g.ano && x.grupo === g.grupo);
  const participa = g.jogador_a === S.eu.id || g.jogador_b === S.eu.id;
  const p = fin ? null : prazo();
  const outro = gravadoPorOutro(g);
  const fechado = !!outro || (fin ? !S.eu.admin && (!fz || fz.fase !== g.fase) : (!mes || mes.status !== 'aberto' || (!S.eu.admin && p && p.dias === 'Prazo encerrado')));
  if (!participa && !S.eu.admin) return voltar('Gravar placar') + '<div class="conteudo"><p class="erro">Você só grava o placar do seu jogo.</p></div>';
  const sets = (g.sets || []).concat([[], [], []]).slice(0, 3);
  return voltar('Gravar placar', fin ? 'Finals · Grupo ' + g.grupo + ' · ' + FASES[g.fase] : nomeMes(g.mes)) + `
  <form class="conteudo" data-form="placar" data-id="${g.id}" data-tabela="${fin ? 'finals_jogos' : 'jogos'}">
    <div class="card" style="font-size:13px;line-height:1.4;background:${fechado ? '#FDECEC' : '#EFEAF8'};color:${fechado ? 'var(--verm)' : 'var(--roxo2)'};border:0">${outro ? `Placar gravado por ${esc(outro)}. Só quem gravou pode corrigir; se estiver errado, fale com a coordenação.` : fin ? (fechado ? 'Essa fase do Finals já fechou. Só a coordenação altera.' : 'Pode gravar e corrigir enquanto esta fase do Finals estiver aberta.') : fechado ? (mes && mes.status !== 'aberto' ? 'Mês encerrado. Pra corrigir, a coordenação reabre o mês no Admin.' : 'Prazo encerrado. Agora só a coordenação pode alterar este placar.') : 'Pode gravar e corrigir até ' + (p ? p.texto : 'o fim do mês') + '. Fica registrado quem gravou por último.'}</div>
    <div class="card" style="display:flex;flex-direction:column;gap:12px">
      <div class="set"><span></span><b style="text-align:center;font-size:13px">${esc(a.nome)}</b><b style="text-align:center;font-size:13px">${esc(b.nome)}</b></div>
      ${sets.map((s, i) => { const tb = i === 2, rot = tb ? 'Tie-break' : (i + 1) + 'º set', mx = tb ? 40 : 7; return `<div class="set"><span class="dica" style="font-weight:${tb ? 800 : 600};${tb ? 'color:var(--verm)' : ''}">${rot}</span>
        <input class="campo" name="a${i}" type="number" inputmode="numeric" min="0" max="${mx}" value="${s[0] ?? ''}" aria-label="${rot}, ${tb ? 'pontos' : 'games'} de ${esc(a.nome)}" ${fechado ? 'disabled' : ''}>
        <input class="campo" name="b${i}" type="number" inputmode="numeric" min="0" max="${mx}" value="${s[1] ?? ''}" aria-label="${rot}, ${tb ? 'pontos' : 'games'} de ${esc(b.nome)}" ${fechado ? 'disabled' : ''}></div>`; }).join('')}
    </div>
    <div id="previa" class="card" style="background:var(--noite);color:#fff;border:0"></div>
    <p id="placar-msg" role="status" style="margin:0"></p>
    ${fechado ? '' : '<button class="btn btn-roxo" type="submit">Gravar placar</button>'}
    ${!fechado && g.sets ? `<button class="btn btn-linha" type="button" style="color:var(--verm)" data-acao="cancelarPlacar" data-id="${g.id}" data-tabela="${fin ? 'finals_jogos' : 'jogos'}">Cancelar placar</button>` : ''}
    ${!fechado ? `<a class="btn btn-linha" href="#/${fin ? 'fwo' : 'wo'}/${g.id}" style="color:var(--verm);gap:6px">${IC_WO} ${fin && g.wo_de ? 'Ver WO (' + esc(woTxtF(g)) + ')' : 'Não teve jogo? Lançar WO'}</a>` : ''}
  </form>`;
}
// tie-break só abre quando cada um venceu um set
function empatou(form) {
  const v = [0, 1].map((i) => [Number(form['a' + i].value), Number(form['b' + i].value)]);
  return form.a0.value !== '' && form.b0.value !== '' && form.a1.value !== '' && form.b1.value !== '' &&
    v.every(([x, y]) => M.setValido(x, y, false)) && (v[0][0] > v[0][1]) !== (v[1][0] > v[1][1]);
}
function lerSets(form) {
  const sets = [];
  for (let i = 0; i < 3; i++) {
    const x = form['a' + i].value, y = form['b' + i].value, nome = i === 2 ? 'tie-break' : (i + 1) + 'º set';
    if (x === '' && y === '') continue;
    if (x === '' || y === '') return { erro: 'Preencha os dois lados do ' + nome + '.' };
    if (!M.setValido(Number(x), Number(y), i === 2)) return { erro: i === 2 ? 'Tie-break vai até ' + M.TB + ' com 2 pontos de diferença (ex.: ' + M.TB + '×8, 11×9).' : 'O ' + nome + ' não pode terminar ' + x + '×' + y + '. Vale 6×0 a 6×4, 7×5 ou 7×6.' };
    sets.push([Number(x), Number(y)]);
  }
  try { return { sets, r: M.resultado(sets) }; } catch (e) { return { sets, erro: sets.length === 2 ? 'Deu 1×1 nos sets: falta o tie-break.' : 'Placar incompleto.' }; }
}
function previaPlacar(form) {
  const el = document.getElementById('previa'); if (!el) return;
  const g = S.jogos.concat(S.fjogos, S.tjogos || []).find((x) => x.id === form.dataset.id) || {};
  const abre = empatou(form);
  ['a2', 'b2'].forEach((k) => { if (!abre) form[k].value = ''; form[k].disabled = !abre || form.a0.disabled; form[k].closest('.set').style.opacity = abre ? '1' : '.45'; });
  const { r, erro } = lerSets(form);
  // placar incompleto: só aparece a tarja (com a dica do que falta) depois que a pessoa tentou gravar
  if (erro || !r) {
    el.hidden = form.dataset.tentou !== '1';
    el.innerHTML = `<b class="cond" style="font-size:20px">Resultado: incompleto</b>${erro ? `<div style="font-size:13px;color:#FFB4B4">${esc(erro)}</div>` : ''}`;
    return;
  }
  el.hidden = false;
  const ven = g.dupla_a ? { nome: nomeDuplaTxt(r.aVenceu ? g.dupla_a : g.dupla_b) } : porId(r.aVenceu ? g.jogador_a : g.jogador_b);
  const pneu = form && [0, 1, 2].some((i) => { const x = form['a' + i].value, y = form['b' + i].value; return (x === '6' && y === '0') || (x === '0' && y === '6'); });
  el.innerHTML = `<b class="cond" style="font-size:20px">${esc(ven ? ven.nome : '')} venceu ${r.setsA > r.setsB ? r.setsA + '×' + r.setsB : r.setsB + '×' + r.setsA}</b><div style="font-size:13px;color:var(--bola)">+${r.aVenceu ? r.ptsA : r.ptsB} vencedor / +${r.aVenceu ? r.ptsB : r.ptsA} perdedor${pneu ? ' · PNEU 6×0 <span style="display:inline-flex;vertical-align:-4px">' + PNEU(18) + '</span>' : ''}</div>`;
}

async function telaWo(id) {
  let g = S.jogos.find((x) => x.id === id);
  if (!g) { const r = await sb.from('jogos').select('*').eq('id', id).maybeSingle(); g = r.data; }
  if (!g || !g.jogador_b) return voltar('WO') + '<div class="conteudo"><p class="erro">Jogo não encontrado.</p></div>';
  const participa = g.jogador_a === S.eu.id || g.jogador_b === S.eu.id;
  if (!participa && !S.eu.admin) return voltar('WO') + '<div class="conteudo"><p class="erro">Só os jogadores do jogo podem dar WO.</p></div>';
  const mes = S.meses.find((m) => m.id === g.mes), p = prazo();
  const fechado = !S.eu.admin && (!mes || mes.status !== 'aberto' || (p && p.dias === 'Prazo encerrado'));
  if (!g.wo_de && gravadoPorOutro(g)) return voltar('WO') + `<div class="conteudo"><p class="erro">Esse jogo já tem placar gravado por ${esc(gravadoPorOutro(g))}. Se estiver errado, fale com a coordenação.</p></div>`;
  const a = porId(g.jogador_a), b = porId(g.jogador_b);
  const eu = participa ? S.eu.id : null, adv = participa ? (g.jogador_a === eu ? b : a) : null;
  if (g.wo_de) {
    const acusado = g.wo_status === 'aguardando' && g.wo_de === eu, trava = fechado || (!S.eu.admin && g.wo_por !== eu);
    return voltar('WO', nomeMes(g.mes)) + `<div class="conteudo">
      <div class="card" style="border:2px solid var(--verm)"><b class="cond" style="font-size:20px;color:var(--verm)">${esc(woTxt(g))}</b>
        ${g.wo_obs ? `<p class="dica" style="margin-top:6px;white-space:pre-line">${esc(g.wo_obs)}</p>` : ''}</div>
      ${acusado && !fechado ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" data-acao="woResp" data-v="confirmado" data-id="${g.id}">Aceitar</button><button class="btn btn-roxo" data-acao="woResp" data-v="anulado" data-id="${g.id}">Contestar</button></div><p class="dica">Contestar = 0 pontos pros dois (regra 2.7). Sem resposta até o fim do mês, vale o WO.</p>`
        : trava ? `<p class="dica">${fechado ? 'Prazo encerrado. Só a coordenação altera.' : g.wo_status === 'anulado' ? 'Contestado: zero pontos para os dois (regra 2.7).' : 'Só quem lançou o WO pode desfazer.'}</p>`
        : `<button class="btn btn-linha" data-acao="desfazerWo" data-id="${g.id}">Desfazer WO (o jogo volta a valer)</button>`}
    </div>`;
  }
  const opc = (v, tit, txt, marcado) => `<label class="card" style="display:flex;gap:10px;align-items:flex-start;cursor:pointer"><input type="radio" name="tipo" value="${v}" ${marcado ? 'checked' : ''} required style="margin-top:4px;accent-color:var(--roxo)"><span><b style="font-size:15px">${tit}</b><br><span class="dica">${txt}</span></span></label>`;
  const quem = (j) => participa ? '' : `${esc(j && j.nome)}: `;
  return voltar('Não vou poder jogar', 'WO · regras 2.5 a 2.7') + `
  <form class="conteudo" data-form="wo" data-id="${g.id}">
    ${fechado ? '<p class="erro">Prazo encerrado. Só a coordenação registra WO agora.</p>' : ''}
    ${participa ? `
    ${opc('eu-lesao', 'Estou lesionado', 'Você dá o WO e não soma pontos. ' + esc(adv && adv.nome) + ' ganha ' + M.pontosWO(g.mes) + ' pontos.', true)}
    ${opc('eu-ausencia', 'Não vou poder comparecer', 'Você dá o WO e não soma pontos. ' + esc(adv && adv.nome) + ' ganha ' + M.pontosWO(g.mes) + ' pontos.')}
    ${opc('ele-ausencia', 'Meu adversário não compareceu', 'Ele recebe no app e aceita ou contesta. Contestou = 0 pontos pros dois (regra 2.7). Sem resposta até o fim do mês, vale o WO. Explique abaixo (regra 2.5).')}`
    : `${opc('a-lesao', quem(a) + 'lesão', 'WO de ' + esc(a && a.nome), true)}${opc('a-ausencia', quem(a) + 'não compareceu', 'WO de ' + esc(a && a.nome))}
       ${opc('b-lesao', quem(b) + 'lesão', 'WO de ' + esc(b && b.nome))}${opc('b-ausencia', quem(b) + 'não compareceu', 'WO de ' + esc(b && b.nome))}`}
    <label class="rot">Justificativa${participa ? ' (obrigatória se for WO do adversário)' : ''}<textarea class="campo" name="obs" rows="3" maxlength="500" placeholder="Ex.: combinamos sábado 8h e ele não apareceu."></textarea></label>
    <p class="dica">Não precisa dizer qual é a lesão. Se for ficar parado mais tempo, ligue o Standby no seu perfil e avise a coordenação (afastamento médico, regra 8.2).</p>
    ${fechado ? '' : '<button class="btn btn-roxo" type="submit" style="background:var(--verm)">Confirmar WO</button>'}
    <p id="wo-msg" role="status"></p>
  </form>`;
}

// WO no Finals: vale na hora (os prazos do Finals são curtos, não tem aceitar/contestar). Vira 6×0 6×0 pra quem não deu o WO,
// a chave anda sozinha e na fase de grupos quem venceu leva os pontos de WO (quem deu fica com 0). Quem lançou ou a coordenação desfaz.
function telaWOFinals(id) {
  const g = S.fjogos.find((x) => x.id === id);
  if (!g) return voltar('WO') + '<div class="conteudo"><p class="erro">Jogo não encontrado.</p></div>';
  const participa = g.jogador_a === S.eu.id || g.jogador_b === S.eu.id;
  if (!participa && !S.eu.admin) return voltar('WO') + '<div class="conteudo"><p class="erro">Só os jogadores do jogo podem dar WO.</p></div>';
  const fz = S.finals.find((x) => x.ano === g.ano && x.grupo === g.grupo);
  const fechado = !S.eu.admin && (!fz || fz.fase !== g.fase);
  const a = porId(g.jogador_a), b = porId(g.jogador_b), eu = participa ? S.eu.id : null, adv = participa ? (g.jogador_a === eu ? b : a) : null;
  const tit = 'Finals ' + g.ano + ' · ' + (g.fase === 'grupos' ? 'Grupos' : FASES[g.fase]);
  if (g.wo_de) {
    const trava = fechado || (!S.eu.admin && g.gravado_por !== S.uid);
    return voltar('WO', tit) + `<div class="conteudo">
      <div class="card" style="border:2px solid var(--verm)"><b class="cond" style="font-size:20px;color:var(--verm)">${esc(woTxtF(g))}</b>
        ${g.wo_obs ? `<p class="dica" style="margin-top:6px;white-space:pre-line">${esc(g.wo_obs)}</p>` : ''}</div>
      ${trava ? `<p class="dica">${fechado ? 'Essa fase do Finals já fechou. Só a coordenação altera.' : 'Só quem lançou o WO ou a coordenação pode desfazer.'}</p>`
        : `<button class="btn btn-linha" data-acao="desfazerWoF" data-id="${g.id}">Desfazer WO (o jogo volta a ficar pendente)</button>`}
    </div>`;
  }
  if (g.sets && gravadoPorOutro(g)) return voltar('WO') + `<div class="conteudo"><p class="erro">Esse jogo já tem placar gravado por ${esc(gravadoPorOutro(g))}. Se estiver errado, fale com a coordenação.</p></div>`;
  const pts = g.fase === 'grupos' ? ' ganha ' + M.pontosWO(g.ano + '-12') + ' pontos na chave e' : '';
  const opc = (v, tit, txt, marcado) => `<label class="card" style="display:flex;gap:10px;align-items:flex-start;cursor:pointer"><input type="radio" name="tipo" value="${v}" ${marcado ? 'checked' : ''} required style="margin-top:4px;accent-color:var(--roxo)"><span><b style="font-size:15px">${tit}</b><br><span class="dica">${txt}</span></span></label>`;
  return voltar('Não vou poder jogar', 'WO · ' + tit) + `
  <form class="conteudo" data-form="fwo" data-id="${g.id}">
    ${fechado ? '<p class="erro">Essa fase do Finals já fechou. Só a coordenação registra WO agora.</p>' : ''}
    ${participa ? `
    ${opc('eu-lesao', 'Estou lesionado', 'Você dá o WO e fica com 0. ' + esc(adv && adv.nome) + pts + ' passa como vitória por 6×0 6×0.', true)}
    ${opc('eu-ausencia', 'Não vou poder comparecer', 'Você dá o WO e fica com 0. ' + esc(adv && adv.nome) + pts + ' passa como vitória por 6×0 6×0.')}
    ${opc('ele-ausencia', 'Meu adversário não compareceu', 'Vale na hora: você' + pts + ' passa como vitória por 6×0 6×0. Explique abaixo; se ele discordar, a coordenação decide.')}`
    : `${opc('a-lesao', esc(a && a.nome) + ': lesão', 'WO de ' + esc(a && a.nome), true)}${opc('a-ausencia', esc(a && a.nome) + ': não compareceu', 'WO de ' + esc(a && a.nome))}
       ${opc('b-lesao', esc(b && b.nome) + ': lesão', 'WO de ' + esc(b && b.nome))}${opc('b-ausencia', esc(b && b.nome) + ': não compareceu', 'WO de ' + esc(b && b.nome))}`}
    <label class="rot">Justificativa${participa ? ' (obrigatória se for WO do adversário)' : ''}<textarea class="campo" name="obs" rows="3" maxlength="500" placeholder="Ex.: combinamos sábado 8h e ele não apareceu."></textarea></label>
    <p class="dica">No Finals o WO vale na hora, sem esperar resposta. Lançou errado? Abra o jogo de novo e desfaça.</p>
    ${fechado ? '' : '<button class="btn btn-roxo" type="submit" style="background:var(--verm)">Confirmar WO</button>'}
    <p id="wo-msg" role="status"></p>
  </form>`;
}

function telaPerfil() {
  const e = S.eu;
  return voltar('Meu perfil', e.email) + `
  <form class="conteudo" data-form="perfil">
    ${e.admin ? '<a class="btn btn-roxo" href="#/admin" style="text-decoration:none">⚙ Admin · painel da coordenação</a>' : ''}
    <div style="display:flex;flex-direction:column;align-items:center;gap:6px">
      <label style="position:relative;cursor:pointer" aria-label="Trocar minha foto">${avatar(e, 96)}
        <span style="position:absolute;right:-2px;bottom:-2px;width:32px;height:32px;border-radius:50%;background:var(--roxo);color:#fff;display:flex;align-items:center;justify-content:center;border:2px solid #fff"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></span>
        <input type="file" accept="image/*" data-foto style="position:absolute;width:1px;height:1px;opacity:0"></label>
      <span class="dica">Toque na foto pra trocar · ${e.so_torneio ? 'Morador · torneios' : 'Grupo ' + esc(e.grupo)}${e.admin ? ' · Admin' : ''}</span>
      ${e.foto_url ? '<button type="button" class="link" data-acao="removerFoto">Remover minha foto</button>' : ''}</div>
    <div class="card" style="display:flex;flex-direction:column;gap:12px">
      <label class="rot">${soTorneio() ? 'Seu nome' : 'Nome no ranking'}<input class="campo" name="nome" value="${esc(e.nome)}" autocomplete="name" required maxlength="40"></label>
      <label class="rot">Celular (WhatsApp)<input class="campo" name="celular" type="tel" inputmode="tel" value="${esc(e.celular || '')}" placeholder="(19) 9____-____" autocomplete="tel"></label>
      <label class="rot"${soTorneio() ? ' style="display:none"' : ''}>Nascimento<input class="campo" name="nascimento" type="date" value="${esc(e.nascimento || '')}"><span class="dica" style="font-weight:400">No seu aniversário a faixa da tela inicial dá os parabéns (só o nome, sem idade).</span></label>
    </div>
    ${soTorneio() ? `<p style="text-align:center"><span class="dica" style="font-size:11px">Seu e-mail só você e a coordenação veem. <a href="#/privacidade">Política de privacidade</a> · <a href="#/termos">Termos de uso</a></span></p>` : `
    <div class="card" style="display:flex;flex-direction:column;gap:8px;${e.standby ? 'border-color:var(--roxo);background:#EFEAF8' : ''}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px">
        <span><b style="font-size:15px">Standby</b><br><span class="dica">${e.standby ? 'Ligado: fora dos jogos e da classificação até desligar (seus pontos ficam guardados)' : 'Desligado: você joga normalmente. Ligando no meio do mês, seu jogo sem placar vira WO pro adversário.'}</span></span>
        <button type="button" class="switch" role="switch" aria-checked="${e.standby}" data-acao="alterna" data-v="standby" aria-label="Standby"><i></i></button>
      </div>
      <span class="dica" style="font-size:11px">Seu e-mail e sua data de nascimento só você e a coordenação veem. <a href="#/privacidade">Política de privacidade</a> · <a href="#/termos">Termos de uso</a><br>Standby vale a partir da próxima rodada. Sem pontos no mês e conta pro limite de 60 dias sem jogar (regra 8.2), salvo afastamento médico avisado à coordenação.</span>
    </div>`}
    <button class="btn btn-bola" type="submit">Salvar</button>
    <p id="perfil-msg" role="status"></p>
    ${soTorneio() ? '' : `<a class="btn btn-linha" href="#/pagamentos">Meus pagamentos</a>
    <button type="button" class="btn btn-linha" data-acao="verTour">▶ Ver apresentação do app</button>`}
    <a class="btn btn-linha" href="#/senha">Trocar senha</a>
    <button class="btn btn-linha" type="button" data-acao="sair">Sair da conta</button>
  </form>`;
}

const avisosNaoLidos = () => { const visto = new Date((S.eu && S.eu.avisos_visto_em) || 0); return S.avisos.filter((a) => new Date(a.criado_em) > visto).length; };
async function marcarAvisosVistos() {
  if (!avisosNaoLidos()) return;
  const agora = new Date().toISOString();
  S.eu.avisos_visto_em = agora;
  const r = await sb.from('jogadores').update({ avisos_visto_em: agora }).eq('id', S.eu.id);
  if (r.error) console.error(r.error);
}
function telaAvisos() {
  const visto = new Date((S.eu && S.eu.avisos_visto_em) || 0);
  return voltar('Avisos', 'Publicados pela coordenação') + `<div class="conteudo">${S.avisos.map((v) => `
    <article class="card" style="padding:0;overflow:hidden">
      ${v.cartaz_url ? `<img src="${esc(v.cartaz_url)}" alt="Cartaz: ${esc(v.titulo)}" style="width:100%;display:block">` : ''}
      <div style="padding:12px 14px;display:flex;flex-direction:column;gap:6px">
        <div style="display:flex;justify-content:space-between"><b style="font-size:11px;letter-spacing:1px;color:var(--roxo)">${esc(v.tipo)}${new Date(v.criado_em) > visto ? ' <span class="tag" style="background:var(--bola);color:var(--noite)">NOVO</span>' : ''}</b><span class="dica">${new Date(v.criado_em).toLocaleDateString('pt-BR')}</span></div>
        <h2 class="cond" style="font-size:20px;line-height:1.15">${esc(v.titulo)}</h2>
        ${v.texto ? `<p style="font-size:14px;line-height:1.45;color:#3D3550;white-space:pre-line">${esc(v.texto)}</p>` : ''}
        ${v.arquivo_url ? `<a class="btn btn-linha" style="height:44px;font-size:14px" href="${esc(v.arquivo_url)}" target="_blank" rel="noopener">📎 Abrir ${esc(v.arquivo_nome || 'arquivo')}</a>` : ''}
        ${S.eu.admin ? `<button class="btn btn-linha" style="height:36px;font-size:12px;color:var(--verm)" data-acao="apagarAviso" data-id="${v.id}">Apagar aviso</button>` : ''}
      </div>
    </article>`).join('') || '<p class="dica">Nenhum aviso ainda.</p>'}</div>`;
}

const PROGRAMACAO = [
  ['2026-01-01', '2026-01-01', '01/01', 'Início do ranking 2026'],
  ['2026-01-30', '2026-01-30', '30/01', 'Pagamento da anuidade 2026'],
  ['2026-03-28', '2026-03-28', '28/03', '8º Torneio de Duplas Portal do Lago'],
  ['2026-09-26', '2026-09-26', '26/09', '9º Torneio de Duplas Portal do Lago'],
  ['2026-10-31', '2026-10-31', '31/10', 'Encerramento do ranking 2026'],
  ['2026-11-01', '2026-11-30', '01/11 a 30/11', 'Fase classificatória do Finals (simples)'],
  ['2026-12-01', '2026-12-04', '01/12 a 04/12', 'Semifinais do Finals — podem ser jogadas antes!'],
  ['2026-12-05', '2026-12-05', '05/12', 'Festa de encerramento'],
  ['2026-12-13', '2026-12-13', '13/12', 'Final do Finals (domingo de manhã)']
];
// programação de cada ano: guardada pela coordenação em config (programacao_AAAA); 2026 usa a lista acima
const anoProg = () => { const a = Math.max(Number(S.config.temporada) || 0, anoRanking()); return progDoAno(a + 1).length && new Date() >= fimFinals(a) ? a + 1 : a; };
function progDoAno(ano) {
  const c = S.config['programacao_' + ano];
  const l = Array.isArray(c) ? c : ano === 2026 ? PROGRAMACAO.map(([ini, fim, , titulo]) => ({ ini, fim, titulo })) : [];
  // evento com data a definir (sem: true) vai pro fim da lista
  return l.filter((x) => x && x.titulo && (x.ini || x.sem)).slice().sort((a, b) => (!!a.sem - !!b.sem) || (a.ini < b.ini ? -1 : a.ini > b.ini ? 1 : 0));
}
const ddmm = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const dataProg = (x) => (!x.fim || x.fim === x.ini ? ddmm(x.ini) : ddmm(x.ini) + ' a ' + ddmm(x.fim));
function telaProgramacao() {
  const hoje = new Date(), ano = anoProg(), lista = progDoAno(ano); let achou = false;
  return voltar('Programação ' + ano, 'Tênis Portal do Lago') + `<ol class="conteudo" style="list-style:none">${lista.map((x) => {
    if (x.sem) return `<li class="card" style="display:flex;justify-content:space-between;gap:10px;align-items:center;border:1.5px dashed #C9BDE4">
      <span><b style="font-size:12px;color:#7A3E0A">DATA A DEFINIR</b><br><span style="font-weight:600">${esc(x.titulo)}</span>${x.obs ? `<br><small class="dica">${esc(x.obs)}</small>` : ''}</span>
      <span class="tag" style="background:#FFF3E8;color:#7A3E0A;white-space:nowrap">EM BREVE</span></li>`;
    const fim = x.fim || x.ini, feito = new Date(fim + 'T23:59:59') < hoje, agora = !feito && new Date(x.ini + 'T00:00:00') <= hoje, prox = !feito && !agora && !achou;
    if (agora || prox) achou = true;
    // o que já passou fica cinza e apagado, com "JÁ FOI"; o que vem pela frente continua em destaque
    return `<li class="card${feito ? ' prog-feito' : ''}" style="display:flex;justify-content:space-between;gap:10px;align-items:center;${agora || prox ? 'border:2px solid var(--roxo)' : ''}">
      <span><b style="font-size:12px;color:${feito ? 'inherit' : 'var(--roxo)'}">${feito ? '✓ ' : ''}${dataProg(x)}</b><br><span style="font-weight:600;${feito ? 'text-decoration:line-through;text-decoration-color:rgba(0,0,0,.25)' : ''}">${esc(x.titulo)}</span></span>
      ${agora || prox ? `<span class="tag" style="background:var(--bola);color:var(--noite)">${agora ? 'AGORA' : 'PRÓXIMO'}</span>` : feito ? '<span class="tag" style="background:#ECEAF0;color:#5E586B;white-space:nowrap">JÁ FOI</span>' : ''}</li>`;
  }).join('') || `<li class="card"><span class="dica">A programação de ${ano} ainda vai ser divulgada pela coordenação.</span></li>`}</ol>`;
}
// Admin: editar a programação (rascunho em S.admin.prog até salvar)
// Admin: ler e editar o regulamento (o que salvar aqui é o que todo mundo vê em Regulamento)
function adminRegulamento() {
  const r = regAtual(), ed = S.admin.reg;
  if (!ed) return `<section class="card" style="display:flex;flex-direction:column;gap:8px"><b class="cond" style="font-size:20px">Regulamento</b>
    <span class="dica">${esc(r.sub || REG_SUB)}${r.em ? ' · editado em ' + new Date(r.em).toLocaleDateString('pt-BR') : ''}. O que você salvar aqui é o que todo mundo vê na tela Regulamento.</span>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><a class="btn btn-linha" href="#/regulamento">Ler</a><button type="button" class="btn btn-roxo" data-acao="regEditar">Editar</button></div></section>`;
  return `<section class="card" style="display:flex;flex-direction:column;gap:8px;border:2px solid var(--roxo)"><b class="cond" style="font-size:20px">Editar regulamento</b>
    <label class="rot">Versão e vigência (aparece embaixo do título)<input class="campo" name="regSub" value="${esc(ed.sub || '')}" maxlength="80"></label>
    <label class="rot">Texto<textarea class="campo" name="regTexto" rows="18" style="height:auto;min-height:320px;padding:10px;font-size:13px;line-height:1.45;resize:vertical">${esc(ed.texto)}</textarea></label>
    <span class="dica">Escreva <b>[NEW]</b> no começo de uma linha pra marcar uma novidade com a etiqueta NEW. Mudar o texto não muda as contas do app (pontos do WO, standby etc.): pra isso me avise.</span>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button type="button" class="btn btn-linha" data-acao="regCancelar">Cancelar</button><button type="button" class="btn btn-roxo" data-acao="regSalvar">Salvar</button></div></section>`;
}
function adminProgramacao() {
  const base = anoProg(), padrao = new Date().getMonth() >= 9 ? base + 1 : base;
  if (!S.admin.prog) S.admin.prog = { ano: padrao, itens: progDoAno(padrao).map((x) => ({ ...x })) };
  const pr = S.admin.prog, anterior = progDoAno(pr.ano - 1);
  return `<section class="card" style="display:flex;flex-direction:column;gap:10px"><b class="cond" style="font-size:20px">Programação</b>
    <div class="abas" role="tablist" style="grid-template-columns:1fr 1fr">${[base, base + 1].map((a) => `<button class="aba${a === pr.ano ? '' : ''}" role="tab" aria-selected="${a === pr.ano}" data-acao="progAno" data-v="${a}" style="${a === pr.ano ? '' : 'color:var(--roxo)'}">${a}</button>`).join('')}</div>
    <span class="dica">Aparece na tela "Programação ${anoProg()}" pra todo mundo.${pr.ano > base ? ` A de ${pr.ano} aparece pra todo mundo depois da final do Finals ${base}, e é ela que libera o botão "Iniciar temporada ${pr.ano}".` : ''} Evento ainda sem data: marque "Data a definir".</span>
    ${!pr.itens.length && anterior.length ? `<button type="button" class="btn btn-linha" data-acao="progCopiar">Copiar a de ${pr.ano - 1} com as datas um ano pra frente</button>` : ''}
    ${pr.itens.map((x, i) => `<div class="prog-ed">
      <label class="rot" style="grid-area:t">Evento<input class="campo" data-prog="${i}" data-campo="titulo" value="${esc(x.titulo || '')}" maxlength="80"></label>
      <label class="rot" style="grid-area:a">De<input class="campo" type="date" data-prog="${i}" data-campo="ini" value="${esc(x.ini || '')}"></label>
      <label class="rot" style="grid-area:b">Até (opcional)<input class="campo" type="date" data-prog="${i}" data-campo="fim" value="${esc(x.fim && x.fim !== x.ini ? x.fim : '')}"></label>
      <button type="button" class="ic-mini" style="grid-area:x;align-self:end;color:var(--verm)" data-acao="progTirar" data-v="${i}" aria-label="Tirar ${esc(x.titulo || 'evento')}">✕</button>
      <label style="grid-column:1/-1;display:flex;gap:8px;align-items:center;font-size:13px;font-weight:600"><input type="checkbox" data-prog="${i}" data-campo="sem"${x.sem ? ' checked' : ''} style="width:18px;height:18px;accent-color:var(--roxo)">Data a definir (sem data ainda)</label>
      ${x.sem ? `<label class="rot" style="grid-column:1/-1">Recado (opcional)<input class="campo" data-prog="${i}" data-campo="obs" value="${esc(x.obs || '')}" maxlength="80" placeholder="Ex.: logo mais divulgaremos"></label>` : ''}</div>`).join('')}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button type="button" class="btn btn-linha" data-acao="progMais">+ Evento</button><button type="button" class="btn btn-roxo" data-acao="progSalvar">Salvar ${pr.ano}</button></div>
  </section>`;
}

// Rei do Pneu: quem aplicou mais 6×0 no ano, só nos jogos do ranking mensal (Finals e WO não contam).
// Prêmio (um tubo de bolas) a partir do ranking 2027; em 2026 a classificação vale só pela honra.
const REI_PNEU_PREMIO = 2027;
// 2026: janeiro a setembro foram jogados no app antigo (Ranking Online); os pneus desses meses vieram de lá (puxados em 19/11/2026,
// sem WO). Outubro em diante sai do nosso banco.
// [mês, quem aplicou, vítima, placar (de quem aplicou), quantos pneus no jogo]
const PNEUS_HISTORICO = { 2026: [[1, "EDUARDO MANCINO", "RAFAEL MATA", "6/0 6/1", 1], [1, "DANNIS", "CAIO CLARO", "6/1 6/0", 1], [1, "VITOR ABATE", "GUILHERME ABATE", "6/0 6/0", 2], [1, "JAYME JUNIOR", "FELIPE CASAGRANDE", "6/1 6/0", 1], [1, "ADIRLEY RODRIGUES", "DANI GESUALDO", "6/0 6/0", 2], [2, "EDUARDO MANCINO", "EDUARDO BENTO", "6/1 6/0", 1], [2, "CAIQUE LOURENÇO", "MARLON PEREIRA", "6/0 6/0", 2], [2, "CAIO CLARO", "LEANDRO OCKNER", "6/0 6/1", 1], [2, "JOÃO ALBO", "JOÃO MINGATO", "6/0 5/7 10/8", 1], [2, "LEANDRO MEIRA", "ALINE VASCONCELLOS", "6/0 6/0", 2], [3, "EDUARDO MANCINO", "MATEUS ELER", "6/1 6/0", 1], [3, "MARLON PEREIRA", "ANDRÉ VIP", "6/2 6/0", 1], [3, "JOÃO ZANIBON", "LEANDRO MEIRA", "6/0 6/0", 2], [4, "RODRIGO GALVÃO", "VINÍCIUS SQUARIZZI", "6/3 6/0", 1], [4, "GUSTAVO CARON", "VITOR ABATE", "6/0 6/2", 1], [4, "PEDRO MEIRA", "MATEUS RIZZO", "6/0 7/5", 1], [4, "GUILHERME AZEVEDO", "ALINE VASCONCELLOS", "6/1 6/0", 1], [5, "EDUARDO MANCINO", "DANNIS", "6/0 6/0", 2], [5, "GUILHERME AZEVEDO", "JOÃO MINGATO", "6/0 6/2", 1], [5, "LUIS BASSO", "DANI GESUALDO", "6/0 6/0", 2], [5, "GUSTAVO SABATINE", "ALINE VASCONCELLOS", "6/0 6/0", 2], [6, "WAGNER PEREIRA", "VINÍCIUS SQUARIZZI", "7/6 6/0", 1], [6, "HENRIQUE SABATINE", "ARTUR CLARO", "5/7 6/0 10/5", 1], [6, "ANDRÉ VIP", "SEMER", "6/0 6/3", 1], [6, "LUIS BASSO", "LUCAS BENTO", "6/1 6/0", 1], [6, "JOÃO ALBO", "JOÃO MINGATO", "6/2 6/0", 1], [7, "ALAN CLARO", "WAGNER PEREIRA", "6/0 7/6", 1], [7, "RODRIGO GALVÃO", "FERNANDO AFONSO", "6/1 6/0", 1], [7, "GERSON STEIN", "LEANDRO OCKNER", "6/2 6/0", 1], [7, "GABRIEL OTTOBONI", "RODRIGO MEIRA VIP COLCHÕES", "6/4 6/0", 1], [7, "LUIS BASSO", "ADIR SOUSA", "6/3 6/0", 1], [7, "DIEGO ZANELLI", "GABRIELE SABATINE", "4/6 6/0 13/11", 1], [8, "ALAN CLARO", "MATEUS ELER", "6/0 6/2", 1], [8, "RENAN BASSO", "HENRIQUE SABATINE", "6/1 6/0", 1], [8, "PETTER SAES", "GABRIELE SABATINE", "6/0 6/0", 2], [8, "GUILHERME AZEVEDO", "GUSTAVO SABATINE", "6/0 6/1", 1], [9, "DANIEL RIZZO", "CHARLES JORGE", "6/0 5/7 10/6", 1], [9, "RENAN BASSO", "MARLON PEREIRA", "6/0 6/1", 1], [9, "WESLLEY OLIVEIRA", "VINÍCIUS SQUARIZZI", "6/3 6/0", 1], [9, "JAYME JUNIOR", "GABRIELE SABATINE", "1/6 6/0 10/7", 1]] };
async function pneusDoAno(ano) {
  S.pneusAno = S.pneusAno || {};
  if (!S.pneusAno[ano]) {
    const { data, error } = await todas(() => sb.from('jogos').select('mes,jogador_a,jogador_b,sets,wo_de').gte('mes', ano + '-01').lte('mes', ano + '-12').order('mes').order('id'));
    if (error) throw error;
    S.pneusAno[ano] = data;
  }
  const cont = {}, vit = {};
  const soma = (id, n, mes, vitima, placar) => { cont[id] = (cont[id] || 0) + n; (vit[id] = vit[id] || []).push({ mes, vitima, placar, n }); };
  S.pneusAno[ano].forEach((g) => {
    if (g.wo_de || !g.sets || !g.jogador_b) return;   // WO não conta
    const na = g.sets.filter(([x, y]) => x === 6 && y === 0).length, nb = g.sets.filter(([x, y]) => x === 0 && y === 6).length;
    if (na) soma(g.jogador_a, na, g.mes, (porId(g.jogador_b) || {}).nome, placarTxt(g.sets));
    if (nb) soma(g.jogador_b, nb, g.mes, (porId(g.jogador_a) || {}).nome, placarTxt(g.sets.map(([x, y]) => [y, x])));
  });
  const doBanco = (nome) => S.jogadores.find((x) => semAcento(x.nome) === semAcento(nome));
  const bonito = (nome) => (doBanco(nome) || {}).nome || String(nome).toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  (PNEUS_HISTORICO[ano] || []).forEach(([m, quem, vitima, placar, n]) => {
    const j = doBanco(quem);
    if (j) soma(j.id, n, ano + '-' + String(m).padStart(2, '0'), bonito(vitima), placar);
  });
  let pos = 0, ant = null;
  return Object.entries(cont).map(([id, n]) => ({ j: porId(id), n, vitimas: (vit[id] || []).sort((p, q) => p.mes.localeCompare(q.mes)) })).filter((x) => x.j)
    .sort((a, b) => b.n - a.n || a.j.nome.localeCompare(b.j.nome))
    .map((x, i) => { if (x.n !== ant) { pos = i + 1; ant = x.n; } return { ...x, pos }; });
}
// tela "Rei do Pneu" (antigo Resumo do mês): classificação do ano + um resuminho do mês embaixo
async function telaResumo() {
  try { localStorage.setItem('viu-rei-pneu', '1'); } catch (e) { /* sem armazenamento: o selo continua */ }
  // botões de ano no topo: o ano novo começa zerado; o anterior fica pra ver quem foi o rei
  const ano = String(anoEscolhido('anoRei'));
  const lista = await pneusDoAno(ano).catch(() => null);
  const premio = Number(ano) >= REI_PNEU_PREMIO
    ? `Quem aplicar mais pneus em ${ano} ganha <b style="color:var(--bola)">um tubo de bolas</b> 🎾`
    : `Em ${ano} é só pela honra 😄 · a partir de ${REI_PNEU_PREMIO} o Rei do Pneu do ano ganha <b style="color:var(--bola)">um tubo de bolas</b> 🎾`;
  // mostra só até o 4º lugar (empatados entram juntos)
  const reis = (lista || []).filter((x) => x.pos === 1), resto = (lista || []).filter((x) => x.pos > 1 && x.pos <= 4), fora = (lista || []).filter((x) => x.pos > 4).length;
  const eu = S.eu && S.eu.id;
  // tocar no nome abre as vítimas (de quem ele tirou os pneus)
  const MESES_C = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const vitimas = (x, escuro) => S.reiAberto !== x.j.id ? '' : `<div class="vitimas${escuro ? ' esc' : ''}"><b class="cond">😈 Essas foram as vítimas</b>
      ${x.vitimas.map((v) => `<div class="vit"><span class="vit-m">${MESES_C[Number(v.mes.slice(5, 7)) - 1]}</span><span class="vit-n">${esc(v.vitima || '?')}</span><span class="vit-p">${esc(v.placar)}</span>${v.n > 1 ? `<span class="vit-x">×${v.n}</span>` : ''}</div>`).join('')}</div>`;
  const linha = (x) => `<button type="button" data-acao="reiVitimas" data-id="${x.j.id}" aria-expanded="${S.reiAberto === x.j.id}" class="card rei-linha" style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:10px 12px;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;${x.j.id === eu ? 'border:2px solid var(--roxo)' : ''}">
      <b class="cond" style="width:30px;font-size:20px;color:var(--roxo)">${x.pos}º</b>${avatar(x.j, 40)}
      <span style="flex-grow:1;font-weight:600">${esc(x.j.nome)}${x.j.id === eu ? ' <small class="dica">(você)</small>' : ''}</span>
      <b class="cond" style="font-size:24px">${x.n}</b><small class="dica">${x.n === 1 ? 'pneu' : 'pneus'}</small><span class="rei-seta" aria-hidden="true">${S.reiAberto === x.j.id ? '▴' : '▾'}</span>${vitimas(x)}</button>`;
  // resuminho do mês (setas pra ver os meses anteriores)
  const mesesAno = S.meses.filter((m) => m.id.startsWith(ano + '-')), gi = (i) => S.meses.indexOf(mesesAno[i]);
  const idx = Math.max(0, mesesAno.indexOf(S.meses[S.mesResumo || 0])), mes = mesesAno[idx];
  const todos = !mes ? [] : S.mesAtual && mes.id === S.mesAtual.id ? S.jogos : await jogosDoMes(mes.id).catch(() => []);
  const js = todos.filter((g) => g.jogador_b), jogados = js.filter((g) => g.sets && !g.wo_de), wos = js.filter((g) => g.wo_de);
  const pneusMes = jogados.reduce((n, g) => n + g.sets.filter(([x, y]) => (x === 6 && y === 0) || (x === 0 && y === 6)).length, 0);
  const num = (n, t) => `<div style="text-align:center"><b class="cond" style="display:block;font-size:26px;line-height:1">${n}</b><small class="dica">${t}</small></div>`;
  return voltar('Rei do Pneu', 'Quem mais aplicou 6×0 no ranking ' + ano) + `<div style="background:#2A1650;padding:0 16px 14px">${chipsAno('anoRei')}</div><div class="conteudo">
    <section class="card" style="background:var(--noite);color:#fff;border:0;display:flex;flex-direction:column;gap:12px;align-items:center;text-align:center;padding:18px 16px">
      <span style="display:flex;position:relative;margin-top:18px">${PNEU(84)}<span style="position:absolute;top:-20px;left:50%;transform:translateX(-50%) rotate(-10deg);font-size:30px;line-height:1;filter:drop-shadow(0 2px 3px rgba(0,0,0,.4))" aria-hidden="true">👑</span></span>
      <b class="cond" style="font-size:26px;line-height:1;letter-spacing:.5px">REI DO PNEU ${ano}</b>
      ${lista === null ? '<p style="color:rgba(255,255,255,.75)">Não deu pra carregar agora. Tente de novo.</p>'
        : !reis.length ? `<p style="color:rgba(255,255,255,.75)">${Number(ano) > anoRanking() || !mesesAno.length ? 'Ano novo, contagem zerada! O primeiro pneu de ' + ano + ' sai quando a temporada começar.' : 'Ninguém aplicou pneu ainda.'}</p>`
        : reis.map((x) => `<button type="button" data-acao="reiVitimas" data-id="${x.j.id}" aria-expanded="${S.reiAberto === x.j.id}" style="display:flex;flex-wrap:wrap;align-items:center;gap:12px;background:rgba(216,241,69,.14);border:0;border-radius:14px;padding:10px 14px;width:100%;box-sizing:border-box;text-align:left;font:inherit;color:inherit;cursor:pointer">
            ${avatar(x.j, 56)}<span style="flex-grow:1"><small style="color:var(--bola);font-weight:700">👑 ${reis.length > 1 ? 'EMPATADO NA LIDERANÇA' : 'LÍDER'}</small><br><b style="font-size:17px">${esc(x.j.nome)}</b></span>
            <span style="text-align:center"><b class="cond" style="font-size:34px;line-height:1;color:var(--bola)">${x.n}</b><br><small style="color:rgba(255,255,255,.7)">${x.n === 1 ? 'pneu' : 'pneus'}</small></span><span class="rei-seta" style="color:var(--bola)" aria-hidden="true">${S.reiAberto === x.j.id ? '▴' : '▾'}</span>${vitimas(x, true)}</button>`).join('')}
      ${reis.length ? '<small style="color:rgba(255,255,255,.6)">Toque no nome pra ver as vítimas</small>' : ''}
      <small style="color:rgba(255,255,255,.8);line-height:1.4">${premio}</small>
    </section>
    ${resto.map(linha).join('')}
    ${fora ? `<p class="dica" style="text-align:center">E mais ${fora} ${fora === 1 ? 'jogador aplicou' : 'jogadores aplicaram'} pneu em ${ano}.</p>` : ''}
    <p class="dica" style="text-align:center">Conta cada set 6×0 aplicado nos jogos do ranking. Finals e WO não contam.</p>
    <section class="card" style="display:flex;flex-direction:column;gap:10px;margin-top:6px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <button class="ic-mini" data-acao="resumoMes" data-v="${gi(idx + 1)}" ${idx >= mesesAno.length - 1 ? 'disabled style="opacity:.3"' : ''} aria-label="Mês anterior">‹</button>
        <b class="cond" style="font-size:18px">Resumo de ${mes ? nomeMes(mes.id) : '—'}</b>
        <button class="ic-mini" data-acao="resumoMes" data-v="${gi(idx - 1)}" ${idx <= 0 ? 'disabled style="opacity:.3"' : ''} aria-label="Próximo mês">›</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${num(jogados.length, 'jogos')}${num(pneusMes, pneusMes === 1 ? 'pneu' : 'pneus')}${num(wos.length, wos.length === 1 ? 'WO' : 'WOs')}</div>
    </section>
  </div>`;
}

const secoesTexto = (secoes) => secoes.map(([t, x]) => `<section class="card"><h2 class="cond" style="font-size:18px;margin-bottom:6px">${esc(t)}</h2><p style="font-size:14px;line-height:1.5;white-space:pre-line">${esc(x)}</p></section>`).join('');
function telaPrivacidade() {
  return voltar('Política de privacidade', 'Atualizada em ' + PRIVACIDADE_DATA) + `<div class="conteudo">${secoesTexto(PRIVACIDADE)}<p class="dica"><a href="#/termos">Termos de uso</a></p></div>`;
}
function telaTermos() {
  return voltar('Termos de uso', 'Atualizados em ' + TERMOS_DATA) + `<div class="conteudo">${secoesTexto(TERMOS)}<p class="dica"><a href="#/privacidade">Política de privacidade</a></p></div>`;
}
// política e termos também abrem antes do login (tela de entrar/inscrição), numa janela por cima
function abrirTexto(qual) {
  const priv = qual === 'privacidade', d = document.createElement('div');
  d.className = 'zoom texto-legal'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', priv ? 'Política de privacidade' : 'Termos de uso');
  d.innerHTML = `<div class="texto-legal-c"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h1 class="cond" style="font-size:22px">${priv ? 'Política de privacidade' : 'Termos de uso'}</h1><button class="btn btn-linha" type="button" data-fechar style="height:40px;padding:0 14px">Fechar</button></div><small class="dica">Atualizada em ${priv ? PRIVACIDADE_DATA : TERMOS_DATA}</small>${secoesTexto(priv ? PRIVACIDADE : TERMOS)}</div>`;
  const volta = document.activeElement;
  const fechar = () => { d.remove(); document.removeEventListener('keydown', esc1); if (volta && volta.isConnected && volta.focus) volta.focus(); };
  const esc1 = (e) => { if (e.key === 'Escape') fechar(); };
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-fechar]')) fechar(); });
  document.addEventListener('keydown', esc1); document.body.appendChild(d); d.querySelector('[data-fechar]').focus();
}
document.addEventListener('click', (ev) => { const b = ev.target.closest && ev.target.closest('[data-texto]'); if (b) { ev.preventDefault(); abrirTexto(b.dataset.texto); } });

function linhaFinals(g, fz) {
  const a = porId(g.jogador_a), b = porId(g.jogador_b), v = g.sets ? (M.resultado(g.sets).aVenceu ? g.jogador_a : g.jogador_b) : null;
  const pode = S.eu.admin || ((g.jogador_a === S.eu.id || g.jogador_b === S.eu.id) && fz.fase === g.fase && !gravadoPorOutro(g));
  return `<div class="card" style="padding:10px 12px;display:flex;flex-direction:column;gap:6px">
    <div class="confronto"><div class="p${v === g.jogador_a ? ' v' : ''}">${avatar(a, 30)}<span class="nm"><span>${esc(a && a.nome)}</span>${v === g.jogador_a ? VENCEU : ''}</span></div><span class="vs-mini" role="img" aria-label="contra"><span class="vs-txt" aria-hidden="true">VS</span></span>
      <div class="p${v === g.jogador_b ? ' v' : ''}" style="justify-content:flex-end"><span class="nm" style="align-items:flex-end;text-align:right"><span>${esc(b && b.nome)}</span>${v === g.jogador_b ? VENCEU : ''}</span>${avatar(b, 30)}</div></div>
    ${g.wo_de ? woBlocoF(g, pode) : g.sets ? placarTV(g.sets, pode ? '#/fplacar/' + g.id : '') : `<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;font-weight:600;color:var(--tinta2)"><span>🎾 ${esc((porId(bolasFinals(g.ano, g.grupo)[g.id]) || {}).nome || '?')} traz as bolas</span>${pode ? `<span style="display:flex;gap:14px"><a href="#/fwo/${g.id}" style="color:var(--verm)">WO</a><a href="#/fplacar/${g.id}">Gravar placar</a></span>` : '<span>Pendente</span>'}</div>`}
  </div>`;
}
// colunas lado a lado das duas chaves do Finals
const fzCel = (j, extra = '', ok = false) => `<div class="fz-cel${ok ? ' ok' : ''}">${avatar(j, 28)}<span class="fz-nm">${esc(j ? j.nome : '—')}</span>${extra}</div>`;
const fzCols = (c1, c2) => `<div class="fz-cols"><section class="fz-col" aria-label="Chave 1"><b class="fz-tit">CHAVE 1</b>${c1}</section><section class="fz-col" aria-label="Chave 2"><b class="fz-tit">CHAVE 2</b>${c2}</section></div>`;
const fzSorteio = (a, b, pa, pb) => `<div class="fz-sort"><b>SORTEIO</b><br>${pa}º ${esc(a ? a.nome : '—')}<br>ou ${pb}º ${esc(b ? b.nome : '—')}</div>`;
// colunas de um sorteio (antes de montar): ids na ordem 1º..8º e a chave de cada um
const fzColsSorteio = (vagas) => fzCols(...[1, 2].map((c) => vagas.filter((v) => v.chave === c).map((v) => fzCel(porId(v.id), `<small>${v.seed}º</small>`)).join('')));
const fzProj = (rotA, a, rotB, b) => `<div class="card fz-proj"><span><small>${rotA}</small><b>${esc(a ? a.nome : 'a definir')}</b></span><span class="vs-mini" aria-hidden="true"><span class="vs-txt">VS</span></span><span style="text-align:right"><small>${rotB}</small><b>${esc(b ? b.nome : 'a definir')}</b></span></div>`;

// chaveamento desenhado (semis → final → troféu), no estilo de chave de campeonato
const nomeCurto = (j) => { if (!j) return ''; const n = j.nome.trim().split(/\s+/)[0]; return n.length > 11 ? n.slice(0, 10) + '…' : n; };
// chaves[c] = linhas da chave: { j, txt, pts, ok }; sf[k] = [a, b, jogo, rotA, rotB, projeção]; fin = [f1, f2, final]
// dia da final do Finals de cada ano (aparece em amarelo em cima do troféu)
const DATA_FINAL = { 2026: '13/12', 2027: '4/12' };
// dia da semana e horário da final de cada grupo (2026: adiada pro domingo 13/12 de manhã)
const DIA_FINAL = { 2026: 'DOMINGO' };
const HORA_FINAL = { 2026: { C: '7H30', B: '9H00', A: '10H30' } };
// dia seguinte à final: até ali o Finals está "rolando" (padrão: 06/12)
function fimFinals(ano) { const d = DATA_FINAL[ano]; if (!d) return new Date(ano, 11, 6); const [dd, mm] = d.split('/').map(Number); return new Date(ano, mm - 1, dd + 1); }
const ddmmData = (d) => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
function chaveSVG({ chaves, sf, fin, campeao, titulo, ano }) {
  const W = 660, OURO = '#E8B923', VERDE = '#4ADE80';
  const box = (x, y, w, rot, j, ven, proj) => {
    const cor = ven ? OURO : '#fff';
    return `<rect x="${x}" y="${y}" width="${w}" height="40" rx="6" fill="${ven ? 'rgba(232,185,35,.12)' : 'rgba(255,255,255,.04)'}" stroke="${cor}" stroke-width="${ven ? 2.2 : 1.4}"/>
      <text x="${x + w / 2}" y="${y + 13}" text-anchor="middle" font-size="8.5" font-weight="700" letter-spacing=".8" fill="${ven ? OURO : 'rgba(255,255,255,.55)'}">${esc(rot)}</text>
      <text x="${x + w / 2}" y="${y + 31}" text-anchor="middle" font-size="13" font-weight="700" fill="${j ? (proj ? 'rgba(255,255,255,.6)' : cor) : 'rgba(255,255,255,.35)'}"${proj ? ' font-style="italic"' : ''}>${j ? esc(nomeCurto(j)) + (proj ? '?' : '') : 'a definir'}</text>`;
  };
  const placar = (x, y, g) => (g && g.sets ? `<text x="${x}" y="${y}" text-anchor="middle" font-size="9.5" font-weight="600" fill="rgba(255,255,255,.7)">${g.wo_de ? 'WO de ' + esc(nomeCurto(porId(g.wo_de))) : esc(placarTxt(g.sets))}</text>` : '');
  const linha = (d, ok) => `<path d="${d}" fill="none" stroke="${ok ? OURO : 'rgba(255,255,255,.8)'}" stroke-width="1.5"/>`;
  const cabec = (x, t) => `<text x="${x}" y="52" text-anchor="middle" font-size="9" font-weight="800" letter-spacing="1.6" fill="rgba(255,255,255,.5)">${t}</text>`;
  // colunas: chave 106 · semifinal 88 · finalista 66 · troféu 52 (simétrico)
  const BX = [6, 548], SX = [128, 444], FX = [232, 362], C = 304, BY = 64, Y = [76, 172], YF = 124;
  let o = `<text x="${W / 2}" y="26" text-anchor="middle" font-family="'Barlow Semi Condensed',sans-serif" font-size="22" font-weight="800" letter-spacing="1" fill="${OURO}">${esc(titulo)}</text>`;
  o += cabec(BX[0] + 53, 'FASE DE GRUPOS') + cabec(SX[0] + 44, 'SEMIFINAL 1') + cabec(W / 2, 'FINAL') + cabec(SX[1] + 44, 'SEMIFINAL 2') + cabec(BX[1] + 53, 'FASE DE GRUPOS');
  [0, 1].forEach((k) => {
    // bloco da chave
    const bx = BX[k];
    o += `<rect x="${bx}" y="${BY}" width="106" height="172" rx="8" fill="rgba(255,255,255,.04)" stroke="rgba(255,255,255,.8)" stroke-width="1.4"/>
      <text x="${bx + 53}" y="${BY + 18}" text-anchor="middle" font-family="'Barlow Semi Condensed',sans-serif" font-size="13" font-weight="800" letter-spacing="2" fill="#D8F145">CHAVE ${k + 1}</text>`;
    (chaves[k] || []).forEach((l, i) => {
      const y = BY + 30 + i * 34;
      o += `<rect x="${bx + 5}" y="${y}" width="96" height="30" rx="5" fill="${l.ok ? 'rgba(74,222,128,.14)' : 'transparent'}"/>
        <text x="${bx + 11}" y="${y + 19}" font-size="11.5" font-weight="${l.j ? 700 : 600}" fill="${l.ok ? VERDE : l.j ? '#fff' : 'rgba(255,255,255,.5)'}"${l.j ? '' : ' font-style="italic"'}>${esc(l.j ? nomeCurto(l.j) : l.txt)}</text>
        ${l.pts != null ? `<text x="${bx + 96}" y="${y + 19}" text-anchor="end" font-size="11" font-weight="800" fill="${l.ok ? VERDE : 'rgba(255,255,255,.7)'}">${l.pts}</text>` : ''}`;
    });
    // 1º da chave segue pra semifinal do mesmo lado
    o += linha(k ? `M${bx} ${Y[0] + 20}H${SX[1] + 88}` : `M${bx + 106} ${Y[0] + 20}H${SX[0]}`, false);
    // semifinal
    const [a, b, g, ra, rb, proj] = sf[k], v = g && g.sets ? vencedor(g) : null, sx = SX[k];
    o += box(sx, Y[0], 88, ra, a, v && a && v === a.id, proj) + box(sx, Y[1], 88, rb, b, v && b && v === b.id, proj) + placar(sx + 44, Y[1] + 54, g);
    const ancS = k ? sx : sx + 88, mx = k ? ancS - 8 : ancS + 8, ancF = k ? FX[1] + 66 : FX[0];
    o += linha(`M${ancS} ${Y[0] + 20}H${mx}V${Y[1] + 20}H${ancS}M${mx} ${YF + 20}H${ancF}`, !!v);
    // finalista
    const f = fin[k], fv = fin[2] && fin[2].sets ? vencedor(fin[2]) : null;
    o += box(FX[k], YF, 66, 'FINALISTA', f, fv && f && fv === f.id, false);
    o += linha(k ? `M${FX[1]} ${YF + 20}H${C + 52}` : `M${FX[0] + 66} ${YF + 20}H${C}`, fv && f && fv === f.id);
  });
  o += `<rect x="${C}" y="${YF - 12}" width="52" height="64" rx="8" fill="rgba(232,185,35,.08)" stroke="${OURO}" stroke-width="1.6"/>
    <g transform="translate(${C + 6} ${YF - 6}) scale(.84)">${TROFEU(48).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>`;
  if (DATA_FINAL[ano]) o += `<text x="${W / 2}" y="${YF - 20}" text-anchor="middle" font-family="'Barlow Semi Condensed',sans-serif" font-size="16" font-weight="800" letter-spacing=".5" fill="#FFD60A">${DATA_FINAL[ano]}</text>`;
  o += campeao ? `<text x="${W / 2}" y="${YF + 72}" text-anchor="middle" font-size="9" font-weight="800" letter-spacing="1.5" fill="${OURO}">CAMPEÃO</text><text x="${W / 2}" y="${YF + 88}" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">${esc(nomeCurto(campeao))}</text>` : placar(W / 2, YF + 70, fin[2]);
  return `<div class="chave-svg"><div class="chave-scroll" tabindex="0" role="region" aria-label="Chaveamento (arraste pro lado)"><svg viewBox="0 0 ${W} 250" width="${W}" height="250" font-family="Inter,system-ui,sans-serif" role="img" aria-label="Chaveamento: ${esc(sf.map((x, k) => 'semifinal ' + (k + 1) + ', ' + (x[0] ? x[0].nome : 'a definir') + ' contra ' + (x[1] ? x[1].nome : 'a definir')).join('; '))}">${o}</svg></div><small class="chave-dica">← arraste pro lado pra ver as chaves →</small></div>`;
}

// lista de torneios: cada um abre a sua tela
// Finals acontecendo: da montagem até o fim (some quando os 3 grupos encerram ou no dia seguinte à final)
function finalsAgora() {
  const ano = anoFinals(), fz = S.finals.filter((f) => f.ano === ano);
  return fz.length > 0 && !S.mesAtual && new Date() < fimFinals(ano) && !(fz.length === 3 && fz.every((f) => f.fase === 'encerrado'));
}
// ---------- torneios (a coordenação cria quantos quiser; cada um fica em config.torneio_<id>) ----------
// Jogos dos torneios ficam em torneio_jogos: não somam nada no ranking, que segue normal enquanto tem torneio.
const TORNEIO_10 = 'duplas-10';
const BASE_TORNEIO = { classes: ['A', 'B', 'C'], inscricoes: false, publicado: false, aberto: false, camisetas: true, valor: null, valor_camiseta: null, pix_chave: '19997635743', pix_nome: 'Daniella Gesualdo', zap: '19996194094', zap_nome: 'Daniella', data: '', obs: '', insc_ini: '', insc_fim: '', foto_url: '' };
const TORNEIO_PADRAO = { ...BASE_TORNEIO, nome: '10º Torneio de Duplas', publicado: true, aberto: true, foto_url: 'icones/torneio-10.png?v=3', criado_em: '2026-11-01' };
// torneio ainda sem data definida: mostra este aviso no lugar das datas (tirar daqui quando a data sair)
const SEM_DATA = { [TORNEIO_10]: 'Datas ainda sem previsão · logo mais divulgaremos' };
let TORNEIO = TORNEIO_10;   // o torneio aberto na tela agora (do jogador ou do Admin)
const torneioCfg = (id = TORNEIO) => ({ ...(id === TORNEIO_10 ? TORNEIO_PADRAO : { ...BASE_TORNEIO, nome: 'Torneio' }), ...((S.config || {})['torneio_' + id] || {}) });
function torneiosIds() {
  const ids = Object.keys(S.config || {}).filter((k) => k.startsWith('torneio_') && S.config[k] && typeof S.config[k] === 'object').map((k) => k.slice(8));
  if (!ids.includes(TORNEIO_10)) ids.push(TORNEIO_10);
  return ids.sort((a, b) => String(torneioCfg(b).criado_em || '').localeCompare(String(torneioCfg(a).criado_em || '')));
}
// o logo do 10º em SVG saía torto no iPhone (texto em curva): troca pelo PNG pronto, mesmo se ficou salvo no banco
const LOGO_10 = 'icones/torneio-10.png?v=3';
const fotoTorneio = (cfg) => (/^icones\/torneio-10\.svg/.test(cfg.foto_url || '') ? LOGO_10 : cfg.foto_url || 'icones/logo.png');
const torneioVisivel = (id) => torneioCfg(id).publicado === true || !!(S.eu && S.eu.admin);
// inscrição aberta = a coordenação abriu e hoje está dentro das datas (quando tiver datas): abre e fecha sozinha
function torneioAberto(id = TORNEIO) {
  if (!S.tinsc) return false;
  const c = torneioCfg(id), h = hojeISO();
  return c.inscricoes === true && c.publicado === true && !(c.insc_ini && h < c.insc_ini) && !(c.insc_fim && h > c.insc_fim);
}
const algumTorneioAberto = () => torneiosIds().some((id) => torneioAberto(id));
const diaMes = (iso) => (iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '');
function situacaoTorneio(id) {
  const c = torneioCfg(id), fs = Object.values(c.fases || {}), h = hojeISO();
  if (!c.publicado) return { txt: 'RASCUNHO · SÓ A COORDENAÇÃO VÊ' };
  if (fs.length && fs.every((f) => f === 'encerrado')) return { txt: 'ENCERRADO' };
  if (fs.length) return { txt: 'JOGOS ROLANDO', verm: true };
  if (torneioAberto(id)) return { txt: 'INSCRIÇÕES ABERTAS', verm: true };
  if (c.inscricoes && c.insc_ini && h < c.insc_ini) return { txt: SEM_DATA[id] ? 'EM BREVE' : 'INSCRIÇÕES A PARTIR DE ' + diaMes(c.insc_ini) };
  if (c.duplas && Object.keys(c.duplas).length) return { txt: 'DUPLAS SORTEADAS' };
  if (c.inscricoes && c.insc_fim && h > c.insc_fim) return { txt: 'INSCRIÇÕES ENCERRADAS' };
  return { txt: 'EM BREVE' };
}
const inscricoes = (id = TORNEIO) => (S.tinsc || []).filter((x) => x.torneio === id);
const minhaInscricao = () => S.eu && inscricoes().find((x) => x.jogador === S.eu.id);
// pode se inscrever: quem está no ranking (ativo e aprovado) e, se o torneio for aberto, o morador
const podeInscrever = (cfg) => !!(S.eu && S.eu.ativo && !S.eu.pendente && (!S.eu.so_torneio || cfg.aberto));
const CAMISETA = { masculina: 'Masculina', babylook: 'Feminina baby look', outro: 'Outro tamanho' };
const camisetaTxt = (x) => (!x.camiseta ? 'sem camiseta' : x.camiseta === 'outro' ? 'Outro: ' + (x.outro || '') : CAMISETA[x.camiseta] + ' ' + (x.tamanho || ''));
// camisetas a mais: [{ modelo, tam, n }] (o texto livre vem com n = 1 e tam = o que a pessoa escreveu)
const TAMS = ['P', 'M', 'G', 'GG'];
function extrasDe(x) {
  const e = (x && x.extras) || {}, out = [];
  ['masculina', 'babylook'].forEach((m) => TAMS.forEach((t) => { const n = Number(e[m + ':' + t]) || 0; if (n > 0) out.push({ modelo: CAMISETA[m], tam: t, n }); }));
  if (e.outro) out.push({ modelo: 'Outro', tam: e.outro, n: 1, livre: true });
  return out;
}
const qtdExtras = (x) => extrasDe(x).filter((y) => !y.livre).reduce((s, y) => s + y.n, 0);
const extrasTxt = (x) => extrasDe(x).map((y) => (y.livre ? 'outro: ' + y.tam : y.modelo + ' ' + y.tam + (y.n > 1 ? ' (' + y.n + ')' : ''))).join(' · ');
const valorInscricao = (cfg, x) => (Number(cfg.valor) || 0) + qtdExtras(x) * (Number(cfg.valor_camiseta) || 0);
// duplas e jogos
const nomeDupla = (d) => (d || []).map((id) => esc((porId(id) || {}).nome || '?')).join(' <b style="color:var(--roxo)">/</b> ');
const nomeDuplaTxt = (d) => (d || []).map((id) => (porId(id) || {}).nome || '?').join(' / ');
const tjogosDe = (id, c) => (S.tjogos || []).filter((g) => g.torneio === id && g.classe === c).sort((x, y) => (x.chave || 0) - (y.chave || 0) || String(x.criado_em).localeCompare(String(y.criado_em)) || String(x.id).localeCompare(String(y.id)));
const pgT = (g) => ({ a: M.chaveDupla(g.dupla_a), b: M.chaveDupla(g.dupla_b), sets: g.sets });
const FASES_T = { grupos: 'Fase de grupos', quartas: 'Quartas de final', semi: 'Semifinal', final: 'Final', encerrado: 'Encerrado' };
const souDaDupla = (g) => !!(S.eu && ((g.dupla_a || []).includes(S.eu.id) || (g.dupla_b || []).includes(S.eu.id)));
function dadosTorneio(id, c) {
  const cfg = torneioCfg(id), duplas = (cfg.duplas || {})[c] || [], grupos = (cfg.grupos || {})[c] || [], js = tjogosDe(id, c);
  const porChave = Object.fromEntries(duplas.map((d) => [M.chaveDupla(d), d]));
  const tabs = grupos.map((g, i) => M.tabelaChave(g.map(M.chaveDupla), js.filter((x) => x.fase === 'grupos' && x.chave === i + 1).map(pgT)));
  return { cfg, fase: (cfg.fases || {})[c], duplas, grupos, tabs, js, porChave };
}
// quantos de cada grupo vão pro mata-mata
const classificamT = (nGrupos, nDuplas) => (nGrupos === 1 ? (nDuplas >= 4 ? 4 : 2) : 2);
function linhaJogoT(g, fase) {
  const r = g.sets ? M.resultado(g.sets) : null, pode = S.eu && (S.eu.admin || (souDaDupla(g) && fase === g.fase && !gravadoPorOutro(g)));
  return `<div class="tj${souDaDupla(g) ? ' meu' : ''}"><span class="tj-l${r && r.aVenceu ? ' ven' : ''}">${nomeDupla(g.dupla_a)}</span><b class="tj-p">${g.sets ? placarOuro(g.sets) + pneuTag(g.sets, 14) : 'x'}</b><span class="tj-l${r && !r.aVenceu ? ' ven' : ''}" style="text-align:right">${nomeDupla(g.dupla_b)}</span>
    ${pode ? `<a class="btn btn-linha tj-b" href="#/tplacar/${g.id}">${g.sets ? 'Corrigir placar' : 'Gravar placar'}</a>` : ''}</div>`;
}
function blocoJogosTorneio(id, c) {
  const { fase, grupos, tabs, js, duplas } = dadosTorneio(id, c);
  if (!grupos.length) return '';
  const nCl = classificamT(grupos.length, duplas.length), porChave = Object.fromEntries(duplas.map((d) => [M.chaveDupla(d), d]));
  const tabela = (t) => `<table class="tt"><thead><tr><th>#</th><th>Dupla</th><th>J</th><th>V</th><th>Sets</th><th>Pts</th></tr></thead><tbody>${t.map((x, i) => `<tr class="${i < nCl ? 'cls' : ''}"><td>${i + 1}</td><td>${nomeDupla(porChave[x.id])}</td><td>${x.j}</td><td>${x.vi}</td><td>${x.sp}-${x.sc}</td><td><b>${x.tp}</b></td></tr>`).join('')}</tbody></table>`;
  const gruposHtml = grupos.map((g, i) => `<div class="card" style="display:flex;flex-direction:column;gap:8px"><b class="cond" style="font-size:18px">${grupos.length > 1 ? 'Grupo ' + (i + 1) : 'Grupo único'}</b>${tabela(tabs[i])}
    <div>${js.filter((x) => x.fase === 'grupos' && x.chave === i + 1).map((x) => linhaJogoT(x, fase)).join('')}</div></div>`).join('');
  const mata = ['quartas', 'semi', 'final'].filter((f) => js.some((x) => x.fase === f)).map((f) => `<div class="card" style="display:flex;flex-direction:column;gap:6px"><b class="cond" style="font-size:18px">${FASES_T[f]}</b>${js.filter((x) => x.fase === f).map((x) => linhaJogoT(x, fase)).join('')}</div>`).join('');
  const fin = js.find((x) => x.fase === 'final' && x.sets);
  const campeao = fin ? `<section class="card" style="background:var(--noite);color:#fff;border:0;text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px">${TROFEU(52)}<small style="color:var(--bola);font-weight:700;letter-spacing:2px">CAMPEÕES · CATEGORIA ${esc(c)}</small><b class="cond" style="font-size:22px">${esc(nomeDuplaTxt(M.resultado(fin.sets).aVenceu ? fin.dupla_a : fin.dupla_b))}</b></section>` : '';
  return `${campeao}<p class="dica" style="margin:0">${esc(FASES_T[fase] || '')}${fase === 'grupos' ? ` · ${grupos.length > 1 ? 'os ' + nCl + ' melhores de cada grupo' : 'os ' + nCl + ' melhores'} vão pro mata-mata (destacados em verde)` : ''}. Quem está no jogo grava o placar. Os pontos do torneio não entram no ranking.</p>${gruposHtml}${mata}`;
}
function telaTorneios() {
  const ano = anoFinals(), fases = ['A', 'B', 'C'].map((g) => (S.finals.find((x) => x.ano === ano && x.grupo === g) || {}).fase).filter(Boolean);
  const stFin = !fases.length ? 'Os 8 melhores de cada grupo · aguardando o sorteio' : fases.every((f) => f === 'encerrado') ? 'Encerrado · veja os campeões' : 'Em andamento · ' + FASES[fases.find((f) => f !== 'encerrado')];
  const cartao = (href, tit, sub, tag, fundo, verm, ic) => `<a class="card tor" href="${href}">${fundo || ''}<span class="tor-ic">${ic || TROFEU(46)}</span><span class="tor-tx"><b class="cond">${tit}</b><small>${sub}</small>${tag ? `<span class="tag${verm ? ' tag-pisca' : ''}" style="background:${verm ? 'var(--verm)' : 'var(--bola)'};color:${verm ? '#fff' : 'var(--noite)'};align-self:flex-start;margin-top:4px">${tag}</span>` : ''}</span><span class="tor-seta" aria-hidden="true">›</span></a>`;
  const tors = torneiosIds().filter(torneioVisivel).map((id) => {
    const c = torneioCfg(id), s = situacaoTorneio(id), f = esc(fotoTorneio(c));
    return cartao('#/torneio/' + id, esc(c.nome), esc(SEM_DATA[id] || c.data || 'Portal do Lago Open de Tênis'), s.txt, `<img class="tor-logo" src="${f}" alt="" aria-hidden="true">`, s.verm, `<img src="${f}" alt="" style="width:62px;height:62px;border-radius:16px;object-fit:cover">`);
  }).join('');
  return voltar('Torneios', 'Portal do Lago Open de Tênis') + `<div class="conteudo">
    ${soTorneio() ? '' : cartao('#/finals', 'Finals ' + ano, esc(stFin), finalsAgora() ? 'FINALS ROLANDO' : '', '', finalsAgora())}
    ${tors || '<p class="dica">Nenhum torneio por enquanto. Quando a coordenação divulgar, aparece aqui.</p>'}
  </div>`;
}
function telaTorneio(id) {
  if (id && torneiosIds().includes(id)) TORNEIO = id;
  if (!torneioVisivel(TORNEIO)) return voltar('Torneio', '', '#/torneios') + '<div class="conteudo"><p class="erro">Esse torneio ainda não foi divulgado.</p></div>';
  const cfg = torneioCfg(), eu = S.eu, minha = minhaInscricao(), abertas = torneioAberto(), editar = S.torEditar || !minha, cam = cfg.camisetas !== false;
  const lista = inscricoes(), porClasse = (c) => lista.filter((x) => x.classe === c).map((x) => porId(x.jogador)).filter(Boolean);
  const datasInsc = SEM_DATA[TORNEIO] ? '' : cfg.insc_ini || cfg.insc_fim ? 'Inscrições ' + (cfg.insc_ini && cfg.insc_fim ? 'de ' + diaMes(cfg.insc_ini) + ' a ' + diaMes(cfg.insc_fim) : cfg.insc_ini ? 'a partir de ' + diaMes(cfg.insc_ini) : 'até ' + diaMes(cfg.insc_fim)) : '';
  const st = situacaoTorneio(TORNEIO);
  const topo = `<section class="card" style="position:relative;overflow:hidden;isolation:isolate;background:var(--noite);color:#fff;border:0;text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px;padding:24px 18px">
      ${cfg.foto_url ? `<img src="${esc(fotoTorneio(cfg))}" alt="Logo do ${esc(cfg.nome)}" style="width:170px;height:170px;object-fit:contain">` : `<img src="icones/logo.png" alt="" aria-hidden="true" style="position:absolute;left:50%;top:50%;width:260px;height:260px;transform:translate(-50%,-50%);opacity:.16;z-index:-1;pointer-events:none">${TROFEU(56)}`}
      <b class="cond" style="font-size:30px;line-height:1.1">${esc(cfg.nome)}</b>
      <span style="font-size:15px;color:rgba(255,255,255,.8)">Portal do Lago Open de Tênis · categorias ${esc(cfg.classes.join(', '))}</span>
      ${SEM_DATA[TORNEIO] || cfg.data ? `<span style="font-size:14px;color:#fff">📅 ${esc(SEM_DATA[TORNEIO] || cfg.data)}</span>` : ''}
      ${datasInsc ? `<span style="font-size:13px;color:rgba(255,255,255,.8)">${esc(datasInsc)}</span>` : ''}
      ${cfg.aberto ? '<span style="font-size:13px;color:var(--bola)">Aberto a moradores do Portal do Lago, mesmo fora do ranking</span>' : ''}
      <span class="tag${st.verm ? ' tag-pisca' : ''}" style="background:${st.verm ? 'var(--verm)' : 'var(--bola)'};color:${st.verm ? '#fff' : 'var(--noite)'};margin-top:6px">${esc(st.txt)}</span>
    </section>${cfg.obs ? `<p class="dica" style="white-space:pre-line">${esc(cfg.obs)}</p>` : ''}`;
  let corpo = '';
  if (abertas && !podeInscrever(cfg) && eu && eu.so_torneio) corpo = '<p class="dica">Esse torneio é só pra quem está no ranking.</p>';
  if (abertas && podeInscrever(cfg) && editar) {
    const m = minha || {}, tam = (n, v) => { const mod = n === 'tamM' ? 'masculina' : 'babylook'; return `<label class="tam"><input type="radio" name="tam" value="${mod}:${v}"${m.camiseta === mod && m.tamanho === v ? ' checked' : ''}><span>${v}</span></label>`; };
    corpo = `<form class="card" data-form="torInscrever" style="display:flex;flex-direction:column;gap:12px"><b class="cond" style="font-size:20px">${minha ? 'Mudar minha inscrição' : 'Minha inscrição'}</b>
      <fieldset class="grupo-op"><legend class="rot">Categoria</legend><div class="op-linha">${cfg.classes.map((c) => `<label class="tam"><input type="radio" name="classe" value="${esc(c)}" required${(m.classe || eu.grupo) === c ? ' checked' : ''}><span>${esc(c)}</span></label>`).join('')}</div></fieldset>
      ${cam ? `<fieldset class="grupo-op"><legend class="rot">Camiseta masculina</legend><div class="op-linha">${TAMS.map((v) => tam('tamM', v)).join('')}</div></fieldset>
      <fieldset class="grupo-op"><legend class="rot">Camiseta feminina (baby look)</legend><div class="op-linha">${TAMS.map((v) => tam('tamF', v)).join('')}</div></fieldset>
      <label class="rot">Outro tamanho (não está na lista)<input class="campo" name="outro" maxlength="60" placeholder="Ex.: XGG, infantil 12" value="${esc(m.camiseta === 'outro' ? m.outro || '' : '')}"></label>
      <span class="dica">Marque um tamanho (masculina ou baby look) ou escreva outro tamanho. <b>A sua camiseta já está incluída na inscrição.</b></span>
      <details class="extras"${m.extras && Object.keys(m.extras).length ? ' open' : ''}><summary><b>Quer mais camisetas?</b> <span class="dica">(opcional · só as camisetas a mais são cobradas${Number(cfg.valor_camiseta) ? ', ' + real(cfg.valor_camiseta) + ' cada' : ''})</span></summary>
        <div class="extras-grade">${['masculina', 'babylook'].map((mod) => `<span class="rot" style="grid-column:1/-1">${mod === 'masculina' ? 'Masculina' : 'Feminina baby look'}</span>${TAMS.map((t) => `<label class="extra-q"><span>${t}</span><input class="campo" type="number" name="x-${mod}:${t}" min="0" max="10" inputmode="numeric" value="${(m.extras || {})[mod + ':' + t] || ''}" placeholder="0" aria-label="Quantas ${mod === 'masculina' ? 'masculinas' : 'baby look'} ${t} a mais"></label>`).join('')}`).join('')}</div>
        <label class="rot">Outro tamanho a mais<input class="campo" name="x-outro" maxlength="80" placeholder="Ex.: 1 infantil 10" value="${esc((m.extras || {}).outro || '')}"></label></details>` : ''}
      <p id="tor-msg" role="status"></p>
      <div style="display:grid;grid-template-columns:${minha ? '1fr 1fr' : '1fr'};gap:8px">${minha ? '<button class="btn btn-linha" type="button" data-acao="torEditar" data-v="0">Voltar</button>' : ''}<button class="btn btn-roxo" type="submit">${minha ? 'Salvar' : 'Fazer minha inscrição'}</button></div></form>`;
  }
  if (minha && !editar) {
    const px = pixDe(cfg), stt = minha.status, valor = Number(cfg.valor) ? valorInscricao(cfg, minha) : 0, ext = extrasTxt(minha);
    const cc = valor ? pixCopiaCola(valor, cfg.nome + ' ' + eu.nome, ('TD' + eu.id.replace(/-/g, '')).slice(0, 25).toUpperCase(), px) : '';
    corpo = `<section class="card" style="display:flex;flex-direction:column;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><div><b class="cond" style="font-size:20px">✓ Você está inscrito</b><div class="dica">Categoria ${esc(minha.classe)}${cam ? ' · camiseta ' + esc(camisetaTxt(minha)) : ''}${ext ? '<br>Camisetas a mais: ' + esc(ext) : ''}</div></div>
        ${stt === 'pago' ? '<span class="tag" style="background:#E3F0E8;color:var(--verde)">PAGO</span>' : stt === 'informado' ? '<span class="tag" style="background:#FFF3D6;color:#6B4A00">CONFERINDO</span>' : '<span class="tag" style="background:#FDECEC;color:var(--verm)">FALTA PAGAR</span>'}</div>
      ${stt === 'pago' ? '<p class="dica">Pagamento confirmado pela coordenação. Bom torneio!</p>'
        : valor ? `<b style="font-size:16px">Inscrição: ${real(valor)}</b>${qtdExtras(minha) && Number(cfg.valor_camiseta) ? `<span class="dica">${real(cfg.valor)} da inscrição (com a sua camiseta) + ${qtdExtras(minha)} camiseta(s) a mais × ${real(cfg.valor_camiseta)}${extrasDe(minha).some((y) => y.livre) ? ' (o "outro tamanho" a coordenação combina com você)' : ''}</span>` : ''}
        <div class="pix-qr" data-qr="${esc(cc)}" data-valor="${esc(real(valor))}"><span class="dica">Carregando QR Code…</span></div>
        <button class="btn btn-roxo" type="button" data-acao="copiarPix" data-cc="${esc(cc)}">Copiar Pix copia e cola</button>
        <button class="btn btn-linha" type="button" data-acao="copiarPix" data-cc="${esc(px.chave)}" data-ok="Chave Pix copiada.">Copiar chave Pix (${esc(px.tipo)})</button>
        <span class="dica">Chave ${esc(px.tipo)} <b>${esc(px.mostra)}</b> em nome de <b>${esc(px.nome)}</b>. Depois de pagar, mande o comprovante:</span>
        ${botaoComprovante(cfg.zap, 'Aqui está o comprovante da minha inscrição no ' + cfg.nome + ' (categoria ' + minha.classe + ')', cfg.zap_nome)}
        ${stt === 'pendente' ? '<button class="btn btn-linha" type="button" data-acao="torPaguei">Já paguei</button>' : '<p class="dica">Você avisou que pagou. A coordenação confere e confirma aqui.</p>'}`
        : '<p class="dica">O valor da inscrição ainda vai ser definido pela coordenação. Assim que sair, o Pix aparece aqui.</p>'}
      ${abertas ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" type="button" data-acao="torEditar" data-v="1">Mudar inscrição</button>${stt === 'pago' ? '' : '<button class="btn btn-linha" type="button" style="color:var(--verm)" data-acao="torDesistir">Desistir</button>'}</div>` : ''}
    </section>`;
  }
  // jogos: uma aba por categoria que já tem grupos
  const comJogos = cfg.classes.filter((c) => ((cfg.grupos || {})[c] || []).length);
  const aba = comJogos.includes(S.torAba) ? S.torAba : (minha && comJogos.includes(minha.classe) ? minha.classe : comJogos[0]);
  const jogos = comJogos.length ? `<h2 class="cond" style="font-size:22px;margin:6px 0 0">Jogos</h2>${comJogos.length > 1 ? `<div class="abas" role="tablist" style="grid-template-columns:repeat(${comJogos.length},1fr)">${comJogos.map((c) => `<button class="aba" role="tab" aria-selected="${aba === c}" data-acao="torAba" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}${blocoJogosTorneio(TORNEIO, aba)}` : '';
  const inscritos = lista.length ? `<section class="card" style="display:flex;flex-direction:column;gap:10px"><b class="cond" style="font-size:18px">Inscritos (${lista.length})</b>
      ${cfg.classes.map((c) => { const ps = porClasse(c); return `<div><b style="font-size:13px;color:var(--roxo)">Categoria ${esc(c)} (${ps.length})</b><div class="dica" style="line-height:1.6">${ps.map((j) => esc(j.nome)).join(' · ') || 'ninguém ainda'}</div></div>`; }).join('')}</section>` : '';
  const duplas = cfg.duplas && Object.keys(cfg.duplas).length && !comJogos.length ? `<section class="card" style="display:flex;flex-direction:column;gap:10px"><b class="cond" style="font-size:18px">Duplas sorteadas</b>
      ${Object.entries(cfg.duplas).map(([c, ds]) => `<div><b style="font-size:13px;color:var(--roxo)">Categoria ${esc(c)}</b>${ds.map((d, i) => `<div style="font-size:14px">${i + 1}. ${nomeDupla(d)}</div>`).join('')}</div>`).join('')}</section>` : '';
  return voltar(cfg.nome, 'Portal do Lago Open de Tênis', '#/torneios') + `<div class="conteudo">${topo}${corpo}${jogos}${duplas}${inscritos}
    ${!abertas && !lista.length ? '<p class="dica">Datas, inscrição e regulamento aparecem aqui e no sino de avisos assim que a coordenação divulgar.</p>' : ''}</div>`;
}
// placar do jogo do torneio (a dupla grava; mesma regra de sets do ranking)
function telaPlacarTorneio(id) {
  const g = (S.tjogos || []).find((x) => x.id === id);
  if (!g) return voltar('Gravar placar', '', '#/torneios') + '<div class="conteudo"><p class="erro">Jogo não encontrado.</p></div>';
  TORNEIO = g.torneio;
  const cfg = torneioCfg(g.torneio), fase = (cfg.fases || {})[g.classe], outro = gravadoPorOutro(g);
  if (!souDaDupla(g) && !S.eu.admin) return voltar('Gravar placar', '', '#/torneio/' + g.torneio) + '<div class="conteudo"><p class="erro">Você só grava o placar do seu jogo.</p></div>';
  const fechado = !!outro || (!S.eu.admin && fase !== g.fase);
  const sets = (g.sets || []).concat([[], [], []]).slice(0, 3), A = nomeDuplaTxt(g.dupla_a), B = nomeDuplaTxt(g.dupla_b);
  return voltar('Gravar placar', cfg.nome + ' · ' + g.classe + ' · ' + FASES_T[g.fase], '#/torneio/' + g.torneio) + `
  <form class="conteudo" data-form="placar" data-id="${g.id}" data-tabela="torneio_jogos">
    <div class="card" style="font-size:13px;line-height:1.4;background:${fechado ? '#FDECEC' : '#EFEAF8'};color:${fechado ? 'var(--verm)' : 'var(--roxo2)'};border:0">${outro ? `Placar gravado por ${esc(outro)}. Só quem gravou pode corrigir; se estiver errado, fale com a coordenação.` : fechado ? 'Essa fase do torneio já fechou. Só a coordenação altera.' : 'Qualquer um dos 4 jogadores pode gravar. Pode corrigir enquanto esta fase estiver aberta. Os pontos do torneio não entram no ranking.'}</div>
    <div class="card" style="display:flex;flex-direction:column;gap:12px">
      <div class="set"><span></span><b style="text-align:center;font-size:13px">${esc(A)}</b><b style="text-align:center;font-size:13px">${esc(B)}</b></div>
      ${sets.map((s, i) => { const tb = i === 2, rot = tb ? 'Tie-break' : (i + 1) + 'º set', mx = tb ? 40 : 7; return `<div class="set"><span class="dica" style="font-weight:${tb ? 800 : 600};${tb ? 'color:var(--verm)' : ''}">${rot}</span>
        <input class="campo" name="a${i}" type="number" inputmode="numeric" min="0" max="${mx}" value="${s[0] ?? ''}" aria-label="${rot}, ${tb ? 'pontos' : 'games'} de ${esc(A)}" ${fechado ? 'disabled' : ''}>
        <input class="campo" name="b${i}" type="number" inputmode="numeric" min="0" max="${mx}" value="${s[1] ?? ''}" aria-label="${rot}, ${tb ? 'pontos' : 'games'} de ${esc(B)}" ${fechado ? 'disabled' : ''}></div>`; }).join('')}
    </div>
    <div id="previa" class="card" style="background:var(--noite);color:#fff;border:0"></div>
    ${fechado ? '' : '<button class="btn btn-roxo" type="submit">Gravar placar</button>'}
    ${!fechado && g.sets ? `<button class="btn btn-linha" type="button" style="color:var(--verm)" data-acao="cancelarPlacar" data-id="${g.id}" data-tabela="torneio_jogos">Cancelar placar</button>` : ''}
    <p id="placar-msg" role="status"></p>
  </form>`;
}
// Admin: escolhe o torneio, cria novo e monta do jeito que quiser
function adminTorneios() {
  if (!S.tinsc) return '';
  const ids = torneiosIds();
  if (!ids.includes(TORNEIO)) TORNEIO = ids[0];
  const chips = ids.map((id) => { const c = torneioCfg(id); return `<button type="button" class="btn ${id === TORNEIO ? 'btn-roxo' : 'btn-linha'}" style="height:40px;font-size:13px;padding:0 12px;width:auto" data-acao="torSel" data-v="${esc(id)}">${esc(c.nome)}${c.publicado ? '' : ' (rascunho)'}</button>`; }).join('');
  return `<section class="card" style="display:flex;flex-direction:column;gap:10px"><b class="cond" style="font-size:20px">Torneios</b>
    <div style="display:flex;flex-wrap:wrap;gap:8px">${chips}<button type="button" class="btn btn-bola" style="height:40px;font-size:13px;padding:0 12px;width:auto" data-acao="torNovoAbrir">+ Criar novo torneio</button></div>
    ${S.admin.torNovo ? `<form data-form="torNovo" style="display:flex;flex-direction:column;gap:8px;border-top:1px solid #F0EDF5;padding-top:10px"><label class="rot">Nome do novo torneio<input class="campo" name="nome" maxlength="60" required placeholder="Ex.: 1º Torneio de Simples"></label>
      <span class="dica">Ele nasce como rascunho: só a coordenação vê até você tocar em "Publicar torneio".</span>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" type="button" data-acao="torNovoAbrir" data-v="0">Cancelar</button><button class="btn btn-roxo" type="submit">Criar</button></div></form>` : ''}
  </section>${adminTorneio()}`;
}
function adminJogosClasse(c) {
  const { cfg, duplas, fase, js } = dadosTorneio(TORNEIO, c);
  if (!duplas.length) return '';
  if (!S.tjogos) return '<p class="dica">Os jogos do torneio ainda não foram ativados no banco.</p>';
  if (!fase) {
    const ops = [1, 2, 4].filter((n) => duplas.length >= n * 2 && !(n === 1 && duplas.length > 8));
    if (!ops.length) return '';
    return `<form data-form="torGrupos" data-v="${esc(c)}" style="display:flex;flex-direction:column;gap:8px;border-top:1px dashed #D8D0E8;padding-top:10px"><b style="font-size:14px">Jogos da categoria ${esc(c)} · ${duplas.length} duplas</b>
      <label class="rot">Quantos grupos<select class="campo" name="n">${ops.map((n) => `<option value="${n}"${n === (duplas.length >= 8 ? 2 : 1) ? ' selected' : ''}>${n === 1 ? '1 grupo (todos contra todos)' : n + ' grupos de ' + Math.floor(duplas.length / n) + (duplas.length % n ? ' a ' + Math.ceil(duplas.length / n) : '') + ' duplas'}</option>`).join('')}</select></label>
      <span class="dica">Igual ao Finals: os cabeças de chave ficam em grupos diferentes, todo mundo joga contra todo mundo no grupo e os melhores vão pro mata-mata (semifinal e final; com 4 grupos, quartas antes).</span>
      <button class="btn btn-roxo" type="submit">Montar grupos e jogos</button></form>`;
  }
  const doFase = js.filter((g) => g.fase === fase), sem = doFase.filter((g) => !g.sets).length;
  const prox = fase === 'grupos' ? 'Fechar grupos e gerar o mata-mata' : fase === 'final' ? 'Encerrar a categoria ' + c : M.PROXIMA[fase] ? 'Gerar ' + FASES_T[M.PROXIMA[fase]].toLowerCase() : '';
  return `<div style="display:flex;flex-direction:column;gap:8px;border-top:1px dashed #D8D0E8;padding-top:10px"><b style="font-size:14px">Jogos da categoria ${esc(c)} · ${esc(FASES_T[fase])}</b>
    ${fase !== 'encerrado' ? `<span class="dica">${sem ? sem + ' jogo(s) desta fase sem placar.' : 'Todos os placares desta fase gravados.'}${fase === 'grupos' && sem ? ' Dá pra fechar assim mesmo: jogo sem placar vale 0 pras duas duplas.' : ''}</span>
    <button type="button" class="btn btn-roxo" data-acao="torAvancar" data-v="${esc(c)}"${fase !== 'grupos' && sem ? ' disabled' : ''}>${esc(prox)}</button>` : '<span class="dica">Categoria encerrada. Os campeões aparecem na tela do torneio.</span>'}
    <a class="btn btn-linha" href="#/torneio/${esc(TORNEIO)}">Ver jogos e placares</a>
    <button type="button" class="btn btn-linha" style="color:var(--verm)" data-acao="torZerar" data-v="${esc(c)}">Apagar os jogos da categoria ${esc(c)}</button></div>`;
}
function adminTorneio() {
  const cfg = torneioCfg(), lista = inscricoes(), ver = S.admin.torVer, cam = cfg.camisetas !== false;
  const conta = {}; if (cam) lista.forEach((x) => { const k = camisetaTxt(x); conta[k] = (conta[k] || 0) + 1; extrasDe(x).forEach((y) => { const kk = y.livre ? 'Outro: ' + y.tam : y.modelo + ' ' + y.tam; conta[kk] = (conta[kk] || 0) + y.n; }); });
  const linha = (x) => { const j = porId(x.jogador) || { nome: '?' };
    return `<div class="cob-linha"><span style="min-width:0;flex-grow:1"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${x.cabeca ? '⭐ ' : ''}${esc(j.nome)}</b><small class="dica">${j.so_torneio ? 'Morador · ' : ''}Categoria ${esc(x.classe)}${cam ? ' · ' + esc(camisetaTxt(x)) : ''}${extrasTxt(x) ? ' · + ' + esc(extrasTxt(x)) : ''}</small></span>
      <button type="button" class="ic-mini" style="width:auto;padding:0 8px;font-size:12px" data-acao="torCabeca" data-j="${x.jogador}" aria-pressed="${x.cabeca}" aria-label="Cabeça de chave: ${esc(j.nome)}">${x.cabeca ? '⭐ Cabeça' : '☆ Cabeça'}</button>
      ${x.status === 'pago' ? `<button type="button" class="ic-mini" style="width:auto;padding:0 8px;font-size:12px" data-acao="torPago" data-j="${x.jogador}" data-v="pendente">Pago ✓</button>`
        : `<button type="button" class="ic-mini" style="width:auto;padding:0 8px;font-size:12px;background:var(--verde);color:#fff;border-color:var(--verde)" data-acao="torPago" data-j="${x.jogador}" data-v="pago">${x.status === 'informado' ? 'Avisou · Confirmar' : 'Confirmar'}</button>`}
      <button type="button" class="ic-mini" data-acao="torTirar" data-j="${x.jogador}" aria-label="Tirar ${esc(j.nome)} do torneio">✕</button></div>`; };
  const st = situacaoTorneio(TORNEIO);
  return `<section class="card" style="display:flex;flex-direction:column;gap:12px"><div style="display:flex;align-items:center;gap:12px"><img src="${esc(fotoTorneio(cfg))}" alt="" style="width:56px;height:56px;border-radius:14px;object-fit:cover;flex-shrink:0"><div style="min-width:0"><b class="cond" style="font-size:20px">${esc(cfg.nome)}</b><div class="dica">${esc(st.txt)}</div></div></div>
    <span class="dica">Monte do jeito que quiser: categorias, datas, valor, Pix e quem pode se inscrever. Depois marque os cabeças de chave (⭐), sorteie as duplas e monte os grupos de cada categoria.</span>
    <button class="btn ${cfg.publicado ? 'btn-linha' : 'btn-roxo'}" data-acao="torPublicar" data-v="${cfg.publicado ? '0' : '1'}">${cfg.publicado ? 'Tirar do ar (volta a ser rascunho)' : 'Publicar torneio (aparece pra todo mundo)'}</button>
    <form data-form="torConfig" style="display:flex;flex-direction:column;gap:8px">
      <label class="rot">Nome do torneio<input class="campo" name="nome" maxlength="60" value="${esc(cfg.nome)}" required></label>
      <label class="rot">Foto ou logo do torneio (opcional)<input class="campo" name="foto" type="file" accept="image/*" style="padding:10px"></label>
      <label class="rot">Categorias (separe por vírgula)<input class="campo" name="classes" maxlength="160" value="${esc(cfg.classes.join(', '))}" placeholder="A, B, C, Mista, Feminina" required></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="rot">Inscrições abrem em<input class="campo" name="inscIni" type="date" value="${esc(cfg.insc_ini || '')}"></label>
      <label class="rot">Inscrições fecham em<input class="campo" name="inscFim" type="date" value="${esc(cfg.insc_fim || '')}"></label></div>
      <span class="dica" style="margin-top:-4px">Com datas, as inscrições abrem e fecham sozinhas (o botão "Abrir inscrições" precisa estar ligado). Em branco = abre e fecha só pelo botão.</span>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="rot">Valor da inscrição (R$)<input class="campo" name="valor" inputmode="decimal" placeholder="a definir" value="${cfg.valor ? String(cfg.valor).replace('.', ',') : ''}"></label>
      <label class="rot">Data dos jogos<input class="campo" name="data" maxlength="60" placeholder="Ex.: 20 e 21/03/2027" value="${esc(cfg.data || '')}"></label></div>
      <label style="display:flex;gap:10px;align-items:center;font-size:14px;font-weight:600"><input type="checkbox" name="aberto" style="width:20px;height:20px;accent-color:var(--roxo)"${cfg.aberto ? ' checked' : ''}>Aberto a moradores fora do ranking</label>
      <label style="display:flex;gap:10px;align-items:center;font-size:14px;font-weight:600"><input type="checkbox" name="camisetas" style="width:20px;height:20px;accent-color:var(--roxo)"${cam ? ' checked' : ''}>Tem camiseta do torneio</label>
      <label class="rot">Valor de cada camiseta a mais (R$)<input class="campo" name="valorCam" inputmode="decimal" placeholder="a definir" value="${cfg.valor_camiseta ? String(cfg.valor_camiseta).replace('.', ',') : ''}"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="rot">Chave Pix<input class="campo" name="pix" maxlength="77" value="${esc(cfg.pix_chave || '')}"></label>
      <label class="rot">Nome de quem recebe<input class="campo" name="pixNome" maxlength="60" value="${esc(cfg.pix_nome || '')}"></label></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="rot">WhatsApp do comprovante<input class="campo" name="zap" inputmode="tel" maxlength="20" value="${esc(cfg.zap || '')}"></label>
      <label class="rot">Nome (no botão)<input class="campo" name="zapNome" maxlength="30" value="${esc(cfg.zap_nome || '')}"></label></div>
      <label class="rot">Recado pros jogadores (opcional)<textarea class="campo" name="obs" rows="2" maxlength="400">${esc(cfg.obs || '')}</textarea></label>
      <button class="btn btn-linha" type="submit">Salvar configuração</button></form>
    <button class="btn ${cfg.inscricoes ? 'btn-linha' : 'btn-roxo'}" data-acao="torAbrir" data-v="${cfg.inscricoes ? '0' : '1'}">${cfg.inscricoes ? 'Fechar inscrições' : 'Abrir inscrições'}</button>
    <div class="cob-cont"><span><b>${lista.length}</b> inscritos</span><span><b style="color:var(--verde)">${lista.filter((x) => x.status === 'pago').length}</b> pagos</span><span><b style="color:#6B4A00">${lista.filter((x) => x.status === 'informado').length}</b> avisaram</span></div>
    ${Object.keys(conta).length ? `<div class="dica"><b>Camisetas:</b> ${Object.entries(conta).sort().map(([k, n]) => esc(k) + ' (' + n + ')').join(' · ')}</div>` : ''}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button type="button" class="btn btn-linha" data-acao="torVer" aria-expanded="${!!ver}">${ver ? 'Fechar lista' : 'Inscritos, duplas e jogos'}</button><button type="button" class="btn btn-linha" data-acao="torPlanilha"${lista.length ? '' : ' disabled'}>Baixar planilha</button></div>
    ${cam ? `<button type="button" class="btn btn-roxo" data-acao="torGrafica"${lista.length ? '' : ' disabled'}>👕 Lista das camisetas pra gráfica</button>` : ''}
    ${ver ? cfg.classes.map((c) => { const xs = lista.filter((x) => x.classe === c), temJogos = !!(cfg.fases || {})[c]; return `<div style="display:flex;flex-direction:column;gap:8px"><b style="font-size:14px">Categoria ${esc(c)} (${xs.length}) · ${xs.filter((x) => x.cabeca).length} cabeças de chave</b><div class="cob-lista">${xs.map(linha).join('') || '<p class="dica">Ninguém ainda.</p>'}</div>
      ${temJogos ? '' : `<button type="button" class="btn btn-roxo" style="width:100%" data-acao="torSortear" data-v="${esc(c)}"${xs.length < 2 ? ' disabled' : ''}>${cfg.duplas && cfg.duplas[c] ? 'Sortear de novo as duplas da categoria ' + esc(c) : 'Sortear as duplas da categoria ' + esc(c)}</button>`}
      ${cfg.duplas && cfg.duplas[c] ? `<div class="dica" style="line-height:1.6">${cfg.duplas[c].map((d, i) => (i + 1) + '. ' + nomeDupla(d)).join('<br>')}</div>` : ''}
      ${adminJogosClasse(c)}</div>`; }).join('') : ''}
    <span class="dica">Sorteio: cada cabeça de chave (⭐) recebe um parceiro sorteado entre os outros da categoria; quem sobrar forma dupla entre si, também por sorteio. Depois de montar os grupos, o sorteio trava (pra refazer, apague os jogos da categoria).</span>
  </section>`;
}
// sorteio das duplas: cabeça de chave + parceiro sorteado; o resto em duplas sorteadas (as duplas dos cabeças vêm primeiro)
function sortearDuplas(ids, cabecas, rnd = Math.random) {
  const emb = (xs) => { const a = xs.slice(); for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
  const cab = emb(ids.filter((id) => cabecas.has(id))), resto = emb(ids.filter((id) => !cabecas.has(id))), duplas = [];
  while (cab.length) { const c = cab.shift(); const p = resto.shift() || cab.shift(); duplas.push(p ? [c, p] : [c]); }
  while (resto.length) duplas.push(resto.splice(0, 2));
  return duplas;
}
async function salvarTorneio(muda, id = TORNEIO) {
  const atual = (S.config || {})['torneio_' + id] || {}, novo = { ...(id === TORNEIO_10 ? TORNEIO_PADRAO : {}), ...atual, ...muda };
  let r = await sb.from('config').delete().eq('chave', 'torneio_' + id); if (r.error) throw r.error;
  r = await sb.from('config').insert({ chave: 'torneio_' + id, valor: novo }); if (r.error) throw r.error;
  S.config['torneio_' + id] = novo;
}
async function montarGruposTorneio(c, n) {
  const cfg = torneioCfg(), duplas = (cfg.duplas || {})[c] || [];
  if ((cfg.fases || {})[c]) throw new Error('Os grupos da categoria ' + c + ' já foram montados.');
  const grupos = M.montarGrupos(duplas, n);
  const linhas = grupos.flatMap((g, i) => M.todosContraTodos(g).map(([a, b]) => ({ torneio: TORNEIO, classe: c, fase: 'grupos', chave: i + 1, dupla_a: a, dupla_b: b })));
  const r = await sb.from('torneio_jogos').insert(linhas); if (r.error) throw r.error;
  await salvarTorneio({ grupos: { ...(cfg.grupos || {}), [c]: grupos }, fases: { ...(cfg.fases || {}), [c]: 'grupos' } });
}
async function avancarTorneio(c) {
  const D = dadosTorneio(TORNEIO, c), fase = D.fase;
  const doFase = D.js.filter((g) => g.fase === fase);
  if (fase !== 'grupos' && doFase.some((g) => !g.sets)) throw new Error('Faltam placares desta fase.');
  let nova, jogos = [];
  if (fase === 'grupos') {
    const n = classificamT(D.grupos.length, D.duplas.length), tabs = D.tabs.map((t) => t.slice(0, n).map((x) => D.porChave[x.id]));
    ({ fase: nova, jogos } = M.primeiraFase(tabs));
  } else if (M.PROXIMA[fase]) {
    nova = M.PROXIMA[fase];
    jogos = M.proximaFase(doFase.map((g) => (M.resultado(g.sets).aVenceu ? g.dupla_a : g.dupla_b)));
  } else if (fase === 'final') nova = 'encerrado';
  else throw new Error('Nada pra avançar.');
  if (jogos.length) { const r = await sb.from('torneio_jogos').insert(jogos.map(([a, b], i) => ({ torneio: TORNEIO, classe: c, fase: nova, chave: i + 1, dupla_a: a, dupla_b: b }))); if (r.error) throw r.error; }
  await salvarTorneio({ fases: { ...(torneioCfg().fases || {}), [c]: nova } });
  return nova;
}
// novembro/dezembro: sem jogos do ranking, a tela de Jogos mostra o Finals (dá pra voltar pros meses anteriores)
function finalsNosJogos() {
  const a = anoRanking(), ult = S.meses.map((m) => m.id).sort().pop() || '';
  // depois do dia da final, Jogos do ranking volta a ser a tela dos jogos (com a prévia de janeiro)
  return !S.mesAtual && !S.verMeses && /-10$/.test(ult) && Number(ult.slice(0, 4)) === a && S.finals.some((f) => f.ano === a) && new Date() < fimFinals(a);
}
// cartão grande da final: os dois finalistas frente a frente, com dia e horário
function heroFinal(ano, grupo, g) {
  const a = porId(g.jogador_a), b = porId(g.jogador_b), hora = (HORA_FINAL[ano] || {})[grupo], data = DATA_FINAL[ano];
  const lado = (j) => `<div class="fh-lado">${avatar(j, 84)}<b class="cond">${esc(j ? j.nome.trim().split(/\s+/)[0] : 'a definir')}</b><small>${esc(j ? j.nome.trim().split(/\s+/).slice(1).join(' ') : '')}</small></div>`;
  const quando = [DIA_FINAL[ano], data, hora].filter(Boolean).join(' · ');
  return `<section class="fin-hero" aria-label="A grande final do grupo ${esc(grupo)}">
    <div class="fh-top">${TROFEU(26)}<b class="cond">A GRANDE FINAL</b><span class="chip">GRUPO ${esc(grupo)}</span></div>
    <div class="fh-duelo">${lado(a)}<span class="fh-vs cond" aria-label="contra">VS</span>${lado(b)}</div>
    ${quando ? `<div class="fh-quando cond">${esc(quando)}</div>` : ''}
  </section>`;
}
// campeões do Finals de anos anteriores (passados pela coordenação): { ano: { A: 'Nome', B: 'Nome', C: 'Nome' } }
// o ano atual vem sozinho dos jogos do app
// campeões dos anos anteriores (null = ninguém lembra: aparece o "nos ajude a lembrar")
const CAMPEOES_FINALS = { 2025: { A: 'Eduardo Mancino', B: 'Rafael Mata', C: 'Weslley Oliveira' }, 2024: { A: 'Dannis', B: 'Alan Claro', C: null } };
const abasGruposFin = (aba) => `<div class="abas" role="tablist" style="grid-template-columns:1fr 1fr 1fr 1.25fr">
    ${['A', 'B', 'C'].map((g) => `<button class="aba" role="tab" aria-selected="${aba === g}" data-acao="abaFin" data-v="${g}">GRUPO ${g}</button>`).join('')}<button class="aba" role="tab" aria-selected="${aba === 'campeoes'}" data-acao="abaFin" data-v="campeoes">🏆 CAMPEÕES</button></div>`;
// aba CAMPEÕES: campeão (e vice) de cada grupo, ano a ano
// campeão do ranking (Dynamics) de cada ano: 1º do geral no fim da temporada
const CAMPEOES_RANKING = { 2026: 'Eduardo Mancino', 2025: 'Eduardo Mancino', 2024: 'Gerson' };
// o Admin pode corrigir/completar os campeões (config campeoes_edit = { ano: { A, B, C, R } }); vazio = "nos ajude a lembrar"
const campEdit = (a) => (S.config.campeoes_edit || {})[a] || {};
const campFin = (a) => { const e = campEdit(a), b = CAMPEOES_FINALS[a] || {}; return Object.fromEntries(['A', 'B', 'C'].map((g) => [g, g in e ? e[g] || null : b[g] || null])); };
const campRk = (a) => { const e = campEdit(a); return 'R' in e ? e.R || null : CAMPEOES_RANKING[a] || null; };
const anosCamp = () => [...new Set([...Object.keys(CAMPEOES_FINALS), ...Object.keys(CAMPEOES_RANKING), ...Object.keys(S.config.campeoes_edit || {})].map(Number))];
// acha o jogador pelo nome (todas as palavras, sem acento) pra puxar a foto; se não achar, só o nome
const jogPorNome = (n) => { const alvo = semAcento(n).split(/\s+/).filter(Boolean); return S.jogadores.find((x) => alvo.every((w) => semAcento(x.nome).split(/\s+/).includes(w))) || { nome: n }; };
// Hall dos Campeões: o mesmo bloco pra cada ano (Finals A/B/C + campeão do ranking).
// Ano atual com os jogos do app; anos anteriores de CAMPEOES_FINALS/CAMPEOES_RANKING (null = "nos ajude a lembrar"); o ano que vem vazio ("pode ser você")
function hallCampeoes() {
  const ano = anoFinals();
  const foto = (j) => avatar(j, 76);
  const vaga = { voce: () => `<span class="hall-tr hall-voce">${TROFEU(40)}</span>`, ajuda: () => '<span class="hall-tr hall-q">?</span>' };
  const card = (g, c) => {
    if (c.tipo === 'ajuda') return `<button type="button" class="hall-card hall-vazio" data-acao="ajudaCamp" data-v="${c.ano}|${g}"><span class="hall-g cond">GRUPO ${g}</span><span class="hall-foto">${vaga.ajuda()}</span><b class="hall-nm">?</b><small class="hall-ajuda">Nos ajude a lembrar · toque se souber</small></button>`;
    if (c.tipo === 'voce') return `<div class="hall-card hall-vazio"><span class="hall-g cond">GRUPO ${g}</span><span class="hall-foto">${vaga.voce()}</span><b class="hall-nm">Pode ser você!</b><small class="hall-vice">Acredite 💪</small></div>`;
    return `<div class="hall-card${c.j ? '' : ' hall-vazio'}"><span class="hall-g cond">GRUPO ${g}</span><span class="hall-foto">${c.j ? foto(c.j) : vaga.voce()}</span><b class="hall-nm">${esc(c.j ? c.j.nome : c.txt)}</b>${c.vice ? `<small class="hall-vice">vice: ${esc(c.vice.nome)}</small>` : ''}</div>`;
  };
  const rk = (a, c) => {
    const tit = `<small class="hall-g cond">CAMPEÃO DO RANKING ${a}</small>`;
    if (c.tipo === 'voce') return `<div class="hall-rk hall-vazio"><span class="hall-tr hall-voce" style="width:64px;height:64px">${TROFEU(34)}</span><span class="hall-rk-tx">${tit}<b class="hall-rk-nm">Pode ser você!</b><small class="hall-vice">Acredite 💪</small></span></div>`;
    if (c.tipo === 'ajuda') return `<button type="button" class="hall-rk hall-vazio" data-acao="ajudaCamp" data-v="${a}|ranking"><span class="hall-tr hall-q" style="width:64px;height:64px">?</span><span class="hall-rk-tx">${tit}<b class="hall-rk-nm">?</b><small class="hall-ajuda">Nos ajude a lembrar · toque se souber</small></span></button>`;
    return `<div class="hall-rk">${avatar(c.j, 64)}<span class="hall-rk-tx">${tit}<b class="hall-rk-nm">${esc(c.j.nome)}</b><small class="hall-vice">1º lugar no Dynamics</small></span><span class="hall-rk-taca">${TROFEU(40)}</span></div>`;
  };
  const bloco = (a, grupos, ranking, tipo) => `<section class="hall-sec hall-${tipo || 'antigo'}" id="hall-${a}"><div class="hall-ano"><small class="cond">${tipo === 'atual' ? 'CAMPEÕES DO ANO' : tipo === 'prox' ? 'PRÓXIMOS CAMPEÕES' : 'LENDAS DE'}</small><b>${a}</b></div>
    <div class="hall-podio">${['A', 'B', 'C'].map((g) => card(g, grupos[g])).join('')}</div>${ranking ? rk(a, ranking) : ''}</section>`;
  // ano atual: dos jogos do app (sem final jogada: os finalistas)
  const atual = Object.fromEntries(['A', 'B', 'C'].map((g) => { const { final } = dadosFinals(ano, g); const v = final && final.sets ? vencedor(final) : null;
    return [g, v ? { j: porId(v), vice: porId(v === final.jogador_a ? final.jogador_b : final.jogador_a) } : { txt: final ? nomeCurto(porId(final.jogador_a)) + ' x ' + nomeCurto(porId(final.jogador_b)) : 'a definir' }]; }));
  const doNome = (a, n) => (n ? { j: jogPorNome(n) } : { tipo: 'ajuda', ano: a });
  const anosAnt = anosCamp().filter((a) => a < ano).sort((a, b) => b - a);
  const antigos = anosAnt
    .map((a) => { const f = campFin(a); return bloco(a, Object.fromEntries(['A', 'B', 'C'].map((g) => [g, doNome(a, f[g])])), doNome(a, campRk(a))); }).join('');
  const voce = { tipo: 'voce' };
  if (!S.fogosHall && !matchMedia('(prefers-reduced-motion: reduce)').matches) { S.fogosHall = true; setTimeout(() => fogos(''), 500); }
  return `<div class="hall"><span class="hall-luz" aria-hidden="true"></span>
    <div class="hall-topo"><span class="hall-taca">${TROFEU(64)}</span><b class="hall-tit">Lendas do Portal</b><small class="hall-sub">CAMPEÕES · GALERA DA RAQUETE</small></div>
    <nav class="hall-anos" aria-label="Anos">${[ano, ...anosAnt, ano + 1].map((a) => `<button type="button" class="hall-chip${a === ano ? ' on' : ''}" data-acao="hallAno" data-v="${a}">${a}${a > ano ? ' ✨' : ''}</button>`).join('')}</nav>
    ${bloco(ano, atual, campRk(ano) ? { j: jogPorNome(campRk(ano)) } : null, 'atual')}
    ${antigos}
    ${bloco(ano + 1, { A: voce, B: voce, C: voce }, voce, 'prox')}</div>`;
}
function telaCampeoes() { return voltar('Lendas do Portal', 'Campeões · Galera da Raquete') + hallCampeoes(); }
function telaCampeoesFinals() { return hallCampeoes(); }
function telaFinals(viaJogos) {
  const ano = anoFinals(), aba = S.abaFin || (S.eu.grupo || 'A');
  if (aba === 'campeoes') return voltar('Finals ' + ano, 'Campeões', '#/torneios') + `<div style="background:#2A1650;padding:0 16px 14px">${abasGruposFin(aba)}</div>` + telaCampeoesFinals();
  const { fz, vg, js, t, semis, final } = dadosFinals(ano, aba);
  // finalistas definidos: a tela principal vira só a final; o que já passou fica em JOGOS ANTERIORES
  const naFinal = !!(fz && final && (fz.fase === 'final' || fz.fase === 'encerrado'));
  const vistas = naFinal ? [['chave', 'A FINAL'], ['antes', 'JOGOS ANTERIORES'], ['class', 'CLASSIFICAÇÃO']] : [['chave', 'CHAVEAMENTO'], ['class', 'CLASSIFICAÇÃO']];
  const vista = vistas.some(([v]) => v === S.vistaFin) ? S.vistaFin : 'chave';
  const abas = `<div style="background:#2A1650;padding:0 16px 14px;display:flex;flex-direction:column;gap:8px">${abasGruposFin(aba)}
    <div class="abas" role="tablist" style="grid-template-columns:${vistas.map(() => '1fr').join(' ')}">${vistas.map(([v, r]) => `<button class="aba" role="tab" aria-selected="${vista === v}" data-acao="vistaFin" data-v="${v}"${vistas.length > 2 ? ' style="font-size:13px"' : ''}>${r}</button>`).join('')}</div></div>`;
  const tit = (x) => `<h2 class="cond" style="font-size:20px;margin-top:6px">${x}</h2>`;
  const painelAdm = S.eu.admin && ano === anoRanking() ? `<div class="conteudo" style="padding-bottom:0">${!fz && S.mesAtual && /-(11|12)$/.test(S.mesAtual.id) ? painelMes(true) : ''}${!fz && S.mesAtual && !/-(11|12)$/.test(S.mesAtual.id) ? `<p class="erro" style="font-size:13px;margin:0"><b>${nomeMes(S.mesAtual.id)} ainda está aberto.</b> Dá pra sortear assim mesmo, mas os placares desse mês não entram na classificação. O ideal é encerrar antes:</p>${painelMes(true)}` : ''}<section class="card" style="display:flex;flex-direction:column;gap:6px;border:2px solid var(--roxo)"><b class="cond" style="font-size:18px">Coordenação · Finals ${ano}</b>${!fz ? '<span class="dica">Pode sortear mesmo com gente sem responder a confirmação: quem não respondeu conta como "vai".</span>' : ''}${adminFinalsGrupo(aba).replace(/<a href="#\/finals"[^>]*>Ver jogos e placares<\/a>/, '')}<span class="dica" style="font-size:11px">Só a coordenação vê este quadro. O resto fica em Admin.</span></section></div>` : '';
  const cab = voltar('Finals ' + ano, 'Grupo ' + aba + ' · ' + (fz ? FASES[fz.fase] : 'aguardando o sorteio'), '#/torneios') + abas
    + (viaJogos ? `<div class="conteudo" style="padding-bottom:0"><div class="card" style="display:flex;align-items:center;gap:10px;font-size:13px"><span style="flex-grow:1">Agora é a vez do <b>Finals</b>: os jogos do ranking voltam em janeiro.</span><button type="button" class="btn btn-linha" style="height:40px;padding:0 12px;font-size:13px;white-space:nowrap" data-acao="verMeses" data-v="1">Ver outubro</button></div></div>` : '') + painelAdm;
  let grupo = rankingVivo().filter((j) => j.grupo === aba);

  if (vista === 'class') {
    const noFinals = new Set(fz ? vg.map((v) => v.jogador) : vagasFinals(grupo)), ultima = 99;
    grupo = grupo.filter((j) => noFinals.has(j.id));   // no Finals só importam os 8 de cada grupo
    return cab + `<div class="conteudo">
      ${grupo.length ? BUSCA('Buscar jogador…') + NADA : ''}
      <span class="dica">${fz ? 'Verde = está no Finals.' : perguntaFinals(aba) ? 'Verde = as 8 vagas: FINALS ✓ confirmou, FINALS ? ainda não respondeu. Quem não vai sai e o próximo entra.' : 'Verde = os 8 primeiros, que vão ao Finals se o ranking fechasse agora.'} TP pontos · V vitórias · D derrotas</span>
      ${grupo.map((j, i) => { const ok = noFinals.has(j.id); return `<div class="linha-rk${ok ? ' fin' : ''}" ${dn(j.nome)}><div style="display:flex;align-items:center;gap:10px">
        <b class="cond" style="font-size:20px;width:30px;color:${ok ? 'var(--verde)' : 'var(--roxo)'}">${i + 1}º</b>${avatar(j, 36)}
        <span style="flex-grow:1;min-width:0;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(j.nome)}${!fz && perguntaFinals(aba) ? tagFinals(j.id, ok) : ''}</span>
        <b class="cond" style="font-size:20px;color:var(--roxo);min-width:40px;text-align:right">${j.tp}</b></div></div>
        ${!fz && i === ultima && grupo.length > i + 1 ? '<div class="corte" aria-hidden="true">LINHA DOS FINALS · 8 VAGAS</div>' : ''}`; }).join('') || '<p class="dica">Nenhum jogador neste grupo.</p>'}
    </div>`;
  }

  if (!fz) {
    return cab + `<div class="conteudo">
      <div class="card" style="font-size:13px;line-height:1.45"><b>Sorteio no estilo ATP Finals.</b> O 1º do grupo vai pra Chave 1 e o 2º pra Chave 2. Os pares 3º/4º, 5º/6º e 7º/8º são sorteados: um de cada par pra cada chave. Todos contra todos dentro da chave; os 2 melhores cruzam na semifinal (1º de uma chave x 2º da outra) e os vencedores fazem a final.</div>
      <p class="dica" style="font-size:14px">As chaves aparecem aqui assim que a coordenação fizer o sorteio dos 8 classificados.</p>
      ${tit('Chaveamento')}${chaveSVG({ ano, titulo: 'FINALS ' + ano + ' · GRUPO ' + aba, chaves: [0, 1].map((c) => [{ txt: (c + 1) + 'º do grupo' }, { txt: 'sorteio 3º/4º' }, { txt: 'sorteio 5º/6º' }, { txt: 'sorteio 7º/8º' }]), sf: [[null, null, null, '1º CHAVE 1', '2º CHAVE 2'], [null, null, null, '1º CHAVE 2', '2º CHAVE 1']], fin: [null, null, null] })}
    </div>`;
  }

  const col = (c) => t[c - 1].map((x, i) => fzCel(porId(x.id), `<small title="${x.vi} vitórias, ${x.j} jogos">${x.tp}</small>`, i < 2)).join('');
  const jogosChave = (c) => js.filter((g) => g.fase === 'grupos' && g.chave === c).map((g) => linhaFinals(g, fz)).join('');
  const ld = () => null;   // sem nomes nas semifinais antes de acabar a fase de grupos
  const sfs = [0, 1].map((k) => { const g = semis[k], rot = k ? ['1º CHAVE 2', '2º CHAVE 1'] : ['1º CHAVE 1', '2º CHAVE 2'];
    return g ? [porId(g.jogador_a), porId(g.jogador_b), g, ...rot] : k ? [ld(2, 0), ld(1, 1), null, ...rot, true] : [ld(1, 0), ld(2, 1), null, ...rot, true]; });
  const sv = semis.map((g) => (g.sets ? porId(vencedor(g)) : null));
  const fins = final ? [porId(final.jogador_a), porId(final.jogador_b), final] : [sv[0] || null, sv[1] || null, null];
  const camp = final && final.sets ? porId(vencedor(final)) : null;
  const desenho = chaveSVG({ ano, titulo: 'FINALS ' + ano + ' · GRUPO ' + aba, chaves: t.map((tc) => tc.map((x, i) => ({ j: porId(x.id), pts: x.tp, ok: i < 2 }))), sf: sfs, fin: fins, campeao: camp });
  const chaveT = tit('Chaveamento') + desenho;
  const mata = (semis.length || final ? tit('Jogos do mata-mata') : '') + (semis.length ? semis.map((g, k) => `<small class="dica">Semifinal ${k + 1}</small>` + linhaFinals(g, fz)).join('')
      : '') + (final ? `<small class="dica">Final</small>` + linhaFinals(final, fz) : '');
  let campeao = '';
  if (fz.fase === 'encerrado' && final && final.sets) { const c = porId(M.resultado(final.sets).aVenceu ? final.jogador_a : final.jogador_b); campeao = `<div class="card" style="background:var(--noite);color:#fff;border:0;text-align:center"><div style="display:flex;justify-content:center">${TROFEU(44)}</div><small style="color:var(--bola);font-weight:700;letter-spacing:2px">CAMPEÃO DO GRUPO ${aba}</small><div class="cond" style="font-size:28px;font-weight:800">${esc(c && c.nome)}</div></div>`; }
  const cols = tit('Pontuação do Finals') + fzCols(col(1), col(2)) + `<span class="dica">Número = pontos do Finals na chave · verde = vai pra semifinal. Jogo sem placar vale 0 pros dois.</span>
${S.eu && S.eu.admin ? `<div class="card" style="font-size:13px;line-height:1.5"><b>Pontuação separada.</b> Os pontos dos jogos do Finals valem só aqui, pra classificar nas chaves: não entram no Dynamics nem nos grupos A, B e C.</div>` : ''}`;
  const grupos = tit('Jogos da Chave 1') + jogosChave(1) + tit('Jogos da Chave 2') + jogosChave(2);
  const faltam = js.filter((g) => g.fase === 'grupos' && !g.sets).length;
  const semisAgora = tit('Semifinais') + fzProj('1º CHAVE 1', null, '2º CHAVE 2', null) + fzProj('1º CHAVE 2', null, '2º CHAVE 1', null)
    + `<span class="dica">${faltam ? `Faltam <b>${faltam}</b> placar(es) nas chaves. ` : ''}Quando todos os jogos das chaves tiverem placar, as semifinais aparecem aqui sozinhas: 1º de uma chave contra o 2º da outra. A final também sai sozinha depois das semis. A pontuação dos jogos é a mesma do ranking.</span>`;
  if (naFinal) {
    // aba JOGOS ANTERIORES: semifinais, pontuação e jogos das chaves
    if (vista === 'antes') return cab + `<div class="conteudo">
      ${tit('Semifinais')}${semis.map((g, k) => `<small class="dica">Semifinal ${k + 1}</small>` + linhaFinals(g, fz)).join('')}
      ${cols}${grupos}
    </div>`;
    return cab + `<div class="conteudo">
      ${campeao || heroFinal(ano, aba, final)}
      ${chaveT}
      ${tit('O jogo da final')}${linhaFinals(final, fz)}
      <button type="button" class="btn btn-linha" data-acao="vistaFin" data-v="antes">Ver os jogos anteriores</button>
    </div>`;
  }
  return cab + `<div class="conteudo">
    ${campeao}
    ${fz.fase === 'grupos' ? cols + chaveT + grupos + semisAgora : chaveT + mata + cols + grupos}
  </div>`;
}

// regulamento: a coordenação edita no Admin (config.regulamento); sem edição, vale o texto do regulamento.js
const REG_SUB = 'Versão 01-2025 · vigência 01/01/2026';
const regAtual = () => { const c = (S.config || {}).regulamento; return c && c.texto ? c : { texto: REGULAMENTO, sub: REG_SUB }; };
function telaRegulamento() {
  const r = regAtual();
  return voltar('Regulamento', r.sub || REG_SUB) + `<div class="conteudo"><div class="card" style="white-space:pre-line;font-size:14px;line-height:1.5">${esc(r.texto).replace(/\[NEW\]/g, '<span class="tag-new">NEW</span>')}</div>${r.em ? `<span class="dica" style="text-align:center">Atualizado em ${new Date(r.em).toLocaleDateString('pt-BR')}</span>` : ''}</div>`;
}

// encerrar o mês / abrir o próximo (Admin e tela de Jogos, só coordenação)
// jogo extra no mês aberto: quem avisou de última hora (entra contra outro sem jogo, contra o standby do mês ou fica de standby)
function formJogoExtra() {
  const tem = (id) => S.jogos.some((g) => g.jogador_a === id || g.jogador_b === id);
  const livres = listaGeral().filter((j) => !j.standby && !tem(j.id)), st = S.jogos.find((g) => !g.jogador_b), stj = st && porId(st.jogador_a);
  const op = (j, extra) => `<option value="${j.id}">${esc(j.nome)}${extra || ''}</option>`;
  return `<details style="border-top:1px solid #F0EDF5;padding-top:8px"><summary style="font-weight:700;cursor:pointer">+ Jogo extra (avisou de última hora)</summary>
    ${livres.length ? `<form data-form="jogoExtra" style="display:flex;flex-direction:column;gap:8px;margin-top:8px">
      <label class="rot">Jogador<select class="campo" name="a">${livres.map((j) => op(j)).join('')}</select></label>
      <label class="rot">Contra<select class="campo" name="b">${stj ? op(stj, ' (standby do mês)') : ''}${livres.map((j) => op(j)).join('')}<option value="">Sem adversário (standby +25)</option></select></label>
      <button class="btn btn-roxo" type="submit">Lançar jogo extra</button></form>` : ''}
    <span class="dica">${livres.length ? 'Aparecem só os do ranking que ainda não têm jogo neste mês.' : 'Todo mundo do ranking já tem jogo neste mês.'} Quem está fora do ranking: Admin → Jogadores → "Voltar ao ranking" e depois volte aqui.</span></details>`;
}
function painelMes(compacto) {
  const mes = S.mesAtual;
  const pend = S.jogos.filter((g) => g.jogador_b && !g.sets && !g.wo_de);
  const ult = S.meses.map((m) => m.id).sort().pop(), temp = Number(S.config.temporada) || 0;
  const sugestao = mes ? proxMes(mes.id) : ult && temp > Number(ult.slice(0, 4)) ? temp + '-01' : ult ? proxMes(ult) : mesId(new Date());
  const semNada = mes && !S.jogos.some((g) => g.sets || g.wo_de), engano = mes && /-(11|12)$/.test(mes.id);
  const epocaFinals = !mes && /-10$/.test(ult || '') && !(temp > Number((ult || '0').slice(0, 4)));
  if (epocaFinals) return `<section class="card" style="display:flex;flex-direction:column;gap:6px"><b class="cond" style="font-size:20px">Época do Finals</b><span class="dica">O ranking de ${ult.slice(0, 4)} acabou em outubro. Novembro e dezembro são só do Finals (os 8 de cada grupo). Janeiro abre depois de iniciar a temporada ${Number(ult.slice(0, 4)) + 1}, aqui no Admin.</span></section>`;
  return `<section class="card" style="display:flex;flex-direction:column;gap:10px${engano ? ';border:2px solid var(--verm)' : ''}">
      ${engano ? `<p class="erro" style="font-size:14px;margin:0"><b>${nomeMes(mes.id)} foi aberto por engano:</b> novembro e dezembro são só do Finals, não têm jogos do ranking. Desfaça abaixo.</p>` : ''}
      <b class="cond" style="font-size:20px">${mes ? 'Mês em andamento: ' + nomeMes(mes.id) : 'Nenhum mês aberto'}</b>
      ${semNada ? (S.admin.desfazerMes ? `<div class="card" style="border:2px solid var(--verm)"><b>Desfazer a abertura de ${nomeMes(mes.id)}?</b><p class="dica" style="margin:6px 0 10px">Apaga os ${S.jogos.length} confrontos de ${nomeMes(mes.id)} (nenhum tem placar) e o mês volta a ficar fechado. Antes o app guarda uma cópia de segurança.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" data-acao="desfazerMesCancelar">Voltar</button><button class="btn btn-roxo" style="background:var(--verm)" data-acao="desfazerMes" data-v="${mes.id}">Desfazer</button></div></div>`
        : `<button class="btn ${engano ? 'btn-roxo' : 'btn-linha'}" ${engano ? 'style="background:var(--verm)"' : ''} data-acao="desfazerMesPedir">Desfazer a abertura de ${nomeMes(mes.id)} (aberto por engano)</button>`) : ''}
      ${mes && !engano ? formJogoExtra() : ''}
      ${mes ? `<span class="dica">${S.jogos.filter((g) => g.sets).length} placares · ${pend.length} pendentes · ${S.jogos.filter((g) => !g.jogador_b).length} standby</span>
        ${S.admin.confirmar ? `<div class="card" style="border:2px solid var(--roxo)"><b>Encerrar ${nomeMes(mes.id)} agora?</b><p class="dica" style="margin:6px 0 10px">Os placares de ${nomeMes(mes.id)} entram nos pontos e ninguém grava mais placar desse mês.</p>
          ${prazo() && prazo().dias !== 'Prazo encerrado' ? `<p class="erro" style="font-size:13px;margin:0 0 10px"><b>Atenção:</b> o prazo dos jogadores só acaba em ${prazo().texto}. Encerrando agora, quem ainda não gravou não consegue mais.</p>` : ''}
          ${(() => { const semPlacar = S.jogos.filter((g) => g.jogador_b && !g.sets && !g.wo_de).length, agu = S.jogos.filter((g) => g.wo_status === 'aguardando').length; return semPlacar || agu ? `<p class="dica" style="margin:0 0 10px">${semPlacar ? `<b>${semPlacar}</b> jogo(s) sem placar vão ficar com 0 pontos pros dois (regra 2.4). ` : ''}${agu ? `<b>${agu}</b> WO sem resposta vão valer como WO (regra 2.6).` : ''}</p>` : ''; })()}
          ${/-(10|11|12)$/.test(mes.id) ? '' : `<label style="display:flex;gap:10px;align-items:center;font-size:14px;font-weight:600;margin-bottom:10px"><input type="checkbox" id="abrirProx" checked style="width:20px;height:20px;accent-color:var(--roxo)">Já abrir ${nomeMes(proxMes(mes.id))} com os novos confrontos</label>`}
          ${mes.id.endsWith('-10') ? '<p class="dica" style="margin:-4px 0 10px">Outubro é o último mês do ranking; depois vem o Finals (montado aqui embaixo).</p>' : ''}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" data-acao="cancelarRodar">Segurar mês</button><button class="btn btn-roxo" data-acao="rodar">Confirmar</button></div></div>`
        : `<button class="btn btn-roxo" data-acao="pedirRodar">Encerrar ${nomeMes(mes.id)} e calcular os pontos</button><span class="dica">Os jogos de ${nomeMes(mes.id)} estão valendo. Só encerre depois do prazo (último dia do mês): aí os pontos entram no ranking e você pode abrir o próximo mês. Nada encerra sozinho.</span>`}`
      : `<label class="rot">Mês<input class="campo" id="novoMes" type="month" value="${sugestao}"></label><button class="btn btn-roxo" data-acao="abrirMes">Abrir mês e gerar confrontos</button>`}
    ${compacto ? '<span class="dica" style="font-size:11px">Só a coordenação vê este quadro. O resto fica em Admin.</span>' : ''}${cardDesfazerTemporada()}</section>`;
}
function telaAdmin() {
  if (!S.eu.admin) return voltar('Admin') + '<div class="conteudo"><p class="erro">Área só da coordenação.</p></div>';
  const mes = S.mesAtual;
  const pend = S.jogos.filter((g) => g.jogador_b && !g.sets && !g.wo_de);
  const ativos = S.jogadores.filter((j) => j.ativo && j.joga).sort((a, b) => a.nome.localeCompare(b.nome));
  const opcoes = ativos.map((j) => `<option value="${j.id}">${esc(j.nome)}</option>`).join('');
  const ult = S.meses.map((m) => m.id).sort().pop(), temp = Number(S.config.temporada) || 0;
  const sugestao = mes ? proxMes(mes.id) : ult && temp > Number(ult.slice(0, 4)) ? temp + '-01' : ult ? proxMes(ult) : mesId(new Date());
  const pends = S.jogadores.filter((j) => j.pendente);
  return voltar('Admin', 'Área da coordenação') + `<div class="conteudo">
    <button type="button" class="btn btn-linha" data-acao="verTour">▶ Ver apresentação do app</button>
    ${pends.length ? `<section class="card" style="display:flex;flex-direction:column;gap:10px;border:2px solid var(--roxo)"><b class="cond" style="font-size:20px">Inscrições novas (${pends.length})</b><span class="dica">Defina o grupo e a posição dentro do grupo. Ele entra com a mesma linha de quem está hoje nessa posição do grupo (pontos, vitórias, derrotas, sets e games) e essa pessoa desce uma (regra 5.1). Em branco = último do grupo.</span>
      ${pends.map((j) => `<form data-form="aprovar" data-id="${j.id}" style="display:flex;flex-direction:column;gap:8px;border-top:1px solid #F0EDF5;padding-top:8px">
        <span><b>${esc(j.nome)}</b>${voltando(j) ? ' <span class="tag" style="background:#E3F0E8;color:var(--verde)">QUER VOLTAR</span>' : ''}${j.so_torneio ? ' <span class="tag" style="background:#E3F0E8;color:var(--verde)">MORADOR · SÓ TORNEIO</span>' : ''}<br><small class="dica">${esc(S.emails[j.id] || '')}${j.celular ? ' · ' + esc(j.celular) : ''}</small></span>
        ${j.so_torneio ? '<small class="dica">Confira se mora no Portal do Lago. Aprovado, ele só vê os torneios (não entra no ranking).</small>' : `        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="rot">Grupo<select class="campo" name="grupo" required><option value="">Escolher…</option><option>A</option><option>B</option><option>C</option></select></label>
        <label class="rot">Posição no grupo<input class="campo" name="pos" type="number" min="1" inputmode="numeric" placeholder="último"></label></div>`}
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" type="button" data-acao="recusar" data-id="${j.id}">Recusar</button><button class="btn btn-roxo" type="submit">Aprovar</button></div>
      </form>`).join('')}</section>` : ''}
    ${cardAvisarAprovados()}
    ${painelMes()}
    ${cardReabrir()}
    ${cardPreviaTemporada()}
    ${cardTemporada()}
    ${adminProgramacao()}
    ${adminRegulamento()}
    ${cardBackup()}
    ${pend.length ? `<section class="card" style="display:flex;flex-direction:column;gap:8px"><b class="cond" style="font-size:18px">Ainda sem placar</b>${pend.map((g) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span style="font-size:14px">${esc((porId(g.jogador_a) || {}).nome)} x ${esc((porId(g.jogador_b) || {}).nome)}</span><a class="btn btn-linha" style="height:40px;font-size:12px" href="#/placar/${g.id}">Gravar placar</a></div>`).join('')}</section>` : ''}
    ${mes ? `<form class="card" data-form="addJogo" style="display:flex;flex-direction:column;gap:10px"><b class="cond" style="font-size:18px">Adicionar jogo ao mês</b><span class="dica">Pra quem entrou de última hora ou ficou fora da rodada.</span>
      <label class="rot">Jogador 1<select class="campo" name="a" required><option value="">Escolher…</option>${opcoes}</select></label>
      <label class="rot">Jogador 2<select class="campo" name="b" required><option value="">Escolher…</option>${opcoes}</select></label>
      <button class="btn btn-roxo" type="submit">Adicionar</button></form>` : ''}
    ${adminRespostasTemporada()}
    ${adminRespostasFinals()}
    ${adminFinals()}
    ${adminTorneios()}
    <section class="card" style="display:flex;flex-direction:column;gap:8px"><b class="cond" style="font-size:18px">Testar o botão do ranking ${anoRanking() + 1}</b><span class="dica">Toca o som e os fogos do "SIM, VAMOS!!!!" sem salvar nada. O botão de verdade aparece pra todo mundo ${INICIO_PERGUNTA[anoRanking()] ? 'a partir de ' + ddmmData(diaPergunta(anoRanking())) : 'quando o Finals acabar (ou em ' + ddmmData(diaPergunta(anoRanking())) + ')'}.</span><button type="button" class="btn btn-bola btn-vamos" data-acao="testarVamos">SIM, VAMOS!!!!</button><button type="button" class="btn btn-linha" data-acao="testarAceite">Ver a tela de aceite (LGPD)</button><button type="button" class="btn btn-linha" data-acao="testarCampeoes">🏆 Ver a festa dos campeões</button><button type="button" class="btn btn-linha" data-acao="testarDino">🦖 Ver o dino crescendo</button><span class="dica">Na hora de verdade, quem tocar em SIM, VAMOS!!!! passa antes por essa tela. O aceite fica registrado no Admin, com o nome do responsável quando o jogador for menor de 18 anos.</span></section>
    <form class="card" data-form="novoJogador" style="display:flex;flex-direction:column;gap:10px"><b class="cond" style="font-size:18px">Cadastrar jogador</b><span class="dica">Regra 5.1: a coordenação define grupo e posição dentro do grupo. Ele entra com a mesma linha de quem está hoje nessa posição do grupo e essa pessoa desce uma. Em branco = último do grupo.</span>
      <label class="rot">Nome<input class="campo" name="nome" required maxlength="40"></label>
      <label class="rot">E-mail (é o login dele)<input class="campo" name="email" type="email" required></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label class="rot">Grupo<select class="campo" name="grupo"><option>A</option><option>B</option><option>C</option></select></label>
      <label class="rot">Posição no grupo<input class="campo" name="pos" type="number" min="1" inputmode="numeric" placeholder="último"></label></div>
      <button class="btn btn-roxo" type="submit">Cadastrar</button></form>
    ${adminDesafio()}
    ${adminCobrancas()}
    ${adminCampeoes()}
    ${adminPatros()}
    <form class="card" data-form="aviso" style="display:flex;flex-direction:column;gap:10px"><b class="cond" style="font-size:18px">Publicar aviso</b>
      <label class="rot">Tipo<select class="campo" name="tipo"><option>AVISO</option><option>RANKING</option><option>TORNEIO</option><option>CARTAZ</option></select></label>
      <label class="rot">Título<input class="campo" name="titulo" required maxlength="80"></label>
      <label class="rot">Texto<textarea class="campo" name="texto" rows="3"></textarea></label>
      <label class="rot">Cartaz, foto ou arquivo (opcional)<input class="campo" name="arquivo" type="file" accept="image/*,application/pdf" style="padding:10px"></label>
      <span class="dica" style="margin-top:-4px">Foto/cartaz aparece no aviso. PDF vira um botão "Abrir". Até 10 MB. Os avisos saem do sino sozinhos depois de 7 dias.</span>
      <label style="display:flex;gap:10px;align-items:center;font-size:14px;font-weight:600"><input type="checkbox" name="faixa" style="width:20px;height:20px;accent-color:var(--roxo)">Mostrar também na faixa de notícias</label>
      <button class="btn btn-roxo" type="submit">Publicar</button></form>
    ${cardConviteVolta()}
    <section class="card" style="display:flex;flex-direction:column;gap:8px"><b class="cond" style="font-size:18px">Jogadores (${S.jogadores.length})</b>${BUSCA('Buscar jogador…')}${NADA}
      ${S.jogadores.filter((j) => !j.pendente).sort((a, b) => a.nome.localeCompare(b.nome)).map((j) => `<div ${dn(j.nome, S.emails[j.id])} style="display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid #F0EDF5">
        <span style="flex-grow:1;min-width:0"><b style="font-size:14px">${esc(j.nome)}</b>${j.so_torneio ? ' <span class="tag" style="background:#E3F0E8;color:var(--verde)">MORADOR · SÓ TORNEIO</span>' : ''}${j.ativo ? '' : ` <span class="tag" style="background:#FDECEC;color:var(--verm)">FORA DO RANKING</span> <button class="tag" style="background:var(--roxo);color:#fff;border:0" data-acao="reativar" data-id="${j.id}">Voltar ao ranking</button>`}${j.ativo && j.joga ? (j.standby ? ` <span class="tag" style="background:#EFEAF8;color:var(--roxo)">STANDBY</span> <button class="tag" style="background:var(--roxo);color:#fff;border:0" data-acao="standbyAdm" data-v="0" data-id="${j.id}">Tirar do standby</button>` : ` <button class="tag" style="background:#F0EDF5;color:var(--tinta2);border:0" data-acao="standbyAdm" data-v="1" data-id="${j.id}">Pôr em standby</button>`) : ''}<br><small class="dica">${esc(S.emails[j.id] || '')}${j.user_id ? '' : ' · ainda não entrou'}</small></span>
        ${j.so_torneio ? '' : `<select class="campo" style="width:64px;height:40px;padding:0 6px" data-acao="grupo" data-id="${j.id}" aria-label="Grupo de ${esc(j.nome)}">${['A', 'B', 'C'].map((g) => `<option ${g === j.grupo ? 'selected' : ''}>${g}</option>`).join('')}</select>`}
        <button class="btn btn-linha" style="height:40px;padding:0 8px;font-size:11px" data-acao="resetSenha" data-id="${j.id}" title="Volta a senha para ${SENHA_INICIAL}">Senha</button>
        <button class="switch" role="switch" aria-checked="${j.admin}" data-acao="admin" data-id="${j.id}" aria-label="Admin: ${esc(j.nome)}" ${j.dono ? 'disabled' : ''}><i></i></button>
      </div>`).join('')}
      <span class="dica">Standby vale a partir da próxima rodada; pra jogar ainda neste mês, use "Adicionar jogo ao mês". Chave = admin · "Senha" volta a senha da pessoa para ${SENHA_INICIAL}.</span>
    </section>
  </div>`;
}

// backup: cópia de tudo dentro do banco (automática todo dia e antes das ações grandes) + arquivo pro celular
async function backup(motivo) { const r = await sb.rpc('fazer_backup', { p_motivo: motivo }); if (r.error) throw new Error('Não consegui fazer o backup antes: ' + r.error.message); }
const dataHora = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
// ---------- atalhos da coordenação na Pontuação: tocar no nome (ou arrastar a linha pra direita) ----------
// coordenação edita à mão a posição no Dynamics e os pontos de um jogador (faz backup antes)
const CAMPOS_EDITAR = [['tp', 'Pontos'], ['vi', 'Vitórias'], ['de', 'Derrotas'], ['sp', 'Sets pró'], ['sc', 'Sets contra'], ['gp', 'Games pró'], ['gc', 'Games contra']];
function formEditarPontos(j) {
  const l = listaGeral(), pos = l.findIndex((x) => x.id === j.id) + 1;
  const campo = (n, rot, v, max) => `<label class="rot" style="font-size:12px">${rot}<input class="campo" name="${n}" type="number" inputmode="numeric" min="${n === 'pos' ? 1 : 0}"${max ? ` max="${max}"` : ''} step="1" value="${v ?? 0}" style="height:44px"></label>`;
  return `<b style="font-size:15px">Editar posição e pontos</b>
    ${campo('pos', `Posição no Dynamics (1 a ${l.length})`, pos, l.length)}
    <span class="dica" data-dica-pos style="margin-top:-4px"></span>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${CAMPOS_EDITAR.map(([c, rot]) => campo(c, rot, j[c])).join('')}</div>
    <span class="dica">A Pontuação ordena pelos pontos (depois V/D, sets e games). A posição no Dynamics é a ordem dos confrontos e do desempate. Antes de salvar o app faz um backup.</span>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" type="button" data-f="voltar">Voltar</button><button class="btn btn-roxo" type="button" data-f="salvarPts">Salvar</button></div>`;
}
function dicaPosicao(d, j) {
  const el = d.querySelector('[data-dica-pos]'), inp = d.querySelector('[name="pos"]'); if (!el || !inp) return;
  const l = listaGeral().filter((x) => x.id !== j.id), p = Math.max(1, Math.min(Number(inp.value) || 1, l.length + 1));
  const cima = l[p - 2], baixo = l[p - 1];
  el.innerHTML = `Na ${p}ª posição fica ${cima ? `abaixo de <b>${esc(cima.nome)}</b> (${cima.tp} pts)` : 'em 1º'}${baixo ? ` e acima de <b>${esc(baixo.nome)}</b> (${baixo.tp} pts)` : ', em último'}.`;
}
function lerEditarPontos(d) {
  const v = {}; let erro = '';
  d.querySelectorAll('input[name]').forEach((inp) => { const n = Number(inp.value); if (inp.value === '' || !Number.isInteger(n) || n < 0) erro = 'Use só números inteiros (0 ou mais).'; v[inp.name] = n; });
  if (!erro && v.pos < 1) erro = 'A posição começa no 1.';
  if (erro) { toast(erro); return null; }
  return v;
}
async function salvarEdicaoJogador(j, v) {
  await backup('antes de editar ' + j.nome);
  // reordena o Dynamics: tira o jogador e coloca na posição escolhida; grava ele (pontos novos) e quem mudou de número
  const novo = { ...j, ...Object.fromEntries(CAMPOS_EDITAR.map(([c]) => [c, v[c]])) };
  const l = listaGeral().filter((x) => x.id !== j.id), p = Math.max(1, Math.min(v.pos, l.length + 1));
  l.splice(p - 1, 0, novo);
  const grava = l.map((x, i) => ({ ...x, posicao: i + 1 })).filter((x, i) => x.id === j.id || l[i].posicao !== i + 1);
  await salvarPontos(grava);
}
function abrirOpcoesJogador(id, modo) {
  if (!S.eu || !S.eu.admin) return;
  const j = porId(id); if (!j || document.querySelector('.folha-adm')) return;
  const g = S.mesAtual && S.jogos.find((x) => x.jogador_a === id || x.jogador_b === id);
  const comPlacar = g && g.jogador_b && (g.sets || g.wo_de);
  const volta = document.activeElement;
  const d = document.createElement('div');
  d.className = 'folha-adm'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Opções para ' + j.nome);
  const pintar = (confirmar) => {
    d.innerHTML = `<div class="folha-adm-c"><div style="display:flex;align-items:center;gap:10px">${avatar(j, 44)}<div style="min-width:0"><b class="cond" style="font-size:20px">${esc(j.nome)}</b><div class="dica">Grupo ${esc(j.grupo || '–')} · ${j.standby ? 'em standby' : 'jogando'}</div></div></div>
      ${confirmar === 'editar' ? formEditarPontos(j)
      : confirmar ? `<p style="font-size:14px;margin:4px 0 0"><b>Tirar ${esc(j.nome)} do ranking?</b> Ele some da Pontuação e dos próximos jogos. Dá pra voltar depois em Admin → Jogadores → "Voltar ao ranking".</p>
        ${comPlacar ? '<p class="erro" style="font-size:13px;margin:0">Ele já tem placar neste mês: tirando agora, esse jogo deixa de contar (inclusive pro adversário). O ideal é tirar depois de encerrar o mês.</p>' : ''}
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" type="button" data-f="voltar">Voltar</button><button class="btn btn-roxo" type="button" style="background:var(--verm)" data-f="tirar">Tirar do ranking</button></div>`
      : `${perguntaFinals(j.grupo) ? `<div class="fin-adm"><b style="font-size:14px">Finals ${anoRanking()}: ${(() => { const r = respFinals(j.id); return !r ? 'ainda não respondeu' : r.vai ? 'vai jogar' : 'não vai jogar'; })()}</b>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px"><button class="btn btn-linha" type="button" data-f="finSim">Vai</button><button class="btn btn-linha" type="button" style="color:var(--verm)" data-f="finNao">Não vai</button><button class="btn btn-linha" type="button" data-f="finLimpa">Sem resposta</button></div></div>` : ''}
        <button class="btn btn-roxo" type="button" data-f="standby">${j.standby ? 'Tirar do standby' : 'Colocar em standby'}</button>
        <span class="dica" style="margin-top:-4px">${j.standby ? 'Volta à classificação e a ter jogo a partir da próxima rodada.' : 'Sai da classificação e fica sem jogo a partir da próxima rodada (regra 8.2). Se o jogo deste mês ainda não tem placar, vira WO pro adversário.'}</span>
        ${j.ativo && j.joga ? `<div class="grp-adm"><b style="font-size:14px">${preTemporada() ? 'Grupo no ranking ' + proxTemporada() : 'Mudar de grupo'}</b><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${['A', 'B', 'C'].map((x) => `<button class="btn ${j.grupo === x ? 'btn-roxo' : 'btn-linha'}" type="button" data-f="grupo" data-g="${x}" aria-pressed="${j.grupo === x}">Grupo ${x}</button>`).join('')}</div><span class="dica">${preTemporada() ? `Hoje no ${grupoDe(j)}${grupoDe(j) !== j.grupo ? ` · vai pro ${j.grupo} em ${proxTemporada()}` : ''}. Vale quando a coordenação iniciar a temporada ${proxTemporada()}.` : 'Muda na hora: a pontuação continua a mesma.'}</span></div>` : ''}
        ${j.ativo && j.joga ? '<button class="btn btn-linha" type="button" data-f="editar">Editar posição e pontos…</button>' : ''}
        <button class="btn btn-linha" type="button" style="color:var(--verm)" data-f="pedir">Tirar do ranking…</button>
        <button class="btn btn-linha" type="button" data-f="fechar">Cancelar</button>`}</div>`;
    const b = d.querySelector('[data-f]'); if (b) b.focus();
  };
  const fechar = () => { d.remove(); document.removeEventListener('keydown', esc1); if (volta && volta.isConnected && volta.focus) volta.focus(); };
  const esc1 = (e) => { if (e.key === 'Escape') fechar(); };
  d.addEventListener('input', () => dicaPosicao(d, j));
  d.addEventListener('click', (e) => {
    const f = e.target.closest('[data-f]') && e.target.closest('[data-f]').dataset.f;
    if (e.target === d || f === 'fechar') return fechar();
    if (f === 'pedir') return pintar(true);
    if (f === 'grupo') { const gN = e.target.closest('[data-f]').dataset.g; if (gN === j.grupo) return; fechar(); comTrava('', () => mudarGrupo(j, gN), preTemporada() ? `${j.nome} vai pro grupo ${gN} no ranking ${proxTemporada()}.` : `${j.nome} agora está no grupo ${gN}.`); return; }
    if (f === 'editar') { if (S.simTemporada) { toast('Volte a ver o ' + anoRanking() + ' (Admin → prévia) antes de editar.'); return; } pintar('editar'); return dicaPosicao(d, j); }
    if (f === 'salvarPts') { const v = lerEditarPontos(d); if (!v) return; fechar(); comTrava('Salvando…', () => salvarEdicaoJogador(j, v), 'Posição e pontos de ' + j.nome + ' salvos.'); return; }
    if (f === 'voltar') return pintar(false);
    if (f === 'standby') { fechar(); comTrava('', async () => { const wo = await mudarStandby(j, !j.standby); toast(msgStandby(j.nome, !j.standby, wo)); }, ''); }
    if (f === 'finSim' || f === 'finNao') { fechar(); const vai = f === 'finSim'; comTrava('', async () => { const r = await sb.from('finals_resposta').upsert({ ano: anoRanking(), jogador: j.id, vai, respondido_em: new Date().toISOString(), marcado_por_admin: true }); if (r.error) throw r.error; }, j.nome + (vai ? ' vai jogar o Finals.' : ' não vai ao Finals: o próximo do ranking entra.')); }
    if (f === 'finLimpa') { fechar(); comTrava('', async () => { const r = await sb.from('finals_resposta').delete().eq('ano', anoRanking()).eq('jogador', j.id); if (r.error) throw r.error; }, 'Resposta do Finals apagada.'); }
    if (f === 'tirar') { fechar(); comTrava('', async () => { const r = await sb.from('jogadores').update({ ativo: false, standby: false }).eq('id', j.id); if (r.error) throw r.error; }, j.nome + ' saiu do ranking.'); }
  });
  document.addEventListener('keydown', esc1);
  const editar = modo === 'editar' && !S.simTemporada;
  pintar(editar ? 'editar' : false); document.body.appendChild(d); if (editar) dicaPosicao(d, j); const b = d.querySelector(editar ? '[name="pos"]' : '[data-f]'); if (b) b.focus();
}
document.addEventListener('click', (ev) => {
  const n = ev.target.closest && ev.target.closest('[data-adm-jog]');
  if (n && !ev.target.closest('.avatar')) abrirOpcoesJogador(n.dataset.admJog);
});
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' && ev.key !== ' ') return;
  const n = ev.target.closest && ev.target.closest('[data-adm-jog]');
  if (n && ev.target === n) { ev.preventDefault(); abrirOpcoesJogador(n.dataset.admJog); }
});
// arrastar a linha pra direita (celular)
let toque = null;
document.addEventListener('touchstart', (ev) => { const l = ev.target.closest && ev.target.closest('[data-arrasta]'); toque = l ? { l, x: ev.touches[0].clientX, y: ev.touches[0].clientY } : null; }, { passive: true });
document.addEventListener('touchmove', (ev) => {
  if (!toque) return;
  const dx = ev.touches[0].clientX - toque.x, dy = Math.abs(ev.touches[0].clientY - toque.y);
  if (dy > 30) { toque.l.style.transform = ''; toque = null; return; }
  if (dx > 0) toque.l.style.transform = `translateX(${Math.min(dx, 90)}px)`;
}, { passive: true });
document.addEventListener('touchend', (ev) => {
  if (!toque) return;
  const dx = ev.changedTouches[0].clientX - toque.x, l = toque.l; toque = null;
  l.style.transform = '';
  if (dx > 70) abrirOpcoesJogador(l.dataset.arrasta);
});

// ---------- Desafio do compromisso: uma caixinha de presente por mês (jan–out) ----------
// Abre quando o jogador cumpre o jogo do mês (placar gravado, ou vitória por WO, ou standby por número ímpar).
// Perde a caixinha quem deu WO, ficou sem placar no mês encerrado, ficou sem jogo (standby pedido) ou teve WO anulado.
// Quem abrir todas até o fim de outubro ganha o prêmio que a coordenação escondeu atrás das caixinhas.
const DESAFIO_INICIO = 2027;
const MESES_DESAFIO = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const anoDesafio = () => Math.max(anoProg(), DESAFIO_INICIO);
// caixinhas na ordem dos meses: jan a mai em cima, jun a out embaixo
const PECAS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
async function carregarDesafio(ano) {
  const comecou = !!S.meses.find((x) => x.id === ano + '-01');
  const [r, n, todos] = await Promise.all([
    todas(() => sb.from('jogos').select('id,mes,jogador_a,jogador_b,sets,wo_de,wo_status').gte('mes', ano + '-01').lte('mes', ano + '-10').order('mes').order('id')),
    comecou ? sb.rpc('meu_numero_da_sorte', { p_ano: ano }) : Promise.resolve({ data: null }),
    S.eu.admin ? todas(() => sb.from('desafio_numeros').select('jogador,numero,completou,lista_em').eq('ano', ano).order('jogador')) : Promise.resolve({ data: [] })
  ]);
  S.desafio = { ano, jogos: r.error ? [] : r.data, numero: n && !n.error ? n.data : null, numeros: todos && !todos.error ? todos.data || [] : [], em: Date.now() };
}
const n3 = (n) => String(n).padStart(3, '0');
// 10 caixinhas pequenas no botão do menu (amarela = fechada, verde = aberta, vermelha = perdida, cinza = travada)
function miniDesafio(nome) {
  const ano = anoDesafio(), comecou = !!S.meses.find((x) => x.id === ano + '-01');
  if (comecou && S.eu && S.eu.ativo && (!S.desafio || S.desafio.ano !== ano) && !miniDesafio.carregando) {
    miniDesafio.carregando = true;
    carregarDesafio(ano).then(() => { miniDesafio.carregando = false; if (!location.hash || location.hash === '#/') render(); }).catch(() => { miniDesafio.carregando = false; });
  }
  const cx = comecou && S.desafio && S.desafio.ano === ano ? situacaoDesafio(S.eu.id, ano, S.desafio.jogos) : MESES_DESAFIO.map(() => ({ st: 'futuro' }));
  const fila = (l) => `<span class="mini-cx" aria-hidden="true">${l.map((c) => `<i class="m-${c.st}"></i>`).join('')}</span>`;
  const abertas = cx.filter((c) => c.st === 'ok').length;
  return fila(cx.slice(0, 5)) + `<span class="tile-nome">${nome}<span class="sr"> · ${abertas} de 10 caixinhas abertas</span></span>` + fila(cx.slice(5));
}
// quem fechou os 10 meses (só vale depois de outubro encerrado)
function completaram(ano, jogos) {
  return S.jogadores.filter((j) => j.ativo && j.joga && !j.pendente).filter((j) => resumoDesafio(situacaoDesafio(j.id, ano, jogos)).abertas === 10);
}
// são 10 jogos: o primeiro mês perdido tira o jogador do desafio (os meses seguintes ficam travados)
// perdeu um mês, está fora: todas as caixinhas ficam cinzas (a do mês perdido com ✕) e o número some
function situacaoDesafio(id, ano, jogos) {
  const cx = MESES_DESAFIO.map((m) => mesDesafio(id, ano, jogos, m));
  const perdeu = cx.find((c) => c.st === 'falhou');
  return perdeu ? cx.map((c) => (c === perdeu ? c : { mes: c.mes, st: 'travado' })) : cx;
}
function mesDesafio(id, ano, jogos, m) {
  const mes = ano + '-' + String(m).padStart(2, '0'), mm = S.meses.find((x) => x.id === mes);
  const g = jogos.find((x) => x.mes === mes && (x.jogador_a === id || x.jogador_b === id));
  if (!mm) return { mes, st: 'futuro' };
  if (!g) return { mes, st: 'falhou', motivo: 'ficou sem jogo no mês' };
  if (!g.jogador_b) return { mes, st: 'ok', motivo: 'standby da rodada' };
  if (g.wo_de) {
    if (g.wo_status === 'anulado') return { mes, st: 'falhou', motivo: 'WO anulado, o jogo não aconteceu' };
    if (g.wo_de === id) return { mes, st: g.wo_status === 'aguardando' && mm.status === 'aberto' ? 'andamento' : 'falhou', motivo: 'deu WO' };
    return { mes, st: 'ok', motivo: 'venceu por WO' };
  }
  if (g.sets) return { mes, st: 'ok' };
  return { mes, st: mm.status === 'aberto' ? 'andamento' : 'falhou', motivo: 'ficou sem placar' };
}
const resumoDesafio = (cx) => ({ abertas: cx.filter((c) => c.st === 'ok').length, perdidas: cx.filter((c) => c.st === 'falhou') });
function telaDesafio() {
  const ano = anoDesafio();
  if (!S.desafio || S.desafio.ano !== ano || Date.now() - S.desafio.em > 60000) { carregarDesafio(ano).then(() => { if (location.hash === '#/desafio') render(); }); }
  const D = (S.desafio && S.desafio.ano === ano) ? S.desafio : { jogos: [], numero: null };
  const cx = situacaoDesafio(S.eu.id, ano, D.jogos), r = resumoDesafio(cx);
  const cfg = S.config['desafio_' + ano] || {}, qtd = Number(cfg.qtd) || 10, sorteio = S.config['desafio_' + ano + '_sorteio'];
  const fimOut = (S.meses.find((x) => x.id === ano + '-10') || {}).status === 'fechado';
  const ganhou = fimOut && r.abertas === 10;
  const pecas = Array(10).fill(null); cx.forEach((c, i) => { pecas[PECAS[i]] = c; });
  const naDisputa = S.jogadores.filter((j) => j.ativo && j.joga && !j.pendente).map((j) => ({ j, r: resumoDesafio(situacaoDesafio(j.id, ano, D.jogos)) }))
    .filter((x) => !x.r.perdidas.length && x.r.abertas > 0).sort((a, b) => b.r.abertas - a.r.abertas || a.j.nome.localeCompare(b.j.nome));
  const comecou = !!S.meses.find((x) => x.id === ano + '-01');
  const meu = D.numero ? n3(D.numero) : '???', premiado = sorteio && D.numero && sorteio.numeros.includes(D.numero);
  return voltar('Desafio ' + ano, 'Uma caixinha por mês · jan a out') + `<div class="conteudo">
    <p class="desafio-intro">O desafio é jogar <b>os 10 jogos do ano</b> (janeiro a outubro) <b>sem falhar nenhum</b>. Sem falhar, você libera um <b>número surpresa</b> que concorre a <b>prêmios</b> na festa de fim de ano.</p>
    <section class="card" style="display:flex;flex-direction:column;gap:10px">
      <div class="presente" role="img" aria-label="${ganhou ? 'Seu número da sorte: ' + meu : 'Número da sorte escondido: ' + r.abertas + ' de 10 caixinhas abertas'}">
        ${pecas.map((c, k) => { const mesTxt = cap(MESES[Number(c.mes.slice(5)) - 1]).slice(0, 3).toUpperCase(), pos = `--c:${k % 5};--r:${Math.floor(k / 5)}`;
          return c.st === 'ok' || ganhou ? `<span class="cx cx-ok" style="${pos}"><span class="cx-peca"><span class="numero-sorte"><small>SEU NÚMERO DA SORTE</small><b class="cond">${meu}</b></span></span><small>${mesTxt}</small></span>`
            : c.st === 'falhou' ? `<span class="cx cx-x" title="${esc(c.motivo || '')}"><i>✕</i><small>${mesTxt}</small></span>`
            : c.st === 'travado' ? `<span class="cx cx-fora"><i aria-hidden="true">🔒</i><small>${mesTxt}</small></span>`
            : `<span class="cx${c.st === 'andamento' ? ' cx-vez' : ''}"><i aria-hidden="true">🎁</i><small>${mesTxt}</small></span>`; }).join('')}
      </div>
      ${ganhou ? `<b class="cond" style="font-size:22px;color:var(--verde)">Você completou o desafio! 🎉</b><span>Seu número da sorte é <b>${meu}</b>. ${sorteio ? (premiado ? '<b style="color:var(--verde)">Ele foi sorteado: você ganhou um brinde! 🎁</b>' : 'Não foi sorteado desta vez, mas valeu o compromisso!') : `Você concorre no sorteio de ${qtd} brindes na festa.`}</span>`
        : !comecou ? `<b class="cond" style="font-size:20px">Começa em janeiro de ${ano}</b><span class="dica">São 10 jogos, de janeiro a outubro. Cada mês cumprido abre uma caixinha e mostra um pedaço do seu número da sorte; perdeu um mês, sai do desafio. Abriu as 10? Você concorre no sorteio de ${qtd} brindes na festa.</span>`
        : r.perdidas.length ? `<b class="cond" style="font-size:20px;color:var(--verm)">Você está fora do Desafio ${ano}</b><span class="dica">${cap(MESES[Number(r.perdidas[0].mes.slice(5)) - 1])}: ${esc(r.perdidas[0].motivo || '')}. Perdeu um mês, está fora do sorteio: as caixinhas ficam cinzas e o número da sorte não aparece mais. Ano que vem tem de novo!</span>`
        : `<b class="cond" style="font-size:20px;color:var(--verde)">Você está 100%: ${r.abertas} de 10 abertas</b><span class="dica">Continue assim: jogue todo mês, sem dar WO, e grave o placar até o último dia às 22h. Seu número da sorte vai aparecendo a cada caixinha.</span>`}
    </section>
    ${sorteio ? `<section class="card" style="display:flex;flex-direction:column;gap:6px;border:2px solid var(--verde)"><b class="cond" style="font-size:18px">Sorteio dos brindes · resultado</b>
      <div class="desafio-lista">${sorteio.numeros.map((n) => `<span>${n3(n)}${sorteio.nomes && sorteio.nomes[n] ? ' · ' + esc(sorteio.nomes[n]) : ''}</span>`).join('')}</div></section>` : ''}
    ${cfg.titulo || cfg.img ? `<section class="card" style="display:flex;flex-direction:column;gap:8px"><b class="cond" style="font-size:18px">Brindes do sorteio (${qtd})</b>${cfg.img ? `<img src="${esc(cfg.img)}" alt="Brindes do sorteio" style="width:100%;border-radius:12px">` : ''}${cfg.titulo ? `<span>${esc(cfg.titulo)}</span>` : ''}</section>` : ''}
    <section class="card" style="display:flex;flex-direction:column;gap:6px"><b class="cond" style="font-size:18px">Como abrir as caixinhas</b>
      <span style="font-size:14px;line-height:1.5">✅ Jogou e o placar foi gravado no mês<br>✅ Venceu por WO, ou ficou de standby porque o número de jogadores foi ímpar<br>❌ Deu WO, o jogo ficou sem placar ou você ficou sem jogo no mês: <b>sai do desafio</b> (são os 10 jogos)<br>🎟️ Abriu as 10: seu número da sorte aparece inteiro e você concorre ao sorteio de ${qtd} brindes na festa</span>
    </section>
    ${comecou ? `<section class="card" style="display:flex;flex-direction:column;gap:6px"><b class="cond" style="font-size:18px">Ainda 100% no desafio (${naDisputa.length})</b>
      ${naDisputa.length ? `<div class="desafio-lista">${naDisputa.map((x) => `<span>${esc(x.j.nome)} <small>${x.r.abertas}🎁</small></span>`).join('')}</div>` : '<span class="dica">Ninguém ainda.</span>'}</section>` : ''}
  </div>`;
}
function adminDesafio() {
  const ano = anoDesafio(), pr = S.config['desafio_' + ano] || {}, qtd = Number(pr.qtd) || 10, sorteio = S.config['desafio_' + ano + '_sorteio'];
  const comecou = !!S.meses.find((x) => x.id === ano + '-01'), fimOut = (S.meses.find((x) => x.id === ano + '-10') || {}).status === 'fechado';
  if (comecou && (!S.desafio || S.desafio.ano !== ano) && !adminDesafio.carregando) { adminDesafio.carregando = true; carregarDesafio(ano).then(() => { adminDesafio.carregando = false; if (location.hash === '#/admin') render(); }); }
  const D = S.desafio && S.desafio.ano === ano ? S.desafio : null;
  const ok = fimOut && D ? completaram(ano, D.jogos) : [];
  const lista = D ? D.numeros.filter((x) => x.completou) : [], listaEm = lista.length ? lista.map((x) => x.lista_em).sort().pop() : null;
  const nomeDe = (id) => (porId(id) || {}).nome || '?';
  const igual = lista.length === ok.length && ok.every((j) => lista.some((x) => x.jogador === j.id));
  const vivos = comecou && D ? S.jogadores.filter((j) => j.ativo && j.joga && !j.pendente && !resumoDesafio(situacaoDesafio(j.id, ano, D.jogos)).perdidas.length).length : 0;
  return `<form class="card" data-form="desafio" style="display:flex;flex-direction:column;gap:10px"><b class="cond" style="font-size:20px">Desafio ${ano} · sorteio de brindes</b>
    <span class="dica">Cada jogador tem um número da sorte (001 a 999) escondido atrás das 10 caixinhas. Quem completar os 10 jogos vê o número inteiro e entra no sorteio. Só o jogador e a coordenação veem o número.</span>
    <div style="display:grid;grid-template-columns:90px 1fr;gap:8px"><label class="rot">Brindes<input class="campo" name="qtd" type="number" min="1" max="99" inputmode="numeric" value="${qtd}"></label>
    <label class="rot">Quais são (opcional)<input class="campo" name="titulo" maxlength="80" value="${esc(pr.titulo || '')}" placeholder="Ex.: 10 kits com bolas e munhequeira"></label></div>
    ${pr.img ? `<img src="${esc(pr.img)}" alt="Foto dos brindes" style="width:100%;border-radius:12px">` : ''}
    <label class="rot">Foto dos brindes (opcional · aparece pra todos)<input class="campo" name="arquivo" type="file" accept="image/*"></label>
    <button class="btn btn-roxo" type="submit">Salvar</button>
    ${!fimOut ? `<span class="dica">${comecou ? `<b>Ainda na disputa: ${D ? vivos : '…'}</b> · ` : ''}Quando outubro de ${ano} for encerrado, aparece aqui a lista de quem completou os 10 jogos pra você guardar como lista oficial e fazer o sorteio.</span>`
      : `<div class="patro-adm">
        ${lista.length ? `<b>Lista oficial: ${lista.length} completaram</b><span class="dica">Guardada em ${dataHora(listaEm)}. Fica salva no banco (e no backup) com o número de cada um.</span>
          <div class="desafio-lista">${lista.slice().sort((a, b) => a.numero - b.numero).map((x) => `<span>${n3(x.numero)} · ${esc(nomeDe(x.jogador))}</span>`).join('')}</div>
          ${!igual && !sorteio ? `<span class="erro" style="font-size:13px">Os placares mudaram depois: hoje são ${ok.length} que completaram. Guarde a lista de novo antes do sorteio.</span><button type="button" class="btn btn-linha" data-acao="desafioLista">Guardar a lista de novo</button>` : ''}
          <button type="button" class="btn btn-linha" data-acao="desafioPlanilha">Baixar planilha da lista</button>`
        : `<b>Completaram os 10 jogos: ${D ? ok.length : '…'}</b>${ok.length ? `<div class="desafio-lista">${ok.map((j) => `<span>${esc(j.nome)}</span>`).join('')}</div>
          <button type="button" class="btn btn-roxo" data-acao="desafioLista">Guardar lista oficial (${ok.length})</button><span class="dica">Gera e guarda o número da sorte de cada um. O sorteio sai dessa lista.</span>` : ''}`}
        ${lista.length && !sorteio ? `<button type="button" class="btn btn-roxo" style="background:var(--verde)" data-acao="desafioSortear">Sortear ${Math.min(qtd, lista.length)} número${Math.min(qtd, lista.length) > 1 ? 's' : ''} da lista</button><span class="dica">Se preferir sortear na festa (papelzinho, globo), use a planilha com os números e não precisa tocar aqui.</span>` : ''}
        ${sorteio ? `<b>Sorteados (${sorteio.numeros.length} entre ${sorteio.entre}):</b><div class="desafio-lista">${sorteio.numeros.map((n) => `<span>${n3(n)}${sorteio.nomes && sorteio.nomes[n] ? ' · ' + esc(sorteio.nomes[n]) : ''}</span>`).join('')}</div>` : ''}
      </div>`}
  </form>`;
}

// ---------- apresentação do app (1º acesso; dá pra pular; a coordenação revê pelo Admin) ----------
const TOUR = [
  ['🎾', 'Bem-vindo ao app da Galera!', 'O ranking do Portal do Lago agora é aqui: seu jogo do mês, placares, pontuação, Finals e avisos, tudo no celular. Bora conhecer em 1 minuto?'],
  ['🆚', 'Seu jogo do mês', 'Na tela inicial aparece quem é seu adversário. Toque em <b>WhatsApp</b> pra marcar o jogo e em <b>Gravar placar</b> depois de jogar: vale até o último dia do mês, às 22h. Não vai dar? Use o botão <b>WO</b>.'],
  ['🏆', 'Pontuação', 'Veja o <b>Dynamics</b> (todos juntos) e os grupos <b>A, B e C</b>. A bolinha <span style="color:#1B8A4E">●</span> verde mostra quem já jogou no mês e a <span style="color:#D13A3A">●</span> vermelha quem ainda não. Faixa verde = top 8, vão ao Finals.'],
  ['📋', 'Jogos do ranking', 'Todos os confrontos e placares do mês, com busca por nome. Curta a vitória dos amigos e toque na foto pra ver maior.'],
  ['🎁', 'Desafio do ano', 'Cada mês que você joga abre uma caixinha e mostra um pedaço do seu <b>número da sorte</b>. Abriu as 10 até outubro? Concorre ao sorteio de brindes na festa. Perdeu um mês, sai do desafio.'],
  ['🔔', 'Avisos e notícias', 'O sino traz os avisos da coordenação. Na faixa de baixo passam as notícias: jogões, líder do ranking e aniversariantes do dia.'],
  ['👤', 'Meu perfil e pagamentos', 'Troque sua foto, celular e senha, ligue o standby se precisar parar e veja seus pagamentos por Pix (anuidade e torneios).'],
  ['📲', 'Deixe na tela do celular', '<b>iPhone:</b> no Safari, toque em Compartilhar e em "Adicionar à Tela de Início".<br><b>Android:</b> no Chrome, toque nos 3 pontinhos e em "Adicionar à tela inicial".<br>Pronto: abre como um aplicativo.']
];
function abrirTour() {
  if (document.querySelector('.tour')) return;
  let i = 0;
  const volta = document.activeElement, d = document.createElement('div');
  d.className = 'tour'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Apresentação do app');
  const fim = () => { try { localStorage.setItem('tour-visto', '1'); } catch (e) { /* ok */ } d.remove(); document.removeEventListener('keydown', tecla); if (volta && volta.isConnected && volta.focus) volta.focus(); };
  const pintar = () => {
    const [ic, tit, txt] = TOUR[i], ult = i === TOUR.length - 1;
    d.innerHTML = `<div class="tour-c">
      <button type="button" class="tour-pular" data-t="pular">${ult ? 'Fechar' : 'Pular'}</button>
      <div class="tour-ic" aria-hidden="true">${i === 0 ? '<img src="icones/logo.png" alt="" width="96" height="96">' : ic}</div>
      <b class="cond tour-t" id="tour-t">${tit}</b>
      <p class="tour-x">${txt}</p>
      <div class="tour-pontos" role="img" aria-label="Passo ${i + 1} de ${TOUR.length}">${TOUR.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="tour-bt">${i ? '<button type="button" class="btn btn-linha" data-t="voltar">Voltar</button>' : '<span></span>'}<button type="button" class="btn btn-bola" data-t="${ult ? 'fim' : 'prox'}">${ult ? 'Começar!' : 'Próximo'}</button></div></div>`;
    d.querySelector(`[data-t="${ult ? 'fim' : 'prox'}"]`).focus();
  };
  const ir = (k) => { i = Math.max(0, Math.min(TOUR.length - 1, k)); pintar(); };
  const tecla = (e) => { if (e.key === 'Escape') fim(); else if (e.key === 'ArrowRight') ir(i + 1); else if (e.key === 'ArrowLeft') ir(i - 1); };
  d.addEventListener('click', (e) => { const t = e.target.closest('[data-t]'); if (!t) return; const a = t.dataset.t; if (a === 'pular' || a === 'fim') fim(); else ir(i + (a === 'prox' ? 1 : -1)); });
  let x0 = null;
  d.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  d.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) ir(i + (dx < 0 ? 1 : -1)); });
  document.addEventListener('keydown', tecla);
  document.body.appendChild(d); pintar();
}
// no 1º acesso, depois da abertura das bolinhas
function tourPrimeiraVez() {
  try { if (localStorage.getItem('tour-visto')) return; } catch (e) { return; }
  if (window.__SB__ && !window.__TOUR__) return;   // testes automáticos
  let n = 0;
  const tenta = () => { if (document.querySelector('.intro') && n++ < 40) return setTimeout(tenta, 400); abrirTour(); };
  setTimeout(tenta, 600);
}

// ---------- cobranças por Pix (anuidade, torneios) ----------
// Pix direto na chave da coordenação (sem intermediário, sem taxa). O jogador avisa "já paguei"; a coordenação confere no extrato.
const PIX = { chave: '+5519997635743', mostra: '(19) 99763-5743', tipo: 'celular', nome: 'Daniella Gesualdo', cidade: 'SUMARE' };
const real = (v) => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const hojeISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const ascii = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 .,\-\/]/g, '');
function crc16(s) {
  let c = 0xFFFF;
  for (const b of new TextEncoder().encode(s)) { c ^= b << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; }
  return c.toString(16).toUpperCase().padStart(4, '0');
}
// "Pix copia e cola" (BR Code estático do Banco Central) com valor e mensagem
function pixCopiaCola(valor, msg, txid, pix = PIX) {
  const f = (id, v) => id + String(v.length).padStart(2, '0') + v;
  const m = ascii(msg).slice(0, 40).trim();
  const conta = f('00', 'br.gov.bcb.pix') + f('01', pix.chave) + (m ? f('02', m) : '');
  const corpo = f('00', '01') + f('26', conta) + f('52', '0000') + f('53', '986') + (valor ? f('54', Number(valor).toFixed(2)) : '') + f('58', 'BR')
    + f('59', ascii(pix.nome || 'Galera da Raquete').toUpperCase().slice(0, 25)) + f('60', ascii(pix.cidade || 'SUMARE').toUpperCase().slice(0, 15))
    + f('62', f('05', (String(txid || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25)) || '***')) + '6304';
  return corpo + crc16(corpo);
}
// chave Pix de uma cobrança/torneio (celular vira +55...; e-mail, CPF e chave aleatória ficam como estão)
function chavePix(k) {
  const t = String(k || '').trim(); if (!t) return null;
  if (t.includes('@')) return { chave: t.toLowerCase(), mostra: t.toLowerCase(), tipo: 'e-mail' };
  const d = soDigitos(t);
  if (/^[0-9a-f-]{32,36}$/i.test(t) && t.includes('-')) return { chave: t.toLowerCase(), mostra: t.toLowerCase(), tipo: 'aleatória' };
  if (d.length === 10 || d.length === 11) {
    if (d.length === 11 && !/^\d{2}9/.test(d)) return { chave: d, mostra: d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4'), tipo: 'CPF' };
    return { chave: '+55' + d, mostra: '(' + d.slice(0, 2) + ') ' + d.slice(2, -4) + '-' + d.slice(-4), tipo: 'celular' };
  }
  if (d.length === 13 && d.startsWith('55')) return { chave: '+' + d, mostra: '(' + d.slice(2, 4) + ') ' + d.slice(4, -4) + '-' + d.slice(-4), tipo: 'celular' };
  return { chave: t, mostra: t, tipo: 'chave' };
}
const pixDe = (o) => { const k = chavePix(o && o.pix_chave); return k ? { ...k, nome: (o.pix_nome || 'Galera da Raquete'), cidade: 'SUMARE' } : PIX; };
// botão verde de WhatsApp pra mandar o comprovante já com a frase
function botaoComprovante(zapNum, frase, quem) {
  const l = zap(zapNum, frase + (S.eu ? ' — ' + S.eu.nome : '')); if (!l) return '';
  return `<a class="btn btn-zap" href="${esc(l)}" target="_blank" rel="noopener">Enviar comprovante${quem ? ' (' + esc(quem) + ')' : ''}</a>`;
}
const txidDe = (c, j) => ('GR' + c.id.replace(/-/g, '').slice(0, 6) + j.id.replace(/-/g, '').slice(0, 10)).toUpperCase();
// pendências do jogador logado nas cobranças que já começaram
function minhasCobrancas() {
  const eu = S.eu; if (!eu || !eu.ativo || eu.pendente) return [];
  const hoje = hojeISO();
  return (S.cobrancas || []).filter((c) => !c.inicio || c.inicio <= hoje).map((c) => {
    const pg = (S.pagamentos || []).find((x) => x.cobranca === c.id && x.jogador === eu.id);
    if (c.tipo === 'todos') return eu.joga ? { c, pg, status: pg ? pg.status : 'pendente' } : null;
    return pg ? { c, pg, status: pg.status } : c.aberta ? { c, pg: null, status: 'inscricao' } : null;
  }).filter(Boolean);
}
const pendencias = () => minhasCobrancas().filter((x) => x.status === 'pendente');
// faixa discreta na tela inicial (onde ficam os patrocinadores)
function avisoCobranca() {
  const pend = pendencias(), inf = minhasCobrancas().filter((x) => x.status === 'informado');
  if (pend.length) {
    const x = pend[0];
    return `<a class="cobra" href="#/pagamentos"><span class="cobra-ic" aria-hidden="true">💳</span><span class="cobra-t"><b>${pend.length > 1 ? pend.length + ' pagamentos pendentes' : esc(x.c.titulo) + ' pendente'}</b><small>${pend.length > 1 ? 'Toque pra ver e pagar por Pix' : real(x.c.valor) + (x.c.vence ? ' · até ' + dataBR(x.c.vence) : '') + ' · Pix'}</small></span><span class="cobra-btn">Pagar</span></a>`;
  }
  if (inf.length) return `<a class="cobra cobra-ok" href="#/pagamentos"><span class="cobra-ic" aria-hidden="true">⏳</span><span class="cobra-t"><b>${esc(inf[0].c.titulo)}</b><small>Você avisou que pagou. A coordenação vai conferir.</small></span></a>`;
  return '';
}
// lembrete ao abrir o app (uma vez por abertura), logo depois da tela das bolinhas
function lembrarCobranca() {
  const pend = pendencias(); if (!pend.length || foraDoRanking()) return;
  try { if (sessionStorage.getItem('cobranca-avisada')) return; sessionStorage.setItem('cobranca-avisada', '1'); } catch (e) { /* mostra mesmo */ }
  // espera a abertura (bolinhas) e os parabéns saírem da tela; aí mostra
  let tentativas = 0;
  const mostrar = () => {
    if (document.querySelector('.intro, .niver, .zoom, .tour') && tentativas++ < 240) return setTimeout(mostrar, 500);
    const x = pend[0], d = document.createElement('div');
    d.className = 'niver'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Pagamento pendente');
    d.innerHTML = `<div class="niver-c"><div style="font-size:40px" aria-hidden="true">💳</div><small>PAGAMENTO PENDENTE</small>
      <b class="cond" style="font-size:24px">${pend.length > 1 ? pend.length + ' pagamentos' : esc(x.c.titulo)}</b>
      <span style="font-size:16px;font-weight:600">${pend.length > 1 ? pend.map((y) => esc(y.c.titulo) + ' · ' + real(y.c.valor)).join('<br>') : real(x.c.valor) + (x.c.vence ? ' · até ' + dataBR(x.c.vence) : '')}</span>
      <span class="dica" style="color:inherit;opacity:.8">Pague por Pix pelo app, é rapidinho.</span>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;width:100%"><button class="btn btn-linha" type="button" data-fechar>Depois</button><a class="btn btn-bola" href="#/pagamentos" data-fechar>Pagar agora</a></div></div>`;
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-fechar]')) d.remove(); });
    document.body.appendChild(d); const b = d.querySelector('a[data-fechar]'); if (b) b.focus();
  };
  setTimeout(mostrar, 900);
}
let qrPronto = null;
const carregarQR = () => qrPronto || (qrPronto = window.qrcode ? Promise.resolve() : new Promise((ok, erro) => {
  const sc = document.createElement('script'); sc.src = 'vendor/qrcode-generator-1.4.4/qrcode.js'; sc.onload = ok; sc.onerror = () => { qrPronto = null; erro(new Error('QR')); }; document.head.appendChild(sc);
}));
function desenharQRs() {
  const alvos = document.querySelectorAll('[data-qr]'); if (!alvos.length) return;
  carregarQR().then(() => alvos.forEach((el) => {
    const q = window.qrcode(0, 'M'); q.addData(el.dataset.qr); q.make();
    el.innerHTML = `<img src="${q.createDataURL(5, 2)}" alt="QR Code do Pix de ${esc(el.dataset.valor || '')}" width="200" height="200">`;
  })).catch(() => {});
}
// ---------- comprovante do Pix: o jogador manda o print/PDF e o app confere sozinho ----------
// lê o texto do comprovante (PDF: texto do arquivo; imagem ou PDF escaneado: OCR em português, tudo no celular)
const meuComp = (c) => S.eu && (S.comps || []).filter((x) => x.cobranca === c.id && x.jogador === S.eu.id).pop();
let ocrPronto = null;
const carregarOCR = () => ocrPronto || (ocrPronto = window.Tesseract ? Promise.resolve() : new Promise((ok, erro) => {
  const sc = document.createElement('script'); sc.src = 'vendor/tesseract-7.0.0/tesseract.min.js'; sc.onload = ok; sc.onerror = () => { ocrPronto = null; erro(new Error('Não consegui carregar o leitor de comprovante. Confira a internet e tente de novo.')); }; document.head.appendChild(sc);
}));
async function ocrCanvas(canvas) {
  await carregarOCR();
  const base = new URL('vendor/tesseract-7.0.0/', location.href).href;
  const w = await window.Tesseract.createWorker('por', 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base, gzip: true, workerBlobURL: false, cacheMethod: 'none' });
  try { const { data } = await w.recognize(canvas); return data.text || ''; } finally { w.terminate(); }
}
// deixa o print legível pro OCR: cinza, tema escuro vira claro, aumenta se for pequeno
function imagemPraOCR(img) {
  const k = Math.min(3, Math.max(1, 1400 / img.naturalWidth)), W = Math.round(img.naturalWidth * k), H = Math.round(img.naturalHeight * k);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H), px = d.data; let soma = 0;
  for (let i = 0; i < px.length; i += 4) { const y = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; px[i] = px[i + 1] = px[i + 2] = y; soma += y; }
  if (soma / (px.length / 4) < 120) for (let i = 0; i < px.length; i += 4) px[i] = px[i + 1] = px[i + 2] = 255 - px[i];
  ctx.putImageData(d, 0, 0); return c;
}
async function textoDoComprovante(arq) {
  if (arq.type === 'application/pdf' || /\.pdf$/i.test(arq.name)) {
    const pdfjs = await import(new URL('vendor/pdfjs-4.10.38/pdf.min.mjs', location.href).href);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs-4.10.38/pdf.worker.min.mjs', location.href).href;
    const doc = await pdfjs.getDocument({ data: await arq.arrayBuffer() }).promise; let t = '';
    for (let i = 1; i <= Math.min(doc.numPages, 3); i++) { const pg = await doc.getPage(i); t += (await pg.getTextContent()).items.map((x) => x.str + (x.hasEOL ? '\n' : ' ')).join('') + '\n'; }
    if (t.replace(/\s/g, '').length > 40) return t;
    const pg = await doc.getPage(1), vp = pg.getViewport({ scale: 2.5 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
    await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; return ocrCanvas(c);
  }
  const url = URL.createObjectURL(arq);
  try {
    const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('Não consegui abrir essa imagem. Mande um print (PNG/JPG) ou o PDF do banco.')); i.src = url; });
    return ocrCanvas(imagemPraOCR(img));
  } finally { URL.revokeObjectURL(url); }
}
const MESES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
// tira do texto: valor pago, se o recebedor bate (nome ou chave), data do Pix e o ID da transação (E2E, único de cada Pix)
function lerComprovante(texto, c) {
  const t = String(texto || ''), plano = ascii(t).toLowerCase(), junto = plano.replace(/[^a-z0-9@.]/g, '');
  const valores = [...t.matchAll(/(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})(?!\d)/g)].map((m) => Number(m[1].replace(/\./g, '').replace(',', '.')));
  const alvo = Number(c.valor), valor = valores.find((v) => Math.abs(v - alvo) < 0.005) ?? (valores.length ? Math.max(...valores) : null);
  const px = pixDe(c), nomeJunto = ascii(px.nome).toLowerCase().replace(/[^a-z0-9]/g, ''), chaveJunta = ascii(px.chave).toLowerCase().replace(/[^a-z0-9@.]/g, '').replace(/^\+55/, '55');
  const destOk = (nomeJunto.length >= 6 && junto.includes(nomeJunto)) || (chaveJunta.length >= 6 && junto.includes(chaveJunta))
    || (chaveJunta.includes('@') && junto.includes(chaveJunta.split('@')[0]));
  // ID E2E: "E" + 8 dígitos do banco + data/hora (aaaammddhhmm) + 11 letras/números; o OCR às vezes troca 0 por O etc. nos dígitos
  const DIG = { O: '0', o: '0', Q: '0', D: '0', N: '0', I: '1', l: '1', '|': '1', i: '1', S: '5', s: '5', B: '8', Z: '2', z: '2', G: '6' };
  let e2eM = null;
  for (const m of t.replace(/\s+/g, '').matchAll(/E[0-9A-Za-z|]{31}/g)) {
    const cand = 'E' + m[0].slice(1, 21).replace(/[^0-9]/g, (x) => DIG[x] || x) + m[0].slice(21);
    const v = cand.match(/^E\d{8}(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{4}[A-Za-z0-9]{11}$/);
    if (v) { e2eM = v; break; }
  }
  const e2e = e2eM ? e2eM[0] : null;
  const datas = [];
  for (const m of plano.matchAll(/(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{2,4})/g)) { const a = m[3].length === 2 ? '20' + m[3] : m[3]; datas.push(`${a}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`); }
  for (const m of plano.matchAll(/(\d{1,2})\s*(?:de\s+)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?\s*(?:de\s+)?(20\d{2})/g)) datas.push(`${m[3]}-${String(MESES_CURTO.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`);
  const hoje = hojeISO(), boas = datas.filter((d) => /^20(2[5-9])-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d) && d <= hoje).sort();
  const data = e2eM ? `${e2eM[1]}-${e2eM[2]}-${e2eM[3]}` : (boas.pop() || null);
  return { valor, destOk: !!destOk, data, e2e };
}
async function hashArquivo(arq) {
  try { const h = await crypto.subtle.digest('SHA-256', await arq.arrayBuffer()); return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join(''); } catch (_) { return null; }
}
const MOTIVO_COMP = { valor: 'valor diferente', destino: 'não achei o recebedor', data: 'data fora do período', e2e: 'sem o ID da transação', repetido: 'comprovante já usado por outra pessoa', sim: 'não respondeu SIM pro ranking' };
const motivosTxt = (m) => (m || []).map((k) => MOTIVO_COMP[k] || k).join(' · ');
function caixaComprovante(c, status) {
  const mc = meuComp(c);
  const info = mc ? (mc.auto_ok ? '' : `<div class="comp-res comp-rev"><b>📎 Comprovante recebido${mc.enviado_em ? ' em ' + dataBR(mc.enviado_em) : ''}</b><span>A coordenação vai dar uma olhada${mc.motivos && mc.motivos.length ? ' (' + esc(motivosTxt(mc.motivos)) + ')' : ''}. Não precisa mandar no WhatsApp.</span></div>`) : '';
  return `${info}<form data-form="comprovante" data-id="${c.id}" class="comp-box">
    <b class="cond" style="font-size:17px">${mc ? 'Mandar outro comprovante' : 'Já pagou? Mande o comprovante aqui'}</b>
    <span class="dica">Print ou PDF do comprovante do banco. O app confere sozinho (valor, quem recebeu e a data) e, se estiver tudo certo, já confirma o seu pagamento.</span>
    <label class="rot">📎 Print ou PDF do comprovante<input class="campo" name="arquivo" type="file" accept="image/*,application/pdf" required style="padding:10px"></label>
    <button class="btn btn-bola" type="submit">Enviar comprovante</button>
  </form>`;
}
function telaPagamentos() {
  const lista = minhasCobrancas();
  return voltar('Pagamentos', 'Anuidade e inscrições · Pix') + `<div class="conteudo">
    ${lista.length ? lista.map(({ c, pg, status }) => {
      const cab = `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><div><b class="cond" style="font-size:20px">${esc(c.titulo)}</b><div class="dica">${real(c.valor)}${c.vence ? ' · vence ' + dataBR(c.vence) : ''}</div></div>
        ${status === 'cortesia' ? '<span class="tag tag-cortesia">🎁 CORTESIA</span>' : status === 'pago' ? '<span class="tag" style="background:#E3F0E8;color:var(--verde)">PAGO</span>' : status === 'informado' ? '<span class="tag" style="background:#FFF3D6;color:#6B4A00">CONFERINDO</span>' : status === 'pendente' ? '<span class="tag" style="background:#FDECEC;color:var(--verm)">PENDENTE</span>' : '<span class="tag" style="background:#EFEAF8;color:var(--roxo)">INSCRIÇÕES ABERTAS</span>'}</div>`;
      if (status === 'cortesia') return `<section class="card">${cab}<p class="dica" style="margin-top:6px">🎁 Cortesia da coordenação: você não precisa pagar. Bom ranking!</p></section>`;
      if (status === 'pago') return `<section class="card">${cab}<p class="dica" style="margin-top:6px">✓ Pagamento confirmado pela coordenação${pg && pg.pago_em ? ' em ' + dataBR(pg.pago_em) : ''}. Obrigado!</p></section>`;
      if (status === 'inscricao') return `<section class="card" style="display:flex;flex-direction:column;gap:10px">${cab}<button class="btn btn-roxo" data-acao="inscrever" data-id="${c.id}">Quero me inscrever</button><span class="dica">Depois de inscrito aparece o Pix da inscrição.</span></section>`;
      const px = pixDe(c), cc = pixCopiaCola(c.valor, c.titulo + ' ' + S.eu.nome, txidDe(c, S.eu), px);
      return `<section class="card" style="display:flex;flex-direction:column;gap:10px">${cab}
        ${status === 'informado' && !meuComp(c) ? `<p class="dica">Você avisou que pagou${pg && pg.informado_em ? ' em ' + dataBR(pg.informado_em) : ''}. A coordenação confere no extrato e confirma aqui. Se ainda não pagou, use o Pix abaixo.</p>` : ''}
        <div class="pix-qr" data-qr="${esc(cc)}" data-valor="${esc(real(c.valor))}"><span class="dica">Carregando QR Code…</span></div>
        <button class="btn btn-roxo" type="button" data-acao="copiarPix" data-cc="${esc(px.chave)}" data-ok="Chave Pix copiada.">Copiar chave Pix (${esc(px.tipo)})</button>
        <span class="dica">No app do banco: Pix → Pagar com chave → cole a chave ${esc(px.tipo)} <b>${esc(px.mostra)}</b> (em nome de <b>${esc(px.nome)}</b>) e digite o valor de <b>${real(c.valor)}</b>.<br>Se preferir, dá pra ler o QR Code acima.</span>
        ${S.comps ? caixaComprovante(c, status) : `${c.zap_comprovante ? botaoComprovante(c.zap_comprovante, c.zap_msg || 'Aqui está o comprovante do pagamento: ' + c.titulo, '') : ''}
        ${status === 'pendente' ? `<button class="btn btn-linha" type="button" data-acao="jaPaguei" data-id="${c.id}">Já paguei</button>` : ''}`}
      </section>`;
    }).join('') : '<p class="dica">Nenhum pagamento pra você agora. 👍</p>'}
    <p class="dica">Os pagamentos são feitos por Pix direto na conta da coordenação. Só você e a coordenação veem a sua situação.</p>
  </div>`;
}
// ---- Admin ----
function linhasCobranca(c) {
  const base = c.tipo === 'todos'
    ? S.jogadores.filter((j) => j.ativo && j.joga && !j.pendente)
    : (S.pagamentos || []).filter((p) => p.cobranca === c.id).map((p) => porId(p.jogador)).filter(Boolean);
  const ordem = { informado: 0, pendente: 1, pago: 2, cortesia: 3 };
  return base.map((j) => { const pg = (S.pagamentos || []).find((p) => p.cobranca === c.id && p.jogador === j.id); return { j, pg, status: pg ? pg.status : 'pendente' }; })
    .sort((a, b) => ordem[a.status] - ordem[b.status] || a.j.nome.localeCompare(b.j.nome));
}
function adminCobrancas() {
  const cs = S.cobrancas || [], ver = S.admin.cobVer, conf = S.admin.cobApagar;
  return `<section class="card" style="display:flex;flex-direction:column;gap:12px"><b class="cond" style="font-size:20px">Cobranças (Pix)</b>
    <span class="dica">${S.comps ? 'O jogador manda o comprovante pelo app. Se o app conferir tudo (respondeu SIM, valor certo, pago pra chave certa, data depois do início e comprovante que ninguém mais usou), já marca PAGO sozinho. O resto fica em "Pra você olhar".' : `Pix na chave ${PIX.tipo} ${PIX.mostra} (${esc(PIX.nome)}). O jogador avisa "Já paguei"; confira no extrato e toque em Confirmar.`} Só a coordenação vê esta lista.</span>
    ${cs.map((c) => {
      const ls = linhasCobranca(c), n = (st) => ls.filter((x) => x.status === st).length, aberta = ver === c.id;
      return `<div class="patro-adm">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><div><b>${esc(c.titulo)}</b><div class="dica">${real(c.valor)}${c.vence ? ' · vence ' + dataBR(c.vence) : ''} · ${c.tipo === 'todos' ? 'todos do ranking' : 'quem se inscrever' + (c.aberta ? ' (aberta)' : ' (fechada)')}${c.inicio > hojeISO() ? ' · aparece em ' + dataBR(c.inicio) : ''}</div></div></div>
        ${S.comps ? resumoComps(c, ls) : ''}<div class="cob-cont"><span><b style="color:var(--verde)">${n('pago')}</b> pagos</span><span><b style="color:#6B4A00">${n('informado')}</b> avisaram</span><span><b style="color:var(--verm)">${n('pendente')}</b> pendentes</span>${n('cortesia') ? `<span><b style="color:#8A5A00">${n('cortesia')}</b> cortesia</span>` : ''}${c.tipo === 'todos' ? '' : `<span><b>${ls.length}</b> inscritos</span>`}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button type="button" class="btn btn-linha" data-acao="cobVer" data-id="${c.id}" aria-expanded="${aberta}">${aberta ? 'Fechar lista' : 'Ver lista'}</button><button type="button" class="btn btn-linha" data-acao="cobPlanilha" data-id="${c.id}">Baixar planilha</button></div>
        <form data-form="cobCortesia" data-id="${c.id}" class="cort-form"><label class="rot" style="flex:1;min-width:0">🎁 Dar cortesia (escreva o nome)<input class="campo" name="nome" list="cort-${c.id}" autocomplete="off" placeholder="Nome do jogador" required></label><datalist id="cort-${c.id}">${ls.filter((x) => x.status !== 'cortesia').map((x) => `<option value="${esc(x.j.nome)}"></option>`).join('')}</datalist><button type="submit" class="btn btn-linha cort-bt">Dar cortesia</button></form>
        ${aberta ? `<div class="cob-lista">${ls.map(({ j, pg, status }) => `<div class="cob-linha"><span style="min-width:0;flex-grow:1"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(j.nome)}</b><small class="dica">Grupo ${esc(j.grupo || '–')}${pg && pg.informado_em && status !== 'pendente' ? ' · avisou ' + dataBR(pg.informado_em) : ''}${pg && pg.pago_em && status === 'pago' ? ' · conf. ' + dataBR(pg.pago_em) : ''}${status === 'cortesia' ? ' · cortesia da coordenação' : ''}</small>${compAdmin(c, j)}</span>
            ${status === 'cortesia' ? `<span class="tag tag-cortesia">🎁 CORTESIA</span><button type="button" class="ic-mini" style="width:auto;padding:0 10px;font-size:12px" data-acao="cobDesfazer" data-c="${c.id}" data-j="${j.id}" aria-label="Tirar a cortesia de ${esc(j.nome)}">Desfazer</button>` : status === 'pago' ? `<span class="tag" style="background:#E3F0E8;color:var(--verde)">PAGO</span><button type="button" class="ic-mini" style="width:auto;padding:0 10px;font-size:12px" data-acao="cobDesfazer" data-c="${c.id}" data-j="${j.id}" aria-label="Desfazer pagamento de ${esc(j.nome)}">Desfazer</button>`
              : `${status === 'informado' ? '<span class="tag" style="background:#FFF3D6;color:#6B4A00">AVISOU</span>' : ''}<button type="button" class="ic-mini" style="width:auto;padding:0 10px;font-size:12px;background:var(--verde);color:#fff;border-color:var(--verde)" data-acao="cobConfirmar" data-c="${c.id}" data-j="${j.id}" aria-label="Confirmar pagamento de ${esc(j.nome)}">Confirmar</button><button type="button" class="ic-mini" style="width:auto;padding:0 8px;font-size:12px" data-acao="cobCortesia" data-c="${c.id}" data-j="${j.id}" aria-label="Dar cortesia pra ${esc(j.nome)}">🎁</button>`}
            ${c.tipo === 'inscricao' ? `<button type="button" class="ic-mini" data-acao="cobTirar" data-c="${c.id}" data-j="${j.id}" aria-label="Tirar ${esc(j.nome)} da lista">✕</button>` : ''}</div>`).join('') || '<p class="dica">Ninguém ainda.</p>'}</div>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap">${c.tipo === 'inscricao' ? `<button type="button" class="btn btn-linha" style="flex:1" data-acao="cobAbrir" data-id="${c.id}">${c.aberta ? 'Fechar inscrições' : 'Reabrir inscrições'}</button>` : ''}
          ${conf === c.id ? `<button type="button" class="btn btn-linha" style="flex:1" data-acao="cobCancelar">Cancelar</button><button type="button" class="btn btn-roxo" style="flex:1;background:var(--verm)" data-acao="cobApagar" data-id="${c.id}">Apagar de vez</button>`
            : `<button type="button" class="btn btn-linha" style="flex:1" data-acao="cobPedirApagar" data-id="${c.id}">Apagar cobrança</button>`}</div>
      </div>`;
    }).join('')}
    <form data-form="cobNova" class="patro-adm" style="border-style:dashed">
      <b class="cond" style="font-size:17px">Nova cobrança</b>
      <label class="rot">Título<input class="campo" name="titulo" required maxlength="60" placeholder="Ex.: Anuidade 2027"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="rot">Valor (R$)<input class="campo" name="valor" required inputmode="decimal" placeholder="150,00"></label>
      <label class="rot">Vencimento<input class="campo" name="vence" type="date"></label></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="rot">Quem paga<select class="campo" name="tipo"><option value="todos">Todos do ranking</option><option value="inscricao">Quem se inscrever (torneio)</option></select></label>
      <label class="rot">Aparece a partir de<input class="campo" name="inicio" type="date" value="${hojeISO()}"></label></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="rot">Chave Pix (vazio = ${esc(PIX.mostra)})<input class="campo" name="pix" maxlength="77" placeholder="e-mail, celular ou CPF"></label>
      <label class="rot">Nome de quem recebe<input class="campo" name="pixNome" maxlength="60"></label></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="rot">WhatsApp do comprovante<input class="campo" name="zapC" inputmode="tel" maxlength="20" placeholder="19 99999-9999"></label>
      <label class="rot">Frase da mensagem<input class="campo" name="zapM" maxlength="200" placeholder="Aqui está a minha inscrição…"></label></div>
      <button type="submit" class="btn btn-roxo">Criar cobrança</button>
    </form></section>`;
}
// comprovantes no Admin: resumo da cobrança e a situação de cada jogador
const compsDe = (c, jId) => (S.comps || []).filter((x) => x.cobranca === c.id && x.jogador === jId);
function compAdmin(c, j) {
  const x = compsDe(c, j.id).pop(); if (!x) return '';
  const lido = [x.valor != null ? real(x.valor) : 'valor não lido', x.data_pix ? dataBR(x.data_pix) : ''].filter(Boolean).join(' · ');
  return `<small class="comp-adm ${x.auto_ok ? 'ok' : 'rev'}">${x.auto_ok ? '✓ conferido pelo app' : '⚠ ' + esc(motivosTxt(x.motivos) || 'pra olhar')} · ${esc(lido)} · <button type="button" class="comp-ver" data-acao="compVer" data-arq="${esc(x.arquivo)}">ver comprovante</button></small>`;
}
function resumoComps(c, ls) {
  const ids = new Set(ls.map((x) => x.j.id)), cs = (S.comps || []).filter((x) => x.cobranca === c.id && ids.has(x.jogador));
  const ult = {}; cs.forEach((x) => { ult[x.jogador] = x; });
  const us = Object.values(ult), auto = us.filter((x) => x.auto_ok).length;
  const quites = (st) => st === 'pago' || st === 'cortesia';
  const olhar = ls.filter((l) => !quites(l.status) && ult[l.j.id] && !ult[l.j.id].auto_ok).length;
  const ano = /^anuidade/i.test(c.titulo) ? Number((String(c.titulo).match(/20\d{2}/) || [])[0]) || null : null;
  const sim = ano && S.tresp ? new Set(S.tresp.filter((r) => r.ano === ano && r.vai).map((r) => r.jogador)) : null;
  const sem = ls.filter((l) => !quites(l.status) && !ult[l.j.id] && (!sim || sim.has(l.j.id))).length;
  return `<div class="cob-cont comp-resumo"><span><b>${us.length}</b> mandaram comprovante</span><span><b style="color:var(--verde)">${auto}</b> conferidos pelo app</span><span><b style="color:#6B4A00">${olhar}</b> pra você olhar</span><span><b style="color:var(--verm)">${sem}</b> ${sim ? 'disseram SIM e ainda não mandaram' : 'sem comprovante'}</span></div>`;
}
function baixarPlanilha(c) {
  const ls = linhasCobranca(c), sit = { pago: 'Pago', informado: 'Avisou que pagou', pendente: 'Pendente', cortesia: 'Cortesia' };
  const cel = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const linhas = [['Nome', 'Grupo', 'Celular', 'Cobrança', 'Valor', 'Vencimento', 'Situação', 'Avisou em', 'Confirmado em']]
    .concat(ls.map(({ j, pg, status }) => [j.nome, j.grupo || '', j.celular || '', c.titulo, Number(c.valor).toFixed(2).replace('.', ','), dataBR(c.vence), sit[status], pg ? dataBR(pg.informado_em) : '', pg ? dataBR(pg.pago_em) : '']));
  const csv = '﻿' + linhas.map((l) => l.map(cel).join(';')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = ascii(c.titulo).replace(/\s+/g, '-').toLowerCase() + '-' + hojeISO() + '.csv'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function marcarPagamento(cId, jId, status) {
  const ja = (S.pagamentos || []).find((p) => p.cobranca === cId && p.jogador === jId);
  const dados = status === 'pago' || status === 'cortesia' ? { status, pago_em: new Date().toISOString() } : { status: 'pendente', pago_em: null };
  const r = ja ? await sb.from('pagamentos').update(dados).eq('cobranca', cId).eq('jogador', jId) : await sb.from('pagamentos').insert({ cobranca: cId, jogador: jId, ...dados });
  if (r.error) throw r.error;
}

// ---------- patrocinadores (Admin) ----------
const TEXTO_PATRO = 'Olá! Vi seu anúncio no app da Galera da Raquete.';
const foneDoLink = (link) => { const m = /wa\.me\/(\d+)/.exec(link || ''); if (!m) return ''; const d = m[1].replace(/^55(?=\d{10,11}$)/, ''); return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : d; };
// Admin: campeões das Lendas do Portal (Finals A/B/C e campeão do ranking), ano a ano
function adminCampeoes() {
  const atual = anoFinals(), anos = [...new Set([...anosCamp(), atual])].filter((a) => a <= atual).sort((a, b) => b - a);
  const a = anos.includes(S.admin.campAno) ? S.admin.campAno : anos[0], f = campFin(a), r = campRk(a), doApp = a === atual;
  const nomes = [...new Set(S.jogadores.map((j) => j.nome))].sort((x, y) => x.localeCompare(y, 'pt-BR'));
  const campo = (k, rot, v) => `<label class="rot">${rot}<input class="campo" name="${k}" list="camp-nomes" autocomplete="off" value="${esc(v || '')}" placeholder="vazio = nos ajude a lembrar"></label>`;
  return `<section class="card" style="display:flex;flex-direction:column;gap:10px"><b class="cond" style="font-size:20px">Lendas do Portal · campeões</b>
    <span class="dica">Escolha o ano e escreva o nome de cada campeão (o app sugere os nomes cadastrados; quem não tem cadastro aparece com as iniciais). Deixe vazio pra aparecer "Nos ajude a lembrar".</span>
    <div class="hall-anos" style="justify-content:flex-start">${anos.map((x) => `<button type="button" class="ano-chip adm${x === a ? ' on' : ''}" data-acao="campAno" data-v="${x}">${x}</button>`).join('')}</div>
    <form data-form="campSalvar" data-ano="${a}" style="display:flex;flex-direction:column;gap:8px">
      ${doApp ? `<span class="dica">Finals ${a}: os campeões dos grupos saem sozinhos dos jogos do app.</span>` : `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${campo('A', 'Finals · Grupo A', f.A)}${campo('B', 'Finals · Grupo B', f.B)}</div>${campo('C', 'Finals · Grupo C', f.C)}`}
      ${campo('R', 'Campeão do ranking ' + a + ' (1º do Dynamics)', r)}
      <datalist id="camp-nomes">${nomes.map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>
      <button class="btn btn-roxo" type="submit">Salvar campeões de ${a}</button>
    </form></section>`;
}
function adminPatros() {
  const ps = S.patros, conf = S.admin.patroApagar;
  return `<section class="card" style="display:flex;flex-direction:column;gap:12px"><b class="cond" style="font-size:20px">Patrocinadores (${ps.length})</b>
    <span class="dica">Aparecem no carrossel da tela inicial, nesta ordem. Com o WhatsApp preenchido, quem tocar no anúncio já cai na conversa com o patrocinador.</span>
    ${ps.map((p, i) => `<form data-form="patroSalvar" data-id="${p.id}" class="patro-adm">
      <div class="patro-adm-img" style="background:${esc(p.fundo || '#fff')}"><img src="${esc(p.logo_url)}" alt="${esc(p.nome)}" loading="lazy"></div>
      <div style="display:flex;gap:8px;align-items:center"><b style="flex-grow:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.nome)}</b>
        <button type="button" class="ic-mini" data-acao="patroMover" data-id="${p.id}" data-v="-1" aria-label="Subir ${esc(p.nome)}" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" class="ic-mini" data-acao="patroMover" data-id="${p.id}" data-v="1" aria-label="Descer ${esc(p.nome)}" ${i === ps.length - 1 ? 'disabled' : ''}>↓</button></div>
      <label class="rot">WhatsApp do patrocinador<input class="campo" name="fone" type="tel" inputmode="tel" autocomplete="off" placeholder="(19) 9____-____" value="${esc(foneDoLink(p.link))}"></label>
      <label class="rot">Desconto pra Galera (opcional)<input class="campo" name="desconto" maxlength="70" autocomplete="off" placeholder="Ex.: 10% em qualquer serviço" value="${esc(descontoDe(p))}"></label>
      <label class="rot">Trocar a imagem do anúncio (opcional)<input class="campo" name="arquivo" type="file" accept="image/*" style="padding:10px"></label>
      ${p.link && !foneDoLink(p.link) ? `<span class="dica">Hoje abre: ${esc(p.link)}. Preencha o WhatsApp pra trocar.</span>` : ''}
      ${conf === p.id
        ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button type="button" class="btn btn-linha" data-acao="patroCancelar">Cancelar</button><button type="button" class="btn btn-roxo" style="background:var(--verm)" data-acao="patroApagar" data-id="${p.id}">Confirmar remoção</button></div>`
        : `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button type="button" class="btn btn-linha" data-acao="patroPedir" data-id="${p.id}">Remover</button><button type="submit" class="btn btn-roxo">Salvar</button></div>`}
    </form>`).join('')}
    <form data-form="patroNovo" class="patro-adm" style="border-style:dashed">
      <b class="cond" style="font-size:17px">Novo patrocinador</b>
      <label class="rot">Nome<input class="campo" name="nome" required maxlength="60"></label>
      <label class="rot">Imagem do anúncio (galeria, câmera ou arquivo)<input class="campo" name="arquivo" type="file" accept="image/*" required></label>
      <span class="dica">O app ajusta a imagem no formato do carrossel sem cortar nada (completa as bordas com a cor do fundo).</span>
      <label class="rot">WhatsApp do patrocinador (opcional)<input class="campo" name="fone" type="tel" inputmode="tel" autocomplete="off" placeholder="(19) 9____-____"></label>
      <label class="rot">Desconto pra Galera (opcional)<input class="campo" name="desconto" maxlength="70" autocomplete="off" placeholder="Ex.: 10% em qualquer serviço"></label>
      <button type="submit" class="btn btn-roxo">Adicionar patrocinador</button>
    </form></section>`;
}
// imagem do patrocinador no formato exato do carrossel (358×130), inteira, com as bordas na cor do fundo dela
async function montarFaixa(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('Não consegui abrir essa imagem.')); i.src = url; });
    const W = 1074, H = 390, c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    // cor do fundo = média dos cantos da imagem
    const t = document.createElement('canvas'); t.width = 20; t.height = 20; const tc = t.getContext('2d'); tc.drawImage(img, 0, 0, 20, 20);
    const px = [[0, 0], [19, 0], [0, 19], [19, 19]].map(([x, y]) => tc.getImageData(x, y, 1, 1).data);
    const cor = [0, 1, 2].map((k) => Math.round(px.reduce((a, p) => a + p[k], 0) / 4));
    const fundo = '#' + cor.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
    ctx.fillStyle = fundo; ctx.fillRect(0, 0, W, H);
    const k = Math.min((W * 0.94) / img.naturalWidth, (H * 0.9) / img.naturalHeight);
    const w = img.naturalWidth * k, h = img.naturalHeight * k;
    ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
    return { blob, fundo };
  } finally { URL.revokeObjectURL(url); }
}
const PASTA_PATRO = '/storage/v1/object/public/patrocinadores/';
// guarda o desconto do patrocinador (vazio = sem desconto) no config patro_descontos
async function salvarDesconto(id, texto) {
  const t = String(texto || '').trim().replace(/\s+/g, ' ').slice(0, 70);
  const atual = { ...(S.config.patro_descontos || {}) };
  if ((atual[id] || '') === t) return;
  if (t) atual[id] = t; else delete atual[id];
  let r = await sb.from('config').delete().eq('chave', 'patro_descontos'); if (r.error) throw r.error;
  r = await sb.from('config').insert({ chave: 'patro_descontos', valor: atual }); if (r.error) throw r.error;
  S.config.patro_descontos = atual;
}

function cardBackup() {
  const bs = S.backups || [], auto = bs.find((b) => b.motivo === 'automático');
  return `<section class="card" style="display:flex;flex-direction:column;gap:8px"><b class="cond" style="font-size:18px">Backup</b>
    <span class="dica">O banco guarda sozinho uma cópia de tudo (jogadores, pontos, placares, Finals) todo dia às 3h, e também antes de encerrar mês, reabrir, Finals e temporada nova. Ficam 90 dias de cópias diárias.</span>
    <div style="font-size:13px;line-height:1.6">${auto ? `Último automático: <b>${dataHora(auto.criado_em)}</b><br>` : ''}${bs.length ? `Último de todos: <b>${dataHora(bs[0].criado_em)}</b> (${esc(bs[0].motivo)}) · ${bs.length} guardados` : 'Nenhum backup ainda.'}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" data-acao="backupAgora">Fazer backup agora</button><button class="btn btn-roxo" data-acao="backupBaixar" ${bs.length ? '' : 'disabled'}>Baixar arquivo</button></div>
    <span class="dica">O arquivo tem e-mails e datas de nascimento: guarde só com a coordenação (Drive, e-mail próprio).</span>
  </section>${cardFotos()}`;
}
// fotos que ainda vêm do site do Ranking Online: copia pro armazenamento do app (mais rápido e não some se apagarem lá)
function cardFotos() {
  const n = S.jogadores.filter((j) => (j.foto_url || '').startsWith('https://rankingonline.com.br/')).length;
  if (!n) return '';
  return `<section class="card" style="display:flex;flex-direction:column;gap:8px"><b class="cond" style="font-size:18px">Fotos do Ranking Online</b>
    <span class="dica">${n} fotos ainda são carregadas do site do Ranking Online (mais lento, e somem se apagarem lá). Copie pro app uma vez só.</span>
    <button class="btn btn-roxo" data-acao="importarFotos">Copiar as ${n} fotos pro app</button></section>`;
}
async function baixarBackup() {
  const { data, error } = await sb.from('backups').select('criado_em,motivo,dados').order('id', { ascending: false }).limit(1).single();
  if (error) throw error;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
  a.download = 'backup-galera-da-raquete-' + data.criado_em.slice(0, 10) + '.json';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
// nova temporada (ex.: janeiro): pontos zerados, colocações mantidas, 1º começa com N pontos e o último com 1
const proxTemporada = () => { const anos = S.meses.map((m) => Number(m.id.slice(0, 4))); return anos.length ? Math.max(...anos) + 1 : ANO(); };
// prévia dos confrontos de janeiro: muda sozinha (quem sai, quem entra) até a coordenação soltar o início da temporada
function previaJaneiro() {
  if (S.mesAtual) return null;
  const T = proxTemporada(), feita = Number(S.config.temporada) >= T, ult = S.meses.map((m) => m.id).sort().pop();
  if (!ult || (!feita && (Number(ult.slice(5)) < 10 || new Date() < fimFinals(T - 1)))) return null;
  const lista = feita ? listaGeral().filter((j) => !j.standby) : M.iniciarTemporada(planoTemporada(T).ordem);
  return { T, feita, lista, ...M.confrontos(lista) };
}
function cardPreviaJaneiro() {
  const pv = previaJaneiro(); if (!pv) return '';
  const pos = Object.fromEntries(pv.lista.map((j, i) => [j.id, i + 1])), nm = (id) => esc((porId(id) || {}).nome || '?');
  const eu = S.eu && S.eu.id, linha = (txt, meu) => `<div style="padding:7px 0;border-top:1px solid #F0EDF5;font-size:14px${meu ? ';background:#F6F2FC;border-radius:8px;padding-left:6px' : ''}">${txt}</div>`;
  return `<section class="card" style="display:flex;flex-direction:column;gap:6px;border:2px dashed var(--roxo)">
    <b class="cond" style="font-size:20px">Janeiro ${pv.T} · prévia dos confrontos</b>
    <span class="dica">Ainda pode mudar: se alguém sair, quem está embaixo sobe e os jogos se ajustam sozinhos. Vale de verdade quando a coordenação soltar o início da temporada.</span>
    ${pv.pares.map(([a, b]) => linha(`<small class="dica">${pos[a]}º</small> <b>${nm(a)}</b> <span class="dica">×</span> <b>${nm(b)}</b> <small class="dica">${pos[b]}º</small>`, a === eu || b === eu)).join('')}
    ${pv.standby ? linha(`<small class="dica">${pos[pv.standby]}º</small> <b>${nm(pv.standby)}</b> <span class="tag" style="background:#EFEAF8;color:var(--roxo)">STANDBY +25</span>`, pv.standby === eu) : ''}
    </section>${S.eu.admin && !pv.feita ? cardTemporada() : ''}`;
}
function cardTemporada() {
  if (S.mesAtual) return '';
  const T = proxTemporada(), feita = Number(S.config.temporada) >= T, ult = S.meses.map((m) => m.id).sort().pop();
  if (feita || (ult && Number(ult.slice(5)) < 10)) return '';
  const naoT = naoVaoTemporada(T), todosT = listaGeral();
  const lista = todosT.filter((j) => !naoT.has(j.id)), n = lista.length, conf = S.admin.temporada, saemT = todosT.length - n;
  const semResp = S.tresp ? lista.filter((j) => !respTemp(j.id, T)).length : 0;
  const falta = ['A', 'B', 'C'].filter((g) => (S.finals.find((fz) => fz.ano === T - 1 && fz.grupo === g) || {}).fase !== 'encerrado');
  // só libera depois da final do Finals (DATA_FINAL)
  if (new Date() >= fimFinals(T - 1) && !progDoAno(T).length) return `<section class="card" style="display:flex;flex-direction:column;gap:6px"><b class="cond" style="font-size:18px">Temporada ${T}</b><span class="dica">Pra liberar o botão de iniciar a temporada ${T}, cadastre a <b>Programação ${T}</b> aqui embaixo (dá pra copiar a de ${T - 1} e ajustar as datas). Lembre também das subidas e descidas de grupo (regra 5.3) em Jogadores.</span></section>`;
  if (new Date() < fimFinals(T - 1)) return `<section class="card" style="display:flex;flex-direction:column;gap:6px"><b class="cond" style="font-size:18px">Temporada ${T}</b><span class="dica">O botão de iniciar a temporada ${T} libera depois da final do Finals, a partir de ${ddmmData(fimFinals(T - 1))}/${T - 1}.</span></section>`;
  return `<section class="card" style="display:flex;flex-direction:column;gap:8px;border:2px solid var(--roxo)"><b class="cond" style="font-size:20px">Temporada ${T}</b>
    ${conf ? `<span class="dica">Zera vitórias, derrotas, sets e games de todo mundo e mantém as colocações. Pontos de partida pela posição (${n} tenistas):</span>
      ${saemT ? `<span class="erro" style="font-size:13px">${saemT} ${saemT === 1 ? 'jogador sai' : 'jogadores saem'} do ranking: disseram que não vão ou não estavam jogando em ${nomeMes(S.meses[0].id)} (quem não jogou só entra se confirmar).</span>` : ''}
      ${semResp ? `<span class="erro" style="font-size:13px;color:#7A3E0A">${semResp} ainda não ${semResp === 1 ? 'respondeu e entra' : 'responderam e entram'} no ranking ${T}. Confira a lista "Ranking ${T} · quem continua".</span>` : ''}
      <div style="font-size:13px;line-height:1.6">${lista.slice(0, 3).map((j, i) => `${i + 1}º ${esc(j.nome)} → <b>${n - i} pts</b>`).join('<br>')}${n > 4 ? '<br>…' : ''}${n > 3 ? `<br>${n}º ${esc(lista[n - 1].nome)} → <b>1 pt</b>` : ''}</div>
      ${falta.length ? `<span class="erro" style="font-size:13px">Finals ${T - 1} ainda não encerrado no grupo ${falta.join(', ')}: encerre antes, senão o bônus não entra.</span>` : ''}
      ${Object.keys(mudancasGrupo(T)).length ? `<span class="dica">Sobem de grupo agora: ${Object.entries(mudancasGrupo(T)).map(([id, g]) => `<b>${esc((S.jogadores.find((x) => x.id === id) || {}).nome || '?')}</b> → ${g}`).join(', ')}.</span>` : ''}
      <span class="dica">Uma cópia dos pontos e das posições de agora (Dynamics ${T - 1}) fica guardada no banco.</span>
      <label style="display:flex;gap:10px;align-items:center;font-size:14px;font-weight:600"><input type="checkbox" id="abrirJan" checked style="width:20px;height:20px;accent-color:var(--roxo)">Já abrir Janeiro ${T} com os confrontos (aí não muda mais)</label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" data-acao="temporadaCancelar">Voltar</button><button class="btn btn-roxo" data-acao="temporada" data-v="${T}">Confirmar</button></div>`
      : `<button class="btn btn-roxo" data-acao="temporadaPedir">Iniciar temporada ${T}</button><span class="dica">Antes, confira as subidas e descidas de grupo (regra 5.3) em Jogadores. Depois é só abrir janeiro e gerar os confrontos.</span>`}
  </section>`;
}
// subidas de grupo pra temporada nova (regra 5.3): valem só quando a temporada começa, então o 2026 fica como terminou
const MUDANCAS_GRUPO = { 2027: { 'Vitor Abate': 'B', 'Vinícius Squarizzi': 'B', 'Caio Claro': 'A', 'Fernando Afonso': 'A' } };
// regra 5.3: quem sobe entra nas últimas posições do grupo novo; quem desce, nas primeiras do grupo de baixo
// SUBIDA_NO_FIM: true = quem sobe vai pra logo abaixo do último do grupo novo no Dynamics (5.3 ao pé da letra);
// false = só troca o grupo e começa na mesma posição do Dynamics (escolha da coordenação em 14/12/2026: os jogos do mês saem pelo Dynamics)
const SUBIDA_NO_FIM = false;
const REBAIXA = 0;   // quantos descem de cada grupo (A→B e B→C). 0 = rebaixamentos pausados pela coordenação (14/12/2026); o 5.3 manda 2
const grupoDe = (j) => j.grupoOrig || j.grupo;
// mudanças de grupo da temporada T: as que o Admin marcou (config mudancas_grupo = { T: { id: grupo } }); sem nada salvo, vale a lista MUDANCAS_GRUPO
function mapaMudancas(T) {
  const cfg = (S.config.mudancas_grupo || {})[T];
  if (cfg) return { ...cfg };
  const out = {};
  Object.entries(MUDANCAS_GRUPO[T] || {}).forEach(([nome, g]) => { const j = S.jogadores.find((x) => semAcento(x.nome).trim() === semAcento(nome).trim()); if (j) out[j.id] = g; });
  return out;
}
function subidasGrupo(T) {
  const out = {};
  Object.entries(mapaMudancas(T)).forEach(([id, g]) => { const j = porId(id); if (j && grupoDe(j) !== g) out[id] = g; });
  return out;
}
// Admin muda o grupo: antes de rodar a temporada fica marcado pro ano que vem (vale no início); com a temporada rodando, muda na hora
async function mudarGrupo(j, g) {
  if (preTemporada()) {
    const T = proxTemporada(), todos = { ...(S.config.mudancas_grupo || {}) }, m = mapaMudancas(T);
    if (grupoDe(j) === g) delete m[j.id]; else m[j.id] = g;
    todos[T] = m;
    let r = await sb.from('config').delete().eq('chave', 'mudancas_grupo'); if (r.error) throw r.error;
    r = await sb.from('config').insert({ chave: 'mudancas_grupo', valor: todos }); if (r.error) throw r.error;
    return;
  }
  const r = await sb.from('jogadores').update({ grupo: g }).eq('id', j.id); if (r.error) throw r.error;
}
const mudancasGrupo = (T) => planoTemporada(T).mud;
// como a temporada T começa: quem fica, quem sobe, quem desce e a ordem (que vira os pontos de partida, N pro 1º ... 1 pro último)
function planoTemporada(T) {
  const nao = naoVaoTemporada(T), lista = listaGeral().filter((j) => !nao.has(j.id)), sobe = subidasGrupo(T), desce = {};
  if (REBAIXA > 0) [['A', 'B'], ['B', 'C']].forEach(([g, abaixo]) => { lista.filter((j) => grupoDe(j) === g && !sobe[j.id]).slice(-REBAIXA).forEach((j) => { desce[j.id] = abaixo; }); });
  const mud = { ...desce, ...sobe }, gNovo = (j) => mud[j.id] || grupoDe(j);
  const ordem = lista.filter((j) => !(SUBIDA_NO_FIM ? mud : desce)[j.id]);
  for (const g of ['A', 'B', 'C']) {
    const descendo = lista.filter((j) => desce[j.id] === g), subindo = lista.filter((j) => sobe[j.id] === g);
    if (descendo.length) { const i = ordem.findIndex((j) => gNovo(j) === g); ordem.splice(i < 0 ? ordem.length : i, 0, ...descendo); }
    if (!SUBIDA_NO_FIM) continue;
    if (subindo.length) { const i = ordem.map(gNovo).lastIndexOf(g); ordem.splice(i < 0 ? ordem.length : i + 1, 0, ...subindo); }
  }
  return { ordem, sobe, desce, mud, nao, gNovo, lista };
}
// prévia da temporada nova, sem salvar nada: grupos já com as subidas e os pontos de partida
function cardPreviaTemporada() {
  if (S.mesAtual) return '';
  const T = proxTemporada();
  if (Number(S.config.temporada) >= T) return '';
  const P = planoTemporada(T), nao = P.nao, mud = P.sobe;
  const ini = M.iniciarTemporada(P.ordem).map((j) => ({ ...j, g: P.gNovo(j), sobe: !!P.sobe[j.id], desce: !!P.desce[j.id], de: grupoDe(j) }));
  if (!S.admin.previa) return `<section class="card" style="display:flex;flex-direction:column;gap:8px"><b class="cond" style="font-size:18px">Prévia do ranking ${T}</b>
    <span class="dica">Mostra como o ${T} começa: grupos já com as subidas (${Object.keys(mud).length} ${Object.keys(mud).length === 1 ? 'jogador' : 'jogadores'}) e os pontos de partida. Nada é salvo. As subidas só valem quando você iniciar a temporada ${T}; até lá o ${T - 1} fica como terminou.</span>
    <button class="btn btn-linha" data-acao="previaVer">Ver a prévia do ${T}</button></section>`;
  const nome = (id) => esc((S.jogadores.find((x) => x.id === id) || {}).nome || '?');
  return `<section class="card" style="display:flex;flex-direction:column;gap:10px;border:2px dashed var(--roxo)"><b class="cond" style="font-size:20px">Prévia do ranking ${T} (nada salvo)</b>
    ${Object.keys(mud).length ? `<div class="dica">Sobem de grupo: ${Object.entries(mud).map(([id, g]) => `<b>${nome(id)}</b> (${esc(grupoDe(S.jogadores.find((x) => x.id === id) || {}))} → ${g})`).join(', ')}. ${SUBIDA_NO_FIM ? 'Entram nas últimas posições do grupo novo (regra 5.3).' : 'Só trocam de grupo: começam na mesma posição do Dynamics.'}</div>` : ''}
    ${Object.keys(P.mud).length ? `<div style="background:var(--claro);border-radius:12px;padding:8px 10px;font-size:13px;line-height:1.6"><b>Posição no Dynamics:</b><br>${Object.keys(P.mud).map((id) => { const p26 = P.lista.findIndex((j) => j.id === id) + 1, p27 = P.ordem.findIndex((j) => j.id === id) + 1; return `${nome(id)}: <b>${p26}º</b> em ${T - 1} → <b>${p27}º</b> em ${T}${p27 > p26 ? ` <span style="color:var(--verm)">(desce ${p27 - p26})</span>` : ''}`; }).join('<br>')}<br><span class="dica">Se só trocasse o grupo, cada um começaria o ${T} na mesma posição do ${T - 1}.</span></div>` : ''}
    <div class="dica">${REBAIXA ? `Descem: ${Object.entries(P.desce).map(([id, g]) => `<b>${nome(id)}</b> (→ ${g})`).join(', ') || 'ninguém'}. Entram nas primeiras posições do grupo de baixo.` : 'Rebaixamentos pausados: ninguém desce por enquanto.'}</div>
    <details open><summary class="cond" style="font-size:17px;font-weight:700;cursor:pointer">Dynamics (geral) · ${ini.length}</summary>
      <ol style="margin:4px 0 0;padding-left:28px;font-size:13px;line-height:1.55">${[...ini].sort((a, b) => b.tp - a.tp).map((j) => `<li>${esc(j.nome)} <b>${j.tp} pts</b> <span class="tag" style="background:#EFEAF8;color:var(--roxo)">${esc(j.g)}</span>${j.sobe ? ` <span class="tag" style="background:#E7F6EA;color:var(--verde)">↑ veio do ${esc(j.de)}</span>` : ''}</li>`).join('')}</ol></details>
    ${['A', 'B', 'C'].map((g) => { const gs = ini.filter((j) => j.g === g).sort((a, b) => b.tp - a.tp); return `<div><b class="cond" style="font-size:17px">Grupo ${g} · ${gs.length}</b>
      <ol style="margin:4px 0 0;padding-left:22px;font-size:13px;line-height:1.55">${gs.map((j) => `<li>${esc(j.nome)} <b>${j.tp} pts</b>${j.sobe ? ` <span class="tag" style="background:#E7F6EA;color:var(--verde)">↑ veio do ${esc(j.de)}</span>` : ''}${j.desce ? ` <span class="tag" style="background:#FDECEC;color:var(--verm)">↓ veio do ${esc(j.de)}</span>` : ''}</li>`).join('')}</ol></div>`; }).join('')}
    <span class="dica">${nao.size} ${nao.size === 1 ? 'jogador disse' : 'jogadores disseram'} que não ${nao.size === 1 ? 'vai' : 'vão'} e já ficaram de fora. A posição de cada um no Dynamics ${T - 1} fica guardada no banco quando a temporada começa.</span>
    ${/\/ranking-teste\//.test(location.pathname) ? `<button class="btn btn-roxo" data-acao="simTemporada">${S.simTemporada ? 'Voltar a ver o ' + (T - 1) : 'Ver o app todo como no 1º dia do ' + T}</button><span class="dica">Só nesta versão de teste e só neste aparelho. Nada é salvo.</span>` : ''}
    <button class="btn btn-linha" data-acao="previaFechar">Fechar a prévia</button></section>`;
}
// quem disse que NÃO vai no ranking T (sai ao iniciar a temporada); quem não respondeu continua (a coordenação vai atrás)
function naoVaoTemporada(T) {
  const nao = new Set((S.tresp || []).filter((r) => r.ano === T && r.vai === false).map((r) => r.jogador));
  // também fica de fora quem não estava jogando no último mês do ranking (outubro): só entra se confirmar que vai
  const ult = S.meses[0];
  if (!S.mesAtual && ult && Number(ult.id.slice(0, 4)) === T - 1 && S.ultJogos && S.ultJogos.length) {
    const jogou = new Set(); S.ultJogos.forEach((g) => { jogou.add(g.jogador_a); if (g.jogador_b) jogou.add(g.jogador_b); });
    listaGeral().forEach((j) => { const r = respTemp(j.id, T); if (!jogou.has(j.id) && !(r && r.vai)) nao.add(j.id); });
  }
  return nao;
}
async function iniciarTemporada(T) {
  await backup('antes da temporada ' + T);
  const todos = listaGeral(), nao = naoVaoTemporada(T);
  // quem disse que não vai sai do ranking; o resto (confirmou ou ainda não respondeu) começa a temporada
  const P = planoTemporada(T), lista = P.ordem, saem = todos.filter((j) => nao.has(j.id));
  if (!lista.length) throw new Error('Ninguém no ranking ' + T + '.');
  const copia = todos.map(({ id, nome, tp, vi, de, sp, sc, gp, gc, posicao, standby, grupo }) => ({ id, nome, tp, vi, de, sp, sc, gp, gc, posicao, standby: !!standby, grupo }));
  let r = await sb.from('config').delete().eq('chave', 'backup_temporada_' + (T - 1)); if (r.error) throw r.error;
  r = await sb.from('config').insert({ chave: 'backup_temporada_' + (T - 1), valor: copia }); if (r.error) throw r.error;
  const fora = new Set(saem.map((j) => j.id));
  await salvarPontos([...M.iniciarTemporada(lista), ...saem.map((j) => ({ ...j, tp: 0, vi: 0, de: 0, sp: 0, sc: 0, gp: 0, gc: 0, posicao: null }))],
    { extras: (j) => (fora.has(j.id) ? { ativo: false, standby: false } : { standby: false }) });
  // subidas de grupo da temporada nova (MUDANCAS_GRUPO)
  for (const [id, g] of Object.entries(P.mud)) { if (fora.has(id)) continue; const u = await sb.from('jogadores').update({ grupo: g }).eq('id', id); if (u.error) throw u.error; }
  r = await sb.from('config').delete().eq('chave', 'temporada'); if (r.error) throw r.error;
  r = await sb.from('config').insert({ chave: 'temporada', valor: T }); if (r.error) throw r.error;
}
// desfaz o início da temporada (enquanto janeiro não tem placar nem WO): volta pontos, posições, grupos e quem saiu, pela cópia guardada
const podeDesfazerTemporada = () => { const T = Number(S.config.temporada) || 0, jan = T + '-01';
  if (!T || S.meses.some((m) => m.id > jan) || !S.meses.some((m) => Number(m.id.slice(0, 4)) === T - 1)) return 0;
  if (S.mesAtual && S.mesAtual.id === jan && S.jogos.some((g) => g.sets || g.wo_de)) return 0;
  return S.meses.some((m) => m.id === jan && m.status !== 'aberto') ? 0 : T; };
async function desfazerTemporada(T) {
  const jan = T + '-01';
  if (S.meses.some((m) => m.id > jan)) throw new Error('Já tem mês depois de janeiro: não dá pra desfazer o início.');
  const temJan = S.meses.some((m) => m.id === jan);
  if (temJan && (await jogosDoMes(jan, true)).some((g) => g.sets || g.wo_de)) throw new Error('Janeiro já tem placar ou WO: não dá pra desfazer o início.');
  const { data, error } = await sb.from('config').select('valor').eq('chave', 'backup_temporada_' + (T - 1)).maybeSingle(); if (error) throw error;
  const copia = data && Array.isArray(data.valor) ? data.valor : null;
  if (!copia || !copia.length) throw new Error('Não achei a cópia do ranking ' + (T - 1) + ' guardada no início da temporada.');
  await backup('antes de desfazer o início da temporada ' + T);
  if (temJan) { let r = await sb.from('jogos').delete().eq('mes', jan); if (r.error) throw r.error; r = await sb.from('meses').delete().eq('id', jan); if (r.error) throw r.error; }
  const porC = Object.fromEntries(copia.map((c) => [c.id, c]));
  await salvarPontos(copia.filter((c) => porId(c.id)).map((c) => ({ ...porId(c.id), ...c })), { extras: (j) => ({ ativo: true, ...('standby' in porC[j.id] ? { standby: !!porC[j.id].standby } : {}) }) });
  for (const c of copia) { const j = porId(c.id); if (j && c.grupo && j.grupo !== c.grupo) { const u = await sb.from('jogadores').update({ grupo: c.grupo }).eq('id', c.id); if (u.error) throw u.error; } }
  let r = await sb.from('config').delete().eq('chave', 'temporada'); if (r.error) throw r.error;
  r = await sb.from('config').insert({ chave: 'temporada', valor: T - 1 }); if (r.error) throw r.error;
  S.jogosPorMes = {}; S.mesVer = null; S.verPrevia = true;
}
function cardDesfazerTemporada() {
  const T = podeDesfazerTemporada(); if (!T) return '';
  return S.admin.desfazerTemp ? `<section class="card" style="display:flex;flex-direction:column;gap:8px;border:2px solid var(--verm)"><b class="cond" style="font-size:18px">Desfazer o início da temporada ${T}?</b>
      <span class="dica">Volta tudo como estava no fim de ${T - 1}: pontos, posições, grupos e quem tinha saído.${S.meses.some((m) => m.id === T + '-01') ? ` Janeiro sai e os confrontos são apagados (nenhum tem placar).` : ''} Antes o app faz um backup. Depois é só apertar "Iniciar temporada ${T}" de novo.</span>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" data-acao="desfazerTempCancelar">Voltar</button><button class="btn btn-roxo" style="background:var(--verm)" data-acao="desfazerTemp" data-v="${T}">Desfazer</button></div></section>`
    : `<button class="btn btn-linha" style="color:var(--verm)" data-acao="desfazerTempPedir">↺ Desfazer o início da temporada ${T}</button><span class="dica" style="margin-top:-6px">Só enquanto ninguém lançou placar nem WO em janeiro.</span>`;
}
// último mês encerrado pode ser reaberto pra corrigir placar esquecido; depois é só encerrar de novo
function cardReabrir() {
  const fech = S.meses.filter((m) => m.status === 'fechado').sort((a, b) => (a.id < b.id ? 1 : -1))[0];
  if (!fech || Number(S.config.temporada) > Number(fech.id.slice(0, 4))) return '';
  const depois = S.meses.filter((m) => m.id > fech.id);
  const travado = depois.some((m) => m.status === 'fechado') || (depois.length && S.jogos.some((g) => depois.some((m) => m.id === g.mes) && (g.sets || g.wo_de)));
  const conf = S.admin.reabrir === fech.id;
  return `<section class="card" style="display:flex;flex-direction:column;gap:8px"><b class="cond" style="font-size:18px">Corrigir ${nomeMes(fech.id)} (já encerrado)</b>
    ${travado ? `<span class="dica">Não dá pra reabrir: ${depois.map((m) => nomeMes(m.id)).join(', ')} já tem placar.</span>`
      : conf ? `<span class="dica">Tira de todo mundo os pontos que ${nomeMes(fech.id)} somou e volta o mês pra "em andamento". Você corrige o placar em Jogos do ranking e depois encerra de novo.${depois.length ? ` <b>${nomeMes(depois[0].id)} (sem placar ainda) será apagado</b> e os confrontos saem de novo quando você abrir.` : ''}</span>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" data-acao="reabrirCancelar">Voltar</button><button class="btn btn-roxo" data-acao="reabrir" data-v="${fech.id}">Confirmar</button></div>`
      : `<button class="btn btn-linha" data-acao="reabrirPedir" data-v="${fech.id}">Reabrir ${nomeMes(fech.id)} pra corrigir placar</button><span class="dica">Pra quando alguém esqueceu de gravar ou gravou errado depois de encerrado.</span>`}
  </section>`;
}
async function reabrirMes(id) {
  await mesEsta(id, 'fechado');
  await backup('antes de reabrir ' + nomeMes(id));
  const jogos = await jogosDoMes(id, true);
  const standby = jogos.filter((g) => !g.jogador_b).map((g) => g.jogador_a);
  const validos = jogos.filter((g) => g.jogador_b && (g.wo_de ? g.wo_status !== 'anulado' : g.sets)).map((g) => ({ a: g.jogador_a, b: g.jogador_b, sets: g.sets, woDe: g.wo_de }));
  const nova = M.desfazerMes(listaGeral(), validos, standby, M.pontosWO(id)).map((j, i) => ({ ...j, posicao: i + 1 }));
  for (const m of S.meses.filter((x) => x.id > id)) {
    let r = await sb.from('jogos').delete().eq('mes', m.id); if (r.error) throw r.error;
    r = await sb.from('meses').delete().eq('id', m.id); if (r.error) throw r.error;
  }
  await salvarPontos(nova, { mes: id, de: 'fechado', para: 'aberto' });
  S.jogosPorMes = {};
}
// Respostas do Finals: só a coordenação vê (fica no Admin)
// Ranking do ano que vem: quem vai, quem não vai e quem não respondeu (só a coordenação vê; dá pra marcar por alguém)
function adminRespostasTemporada() {
  if (!perguntaTemporada()) return '';
  const T = anoRanking() + 1, lista = listaGeral().filter((j) => !j.pendente);
  const vao = [], nao = [], falta = [];
  lista.forEach((j) => { const r = respTemp(j.id); (r ? (r.vai ? vao : nao) : falta).push(j); });
  const termo = (j) => { if (!S.aceites) return ''; const a = aceiteDe(j.id, T), r = respTemp(j.id); return a ? `<small style="color:var(--verde);font-weight:700"> · termo ✓${a.menor ? ' · menor, resp.: ' + esc(a.responsavel_nome || '') : ''}</small>` : r && r.vai ? '<small style="color:var(--verm);font-weight:700"> · sem termo</small>' : ''; };
  const item = (j, botoes) => `<li style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:14px"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(j.nome)}${termo(j)}</span><span style="display:flex;gap:4px;flex-shrink:0">${botoes}</span></li>`;
  const bt = (j, v, t, cor) => `<button type="button" class="fin-q${cor ? ' ' + cor : ''}" data-acao="tempMarca" data-id="${j.id}" data-v="${v}">${t}</button>`;
  // cada bloco: nomes em ordem alfabética, separados por grupo; dá pra abrir/fechar pra não ter que rolar tudo
  const porNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' });
  const bloco = (tit, cor, xs, botoes, aberto) => {
    const gs = [...new Set(xs.map((j) => j.grupo || ''))].sort((a, b) => (a || 'Z').localeCompare(b || 'Z'));
    return `<details class="tp-bloco"${aberto ? ' open' : ''}><summary><b style="font-size:14px;color:${cor}">${tit} (${xs.length})</b></summary>${xs.length ? gs.map((g) => { const ys = xs.filter((j) => (j.grupo || '') === g).sort(porNome); return `<div class="tp-grupo"><small class="tp-grupo-t">${g ? 'Grupo ' + esc(g) : 'Sem grupo'} · ${ys.length}</small><ul style="list-style:none;margin:4px 0 0;padding:0;display:flex;flex-direction:column;gap:6px">${ys.map((j) => item(j, botoes(j))).join('')}</ul></div>`; }).join('') : '<div class="dica">ninguém</div>'}</details>`;
  };
  return `<section class="card" style="display:flex;flex-direction:column;gap:12px"><b class="cond" style="font-size:20px">Ranking ${T} · quem continua</b>
    <span class="dica">Só a coordenação vê esta lista. Ao iniciar a temporada ${T}, só sai quem disse que não vai (pode pedir pra voltar depois); quem não respondeu continua no ranking. Use o WhatsApp pra cobrar a resposta. Os novos que você aprovar agora já entram como confirmados. "Sem termo": confirmado sem ter aceitado a política e os termos (o app pede quando ele abrir).</span>
    ${bloco('✓ Vão continuar', 'var(--verde)', vao, (j) => bt(j, 'nao', 'Não vai', 'nao'), false)}
    ${bloco('? Ainda não responderam', '#7A3E0A', falta, (j) => { const z = j.celular && zap(j.celular, 'Fala, ' + j.nome.split(' ')[0] + '! 🎾 Você vai continuar no ranking ' + T + '? O ranking começa dia 1º de janeiro e a gente quer saber se você está dentro!\n\nResponde lá no app: é só tocar em *SIM, VAMOS!!!!* (leva 10 segundos).\n\nAinda não baixou o app ou não lembra como entrar? É só abrir este link e seguir o passo a passo:\n👉 ' + LINK_BAIXAR); return (z ? `<a class="fin-q" href="${esc(z)}" target="_blank" rel="noopener" aria-label="WhatsApp de ${esc(j.nome)}">WhatsApp</a>` : '') + bt(j, 'sim', 'Vai', 'sim') + bt(j, 'nao', 'Não', 'nao'); }, true)}
    ${bloco('✕ Não vão (standby)', 'var(--verm)', nao, (j) => bt(j, 'sim', 'Vai', 'sim'), false)}
  </section>`;
}
function adminRespostasFinals() {
  const ano = anoRanking(), grupos = ['A', 'B', 'C'].filter((g) => perguntaFinals(g));
  if (!S.fresp && new Date() >= new Date(ano, 9, 31)) return `<section class="card" style="display:flex;flex-direction:column;gap:6px"><b class="cond" style="font-size:20px">Respostas do Finals ${ano}</b><span class="erro" style="font-size:13px">Falta ativar no banco de dados: as respostas ainda não estão sendo salvas.</span></section>`;
  if (!grupos.length) return '';
  const quando = (r) => r ? new Date(r.respondido_em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + (r.marcado_por_admin ? ' · marcado pela coordenação' : '') : '';
  const item = (j, r) => `<li style="display:flex;justify-content:space-between;gap:8px;font-size:14px"><span>${esc(j.nome)}</span><small class="dica">${quando(r)}</small></li>`;
  const bloco = (tit, cor, xs) => `<div><b style="font-size:13px;color:${cor}">${tit} (${xs.length})</b>${xs.length ? `<ul style="list-style:none;margin:4px 0 0;padding:0;display:flex;flex-direction:column;gap:4px">${xs.join('')}</ul>` : '<div class="dica">ninguém</div>'}</div>`;
  return `<section class="card" style="display:flex;flex-direction:column;gap:12px"><b class="cond" style="font-size:20px">Respostas do Finals ${ano}</b>
    <span class="dica">Só a coordenação vê esta lista. Quem não vai sai e o próximo do ranking entra. Pra marcar por alguém, toque no nome dele na Pontuação.</span>
    ${grupos.map((g) => {
      const lista = rankingVivo().filter((j) => j.grupo === g), vagas = vagasFinals(lista);
      const vao = [], falta = [], nao = [];
      lista.forEach((j) => { const r = respFinals(j.id); if (r && r.vai === false) nao.push(item(j, r)); else if (vagas.includes(j.id)) (r && r.vai ? vao : falta).push(item(j, r)); });
      return `<div style="display:flex;flex-direction:column;gap:8px;border-top:1px solid #F0EDF5;padding-top:8px"><b style="font-size:15px">Grupo ${g}</b>
        ${bloco('✓ Vão jogar', 'var(--verde)', vao)}${bloco('? Ainda não responderam', '#7A3E0A', falta)}${bloco('✕ Não vão', 'var(--verm)', nao)}</div>`;
    }).join('')}</section>`;
}
// controles do Finals de um grupo (Admin e tela do Finals, só coordenação)
function adminFinalsGrupo(gr) {
  const ano = anoRanking();
      const { fz, js, semis, final } = dadosFinals(ano, gr);
      const cab = `<b style="font-size:15px">Grupo ${gr}</b>`;
      if (!fz) {
        const lista = listaGeral().filter((j) => j.grupo === gr);
        const vagas = vagasFinals(lista), marc = S.admin.fin[gr] || vagas, perg = perguntaFinals(gr);
        const conf = vagas.filter((id) => (respFinals(id) || {}).vai === true).length;
        return `<div style="display:flex;flex-direction:column;gap:6px;border-top:1px solid #F0EDF5;padding-top:8px">${cab}
          ${perg ? `<span class="dica"><b>Confirmação:</b> ${conf} de ${vagas.length} confirmaram${vagas.length - conf ? ', ' + (vagas.length - conf) + ' ainda sem resposta' : ''}. Quem avisa que não vai sai e o próximo entra sozinho. Pra marcar por alguém, toque no nome dele na Pontuação.</span>` : ''}
          <span class="dica">Os 8 do Finals (${marc.length} de 8). Se alguém não puder, marque "Não vai" tocando no nome dele na Pontuação: o próximo do ranking entra sozinho aqui.</span>
          ${lista.filter((j) => vagas.includes(j.id) || marc.includes(j.id)).map((j, i) => `<label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" data-fin="${gr}" value="${j.id}" ${marc.includes(j.id) ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--roxo)">${lista.indexOf(j) + 1}º ${esc(j.nome)}${perg ? tagFinals(j.id, vagas.includes(j.id)) : ''}</label>`).join('')}
          ${S.admin.sorteio[gr] ? `<b style="font-size:14px;margin-top:4px">Resultado do sorteio</b>${fzColsSorteio(S.admin.sorteio[gr])}
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" data-acao="finSortear" data-v="${gr}">Sortear de novo</button><button class="btn btn-roxo" data-acao="finMontar" data-v="${gr}">Confirmar e montar</button></div>`
          : `<button class="btn btn-roxo" data-acao="finSortear" data-v="${gr}" ${marc.length === 8 ? '' : 'disabled'}>Sortear as chaves do Grupo ${gr}</button><span class="dica">1º na Chave 1, 2º na Chave 2; 3º/4º, 5º/6º e 7º/8º sorteados (estilo ATP Finals). Você vê o resultado antes de confirmar.</span>`}</div>`;
      }
      const feitos = js.filter((g) => g.fase === 'grupos' && g.sets).length, total = js.filter((g) => g.fase === 'grupos').length;
      const conf = S.admin.finConf === gr;
      const botao = fz.fase === 'grupos' ? `<span class="dica">${feitos} de ${total} placares. <b>As semifinais saem sozinhas</b> quando o último placar das chaves for gravado. Só use o botão se algum jogo não for acontecer (jogo sem placar conta 0 pros dois).</span><button class="btn btn-linha" data-acao="finSemi" data-v="${gr}">Fechar grupos agora e gerar semifinais</button>${feitos ? '' : `<button class="btn btn-linha" data-acao="finApagar" data-v="${gr}">Apagar e montar de novo</button>`}`
        : fz.fase === 'semi' ? `<span class="dica"><b>A final sai sozinha</b> quando as duas semifinais tiverem placar.</span><button class="btn btn-linha" data-acao="finFinal" data-v="${gr}" ${semis.every((g) => g.sets) ? '' : 'disabled'}>Gerar a final agora</button>`
        : fz.fase === 'final' ? (conf ? `<span class="dica">Os bônus somam por fase (semifinal +20 · final +25 · campeão +30 no lugar dos 25: campeão 50, vice 45) e já entraram no ranking na hora em que cada um avançou. Encerrar fecha o Finals do grupo e reordena as posições.</span><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" data-acao="finCancelar">Voltar</button><button class="btn btn-roxo" data-acao="finEncerrar" data-v="${gr}">Confirmar</button></div>`
          : `<button class="btn btn-roxo" data-acao="finPedir" data-v="${gr}" ${final && final.sets ? '' : 'disabled'}>Encerrar o Finals do grupo</button>${final && final.sets ? '' : '<span class="dica">Falta o placar da final.</span>'}`)
        : '<span class="dica">Encerrado. Bônus no ranking.</span>';
      return `<div style="display:flex;flex-direction:column;gap:6px;border-top:1px solid #F0EDF5;padding-top:8px">${cab}<span class="tag" style="align-self:flex-start;background:#EFEAF8;color:var(--roxo)">${FASES[fz.fase].toUpperCase()}</span>${botao}<a href="#/finals" data-acao="abaFin" data-v="${gr}" class="dica">Ver jogos e placares</a></div>`;
}
function adminFinals() {
  const ano = anoRanking();
  return `<section class="card" style="display:flex;flex-direction:column;gap:12px"><b class="cond" style="font-size:20px">Finals ${ano}</b>
    ${['A', 'B', 'C'].map(adminFinalsGrupo).join('')}</section>`;
}

// ---------- ações ----------
// salva os pontos de todo mundo de uma vez no banco (tudo ou nada) e já muda o mês / encerra o Finals junto,
// conferindo antes se o mês ainda está como esperado (clique duplo ou repetição não soma/tira duas vezes).
// Se o banco ainda não tiver a função, usa o jeito antigo (de 10 em 10).
const CAMPOS_PONTOS = ['tp', 'vi', 'de', 'sp', 'sc', 'gp', 'gc', 'posicao'];
async function salvarPontos(lista, { mes, de, para, finAno, finGrupo, extras } = {}) {
  const linhas = lista.map((j) => ({ ...Object.fromEntries(CAMPOS_PONTOS.map((c) => [c, j[c] ?? null])), id: j.id, ...(extras ? extras(j) : {}) }));
  const r = await sb.rpc('salvar_pontos', { p_lista: linhas, p_mes: mes || null, p_de: de || null, p_para: para || null, p_fin_ano: finAno || null, p_fin_grupo: finGrupo || null });
  if (!r.error) return;
  if (!(r.error.code === 'PGRST202' || /could not find the function/i.test(r.error.message || ''))) throw r.error;
  await salvarJogadores(linhas, Object.keys(linhas[0] || { tp: 1 }).filter((c) => c !== 'id'));
  if (mes) { const m = await sb.from('meses').update({ status: para, fechado_em: para === 'fechado' ? new Date().toISOString() : null }).eq('id', mes); if (m.error) throw m.error; }
  if (finAno) { const f = await sb.from('finals').update({ fase: 'encerrado' }).eq('ano', finAno).eq('grupo', finGrupo); if (f.error) throw f.error; }
}
// confere no banco (não na tela) a situação do mês antes de encerrar/reabrir
async function mesEsta(id, status) {
  const { data, error } = await sb.from('meses').select('status').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data || data.status !== status) throw new Error(nomeMes(id) + ' já está ' + (data ? data.status : 'apagado') + '. Atualize a tela (nada foi alterado).');
}
async function salvarJogadores(lista, campos) {
  // atualiza em lotes pequenos pra não estourar o limite de chamadas
  for (let i = 0; i < lista.length; i += 10) {
    const lote = lista.slice(i, i + 10);
    const rs = await Promise.all(lote.map((j) => sb.from('jogadores').update(Object.fromEntries(campos.map((c) => [c, j[c]]))).eq('id', j.id)));
    const e = rs.find((r) => r.error); if (e) throw e.error;
  }
}
async function gerarConfrontos(mesNovo) {
  const ativos = listaGeral().filter((j) => !j.standby);
  const c = M.confrontos(ativos);
  const linhas = c.pares.map(([a, b]) => ({ mes: mesNovo, jogador_a: a, jogador_b: b, traz_bola: b }));
  if (c.standby) linhas.push({ mes: mesNovo, jogador_a: c.standby, jogador_b: null });
  if (linhas.length) { const { error } = await sb.from('jogos').insert(linhas); if (error) throw error; }
}
async function abrirMes(id) {
  if (!/^\d{4}-\d{2}$/.test(id)) throw new Error('Mês inválido.');
  if (S.meses.some((m) => m.id === id)) throw new Error('Esse mês já existe.');
  if (S.meses.some((m) => m.id > id)) throw new Error('Já existe um mês depois de ' + nomeMes(id) + '. Confira o mês escolhido.');
  if (/-(11|12)$/.test(id)) throw new Error('Novembro e dezembro são do Finals: não têm jogos do ranking. O próximo mês do ranking é janeiro.');
  const { error } = await sb.from('meses').insert({ id }); if (error) throw error;
  await gerarConfrontos(id);
}
async function rodarMes(abrirProx = true) {
  const mes = S.mesAtual;
  await mesEsta(mes.id, 'aberto');
  await backup('antes de encerrar ' + nomeMes(mes.id));
  const jogos = await jogosDoMes(mes.id, true);
  const lista = listaGeral();
  const standby = jogos.filter((g) => !g.jogador_b).map((g) => g.jogador_a);
  // WO confirmado ou sem resposta do adversário entra pela regra 2.6; contestado fica 0 pros dois (2.7)
  const validos = jogos.filter((g) => g.jogador_b && (g.wo_de ? g.wo_status !== 'anulado' : g.sets)).map((g) => ({ a: g.jogador_a, b: g.jogador_b, sets: g.sets, woDe: g.wo_de }));
  // 7.4: último confronto direto entre os empatados, olhando todos os meses
  const { data: hist, error: eh } = await todas(() => sb.from('jogos').select('id,mes,jogador_a,jogador_b,sets,wo_de,wo_status,criado_em').order('mes').order('criado_em').order('id'));
  if (eh) throw eh;
  const h2h = M.confrontoDireto(hist.filter((g) => g.jogador_b && (g.wo_de ? g.wo_status !== 'anulado' : g.sets)).map((g) => ({ a: g.jogador_a, b: g.jogador_b, sets: g.sets, woDe: g.wo_de })));
  const nova = M.rodarMes(lista, validos, standby, h2h, M.pontosWO(mes.id)).map((j, i) => ({ ...j, posicao: i + 1 }));
  await salvarPontos(nova, { mes: mes.id, de: 'aberto', para: 'fechado' });
  await carregar();
  if (abrirProx) await abrirMes(proxMes(mes.id));
}
async function finMontar(gr) {
  const ano = anoRanking(), ids = idsFinals(gr);
  const ch = S.admin.sorteio[gr];
  if (!ch || ch.map((v) => v.id).join() !== ids.join()) throw new Error('Faça o sorteio de novo: a lista mudou.');
  let r = await sb.from('finals').insert({ ano, grupo: gr, fase: 'grupos' }); if (r.error) throw r.error;
  r = await sb.from('finals_vagas').insert(ch.map((v) => ({ ano, grupo: gr, seed: v.seed, chave: v.chave, jogador: v.id }))); if (r.error) throw r.error;
  const jogos = [1, 2].flatMap((c) => M.todosContraTodos(ch.filter((v) => v.chave === c).map((v) => v.id)).map(([a, b]) => ({ ano, grupo: gr, fase: 'grupos', chave: c, jogador_a: a, jogador_b: b })));
  r = await sb.from('finals_jogos').insert(jogos); if (r.error) throw r.error;
  delete S.admin.fin[gr]; delete S.admin.sorteio[gr];
}
function idsFinals(gr) {
  const ordem = listaGeral().map((j) => j.id);
  return (S.admin.fin[gr] || vagasFinals(listaGeral().filter((j) => j.grupo === gr))).slice().sort((x, y) => ordem.indexOf(x) - ordem.indexOf(y));
}
async function finAvancar(gr, fase) {
  const ano = anoRanking(), { t, semis } = dadosFinals(ano, gr);
  let novos;
  if (fase === 'semi') novos = M.semifinais(t[0], t[1]).map(([a, b]) => ({ ano, grupo: gr, fase: 'semi', jogador_a: a, jogador_b: b }));
  else { const [w1, w2] = semis.map((g) => M.vencedorDe(pg(g))); novos = [{ ano, grupo: gr, fase: 'final', jogador_a: w1, jogador_b: w2 }]; }
  let r = await sb.from('finals_jogos').insert(novos); if (r.error) throw r.error;
  r = await sb.from('finals').update({ fase }).eq('ano', ano).eq('grupo', gr); if (r.error) throw r.error;
}
async function finEncerrar(gr) {
  await backup('antes de encerrar o Finals ' + gr);
  const ano = anoRanking(), { vg, semis, final } = dadosFinals(ano, gr);
  // o banco já grava o bônus na hora, somando por fase (semi 20, vice 45, campeão 50): aqui só reordena as posições e fecha.
  // (banco antigo, sem a coluna "bonus" nas vagas: soma aqui, como antes)
  const naHora = vg.some((v) => 'bonus' in v);
  const bonus = naHora ? {} : M.bonusFinals(vg.map((v) => v.jogador), semis.map(pg), pg(final));
  // regra 7.2.5: bônus somado ao ranking; 7.2.4: classificação final só depois do Finals
  const nova = M.ordenar(listaGeral().map((j) => ({ ...j, tp: j.tp + (bonus[j.id] || 0) }))).map((j, i) => ({ ...j, posicao: i + 1 }));
  await salvarPontos(nova, { finAno: ano, finGrupo: gr });
}
async function finApagar(gr) {
  await backup('antes de apagar o Finals ' + gr);
  const ano = anoRanking();
  for (const t of ['finals_jogos', 'finals_vagas', 'finals']) { const r = await sb.from(t).delete().eq('ano', ano).eq('grupo', gr); if (r.error) throw r.error; }
}
// Aviso de aprovação pelo WhatsApp: quem se inscreveu sozinho pelo app (tem login) e foi aprovado nos últimos 10 dias
// aparece no Admin até a coordenação avisar. Quem já foi avisado fica guardado em config.avisados_aprovacao (lista de ids).
const LINK_APP = 'https://galeradaraquete.github.io/ranking/';
// convite pra voltar: quem está fora do ranking ou em standby, com botão de WhatsApp e a mensagem pronta
const LINK_BAIXAR = 'https://galeradaraquete.github.io/baixar/';
const convidados = () => { try { return JSON.parse(localStorage.getItem('convite-volta') || '{}'); } catch (e) { return {}; } };
function msgConviteVolta(j) {
  const T = anoRanking() + 1, nome = String(j.nome || '').trim().split(/\s+/)[0], r = respTemp(j.id, T);
  const passo = !j.ativo ? 'Entra no app com o seu e-mail e toca em *Quero voltar ao ranking*.' + (j.user_id ? '' : ' Se for seu primeiro acesso, me chama que te passo a senha.')
    : r && !r.vai ? 'Abre o app e, na tela inicial, muda sua resposta pra *VOU*.' : 'Abre o app e desliga o *Standby* no seu Perfil.';
  return `Fala, ${nome}! Tudo certo? 🎾\n\nAqui é da Galera da Raquete. Sentimos sua falta nas quadras!\n\nO ranking ${T} começa dia *1º de janeiro* e queremos muito você de volta. Agora a gente tem um app próprio: lá você vê sua posição, seus jogos do mês, lança os placares e acompanha tudo da galera, direto no celular.\n\nPra baixar é só abrir o link e seguir o passo a passo (leva 1 minutinho):\n👉 ${LINK_BAIXAR}\n\n${passo} Bora voltar? 💪\n\nBoas festas e um ${T} cheio de tênis pra você e sua família! 🎄`;
}
function enviarConvite(j) {
  if (!j) return; const u = zap(j.celular, msgConviteVolta(j)); if (!u) { toast('Celular inválido no cadastro.'); return; }
  abrirZap(u);
  const c = convidados(); c[j.id] = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); try { localStorage.setItem('convite-volta', JSON.stringify(c)); } catch (e) {}
  render();
}
function cardConviteVolta() {
  const l = S.jogadores.filter((j) => j.joga && !j.so_torneio && !j.pendente && (!j.ativo || j.standby)).sort((a, b) => a.nome.localeCompare(b.nome)), c = convidados();
  if (!l.length) return '';
  const pend = l.filter((j) => j.celular && !c[j.id]);
  if (S.seqConv) S.seqConv = S.seqConv.filter((id) => porId(id) && !c[id]);
  const prox = S.seqConv && S.seqConv.length ? porId(S.seqConv[0]) : null;
  // modo sequência: barra fixa embaixo com o próximo da fila, 1 toque por pessoa
  const barra = prox ? `<div role="region" aria-label="Envio em sequência" style="position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:70;background:var(--noite);color:#fff;border-radius:16px;padding:12px;box-shadow:0 10px 30px rgba(0,0,0,.4);display:flex;flex-direction:column;gap:8px">
      <small style="color:rgba(255,255,255,.7)">ENVIO EM SEQUÊNCIA · faltam ${S.seqConv.length}</small><b style="font-size:16px">Próximo: ${esc(prox.nome)}</b>
      <button class="btn btn-zap" type="button" data-acao="seqProx">Abrir WhatsApp de ${esc(prox.nome.split(' ')[0])}</button>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-linha" type="button" data-acao="seqPular" style="color:#fff;border-color:rgba(255,255,255,.4)">Pular</button><button class="btn btn-linha" type="button" data-acao="seqParar" style="color:#fff;border-color:rgba(255,255,255,.4)">Parar</button></div></div>` : '';
  if (S.seqConv && !prox) S.seqConv = null;
  return `<section class="card" style="display:flex;flex-direction:column;gap:8px"><b class="cond" style="font-size:18px">Convidar pra voltar (${l.length})</b>
    <span class="dica">Quem está fora do ranking ou em standby. O botão abre o WhatsApp com a mensagem pronta e o link pra baixar o app. A marca de enviado fica só neste celular.</span>
    ${pend.length ? `<button class="btn btn-zap" type="button" data-acao="seqConvite">Enviar pra todos em sequência (${pend.length})</button>` : ''}
    ${l.map((j) => `<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid #F0EDF5">
      <span style="flex-grow:1;min-width:0"><b style="font-size:14px">${esc(j.nome)}</b> <span class="tag" style="${j.ativo ? 'background:#EFEAF8;color:var(--roxo)' : 'background:#FDECEC;color:var(--verm)'}">${j.ativo ? 'STANDBY' : 'FORA DO RANKING'}</span>${c[j.id] ? ` <span class="tag" style="background:#E3F0E8;color:var(--verde)">ENVIADO ${esc(c[j.id])}</span>` : ''}<br><small class="dica">${j.celular ? esc(j.celular) : 'sem celular no cadastro'}</small></span>
      ${j.celular ? `<button class="btn btn-zap" style="height:40px;padding:0 12px;font-size:12px" type="button" data-acao="convidarZap" data-id="${j.id}">${c[j.id] ? 'Mandar de novo' : 'WhatsApp'}</button>` : ''}</div>`).join('')}</section>${barra}`;
}
const avisadosAprovacao = () => (Array.isArray(S.config.avisados_aprovacao) ? S.config.avisados_aprovacao : []);
function paraAvisar() {
  const limite = Date.now() - 10 * 864e5, feitos = avisadosAprovacao();
  return S.jogadores.filter((j) => j.ativo && !j.pendente && j.user_id && j.criado_em && new Date(j.criado_em).getTime() >= limite && !feitos.includes(j.id));
}
const msgAprovado = (j) => `Fala, ${String(j.nome || '').trim().split(/\s+/)[0]}! Seu cadastro no app ${j.so_torneio ? 'da Galera da Raquete foi aprovado ✅ Você já pode se inscrever nos torneios.' : 'do ranking da Galera da Raquete foi aprovado ✅ Você entrou no grupo ' + j.grupo + '.'} É só abrir o app de novo (ou tocar em "Atualizar") que já entra normal: ${LINK_APP}`;
function cardAvisarAprovados() {
  const l = paraAvisar(); if (!l.length) return '';
  return `<section class="card" style="display:flex;flex-direction:column;gap:10px;border:2px solid var(--verde)"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><b class="cond" style="font-size:20px">Aprovados · avisar no zap (${l.length})</b>${l.length > 1 ? '<button class="btn btn-linha" type="button" data-acao="jaAviseiTodos" style="height:38px;font-size:12px;padding:0 12px;width:auto">Já avisei todos</button>' : ''}</div><span class="dica">O app não avisa sozinho. Toque em "Avisar no WhatsApp": abre a conversa com a mensagem pronta, é só enviar. Depois disso ele sai daqui.</span>
    ${l.map((j) => `<div style="display:flex;flex-direction:column;gap:8px;border-top:1px solid #F0EDF5;padding-top:8px"><span><b>${esc(j.nome)}</b> · ${j.so_torneio ? 'morador · só torneio' : 'grupo ' + esc(j.grupo)}<br><small class="dica">${j.celular ? esc(j.celular) : 'sem celular no cadastro'}</small></span>
      <div style="display:grid;grid-template-columns:${j.celular ? '1fr 2fr' : '1fr'};gap:8px"><button class="btn btn-linha" type="button" data-acao="jaAvisei" data-id="${j.id}">Já avisei</button>${j.celular ? `<button class="btn btn-zap" type="button" data-acao="avisarZap" data-id="${j.id}">Avisar no WhatsApp</button>` : ''}</div></div>`).join('')}</section>`;
}
async function marcarAvisado(id) {
  const lista = [...new Set([...avisadosAprovacao(), ...[].concat(id)])];
  let r = await sb.from('config').delete().eq('chave', 'avisados_aprovacao'); if (r.error) throw r.error;
  r = await sb.from('config').insert({ chave: 'avisados_aprovacao', valor: lista }); if (r.error) throw r.error;
}
async function aprovar(f) {
  const j = porId(f.dataset.id); if (!j) return;
  // morador: só libera o acesso aos torneios (sem grupo, sem posição, fora do ranking)
  if (j.so_torneio) { const r = await sb.from('jogadores').update({ pendente: false }).eq('id', j.id); if (r.error) throw r.error; return; }
  if (!f.grupo.value) throw new Error('Escolha o grupo.');
  let r = await sb.from('jogadores').update({ grupo: f.grupo.value, pendente: false, ativo: true }).eq('id', j.id); if (r.error) throw r.error;
  await entrarNoGrupo({ ...j, ativo: true, pendente: false }, f.grupo.value, Number(f.pos.value) || 0);
  if (perguntaTemporada()) { r = await sb.from('temporada_resposta').upsert({ ano: anoRanking() + 1, jogador: j.id, vai: true, respondido_em: new Date().toISOString(), marcado_por_admin: true }); if (r.error) throw r.error; }
}
// regra 5.1 (a coordenação define colocação e categoria): o novo entra na posição N do grupo copiando a linha
// de quem está hoje nessa posição (pontos, vitórias, derrotas, sets e games, ao vivo); empatado em tudo, fica à frente
// e quem estava ali desce uma. Sem posição ou além do fim = último do grupo.
const STATS = ['tp', 'vi', 'de', 'sp', 'sc', 'gp', 'gc'];
function encaixar(novo, grupo, pos) {
  const doGrupo = rankingVivo().filter((x) => x.id !== novo.id && x.grupo === grupo);
  const alvo = pos >= 1 ? doGrupo[pos - 1] : null, ultimo = doGrupo[doGrupo.length - 1];
  const linha = alvo ? Object.fromEntries(STATS.map((k) => [k, alvo[k]]))
    : { tp: ultimo ? Math.max(0, ultimo.tp - 1) : 0, vi: 0, de: 0, sp: 0, sc: 0, gp: 0, gc: 0 };
  const base = listaGeral().filter((x) => x.id !== novo.id);
  let i = alvo ? base.findIndex((x) => x.id === alvo.id) : ultimo ? base.findIndex((x) => x.id === ultimo.id) + 1 : base.length;
  if (i < 0) i = base.length;
  base.splice(i, 0, { ...novo, grupo, ...linha });
  return { lista: base.map((x, k) => ({ ...x, posicao: k + 1 })), linha };
}
async function entrarNoGrupo(novo, grupo, pos) {
  const { lista, linha } = encaixar(novo, grupo, pos);
  const r = await sb.from('jogadores').update(linha).eq('id', novo.id); if (r.error) throw r.error;
  await salvarJogadores(lista.filter((x) => x.id !== novo.id), ['posicao']);
  const r2 = await sb.from('jogadores').update({ posicao: lista.find((x) => x.id === novo.id).posicao }).eq('id', novo.id); if (r2.error) throw r2.error;
}
async function cadastrarJogador(f) {
  const email = f.email.value.trim().toLowerCase(), nome = f.nome.value.trim();
  if (Object.values(S.emails).some((e) => String(e).toLowerCase() === email)) throw new Error('Esse e-mail já está cadastrado.');
  const { data, error } = await sb.from('jogadores').insert({ email, nome, grupo: f.grupo.value }).select(COLS).single();
  if (error) throw error;
  await entrarNoGrupo({ ...data }, f.grupo.value, Number(f.pos.value) || 0);
}

const ACOES = {
  abertura: () => abertura(true),
  embreve: () => toast('Em breve no app.'),
  abaRk: (el) => { S.abaRk = el.dataset.v; render(); },
  campAno: (el) => { S.admin.campAno = Number(el.dataset.v); render(); },
  anoTela: (el) => { S[el.dataset.k] = Number(el.dataset.v); S.reiAberto = null; render(); },
  vistaFin: (el) => { S.vistaFin = el.dataset.v; render(); },
  abaFin: (el) => { S.abaFin = el.dataset.v; if (location.hash !== '#/finals') location.hash = '#/finals'; else render(); },
  curtir: async (el) => {
    const id = el.dataset.id, lista = S.curtidas[id] = S.curtidas[id] || [], tinha = lista.includes(S.eu.id);
    if (tinha) lista.splice(lista.indexOf(S.eu.id), 1); else lista.push(S.eu.id);
    render();
    const r = tinha ? await sb.from('curtidas').delete().eq('jogo', id).eq('jogador', S.eu.id) : await sb.from('curtidas').insert({ jogo: id, jogador: S.eu.id });
    if (r.error) { if (tinha) lista.push(S.eu.id); else lista.splice(lista.indexOf(S.eu.id), 1); render(); toast('Não deu pra curtir agora.'); }
  },
  importarFotos: () => comTrava('Copiando as fotos… (leva uns segundos)', async () => {
    const { data, error } = await sb.functions.invoke('importar-fotos');
    if (error) throw error;
    if (data && data.falhas && data.falhas.length) toast(data.copiadas + ' copiadas, ' + data.falhas.length + ' falharam');
  }, 'Fotos copiadas pro app.'),
  backupAgora: () => comTrava('Fazendo backup…', () => backup('manual'), 'Backup feito.'),
  backupBaixar: () => comTrava('Preparando o arquivo…', baixarBackup, 'Arquivo baixado.'),
  temporadaPedir: () => { S.admin.temporada = true; render(); },
  temporadaCancelar: () => { S.admin.temporada = false; render(); },
  previaVer: () => { S.admin.previa = true; render(); },
  simTemporada: () => { try { if (S.simTemporada) localStorage.removeItem('sim-temporada'); else localStorage.setItem('sim-temporada', '1'); localStorage.removeItem(CACHE); } catch (e) { /* ok */ } location.reload(); },
  previaFechar: () => { S.admin.previa = false; render(); },
  temporada: (el) => { if (S.simTemporada) { toast('Volte a ver o ' + (Number(el.dataset.v) - 1) + ' (Admin → prévia) antes de iniciar.'); return; } const T = Number(el.dataset.v), jan = document.getElementById('abrirJan'), abrir = !jan || jan.checked;
    comTrava('Iniciando a temporada…', async () => { S.admin.temporada = false; await iniciarTemporada(T); if (abrir) { await carregar(); await abrirMes(T + '-01'); } }, 'Temporada ' + T + ' iniciada' + (abrir ? ' e Janeiro aberto com os confrontos.' : ': pontos de partida lançados.')); },
  reabrirPedir: (el) => { S.admin.reabrir = el.dataset.v; render(); },
  reabrirCancelar: () => { S.admin.reabrir = null; render(); },
  reabrir: (el) => comTrava('Reabrindo…', async () => { S.admin.reabrir = null; await reabrirMes(el.dataset.v); }, 'Mês reaberto: corrija o placar e encerre de novo.'),
  finNaoVou: () => { S.finConfirma = true; render(); },
  tempNao: () => { S.tempConfirma = true; render(); },
  tempTermo: () => { const T = anoRanking() + 1; pedirAceite(T, () => { toast('Aceite registrado. Você está no ranking ' + T + '!'); render(); }); },
  // prévia da festa dos campeões (só no seu aparelho, nada salvo): usa quem está na final como se fosse campeão
  // prévia do dino de quem perde (nada salvo): 1, 2 e 4 derrotas seguidas
  dinoMais: () => { S.dinoTeste = Math.min((S.dinoTeste || 1) + 1, 8); render(); },
  dinoGanhou: () => { S.dinoTeste = 1; toast('Ganhou! O dino voltou ao tamanho normal (na próxima derrota começa do 1).'); render(); },
  dinoSair: () => { S.dinoTeste = 0; render(); },
  testarDino: () => { S.dinoTeste = 1; location.hash = '#/'; render(); },
  testarDinoJanela: () => janela('Dino', `<b class="cond" style="font-size:22px">O dino de quem perde</b>${[1, 2, 4].map((n) => `<div style="text-align:left;margin-top:8px"><small style="font-size:12px;font-weight:800;letter-spacing:1px">${n === 1 ? '1 DERROTA' : n + ' DERROTAS SEGUIDAS'}</small>${dino(n)}</div>`).join('')}<span class="dica" style="color:rgba(255,255,255,.75)">Quando a pessoa ganha, ele volta pro tamanho da 1ª derrota.</span><button class="btn btn-bola" type="button">Fechar</button>`),
  testarCampeoes: () => {
    const ano = anoFinals(), gs = ['A', 'B', 'C'].map((g) => { const { final } = dadosFinals(ano, g); const id = final ? (final.sets ? vencedor(final) : final.jogador_a) : null; return id && porId(id) ? { g, ano, j: porId(id) } : null; }).filter(Boolean);
    if (!gs.length) { toast('Ainda não tem final montada pra mostrar.'); return; }
    S.camTeste = gs; location.hash = '#/'; S.slide = 0;
    setTimeout(() => { fogosCampeoes(); janela('Campeões ' + ano, `<span class="cj-taca" aria-hidden="true" style="position:static">${TROFEU(44)}</span><small>CAMPEÕES DO FINALS ${ano}</small>${fotosCampeoes({ ano, grupos: gs, geral: listaGeral()[0] || null })}<button class="btn btn-bola" type="button">Parabéns, campeões! 👏</button>`, 'fogos'); toast('Prévia: os nomes são só exemplo. O carrossel mostra os campeões até você fechar o app.'); }, 500);
  },
  testarVamos: () => { tocarVamos(); fogos(''); toast('VAMOS!!!! (teste: nada foi salvo)'); },
  testarAceite: () => pedirAceite(anoRanking() + 1, () => {}, true),
  torEditar: (el) => { S.torEditar = el.dataset.v === '1'; render(); },
  torAba: (el) => { S.torAba = el.dataset.v; render(); },
  torSel: (el) => { TORNEIO = el.dataset.v; S.admin.torVer = false; S.admin.torNovo = false; render(); },
  torNovoAbrir: (el) => { S.admin.torNovo = el.dataset.v !== '0'; render(); },
  torPublicar: (el) => comTrava('', () => salvarTorneio({ publicado: el.dataset.v === '1' }), el.dataset.v === '1' ? 'Torneio publicado: já aparece em Torneios pra todo mundo.' : 'Torneio tirado do ar: só a coordenação vê.'),
  torAvancar: (el) => {
    const c = el.dataset.v, D = dadosTorneio(TORNEIO, c), sem = D.js.filter((g) => g.fase === D.fase && !g.sets).length;
    if (D.fase === 'grupos' && sem && el.dataset.ok !== '1') { el.dataset.ok = '1'; el.textContent = 'Faltam ' + sem + ' placar(es). Toque de novo pra fechar assim mesmo'; el.style.background = 'var(--verm)'; return; }
    comTrava('Montando a próxima fase…', async () => { await avancarTorneio(c); }, D.fase === 'final' ? 'Categoria ' + c + ' encerrada. Parabéns aos campeões!' : 'Próxima fase montada. Já aparece pra todo mundo.');
  },
  torZerar: (el) => {
    if (el.dataset.ok !== '1') { el.dataset.ok = '1'; el.textContent = 'Toque de novo pra apagar TODOS os jogos e placares da categoria ' + el.dataset.v; el.style.background = '#FDECEC'; return; }
    const c = el.dataset.v, cfg = torneioCfg(), g = { ...(cfg.grupos || {}) }, f = { ...(cfg.fases || {}) }; delete g[c]; delete f[c];
    comTrava('', async () => { const r = await sb.from('torneio_jogos').delete().eq('torneio', TORNEIO).eq('classe', c); if (r.error) throw r.error; await salvarTorneio({ grupos: g, fases: f }); }, 'Jogos da categoria ' + c + ' apagados. Dá pra sortear de novo.');
  },
  torPaguei: () => comTrava('', async () => { const r = await sb.rpc('informar_pagamento_torneio', { p_torneio: TORNEIO }); if (r.error) throw r.error; }, 'Valeu! A coordenação vai conferir e confirmar.'),
  torDesistir: () => comTrava('', async () => { const r = await sb.rpc('cancelar_inscricao_torneio', { p_torneio: TORNEIO }); if (r.error) throw r.error; }, 'Inscrição cancelada.'),
  torAbrir: (el) => comTrava('', () => salvarTorneio({ inscricoes: el.dataset.v === '1' }), el.dataset.v === '1' ? 'Inscrições abertas: já aparece pra todo mundo.' : 'Inscrições fechadas.'),
  torVer: () => { S.admin.torVer = !S.admin.torVer; render(); },
  torCabeca: (el) => { const x = inscricoes().find((y) => y.jogador === el.dataset.j); if (!x) return; comTrava('', async () => { const r = await sb.from('torneio_inscricao').update({ cabeca: !x.cabeca }).eq('torneio', TORNEIO).eq('jogador', x.jogador); if (r.error) throw r.error; }, x.cabeca ? 'Tirado dos cabeças de chave.' : 'Marcado como cabeça de chave ⭐'); },
  torPago: (el) => comTrava('', async () => { const pago = el.dataset.v === 'pago'; const r = await sb.from('torneio_inscricao').update({ status: pago ? 'pago' : 'pendente', pago_em: pago ? new Date().toISOString() : null }).eq('torneio', TORNEIO).eq('jogador', el.dataset.j); if (r.error) throw r.error; }, el.dataset.v === 'pago' ? 'Pagamento confirmado.' : 'Pagamento desfeito.'),
  torTirar: (el) => comTrava('', async () => { const r = await sb.from('torneio_inscricao').delete().eq('torneio', TORNEIO).eq('jogador', el.dataset.j); if (r.error) throw r.error; }, 'Tirado do torneio.'),
  torSortear: (el) => comTrava('Sorteando…', async () => {
    const c = el.dataset.v, xs = inscricoes().filter((x) => x.classe === c);
    if ((torneioCfg().fases || {})[c]) throw new Error('Os grupos já foram montados. Pra sortear de novo, apague os jogos da categoria.');
    const duplas = sortearDuplas(xs.map((x) => x.jogador), new Set(xs.filter((x) => x.cabeca).map((x) => x.jogador)));
    await salvarTorneio({ duplas: { ...(torneioCfg().duplas || {}), [c]: duplas } });
  }, 'Duplas sorteadas! Já aparecem na tela do torneio.'),
  // lista pra gráfica: nome, modelo e tamanho, em ordem de modelo/tamanho, com o total de cada no fim
  torGrafica: () => {
    const cfg = torneioCfg(), cel = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"', ordT = { P: 1, M: 2, G: 3, GG: 4 }, ordM = { masculina: 1, babylook: 2, outro: 3 };
    const ordX = { Masculina: 1, 'Feminina baby look': 2, Outro: 3 };
    const xs = inscricoes().flatMap((x) => { const nome = (porId(x.jogador) || {}).nome || '?', pago = x.status === 'pago' ? 'Sim' : 'Não';
      return [{ nome, modelo: CAMISETA[x.camiseta], tam: x.camiseta === 'outro' ? x.outro : x.tamanho, k: ordM[x.camiseta] * 10 + (ordT[x.tamanho] || 9), pago, qtd: 1, obs: '' }]
        .concat(extrasDe(x).map((y) => ({ nome, modelo: y.modelo, tam: y.tam, k: ordX[y.modelo] * 10 + (ordT[y.tam] || 9), pago, qtd: y.n, obs: 'a mais' }))); })
      .sort((a, b) => a.k - b.k || a.nome.localeCompare(b.nome));
    const tot = {}; xs.forEach((x) => { const k = x.modelo + ' ' + x.tam; tot[k] = (tot[k] || 0) + x.qtd; });
    const linhas = [[cfg.nome + ' — camisetas'], [], ['Nome', 'Modelo', 'Tamanho', 'Quantidade', 'Obs.', 'Pago']].concat(xs.map((x) => [x.nome, x.modelo, x.tam, x.qtd, x.obs, x.pago]))
      .concat([[], ['Totais'], ['Modelo e tamanho', 'Quantidade']], Object.entries(tot).map(([k, n]) => [k, n]), [['Total de camisetas', xs.reduce((s, x) => s + x.qtd, 0)]]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + linhas.map((l) => l.map(cel).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'camisetas-' + ascii(cfg.nome).replace(/\s+/g, '-').toLowerCase() + '-' + hojeISO() + '.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  torPlanilha: () => {
    const cfg = torneioCfg(), cel = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"', sit = { pago: 'Pago', informado: 'Avisou que pagou', pendente: 'Pendente' };
    const linhas = [['Nome', 'Classe', 'Cabeça de chave', 'Camiseta', 'Tamanho', 'Camisetas a mais', 'Valor', 'Celular', 'Pagamento']].concat(inscricoes().map((x) => { const j = porId(x.jogador) || {}; return [j.nome, x.classe, x.cabeca ? 'Sim' : '', CAMISETA[x.camiseta], x.camiseta === 'outro' ? x.outro : x.tamanho, extrasTxt(x), cfg.valor ? valorInscricao(cfg, x).toFixed(2).replace('.', ',') : '', j.celular || '', sit[x.status]]; }));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + linhas.map((l) => l.map(cel).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = ascii(cfg.nome).replace(/\s+/g, '-').toLowerCase() + '-' + hojeISO() + '.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  tempVoltar: () => { S.tempConfirma = false; render(); },
  tempResp: (el) => responderTemporada(el.dataset.v === 'sim'),
  tempMarca: (el) => { const T = anoRanking() + 1, id = el.dataset.id, v = el.dataset.v, j = porId(id) || {};
    comTrava('', async () => {
      const r = v === 'limpa' ? await sb.from('temporada_resposta').delete().eq('ano', T).eq('jogador', id)
        : await sb.from('temporada_resposta').upsert({ ano: T, jogador: id, vai: v === 'sim', respondido_em: new Date().toISOString(), marcado_por_admin: true });
      if (r.error) throw r.error;
      if (v !== 'limpa') { const r2 = await sb.from('jogadores').update({ standby: v !== 'sim' }).eq('id', id); if (r2.error) throw r2.error; }
    }, v === 'limpa' ? 'Resposta apagada.' : j.nome + (v === 'sim' ? ' vai continuar em ' + T + '.' : ' não vai continuar em ' + T + ' (standby).')); },
  finVoltar: () => { S.finConfirma = false; render(); },
  finResp: (el) => { const vai = el.dataset.v === 'sim'; S.finConfirma = false; comTrava('Salvando…', async () => { const r = await sb.rpc('responder_finals', { p_ano: anoRanking(), p_vai: vai }); if (r.error) throw r.error; }, vai ? 'Presença no Finals confirmada!' : 'Pronto: sua vaga passou pro próximo do ranking.'); },
  finSortear: (el) => { try { S.admin.sorteio[el.dataset.v] = M.sortearChaves(idsFinals(el.dataset.v)); render(); } catch (e) { toast(e.message); } },
  finMontar: (el) => comTrava('Montando…', () => finMontar(el.dataset.v), 'Finals montado: chaves e jogos criados.'),
  finSemi: (el) => comTrava('', () => finAvancar(el.dataset.v, 'semi'), 'Semifinais geradas.'),
  finFinal: (el) => comTrava('', () => finAvancar(el.dataset.v, 'final'), 'Final gerada.'),
  finPedir: (el) => { S.admin.finConf = el.dataset.v; render(); },
  finCancelar: () => { S.admin.finConf = null; render(); },
  finEncerrar: (el) => comTrava('Lançando bônus…', async () => { S.admin.finConf = null; await finEncerrar(el.dataset.v); }, 'Finals encerrado e bônus no ranking.'),
  finApagar: (el) => comTrava('', () => finApagar(el.dataset.v), 'Finals apagado.'),
  resetSenha: (el) => comTrava('', async () => { const r = await sb.rpc('admin_resetar_senha', { p_jogador: el.dataset.id }); if (r.error) throw r.error; }, 'Senha voltou para ' + SENHA_INICIAL + '.'),
  // volta com os pontos que tinha, no fim da fila; a coordenação ajusta a posição se precisar (regra 8.2)
  reativar: (el) => comTrava('', async () => {
    const r = await sb.from('jogadores').update({ ativo: true, standby: false, posicao: listaGeral().length + 1 }).eq('id', el.dataset.id); if (r.error) throw r.error;
  }, 'Jogador de volta ao ranking.'),
  standbyAdm: (el) => comTrava('', async () => {
    const j = porId(el.dataset.id), liga = el.dataset.v === '1'; if (!j) return;
    const wo = await mudarStandby(j, liga); toast(msgStandby(j.nome, liga, wo));
  }, ''),
  // apaga o placar (o jogo volta a ficar pendente); pede um segundo toque pra confirmar
  cancelarPlacar: (el) => {
    if (el.dataset.ok !== '1') { el.dataset.ok = '1'; el.textContent = 'Toque de novo para apagar o placar'; el.style.background = '#FDECEC'; return; }
    const fin = el.dataset.tabela === 'finals_jogos', tor = el.dataset.tabela === 'torneio_jogos';
    comTrava('', async () => {
      const r = await sb.from(el.dataset.tabela).update(fin || tor ? { sets: null } : { sets: null, wo_de: null }).eq('id', el.dataset.id); if (r.error) throw r.error;
      location.hash = tor ? '#/torneio/' + TORNEIO : fin ? '#/finals' : '#/';
    }, 'Placar cancelado. O jogo voltou a ficar pendente.');
  },
  apagarAviso: (el) => comTrava('', async () => { const r = await sb.from('avisos').delete().eq('id', el.dataset.id); if (r.error) throw r.error; }, 'Aviso apagado.'),
  // quem já jogou e pediu pra voltar não é apagado: só volta a ficar fora
  recusar: (el) => comTrava('', async () => { const j = porId(el.dataset.id) || {}; const r = voltando(j) ? await sb.from('jogadores').update({ pendente: false }).eq('id', j.id) : await sb.from('jogadores').delete().eq('id', el.dataset.id); if (r.error) throw r.error; }, 'Pedido recusado.'),
  pedirVolta: () => comTrava('', async () => { const r = await sb.rpc('pedir_volta'); if (r.error) throw r.error; }, ''),
  atualizar: () => comTrava('', async () => {}, ''),
  verTour: () => abrirTour(),
  desafioLista: () => comTrava('Guardando a lista…', async () => {
    const ano = anoDesafio();
    await carregarDesafio(ano);
    const ids = completaram(ano, S.desafio.jogos).map((j) => j.id);
    await backup('antes de guardar a lista do Desafio ' + ano);
    const r = await sb.rpc('guardar_lista_desafio', { p_ano: ano, p_ids: ids }); if (r.error) throw r.error;
    await carregarDesafio(ano);
  }, 'Lista oficial guardada.'),
  desafioPlanilha: () => {
    const ano = anoDesafio(), l = (S.desafio && S.desafio.numeros || []).filter((x) => x.completou).sort((a, b) => a.numero - b.numero);
    const cel = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const linhas = [['Número da sorte', 'Nome', 'Grupo', 'Celular']].concat(l.map((x) => { const j = porId(x.jogador) || {}; return [n3(x.numero), j.nome || '', j.grupo || '', j.celular || '']; }));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + linhas.map((r) => r.map(cel).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'desafio-' + ano + '-lista-oficial.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  desafioSortear: () => comTrava('Sorteando…', async () => {
    const ano = anoDesafio(), qtd = Number((S.config['desafio_' + ano] || {}).qtd) || 10;
    if (S.config['desafio_' + ano + '_sorteio']) throw new Error('O sorteio já foi feito.');
    await carregarDesafio(ano);
    const l = S.desafio.numeros.filter((x) => x.completou);
    if (!l.length) throw new Error('Guarde a lista oficial antes.');
    // embaralha com números aleatórios do próprio aparelho (crypto) e pega os primeiros
    const rnd = new Uint32Array(l.length); crypto.getRandomValues(rnd);
    const ganhadores = l.map((x, i) => ({ ...x, k: rnd[i] })).sort((a, b) => a.k - b.k).slice(0, qtd).sort((a, b) => a.numero - b.numero);
    await backup('antes do sorteio do Desafio ' + ano);
    const r = await sb.from('config').insert({ chave: 'desafio_' + ano + '_sorteio', valor: { numeros: ganhadores.map((x) => x.numero), nomes: Object.fromEntries(ganhadores.map((x) => [x.numero, (porId(x.jogador) || {}).nome || ''])), em: new Date().toISOString(), entre: l.length } });
    if (r.error) throw r.error;
  }, 'Sorteio feito! O resultado já aparece no Desafio.'),
  progAno: (el) => { const a = Number(el.dataset.v); S.admin.prog = { ano: a, itens: progDoAno(a).map((x) => ({ ...x })) }; render(); },
  progMais: () => { S.admin.prog.itens.push({ ini: '', fim: '', titulo: '' }); render(); const c = document.querySelectorAll('[data-campo="titulo"]'); if (c.length) c[c.length - 1].focus(); },
  progTirar: (el) => { S.admin.prog.itens.splice(Number(el.dataset.v), 1); render(); },
  progCopiar: () => { const pr = S.admin.prog, mais1 = (d) => (d ? String(Number(d.slice(0, 4)) + 1) + d.slice(4) : '');
    pr.itens = progDoAno(pr.ano - 1).map((x) => ({ ...x, ini: mais1(x.ini), fim: mais1(x.fim), titulo: String(x.titulo).replace(String(pr.ano - 1), String(pr.ano)) })); render(); toast('Copiado. Ajuste as datas e os nomes e toque em Salvar.'); },
  regEditar: () => { const r = regAtual(); S.admin.reg = { texto: r.texto, sub: r.sub || REG_SUB }; render(); },
  regCancelar: () => { S.admin.reg = null; render(); },
  regSalvar: () => comTrava('Salvando…', async () => {
    const texto = (document.querySelector('[name=regTexto]') || {}).value || '', sub = ((document.querySelector('[name=regSub]') || {}).value || '').trim();
    if (texto.trim().length < 50) throw new Error('O texto do regulamento ficou muito curto. Confira antes de salvar.');
    const valor = { texto: texto.replace(/\r\n/g, '\n').trim(), sub: sub || REG_SUB, em: new Date().toISOString(), por: S.eu.nome };
    let r = await sb.from('config').delete().eq('chave', 'regulamento'); if (r.error) throw r.error;
    r = await sb.from('config').insert({ chave: 'regulamento', valor }); if (r.error) throw r.error;
    S.admin.reg = null;
  }, 'Regulamento salvo.'),
  progSalvar: () => comTrava('', async () => {
    const pr = S.admin.prog;
    const itens = pr.itens.map((x) => (x.sem ? { ini: '', fim: '', titulo: String(x.titulo || '').trim(), sem: true, obs: String(x.obs || '').trim() } : { ini: x.ini, fim: x.fim && x.fim > x.ini ? x.fim : x.ini, titulo: String(x.titulo || '').trim() })).filter((x) => x.ini || x.titulo);
    const ruim = itens.find((x) => !x.titulo || (!x.sem && (!x.ini || x.ini.slice(0, 4) !== String(pr.ano))));
    if (ruim) throw new Error(ruim.titulo ? `Confira a data de "${ruim.titulo}" (tem que ser de ${pr.ano}).` : 'Tem evento sem nome.');
    let r = await sb.from('config').delete().eq('chave', 'programacao_' + pr.ano); if (r.error) throw r.error;
    r = await sb.from('config').insert({ chave: 'programacao_' + pr.ano, valor: itens }); if (r.error) throw r.error;
    S.admin.prog = null;
  }, 'Programação salva.'),
  compVer: async (el) => { const w = window.open('', '_blank'); const r = await sb.storage.from('comprovantes').createSignedUrl(el.dataset.arq, 600); if (r.error) { if (w) w.close(); return toast('Erro: ' + r.error.message); } if (w) w.location = r.data.signedUrl; else location.href = r.data.signedUrl; },
  copiarPix: async (el) => {
    const t = el.dataset.cc;
    try { await navigator.clipboard.writeText(t); toast(el.dataset.ok || 'Pix copia e cola copiado. Cole no app do seu banco.'); }
    catch (e) { const x = document.createElement('textarea'); x.value = t; x.setAttribute('readonly', ''); x.style.position = 'fixed'; x.style.opacity = '0'; document.body.appendChild(x); x.select(); try { document.execCommand('copy'); toast('Pix copia e cola copiado.'); } catch (e2) { toast('Não consegui copiar. Use o QR Code.'); } x.remove(); }
  },
  jaPaguei: (el) => comTrava('', async () => { const r = await sb.rpc('informar_pagamento', { p_cobranca: el.dataset.id }); if (r.error) throw r.error; }, 'Valeu! A coordenação vai conferir e confirmar.'),
  inscrever: (el) => comTrava('', async () => { const r = await sb.rpc('inscrever_cobranca', { p_cobranca: el.dataset.id }); if (r.error) throw r.error; }, 'Inscrição feita. O Pix já está aqui embaixo.'),
  cobVer: (el) => { S.admin.cobVer = S.admin.cobVer === el.dataset.id ? null : el.dataset.id; render(); },
  cobPlanilha: (el) => { const c = (S.cobrancas || []).find((x) => x.id === el.dataset.id); if (c) baixarPlanilha(c); },
  cobConfirmar: (el) => comTrava('', () => marcarPagamento(el.dataset.c, el.dataset.j, 'pago'), 'Pagamento confirmado.'),
  cobCortesia: (el) => comTrava('', () => marcarPagamento(el.dataset.c, el.dataset.j, 'cortesia'), 'Cortesia marcada.'),
  cobDesfazer: (el) => comTrava('', () => marcarPagamento(el.dataset.c, el.dataset.j, 'pendente'), 'Voltou pra pendente.'),
  cobTirar: (el) => comTrava('', async () => { const r = await sb.from('pagamentos').delete().eq('cobranca', el.dataset.c).eq('jogador', el.dataset.j); if (r.error) throw r.error; }, 'Tirado da lista.'),
  cobAbrir: (el) => comTrava('', async () => { const c = (S.cobrancas || []).find((x) => x.id === el.dataset.id); const r = await sb.from('cobrancas').update({ aberta: !c.aberta }).eq('id', c.id); if (r.error) throw r.error; }, ''),
  cobPedirApagar: (el) => { S.admin.cobApagar = el.dataset.id; render(); },
  cobCancelar: () => { S.admin.cobApagar = null; render(); },
  cobApagar: (el) => comTrava('', async () => { S.admin.cobApagar = null; const r = await sb.from('cobrancas').delete().eq('id', el.dataset.id); if (r.error) throw r.error; }, 'Cobrança apagada.'),
  patroPedir: (el) => { S.admin.patroApagar = el.dataset.id; render(); },
  patroCancelar: () => { S.admin.patroApagar = null; render(); },
  patroApagar: (el) => comTrava('', async () => {
    S.admin.patroApagar = null;
    const p = S.patros.find((x) => x.id === el.dataset.id); if (!p) return;
    const r = await sb.from('patrocinadores').delete().eq('id', p.id); if (r.error) throw r.error;
    const i = (p.logo_url || '').indexOf(PASTA_PATRO);
    if (i >= 0) await sb.storage.from('patrocinadores').remove([decodeURIComponent(p.logo_url.slice(i + PASTA_PATRO.length))]);
  }, 'Patrocinador removido.'),
  patroMover: (el) => comTrava('', async () => {
    const ps = S.patros.slice(), i = ps.findIndex((x) => x.id === el.dataset.id), j = i + Number(el.dataset.v);
    if (i < 0 || j < 0 || j >= ps.length) return;
    [ps[i], ps[j]] = [ps[j], ps[i]];
    const rs = await Promise.all(ps.map((p, k) => sb.from('patrocinadores').update({ ordem: k + 1 }).eq('id', p.id)));
    const e = rs.find((r) => r.error); if (e) throw e.error;
  }, ''),
  fecharLembrete: () => { try { localStorage.setItem('lembrete-senha', String(Date.now())); } catch (e) { /* ok */ } render(); },
  removerFoto: () => comTrava('', async () => { const r = await sb.from('jogadores').update({ foto_url: null }).eq('id', S.eu.id); if (r.error) throw r.error; }, 'Foto removida.'),
  desfazerTempPedir: () => { S.admin.desfazerTemp = true; render(); },
  desfazerTempCancelar: () => { S.admin.desfazerTemp = false; render(); },
  desfazerTemp: (el) => comTrava('Desfazendo o início…', async () => { S.admin.desfazerTemp = false; await desfazerTemporada(Number(el.dataset.v)); }, 'Início da temporada desfeito: tudo voltou como no fim do ano.'),
  desfazerMesPedir: () => { S.admin.desfazerMes = true; render(); },
  desfazerMesCancelar: () => { S.admin.desfazerMes = false; render(); },
  desfazerMes: (el) => comTrava('Desfazendo…', async () => {
    S.admin.desfazerMes = false;
    const id = el.dataset.v, js = await jogosDoMes(id, true);
    if (js.some((g) => g.sets || g.wo_de)) throw new Error('Esse mês já tem placar: use "Encerrar" ou fale com o suporte.');
    await backup('antes de desfazer a abertura de ' + nomeMes(id));
    let r = await sb.from('jogos').delete().eq('mes', id); if (r.error) throw r.error;
    r = await sb.from('meses').delete().eq('id', id); if (r.error) throw r.error;
    S.jogosPorMes = {}; S.mesVer = null;
  }, 'Abertura desfeita: o mês saiu e os confrontos foram apagados.'),
  verMeses: (el) => { S.verMeses = el.dataset.v === '1'; if (location.hash !== '#/jogos') location.hash = '#/jogos'; else render(); },
  reiVitimas: (el) => { S.reiAberto = S.reiAberto === el.dataset.id ? null : el.dataset.id; render(); },
  resumoMes: (el) => { const i = Number(el.dataset.v); if (S.meses[i]) { S.mesResumo = i; render(); } },
  previaMeses: (el) => { S.verPrevia = el.dataset.v === '1'; if (!S.verPrevia && S.meses[0]) S.mesVer = S.meses[0].id; render(); },
  mesVer: (el) => { const m = S.meses[Number(el.dataset.v)]; if (m) { S.mesVer = m.id; render(); } },
  alterna: (el) => {
    const liga = el.getAttribute('aria-checked') !== 'true'; el.setAttribute('aria-checked', liga);
    // standby salva na hora (antes dependia do "Salvar" e muita gente ia esquecer)
    if (el.dataset.v === 'standby' && S.eu) comTrava('', async () => { const wo = await mudarStandby(S.eu, liga); toast(msgStandby('', liga, wo)); }, '');
  },
  sair: async () => { try { localStorage.removeItem(CACHE); } catch (e) { /* ok */ } await sb.auth.signOut(); location.hash = ''; location.reload(); },
  pedirRodar: () => { S.admin.confirmar = true; render(); },
  cancelarRodar: () => { S.admin.confirmar = false; render(); },
  rodar: () => { const abrir = !!(document.getElementById('abrirProx') || {}).checked && !(S.mesAtual && /-(10|11|12)$/.test(S.mesAtual.id)); comTrava('Encerrando o mês…', async () => { S.admin.confirmar = false; await rodarMes(abrir); }, abrir ? 'Mês encerrado e próximo aberto.' : 'Mês encerrado.'); },
  abrirMes: () => comTrava('Abrindo…', () => abrirMes(document.getElementById('novoMes').value), 'Mês aberto com os confrontos.'),
  atualizarApp: (el) => { el.disabled = true; el.querySelector('small').textContent = 'Atualizando'; location.reload(); },
  desfazerWoF: (el) => comTrava('', async () => { const r = await sb.from('finals_jogos').update({ sets: null, wo_de: null, wo_motivo: null, wo_obs: null }).eq('id', el.dataset.id); if (r.error) throw r.error; location.hash = '#/finals'; }, 'WO desfeito. O jogo voltou a ficar pendente.'),
  desfazerWo: (el) => comTrava('', async () => { const r = await sb.from('jogos').update({ wo_de: null }).eq('id', el.dataset.id); if (r.error) throw r.error; location.hash = '#/'; }, 'WO desfeito.'),
  woResp: (el) => comTrava('', async () => { const r = await sb.from('jogos').update({ wo_status: el.dataset.v }).eq('id', el.dataset.id); if (r.error) throw r.error; location.hash = '#/'; },
    el.dataset.v === 'anulado' ? 'WO contestado: 0 pontos pros dois.' : 'WO aceito.'),
  ajudaCamp: (el) => { const [a, g] = el.dataset.v.split('|'), u = zap(S.config.fale_conosco || '5519997781210', g === 'ranking' ? `Oi! Sei quem foi o campeão do ranking ${a}: ` : `Oi! Sei quem foi o campeão do Finals ${a} do Grupo ${g}: `); if (u) abrirZap(u); },
  editarJog: (el) => abrirOpcoesJogador(el.dataset.id, 'editar'),
  hallAno: (el) => { const sec = document.getElementById('hall-' + el.dataset.v); if (sec) sec.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    document.querySelectorAll('.hall-chip').forEach((b) => b.classList.toggle('on', b === el)); },
  convidarZap: (el) => enviarConvite(porId(el.dataset.id)),
  seqConvite: () => { const c = convidados(); S.seqConv = S.jogadores.filter((j) => j.joga && !j.so_torneio && !j.pendente && (!j.ativo || j.standby) && j.celular && !c[j.id]).sort((a, b) => a.nome.localeCompare(b.nome)).map((j) => j.id); render(); },
  seqProx: () => { if (S.seqConv && S.seqConv.length) enviarConvite(porId(S.seqConv[0])); },
  seqPular: () => { if (S.seqConv) S.seqConv.shift(); render(); },
  seqParar: () => { S.seqConv = null; render(); },
  avisarZap: (el) => { const j = porId(el.dataset.id); if (!j) return; const u = zap(j.celular, msgAprovado(j)); if (!u) { toast('Celular inválido no cadastro.'); return; } window.open(u, '_blank'); comTrava('', () => marcarAvisado(j.id), 'Marcado como avisado.'); },
  jaAvisei: (el) => comTrava('', () => marcarAvisado(el.dataset.id), 'Marcado como avisado.'),
  jaAviseiTodos: () => comTrava('', () => marcarAvisado(paraAvisar().map((j) => j.id)), 'Todos marcados como avisados.'),
  admin: (el) => comTrava('', async () => { const r = await sb.from('jogadores').update({ admin: el.getAttribute('aria-checked') !== 'true' }).eq('id', el.dataset.id); if (r.error) throw r.error; }, 'Admin atualizado.')
};
async function comTrava(espera, fn, ok) {
  if (espera) toast(espera);
  try { await fn(); await carregar(); render(); if (ok) toast(typeof ok === 'function' ? ok() : ok); } catch (e) { console.error(e); toast('Erro: ' + (e.message || e)); }
}

const FORMS = {
  campSalvar: (f) => comTrava('', async () => {
    const a = f.dataset.ano, limpa = (v) => String(v || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    const todos = { ...(S.config.campeoes_edit || {}) }, novo = { ...(todos[a] || {}) };
    ['A', 'B', 'C', 'R'].forEach((k) => { if (f[k]) novo[k] = limpa(f[k].value); });
    todos[a] = novo;
    let r = await sb.from('config').delete().eq('chave', 'campeoes_edit'); if (r.error) throw r.error;
    r = await sb.from('config').insert({ chave: 'campeoes_edit', valor: todos }); if (r.error) throw r.error;
  }, 'Campeões salvos. Já aparecem nas Lendas do Portal.'),
  cobCortesia: (f) => comTrava('', async () => {
    const c = (S.cobrancas || []).find((x) => x.id === f.dataset.id); if (!c) throw new Error('Cobrança não encontrada.');
    const norm = (t) => ascii(t).toLowerCase().trim().replace(/\s+/g, ' '), alvo = norm(f.nome.value);
    const ls = linhasCobranca(c).map((x) => x.j), ach = ls.filter((j) => norm(j.nome) === alvo);
    const j = ach.length === 1 ? ach[0] : (() => { const p = ls.filter((x) => norm(x.nome).includes(alvo)); return p.length === 1 ? p[0] : null; })();
    if (!j) throw new Error(alvo ? 'Não achei um nome só com "' + f.nome.value.trim() + '". Escolha da lista.' : 'Escreva o nome.');
    await marcarPagamento(c.id, j.id, 'cortesia'); S.cortNome = j.nome;
  }, () => 'Cortesia marcada pra ' + (S.cortNome || '') + '.'),
  comprovante: (f) => comTrava('Lendo o comprovante… (na primeira vez pode levar uns segundos)', async () => {
    const c = (S.cobrancas || []).find((x) => x.id === f.dataset.id), arq = f.arquivo.files[0];
    if (!c || !S.eu) throw new Error('Cobrança não encontrada.');
    if (!arq) throw new Error('Escolha o print ou o PDF do comprovante.');
    if (arq.size > 15 * 1024 * 1024) throw new Error('Arquivo maior que 15 MB.');
    let lido = { valor: null, destOk: false, data: null, e2e: null }, texto = '';
    try { texto = await textoDoComprovante(arq); lido = lerComprovante(texto, c); } catch (e) { console.warn('comprovante', e); }
    const ext = (arq.type === 'application/pdf' || /\.pdf$/i.test(arq.name)) ? 'pdf' : ((arq.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg').replace(/[^a-z0-9]/g, '') || 'jpg');
    const caminho = `${S.eu.id}/${c.id}-${Date.now()}.${ext}`;
    const up = await sb.storage.from('comprovantes').upload(caminho, arq, { contentType: arq.type || (ext === 'pdf' ? 'application/pdf' : 'image/jpeg') }); if (up.error) throw up.error;
    const r = await sb.rpc('enviar_comprovante', { p_cobranca: c.id, p_arquivo: caminho, p_valor: lido.valor, p_destino_ok: lido.destOk, p_data: lido.data, p_e2e: lido.e2e, p_hash: await hashArquivo(arq) });
    if (r.error) { await sb.storage.from('comprovantes').remove([caminho]); throw r.error; }
    S.compResultado = r.data;
  }, () => (S.compResultado && S.compResultado.auto ? '✓ Comprovante conferido! Seu pagamento já está confirmado. Valeu!' : 'Comprovante recebido! A coordenação vai dar uma olhada, não precisa mandar no WhatsApp.')),
  jogoExtra: (f) => comTrava('Lançando…', async () => {
    const mes = S.mesAtual, a = f.a.value, b = f.b.value; if (!mes) throw new Error('Nenhum mês aberto.');
    if (!a) throw new Error('Escolha o jogador.'); if (a === b) throw new Error('Escolha dois jogadores diferentes.');
    const st = b && S.jogos.find((g) => !g.jogador_b && g.jogador_a === b), pos = (id) => listaGeral().findIndex((j) => j.id === id);
    let r;
    if (st) r = await sb.from('jogos').update({ jogador_b: a, traz_bola: a }).eq('id', st.id).is('jogador_b', null);
    else if (b) { const [x, y] = [a, b].sort((p, q) => pos(p) - pos(q)); r = await sb.from('jogos').insert({ mes: mes.id, jogador_a: x, jogador_b: y, traz_bola: y }); }
    else r = await sb.from('jogos').insert({ mes: mes.id, jogador_a: a, jogador_b: null });
    if (r.error) throw r.error;
  }, 'Jogo extra lançado.'),
  desafio: (f) => comTrava('Salvando…', async () => {
    const ano = anoDesafio(), atual = S.config['desafio_' + ano] || {}, arq = f.arquivo.files[0];
    let img = atual.img || null;
    if (arq) {
      const blob = await prepararImagem(arq, 1400, false), caminho = `desafio-${ano}-${Date.now()}.jpg`;
      const up = await sb.storage.from('avisos').upload(caminho, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
      img = sb.storage.from('avisos').getPublicUrl(caminho).data.publicUrl;
    }
    const qtd = Math.max(1, Math.min(99, Number(f.qtd.value) || 10));
    let r = await sb.from('config').delete().eq('chave', 'desafio_' + ano); if (r.error) throw r.error;
    r = await sb.from('config').insert({ chave: 'desafio_' + ano, valor: { qtd, img, titulo: f.titulo.value.trim() || null } }); if (r.error) throw r.error;
  }, 'Desafio salvo.'),
  torInscrever: async (f) => {
    const msg = document.getElementById('tor-msg'), cam = torneioCfg().camisetas !== false, t = f.querySelector('input[name=tam]:checked'), outro = cam ? f.outro.value.trim() : '';
    const classe = (f.querySelector('input[name=classe]:checked') || {}).value;
    if (!classe) { msg.className = 'erro'; msg.textContent = 'Escolha a categoria.'; return; }
    if (cam && !t && !outro) { msg.className = 'erro'; msg.textContent = 'Escolha o tamanho da camiseta.'; return; }
    const [camiseta, tamanho] = !cam ? [null, null] : outro ? ['outro', null] : t.value.split(':');
    const extras = {};
    f.querySelectorAll('input[name^="x-"]').forEach((i) => { const k = i.name.slice(2), v = i.value.trim(); if (!v) return; if (k === 'outro') extras.outro = v; else { const n = Math.floor(Number(v)); if (n > 0) extras[k] = Math.min(n, 10); } });
    const { error } = await sb.rpc('inscrever_torneio', { p_torneio: TORNEIO, p_classe: classe, p_camiseta: camiseta, p_tamanho: tamanho, p_outro: outro || null, p_extras: extras });
    if (error) { msg.className = 'erro'; msg.textContent = error.message; return; }
    S.torEditar = false; await carregar(); render(); toast(Number(torneioCfg().valor) ? 'Inscrição feita! Agora é só pagar e mandar o comprovante.' : 'Inscrição feita!');
  },
  torNovo: (f) => comTrava('', async () => {
    const nome = f.nome.value.trim(); if (nome.length < 3) throw new Error('Dê um nome ao torneio.');
    const id = (ascii(nome).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'torneio') + '-' + Date.now().toString(36).slice(-4);
    await salvarTorneio({ nome, criado_em: new Date().toISOString(), publicado: false }, id);
    TORNEIO = id; S.admin.torNovo = false; S.admin.torVer = false;
  }, 'Torneio criado como rascunho. Configure e toque em "Publicar torneio".'),
  torGrupos: (f) => comTrava('Montando os grupos…', () => montarGruposTorneio(f.dataset.v, Number(f.n.value)), 'Grupos e jogos montados! Já aparecem na tela do torneio.'),
  torConfig: (f) => comTrava('Salvando…', async () => {
    const classes = [...new Set(f.classes.value.split(',').map((x) => x.trim().replace(/\s+/g, ' ')).filter(Boolean))];
    if (!classes.length) throw new Error('Escreva pelo menos uma categoria.');
    if (classes.length > 8 || classes.some((c) => c.length > 20)) throw new Error('Até 8 categorias, cada uma com até 20 letras.');
    const cfg = torneioCfg(), travadas = Object.keys(cfg.fases || {}).filter((c) => !classes.includes(c));
    if (travadas.length) throw new Error('A categoria ' + travadas.join(', ') + ' já tem jogos: apague os jogos antes de tirar a categoria.');
    const v = String(f.valor.value).trim(), valor = v ? Number(v.replace(/\./g, '').replace(',', '.')) : null;
    if (v && !(valor > 0)) throw new Error('Valor inválido.');
    const vc = String(f.valorCam.value).trim(), valor_camiseta = vc ? Number(vc.replace(/\./g, '').replace(',', '.')) : null;
    if (vc && !(valor_camiseta > 0)) throw new Error('Valor da camiseta inválido.');
    const insc_ini = f.inscIni.value || '', insc_fim = f.inscFim.value || '';
    if (insc_ini && insc_fim && insc_fim < insc_ini) throw new Error('A data de fechar as inscrições é antes da de abrir.');
    let foto_url = cfg.foto_url || '';
    const arq = f.foto.files[0];
    if (arq) {
      if (!/^image\//.test(arq.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(arq.name)) throw new Error('Escolha uma imagem pra foto do torneio.');
      if (arq.size > 20 * 1024 * 1024) throw new Error('Imagem maior que 20 MB.');
      const blob = await prepararImagem(arq, 800, true), caminho = `torneio-${TORNEIO}-${Date.now()}.jpg`;
      const up = await sb.storage.from('avisos').upload(caminho, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
      foto_url = sb.storage.from('avisos').getPublicUrl(caminho).data.publicUrl;
    }
    await salvarTorneio({ nome: f.nome.value.trim() || cfg.nome, classes, valor, valor_camiseta, data: f.data.value.trim(), insc_ini, insc_fim, aberto: f.aberto.checked, camisetas: f.camisetas.checked, foto_url, pix_chave: f.pix.value.trim(), pix_nome: f.pixNome.value.trim(), zap: soDigitos(f.zap.value), zap_nome: f.zapNome.value.trim(), obs: f.obs.value.trim() });
  }, 'Torneio salvo.'),
  cobNova: (f) => comTrava('', async () => {
    const valor = Number(String(f.valor.value).replace(/\./g, '').replace(',', '.'));
    if (!(valor > 0)) throw new Error('Valor inválido.');
    const extra = f.pix.value.trim() || f.zapC.value.trim() ? { pix_chave: f.pix.value.trim() || null, pix_nome: f.pixNome.value.trim() || null, zap_comprovante: soDigitos(f.zapC.value) || null, zap_msg: f.zapM.value.trim() || null } : {};
    const r = await sb.from('cobrancas').insert({ titulo: f.titulo.value.trim(), valor, vence: f.vence.value || null, tipo: f.tipo.value, inicio: f.inicio.value || hojeISO(), aberta: true, ...extra });
    if (r.error) throw r.error;
  }, 'Cobrança criada.'),
  patroSalvar: (f) => comTrava(f.arquivo && f.arquivo.files[0] ? 'Enviando a imagem…' : '', async () => {
    const fone = f.fone.value.trim(), arq = f.arquivo && f.arquivo.files[0];
    if (fone && soDigitos(fone).length < 10) throw new Error('WhatsApp incompleto: coloque o DDD e o número.');
    const dados = { link: fone ? zap(fone, TEXTO_PATRO) : null };
    let novoCaminho = null;
    if (arq) {   // imagem nova: monta a faixa do carrossel igual ao cadastro
      if (!/^image\//.test(arq.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(arq.name)) throw new Error('Escolha uma imagem (foto ou arquivo de imagem).');
      if (arq.size > 20 * 1024 * 1024) throw new Error('Imagem maior que 20 MB.');
      const { blob, fundo } = await montarFaixa(arq);
      novoCaminho = `${Date.now()}-faixa.jpg`;
      const up = await sb.storage.from('patrocinadores').upload(novoCaminho, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
      dados.logo_url = sb.storage.from('patrocinadores').getPublicUrl(novoCaminho).data.publicUrl; dados.fundo = fundo;
    }
    const r = await sb.from('patrocinadores').update(dados).eq('id', f.dataset.id);
    if (r.error) { if (novoCaminho) await sb.storage.from('patrocinadores').remove([novoCaminho]); throw r.error; }
    await salvarDesconto(f.dataset.id, f.desconto ? f.desconto.value : '');
  }, 'Patrocinador salvo.'),
  patroNovo: (f) => comTrava('Enviando a imagem…', async () => {
    const arq = f.arquivo.files[0], nome = f.nome.value.trim(), fone = f.fone.value.trim();
    if (!arq) throw new Error('Escolha a imagem do anúncio.');
    if (!/^image\//.test(arq.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(arq.name)) throw new Error('Escolha uma imagem (foto ou arquivo de imagem).');
    if (arq.size > 20 * 1024 * 1024) throw new Error('Imagem maior que 20 MB.');
    if (fone && soDigitos(fone).length < 10) throw new Error('WhatsApp incompleto: coloque o DDD e o número.');
    const { blob, fundo } = await montarFaixa(arq);
    const caminho = `${Date.now()}-faixa.jpg`;
    const up = await sb.storage.from('patrocinadores').upload(caminho, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
    const logo = sb.storage.from('patrocinadores').getPublicUrl(caminho).data.publicUrl;
    const ordem = Math.max(0, ...S.patros.map((p) => p.ordem || 0)) + 1;
    const r = await sb.from('patrocinadores').insert({ nome, logo_url: logo, fundo, link: fone ? zap(fone, TEXTO_PATRO) : null, ordem }).select('id').single();
    if (r.error) { await sb.storage.from('patrocinadores').remove([caminho]); throw r.error; }
    // anuncia o novo patrocinador por 1 semana (selo no carrossel + aviso uma vez em cada celular)
    const ate = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
    await sb.from('config').delete().eq('chave', 'patro_novo');
    await sb.from('config').insert({ chave: 'patro_novo', valor: { id: r.data.id, ate } });
    if (f.desconto && f.desconto.value.trim()) await salvarDesconto(r.data.id, f.desconto.value);
  }, 'Patrocinador adicionado. Já aparece no carrossel.'),
  placar: async (f) => {
    const { sets, r, erro } = lerSets(f); const msg = document.getElementById('placar-msg');
    if (erro) {
      f.dataset.tentou = '1'; previaPlacar(f);
      // marca de vermelho as casas que faltam (1º e 2º set sempre; tie-break só quando ele está aberto)
      [0, 1, 2].forEach((i) => { const x = f['a' + i], y = f['b' + i]; if (x.disabled || (i === 2 && x.closest('.set').style.opacity === '.45')) return; [x, y].forEach((c) => { if (c.value === '') c.classList.add('faltou'); }); });
      const p1 = f.querySelector('.faltou'); if (p1) p1.focus();
      return;
    }
    const fin = f.dataset.tabela === 'finals_jogos', tor = f.dataset.tabela === 'torneio_jogos';
    const { error } = await sb.from(f.dataset.tabela).update(fin || tor ? { sets } : { sets, wo_de: null }).eq('id', f.dataset.id);
    if (error) { msg.className = 'erro'; msg.textContent = error.message; return; }
    const g = S.jogos.concat(S.fjogos, S.tjogos || []).find((x) => x.id === f.dataset.id) || {};
    const ven = tor ? (r.aVenceu ? g.dupla_a : g.dupla_b) || [] : [r.aVenceu ? g.jogador_a : g.jogador_b];
    await carregar();
    if (ven.includes(S.eu.id)) fogos();
    toast(tor ? 'Placar gravado. Os outros jogadores já veem no app.' : 'Placar gravado. O adversário já vê no app.');
    location.hash = tor ? '#/torneio/' + g.torneio : fin ? '#/finals' : '#/';
  },
  perfil: async (f) => {
    // sem o botão na tela (perfil do morador não tem standby): fica como está
    const sw = (k) => { const b = f.querySelector(`[data-v="${k}"]`); return b ? b.getAttribute('aria-checked') === 'true' : !!S.eu[k]; };
    if (sw('standby') !== !!S.eu.standby) { try { await mudarStandby(S.eu, sw('standby')); } catch (e) { const m = document.getElementById('perfil-msg'); m.className = 'erro'; m.textContent = e.message; return; } }
    const { error } = await sb.from('jogadores').update({ nome: f.nome.value.trim(), celular: f.celular.value.trim() || null, nascimento: f.nascimento.value || null }).eq('id', S.eu.id);
    const msg = document.getElementById('perfil-msg');
    if (error) { msg.className = 'erro'; msg.textContent = error.message; return; }
    await carregar(); render(); toast('Perfil salvo.');
  },
  addJogo: (f) => comTrava('', async () => {
    if (!f.a.value || !f.b.value || f.a.value === f.b.value) throw new Error('Escolha dois jogadores diferentes.');
    const novo = { mes: S.mesAtual.id, jogador_a: f.a.value, jogador_b: f.b.value, adicionado_admin: true };
    novo.traz_bola = trazBola(novo);
    const { error } = await sb.from('jogos').insert(novo);
    if (error) throw error;
  }, 'Jogo adicionado.'),
  fwo: async (f) => {
    const msg = document.getElementById('wo-msg'), g = S.fjogos.find((x) => x.id === f.dataset.id);
    const tipo = (f.querySelector('[name=tipo]:checked') || {}).value || '', obs = f.obs.value.trim();
    if (!g || !tipo) return;
    const [quem, motivo] = tipo.split('-');
    const outro = g.jogador_a === S.eu.id ? g.jogador_b : g.jogador_a;
    const de = quem === 'eu' ? S.eu.id : quem === 'ele' ? outro : quem === 'a' ? g.jogador_a : g.jogador_b;
    if (quem === 'ele' && !obs) { msg.className = 'erro'; msg.textContent = 'Explique o que aconteceu (dia, horário, se avisou).'; return; }
    const sets = de === g.jogador_a ? [[0, 6], [0, 6]] : [[6, 0], [6, 0]];
    const { error } = await sb.from('finals_jogos').update({ wo_de: de, wo_motivo: motivo, wo_obs: obs || null, sets }).eq('id', g.id);
    if (error) { msg.className = 'erro'; msg.textContent = /wo_de|column/i.test(error.message) ? 'O WO do Finals ainda não foi ligado no banco. Fale com a coordenação.' : error.message; return; }
    await carregar();
    toast('WO registrado. A chave já foi atualizada.');
    location.hash = '#/finals';
  },
  wo: async (f) => {
    const g = S.jogos.find((x) => x.id === f.dataset.id); const msg = document.getElementById('wo-msg');
    if (!g) return;
    const [quem, motivo] = f.tipo.value.split('-'), obs = f.obs.value.trim();
    const de = quem === 'eu' ? S.eu.id : quem === 'ele' ? (g.jogador_a === S.eu.id ? g.jogador_b : g.jogador_a) : quem === 'a' ? g.jogador_a : g.jogador_b;
    if (quem === 'ele' && !obs) { msg.className = 'erro'; msg.textContent = 'Explique o que aconteceu (regra 2.5).'; return; }
    // o banco confirma: WO próprio vale na hora; WO do adversário espera ele aceitar ou contestar
    const status = S.eu.admin || de === S.eu.id ? 'confirmado' : 'aguardando';
    const { error } = await sb.from('jogos').update({ wo_de: de, wo_motivo: motivo, wo_obs: obs || null, wo_status: status, wo_por: S.eu.id, sets: null }).eq('id', g.id);
    if (error) { msg.className = 'erro'; msg.textContent = error.message; return; }
    await carregar(); toast(status === 'aguardando' ? 'WO enviado. Seu adversário vai aceitar ou contestar.' : 'WO registrado.'); location.hash = '#/';
  },
  senha: async (f) => {
    const msg = document.getElementById('senha-msg');
    if (f.senha.value !== f.senha2.value) { msg.className = 'erro'; msg.textContent = 'As duas senhas não são iguais.'; return; }
    if (f.senha.value === SENHA_INICIAL) { msg.className = 'erro'; msg.textContent = 'Escolha uma senha diferente de ' + SENHA_INICIAL + '.'; return; }
    const { error } = await sb.auth.updateUser({ password: f.senha.value });
    if (error) { msg.className = 'erro'; msg.textContent = error.message; return; }
    await sb.from('jogadores').update({ senha_trocada: true }).eq('id', S.eu.id);
    S.recuperando = false;
    await carregar(); toast('Senha trocada.'); location.hash = '#/'; render();
    if (S.avisosDepoisDaSenha) { S.avisosDepoisDaSenha = false; avisosDeEntrada(); }
  },
  aprovar: (f) => comTrava('Aprovando…', () => aprovar(f), 'Jogador aprovado. Agora avise ele no zap (quadro verde).'),
  novoJogador: (f) => comTrava('Cadastrando…', () => cadastrarJogador(f), 'Jogador cadastrado. Ele entra com esse e-mail.'),
  aviso: (f) => comTrava('Publicando…', async () => {
    const arq = f.arquivo.files[0];
    const aviso = { tipo: f.tipo.value, titulo: f.titulo.value.trim(), texto: f.texto.value.trim() || null, na_faixa: f.faixa.checked, criado_por: S.uid };
    if (arq) {
      if (arq.size > 10 * 1024 * 1024) throw new Error('Arquivo maior que 10 MB.');
      const imagem = /^image\//.test(arq.type);
      const corpo = imagem ? await prepararImagem(arq, 1600, false) : arq;
      const caminho = `${Date.now()}-${imagem ? 'cartaz.jpg' : arq.name.replace(/[^\w.-]+/g, '_')}`;
      const up = await sb.storage.from('avisos').upload(caminho, corpo, { contentType: imagem ? 'image/jpeg' : arq.type || 'application/octet-stream' });
      if (up.error) throw up.error;
      const url = sb.storage.from('avisos').getPublicUrl(caminho).data.publicUrl;
      if (imagem) aviso.cartaz_url = url; else { aviso.arquivo_url = url; aviso.arquivo_nome = arq.name; }
    }
    const { error } = await sb.from('avisos').insert(aviso);
    if (error) throw error;
    f.reset();
  }, 'Aviso publicado.')
};

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-acao]');
  if (!el || el.tagName === 'SELECT' || !ACOES[el.dataset.acao]) return;
  ev.preventDefault();
  if (!sb && el.dataset.acao !== 'abertura') { toast('Só um instante, carregando…'); return; }
  ACOES[el.dataset.acao](el);
});
// foto que não carrega: no avatar some (fica a inicial); na foto grande vira a inicial grande
document.addEventListener('error', (ev) => {
  const im = ev.target;
  if (!im || im.tagName !== 'IMG') return;
  if (im.classList.contains('foto-av')) im.remove();
  else if (im.classList.contains('foto-zoom')) { const box = document.createElement('span'); box.innerHTML = avatar({ nome: (im.alt || '').replace(/^Foto de /, '') }, 220); im.replaceWith(box.firstElementChild); }
}, true);
document.addEventListener('click', (ev) => {
  const av = ev.target.closest && ev.target.closest('.avatar[data-ver]');
  if (av && !av.closest('label, a, button, .zoom')) abrirFoto(av.dataset.ver);
});
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' && ev.key !== ' ') return;
  const av = ev.target.closest && ev.target.closest('.avatar[data-ver][role="button"]');
  if (av) { ev.preventDefault(); abrirFoto(av.dataset.ver); }
});
document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.dataset && el.dataset.prog != null && S.admin.prog) { const x = S.admin.prog.itens[Number(el.dataset.prog)]; if (x) { if (el.type === 'checkbox') { x[el.dataset.campo] = el.checked; render(); } else x[el.dataset.campo] = el.value; } }
});
document.addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset && el.dataset.fin) { delete S.admin.sorteio[el.dataset.fin]; S.admin.fin[el.dataset.fin] = [...document.querySelectorAll(`[data-fin="${el.dataset.fin}"]:checked`)].map((x) => x.value); render(); return; }
  if (el.dataset && el.dataset.acao === 'grupo') comTrava('', async () => { const r = await sb.from('jogadores').update({ grupo: el.value }).eq('id', el.dataset.id); if (r.error) throw r.error; }, 'Grupo atualizado.');
});
// foto do perfil: corta quadrada, reduz pra 480px e envia pro Storage (pasta do próprio usuário)
async function prepararImagem(file, max, quadrada) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('Não consegui abrir essa imagem.')); i.src = url; });
    const W = img.naturalWidth, H = img.naturalHeight;
    const sw = quadrada ? Math.min(W, H) : W, sh = quadrada ? Math.min(W, H) : H;
    const k = Math.min(1, max / Math.max(sw, sh));
    const c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
  } finally { URL.revokeObjectURL(url); }
}
const prepararFoto = (file) => prepararImagem(file, 480, true);
async function trocarFoto(file) {
  if (!file) return;
  toast('Enviando foto…');
  try {
    const blob = await prepararFoto(file);
    const caminho = `${S.uid}/foto-${Date.now()}.jpg`;
    const up = await sb.storage.from('fotos').upload(caminho, blob, { contentType: 'image/jpeg' });
    if (up.error) throw up.error;
    const foto = sb.storage.from('fotos').getPublicUrl(caminho).data.publicUrl;
    const r = await sb.from('jogadores').update({ foto_url: foto }).eq('id', S.eu.id);
    if (r.error) throw r.error;
    await carregar(); render(); toast('Foto atualizada.');
  } catch (e) { console.error(e); toast('Erro na foto: ' + (e.message || e)); }
}
document.addEventListener('change', (ev) => { if (ev.target.matches && ev.target.matches('input[data-foto]')) trocarFoto(ev.target.files[0]); });
document.addEventListener('input', (ev) => { if (ev.target.matches('[data-busca]')) { S.busca[telaAtual()] = ev.target.value; aplicarBusca(); } });
document.addEventListener('input', (ev) => {
  const f = ev.target.closest('form[data-form="placar"]'); if (!f) return;
  ev.target.classList.remove('faltou');
  previaPlacar(f);
});
document.addEventListener('submit', async (ev) => {
  const f = ev.target.closest('form[data-form]'); if (!f) return;
  ev.preventDefault();
  const b = f.querySelector('[type=submit]'); if (b) b.disabled = true;
  try { await FORMS[f.dataset.form](f); } finally { if (b && b.isConnected) b.disabled = false; }
});

// ---------- efeitos ----------
function abertura(forcar) {
  try { if (!forcar && sessionStorage.getItem('abertura')) return; sessionStorage.setItem('abertura', '1'); } catch (e) { /* sem storage: mostra mesmo */ }
  let sem = 7; const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
  const el = document.createElement('div'); el.className = 'intro'; el.setAttribute('aria-hidden', 'true');
  const bolas = Array.from({ length: 26 }, (_, i) => ({ x: Math.round(rnd() * 92), y: Math.round(10 + rnd() * 80), dur: 1.1 + rnd() * 0.6, ini: i * 0.06 + rnd() * 0.3, t: Math.round(14 + rnd() * 18) }));
  el.innerHTML = bolas.map((b) => `<span class="intro-bola" style="left:${b.x}%;top:${b.y}%;animation-duration:${b.dur.toFixed(2)}s;animation-delay:${b.ini.toFixed(2)}s">${BOLA(b.t)}</span>`).join('')
    + `<div class="intro-logo"><img src="icones/logo.png" alt=""></div><div class="intro-txt"><b class="cond" style="font-size:13px;letter-spacing:4px;color:var(--bola)">PORTAL DO LAGO</b><div class="cond" style="font-size:30px;font-weight:800">Open de Tênis</div></div>`;
  document.body.appendChild(el);
  somQuique(el);
  setTimeout(() => el.classList.add('sai'), 2800);
  setTimeout(() => el.remove(), 3600);
}
// som de uma bolinha quicando, feito na hora (sem arquivo). O navegador só libera som depois de um toque:
// se ainda estiver bloqueado, toca no primeiro toque durante a abertura (ou ao tocar no logo pra rever).
function somQuique(intro) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  let ctx; try { ctx = new AC(); } catch (e) { return; }
  // uma bolinha só, quicando devagar junto com o logo: batida grave e abafada, cada quique mais fraco
  const ruido = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.03), ctx.sampleRate);
  const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
  const saida = ctx.createBiquadFilter(); saida.type = 'lowpass'; saida.frequency.value = 3200; saida.connect(ctx.destination);
  const pok = (t, vol) => {
    // corpo oco da bola, agudo o bastante pra sair no alto-falante do celular
    [[420, 300, 1, 0.12], [900, 700, 0.35, 0.04]].forEach(([f1, f2, k, dur]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * k, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(saida); o.start(t); o.stop(t + dur + 0.02);
    });
    const n = ctx.createBufferSource(), gn = ctx.createGain();          // toque do feltro na quadra
    n.buffer = ruido; gn.gain.value = vol * 0.5; n.connect(gn).connect(saida); n.start(t);
  };
  const tocar = () => {
    if (!intro.isConnected || intro.classList.contains('sai')) return ctx.close();
    const t0 = ctx.currentTime + 0.02;
    // 4 quiques lentos, nos mesmos tempos do logo (35%, 60%, 78% e 92% dos 2,4 s da animação)
    [[0.35, 0.5], [0.6, 0.34], [0.78, 0.22], [0.92, 0.12]].forEach(([p, v]) => pok(t0 + 2.4 * p, v));
    setTimeout(() => ctx.close(), 4000);
  };
  let foi = false; const uma = () => { if (!foi && ctx.state === 'running') { foi = true; tocar(); } };
  if (ctx.state === 'running') return uma();
  ctx.onstatechange = uma;
  const libera = () => { document.removeEventListener('pointerdown', libera, true); ctx.resume().catch(() => {}); };
  document.addEventListener('pointerdown', libera, true);
  ctx.resume().catch(() => {});
  setTimeout(() => { document.removeEventListener('pointerdown', libera, true); if (!foi && ctx.state !== 'closed') ctx.close(); }, 2800);
}
function fogos(texto) {
  const cores = ['#D8F145', '#FF6B6B', '#4FC3F7', '#FFD54F', '#B388FF'];
  const pos = [[20, 20], [78, 25], [50, 35], [28, 60], [72, 68]];
  const el = document.createElement('div'); el.className = 'fogos'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = pos.map(([x, y], i) => `<div class="b" style="left:${x}%;top:${y}%">${Array.from({ length: 12 }, (_, k) => `<span class="r" style="transform:rotate(${k * 30}deg)"><span class="p" style="background:${cores[i]};animation-delay:${i * 0.25}s"></span></span>`).join('')}</div>`).join('');
  const v = document.createElement('div'); v.className = 'vitoria'; v.setAttribute('role', 'status'); v.innerHTML = '<span>VITÓRIA!</span>';
  document.body.append(el); if (texto !== '') document.body.append(v);
  setTimeout(() => { el.remove(); v.remove(); }, 3500);
}

// ---------- fim de ano: campeões, Natal, Ano Novo e contagem pro próximo ranking ----------
// campeão de cada grupo do Finals, assim que a final do grupo tem placar (até começar o 1º mês da temporada nova)
function campeoesFinals() {
  const ano = anoFinals();
  if (S.camTeste) return S.camTeste;   // prévia do Admin (só neste aparelho, até fechar o app)
  if (!S.finals.some((f) => f.ano === ano) || S.meses.some((m) => m.id > ano + '-12')) return [];
  return ['A', 'B', 'C'].map((g) => { const { final } = dadosFinals(ano, g); const v = final && final.sets ? vencedor(final) : null; return v ? { g, ano, j: porId(v) } : null; }).filter((x) => x && x.j);
}
// campeões do ano: aparecem quando as 3 finais têm placar, até começar o 1º mês da temporada nova
function campeoes() {
  const ano = anoFinals(), grupos = campeoesFinals();
  if (grupos.length < 3) return null;
  return { ano, grupos, geral: listaGeral()[0] || null };
}
// fogos em sequência (3 rajadas), pra festa dos campeões
// (a janela já solta a 1ª rajada; aqui vêm mais duas)
function fogosCampeoes() { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; setTimeout(() => fogos(''), 1700); setTimeout(() => fogos(''), 3400); }
// janela dos campeões: as fotos grandes de cada campeão
function fotosCampeoes(c) {
  return `<div class="cj-fotos">${c.grupos.map((x) => `<div class="cj-f">${avatar(x.j, 76)}<small>GRUPO ${x.g}</small><b class="cond">${esc(x.j.nome.trim().split(/\s+/)[0])}</b></div>`).join('')}</div>
    ${c.geral ? `<div class="camp-l"><span>Ranking ${c.ano} · Dynamics</span><b>${esc(c.geral.nome)}</b></div>` : ''}`;
}
function cardCampeoes(c) {
  const linha = (rot, j) => j ? `<div class="camp-l"><span>${rot}</span><b>${esc(j.nome)}</b></div>` : '';
  return `<div class="campeoes"><div style="display:flex;align-items:center;gap:8px"><span style="display:inline-flex">${TROFEU(30)}</span><b class="cond" style="font-size:20px">Campeões ${c.ano}</b></div>
    ${linha('Ranking ' + c.ano + ' · Dynamics', c.geral)}${c.grupos.map((x) => linha('Finals · Grupo ' + x.g, x.j)).join('')}
    <span class="dica">Parabéns a todos! O ranking ${c.ano + 1} vem aí.</span></div>`;
}
// espera as outras janelas (abertura, aniversário, tour…) saírem antes de mostrar
function quandoLivre(fn, ms = 900) {
  let n = 0;
  const tenta = () => (document.querySelector('.intro, .niver, .zoom, .tour') && n++ < 240 ? setTimeout(tenta, 500) : fn());
  setTimeout(tenta, ms);
}
function janela(rotulo, html, efeito) {
  const d = document.createElement('div'); d.className = 'niver'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', rotulo);
  d.innerHTML = `<div class="niver-c">${html}</div>`;
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('button')) { d.remove(); const n = document.querySelector('.neve'); if (n) n.remove(); } });
  if (efeito === 'fogos') fogos('');
  if (efeito === 'neve' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const n = document.createElement('div'); n.className = 'neve'; n.setAttribute('aria-hidden', 'true');
    n.innerHTML = Array.from({ length: 36 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i % 9) * 0.6}s;animation-duration:${6 + (i % 5)}s;font-size:${10 + (i % 4) * 5}px">❄</i>`).join('');
    document.body.appendChild(n); setTimeout(() => n.remove(), 15000);
  }
  document.body.appendChild(d); const b = d.querySelector('button'); if (b) b.focus();
}
const umaVez = (chave) => { try { if (localStorage.getItem(chave)) return false; localStorage.setItem(chave, '1'); } catch (e) { /* mostra mesmo */ } return true; };
function mensagensFimDeAno() {
  if (!S.eu || S.eu.pendente) return;
  const hoje = new Date(), m = hoje.getMonth() + 1, d = hoje.getDate(), y = hoje.getFullYear(), nome = esc(S.eu.nome.split(' ')[0]);
  // subiu de grupo pro ano que vem: boas-vindas ao grupo novo (uma vez por aparelho)
  const T = proxTemporada(), sobe = subidasGrupo(T)[S.eu.id];
  if (sobe && umaVez('bemvindo-' + T + '-' + sobe + '-' + S.eu.id)) {
    quandoLivre(() => janela('Bem-vindo ao Grupo ' + sobe, `<div class="niver-bolo" aria-hidden="true">🎾</div><small>RANKING ${T}</small><b class="cond" style="font-size:30px">Bem-vindo ao Grupo ${sobe}, ${nome}!</b>
      <p>Você subiu de grupo! Em ${T} você joga no <b>Grupo ${sobe}</b>. Parabéns pela temporada e boa sorte na nova chave! 💪</p>
      <button class="btn btn-bola" type="button">Bora! 🎾</button>`, 'fogos'), 1300);
  }
  // Natal (24 e 25/12)
  if (m === 12 && (d === 24 || d === 25) && umaVez('natal-' + y)) {
    quandoLivre(() => janela('Feliz Natal', `<div class="niver-bolo" aria-hidden="true">🎄</div><small>FELIZ NATAL</small><b class="cond" style="font-size:28px">Feliz Natal, ${nome}!</b>
      <p>A Galera da Raquete deseja a você e à sua família um Natal cheio de paz, saúde e alegria. Obrigado por fazer parte do nosso ranking em ${y}! 🎾</p>
      <button class="btn btn-bola" type="button">Feliz Natal, galera! 🎅</button>`, 'neve'));
  }
  // Ano Novo (31/12 e 01/01)
  const novo = m === 12 ? y + 1 : y;
  if (((m === 12 && d === 31) || (m === 1 && d === 1)) && umaVez('anonovo-' + novo)) {
    quandoLivre(() => janela('Feliz Ano Novo', `<div class="niver-bolo" aria-hidden="true">🥂</div><small>FELIZ ${novo}</small><b class="cond" style="font-size:30px">Feliz ${novo}, ${nome}!</b>
      <p>Que ${novo} venha com muitos jogos, vitórias e amizade dentro e fora da quadra. Bora pro Ranking ${novo}!</p>
      <button class="btn btn-bola" type="button">Bora, ${novo}! 🎾</button>`, 'fogos'));
  }
  // campeões: uma vez por aparelho; o próprio campeão ganha uma mensagem só dele
  const c = campeoes();
  if (c && umaVez('campeoes-' + c.ano + '-' + S.eu.id)) {
    const meus = [c.geral && c.geral.id === S.eu.id ? 'do Ranking ' + c.ano + ' (Dynamics)' : null, ...c.grupos.filter((x) => x.j.id === S.eu.id).map((x) => 'do Finals ' + c.ano + ' · Grupo ' + x.g)].filter(Boolean);
    quandoLivre(() => { fogosCampeoes(); return meus.length
      ? janela('Você é campeão', `<div class="cj-eu">${avatar(S.eu, 128)}<span class="cj-taca" aria-hidden="true">${TROFEU(40)}</span></div><small>CAMPEÃO ${c.ano}</small><b class="cond" style="font-size:26px">Parabéns, ${nome}!</b>
        <span style="font-size:15px;font-weight:700;color:var(--bola)">Campeão ${meus.join(' e ')}</span>
        <p>Parabéns pelo seu esforço e garra, valeu a pena! Bora para o próximo ano de novos desafios. 🎾</p>
        <button class="btn btn-bola" type="button">Valeu, galera!</button>`, 'fogos')
      : janela('Campeões ' + c.ano, `<span class="cj-taca" aria-hidden="true" style="position:static">${TROFEU(44)}</span><small>CAMPEÕES DO FINALS ${c.ano}</small>
        ${fotosCampeoes(c)}
        <button class="btn btn-bola" type="button">Parabéns, campeões! 👏</button>`, 'fogos'); }, 1100);
  }
}
// contagem regressiva pro ranking do ano que vem (primeiro slide do carrossel), de novembro até a 1ª data da programação nova
function contagemRanking() {
  const ano = anoRanking(), prox = ano + 1, hoje = new Date();
  // aparece a partir de 21/12 (faltando 10 dias pro 1º de janeiro), todo ano
  if (hoje < new Date(ano, 11, 21) || S.meses.some((m) => m.id > ano + '-12')) return null;
  const alvo = new Date(prox, 0, 1), hoje0 = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const dias = Math.round((alvo - hoje0) / 864e5) - 1;
  return dias >= 0 ? { ano: prox, dias, data: alvo } : null;
}

// aniversário: quem faz aniversário hoje ganha os parabéns ao abrir o app (uma vez por dia)
function parabens() {
  if (!S.eu || S.eu.pendente) return;
  const n = S.eu.nascimento;
  const hoje = new Date(), mmdd = String(hoje.getMonth() + 1).padStart(2, '0') + '-' + String(hoje.getDate()).padStart(2, '0');
  if (!n || n.slice(5, 10) !== mmdd) return parabensOutros(hoje);
  const chave = 'parabens-' + hoje.getFullYear();
  try { if (localStorage.getItem(chave) === S.eu.id) return; localStorage.setItem(chave, S.eu.id); } catch (e) { /* mostra mesmo */ }
  setTimeout(() => {
    fogos('');
    const d = document.createElement('div'); d.className = 'niver'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Feliz aniversário');
    d.innerHTML = `<div class="niver-c"><div class="niver-bolo" aria-hidden="true">🎂</div><small>HOJE É O SEU DIA</small><b class="cond">Feliz aniversário,<br>${esc(S.eu.nome.split(' ')[0])}!</b>
      <p>A Galera da Raquete deseja muitas felicidades, saúde e muitas vitórias dentro e fora da quadra!</p><button class="btn btn-bola" type="button">Valeu, galera! 🎾</button></div>`;
    const fechar = () => d.remove();
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('button')) fechar(); });
    document.body.appendChild(d); d.querySelector('button').focus();
  }, 900);
}

function parabensOutros(hoje) {
  const outros = (S.niver || []).filter((j) => j.id !== S.eu.id);
  if (!outros.length) return;
  const chave = 'parabens-outros-' + hoje.toISOString().slice(0, 10);
  try { if (localStorage.getItem(chave)) return; localStorage.setItem(chave, '1'); } catch (e) { /* mostra mesmo */ }
  setTimeout(() => {
    fogos('');
    const nomes = outros.map((j) => j.nome);
    const d = document.createElement('div'); d.className = 'niver'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Aniversariante do dia');
    d.innerHTML = `<div class="niver-c"><div class="niver-bolo" aria-hidden="true">🎈🎂🎈</div><small>ANIVERSARIANTE DO DIA</small><span style="font-size:17px;font-weight:600">Hoje é aniversário ${nomes.length > 1 ? 'de' : 'do'}</span><b class="cond">${esc(nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes[0])}!</b>
      <button class="btn btn-bola" type="button" style="margin-top:8px">Fechar</button></div>`;
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('button') || e.target.closest('a')) d.remove(); });
    document.body.appendChild(d);
  }, 900);
}

// ---------- roteamento ----------
let timerCarrossel = null;
let hashAnterior = null;
// versão de teste (galeradaraquete.github.io/ranking-teste/): mesmo banco, código novo; só a coordenação entra
const TESTE = /\/ranking-teste\//.test(location.pathname);
function telaSoCoordenacao() {
  return `<header class="topo" style="padding-bottom:28px"><img src="icones/logo.png" alt="Galera da Raquete Portal do Lago" style="width:120px;height:120px;margin-top:12px"><h1 class="titulo">Portal do Lago Open de Tênis</h1><p class="sub-ranking">VERSÃO DE TESTE</p></header>
  <div class="conteudo" style="max-width:420px;width:100%;margin:0 auto;text-align:center">
    <b class="cond" style="font-size:24px">Esta versão é só pra coordenação testar</b>
    <p style="line-height:1.5">O app de verdade fica no endereço de sempre.</p>
    <a class="btn btn-roxo" href="../ranking/">Abrir o app</a>
  </div>`;
}
async function render() {
  if (!S.eu) return;
  if (TESTE && !S.eu.admin) { document.body.classList.remove('noite'); $app.innerHTML = telaSoCoordenacao(); return; }
  if (S.recuperando) { document.body.classList.remove('noite'); $app.innerHTML = telaSenha('recuperar'); return; }
  if (S.eu.pendente) { document.body.classList.remove('noite'); $app.innerHTML = telaEspera(); return; }
  // primeiro acesso: todo mundo troca a senha inicial antes de usar o app (quem entrou com uma senha própria passa direto)
  if (!S.eu.senha_trocada) {
    let propria = false; try { propria = sessionStorage.getItem('senha-propria') === '1'; } catch (e) { /* sem armazenamento */ }
    if (propria) { S.eu.senha_trocada = true; sb.from('jogadores').update({ senha_trocada: true }).eq('id', S.eu.id).then(() => {}, () => {}); }
    else { document.body.classList.remove('noite'); $app.innerHTML = telaSenha(true); return; }
  }
  document.body.classList.toggle('noite', ehNoite());
  document.body.classList.toggle('natal', ehNatal());
  document.body.classList.toggle('anonovo', ehAnoNovo());
  const h = location.hash.replace(/^#\/?/, '');
  const [rota, arg] = h.split('/');
  if (rota !== 'jogos' && rota !== 'placar' && rota !== 'wo') S.verMeses = false;
  clearInterval(timerCarrossel);
  if ((foraDoRanking() && !ROTAS_FORA.includes(rota || '')) || (soTorneio() && !ROTAS_TORNEIO.includes(rota || ''))) { history.replaceState(null, '', location.pathname + location.search); hashAnterior = ''; return render(); }
  let html;
  try {
    html = rota === 'ranking' ? telaRanking()
      : rota === 'jogos' ? (finalsNosJogos() ? telaFinals(true) : await telaJogos())
      : rota === 'placar' ? await telaPlacar(arg)
      : rota === 'fplacar' ? await telaPlacar(arg, true)
      : rota === 'fwo' ? telaWOFinals(arg)
      : rota === 'torneios' ? telaTorneios()
      : rota === 'duplas' ? telaTorneio(TORNEIO_10)
      : rota === 'torneio' ? telaTorneio(arg)
      : rota === 'tplacar' ? telaPlacarTorneio(arg)
      : rota === 'finals' ? telaFinals()
      : rota === 'wo' ? await telaWo(arg)
      : rota === 'pagamentos' ? telaPagamentos()
      : rota === 'desafio' ? telaDesafio()
      : rota === 'privacidade' ? telaPrivacidade()
      : rota === 'termos' ? telaTermos()
      : rota === 'senha' ? telaSenha(false)
      : rota === 'perfil' ? telaPerfil()
      : rota === 'avisos' ? telaAvisos()
      : rota === 'programacao' ? telaProgramacao()
      : rota === 'resumo' ? await telaResumo()
      : rota === 'campeoes' ? telaCampeoes()
      : rota === 'regulamento' ? telaRegulamento()
      : rota === 'descontos' ? telaDescontos()
      : rota === 'admin' ? telaAdmin()
      : soTorneio() ? telaInicioTorneio() : telaInicio();
  } catch (e) { console.error(e); html = voltar('Ops') + `<div class="conteudo"><p class="erro">Não consegui carregar: ${esc(e.message || e)}</p></div>`; }
  $app.innerHTML = html;
  if (rota === 'avisos') marcarAvisosVistos();
  if (!rota && !soTorneio()) { renderCarrossel(); ligarCarrossel(); encherFaixa(); setTimeout(anunciarPatroNovo, 1200); ligarFinCarrossel(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { const tk = document.querySelector('.faixa .tk'); if (tk && !tk.dataset.cheia) { tk.dataset.cheia = '1'; atualizarFaixa(); } }); timerCarrossel = setInterval(() => { const c = document.getElementById('carrossel'); if (c && c.matches(':hover, :focus-within')) return; if (Date.now() - (S.slideMexido || 0) < 9000) return; S.slide++; renderCarrossel(1); }, 5000); }
  const f = document.querySelector('form[data-form="placar"]'); if (f) previaPlacar(f);
  aplicarBusca();
  desenharQRs();
  document.querySelectorAll('.chave-scroll').forEach((el) => { el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2; });
  // teclado e leitor de tela: a foto que amplia vira um botão (fora de links e botões)
  document.querySelectorAll('.avatar[data-ver]').forEach((av) => {
    if (av.closest('label, a, button, .zoom')) return;
    const j = porId(av.dataset.ver);
    av.setAttribute('role', 'button'); av.tabIndex = 0; av.setAttribute('aria-label', 'Ver a foto de ' + ((j && j.nome) || 'jogador'));
  });
  // só volta pro topo quando muda de tela (curtir, placar ao vivo etc. mantêm onde a pessoa está)
  if (location.hash !== hashAnterior) window.scrollTo(0, 0);
  hashAnterior = location.hash;
}

function telaEspera() {
  return `<header class="topo" style="padding-bottom:28px"><img src="icones/logo.png" alt="Galera da Raquete Portal do Lago" style="width:120px;height:120px;margin-top:12px"><h1 class="titulo">Portal do Lago Open de Tênis</h1><p class="sub-ranking">RANKING</p></header>
  <div class="conteudo" style="max-width:420px;width:100%;margin:0 auto;text-align:center">
    <b class="cond" style="font-size:26px">${voltando(S.eu) ? 'Pedido de volta enviado!' : 'Inscrição enviada!'}</b>
    <p style="line-height:1.5">Oi, <b>${esc(S.eu.nome)}</b>! ${S.eu.so_torneio ? 'A coordenação vai conferir e liberar seu acesso aos torneios.' : 'A coordenação vai definir seu grupo (A, B ou C) e sua posição no ranking.'} Quando liberar, o app abre normal. Você continua conectado.</p>
    <button class="btn btn-roxo" data-acao="atualizar">Atualizar</button>
    <a class="btn btn-linha" href="${esc(zap(S.config.fale_conosco || '5519997781210', 'Olá! Fiz minha inscrição no app do ranking: ' + S.eu.nome))}" target="_blank" rel="noopener">Falar com a coordenação</a>
    <button class="btn btn-linha" data-acao="sair">Sair da conta</button>
  </div>`;
}
function telaInscricao(email, erro) {
  $app.innerHTML = `<header class="topo" style="padding-bottom:28px"><img src="icones/logo.png" alt="Galera da Raquete Portal do Lago" style="width:120px;height:120px;margin-top:12px"><h1 class="titulo">Portal do Lago Open de Tênis</h1><p class="sub-ranking">INSCRIÇÃO</p></header>
  <form class="conteudo" style="max-width:420px;width:100%;margin:0 auto">
    <p class="dica">Acesso criado para <b>${esc(email)}</b>. Agora seus dados.</p>
    <fieldset class="grupo-op"><legend class="rot">O que você quer?</legend>
      <label class="op-insc"><input type="radio" name="tipo" value="ranking" checked><span><b>Entrar no ranking</b><small>A coordenação define seu grupo e sua posição.</small></span></label>
      <label class="op-insc"><input type="radio" name="tipo" value="morador"><span><b>Só jogar torneio (morador)</b><small>Pra quem mora no Portal do Lago e não está no ranking. A coordenação libera seu acesso.</small></span></label></fieldset>
    <label class="rot">Seu nome<input class="campo" name="nome" required maxlength="40" autocomplete="name"></label>
    <label class="rot">Celular (WhatsApp)<input class="campo" name="celular" type="tel" inputmode="tel" placeholder="(19) 9____-____" autocomplete="tel"></label>
    <label class="rot nasc">Nascimento (opcional)<input class="campo" name="nascimento" type="date"></label>
    <button class="btn btn-roxo" type="submit">Enviar inscrição</button>
    <button class="btn btn-linha" type="button" data-outro>Sair</button>
    ${typeof novo !== 'undefined' && novo ? '<p class="dica" style="font-size:12px">Ao criar o acesso, você concorda com os Termos de uso e declara ter lido a Política de privacidade.</p>' : ''}
    <p class="dica" style="text-align:center;font-size:13px"><button class="link" type="button" data-texto="privacidade">Política de privacidade</button> · <button class="link" type="button" data-texto="termos">Termos de uso</button></p>
    ${erro ? `<p class="erro" role="alert">${esc(erro)}</p>` : ''}
  </form>`;
  const f = $app.querySelector('form');
  f.querySelector('[data-outro]').onclick = async () => { await sb.auth.signOut(); telaLogin('entrar'); };
  // morador: celular obrigatório e sem data de nascimento
  const tipo = () => { const m = (f.querySelector('input[name=tipo]:checked') || {}).value === 'morador'; f.celular.required = m; f.querySelector('.nasc').style.display = m ? 'none' : ''; };
  f.querySelectorAll('input[name=tipo]').forEach((i) => { i.onchange = tipo; });
  f.onsubmit = async (ev) => {
    ev.preventDefault(); const b = f.querySelector('[type=submit]'); b.disabled = true;
    const morador = (f.querySelector('input[name=tipo]:checked') || {}).value === 'morador';
    const { data: novoId, error } = morador ? await sb.rpc('cadastrar_morador', { p_nome: f.nome.value.trim(), p_celular: f.celular.value.trim() })
      : await sb.rpc('cadastrar_me', { p_nome: f.nome.value.trim(), p_celular: f.celular.value.trim(), p_nascimento: f.nascimento.value || null });
    if (error) return telaInscricao(email, error.message);
    // quem acabou de criar o acesso já escolheu a própria senha: não pede de novo no primeiro acesso
    let propria = false; try { propria = sessionStorage.getItem('senha-propria') === '1'; } catch (e) { /* sem armazenamento */ }
    if (propria && novoId) await sb.from('jogadores').update({ senha_trocada: true }).eq('id', novoId);
    await entrar();
  };
}

// ---------- login por e-mail e senha ----------
const SENHA_INICIAL = '123456';
const LINK_RECUPERAR = 'https://galeradaraquete.github.io/ranking/';
const zapCoordSenha = (t) => `<a class="btn btn-linha" href="${esc(zap('5519997781210', 'Olá! Esqueci minha senha do app do ranking.'))}" target="_blank" rel="noopener">${t || 'Falar com a coordenação no WhatsApp'}</a>`;
// esqueci a senha: e-mail cadastrado recebe o link pra criar senha nova; não cadastrado vai pra criar acesso
function telaEsqueci(email, erro, fase) {
  document.body.classList.remove('noite');
  const corpo = fase === 'enviado' ? `<b class="cond" style="font-size:22px">Confira seu e-mail</b>
      <p style="line-height:1.5">Mandamos um link pra <b>${esc(email)}</b>. Abra o e-mail, toque no link e crie a sua senha nova. Se não achar, olhe no <b>spam</b> ou em "Promoções".</p>
      <button class="btn btn-roxo" type="button" data-ir="entrar">Voltar pra entrar</button>
      <p class="dica" style="text-align:center">Não chegou em alguns minutos?</p>${zapCoordSenha()}`
    : fase === 'nao' ? `<b class="cond" style="font-size:22px">E-mail não cadastrado</b>
      <p style="line-height:1.5"><b>${esc(email)}</b> não tem acesso no app. Se você nunca entrou, crie um acesso novo. Se já entrou com outro e-mail, tente com ele.</p>
      <button class="btn btn-roxo" type="button" data-ir="inscrever">Criar novo acesso</button>
      <button class="btn btn-linha" type="button" data-ir="esqueci">Tentar outro e-mail</button>`
    : fase === 'falhou' ? `<b class="cond" style="font-size:22px">Não deu pra mandar o e-mail</b>
      <p style="line-height:1.5">${esc(erro || 'Tente de novo daqui a pouco.')}</p>${zapCoordSenha()}<button class="btn btn-linha" type="button" data-ir="entrar">Voltar pra entrar</button>`
    : `<p class="dica">Digite o e-mail que você usa pra entrar no app. Se ele estiver cadastrado, mandamos um link pra você criar uma senha nova.</p>
      <label class="rot">E-mail<input class="campo" name="email" type="email" autocomplete="email" required value="${esc(email || '')}"></label>
      <button class="btn btn-roxo" type="submit">Continuar</button>
      <button class="btn btn-linha" type="button" data-ir="entrar">Voltar</button>
      ${erro ? `<p class="erro" role="alert">${esc(erro)}</p>` : ''}`;
  $app.innerHTML = `<header class="topo" style="padding-bottom:28px"><img src="icones/logo.png" alt="Galera da Raquete Portal do Lago" style="width:120px;height:120px;margin-top:12px"><h1 class="titulo">Portal do Lago Open de Tênis</h1><p class="sub-ranking">ESQUECI A SENHA</p></header>
  <form class="conteudo" style="max-width:420px;width:100%;margin:0 auto">${corpo}</form>`;
  const f = $app.querySelector('form');
  f.querySelectorAll('[data-ir]').forEach((b) => { b.onclick = () => (b.dataset.ir === 'esqueci' ? telaEsqueci('') : telaLogin(b.dataset.ir, email)); });
  f.onsubmit = async (ev) => {
    ev.preventDefault(); if (!f.email) return;
    const b = f.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Conferindo…';
    const em = f.email.value.trim().toLowerCase();
    const { data: tem, error } = await sb.rpc('email_cadastrado', { p_email: em });
    if (error) return telaEsqueci(em, 'Não consegui conferir o e-mail agora. Fale com a coordenação.', 'falhou');
    if (!tem) return telaEsqueci(em, '', 'nao');
    const r = await sb.auth.resetPasswordForEmail(em, { redirectTo: LINK_RECUPERAR });
    if (r.error) return telaEsqueci(em, /rate|limit|seconds/i.test(r.error.message) ? 'Já mandamos um link há pouco. Espere um minuto e tente de novo, ou fale com a coordenação.' : 'O envio de e-mail do app ainda não está funcionando. Fale com a coordenação, que ela volta a sua senha pra ' + SENHA_INICIAL + '.', 'falhou');
    telaEsqueci(em, '', 'enviado');
  };
}
function telaLogin(etapa, email, erro) {
  if (etapa === 'esqueci') return telaEsqueci(email, erro);
  document.body.classList.remove('noite');
  const novo = etapa === 'inscrever';
  $app.innerHTML = `
  <header class="topo" style="padding-bottom:28px"><img src="icones/logo.png" alt="Galera da Raquete Portal do Lago" style="width:120px;height:120px;margin-top:12px"><h1 class="titulo">Portal do Lago Open de Tênis</h1><p class="sub-ranking">${novo ? 'INSCRIÇÃO' : 'RANKING'}</p></header>
  <form class="conteudo" style="max-width:420px;width:100%;margin:0 auto">
    ${novo ? '<p class="dica">Ainda não está no ranking? Crie seu acesso. Depois a coordenação define seu grupo e posição.</p>' : ''}
    <label class="rot">E-mail<input class="campo" name="email" type="email" autocomplete="email" required value="${esc(email || '')}"></label>
    <label class="rot">${novo ? 'Crie uma senha (mínimo 6)' : 'Senha'}<input class="campo" name="senha" type="password" autocomplete="${novo ? 'new-password' : 'current-password'}" minlength="6" required></label>
    ${novo ? '<label class="rot">Repita a senha<input class="campo" name="senha2" type="password" autocomplete="new-password" minlength="6" required></label>' : ''}
    <button class="btn btn-roxo" type="submit">${novo ? 'Criar acesso' : 'Entrar'}</button>
    ${novo ? '<button class="btn btn-linha" type="button" data-ir="entrar">Já tenho acesso</button>'
      : `<p class="dica">Já está no ranking? Entre com o seu e-mail e a senha inicial que a coordenação passou no grupo; no primeiro acesso o app pede pra você criar a sua senha. Você fica conectado.</p>
      <button class="btn btn-linha" type="button" data-ir="inscrever">Primeira vez? Fazer inscrição</button>
      <button class="btn btn-linha" style="height:40px;font-size:13px" type="button" data-ir="esqueci">Esqueci a senha</button>`}
    ${typeof novo !== 'undefined' && novo ? '<p class="dica" style="font-size:12px">Ao criar o acesso, você concorda com os Termos de uso e declara ter lido a Política de privacidade.</p>' : ''}
    <p class="dica" style="text-align:center;font-size:13px"><button class="link" type="button" data-texto="privacidade">Política de privacidade</button> · <button class="link" type="button" data-texto="termos">Termos de uso</button></p>
    ${erro ? `<p class="erro" role="alert">${esc(erro)}</p>` : ''}
  </form>`;
  const f = $app.querySelector('form');
  f.querySelectorAll('[data-ir]').forEach((b) => { b.onclick = (e) => telaLogin(e.currentTarget.dataset.ir, f.email.value); });
  f.onsubmit = async (ev) => {
    ev.preventDefault(); const b = f.querySelector('[type=submit]'); b.disabled = true;
    const em = f.email.value.trim().toLowerCase(), senha = f.senha.value;
    try {
      if (novo) {
        if (senha !== f.senha2.value) throw new Error('As duas senhas não são iguais.');
        if (senha === SENHA_INICIAL) throw new Error('Escolha uma senha diferente de ' + SENHA_INICIAL + '.');
        const { error } = await sb.auth.signUp({ email: em, password: senha });
        if (error) throw new Error(/registered|already/i.test(error.message) ? 'Esse e-mail já tem acesso. Entre com ele (com a senha inicial que a coordenação passou ou com a sua).' : error.message);
      } else {
        const { error } = await sb.auth.signInWithPassword({ email: em, password: senha });
        if (error) throw new Error(/invalid/i.test(error.message) ? 'E-mail ou senha errados. Se você ainda não está no ranking, faça a inscrição.' : error.message);
      }
      try { sessionStorage.setItem('senha-propria', senha === SENHA_INICIAL ? '0' : '1'); } catch (e) { /* sem armazenamento */ }
      await entrar();
    } catch (e) { telaLogin(etapa, em, e.message || String(e)); }
  };
}
function telaSenha(obrigatorio) {
  if (obrigatorio === 'recuperar') return `<header class="topo" style="padding-bottom:20px"><h1 class="titulo" style="margin-top:20px">Crie sua senha nova</h1><p class="sub-ranking">RECUPERAR SENHA</p></header>
  <form class="conteudo" data-form="senha" style="max-width:420px;width:100%;margin:0 auto">
    <p class="dica">Pronto, ${esc((S.eu && S.eu.nome || '').split(' ')[0] || 'você')}! Agora escolha a sua senha nova.</p>
    <label class="rot">Nova senha (mínimo 6)<input class="campo" name="senha" type="password" autocomplete="new-password" minlength="6" required></label>
    <label class="rot">Repita a nova senha<input class="campo" name="senha2" type="password" autocomplete="new-password" minlength="6" required></label>
    <button class="btn btn-roxo" type="submit">Salvar senha</button>
    <p id="senha-msg" role="status"></p>
  </form>`;
  return (obrigatorio ? `<header class="topo" style="padding-bottom:20px"><h1 class="titulo" style="margin-top:20px">Crie sua senha</h1><p class="sub-ranking">PRIMEIRO ACESSO</p></header>` : voltar('Trocar senha')) + `
  <form class="conteudo" data-form="senha" style="max-width:420px;width:100%;margin:0 auto">
    ${obrigatorio ? `<p class="dica">${S.eu && S.eu.admin ? 'Você é da coordenação. Com a senha inicial, qualquer um que souber seu e-mail entraria como admin.' : 'Por segurança, troque a senha inicial (' + SENHA_INICIAL + ') por uma só sua: com ela, qualquer um que souber seu e-mail entraria na sua conta.'} É só uma vez.</p>` : ''}
    <label class="rot">Nova senha (mínimo 6)<input class="campo" name="senha" type="password" autocomplete="new-password" minlength="6" required></label>
    <label class="rot">Repita a nova senha<input class="campo" name="senha2" type="password" autocomplete="new-password" minlength="6" required></label>
    <button class="btn btn-roxo" type="submit">Salvar senha</button>
    <p id="senha-msg" role="status"></p>
    ${obrigatorio ? '<button class="btn btn-linha" type="button" data-acao="sair">Sair da conta</button>' : ''}
  </form>`;
}

async function entrar() {
  const { data: { session } } = await sb.auth.getSession();
  const user = session && session.user;
  S.uid = user && user.id;
  const { data: jid, error } = await sb.rpc('vincular_conta');
  if (error) throw error;
  if (!jid) return telaInscricao(user && user.email);  // tem acesso mas ainda não preencheu a inscrição
  await carregar();
  if (!S.mesVer && S.meses[0]) S.mesVer = S.meses[0].id;
  window.onhashchange = render;
  sb.channel('mudancas')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'jogos' }, recarregarDepois)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'avisos' }, recarregarDepois)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'finals_jogos' }, recarregarDepois)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'curtidas' }, recarregarDepois)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'finals_resposta' }, recarregarDepois)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'temporada_resposta' }, recarregarDepois)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'torneio_inscricao' }, recarregarDepois)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'torneio_jogos' }, recarregarDepois)
    .subscribe();
  render();
  // no primeiro acesso, os avisos (tour, parabéns, cobrança, Finals...) esperam a pessoa criar a senha
  if (document.querySelector('form[data-form="senha"]')) S.avisosDepoisDaSenha = true; else avisosDeEntrada();
  ligarPresenca();
}
function avisosDeEntrada() {
  if (TESTE && S.eu && !S.eu.admin) return;
  tourPrimeiraVez();
  parabens();
  mensagensFimDeAno();
  lembrarCobranca();
  lembrarFinals();
  lembrarTemporada();
}

// "online": o app avisa o banco a cada minuto enquanto está aberto na tela; a coordenação consulta quem apareceu nos últimos 2,5 min
let timerOnline = null;
function ligarPresenca() {
  const marcar = () => { if (document.visibilityState === 'visible') sb.rpc('marcar_online').then(() => {}, () => {}); };
  const consultar = async () => {
    if (!S.eu || !S.eu.admin || document.visibilityState !== 'visible') return;
    try {
      const { data, error } = await sb.rpc('quem_esta_online'); if (error) return;
      const ids = (data || []).map((x) => (typeof x === 'object' && x ? Object.values(x)[0] : x)).filter((id) => id && id !== S.eu.id).sort();
      if (ids.join() === (S.online || []).join()) return;
      S.online = ids; atualizarFaixa();
    } catch (e) { /* sem rede: tenta no próximo minuto */ }
  };
  marcar(); setTimeout(consultar, 1500);
  clearInterval(timerOnline);
  timerOnline = setInterval(() => { marcar(); setTimeout(consultar, 1500); }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { marcar(); setTimeout(consultar, 1500); } });
}
// troca só o texto da faixa (sem redesenhar a tela inteira)
function atualizarFaixa() {
  const tk = document.querySelector('.faixa .tk'); if (!tk) return;
  tk.innerHTML = `${faixa()}<span class="tk2" aria-hidden="true">${faixa()}</span>`;
  encherFaixa();
}
// com pouca notícia a faixa ficava com buraco preto: repete as notícias até passar da largura da tela; velocidade sempre igual
// jogos do Finals no início: abre no próximo jogo pendente e as bolinhas acompanham o arraste
function ligarFinCarrossel() {
  const c = document.querySelector('.fin-carrossel'); if (!c) return;
  const pts = [...document.querySelectorAll('.fin-pontos i')], ir = (i) => { c.scrollLeft = i * c.clientWidth; };
  ir(Number(c.dataset.ini) || 0);
  let t = null;
  c.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { const i = Math.round(c.scrollLeft / c.clientWidth); pts.forEach((p, k) => p.classList.toggle('on', k === i)); }, 60); }, { passive: true });
  c.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); c.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * c.clientWidth, behavior: 'smooth' }); } });
}
function encherFaixa() {
  const tk = document.querySelector('.faixa .tk'); if (!tk) return;
  const tk2 = tk.querySelector('.tk2'), um = [...tk.children].filter((c) => c !== tk2);
  const w = um.reduce((s, c) => s + c.getBoundingClientRect().width, 0), larg = tk.parentElement.clientWidth;
  if (!w || !larg) return;
  const vezes = Math.min(20, Math.max(1, Math.ceil((larg + 60) / w)));
  if (vezes > 1) { const html = um.map((c) => c.outerHTML).join('').repeat(vezes); tk.innerHTML = html + `<span class="tk2" aria-hidden="true">${html}</span>`; }
  tk.style.animationDuration = Math.max(12, Math.round((w * vezes) / 45)) + 's';   // ~45 px por segundo
}

async function iniciar() {
  if (TESTE) { document.title = 'TESTE · ' + document.title; const t = document.createElement('div'); t.className = 'selo-teste'; t.textContent = 'VERSÃO DE TESTE'; t.setAttribute('role', 'note'); document.body.appendChild(t); document.body.classList.add('teste'); }
  abertura(false);
  // abre na hora com a cópia do último acesso (se for o mesmo usuário); os dados novos chegam logo depois
  const c = lerCache();
  if (c) { Object.assign(S, c); if (!S.mesVer && S.meses[0]) S.mesVer = S.meses[0].id; window.onhashchange = render; render(); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (!window.__SB__ && SUPABASE_URL.startsWith('COLE')) {
    $app.innerHTML = '<div class="conteudo" style="padding-top:60px"><b class="cond" style="font-size:22px">Falta configurar o banco</b><p class="dica">Preencha o config.js com a URL e a chave anon do Supabase.</p></div>';
    return;
  }
  // window.__SB__ = cliente falso usado só nos testes automáticos
  // biblioteca do Supabase servida pelo próprio site (vendor/), sem CDN de terceiros
  if (!window.__SB__ && !window.supabase) await new Promise((ok, erro) => { const s = document.createElement('script'); s.src = 'vendor/supabase-2.45.4/supabase.js'; s.onload = ok; s.onerror = () => erro(new Error('Não consegui carregar o app. Confira a internet.')); document.head.appendChild(s); });
  const doLink = location.hash, recuperar = /type=recovery/.test(doLink), linkRuim = /error_code=/.test(doLink);
  sb = window.__SB__ || window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data: { session } } = await sb.auth.getSession();
  if (recuperar || linkRuim) { history.replaceState(null, '', location.pathname + location.search); hashAnterior = ''; }
  if (linkRuim && !session) return telaEsqueci('', 'Esse link de recuperação venceu ou já foi usado. Peça outro aqui.');
  if (recuperar && session) S.recuperando = true;
  if (!session) return telaLogin('entrar');
  try { await entrar(); } catch (e) { console.error(e); telaLogin('entrar', '', 'Erro ao entrar: ' + (e.message || e)); }
}
iniciar();

// olho nos campos de senha: toca pra ver o que digitou, toca de novo pra esconder
const OLHO_ABERTO = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const OLHO_FECHADO = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a10 10 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
function colocarOlhos(raiz) {
  (raiz.querySelectorAll ? raiz.querySelectorAll('input[type=password]:not([data-olho])') : []).forEach((inp) => {
    inp.dataset.olho = '1';
    const box = document.createElement('span'); box.className = 'senha-box';
    inp.parentNode.insertBefore(box, inp); box.appendChild(inp);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'olho'; b.setAttribute('aria-label', 'Mostrar senha'); b.innerHTML = OLHO_ABERTO;
    b.addEventListener('click', (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      const ver = inp.type === 'password';
      inp.type = ver ? 'text' : 'password';
      b.innerHTML = ver ? OLHO_FECHADO : OLHO_ABERTO; b.setAttribute('aria-label', ver ? 'Esconder senha' : 'Mostrar senha');
    });
    box.appendChild(b);
  });
}
colocarOlhos(document);
new MutationObserver(() => colocarOlhos(document)).observe(document.body, { childList: true, subtree: true });

// Aviso de versão nova: o app confere o site de tempos em tempos (e quando volta a ficar aberto na tela).
// Tendo versão nova, aparece um botãozinho no canto; um toque recarrega já com a versão nova.
const VERSAO_APP = (import.meta.url.match(/[?&]v=(\d{14})/) || [])[1] || '';
let checandoVersao = false;
async function checarVersao() {
  if (!VERSAO_APP || checandoVersao || S.novaVersao || window.__SB__) return;
  checandoVersao = true;
  try {
    const url = new URL('index.html', location.href.split('#')[0]);
    url.searchParams.set('checar', Date.now());
    const r = await fetch(url, { cache: 'no-store' });
    const v = r.ok && ((await r.text()).match(/app\.js\?v=(\d{14})/) || [])[1];
    if (v && v > VERSAO_APP) mostrarNovaVersao();
  } catch (e) { /* sem internet: confere de novo depois */ } finally { checandoVersao = false; }
}
function mostrarNovaVersao() {
  S.novaVersao = true;
  const box = document.querySelector('.sino-box');
  if (box && !box.querySelector('.btn-atualizar')) box.insertAdjacentHTML('afterbegin', BTN_ATUALIZAR);
}
// fica do lado do sino, lá em cima na tela inicial; um toque recarrega com a versão nova
const BTN_ATUALIZAR = '<button type="button" class="btn-atualizar" data-acao="atualizarApp" aria-label="Tem versão nova do app. Toque para atualizar"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/></svg><small>Atualizar</small></button>';
window.__mostrarNovaVersao = mostrarNovaVersao;
setTimeout(checarVersao, 8000);
setInterval(checarVersao, 3 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checarVersao(); });
