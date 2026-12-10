// Motor do ranking — regras do regulamento 01-2025
// Pontos (regra da coordenação, igual ao Ranking Online; conferida com 3 jogos reais em 26/10/2026):
//   vencedor = 35 − games que perdeu · perdedor = 5 + games que ganhou · vale para 2×0 e 2×1
//   ex.: 6/0 6/0 → 35 e 5 · 6/2 6/2 → 31 e 9 · 5/7 7/5 6/10 → 23 e 17
//   o tie-break conta como set, mas os pontos dele não entram nos games
// 2.2: standby (número ímpar) = 25 · 2.4: jogo sem placar = 0 pros dois
// WO: vencedor 27 pontos a partir de 2027 (coordenação: 25 em 01/11/2026, ajustado pra 27 em 10/12/2026, perto da média
// de uma vitória jogada, ~30); em 2026 valia 35. Quem deu o WO fica com 0
export const WO_PONTOS = 27, WO_PONTOS_ANTIGO = 35, WO_NOVO_DESDE = '2027-01';
export const pontosWO = (mes) => (mes && mes < WO_NOVO_DESDE ? WO_PONTOS_ANTIGO : WO_PONTOS);
// 7.1.4 desempate: pontos, vitórias, saldo de sets, saldo de games, average (games pró ÷ contra)
// set normal: 6×0 a 6×4, 7×5 ou 7×6 · tie-break (só no 1×1): até 10, vencendo por 2 (10×8, 11×9, 12×10…)
export const TB = 10;
export const PONTOS = { vitoria: 35, derrota: 5 };
export function setValido(x, y, tieBreak) {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x === y) return false;
  const mx = Math.max(x, y), mn = Math.min(x, y);
  if (tieBreak) return mx >= TB && mx - mn >= 2 && (mx === TB || mx - mn === 2);
  return (mx === 6 && mn <= 4) || (mx === 7 && (mn === 5 || mn === 6));
}
export function resultado(sets) {
  let a = 0, b = 0, ga = 0, gb = 0;
  if (!Array.isArray(sets) || sets.length < 2 || sets.length > 3) throw new Error('placar inválido: ' + JSON.stringify(sets));
  sets.forEach(([x, y], i) => { if (!setValido(x, y, i === 2)) throw new Error('placar inválido: ' + JSON.stringify(sets)); });
  // 3º set = tie-break: no saldo de games conta só 1 game pra quem venceu (shortcut: confirmar com a coordenação)
  sets.forEach(([x, y], i) => {
    if (i < 2) { ga += x; gb += y; }        // tie-break (3º) não soma games
    if (x > y) a++; else if (y > x) b++;
  });
  if (!((a === 2 && b <= 1) || (b === 2 && a <= 1))) throw new Error('placar inválido: ' + JSON.stringify(sets));
  const aV = a > b;
  // vencedor perde 1 ponto por game que levou; perdedor ganha 1 ponto por game que fez
  return { aVenceu: aV, ptsA: aV ? PONTOS.vitoria - gb : PONTOS.derrota + ga, ptsB: aV ? PONTOS.derrota + gb : PONTOS.vitoria - ga, setsA: a, setsB: b, gamesA: ga, gamesB: gb };
}
export function jogador(id, nome, grupo, tp) {
  return { id, nome, grupo, tp: tp || 0, vi: 0, de: 0, sp: 0, sc: 0, gp: 0, gc: 0 };
}
// desempate igual ao Ranking Online (decisão da coordenação, 29/10/2026): pontos → mais vitórias → saldo de vitórias
// e derrotas → saldo de sets → saldo de games → último confronto direto → sorteio (o app mantém a ordem anterior até lá).
// Obs.: o regulamento (7.1.4) fala em saldo de vitórias e derrotas antes; o Ranking Online usa o número de vitórias.
// h2h(a, b): -1 se a venceu o último jogo entre os dois, 1 se b venceu, 0 se nunca se enfrentaram
export function comparar(p, q, h2h) {
  return (q.tp - p.tp) || (q.vi - p.vi) || ((q.vi - q.de) - (p.vi - p.de)) || ((q.sp - q.sc) - (p.sp - p.sc)) || ((q.gp - q.gc) - (p.gp - p.gc))
    || (h2h ? h2h(p.id, q.id) : 0) || (p.ordem - q.ordem);
}
export function ordenar(lista, h2h) {
  lista.forEach((j, i) => { j.ordem = i; });
  return lista.slice().sort((p, q) => comparar(p, q, h2h));
}
// último confronto direto a partir do histórico de jogos [{a, b, sets, woDe}] em ordem cronológica
export function confrontoDireto(historico) {
  const ultimo = {};
  for (const g of historico) {
    let v = null;
    if (g.woDe) v = g.woDe === g.a ? g.b : g.a;
    else if (g.sets) { try { v = resultado(g.sets).aVenceu ? g.a : g.b; } catch (e) { v = null; } }
    if (v) ultimo[[g.a, g.b].sort().join('|')] = v;
  }
  return (a, b) => { const v = ultimo[[a, b].sort().join('|')]; return v === a ? -1 : v === b ? 1 : 0; };
}
// barragem: 1º x 2º, 3º x 4º... sobra o último (standby) se for ímpar
export function confrontos(lista) {
  const pares = [];
  for (let i = 0; i + 1 < lista.length; i += 2) pares.push([lista[i].id, lista[i + 1].id]);
  const standby = lista.length % 2 ? lista[lista.length - 1].id : null;
  return { pares, standby };
}
// fecha o mês: soma o que tem placar; sem placar = 0 pros dois; standby +25
export function rodarMes(lista, jogos, standbyIds, h2h, ptsWO = WO_PONTOS) {
  const porId = Object.fromEntries(lista.map((j) => [j.id, { ...j }]));
  for (const g of jogos) {
    // WO (regra 2.6): vencedor ganha os pontos do WO, 2 sets e 12 games a favor; quem deu WO não soma pontos, derrota com 2 sets e 12 games contra
    if (g.woDe) {
      const L = porId[g.woDe], W = porId[g.woDe === g.a ? g.b : g.a];
      if (!L || !W) continue;
      W.tp += ptsWO; W.vi++; W.sp += 2; W.gp += 12;
      L.de++; L.sc += 2; L.gc += 12;
      continue;
    }
    if (!g.sets) continue;
    const r = resultado(g.sets), A = porId[g.a], B = porId[g.b];
    if (!A || !B) continue;   // alguém saiu do ranking no meio do mês: o jogo não derruba o cálculo dos outros
    A.tp += r.ptsA; B.tp += r.ptsB;
    A.sp += r.setsA; A.sc += r.setsB; B.sp += r.setsB; B.sc += r.setsA;
    A.gp += r.gamesA; A.gc += r.gamesB; B.gp += r.gamesB; B.gc += r.gamesA;
    if (r.aVenceu) { A.vi++; B.de++; } else { B.vi++; A.de++; }
  }
  for (const id of standbyIds) if (id && porId[id]) porId[id].tp += 25;
  return ordenar(lista.map((j) => porId[j.id]), h2h);
}
// nova temporada: zera tudo e mantém as colocações; pontos de partida = N pro 1º, N-1 pro 2º ... 1 pro último
export function iniciarTemporada(lista) {
  const n = lista.length;
  return lista.map((j, i) => ({ ...j, tp: n - i, vi: 0, de: 0, sp: 0, sc: 0, gp: 0, gc: 0, posicao: i + 1 }));
}
// reabrir mês encerrado: tira exatamente o que aquele mês somou (os pontos são só somas) e reordena
export function desfazerMes(lista, jogos, standbyIds, ptsWO = WO_PONTOS) {
  const zero = lista.map((j) => ({ ...j, tp: 0, vi: 0, de: 0, sp: 0, sc: 0, gp: 0, gc: 0 }));
  const soma = Object.fromEntries(rodarMes(zero, jogos, standbyIds, null, ptsWO).map((j) => [j.id, j]));
  const K = ['tp', 'vi', 'de', 'sp', 'sc', 'gp', 'gc'];
  return ordenar(lista.map((j) => ({ ...j, ...Object.fromEntries(K.map((k) => [k, j[k] - soma[j.id][k]])) })));
}
// admin coloca jogador novo numa posição: ele herda os pontos de quem estava ali
// e fica logo acima no desempate (shortcut: regra de pontos do novo ainda não definida pela coordenação)
export function inserir(lista, novo, posicao) {
  const ord = ordenar(lista);
  const p = Math.max(1, Math.min(posicao, ord.length + 1));
  const alvo = ord[p - 1];
  const n = { ...novo, tp: alvo ? alvo.tp : 0 };
  const resto = ord.slice();
  resto.splice(p - 1, 0, n);
  resto.forEach((j, i) => { j.ordem = i; });
  return resto.sort((x, y) => (y.tp - x.tp) || (x.ordem - y.ordem));
}
// sorteio de placar realista pra simulação (rnd = função 0..1)
export function sortearSets(rnd, favoritoA) {
  const aVence = rnd() < (favoritoA ? 0.6 : 0.4);
  const setVencido = () => { const r = rnd(); return r < 0.12 ? [6, 0] : r < 0.75 ? [6, 1 + Math.floor(rnd() * 4)] : r < 0.88 ? [7, 5] : [7, 6]; };
  const tres = rnd() < 0.3;
  const tb = () => { const p = Math.floor(rnd() * 9); return [Math.max(10, p + 2), p]; };
  const sets = tres ? [setVencido(), setVencido().reverse(), tb()] : [setVencido(), setVencido()];
  return aVence ? sets : sets.map(([x, y]) => [y, x]);
}

