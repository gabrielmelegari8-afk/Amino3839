import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithPopup, GoogleAuthProvider,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, addDoc, collection, getDocs,
  query, orderBy, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBDIviOBejMD3u63S7GnO4S85QT5YQr9gY",
  authDomain: "amino-72508.firebaseapp.com",
  projectId: "amino-72508",
  storageBucket: "amino-72508.firebasestorage.app",
  messagingSenderId: "417837203687",
  appId: "1:417837203687:web:52bbcfbbff76b76b856242"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const IDADE_MINIMA = 15;
const IDADE_SENSIVEL = 17;

const $ = (id) => document.getElementById(id);
let usuario = null;
let perfil = null;
let comunidadeAtual = null;
let todasComunidades = [];

function mostrar(tela) {
  ["tela-login", "tela-cadastro", "tela-perfil", "tela-app"].forEach((t) =>
    $(t).classList.add("escondido")
  );
  $(tela).classList.remove("escondido");
}

function calcularIdade(dataNasc) {
  const n = new Date(dataNasc);
  const h = new Date();
  let idade = h.getFullYear() - n.getFullYear();
  const m = h.getMonth() - n.getMonth();
  if (m < 0 || (m === 0 && h.getDate() < n.getDate())) idade--;
  return idade;
}

function senhaValida(s) {
  const letras = (s.match(/[A-Za-zÀ-ÿ]/g) || []).length;
  return letras >= 5 && /[0-9]/.test(s);
}

function normalizar(t) {
  return (t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

// ---------- LOGIN ----------
$("btn-ir-cadastro").onclick = () => mostrar("tela-cadastro");
$("btn-voltar-login").onclick = () => mostrar("tela-login");

$("btn-google").onclick = async () => {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (e) {
    $("erro-login").textContent = "Não foi possível entrar com Google.";
  }
};

$("btn-entrar").onclick = async () => {
  try {
    await signInWithEmailAndPassword(auth, $("login-email").value, $("login-senha").value);
  } catch (e) {
    $("erro-login").textContent = "E-mail ou senha incorretos.";
  }
};

$("btn-cadastrar").onclick = async () => {
  const nome = $("cad-nome").value.trim();
  const nasc = $("cad-nascimento").value;
  const genero = $("cad-genero").value;
  const email = $("cad-email").value.trim();
  const senha = $("cad-senha").value;
  const erro = $("erro-cad");
  erro.textContent = "";

  if (!nome || !nasc || !genero || !email) { erro.textContent = "Preencha todos os campos."; return; }
  if (calcularIdade(nasc) < IDADE_MINIMA) { erro.textContent = "O app é só para maiores de " + IDADE_MINIMA + " anos."; return; }
  if (!senhaValida(senha)) { erro.textContent = "A senha precisa de no mínimo 5 letras e 1 número."; return; }

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, senha);
    await setDoc(doc(db, "usuarios", cred.user.uid), {
      nome, nascimento: nasc, genero, criadoEm: serverTimestamp()
    });
  } catch (e) {
    erro.textContent = "Não foi possível criar a conta. O e-mail já pode estar em uso.";
  }
};

$("btn-salvar-perfil").onclick = async () => {
  const nome = $("perf-nome").value.trim();
  const nasc = $("perf-nascimento").value;
  const genero = $("perf-genero").value;
  const erro = $("erro-perfil");
  erro.textContent = "";

  if (!nome || !nasc || !genero) { erro.textContent = "Preencha todos os campos."; return; }
  if (calcularIdade(nasc) < IDADE_MINIMA) {
    erro.textContent = "O app é só para maiores de " + IDADE_MINIMA + " anos.";
    await signOut(auth);
    return;
  }
  await setDoc(doc(db, "usuarios", usuario.uid), {
    nome, nascimento: nasc, genero, criadoEm: serverTimestamp()
  });
  perfil = { nome, nascimento: nasc, genero };
  entrarNoApp();
};

$("btn-sair").onclick = () => signOut(auth);

onAuthStateChanged(auth, async (u) => {
  usuario = u;
  if (!u) { perfil = null; mostrar("tela-login"); return; }
  const snap = await getDoc(doc(db, "usuarios", u.uid));
  if (snap.exists()) {
    perfil = snap.data();
    entrarNoApp();
  } else {
    $("perf-nome").value = u.displayName || "";
    mostrar("tela-perfil");
  }
});
// ---------- APP PRINCIPAL ----------
async function entrarNoApp() {
  mostrar("tela-app");
  $("tela-comunidade").classList.add("escondido");
  $("lista-comunidades").classList.remove("escondido");
  await carregarComunidades();
}

async function carregarComunidades() {
  const snap = await getDocs(collection(db, "comunidades"));
  todasComunidades = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  desenharLista(todasComunidades);
}

function desenharLista(lista) {
  const area = $("lista-comunidades");
  area.innerHTML = "";
  const idade = perfil ? calcularIdade(perfil.nascimento) : 0;
  const visiveis = lista.filter((c) => !c.sensivel || idade >= IDADE_SENSIVEL);

  if (visiveis.length === 0) {
    area.innerHTML = "<p>Nenhuma comunidade encontrada. Que tal criar a primeira?</p>";
    return;
  }
  visiveis.forEach((c) => {
    const card = document.createElement("div");
    card.className = "card";
    const h = document.createElement("h3");
    h.textContent = c.nome + (c.privada ? " 🔒" : "");
    const p = document.createElement("p");
    p.textContent = c.descricao || "";
    const t = document.createElement("p");
    t.className = "tags";
    t.textContent = (c.hashtags || []).map((x) => "#" + x).join(" ");
    card.append(h, p, t);
    card.onclick = () => abrirComunidade(c);
    area.appendChild(card);
  });
}

