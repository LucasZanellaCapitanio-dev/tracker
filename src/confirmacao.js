import { Vibration } from 'react-native';
import { createAudioPlayer } from 'expo-audio';

// Sinal sonoro de OPERAÇÃO CONCLUÍDA (ou que falhou), para quem não vê a tela:
//  - concluído: dois tons subindo ("pi-piu") + duas vibrações curtas;
//  - erro: um tom grave e longo + uma vibração longa.
// Só é tocado depois que a operação realmente terminou (tag salva, conta conectada etc.).
const SONS = {
  ok: require('../assets/beeps/concluido.wav'),
  erro: require('../assets/beeps/erro.wav'),
};
const players = {};
const timers = {};

// Player sempre novo depois de cada uso (um player antigo pode ficar mudo; mesmo cuidado do bipe da escuta).
function preparar(chave) {
  const velho = players[chave];
  try { players[chave] = createAudioPlayer(SONS[chave]); players[chave].volume = 1.0; } catch (e) { players[chave] = null; }
  if (velho) setTimeout(() => { try { velho.remove(); } catch (x) { /* já liberado */ } }, 3000);
}

export function prepararConfirmacao() {
  preparar('ok');
  preparar('erro');
}

function tocar(chave, vibracao) {
  try { Vibration.vibrate(vibracao); } catch (e) { /* sem vibração */ }
  try {
    if (!players[chave]) preparar(chave);
    const p = players[chave];
    if (!p) return;
    const r = p.seekTo(0);
    if (r && r.catch) r.catch(() => {});
    p.play();
    clearTimeout(timers[chave]);
    timers[chave] = setTimeout(() => preparar(chave), 2500);
  } catch (e) {
    preparar(chave);
  }
}

export function bipeConcluido() { tocar('ok', [0, 70, 70, 70]); }
export function bipeErro() { tocar('erro', 400); }
