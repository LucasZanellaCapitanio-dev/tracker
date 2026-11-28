import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth, getAuth, getReactNativePersistence, signInAnonymously } from 'firebase/auth';
import { initializeFirestore, getFirestore, setLogLevel } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyBaoatHwVTJiVeGWy67Vz38E1HEFO_ts38",
  authDomain: "tracker-100e4.firebaseapp.com",
  projectId: "tracker-100e4",
  storageBucket: "tracker-100e4.firebasestorage.app",
  messagingSenderId: "946322353861",
  appId: "1:946322353861:web:549207829eb7335d8dcaac",
  measurementId: "G-WF8657TSTZ"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Autenticação com a "memória" do celular (AsyncStorage): sem isso o usuário anônimo seria
// recriado a cada abertura do app e os dados antigos ficariam órfãos.
// O try/catch evita o erro "already-initialized" quando o Fast Refresh recarrega este arquivo.
let auth;
try {
  auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
} catch (e) {
  auth = getAuth(app);
}

// "Long polling automático": em alguns celulares/redes o Firestore não conecta pelo canal padrão no React Native.
let db;
try {
  db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
} catch (e) {
  db = getFirestore(app);
}

// Sem internet, o Firestore escreve "Could not reach backend" como erro e a tela vermelha do modo de desenvolvimento aparece.
// O app já lida com isso (marca "pendente" e reenvia depois), então o aviso é só ruído.
setLogLevel('silent');

export { db, auth };

// Devolve o id do usuário. O app não tem tela de login: cada instalação entra como "anônima",
// e o Firebase guarda esse id no celular. Os dados de cada usuário ficam em usuarios/{uid}/...
export async function obterUid() {
  await auth.authStateReady(); // espera o Firebase restaurar o usuário salvo (senão criaria outro a cada abertura)
  if (auth.currentUser) return auth.currentUser.uid;
  const credencial = await signInAnonymously(auth);
  return credencial.user.uid;
}
