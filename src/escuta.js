import { useSyncExternalStore } from 'react';
import { Alert, AppState, Platform, Vibration } from 'react-native';
import { createAudioPlayer } from 'expo-audio';
import { obterPreferencias, definirPreferencia, observarPreferencias } from './preferencias';
import { acharAcordar, acharFechar, junta, limparPrompt } from './comandoVoz';
import { pausarSom, retomarSom } from './bluetooth';

// ESCUTA POR VOZ ("Hey Tracker"): o microfone fica ouvindo e só reage à palavra de ativação.
//  - "Hey Tracker, onde está minha mala?"  ou  "Hey Tracker" + pausa + pergunta;
//  - a pergunta termina quando a pessoa diz "Ajude, Tracker" ou fica 3 segundos em silêncio;
//  - o texto vai para o Assistente (App.js abre a tela e o Assistente.js envia).
// Só escuta com o app aberto e a tela ligada. É pausada enquanto o Assistente grava ou fala.
// Sem o módulo nativo (build antigo), tudo fica desligado e o app continua funcionando.

let Modulo = null;
try { Modulo = require('expo-speech-recognition').ExpoSpeechRecognitionModule; } catch (e) { Modulo = null; }

// Bipe que avisa "pode falar, estou ouvindo": o mais agudo dos beeps do TOCAR (beep-8, 2500 Hz).
// Para trocar, aponte para outro arquivo de assets/beeps (beep-1 a beep-8).
const SOM_ESCUTA = require('../assets/beeps/beep-8.wav');
let bipe = null;
let timerBipe = null;
// Carrega o som com antecedência, para o bipe sair na hora (criar o player só no aviso atrasava).
// O player é RENOVADO depois de cada uso e de tempos em tempos: um player antigo pode ficar mudo depois
// de muito tempo com o app aberto (foco de áudio perdido, gravação do Assistente etc.).
function prepararBipe(renovar) {
  if (bipe && !renovar) return;
  const velho = bipe;
  try {
    bipe = createAudioPlayer(SOM_ESCUTA);
    bipe.volume = 1.0;
  } catch (e) { bipe = null; }
  if (velho) setTimeout(() => { try { velho.remove(); } catch (x) { /* já liberado */ } }, 3000);
}
function tocarBipeEscuta(tentativa = 0) {
  try {
    prepararBipe(false);
    const p = bipe;
    if (!p) return;
    const r = p.seekTo(0); // o expo-audio não volta ao início sozinho; sem await, para não atrasar
    if (r && r.catch) r.catch(() => {});
    p.play();
    clearTimeout(timerBipe);
    timerBipe = setTimeout(() => prepararBipe(true), 1800); // deixa um player novo pronto para o próximo bipe
  } catch (e) {
    prepararBipe(true); // falhou: troca o player e tenta mais uma vez
    if (tentativa < 1) tocarBipeEscuta(tentativa + 1);
  }
}
function liberarBipe() {
  clearTimeout(timerBipe); timerBipe = null;
  if (!bipe) return;
  try { bipe.remove(); } catch (e) { /* já liberado */ }
  bipe = null;
}

// ===== AJUSTES =====
const SILENCIO_FECHA_MS = 3000;   // sem falar por esse tempo = fecha a pergunta e envia
const MAXIMO_PROMPT_MS = 30000;   // a pergunta nunca passa disso
const ESPERA_INICIO_MS = 600;     // espera antes de (re)abrir o reconhecimento
const ESPERA_RETOMADA_MS = 900;   // depois que o assistente termina de falar
const ESPERA_MAXIMA_MS = 10000;   // limite do intervalo entre tentativas quando há erros
// true = reconhece a fala no próprio aparelho quando possível (Android 13+). É bem mais rápido que pela
// internet e o áudio não sai do celular. Se faltar o pacote de português, volta sozinho para a internet.
const PREFERIR_NO_APARELHO = true;
// Android 13+ tem modo contínuo. Abaixo disso, o reconhecimento é reaberto sozinho a cada pausa.
const CONTINUO = Platform.OS === 'android' && Number(Platform.Version) >= 33;
// ===================