// ---------- BUSCA (nome, descrição e hashtags) ----------
$("busca").oninput = () => {
  const termo = normalizar($("busca").value.replace("#", ""));
  if (!termo) { desenharLista(todasComunidades); return; }
  const achadas = todasComunidades.filter((c) => {
    const texto = normalizar(
      c.nome + " " + (c.descricao || "") + " " + (c.hashtags || []).join(" ")
    );
    return texto.includes(termo);
  });
  desenharLista(achadas);
};

// ---------- CRIAR COMUNIDADE ----------
$("btn-nova-com").onclick = () => $("modal-nova").classList.remove("escondido");
$("btn-cancelar-com").onclick = () => $("modal-nova").classList.add("escondido");

$("btn-criar-com").onclick = async () => {
  const nome = $("nova-nome").value.trim();
  const descricao = $("nova-desc").value.trim();
  const hashtags = $("nova-tags").value
    .split(",")
    .map((x) => normalizar(x.replace("#", "")))
    .filter((x) => x);
  const privada = $("nova-privada").checked;
  const sensivel = $("nova-sensivel").checked;
  const erro = $("erro-nova");
  erro.textContent = "";

  if (!nome) { erro.textContent = "Dê um nome para a comunidade."; return; }

  const ref = await addDoc(collection(db, "comunidades"), {
    nome, descricao, hashtags, privada, sensivel,
    criador: usuario.uid, criadoEm: serverTimestamp()
  });
  await setDoc(doc(db, "comunidades", ref.id, "membros", usuario.uid), {
    nome: perfil.nome, papel: "criador", desde: serverTimestamp()
  });
  $("modal-nova").classList.add("escondido");
  ["nova-nome", "nova-desc", "nova-tags"].forEach((i) => ($(i).value = ""));
  $("nova-privada").checked = false;
  $("nova-sensivel").checked = false;
  await carregarComunidades();
};

// ---------- ENTRAR NA COMUNIDADE ----------
async function abrirComunidade(c) {
  comunidadeAtual = c;
  $("lista-comunidades").classList.add("escondido");
  $("btn-nova-com").classList.add("escondido");
  $("tela-comunidade").classList.remove("escondido");
  $("com-nome").textContent = c.nome;
  $("com-desc").textContent = c.descricao || "";
  $("com-tags").textContent = (c.hashtags || []).map((x) => "#" + x).join(" ");
  $("com-mural").classList.add("escondido");
  $("com-acao").innerHTML = "";

  const membro = await getDoc(doc(db, "comunidades", c.id, "membros", usuario.uid));
  if (membro.exists()) { mostrarMural(); return; }

  if (!c.privada) {
    const b = document.createElement("button");
    b.textContent = "Entrar na comunidade";
    b.onclick = async () => {
      await setDoc(doc(db, "comunidades", c.id, "membros", usuario.uid), {
        nome: perfil.nome, papel: "membro", desde: serverTimestamp()
      });
      mostrarMural();
    };
    $("com-acao").appendChild(b);
  } else {
    const pedido = await getDoc(doc(db, "comunidades", c.id, "pedidos", usuario.uid));
    if (pedido.exists()) {
      $("com-acao").textContent = "Pedido enviado. Aguarde a aprovação do criador.";
      return;
    }
    const msg = document.createElement("textarea");
    msg.placeholder = "Escreva por que você quer entrar (opcional)";
    const b = document.createElement("button");
    b.textContent = "Solicitar entrada";
    b.onclick = async () => {
      await setDoc(doc(db, "comunidades", c.id, "pedidos", usuario.uid), {
        nome: perfil.nome, mensagem: msg.value.trim(), em: serverTimestamp()
      });
      $("com-acao").textContent = "Pedido enviado. Aguarde a aprovação do criador.";
    };
    $("com-acao").append(msg, b);
  }
}

$("btn-voltar").onclick = () => {
  $("tela-comunidade").classList.add("escondido");
  $("lista-comunidades").classList.remove("escondido");
  $("btn-nova-com").classList.remove("escondido");
};

// ---------- MURAL ----------
async function mostrarMural() {
  $("com-acao").innerHTML = "";
  $("com-mural").classList.remove("escondido");
  await carregarPosts();
}

async function carregarPosts() {
  const q = query(
    collection(db, "comunidades", comunidadeAtual.id, "posts"),
    orderBy("criadoEm", "desc")
  );
  const snap = await getDocs(q);
  const area = $("lista-posts");
  area.innerHTML = "";
  snap.forEach((d) => {
    const p = d.data();
    const div = document.createElement("div");
    div.className = "post";
    const quem = document.createElement("small");
    quem.textContent = p.autor || "Alguém";
    const txt = document.createElement("div");
    txt.textContent = p.texto;
    div.append(quem, txt);
    area.appendChild(div);
  });
}

$("btn-postar").onclick = async () => {
  const texto = $("post-texto").value.trim();
  if (!texto) return;
  await addDoc(collection(db, "comunidades", comunidadeAtual.id, "posts"), {
    texto, autor: perfil.nome, uid: usuario.uid, criadoEm: serverTimestamp()
  });
  $("post-texto").value = "";
  await carregarPosts();
};

// ---------- INSTALAÇÃO (PWA) ----------
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
