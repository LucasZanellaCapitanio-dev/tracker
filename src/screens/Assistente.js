import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, Keyboard, Platform, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';
import ConfirmarRemocao from './ConfirmarRemocao';
import { limparEmail, limparSenha, extrairAcoes, achar, montarContexto, iconeDe, limparNome, norm, ICONES, soletrar, campoDe, trocarCaractere, inserirApos, apagarCaractere, substituirTrecho } from '../acoes';
import { pausarSom, retomarSom, buscarProximos, descreverProximidade } from '../bluetooth';
import { obterConta } from '../conta';
import { obterRascunho, definirRascunho, limparRascunho, entregarRascunho, entregarGoogle } from '../rascunhoConta';
import { cores, raio, fonte } from '../theme';
import { pausarEscuta, retomarEscuta, abrirJanelaResposta } from '../escuta';
import { ajudaDe } from '../ajudaFuncoes';

// Gravação em voz mono e mais leve (melhor para reconhecer fala)
const GRAVACAO = { ...RecordingPresets.HIGH_QUALITY, sampleRate: 16000, numberOfChannels: 1, bitRate: 64000 };

// >>> TROQUE pelo endereço que o Render mostrou (sem barra no final) <<<
const API = 'https://tracker-servidor.onrender.com';
const SAUDACAO = 'Olá! Sou o assistente do Tracker. Como posso ajudar?';

// Controle da escuta por voz ("Hey Tracker"): ela pausa enquanto o app fala ou grava, para não ouvir a si mesmo.
let falaAtual = 0;       // identifica a fala em andamento (uma fala nova invalida os avisos da anterior)
let ultimaBusca = { t: 0, lista: [] }; // aparelhos achados na última busca por voz (para "adicionar o aparelho X")
let ultimoPedido = 0;    // id do último pedido por voz já enviado (evita reenviar ao voltar para a tela)

// ---------- NAVEGAÇÃO POR PEDIDO (texto ou voz) ----------
// ids iguais aos de tela do App.js
const NOMES_TELAS = { config: 'Configurações', inicio: 'Início', como: 'Como usar', adicionar: 'Adicionar tag' };

const DESTINOS = [
  { id: 'config', re: /\b(configurac\w*|ajustes?|opcoes)\b/ },
  { id: 'como', re: /\b(como usar|tutorial|instrucoes|tela de ajuda)\b/ },
  { id: 'adicionar', re: /\b(adicion\w*|nova|novo|cadastr\w*)\s+(uma\s+|um\s+)?(tag|aparelho|dispositivo)\b/ },
  { id: 'inicio', re: /\b(inicio|tela inicial|principal|home|voltar)\b/ },
];
const VERBO_IR = /\b(ir|va|vai|vamos|abr\w*|ver|mostr\w*|naveg\w*|lev\w*|troc\w*|mud\w*|quero|acess\w*|entr\w*)\b/;

