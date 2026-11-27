import { useSyncExternalStore } from 'react';

// Preferências do app, compartilhadas entre as telas (Configurações, TOCAR etc.).
// Ficam em memória enquanto o app está aberto. Quem guarda de verdade (celular + Firebase) é o armazenamento.js:
// o App.js carrega os valores salvos com hidratarPreferencias() e registra aoMudarPreferencias() para salvar cada mudança.
const padrao = {
  vibracao: true,   // VIBRAÇÃO ao tocar a tag
  som: true,        // SOM do rastreador
  escutaVoz: false, // ESCUTA POR VOZ ("Hey Tracker"): desligada até a pessoa ativar
};

let valores = { ...padrao };
const ouvintes = new Set();

export function obterPreferencias() {
  return valores;
}

let aoMudar = null;

// Registra quem deve ser avisado (para salvar) quando a pessoa muda uma preferência.
export function aoMudarPreferencias(funcao) {
  aoMudar = funcao;
}

// Aplica valores já salvos (ao abrir o app). Não dispara o salvamento de novo.
export function hidratarPreferencias(salvas) {
  if (!salvas) return;
  const novas = {};
  Object.keys(padrao).forEach((k) => { if (typeof salvas[k] === 'boolean') novas[k] = salvas[k]; });
  valores = { ...valores, ...novas };
  ouvintes.forEach((f) => f());
}

export function definirPreferencia(chave, valor) {
  if (!(chave in padrao) || valores[chave] === valor) return;
  valores = { ...valores, [chave]: valor }; // objeto novo para o React perceber a mudança
  ouvintes.forEach((f) => f());
  if (aoMudar) aoMudar(valores);
}

// Para quem precisa reagir às mudanças fora de um componente (ex.: a escuta por voz). Devolve a função que cancela.
export function observarPreferencias(f) {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}

function assinar(f) {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}

// Hook: a tela re-renderiza sozinha quando qualquer preferência muda.
export function usePreferencias() {
  return useSyncExternalStore(assinar, obterPreferencias, obterPreferencias);
}