// ---------- FINALS ----------
// bônus da regra 7.2.2 somado ao ranking (7.2.5), "para cada fase jogada" (7.2.1): semifinal 20 + final 25 (vice, total 45) ou 30 (campeão, total 50).
// Sem bônus pra fase de grupos (decisão da coordenação, 02/11/2026); soma por fase confirmada pela coordenação em 02/11/2026.
export const BONUS = { campeao: 30, vice: 25, semi: 20, grupos: 0 };
// ids na ordem do ranking do grupo (1º ao 8º) → chave 1 = 1º, 3º, 6º, 8º · chave 2 = 2º, 4º, 5º, 7º
export function chavesFinals(ids) {
  if (ids.length !== 8) throw new Error('O Finals precisa de 8 jogadores por grupo.');
  return ids.map((id, i) => ({ id, seed: i + 1, chave: [1, 2, 1, 2, 2, 1, 2, 1][i] }));
}
// sorteio estilo ATP Finals: 1º na Chave 1, 2º na Chave 2; 3º/4º, 5º/6º e 7º/8º são sorteados, um pra cada chave
export function sortearChaves(ids, rnd = Math.random) {
  if (ids.length !== 8) throw new Error('O Finals precisa de 8 jogadores por grupo.');
  const chave = [1, 2];
  for (let p = 2; p < 8; p += 2) { const c = rnd() < 0.5 ? 1 : 2; chave.push(c, 3 - c); }
  return ids.map((id, i) => ({ id, seed: i + 1, chave: chave[i] }));
}
// todos contra todos dentro da chave (melhor seed primeiro)
export function todosContraTodos(ids) {
  const pares = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) pares.push([ids[i], ids[j]]);
  return pares;
}
// classificação da chave: mesma pontuação e desempate do ranking; sem placar = 0 pros dois; empate total = melhor seed
export function tabelaChave(ids, jogos) {
  const t = ids.map((id) => ({ ...jogador(id, '', '', 0), j: 0 }));
  const por = Object.fromEntries(t.map((x) => [x.id, x]));
  jogos.forEach((g) => {
    const A = por[g.a], B = por[g.b];
    if (!A || !B || !g.sets) return;
    const r = resultado(g.sets);
    A.j++; B.j++;
    // WO (Finals): quem venceu leva os pontos de WO e quem deu o WO fica com 0; sets e games contam como 6×0 6×0
    const wo = g.woDe ? (g.woPts || pontosWO('')) : 0;
    A.tp += g.woDe ? (r.aVenceu ? wo : 0) : r.ptsA; B.tp += g.woDe ? (r.aVenceu ? 0 : wo) : r.ptsB;
    if (r.aVenceu) { A.vi++; B.de++; } else { B.vi++; A.de++; }
    A.sp += r.setsA; A.sc += r.setsB; B.sp += r.setsB; B.sc += r.setsA;
    A.gp += r.gamesA; A.gc += r.gamesB; B.gp += r.gamesB; B.gc += r.gamesA;
  });
  return ordenar(t);
}
// semifinal cruzada: 1º C1 x 2º C2 e 1º C2 x 2º C1
export function semifinais(t1, t2) { return [[t1[0].id, t2[1].id], [t2[0].id, t1[1].id]]; }
export function vencedorDe(g) { return resultado(g.sets).aVenceu ? g.a : g.b; }
// vai entrando conforme o Finals anda e SOMA por fase: chegou na semifinal +20; chegou na final +25 (total 45, vice garantido);
// campeão leva 30 em vez dos 25 da final (total 50)
export function bonusParcial(ids8, semis, final) {
  const b = Object.fromEntries(ids8.map((id) => [id, BONUS.grupos]));
  semis.forEach((g) => { b[g.a] = BONUS.semi; b[g.b] = BONUS.semi; });
  if (final) { b[final.a] += BONUS.vice; b[final.b] += BONUS.vice; }
  if (final && final.sets) b[vencedorDe(final)] += BONUS.campeao - BONUS.vice;
  return b;
}
// bônus por jogador depois da final
export function bonusFinals(ids8, semis, final) { return bonusParcial(ids8, semis, final); }

