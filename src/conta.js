import { useSyncExternalStore } from 'react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  EmailAuthProvider,
  linkWithCredential,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
  deleteUser,
  sendPasswordResetEmail,
  sendEmailVerification,
  onAuthStateChanged,
  initializeAuth,
  getAuth,
  inMemoryPersistence,
} from 'firebase/auth';
import { auth, obterUid } from './firebase';
import { apagarDadosNuvem } from './armazenamento';

// LOGIN OPCIONAL (e-mail e senha). Sem conta, o app usa um usuário anônimo do Firebase (como antes).
//  - CRIAR conta: o usuário anônimo atual é "promovido" a conta (mesmo id), então os dados que já estão
//    na nuvem continuam no lugar. Funciona só com JavaScript, sem build novo.
//  - ENTRAR em conta existente (ex.: app reinstalado): troca para essa conta e o armazenamento.js
//    traz ou junta os dados.
//  - SAIR: volta a ser anônimo; os dados continuam no celular e na conta.
//  - EXCLUIR: apaga a conta e a cópia dela na nuvem (as tags continuam no celular).
// No console do Firebase: Authentication > Sign-in method > E-mail/senha precisa estar ATIVADO.

// ---- estado: null (sem conta) ou { email } ----
let conta = null;
const ouvintes = new Set();
function atualizar() {
  const u = auth.currentUser;
  const email = u && !u.isAnonymous ? u.email || '' : null;
  if ((conta && conta.email) === email) return;
  conta = email === null ? null : { email };
  ouvintes.forEach((f) => f());
}
onAuthStateChanged(auth, atualizar);
const assinar = (f) => { ouvintes.add(f); return () => ouvintes.delete(f); };
export const obterConta = () => conta;
export function useConta() {
  return useSyncExternalStore(assinar, obterConta, obterConta);
}

// ---- mensagens de erro em português ----
export function traduzirErro(e) {
  switch (e && e.code) {
    case 'auth/invalid-email': return 'E-mail inválido. Confira se digitou certo.';
    case 'auth/email-already-in-use': return 'Já existe uma conta com esse e-mail. Use JÁ TENHO CONTA.';
    case 'auth/credential-already-in-use': return 'Esse e-mail já está em outra conta. Use JÁ TENHO CONTA.';
    case 'auth/weak-password': return 'Senha curta demais. O Firebase exige pelo menos 6 caracteres.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found': return 'E-mail ou senha incorretos.';
    case 'auth/too-many-requests': return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
    case 'auth/requires-recent-login': return 'Por segurança, saia da conta, entre de novo e repita.';
    case 'auth/network-request-failed': return 'Sem internet. Conecte-se e tente de novo.';
    case 'auth/operation-not-allowed': return 'Login por e-mail ainda não foi ativado no Firebase (Authentication > Sign-in method > E-mail/senha).';
    default: return 'Não foi possível concluir. Tente de novo.';
  }
}

const limpoEmail = (s) => (s || '').trim();

export async function criarConta(email, senha) {
  await obterUid(); // garante que existe o usuário anônimo atual
  const u = auth.currentUser;
  if (!u) throw new Error('sem usuário');
  if (!u.isAnonymous) return u.uid; // já tem conta
  const r = await linkWithCredential(u, EmailAuthProvider.credential(limpoEmail(email), senha));
  atualizar();
  try { await sendEmailVerification(r.user); } catch (e) { /* o e-mail de confirmação é só um extra */ }
  return r.user.uid;
}

// Confere e-mail e senha SEM trocar de usuário (usa um login temporário, só na memória).
// Serve para só apagar os dados de visitante depois de saber que a senha está certa.
let authTemp = null;
export async function verificarCredenciais(email, senha) {
  if (!authTemp) {
    const nome = 'verificacao';
    const appTemp = getApps().find((a) => a.name === nome) || initializeApp(getApp().options, nome);
    try { authTemp = initializeAuth(appTemp, { persistence: inMemoryPersistence }); } catch (e) { authTemp = getAuth(appTemp); }
  }
  await signInWithEmailAndPassword(authTemp, limpoEmail(email), senha);
  try { await signOut(authTemp); } catch (e) { /* só memória */ }
}

// Apaga da nuvem a cópia do usuário anônimo (visitante) e o próprio usuário. Chamar ANTES de entrar na conta.
export async function limparVisitante() {
  const u = auth.currentUser;
  if (!u || !u.isAnonymous) return;
  await apagarDadosNuvem(u.uid);
  try { await deleteUser(u); } catch (e) { /* sobra só um usuário vazio, sem dados */ }
  atualizar();
}

export async function entrarConta(email, senha) {
  await auth.authStateReady();
  const r = await signInWithEmailAndPassword(auth, limpoEmail(email), senha);
  atualizar();
  return r.user.uid;
}

export async function sairConta() {
  await signOut(auth);
  atualizar();
}

export async function recuperarSenha(email) {
  await sendPasswordResetEmail(auth, limpoEmail(email));
}

// Exclui a conta atual: confirma a senha, apaga os dados dela na nuvem e depois a conta.
export async function excluirConta(senha) {
  const u = auth.currentUser;
  if (!u || u.isAnonymous || !u.email) throw new Error('sem conta');
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, senha));
  await apagarDadosNuvem(u.uid);
  await deleteUser(u);
  atualizar();
}