const normalizar = (txt) => (txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();

// Devolve o id da tela pedida ("quero ir para as configurações") ou null.
// Exige um verbo de ir/abrir, ou uma frase curta só com o nome da tela.
function destinoDe(txt) {
  const n = normalizar(txt);
  if (!n) return null;
  if (/^(como|o que|qual|quais|por que|onde|quando)\b/.test(n)) return null; // pergunta: deixa a IA responder
  const achado = DESTINOS.find((d) => d.re.test(n));
  if (!achado) return null;
  if (achado.id === 'adicionar' && /\b(chamad\w*|nome|icone)\b/.test(n)) return null; // tem nome/ícone: a IA cuida
  const curta = n.split(' ').length <= 3;
  return VERBO_IR.test(n) || curta ? achado.id : null;
}

// "adicionar uma tag", "cadastrar aparelho"... Tratado no app: procura os aparelhos e LÊ a lista (sem abrir a tela de busca).
function pedeAdicionar(txt) {
  const n = normalizar(txt);
  if (!n || n.split(' ').length > 14) return false;
  if (/\b(conta|google|gmail|remov\w*|apag\w*|exclu\w*|renome\w*)\b/.test(n)) return false;
  return /\b(adicion\w*|cadastr\w*|cri\w*|conect\w*|parear|nova|novo)\s+(uma\s+|um\s+|a\s+|o\s+)?(nova\s+|novo\s+)?(tag|tags|aparelho|dispositivo|chaveiro|rastreador)\b/.test(n);
}
function presetDaFala(txt) {
  const m = (txt || '').match(/(?:chamad[ao]|de nome|com o nome|com nome|nome)\s+(?:de\s+|do\s+|da\s+)?(.+)$/i);
  return m ? limparNome(m[1].replace(/[.!?]+$/, '')) : '';
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// Mensagens de aviso/erro não contam como "última resposta" para repetir.
const ehAviso = (t) => /^(Erro|Sem permissão|Gravação muito curta|Falha|Não consegui|Seu celular não tem voz|O áudio ficou)/.test(t);

// "repete", "repita", "de novo", "não entendi"... (só em frases curtas, para não confundir com perguntas)
function pedeRepeticao(txt) {
  const n = (txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z\s]/g, ' ').trim();
  const palavras = n.split(/\s+/).filter(Boolean);
  return palavras.length > 0 && palavras.length <= 6 && /\b(repet\w*|repita\w*|de novo|outra vez|nao entendi|nao ouvi)\b/.test(n) && !/\b(toc\w*|remov\w*|medi\w*|adicion\w*)\b/.test(n);
}

function ultimaResposta(lista) {
  for (let i = lista.length - 1; i >= 0; i--) {
    if (lista[i].role === 'assistant' && !ehAviso(lista[i].content)) return lista[i].fala ?? lista[i].content;
  }
  return SAUDACAO;
}

function Balao({ role, children, onRepetir }) {
  const robo = role !== 'user';
  return (
    <View style={[s.balao, robo ? s.balaoRobo : s.balaoUsuario]}>
      <View style={s.balaoTopo}>
        <MaterialCommunityIcons name={robo ? 'robot-happy-outline' : 'account'} size={48} color={cores.texto} />
        {robo && onRepetir ? (
          <TouchableOpacity style={s.repetirBalao} onPress={onRepetir} accessibilityRole="button" accessibilityLabel="Repetir esta resposta em voz alta">
            <MaterialCommunityIcons name="volume-high" size={30} color={cores.texto} />
            <Text style={s.repetirBalaoTexto}>REPETIR</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <Text style={s.balaoTexto}>{children}</Text>
    </View>
  );
}

export default function Assistente({ visivel = true, onMensagem, onNavegar, pedido, tags = [], toque, onAdicionar, onCriarTag, onEditarTag, onRemoverTag }) {
  const [msgs, setMsgs] = useState([]);
  const [texto, setTexto] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [voz, setVoz] = useState(true);
  const [gravando, setGravando] = useState(false);
  const inicio = useRef(0);
  const gravador = useAudioRecorder(GRAVACAO);
  const timerNav = useRef(null);
  const rolagem = useRef(null);
  const raiz = useRef(null);
  const [alturaTeclado, setAlturaTeclado] = useState(0); // quanto do fim da tela o teclado cobre
  const [remocao, setRemocao] = useState(null); // tag que a IA pediu para remover, esperando o "sim"
  // Valores sempre atuais para as ações assíncronas (medir distância, confirmar remoção).
  const tagsRef = useRef(tags); tagsRef.current = tags;
  const toqueRef = useRef(toque); toqueRef.current = toque;
  const remocaoRef = useRef(null); remocaoRef.current = remocao;
  const esperaRespRef = useRef(false); // a última fala é uma pergunta (sim/não): ao terminar, abre a escuta para a resposta
  const pedidosRef = useRef([]);       // últimas frases da pessoa (para decidir entre criar conta e entrar)
  const vozRef = useRef(true); vozRef.current = voz;
  const visivelRef = useRef(visivel); visivelRef.current = visivel;
  const adicaoRef = useRef(null); // adição de tag por voz em andamento: { etapa: 'qual' | 'nome', lista, ap, preset }
  const montado = useRef(true);
  useEffect(() => () => { montado.current = false; limparRascunho(); retomarSom('assistente'); retomarSom('fala'); }, []);
  const buscando = useRef(false);
  // O beep do rastreamento fica mudo enquanto a conversa com a IA acontece e volta sozinho depois.
  const pedidoPendente = !!pedido && pedido.id !== ultimoPedido;
  useEffect(() => {
    if (carregando || gravando || pedidoPendente) pausarSom('assistente'); else retomarSom('assistente');
  }, [carregando, gravando, pedidoPendente]);

  // No Android moderno a tela não encolhe sozinha com o teclado. Aqui mede quanto o teclado cobre da tela
  // (já descontando a barra de navegação do app, que fica embaixo) e sobe a barra de digitar na mesma medida.
  useEffect(() => {
    const abrir = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      const topoTeclado = e.endCoordinates.screenY;
      if (!raiz.current) return;
      raiz.current.measureInWindow((x, y, w, h) => {
        setAlturaTeclado(Math.max(0, Math.round(y + h - topoTeclado)));
        setTimeout(() => rolagem.current?.scrollToEnd({ animated: true }), 50);
      });
    });
    const fechar = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setAlturaTeclado(0));
    return () => { abrir.remove(); fechar.remove(); };
  }, []);

  // se a pessoa sair da tela sozinha antes da navegação automática, cancela
  useEffect(() => () => clearTimeout(timerNav.current), []);

  // se sair da tela no meio de uma gravação, devolve o microfone para a escuta por voz
  useEffect(() => () => retomarEscuta('gravando'), []);

  // O Assistente fica ativo em segundo plano (o chat se mantém até fechar o app). Se a pessoa sair da tela
  // no meio de uma gravação, ela é cancelada e o microfone volta para a escuta por voz.
  useEffect(() => {
    if (visivel || !gravando) return;
    (async () => {
      try { await gravador.stop(); } catch (e) { /* já parado */ }
      try { await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }); } catch (e) { /* segue */ }
      setGravando(false);
      retomarEscuta('gravando');
    })();
  }, [visivel]);

  // Resposta que chegou com a tela fechada: avisa o App (faixa curta embaixo), sem trocar de tela.
  useEffect(() => {
    const u = msgs[msgs.length - 1];
    if (u && u.role === 'assistant' && !visivelRef.current && onMensagem) onMensagem(u.content);
  }, [msgs]);

  // Pergunta ouvida pelo "Hey Tracker": envia assim que o Assistente estiver livre.
  const enviarRef = useRef(null);
  enviarRef.current = enviar;
  useEffect(() => {
    if (!pedido || pedido.id === ultimoPedido || carregando || gravando) return;
    ultimoPedido = pedido.id;
    enviarRef.current(pedido.texto);
  }, [pedido, carregando, gravando]);

  // Vai para outra tela depois de mostrar (e falar) a frase, para dar tempo de ler/ouvir
  function irPara(id) {
    clearTimeout(timerNav.current);
    timerNav.current = setTimeout(() => onNavegar && onNavegar(id), 2200);
  }

  function contextoAtual() {
    const t = toqueRef.current;
    let c = montarContexto(tagsRef.current, t.tocandoId, t.status);
    const co = obterConta();
    c += co ? ` Conta: conectado em ${co.email}.` : ' Conta: sem login (visitante).';
    const r = obterRascunho();
    if (r) c += ` Rascunho da conta (modo ${r.modo}): e-mail ${r.email ? r.email.length + ' caracteres' : 'vazio'}, senha ${r.senha ? r.senha.length + ' caracteres' : 'vazia'}${r.aguardando ? ', aguardando confirmação' : ''}.`;
    if (Date.now() - ultimaBusca.t < 300000 && ultimaBusca.lista.length) {
      c += ` Aparelhos achados na última busca: ${ultimaBusca.lista.map((d, i) => `${i + 1}) "${limparNome(d.nome)}"`).join('; ')}.`;
    }
    return c;
  }

  const semSegredo = (arr) => arr.slice(-20).map(({ role, content }) => ({ role, content })); // só as últimas 20 vão ao servidor

  function depois(fn) {
    clearTimeout(timerNav.current);
    timerNav.current = setTimeout(fn, 2200);
  }

  function anunciar(texto, quandoLivre, pergunta) {
    if (!montado.current) return;
    setMsgs((m) => [...m, { role: 'assistant', content: texto }]);
    if (!vozRef.current) return;
    if (!quandoLivre) { falarTexto(texto); return; }
    (async () => { // espera a fala anterior terminar para não cortá-la
      for (let i = 0; i < 20; i++) {
        try { if (!(await Speech.isSpeakingAsync())) break; } catch { break; }
        await esperar(300);
      }
      if (montado.current) { if (pergunta) esperaRespRef.current = true; falarTexto(texto); } // só marca a pergunta agora, para a fala anterior não abrir a escuta antes da hora
    })();
  }

  // Toca a tag (se ainda não toca) e espera o app medir a distância.
  async function medir(tag) {
    if (toqueRef.current.tocandoId !== tag.id) toqueRef.current.alternar(tag);
    const ini = Date.now();
    while (montado.current && Date.now() - ini < 15000) {
      await esperar(500);
      const { tocandoId, status } = toqueRef.current;
      if (tocandoId === tag.id && status.distancia) {
        anunciar(`A tag ${tag.nome} está ${status.distancia}. Ela continua tocando. Diga parar para encerrar.`, true);
        return;
      }
      if ((tocandoId !== tag.id && Date.now() - ini > 3000) || (tocandoId === tag.id && ['sem_sinal', 'perdido'].includes(status.tipo))) break;
    }
    if (montado.current) anunciar(`Não consegui medir a distância da tag ${tag.nome}. Aproxime-a do celular e confira se está ligada.`, true);
  }

  // Procura aparelhos BLE por perto e lê os nomes (os que ainda não são tags).
  async function buscar(preset) {
    if (buscando.current) return;
    buscando.current = true;
    try {
      const parou = !!toqueRef.current.tocandoId;
      if (parou) toqueRef.current.parar(); // a busca e o toque usam o mesmo scanner
      const r = await buscarProximos(6000);
      if (!montado.current) return;
      const pre = parou ? 'Parei o toque para procurar. ' : '';
      if (r.erro) {
        const m = { indisponivel: 'O Bluetooth não está disponível nesta versão do app.', permissao: 'Permita o Bluetooth para o Tracker nas permissões do celular.', desligado: 'O Bluetooth está desligado. Ligue e peça de novo.', busca: 'Não consegui procurar. Confira se a localização do celular está ligada.' };
        anunciar(pre + m[r.erro], true);
        return;
      }
      const ja = (id) => tagsRef.current.some((t) => t.deviceId && String(t.deviceId).toUpperCase() === String(id).toUpperCase());
      const nomeados = r.lista.filter((d) => d.nome).sort((a, b) => (b.rssi ?? -999) - (a.rssi ?? -999));
      const novos = nomeados.filter((d) => !ja(d.id)).slice(0, 8);
      const semNome = r.lista.length - nomeados.length;
      ultimaBusca = { t: Date.now(), lista: novos };
      let t;
      let pergunta = false;
      if (!novos.length) {
        adicaoRef.current = null;
        t = 'Não achei aparelhos com nome para cadastrar. Aproxime a tag do celular e peça de novo.';
        if (semNome > 0) t += ` Também achei ${semNome} sem nome.`;
      } else {
        const item = (d, k) => `${novos.length > 1 ? k + 1 + ', ' : ''}${limparNome(d.nome)}${d.rssi != null ? ', ' + descreverProximidade(d.rssi) : ''}`;
        const lista = novos.map(item).join('. ');
        const como = preset && preset.nome ? ` como ${preset.nome}` : '';
        t = novos.length === 1
          ? `Achei 1 aparelho: ${lista}. Quer adicionar esse${como}? Diga sim ou não.`
          : `Achei ${novos.length} aparelhos. ${lista}. Qual você quer adicionar${como}? Diga o número ou o nome.`;
        if (semNome > 0) t += ` Também achei ${semNome} sem nome.`;
        adicaoRef.current = { etapa: 'qual', lista: novos, preset: preset || null };
        pergunta = true; // ao terminar de falar a lista, abre a escuta para a resposta
      }
      anunciar(pre + t, true, pergunta);
    } finally {
      buscando.current = false;
    }
  }

  // ---- adicionar tag por voz depois da busca: lê os aparelhos, pergunta qual e pede o nome ----
  const NUMEROS = { um: 1, uma: 1, primeiro: 1, primeira: 1, dois: 2, duas: 2, segundo: 2, segunda: 2, tres: 3, terceiro: 3, terceira: 3, quatro: 4, quarto: 4, quarta: 4, cinco: 5, quinto: 5, quinta: 5, seis: 6, sexto: 6, sexta: 6, sete: 7, setimo: 7, setima: 7, oito: 8, oitavo: 8, oitava: 8 };

  const nz = (x) => (x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim(); // como normalizar, mas mantém os números ("Tag 1" x "Tag 2")
  function escolherAparelho(txt, lista) {
    const n = nz(txt);
    const porNome = lista.findIndex((d) => { const nd = nz(limparNome(d.nome)); return nd && (n.includes(nd) || (n.length > 2 && nd.includes(n))); });
    if (porNome >= 0) return porNome;
    const dig = n.match(/\b([1-8])\b/);
    if (dig && Number(dig[1]) <= lista.length) return Number(dig[1]) - 1;
    const pal = n.split(' ').find((p) => NUMEROS[p] && NUMEROS[p] <= lista.length);
    return pal ? NUMEROS[pal] - 1 : -1;
  }

  function nomeDaFala(txt) {
    let n = (txt || '').trim();
    n = n.replace(/^(o\s+)?nome\s+(é|e|será|sera)?\s*/i, '').replace(/^(chama(r)?|chame)(\s+de)?\s+/i, '').replace(/^(de|do|da)\s+/i, '');
    return limparNome(n);
  }

  function pergunta2(texto) { esperaRespRef.current = true; anunciar(texto, true); }

  function criarPorVoz(ap, nome, icone) {
    adicaoRef.current = null;
    const igual = tagsRef.current.find((t) => t.deviceId && String(t.deviceId).toUpperCase() === String(ap.id).toUpperCase());
    if (igual) { anunciar(`Esse aparelho já está cadastrado como ${igual.nome}.`); return; }
    if (!onCriarTag) { depois(() => onAdicionar && onAdicionar(nome, icone, { id: ap.id, nome: ap.nome })); return; }
    const nova = onCriarTag(nome || limparNome(ap.nome), icone, { id: ap.id, nome: ap.nome });
    anunciar(`Pronto. A tag ${nova.nome} foi criada. Se quiser trocar o ícone, é só pedir.`);
  }

  function tratarAdicao(txt) {
    const ad = adicaoRef.current;
    if (!ad) return false;
    const n = normalizar(txt);
    if (/adicion|cadastr|remov|renome|toca|para de tocar|configura|conta|google/.test(n) || n.split(' ').length > 8) { adicaoRef.current = null; return false; } // outro assunto
    if (/^(cancela\w*|deixa|esquece|nenhum\w*|nao quero|nao)\b/.test(n)) { adicaoRef.current = null; anunciar('Tudo bem, não adicionei nenhuma tag.'); return true; }
    if (ad.etapa === 'qual') {
      let idx = escolherAparelho(txt, ad.lista);
      if (idx < 0 && ad.lista.length === 1 && /^(sim|esse|isso|pode|quero|claro|certo)\b/.test(n)) idx = 0;
      if (idx < 0) { pergunta2('Não entendi qual. Diga o número ou o nome do aparelho, ou diga cancelar.'); return true; }
      const ap = ad.lista[idx];
      if (ad.preset && ad.preset.nome) { criarPorVoz(ap, ad.preset.nome, ad.preset.icone); return true; }
      adicaoRef.current = { etapa: 'nome', ap, preset: ad.preset };
      pergunta2(`Qual nome você quer dar à tag ${limparNome(ap.nome)}?`);
      return true;
    }
    const nome = nomeDaFala(txt);
    if (!nome) { pergunta2('Não entendi o nome. Diga de novo, por favor.'); return true; }
    criarPorVoz(ad.ap, nome, ad.preset && ad.preset.icone);
    return true;
  }

  // Texto de conferência: o e-mail aparece escrito; a senha só é soletrada em voz (a tela mostra "oculta").
  function mensagemConta(r, campos) {
    const mostra = [];
    const fala = [];
    if (campos.has('email') && r.email) { mostra.push(`E-mail: ${r.email}.`); fala.push(`E-mail: ${soletrar(r.email)}.`); }
    if (campos.has('senha') && r.senha) { mostra.push(`Senha: oculta, ${r.senha.length} caracteres.`); fala.push(`Senha: ${soletrar(r.senha)}.`); }
    const faltando = [!r.email && 'o e-mail', !r.senha && 'a senha'].filter(Boolean);
    const fim = faltando.length ? ` Falta dizer ${faltando.join(' e ')}.` : ' Está certo? Diga sim para preencher, ou diga o que trocar.';
    return { content: mostra.join(' ') + fim, fala: fala.join(' ') + fim };
  }

  function anunciarConta(r, campos) {
    const m = mensagemConta(r, campos);
    setMsgs((l) => [...l, { role: 'assistant', content: m.content, fala: m.fala }]);
    esperaRespRef.current = true;
    if (vozRef.current) falarTexto(m.fala);
  }

  // Decide "criar conta" x "já tenho conta" pelo que a PESSOA disse (mais confiável que a escolha da IA).
  function detectarModo(textos) {
    for (const t of textos || []) {
      const n = normalizar(t);
      if (/\b(criar|crie|cria|criando|nova conta|abrir (uma )?conta|cadastr\w*|primeira vez|nao tenho (uma )?conta|ainda nao tenho|sem conta)\b/.test(n)) return 'criar';
      if (/\b(ja tenho|tenho (uma )?conta|minha conta|entrar|entra|entre|logar|login|acessar|ja sou cadastrado|ja me cadastrei)\b/.test(n)) return 'entrar';
    }
    return null;
  }

  function ajustarModoRascunho(txt) {
    const r = obterRascunho();
    const det = detectarModo([txt]);
    if (r && det) r.modo = det;
  }

  function preencherConta(r) {
    const falta = [!r.email && 'o e-mail', !r.senha && 'a senha'].filter(Boolean);
    if (falta.length) { anunciar(`Ainda falta dizer ${falta.join(' e ')}.`); return; }
    if (r.senha.length < 6) { anunciar('A senha precisa ter pelo menos 6 caracteres. Diga a senha de novo ou acrescente caracteres.'); return; }
    const criar = r.modo !== 'entrar';
    anunciar(criar
      ? 'Vou abrir as Configurações e preencher o e-mail, a senha e a confirmação da senha para criar a conta.'
      : 'Vou abrir as Configurações e preencher o e-mail e a senha para entrar na conta.');
    depois(() => { entregarRascunho(); onNavegar && onNavegar('config'); });
  }

  // "entrar com o Google", "conectar com gmail"... Tratado aqui no app (a IA do servidor não conhece esse comando).
  function pedeGoogle(txt) {
    const n = normalizar(txt);
    return /\b(google|gmail|gugou|guguel|gogle)\b/.test(n) && /\b(entr\w*|conect\w*|logar|login|logi|cri\w*|conta|usar|acess\w*|cadastr\w*|vincul\w*|ligar)\b/.test(n);
  }

  function iniciarGoogle() {
    const logado = obterConta();
    if (logado) { anunciar(`Você já está conectado à conta ${logado.email}. Saia da conta, em Configurações, antes de entrar com outra.`); return; }
    anunciar('Vou abrir as Configurações e a lista de contas do Google.');
    depois(() => { entregarGoogle(); onNavegar && onNavegar('config'); });
  }

  // Respostas locais (sem IA) enquanto o e-mail e a senha esperam confirmação. Devolve true se tratou.
  function tratarConta(pergunta) {
    const r = obterRascunho();
    if (!r || !r.aguardando || remocaoRef.current) return false;
    const n = normalizar(pergunta);
    const palavras = n.split(' ').filter(Boolean).length;
    if (palavras <= 8 && /\b(repet\w*|ler|leia|solet\w*|fale|fala|diga|diz)\b/.test(n) && /\b(senha|mail|email)\b/.test(n)) {
      const campos = new Set();
      if (/senha/.test(n)) campos.add('senha');
      if (/mail/.test(n)) campos.add('email');
      anunciarConta(r, campos);
      return true;
    }
    if (palavras <= 3 && (/^(sim|correto|certo|confirmo|confirmar|preenche|preencher|isso|isso mesmo)\b/.test(n) || /^(esta|ta) (certo|correto)$/.test(n) || n === 'pode preencher')) { preencherConta(r); return true; }
    if (palavras <= 3 && /^(cancela\w*|deixa|esquece|apaga\w*)\b/.test(n)) { limparRascunho(); anunciar('Tudo bem, apaguei os dados da conta.'); return true; }
    if (palavras <= 3 && /^(nao|errado|incorreto)\b/.test(n)) { anunciar('Diga o que trocar, por exemplo: troque a terceira letra da senha por m. Ou diga cancelar.'); return true; }
    return false;
  }

  // Executa os comandos que a IA escreveu entre colchetes.
  // Devolve avisos de falha (para juntar à resposta) e, se mexeu em e-mail/senha, a mensagem de conferência.
  function executar(acoes) {
    const avisos = [];
    const lista = tagsRef.current;
    const alvo = (nome) => {
      const r = achar(lista, nome);
      if (r.tag) return r.tag;
      if (r.varias) avisos.push(`Há mais de uma tag com esse nome: ${r.varias.map((t) => t.nome).join(', ')}. Diga qual.`);
      else avisos.push(lista.length ? `Não achei a tag ${nome}. Suas tags são: ${lista.map((t) => t.nome).join(', ')}.` : 'Você ainda não tem tags.');
      return null;
    };
    const logado = obterConta();
    let rasc = obterRascunho();
    let ctx = null; // { campos: Set, ditou }
    const garantir = () => {
      if (!rasc) rasc = { modo: 'criar', email: '', senha: '', aguardando: false };
      if (!ctx) ctx = { campos: new Set(), ditou: false };
      return rasc;
    };
    let avisouLogado = false;
    const editar = (a, fn) => {
      const campo = campoDe(a.args[0]);
      if (!campo || !rasc || !rasc[campo]) { avisos.push('Ainda não tenho esse dado. Diga o e-mail e a senha primeiro.'); return; }
      const r = fn(rasc[campo]);
      if (r.erro) { avisos.push(r.erro); return; }
      garantir()[campo] = r.valor;
      ctx.campos.add(campo);
    };
    for (const a of acoes) {
      const [x, y] = a.args;
      if (['EMAIL', 'SENHA', 'CONTA', 'TROCAR', 'INSERIR', 'APAGAR', 'SUBSTITUIR', 'LER'].includes(a.tipo) && logado) {
        if (!avisouLogado) { avisouLogado = true; avisos.push(`Você já está conectado à conta ${logado.email}. Saia da conta, em Configurações, antes de criar ou entrar em outra.`); }
        continue;
      }
      if (a.tipo === 'IR') {
        if (x === 'adicionar' && onCriarTag) buscar();
        else if (NOMES_TELAS[x]) irPara(x);
      } else if (a.tipo === 'TOCAR') {
        const t = alvo(x);
        if (t) {
          const tq = toqueRef.current;
          if (tq.tocandoId !== t.id) tq.alternar(t);
          else if (['sem_sinal', 'perdido'].includes(tq.status.tipo)) { tq.parar(); setTimeout(() => toqueRef.current.alternar(t), 400); } // estava "tocando" sem sinal: recomeça
        }
      } else if (a.tipo === 'PARAR') {
        toqueRef.current.parar();
      } else if (a.tipo === 'MEDIR') {
        const t = alvo(x);
        if (t) medir(t);
      } else if (a.tipo === 'BUSCAR') {
        buscar();
      } else if (a.tipo === 'ADICIONAR') {
        const nome = limparNome(x);
        const ic = iconeDe(y);
        const pedido = a.args[2];
        let ap = null;
        if (pedido) {
          const lb = Date.now() - ultimaBusca.t < 300000 ? ultimaBusca.lista : [];
          const alvoN = norm(pedido);
          ap = /^\d+$/.test(pedido.trim())
            ? lb[parseInt(pedido, 10) - 1]
            : lb.find((d) => norm(d.nome) && (norm(d.nome).includes(alvoN) || alvoN.includes(norm(d.nome))));
          if (!ap) { avisos.push('Não achei esse aparelho na última busca. Peça para procurar os aparelhos por perto.'); continue; }
        }
        if (ap && onCriarTag) {
          // aparelho já escolhido: cria a tag direto (sem tocar em CRIAR TAG)
          const igual = lista.find((t) => t.deviceId === ap.id);
          if (igual) { avisos.push(`Esse aparelho já está cadastrado como ${igual.nome}.`); continue; }
          const nova = onCriarTag(nome || ap.nome, ic, { id: ap.id, nome: ap.nome });
          avisos.push(`Pronto. A tag ${nova.nome} foi criada.`);
        } else if (!ap && onCriarTag) {
          buscar({ nome, icone: ic }); // procura os aparelhos aqui mesmo e pergunta qual adicionar (sem trocar de tela)
        } else {
          depois(() => onAdicionar && onAdicionar(nome, ic, ap ? { id: ap.id, nome: ap.nome } : null));
        }
      } else if (a.tipo === 'RENOMEAR') {
        const t = alvo(x);
        const novo = limparNome(y);
        if (t && !novo) avisos.push('Não entendi o novo nome.');
        else if (t) { onEditarTag && onEditarTag(t.id, { nome: novo }); avisos.push(`Pronto. A tag ${t.nome} agora se chama ${novo}.`); }
      } else if (a.tipo === 'ICONE') {
        const t = alvo(x);
        const ic = iconeDe(y);
        if (t && !ic) avisos.push(`Ícones disponíveis: ${ICONES.map((i) => i.rotulo.toLowerCase()).join(', ')}.`);
        else if (t) { onEditarTag && onEditarTag(t.id, { icone: ic }); const rot = (ICONES.find((i) => i.id === ic) || {}).rotulo; avisos.push(`Pronto. O ícone da tag ${t.nome} agora é ${rot ? rot.toLowerCase() : 'o novo ícone'}.`); }
      } else if (a.tipo === 'REMOVER') {
        const t = alvo(x);
        if (t) { setRemocao(t); esperaRespRef.current = true; } // abre a confirmação; só remove depois do "sim"
      } else if (a.tipo === 'EMAIL') {
        garantir().email = limparEmail(a.args.join('|'));
        ctx.campos.add('email'); ctx.ditou = true;
      } else if (a.tipo === 'SENHA') {
        garantir().senha = limparSenha(a.args.join('|'));
        ctx.campos.add('senha'); ctx.ditou = true;
      } else if (a.tipo === 'CONTA' && /google|gmail/.test(norm(x))) {
        depois(() => { entregarGoogle(); onNavegar && onNavegar('config'); });
      } else if (a.tipo === 'CONTA') {
        garantir().modo = /entr/.test(norm(x)) ? 'entrar' : 'criar';
        if (rasc.email) ctx.campos.add('email');
        if (rasc.senha) ctx.campos.add('senha');
      } else if (a.tipo === 'TROCAR') {
        editar(a, (v) => trocarCaractere(v, y, a.args.slice(2).join('|')));
      } else if (a.tipo === 'INSERIR') {
        editar(a, (v) => inserirApos(v, y, a.args.slice(2).join('|')));
      } else if (a.tipo === 'APAGAR') {
        editar(a, (v) => apagarCaractere(v, y));
      } else if (a.tipo === 'SUBSTITUIR') {
        editar(a, (v) => substituirTrecho(v, y, a.args.slice(2).join('|')));
      } else if (a.tipo === 'LER') {
        const c = campoDe(x);
        if (!rasc || (!rasc.email && !rasc.senha)) avisos.push('Ainda não tenho e-mail nem senha para ler.');
        else { garantir(); if (c) ctx.campos.add(c); else { ctx.campos.add('email'); ctx.campos.add('senha'); } }
      }
    }
    let conta = null;
    if (ctx && rasc) {
      const det = detectarModo(pedidosRef.current);
      if (det) rasc.modo = det; // o que a pessoa disse vale mais que a escolha da IA
      if (ctx.campos.size === 0) { ctx.campos.add('email'); ctx.campos.add('senha'); }
      rasc.aguardando = true;
      definirRascunho(rasc);
      conta = { ...mensagemConta(rasc, ctx.campos), ditou: ctx.ditou };
    }
    return { avisos, conta };
  }

  // Mostra (e fala) a resposta da IA e executa os comandos dela.
  function mostrarResposta(base, resposta) {
    const { limpo, acoes } = extrairAcoes(resposta);
    pedidosRef.current = base.filter((m) => m.role === 'user').map((m) => m.content).reverse().slice(0, 4);
    const { avisos, conta } = executar(acoes);
    let lista = base;
    if (conta && conta.ditou) { // a pessoa ditou os dados: apaga a frase dela do histórico (não fica na tela nem vai de novo ao servidor)
      let k = -1;
      base.forEach((m, idx) => { if (m.role === 'user') k = idx; });
      if (k >= 0) lista = base.map((m, idx) => (idx === k ? { ...m, content: '(Você ditou os dados da conta.)' } : m));
    }
    let msg;
    if (conta) {
      esperaRespRef.current = true; // "Está certo?": abre a escuta para o sim
      msg = { role: 'assistant', content: [conta.content, ...avisos].join(' '), fala: [conta.fala, ...avisos].join(' ') };
    } else {
      const final = [limpo, ...avisos].filter(Boolean).join(' ') || (acoes.length ? 'Pronto.' : 'Sem resposta.');
      msg = { role: 'assistant', content: esperaRespRef.current && !/\bsim\b/i.test(final) ? `${final} Diga sim para remover ou não para manter.` : final };

    }
    setMsgs([...lista, msg]);
    if (voz) falarTexto(msg.fala ?? msg.content);
  }

  // "sim" / "não" falados ou digitados enquanto a confirmação de remoção está aberta.
  function respostaConfirmacao(txt) {
    if (!remocaoRef.current) return null;
    const n = normalizar(txt);
    if (n.split(' ').length > 3) return null;
    if (/^(sim|confirmo|confirmar|pode|remova|remove|isso|claro)\b/.test(n)) return 'sim';
    if (/^(nao|cancela\w*|deixa|esquece)\b/.test(n)) return 'nao';
    return null;
  }

  function resolverRemocao(sim) {
    const tag = remocaoRef.current;
    if (!tag) return;
    remocaoRef.current = null;
    setRemocao(null);
    if (sim) {
      onRemoverTag && onRemoverTag(tag);
      anunciar(`A tag ${tag.nome} foi removida.`);
    } else {
      anunciar(`Tudo bem, mantive a tag ${tag.nome}.`);
    }
  }

  function navegar(id) {
    const frase = `Navegando para a tela ${NOMES_TELAS[id]}.`;
    setMsgs((m) => [...m, { role: 'assistant', content: frase }]);
    if (voz) falarTexto(frase);
    irPara(id);
  }

  // o próprio celular fala a resposta (grátis, sem servidor)
  function avisar(texto) {
    setMsgs((m) => [...m, { role: 'assistant', content: texto }]);
  }

  async function falarTexto(texto) {
    const id = ++falaAtual;
    const liberar = () => {
      if (id !== falaAtual) return;
      retomarEscuta('fala'); retomarSom('fala');
      if (esperaRespRef.current && montado.current) { esperaRespRef.current = false; abrirJanelaResposta(); } // a pergunta foi feita: ouve a resposta sem "Tracker"
    }; // só a fala mais recente libera a escuta e o beep
    pausarEscuta('fala');
    pausarSom('fala');
    setTimeout(liberar, Math.min(90000, 4000 + texto.length * 100)); // garantia: nunca deixa a escuta pausada para sempre
    try {
      Speech.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const opcoes = {
        language: 'pt-BR',
        rate: 0.95,
        onDone: liberar,
        onStopped: liberar,
        onError: () => { liberar(); avisar('Não consegui falar a resposta em voz alta.'); },
      };
      try {
        const vozes = await Speech.getAvailableVoicesAsync();
        const pt = vozes.find((v) => (v.language || '').toLowerCase().replace('_', '-') === 'pt-br')
          || vozes.find((v) => (v.language || '').toLowerCase().startsWith('pt'));
        if (pt) opcoes.voice = pt.identifier;
        else if (vozes.length > 0) avisar('Seu celular não tem voz em português. Instale em Configurações, Idioma, Saída de texto para fala.');
      } catch { /* sem lista de vozes: tenta falar mesmo assim */ }
      Speech.speak(texto, opcoes);
    } catch (e) {
      liberar();
      avisar(`Erro na voz: ${e?.message ?? e}`);
    }
  }

  // Liga/desliga a voz da IA. Desligando, para de falar na hora.
  function alternarVoz() {
    if (voz) Speech.stop();
    setVoz(!voz);
  }

  // Sem parâmetro, envia o que está digitado. Com um texto (pedido por voz), envia esse texto.
  async function enviar(entrada) {
    const doTeclado = typeof entrada !== 'string';
    const pergunta = (doTeclado ? texto : entrada).trim();
    if (!pergunta || carregando) return;
    const novas = [...msgs, { role: 'user', content: pergunta }];
    setMsgs(novas);
    if (doTeclado) setTexto('');
    esperaRespRef.current = false;
    const conf = respostaConfirmacao(pergunta);
    if (conf) { resolverRemocao(conf === 'sim'); return; }
    if (tratarAdicao(pergunta)) return;
    ajustarModoRascunho(pergunta);
    if (tratarConta(pergunta)) return;
    const explicacao = ajudaDe(normalizar(pergunta)); // "como adicionar uma tag", "explica o login detalhadamente"... (local, sem IA)
    if (explicacao) { if (remocaoRef.current) { remocaoRef.current = null; setRemocao(null); } anunciar(explicacao); return; }
    if (pedeGoogle(pergunta)) { if (remocaoRef.current) { remocaoRef.current = null; setRemocao(null); } iniciarGoogle(); return; }
    if (remocaoRef.current) { remocaoRef.current = null; setRemocao(null); } // outro assunto: cancela a remoção
    if (pedeRepeticao(pergunta)) {
      falarTexto(ultimaResposta(msgs)); // repete exatamente o que foi dito, sem perguntar de novo à IA
      return;
    }
    if (onCriarTag && pedeAdicionar(pergunta)) {
      const nome = presetDaFala(pergunta);
      anunciar('Vou procurar os aparelhos por perto. Aproxime a tag do celular. Isso leva uns 6 segundos.');
      buscar({ nome, icone: iconeDe(nome) });
      return;
    }
    const destinoLocal = destinoDe(pergunta);
    if (destinoLocal) {
      navegar(destinoLocal);
      return;
    }
    setCarregando(true);
    try {
      const r = await fetch(`${API}/ajuda`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensagens: semSegredo(novas), contexto: contextoAtual() }),
      });
      const { texto: resposta, erro } = await r.json();
      if (!resposta) { setMsgs([...novas, { role: 'assistant', content: erro ?? 'Sem resposta.' }]); return; }
      mostrarResposta(novas, resposta);
    } catch {
      setMsgs([...novas, { role: 'assistant', content: 'Não consegui responder agora.' }]);
    } finally {
      setCarregando(false);
    }
  }

  // Envia o áudio com XMLHttpRequest. O fetch do Expo não aceita arquivo no FormData
  // ("Unsupported FormDataPart implementation"), mas o XMLHttpRequest aceita.
  function enviarAudio(uri, historico, contexto) {
    return new Promise((resolve, reject) => {
      const f = new FormData();
      f.append('audio', { uri, name: 'voz.m4a', type: 'audio/m4a' });
      f.append('historico', JSON.stringify(historico));
      f.append('contexto', contexto);
      const xhr = new XMLHttpRequest();
      xhr.timeout = 90000; // o servidor gratuito pode demorar a acordar
      xhr.onload = () => {
        try { resolve(JSON.parse(xhr.responseText)); } catch (e) { reject(new Error('resposta inválida do servidor')); }
      };
      xhr.onerror = () => reject(new Error('sem conexão com o servidor'));
      xhr.ontimeout = () => reject(new Error('o servidor demorou demais'));
      xhr.open('POST', `${API}/voz`);
      xhr.send(f);
    });
  }

  // 1º toque: começa a gravar. 2º toque: para, envia e toca a resposta.
  async function falar() {
    if (carregando) return;
    if (!gravando) {
      try {
        Speech.stop(); // a voz do app não pode ser gravada junto
        pausarEscuta('gravando'); // o microfone é só da gravação
        const { granted } = await requestRecordingPermissionsAsync();
        if (!granted) {
          retomarEscuta('gravando');
          setMsgs([...msgs, { role: 'assistant', content: 'Sem permissão do microfone. Ative nas permissões do app Tracker, nas configurações do celular.' }]);
          return;
        }
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await gravador.prepareToRecordAsync();
        gravador.record();
        inicio.current = Date.now();
        setGravando(true);
      } catch (e) {
        retomarEscuta('gravando');
        setMsgs([...msgs, { role: 'assistant', content: `Erro ao gravar: ${e?.message ?? e}` }]);
      }
      return;
    }
    setGravando(false);
    if (Date.now() - inicio.current < 1000) {
      await gravador.stop();
      retomarEscuta('gravando');
      setMsgs([...msgs, { role: 'assistant', content: 'Gravação muito curta. Fale por pelo menos 2 segundos.' }]);
      return;
    }
    setCarregando(true);
    try {
      await gravador.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      if (!gravador.uri) throw new Error('sem arquivo');
      const d = await enviarAudio(gravador.uri, semSegredo(msgs), contextoAtual());
      if (!d.texto) {
        setMsgs([...msgs, { role: 'assistant', content: d.erro ?? 'Sem resposta.' }]);
        return;
      }
      esperaRespRef.current = false;
      const conf = respostaConfirmacao(d.pergunta);
      if (conf) {
        setMsgs([...msgs, { role: 'user', content: d.pergunta }]);
        resolverRemocao(conf === 'sim');
        return;
      }
      if (adicaoRef.current) {
        setMsgs([...msgs, { role: 'user', content: d.pergunta }]);
        if (tratarAdicao(d.pergunta)) return;
      }
      if (obterRascunho() && obterRascunho().aguardando && !remocaoRef.current) {
        ajustarModoRascunho(d.pergunta);
        setMsgs([...msgs, { role: 'user', content: d.pergunta }]);
        if (tratarConta(d.pergunta)) return;
      }
      if (pedeGoogle(d.pergunta)) {
        if (remocaoRef.current) { remocaoRef.current = null; setRemocao(null); }
        setMsgs([...msgs, { role: 'user', content: d.pergunta }]);
        iniciarGoogle();
        return;
      }
      if (remocaoRef.current) { remocaoRef.current = null; setRemocao(null); }
      if (pedeRepeticao(d.pergunta)) {
        setMsgs([...msgs, { role: 'user', content: d.pergunta }]);
        falarTexto(ultimaResposta(msgs));
        return;
      }
      const destinoLocal = destinoDe(d.pergunta);
      if (destinoLocal) {
        setMsgs([...msgs, { role: 'user', content: d.pergunta }]);
        navegar(destinoLocal);
        return;
      }
      mostrarResposta([...msgs, ...(d.pergunta ? [{ role: 'user', content: d.pergunta }] : [])], d.texto);
    } catch (e) {
      setMsgs([...msgs, { role: 'assistant', content: `Erro ao enviar o áudio: ${e?.message ?? e}` }]);
    } finally {
      retomarEscuta('gravando');
      setCarregando(false);
    }
  }

  return (
    <>
    <View ref={raiz} collapsable={false} style={[s.tela, { paddingBottom: alturaTeclado }, !visivel && { display: 'none' }]}>
      <TouchableOpacity
        style={[s.voz, !voz && s.vozOff]}
        onPress={alternarVoz}
        accessibilityRole="switch"
        accessibilityLabel={voz ? 'Voz ligada. Toque para desligar' : 'Voz desligada. Toque para ligar'}
        accessibilityState={{ checked: voz }}
      >
        {/* bolinha à direita = voz ligada | à esquerda = voz desligada */}
        {!voz && <View style={s.vozBolinha} />}
        <Text style={s.vozTexto}>VOZ</Text>
        {voz && <View style={s.vozBolinha} />}
      </TouchableOpacity>


      <ScrollView ref={rolagem} contentContainerStyle={s.pad} onContentSizeChange={() => rolagem.current?.scrollToEnd({ animated: true })}>
        <Balao role="assistant" onRepetir={() => falarTexto(SAUDACAO)}>{SAUDACAO}</Balao>
        {msgs.map((m, i) => (
          <Balao key={i} role={m.role} onRepetir={m.role === 'assistant' && !ehAviso(m.content) ? () => falarTexto(m.fala ?? m.content) : undefined}>{m.content}</Balao>
        ))}
        {gravando ? <Balao role="assistant">Estou ouvindo... toque no microfone para enviar.</Balao> : null}
        {carregando ? <Balao role="assistant">Pensando...</Balao> : null}
      </ScrollView>

      <View style={s.entradaBorda}>
        <View style={s.entrada}>
          <MaterialCommunityIcons name="magnify" size={44} color={cores.texto} />
          <TextInput
            style={s.campo}
            value={texto}
            onChangeText={setTexto}
            placeholder="Sua dúvida..."
            placeholderTextColor={cores.escuro}
            accessibilityLabel="Escreva sua dúvida"
            onSubmitEditing={enviar}
          />
          {texto.trim() ? (
            <TouchableOpacity style={s.enviar} onPress={enviar} accessibilityRole="button" accessibilityLabel="Enviar mensagem">
              <MaterialCommunityIcons name="send" size={38} color={cores.texto} />
            </TouchableOpacity>
          ) : null}
          {/* Microfone sempre fixo no canto direito da barra */}
          <TouchableOpacity style={[s.mic, gravando && s.micGravando]} onPress={falar} accessibilityRole="button" accessibilityLabel={gravando ? 'Gravando. Toque para enviar' : 'Falar com o assistente'}>
            <MaterialCommunityIcons name={gravando ? 'stop' : 'microphone'} size={48} color={cores.branco} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
    <ConfirmarRemocao
      visivel={!!remocao}
      nome={remocao ? remocao.nome.toLowerCase() : ''}
      onCancelar={() => resolverRemocao(false)}
      onConfirmar={() => resolverRemocao(true)}
    />
    </>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.amarelo },
  balaoTopo: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  repetirBalao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: raio.pill,
    backgroundColor: cores.amarelo,
  },
  repetirBalaoTexto: { fontSize: 20, fontWeight: '800', color: cores.texto },
  voz: {
    alignSelf: 'center',
    width: 240,
    height: 56,
    marginTop: 12,
    borderRadius: raio.pill,
    backgroundColor: cores.azul,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  vozOff: { backgroundColor: cores.cinza },
  vozTexto: { flex: 1, textAlign: 'center', fontSize: fonte.titulo - 4, fontWeight: '800', color: cores.texto },
  vozBolinha: { width: 40, height: 40, borderRadius: 20, backgroundColor: cores.texto },
  pad: { padding: 16, gap: 14 },
  balao: { maxWidth: '88%', borderRadius: raio.cartao, padding: 18, gap: 6, backgroundColor: cores.branco },
  balaoRobo: { alignSelf: 'flex-start' },
  balaoUsuario: { alignSelf: 'flex-end' },
  balaoTexto: { fontSize: 28, fontWeight: '800', color: cores.texto },
  entradaBorda: {
    margin: 12,
  },
  entrada: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 14,
    paddingRight: 6,
    height: 96,
    borderRadius: raio.pill,
    backgroundColor: cores.branco,
  },
  campo: { flex: 1, minWidth: 0, fontSize: 28, fontWeight: '700', color: cores.texto },
  enviar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: cores.amarelo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micGravando: { backgroundColor: '#E53935' },
  mic: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: cores.texto,
    alignItems: 'center',
    justifyContent: 'center',
  },
});