import * as Speech from 'expo-speech';
import { setAudioModeAsync } from 'expo-audio';

// Fala um texto em português (voz do próprio celular). aoTerminar roda quando acaba, é interrompida ou falha.
export async function falar(texto, aoTerminar) {
  let feito = false;
  const fim = () => { if (feito) return; feito = true; clearTimeout(garantia); if (aoTerminar) aoTerminar(); };
  const garantia = setTimeout(fim, Math.min(120000, 4000 + texto.length * 100)); // nunca fica esperando para sempre
  try {
    Speech.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    const opcoes = { language: 'pt-BR', rate: 0.95, onDone: fim, onStopped: fim, onError: fim };
    try {
      const vozes = await Speech.getAvailableVoicesAsync();
      const pt = vozes.find((v) => (v.language || '').toLowerCase().replace('_', '-') === 'pt-br')
        || vozes.find((v) => (v.language || '').toLowerCase().startsWith('pt'));
      if (pt) opcoes.voice = pt.identifier;
    } catch { /* sem lista de vozes: fala mesmo assim */ }
    Speech.speak(texto, opcoes);
  } catch (e) {
    fim();
  }
}

export function pararFala() {
  try { Speech.stop(); } catch (e) { /* nada */ }
}