// ---------- torneios de duplas: grupos e mata-mata (pontos separados do ranking) ----------
// chave de uma dupla: os dois ids em ordem (a mesma dupla sempre dá a mesma chave)
export const chaveDupla = (d) => [...d].sort().join('|');
// distribui as duplas nos grupos em "serpentina" na ordem dada (cabeças de chave primeiro):
// 4 grupos → 1, 2, 3, 4, 4, 3, 2, 1, 1, 2…  Assim cada grupo fica com um cabeça e o nível equilibrado.
export function montarGrupos(duplas, nGrupos) {
  if (![1, 2, 4].includes(nGrupos)) throw new Error('Escolha 1, 2 ou 4 grupos.');
  if (duplas.some((d) => d.length !== 2)) throw new Error('Tem dupla incompleta (número ímpar de inscritos). Tire alguém ou sorteie de novo.');
  if (duplas.length < nGrupos * 2) throw new Error('Precisa de pelo menos ' + nGrupos * 2 + ' duplas para ' + nGrupos + (nGrupos > 1 ? ' grupos.' : ' grupo.'));
  if (nGrupos === 1 && duplas.length > 8) throw new Error('Um grupo só com mais de 8 duplas fica com jogos demais. Use 2 ou 4 grupos.');
  const grupos = Array.from({ length: nGrupos }, () => []);
  duplas.forEach((d, i) => { const volta = Math.floor(i / nGrupos), pos = i % nGrupos; grupos[volta % 2 ? nGrupos - 1 - pos : pos].push(d); });
  return grupos;
}
// 1º jogo do mata-mata a partir das classificações dos grupos (listas de chaves de dupla, da 1ª à última)
// 1 grupo: semifinal 1º x 4º e 2º x 3º (com menos de 4 duplas, final 1º x 2º)
// 2 grupos: semifinal cruzada 1º G1 x 2º G2 e 1º G2 x 2º G1
// 4 grupos: quartas 1º G1 x 2º G2, 1º G3 x 2º G4, 1º G2 x 2º G1, 1º G4 x 2º G3
export function primeiraFase(tabs) {
  if (tabs.length === 1) {
    const t = tabs[0];
    if (t.length < 4) return { fase: 'final', jogos: [[t[0], t[1]]] };
    return { fase: 'semi', jogos: [[t[0], t[3]], [t[1], t[2]]] };
  }
  if (tabs.length === 2) return { fase: 'semi', jogos: [[tabs[0][0], tabs[1][1]], [tabs[1][0], tabs[0][1]]] };
  if (tabs.length === 4) return { fase: 'quartas', jogos: [[tabs[0][0], tabs[1][1]], [tabs[2][0], tabs[3][1]], [tabs[1][0], tabs[0][1]], [tabs[3][0], tabs[2][1]]] };
  throw new Error('Mata-mata só com 1, 2 ou 4 grupos.');
}
export const PROXIMA = { quartas: 'semi', semi: 'final' };
// próxima fase: vencedor do jogo 1 x vencedor do jogo 2, 3 x 4…
export function proximaFase(vencedores) {
  const jogos = [];
  for (let i = 0; i + 1 < vencedores.length; i += 2) jogos.push([vencedores[i], vencedores[i + 1]]);
  return jogos;
}
