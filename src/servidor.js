// Conversa com o servidor do assistente (Render, plano gratuito: "dorme" quando fica parado).
export const API = 'https://tracker-servidor.onrender.com';

// Acorda o servidor ao abrir o app, para a primeira pergunta não esperar de 30 a 60 s.
export function acordarServidor() {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 70000);
    fetch(`${API}/`, { signal: ctl.signal }).catch(() => {}).finally(() => clearTimeout(t));
  } catch (e) { /* sem rede: segue normal */ }
}

// POST em JSON com limite de tempo e uma segunda tentativa (servidor acordando demora ou devolve erro sem JSON).
const TENTATIVAS_MS = [25000, 50000];
export async function postarJson(caminho, corpo) {
  let ultimo = new Error('sem resposta');
  for (const ms of TENTATIVAS_MS) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(`${API}${caminho}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(corpo),
        signal: ctl.signal,
      });
      return await r.json();
    } catch (e) {
      ultimo = e;
    } finally {
      clearTimeout(t);
    }
  }
  throw ultimo;
}

// Envia o áudio com XMLHttpRequest: o fetch do Expo não aceita arquivo no FormData
// ("Unsupported FormDataPart implementation"), mas o XMLHttpRequest aceita.
// O servidor só TRANSCREVE (somenteTranscrever): quem decide se a frase é resolvida no app ou pela IA é o app.
function enviarAudioUmaVez(uri, ms) {
  return new Promise((resolve, reject) => {
    const f = new FormData();
    f.append('audio', { uri, name: 'voz.m4a', type: 'audio/m4a' });
    f.append('somenteTranscrever', '1');
    const xhr = new XMLHttpRequest();
    xhr.timeout = ms;
    xhr.onload = () => {
      try { resolve(JSON.parse(xhr.responseText)); } catch (e) { reject(new Error('resposta inválida do servidor')); }
    };
    xhr.onerror = () => reject(new Error('sem conexão com o servidor'));
    xhr.ontimeout = () => reject(new Error('o servidor demorou demais'));
    xhr.open('POST', `${API}/voz`);
    xhr.send(f);
  });
}

export async function postarAudio(uri) {
  try {
    return await enviarAudioUmaVez(uri, 45000);
  } catch (e) {
    return await enviarAudioUmaVez(uri, 60000); // uma nova tentativa (o servidor pode ter acabado de acordar)
  }
}