// ---- estado que a tela de Configurações mostra ----
let publico = { fase: 'desligada', aviso: '' }; // fase: desligada | espera | ouvindo | pausada | indisponivel
const ouvintes = new Set();
function publicar(fase, aviso = '') {
  if (publico.fase === fase && publico.aviso === aviso) return;
  publico = { fase, aviso };
  ouvintes.forEach((f) => f());
}
function assinar(f) { ouvintes.add(f); return () => ouvintes.delete(f); }
export function useEstadoEscuta() {
  return useSyncExternalStore(assinar, () => publico, () => publico);
}

// ---- estado interno ----
let aoPedido = null;
let iniciada = false;
let appAtivo = AppState.currentState === 'active';
let permissao = false;
let pedindoPermissao = false;
let disponivel = true;
let eventosLigados = false;
let sessao = false;      // reconhecimento nativo rodando
let ignorar = false;     // depois de abort(), ignora resultados atrasados
let falhas = 0;
let usarLocal = false;   // reconhecimento no aparelho (sem internet)
let modo = 'espera';     // espera = aguardando "Hey Tracker" | prompt = ouvindo a pergunta
let finais = '';
let parcial = '';
let restoAnterior = null;
let promptAtual = '';
let timerSilencio = null;
let timerMaximo = null;
let timerInicio = null;
let timerAborto = null;
let respostaDireta = false; // janela em que a próxima fala é uma resposta ("sim"/"não"), sem precisar dizer "Tracker"
let timerJanela = null;
const motivos = new Set(); // quem pediu pausa ("gravando", "fala")

const preferenciaLigada = () => !!obterPreferencias().escutaVoz;
const deveEscutar = () => iniciada && !!Modulo && disponivel && preferenciaLigada() && permissao && appAtivo && motivos.size === 0;

function limparTimersPrompt() {
  clearTimeout(timerSilencio); timerSilencio = null;
  clearTimeout(timerMaximo); timerMaximo = null;
}

function zerarTexto() {
  retomarSom('escuta'); // a pergunta acabou: o beep do toque pode voltar
  modo = 'espera';
  finais = '';
  parcial = '';
  restoAnterior = null;
  promptAtual = '';
  limparTimersPrompt();
}

function atraso() {
  if (modo === 'prompt') return 250; // no meio da pergunta, volta rápido
  return Math.min(ESPERA_MAXIMA_MS, ESPERA_INICIO_MS * 2 ** Math.min(falhas, 5));
}

function agendarInicio(ms) {
  clearTimeout(timerInicio);
  timerInicio = setTimeout(() => {
    timerInicio = null;
    if (sessao || !deveEscutar()) return;
    iniciarNativo();
  }, ms);
}

function iniciarNativo() {
  try {
    ignorar = false;
    sessao = true;
    Modulo.start({
      lang: 'pt-BR',
      interimResults: true,
      continuous: CONTINUO,
      maxAlternatives: 1,
      contextualStrings: ['Tracker', 'Hey Tracker', 'Ei Tracker', 'Oi Tracker', 'Tracker, onde está minha mala, Tracker'],
      requiresOnDeviceRecognition: usarLocal,
      androidIntentOptions: { EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 3000 },
    });
  } catch (e) {
    sessao = false;
    falhas += 1;
    if (deveEscutar()) agendarInicio(atraso());
  }
}

// Para o reconhecimento (se estiver rodando) e zera o que foi ouvido.
function pararSessao() {
  clearTimeout(timerInicio); timerInicio = null;
  zerarTexto();
  if (sessao) {
    ignorar = true;
    try { Modulo.abort(); } catch (e) { /* já parado */ }
    clearTimeout(timerAborto);
    // Se o evento "end" não chegar, não deixa travado.
    timerAborto = setTimeout(() => { timerAborto = null; if (sessao) { sessao = false; ignorar = false; reavaliar(); } }, 1500);
  }
}

function reiniciarSessao() {
  pararSessao();
  if (!sessao) agendarInicio(ESPERA_INICIO_MS);
}

// ---- interpretação do que foi ouvido ----
function armarSilencio() {
  clearTimeout(timerSilencio);
  timerSilencio = setTimeout(() => despachar(promptAtual), SILENCIO_FECHA_MS);
}

