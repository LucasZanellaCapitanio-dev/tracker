// Interpretação das frases da escuta por voz. Sem dependências do React Native (fácil de testar).
// Reconhecedores de voz escrevem "Tracker" de jeitos diferentes, por isso há várias grafias.

const sem = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Grafias (sem acento, minúsculas) que os reconhecedores costumam gerar para "Tracker", inclusive palavra quebrada em duas
// ("track er", "tra quer"). Evita palavras reais como "traçar" (tracar) e "trazer".
const TRACKER = '(?:' + [
  'tr[ae]c{1,2}k{0,2}\\s?h?[eu]rs?',   // tracker, track er, track her, trackers, tracer
  'tr[ae]\\s?c{1,2}k{1,2}\\s?[eu]r',   // tra cker
  'tr[ae]\\s?qu?[eiu]r[sz]?',          // traquer, tra quer, trequer, traquir
  'tr[ae]\\s?k{1,2}\\s?h?[eu]r[sz]?',  // traker, trekker, tre ker
  'tr[ae]c{0,2}k{1,2}\\s?[eu]?[ae]r',  // trakeer, trackeer
  'tr[ae]qu?e[ou]r',                  // traqueur
  'tr[ae]c{1,2}k?i?r',                // tracir (raro)
  'trake?r[sz]?',                     // trakr
  'tr[eu]c{1,2}k{1,2}\\s?[eu]r',      // trucker, trecker
].join('|') + ')';
// "Tracker" sozinho já acorda (o "Hey" antes é opcional). O segundo "Tracker" fecha a pergunta.
const RE_ACORDAR = new RegExp('\\b(?:(?:hey|hei|hay|ei|ey|rei|ae|eh)[\\s,.!?-]*)?' + TRACKER + '\\b');
const RE_FECHAR = new RegExp('\\b' + TRACKER + '\\b');                                              // segundo "Tracker", depois do primeiro

function procurar(re, texto) {
  const t = (texto || '').normalize('NFC');
  const n = sem(t);
  const m = re.exec(n);
  if (!m) return null;
  // Se o texto sem acento tem o mesmo tamanho, os índices valem para o texto original (mantém acentos).
  return { inicio: m.index, fim: m.index + m[0].length, texto: n.length === t.length ? t : n };
}

export const acharAcordar = (texto) => procurar(RE_ACORDAR, texto);
export const acharFechar = (texto) => procurar(RE_FECHAR, texto);

// Junta trechos reconhecidos. Se o novo trecho já contém o anterior (transcrição cumulativa), usa só o novo.
export function junta(a, b) {
  const x = (a || '').trim();
  const y = (b || '').trim();
  if (!x) return y;
  if (!y) return x;
  if (sem(y).startsWith(sem(x))) return y;
  return x + ' ' + y;
}

// Tira pontuação das pontas e põe a primeira letra maiúscula.
export function limparPrompt(s) {
  const t = (s || '').replace(/^[\s,.:;!?-]+/, '').replace(/[\s,.:;-]+$/, '').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
}
