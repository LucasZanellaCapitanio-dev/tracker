// Dados de e-mail e senha ditados ao Assistente. Ficam só na memória (nada é gravado) até serem
// entregues ao formulário de conta, em Configurações, ou descartados.
let rascunho = null; // { modo: 'criar' | 'entrar', email, senha, aguardando }
let entrega = null;

export const obterRascunho = () => rascunho;
export function definirRascunho(r) { rascunho = r; }
export function limparRascunho() { rascunho = null; }
// Move o rascunho para a "entrega": Configurações pega e abre o formulário já preenchido.
// O rascunho continua na memória (a IA ainda pode editar); só é apagado ao fechar o formulário (limparRascunho).
export function entregarRascunho() { entrega = rascunho ? { ...rascunho } : null; avisarEntrega(); }
// Guarda o que a pessoa já preencheu ao sair das Configurações (sem avisar ninguém): volta ao reabrir.
export function guardarParaReabrir(r) { rascunho = r; entrega = { ...r }; }
// Configurações, se já estiver aberta, preenche na hora quando o Assistente entrega algo.
const ouvintesEntrega = new Set();
export function aoEntregar(f) { ouvintesEntrega.add(f); return () => ouvintesEntrega.delete(f); }
function avisarEntrega() { ouvintesEntrega.forEach((f) => { try { f(); } catch (e) { /* ignora */ } }); }
// Pedido de "entrar com o Google": Configurações abre a lista de contas do Google sozinha.
export function entregarGoogle() { entrega = { modo: 'google' }; avisarEntrega(); }
export function consumirEntrega() { const e = entrega; entrega = null; return e; }
