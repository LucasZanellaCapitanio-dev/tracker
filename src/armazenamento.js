import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, doc, getDoc, getDocs, setDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { db, obterUid } from './firebase';

// Guarda as tags e as configurações em DOIS lugares:
//  1) no próprio celular (AsyncStorage): rápido e funciona sem internet. É o que o app lê ao abrir;
//  2) no Firebase (Firestore): cópia na nuvem, para não perder os dados.
// Se não houver internet na hora de salvar, o app marca "pendente" e envia tudo na próxima abertura com internet.

const CHAVE_TAGS = 'tracker:tags';
const CHAVE_PREFS = 'tracker:prefs';
const CHAVE_PENDENTE = 'tracker:pendente';
const TEMPO_NUVEM_MS = 8000; // sem resposta da nuvem por esse tempo = considera sem internet

// ---- utilidades ----
async function lerLocal(chave, padrao) {
  try {
    const texto = await AsyncStorage.getItem(chave);
    return texto ? JSON.parse(texto) : padrao;
  } catch (e) {
    return padrao;
  }
}

async function gravarLocal(chave, valor) {
  try { await AsyncStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* disco cheio etc. */ }
}

// Offline, o Firestore não dá erro: a operação fica esperando. Por isso cada chamada tem um limite de tempo.
function comLimite(promessa, ms = TEMPO_NUVEM_MS) {
  return Promise.race([
    promessa,
    new Promise((_, rejeitar) => setTimeout(() => rejeitar(new Error('tempo esgotado')), ms)),
  ]);
}

// O Firestore recusa campos "undefined": esta cópia os remove.
const limpar = (objeto) => JSON.parse(JSON.stringify(objeto));

// ---- caminhos no Firestore ----
const tagsRef = (uid) => collection(db, 'usuarios', uid, 'tags');
const tagRef = (uid, id) => doc(db, 'usuarios', uid, 'tags', id);
const prefsRef = (uid) => doc(db, 'usuarios', uid, 'config', 'preferencias');

// ---- envio para a nuvem, com controle de "pendente" ----
let emAndamento = 0;
let houveFalha = false;

async function enviar(operacao) {
  emAndamento += 1;
  await gravarLocal(CHAVE_PENDENTE, true);
  try {
    const uid = await comLimite(obterUid());
    await comLimite(operacao(uid));
  } catch (e) {
    houveFalha = true; // continua pendente: será reenviado na próxima abertura
  }
  emAndamento -= 1;
  if (emAndamento === 0 && !houveFalha) await gravarLocal(CHAVE_PENDENTE, false);
}

// ---- API usada pelo App ----

// Lê o que está salvo no celular (instantâneo, funciona sem internet).
export async function carregarLocal() {
  return {
    tags: await lerLocal(CHAVE_TAGS, []),
    prefs: await lerLocal(CHAVE_PREFS, null),
  };
}

// Cria ou altera uma tag. `lista` é a lista completa já atualizada.
export function guardarTag(tag, lista) {
  gravarLocal(CHAVE_TAGS, lista);
  return enviar((uid) => setDoc(tagRef(uid, tag.id), limpar(tag)));
}

export function apagarTag(id, lista) {
  gravarLocal(CHAVE_TAGS, lista);
  return enviar((uid) => deleteDoc(tagRef(uid, id)));
}

export function guardarPreferencias(prefs) {
  gravarLocal(CHAVE_PREFS, prefs);
  return enviar((uid) => setDoc(prefsRef(uid), limpar(prefs)));
}

// Manda tudo do celular para a nuvem (usado quando ficou algo pendente).
async function enviarTudo(uid, tags, prefs) {
  const lote = writeBatch(db);
  const naNuvem = await getDocs(tagsRef(uid));
  const locais = new Set(tags.map((t) => t.id));
  naNuvem.docs.forEach((d) => { if (!locais.has(d.id)) lote.delete(d.ref); }); // tags removidas offline
  tags.forEach((t) => lote.set(tagRef(uid, t.id), limpar(t)));
  if (prefs) lote.set(prefsRef(uid), limpar(prefs));
  await lote.commit();
}

// Chamada uma vez ao abrir o app, depois de mostrar os dados locais.
//  - Se ficou algo pendente: o celular manda para a nuvem e devolve null (o que está no celular já vale).
//  - Senão: lê a nuvem, atualiza o celular e devolve { tags, prefs }.
//  - Sem internet: devolve null e o app segue com os dados locais.
export async function sincronizar(tagsLocais, prefsLocais) {
  try {
    const uid = await comLimite(obterUid());
    if (await lerLocal(CHAVE_PENDENTE, false)) {
      await comLimite(enviarTudo(uid, tagsLocais, prefsLocais), 12000);
      houveFalha = false;
      await gravarLocal(CHAVE_PENDENTE, false);
      return null;
    }
    const [snapTags, snapPrefs] = await comLimite(Promise.all([getDocs(tagsRef(uid)), getDoc(prefsRef(uid))]), 12000);
    const tags = snapTags.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => Number(a.criadoEm ?? a.id) - Number(b.criadoEm ?? b.id));
    const prefs = snapPrefs.exists() ? snapPrefs.data() : null;
    await gravarLocal(CHAVE_TAGS, tags);
    if (prefs) await gravarLocal(CHAVE_PREFS, prefs);
    return { tags, prefs };
  } catch (e) {
    return null;
  }
}