function entrarPrompt() {
  modo = 'prompt';
  restoAnterior = null;
  promptAtual = '';
  pausarSom('escuta'); // o beep do rastreamento fica mudo enquanto a pessoa fala com a IA
  publicar('ouvindo'); // primeiro o ícone, depois vibração e bipe: tudo no mesmo instante
  Vibration.vibrate(150); // avisa que ouviu "Hey Tracker" e já está ouvindo a pergunta
  tocarBipeEscuta();
  armarSilencio();
  clearTimeout(timerMaximo);
  timerMaximo = setTimeout(() => despachar(promptAtual), MAXIMO_PROMPT_MS);
}

function despachar(bruto) {
  const prompt = limparPrompt(bruto);
  zerarTexto();
  publicar(deveEscutar() ? 'espera' : publico.fase);
  reiniciarSessao(); // zera o texto acumulado do reconhecedor
  if (prompt.length < 3) { Vibration.vibrate(400); return; } // só disse "Hey Tracker" e não falou nada
  Vibration.vibrate([0, 120, 100, 120]);
  if (aoPedido) aoPedido(prompt);
}

function despacharResposta() {
  const texto = promptAtual.trim();
  respostaDireta = false;
  clearTimeout(timerJanela); timerJanela = null;
  zerarTexto();
  publicar(deveEscutar() ? 'espera' : publico.fase);
  reiniciarSessao();
  if (texto.length < 2) return;
  Vibration.vibrate([0, 120, 100, 120]);
  if (aoPedido) aoPedido(texto);
}

function avaliar(final) {
  const total = junta(finais, parcial);
  if (respostaDireta) {
    if (acharAcordar(total)) { respostaDireta = false; clearTimeout(timerJanela); timerJanela = null; } // disse "Tracker": segue o fluxo normal
    else {
      const t = total.trim();
      if (!t) return;
      if (modo === 'espera') { modo = 'prompt'; pausarSom('escuta'); }
      promptAtual = t;
      clearTimeout(timerSilencio);
      timerSilencio = setTimeout(despacharResposta, final ? 400 : 1800);
      return;
    }
  }
  if (modo === 'espera') {
    if (!acharAcordar(total)) { if (final) finais = ''; return; } // nada de "Hey Tracker": descarta
    entrarPrompt();
  }
  const a = acharAcordar(total);
  if (!a) return; // o reconhecedor reescreveu o texto: mantém o que já tinha
  const resto = a.texto.slice(a.fim);
  const f = acharFechar(resto);
  if (f) { despachar(f.texto.slice(0, f.inicio)); return; } // "Ajude, Tracker": envia
  promptAtual = resto;
  const visivel = limparPrompt(resto);
  if (visivel !== restoAnterior) { restoAnterior = visivel; armarSilencio(); } // ainda falando: reinicia a contagem
}

// ---- eventos do reconhecedor ----
function ligarEventos() {
  if (!Modulo || eventosLigados) return;
  eventosLigados = true;
  Modulo.addListener('start', () => { sessao = true; });
  Modulo.addListener('result', (e) => {
    if (ignorar || !iniciada) return;
    const txt = (e && e.results && e.results[0] && e.results[0].transcript) || '';
    falhas = 0;
    if (e.isFinal) { finais = junta(finais, txt); parcial = ''; } else { parcial = txt; }
    avaliar(!!e.isFinal);
  });
  Modulo.addListener('error', (e) => {
    const cod = e && e.error;
    if (cod === 'aborted') return;
    if (cod === 'language-not-supported' && usarLocal) { // o aparelho não tem o português offline: usa a internet
      usarLocal = false;
      sessao = false;
      if (deveEscutar()) agendarInicio(ESPERA_INICIO_MS);
      return;
    }
    if (cod === 'not-allowed' || cod === 'service-not-allowed' || cod === 'language-not-supported') {
      permissao = cod === 'not-allowed' ? false : permissao;
      Alert.alert(
        'Escuta por voz indisponível',
        cod === 'not-allowed'
          ? 'Permita o microfone para o Tracker nas configurações do celular.'
          : 'Este celular não tem reconhecimento de voz em português. Instale ou ative o app "Serviços de fala do Google".'
      );
      definirPreferencia('escutaVoz', false);
      return;
    }
    if (cod !== 'no-speech' && cod !== 'speech-timeout') falhas += 1; // silêncio é normal; o resto usa espera maior entre tentativas
  });
  Modulo.addListener('end', () => {
    sessao = false;
    clearTimeout(timerAborto); timerAborto = null;
    if (!ignorar && modo === 'prompt' && parcial) finais = junta(finais, parcial); // não perde o que estava sendo dito
    parcial = '';
    ignorar = false;
    if (deveEscutar()) agendarInicio(atraso());
  });
}

