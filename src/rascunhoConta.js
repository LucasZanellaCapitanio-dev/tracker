// Dados de e-mail e senha ditados ao Assistente. Ficam só na memória (nada é gravado) até serem
// entregues ao formulário de conta, em Configurações, ou descartados.
let rascunho = null; // { modo: 'criar' | 'entrar', email, senha, aguardando }
let entrega = null;

export const obterRascunho = () => rascunho;
export function definirRascunho(r) { rascunho = r; }
export function limparRascunho() { rascunho = null; }
// Move o rascunho para a "entrega": Configurações pega e abre o formulário já preenchido.
export function entregarRascunho() { entrega = rascunho; rascunho = null; }
export function consumirEntrega() { const e = entrega; entrega = null; return e; }
