// Ações do Assistente: lê o estado das tags para a IA e interpreta os comandos que ela devolve.
import { textoStatus } from './bluetooth';

export const ICONES = [
  { id: 'briefcase-outline', rotulo: 'Mala', chaves: ['mala', 'bolsa', 'mochila'] },
  { id: 'cellphone', rotulo: 'Celular', chaves: ['celular', 'telefone'] },
  { id: 'television', rotulo: 'TV', chaves: ['tv', 'televisao'] },
  { id: 'laptop', rotulo: 'Notebook', chaves: ['notebook', 'laptop', 'computador'] },
  { id: 'bed-outline', rotulo: 'Cama', chaves: ['cama'] },
];

export const norm = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

// Nome vindo da IA ou da tag: tira símbolos que quebrariam os comandos.
export const limparNome = (t) => (t || '').replace(/[\[\]|"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);

export function iconeDe(texto) {
  const n = norm(texto);
  if (!n) return null;
  const achado = ICONES.find((i) => i.id === texto || i.chaves.includes(n));
  return achado ? achado.id : null;
}

const palavrasDe = (t) => norm(t).split(' ').filter(Boolean).map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w));

// Todas as palavras de `pequeno` aparecem, INTEIRAS, em `grande` (ignora plural simples).
// "mala" casa com "mala grande", mas "ma" não casa com "mala".
export function contemPalavras(grande, pequeno) {
  const g = palavrasDe(grande);
  const p = palavrasDe(pequeno);
  return p.length > 0 && p.every((w) => g.includes(w));
}

// Compara ids de aparelho sem diferenciar maiúsculas (o Android devolve o MAC em maiúsculas, mas por segurança).
export const mesmoId = (a, b) => !!a && !!b && String(a).toUpperCase() === String(b).toUpperCase();

// Procura a tag pelo nome (ignora acento e maiúscula). Com uma tag só e nome vazio, é ela.
export function achar(tags, nome) {
  const n = norm(nome);
  if (!n) return tags.length === 1 ? { tag: tags[0] } : { nenhuma: true };
  let r = tags.filter((t) => norm(t.nome) === n);
  // Sem nome igual: casa por palavras inteiras (nunca por pedaço de palavra). Nome curto demais só serve de busca se for igual.
  if (!r.length) r = tags.filter((t) => contemPalavras(t.nome, nome) || (norm(t.nome).length >= 3 && contemPalavras(nome, t.nome)));
  if (r.length === 1) return { tag: r[0] };
  if (r.length > 1) return { varias: r };
  return { nenhuma: true };
}

