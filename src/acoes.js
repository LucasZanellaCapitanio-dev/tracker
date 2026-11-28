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

// Procura a tag pelo nome (ignora acento e maiúscula). Com uma tag só e nome vazio, é ela.
export function achar(tags, nome) {
  const n = norm(nome);
  if (!n) return tags.length === 1 ? { tag: tags[0] } : { nenhuma: true };
  let r = tags.filter((t) => norm(t.nome) === n);
  if (!r.length) r = tags.filter((t) => norm(t.nome) && (norm(t.nome).includes(n) || n.includes(norm(t.nome))));
  if (r.length === 1) return { tag: r[0] };
  if (r.length > 1) return { varias: r };
  return { nenhuma: true };
}

// Texto com o estado atual, enviado junto de cada pergunta para a IA saber quais tags existem.
export function montarContexto(tags, tocandoId, status) {
  if (!tags.length) return 'Nenhuma tag cadastrada.';
  const linhas = tags.map((t, i) => {
    const ic = ICONES.find((x) => x.id === t.icone);
    let l = `${i + 1}) "${limparNome(t.nome)}", ícone ${ic ? ic.rotulo.toLowerCase() : 'outro'}`;
    if (t.id === tocandoId && status) {
      const partes = [textoStatus(status).toLowerCase()];
      if (status.distancia) partes.push(`distância: ${status.distancia}`);
      if (status.rssi != null) partes.push(`sinal ${status.rssi} dBm`);
      l += `, TOCANDO agora (${partes.join(', ')})`;
    } else {
      l += ', parada, distância desconhecida';
    }
    return l;
  });
  return `${tags.length} tag(s): ${linhas.join('; ')}.`;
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