async function garantirPermissao() {
  if (permissao) return true;
  if (pedindoPermissao) return false;
  pedindoPermissao = true;
  try {
    const r = await Modulo.requestMicrophonePermissionsAsync();
    permissao = !!(r && r.granted);
  } catch (e) {
    permissao = false;
  }
  pedindoPermissao = false;
  if (!permissao) {
    Alert.alert('Microfone bloqueado', 'Para usar a escuta por voz, permita o microfone para o Tracker nas configurações do celular.');
    definirPreferencia('escutaVoz', false);
  }
  return permissao;
}

// Decide o que fazer agora (ligar, pausar ou desligar) conforme a preferência, a permissão, o app e as pausas.
function reavaliar(espera = ESPERA_INICIO_MS) {
  if (!iniciada) return;
  if (!preferenciaLigada()) { pararSessao(); publicar('desligada'); return; }
  if (!Modulo) { publicar('indisponivel', 'Esta versão do app não tem reconhecimento de voz. Instale a versão nova.'); return; }
  if (!disponivel) { publicar('indisponivel', 'Este celular não tem reconhecimento de voz disponível. Instale ou ative o app "Serviços de fala do Google".'); return; }
  if (!permissao) { garantirPermissao().then((ok) => { if (ok) reavaliar(); }); return; }
  if (!appAtivo) { pararSessao(); publicar('pausada', 'Pausada: o app está em segundo plano.'); return; }
  if (motivos.size > 0) { pararSessao(); publicar('pausada', 'Pausada enquanto o assistente grava ou fala.'); return; }
  publicar(modo === 'prompt' || respostaDireta ? 'ouvindo' : 'espera');
  if (!sessao && !timerInicio) agendarInicio(espera);
}

// ---- uso pelo app ----
// Chame uma vez, com a função que recebe a pergunta ouvida. Devolve a função que desliga tudo.
export function iniciarEscuta(aoPerguntar) {
  aoPedido = aoPerguntar;
  iniciada = true;
  appAtivo = AppState.currentState === 'active';
  try { disponivel = !!Modulo && Modulo.isRecognitionAvailable(); } catch (e) { disponivel = !!Modulo; }
  try { usarLocal = PREFERIR_NO_APARELHO && CONTINUO && !!Modulo && !!Modulo.supportsOnDeviceRecognition(); } catch (e) { usarLocal = false; }
  ligarEventos();
  prepararBipe(true);
  const renovarBipe = setInterval(() => { if (modo !== 'prompt') prepararBipe(true); }, 120000); // player sempre "fresco"
  const sub = AppState.addEventListener('change', (estado) => {
    appAtivo = estado === 'active';
    if (appAtivo) prepararBipe(true);
    reavaliar();
  });
  const desassinar = observarPreferencias(() => reavaliar());
  reavaliar();
  return () => {
    iniciada = false;
    clearInterval(renovarBipe);
    sub.remove();
    desassinar();
    pararSessao();
    liberarBipe();
    aoPedido = null;
  };
}

// Depois de uma pergunta do assistente (sim/não, "Está certo?"): abre a escuta para a resposta, sem "Tracker".
// Só funciona com a escuta por voz ligada. Fecha sozinha se ninguém falar.
export function abrirJanelaResposta(ms = 15000) {
  if (!deveEscutar()) return;
  respostaDireta = true;
  clearTimeout(timerJanela);
  timerJanela = setTimeout(() => {
    timerJanela = null;
    if (!respostaDireta) return;
    respostaDireta = false;
    if (modo === 'prompt') { zerarTexto(); reiniciarSessao(); }
    publicar(deveEscutar() ? 'espera' : publico.fase);
  }, ms);
  publicar('ouvindo');
  Vibration.vibrate(150);
  tocarBipeEscuta();
}

// O Assistente chama estas duas quando vai usar o microfone ou o alto-falante.
export function pausarEscuta(motivo) {
  motivos.add(motivo);
  reavaliar();
}
export function retomarEscuta(motivo) {
  if (!motivos.delete(motivo)) return;
  reavaliar(ESPERA_RETOMADA_MS);
}
