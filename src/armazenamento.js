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
const CHAVE_SEM_NUVEM = 'tracker:semNuvem';
const TEMPO_NUVEM_MS = 8000; // sem resposta da nuvem por esse tempo = considera sem internet

// ---- utilidades ----
async function lerLocal(chave, padrao) {
  try {
    const texto = await AsyncStorage.getItem(chave);
    return texto ? JSON.parse(texto) : padrao;
  } catch (e) {
    console.warn('AsyncStorage (ler):', e && e.message);
    return padrao;
  }
}

async function gravarLocal(chave, valor) {
  try { await AsyncStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { console.warn('AsyncStorage (gravar):', e && e.message); }
}

// Offline, o Firestore não dá erro: a operação fica esperando. Por isso cada chamada tem um limite de tempo.
function comLimite(promessa, ms = TEMPO_NUVEM_MS) {
  return Promise.race([
    promessa,
    new Promise((_, rejeitar) => setTimeout(() => rejeitar(new Error('tempo esgotado')), ms)),
  ]);
}

// Grava no celular e AVISA se falhar (o bipe de "concluído" depende só disso, não da nuvem).
async function gravarLocalOuFalhar(chave, valor) {
  await AsyncStorage.setItem(chave, JSON.stringify(valor));
}

// "Só neste celular": depois de SAIR ou EXCLUIR a conta, nada é enviado à nuvem (e nenhum usuário anônimo novo é criado)
// até a pessoa criar uma conta ou entrar em uma. Isso garante que excluir a conta apaga mesmo a nuvem.
async function nuvemLigada() {
  try { return (await AsyncStorage.getItem(CHAVE_SEM_NUVEM)) !== '1'; } catch (e) { return true; }
}
export async function definirSemNuvem(valor) {
  try {
    if (valor) await AsyncStorage.setItem(CHAVE_SEM_NUVEM, '1');
    else await AsyncStorage.removeItem(CHAVE_SEM_NUVEM);
  } catch (e) { console.warn('AsyncStorage (semNuvem):', e && e.message); }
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
  if (!(await nuvemLigada())) return; // sem conta e sem nuvem: fica só no celular
  emAndamento += 1;
  await gravarLocal(CHAVE_PENDENTE, true);
  try {
    const uid = await comLimite(obterUid());
    await comLimite(operacao(uid));
  } catch (e) {
    console.warn('Firebase (envio):', e && e.message); // sem internet ou Firebase mal configurado
    houveFalha = true; // continua pendente: será reenviado na próxima abertura
  }
  emAndamento -= 1;
  if (emAndamento === 0 && !houveFalha) await gravarLocal(CHAVE_PENDENTE, false);
}

// A nuvem trabalha em segundo plano: quem chamou não espera por ela (sem internet levaria até 8 s).
const naNuvem = (operacao) => { enviar(operacao).catch(() => {}); };

// ---- API usada pelo App ----

// Lê o que está salvo no celular (instantâneo, funciona sem internet).
export async function carregarLocal() {
  const tags = await lerLocal(CHAVE_TAGS, []);
  const prefs = await lerLocal(CHAVE_PREFS, null);
  console.log(`[armazenamento] lido do celular: ${tags.length} tag(s), preferências ${prefs ? 'salvas' : 'nunca salvas'}`);
  return { tags, prefs };
}

// Cria ou altera uma tag. `lista` é a lista completa já atualizada.
// As três funções abaixo terminam assim que o celular grava (e dão erro se ele falhar); a nuvem vai depois.
export async function guardarTag(tag, lista) {
  await gravarLocalOuFalhar(CHAVE_TAGS, lista);
  naNuvem((uid) => setDoc(tagRef(uid, tag.id), limpar(tag)));
}

export async function apagarTag(id, lista) {
  await gravarLocalOuFalhar(CHAVE_TAGS, lista);
  naNuvem((uid) => deleteDoc(tagRef(uid, id)));
}

export async function guardarPreferencias(prefs) {
  await gravarLocalOuFalhar(CHAVE_PREFS, prefs);
  naNuvem((uid) => setDoc(prefsRef(uid), limpar(prefs)));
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

// ---- CONTA (login opcional) ----
// Lê tudo o que a conta atual tem na nuvem.
export async function lerNuvem() {
  const uid = await comLimite(obterUid());
  const [snapTags, snapPrefs] = await comLimite(Promise.all([getDocs(tagsRef(uid)), getDoc(prefsRef(uid))]), 12000);
  const tags = snapTags.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => Number(a.criadoEm ?? a.id) - Number(b.criadoEm ?? b.id));
  return { tags, prefs: snapPrefs.exists() ? snapPrefs.data() : null };
}

// Manda para a conta atual o que está no celular (a nuvem passa a ser igual ao celular).
export async function espelharNaNuvem(tags, prefs) {
  if (!(await nuvemLigada())) return; // saiu ou excluiu a conta: não cria usuário anônimo nem sobe cópia
  const uid = await comLimite(obterUid());
  await comLimite(enviarTudo(uid, tags, prefs), 12000);
  if (emAndamento === 0) {
    houveFalha = false;
    await gravarLocal(CHAVE_PENDENTE, false);
  }
}

// Apaga da nuvem tudo o que pertence a esse usuário (tags e preferências). Só funciona estando logado como ele.
export async function apagarDadosNuvem(uid) {
  const snap = await comLimite(getDocs(tagsRef(uid)), 12000);
  const lote = writeBatch(db);
  snap.docs.forEach((d) => lote.delete(d.ref));
  lote.delete(prefsRef(uid));
  await comLimite(lote.commit(), 12000);
}

// Depois de ENTRAR em uma conta. `passar` = a pessoa quer levar para a conta os dados do celular (de visitante).
//  - passar: junta as tags do celular com as da conta (se o id repete, vale a do celular) e sobe tudo;
//  - não passar: o celular passa a ter só o que está na conta; as tags de visitante são descartadas.
// Devolve { tags, prefs }: o que o App deve mostrar agora. Se der erro, nada muda no celular.
export async function conciliarAposEntrar(tagsLocais, prefsLocais, passar) {
  const nuvem = await lerNuvem(); // primeiro lê a conta: se falhar aqui, o celular continua intacto
  if (!passar) {
    await gravarLocal(CHAVE_TAGS, nuvem.tags);
    if (nuvem.prefs) await gravarLocal(CHAVE_PREFS, nuvem.prefs);
    return { tags: nuvem.tags, prefs: nuvem.prefs };
  }
  const ids = new Set(tagsLocais.map((t) => t.id));
  const tags = [...tagsLocais, ...nuvem.tags.filter((t) => !ids.has(t.id))]
    .sort((a, c) => Number(a.criadoEm ?? a.id) - Number(c.criadoEm ?? c.id));
  await gravarLocal(CHAVE_TAGS, tags);
  await espelharNaNuvem(tags, prefsLocais);
  return { tags, prefs: null };
}

// Chamada uma vez ao abrir o app, depois de mostrar os dados locais.
// REGRA: o celular manda. A nuvem é só uma cópia de segurança.
//  - Se o celular já tem algo salvo: manda tudo para a nuvem (espelho) e devolve null. Nunca apaga o que está no celular.
//  - Se o celular não tem nada salvo (primeira abertura ou app reinstalado): tenta restaurar da nuvem.
//  - Sem internet ou com erro no Firebase: devolve null e o app segue com os dados do celular.
export async function sincronizar(tagsLocais, prefsLocais, aindaValido = () => true) {
  try {
    if (!(await nuvemLigada())) return null;
    const temLocal =
      (await AsyncStorage.getItem(CHAVE_TAGS)) !== null || (await AsyncStorage.getItem(CHAVE_PREFS)) !== null;
    // Com dados no celular, só reenvia se ficou algo pendente (sem internet na última vez). Sem a marca (app antigo), envia uma vez.
    if (temLocal && (await lerLocal(CHAVE_PENDENTE, null)) === false) return null;
    const uid = await comLimite(obterUid());

    if (temLocal) {
      await comLimite(enviarTudo(uid, tagsLocais, prefsLocais), 12000);
      if (emAndamento === 0) {
        houveFalha = false;
        await gravarLocal(CHAVE_PENDENTE, false);
      }
      return null;
    }

    // Nada salvo no celular: busca na nuvem.
    const [snapTags, snapPrefs] = await comLimite(Promise.all([getDocs(tagsRef(uid)), getDoc(prefsRef(uid))]), 12000);
    const tags = snapTags.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => Number(a.criadoEm ?? a.id) - Number(b.criadoEm ?? b.id));
    const prefs = snapPrefs.exists() ? snapPrefs.data() : null;
    if (!aindaValido() || (tags.length === 0 && !prefs)) return null; // nuvem vazia ou a pessoa já mexeu: não mexe no celular
    if (tags.length) await gravarLocal(CHAVE_TAGS, tags);
    if (prefs) await gravarLocal(CHAVE_PREFS, prefs);
    return { tags, prefs };
  } catch (e) {
    console.warn('Firebase (sincronizar):', e && e.message);
    return null;
  }
}