const dataCurta = (ms) => {
  if (!ms) return 'data desconhecida';
  const d = new Date(Number(ms));
  if (isNaN(d.getTime())) return 'data desconhecida';
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

// Texto com o estado atual, enviado junto de cada pergunta para a IA saber quais tags existem.
// Só o ESTADO ATUAL vale para saber o que está tocando (a conversa antiga pode estar desatualizada).
export function montarContexto(tags, tocandoId, status) {
  if (!tags.length) return 'Nenhuma tag cadastrada. Nenhuma tag está tocando agora.';
  const tocando = tags.find((t) => t.id === tocandoId);
  const cab = tocando ? `Tocando agora: "${limparNome(tocando.nome)}".` : 'NENHUMA tag está tocando agora.';
  const linhas = tags.map((t, i) => {
    const ic = ICONES.find((x) => x.id === t.icone);
    let l = `${i + 1}) nome "${limparNome(t.nome)}"; ícone ${ic ? ic.rotulo.toLowerCase() : 'outro'}; criada em ${dataCurta(t.criadoEm)}; ${t.deviceId ? 'ligada a um aparelho Bluetooth' : 'sem aparelho Bluetooth ligado'}`;
    if (t.id === tocandoId && status) {
      const partes = [textoStatus(status).toLowerCase()];
      if (status.distancia) partes.push(`distância: ${status.distancia}`);
      if (status.rssi != null) partes.push(`sinal ${status.rssi} dBm`);
      l += `; TOCANDO agora (${partes.join(', ')})`;
    } else {
      l += '; parada (distância desconhecida)';
    }
    return l;
  });
  return `${cab} ${tags.length} tag(s): ${linhas.join(' | ')}.`;
}

// ---------- e-mail e senha ditados ----------
const DIGITOS = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
const SIMBOLOS = {
  '@': 'arroba', '.': 'ponto', '_': 'sublinhado', '-': 'traço', '+': 'mais', '#': 'jogo da velha', '!': 'exclamação',
  '$': 'cifrão', '%': 'porcento', '&': 'e comercial', '*': 'asterisco', '/': 'barra', '=': 'igual', '?': 'interrogação',
  ',': 'vírgula', ' ': 'espaço', ':': 'dois pontos', ';': 'ponto e vírgula', '(': 'abre parênteses', ')': 'fecha parênteses',
  '\\': 'barra invertida', '"': 'aspas', "'": 'apóstrofo', '<': 'menor que', '>': 'maior que', '~': 'til', '^': 'circunflexo',
};

// Fala caractere por caractere: "a, B maiúsculo, três, arroba, ponto...". Feito aqui no app (e não pela IA) para ser exato.
// Letras pelo NOME em português: a voz lê "c" como "cemego" e junta "a, n" em "an" quando recebe a letra solta.
const LETRAS = {
  a: 'á', b: 'bê', c: 'cê', d: 'dê', e: 'é', f: 'éfe', g: 'gê', h: 'agá', i: 'í', j: 'jota', k: 'cá', l: 'éle', m: 'ême',
  n: 'êne', o: 'ó', p: 'pê', q: 'quê', r: 'érre', s: 'ésse', t: 'tê', u: 'ú', v: 'vê', w: 'dáblio', x: 'xis', y: 'ípsilon', z: 'zê',
};
function letraFalada(c) {
  const minus = c.toLowerCase();
  if (LETRAS[minus]) return LETRAS[minus];
  if (minus === 'ç') return 'cê cedilha';
  const base = minus.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // á -> a
  if (LETRAS[base] && base !== minus) {
    const m = minus.normalize('NFD').charCodeAt(1);
    const tipo = { 0x301: 'agudo', 0x300: 'grave', 0x302: 'circunflexo', 0x303: 'til', 0x308: 'trema' }[m] || 'com acento';
    return `${LETRAS[base]} com acento ${tipo}`;
  }
  return null;
}

// Fala caractere por caractere. Cada item vira uma frase curta separada por ". " (pausa real), para a voz não juntar letras.
export function soletrar(texto) {
  return [...(texto || '')].map((c) => {
    if (/[0-9]/.test(c)) return DIGITOS[Number(c)];
    if (/[A-Za-zÀ-ÿ]/.test(c)) {
      const nome = letraFalada(c) || c;
      return c === c.toLowerCase() ? nome : `${nome} maiúsculo`;
    }
    return SIMBOLOS[c] || 'símbolo';
  }).join('. ') + '.';
}

export const mascara = (texto) => '•'.repeat((texto || '').length);

// E-mail vindo da IA: tira espaços, asteriscos/aspas (markdown) e símbolos que e-mail não tem, e pontos repetidos ou nas pontas.
export function limparEmail(t) {
  return (t || '').toLowerCase().replace(/[^a-z0-9@._+-]/g, '').replace(/\.{2,}/g, '.').replace(/^\.+|\.+$/g, '').replace(/\.@|@\./g, '@');
}
// Senha: só desfaz negrito/aspas que a IA possa ter colocado em volta (asteriscos no meio ou no fim podem ser da senha).
export function limparSenha(t) {
  let v = (t || '').trim();
  const m = /^(\*\*|__|`|"|')(.*)\1$/.exec(v);
  if (m) v = m[2];
  return v;
}

// "senha", "e-mail", "gmail"... -> 'senha' | 'email' | null
export function campoDe(x) {
  const n = norm(x);
  if (/senha/.test(n)) return 'senha';
  if (/mail|gmail/.test(n)) return 'email';
  return null;
}

// Edições pedidas pela pessoa. Cada uma muda só o trecho pedido. Devolvem { valor } ou { erro }.
export function trocarCaractere(valor, pos, texto) {
  const p = parseInt(pos, 10);
  if (!(p >= 1 && p <= valor.length)) return { erro: `Essa posição não existe: são ${valor.length} caracteres.` };
  return { valor: valor.slice(0, p - 1) + texto + valor.slice(p) };
}
export function inserirApos(valor, pos, texto) { // posição 0 = no começo
  const p = parseInt(pos, 10);
  if (!(p >= 0 && p <= valor.length)) return { erro: `Essa posição não existe: são ${valor.length} caracteres.` };
  return { valor: valor.slice(0, p) + texto + valor.slice(p) };
}
export function apagarCaractere(valor, pos) {
  const p = parseInt(pos, 10);
  if (!(p >= 1 && p <= valor.length)) return { erro: `Essa posição não existe: são ${valor.length} caracteres.` };
  return { valor: valor.slice(0, p - 1) + valor.slice(p) };
}
export function substituirTrecho(valor, velho, novo) {
  if (!velho) return { erro: 'Não entendi qual parte trocar.' };
  let k = valor.indexOf(velho);
  if (k < 0) k = valor.toLowerCase().indexOf(velho.toLowerCase());
  if (k < 0) return { erro: 'Não achei essa parte.' };
  return { valor: valor.slice(0, k) + novo + valor.slice(k + velho.length) };
}

// Separa a frase dos comandos escritos entre colchetes, como [TOCAR:mala] ou [RENOMEAR:mala|bolsa].
export function extrairAcoes(resposta) {
  const acoes = [];
  const limpo = (resposta || '')
    .replace(/\[([A-Za-z]+)(?::([^\]]*))?\]/g, (_, tipo, arg) => {
      acoes.push({ tipo: tipo.toUpperCase(), args: (arg || '').split('|').map((a) => a.trim()) });
      return '';
    })
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  return { limpo, acoes };
}
