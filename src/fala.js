import * as Speech from 'expo-speech';
import { setAudioModeAsync } from 'expo-audio';

// ÚNICO lugar que fala em voz alta (Assistente, Configurações, Boas-vindas, App).
// A voz portuguesa é escolhida uma vez e guardada (a lista de vozes do celular não muda).
let vozPt = null;
let avisouSemVoz = false;

async function escolherVoz() {
  if (vozPt) return { id: vozPt, semVoz: false };
  try {
    const vozes = await Speech.getAvailableVoicesAsync();
    const lingua = (v) => (v.language || '').toLowerCase().replace('_', '-');
    const pt = vozes.find((v) => lingua(v) === 'pt-br') || vozes.find((v) => lingua(v).startsWith('pt'));
    if (pt) { vozPt = pt.identifier; return { id: vozPt, semVoz: false }; }
    return { id: null, semVoz: vozes.length > 0 }; // lista vazia: não conclui nada (tenta de novo na próxima fala)
  } catch (e) {
    return { id: null, semVoz: false };
  }
}

// Fala um texto em português. aoTerminar roda quando acaba, é interrompida ou falha.
// opcoes.aoErro: a fala falhou. opcoes.aoSemVoz: o celular não tem voz em português (avisa só uma vez).
export async function falar(texto, aoTerminar, opcoes = {}) {
  let feito = false;
  const fim = () => { if (feito) return; feito = true; clearTimeout(garantia); if (aoTerminar) aoTerminar(); };
  const garantia = setTimeout(fim, Math.min(120000, 4000 + texto.length * 100)); // nunca fica esperando para sempre
  try {
    Speech.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    const config = {
      language: 'pt-BR',
      rate: 0.95,
      onDone: fim,
      onStopped: fim,
      onError: () => { fim(); if (opcoes.aoErro) opcoes.aoErro(); },
    };
    const voz = await escolherVoz();
    if (voz.id) config.voice = voz.id;
    else if (voz.semVoz && !avisouSemVoz) { avisouSemVoz = true; if (opcoes.aoSemVoz) opcoes.aoSemVoz(); }
    Speech.speak(texto, config);
  } catch (e) {
    fim();
    if (opcoes.aoErro) opcoes.aoErro();
  }
}

export async function estaFalando() {
  try { return await Speech.isSpeakingAsync(); } catch (e) { return false; }
}

export function pararFala() {
  try { Speech.stop(); } catch (e) { /* nada */ }
}
