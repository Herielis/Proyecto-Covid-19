// ═══════════════════════════════════════════════
//  Caso 1: Registro de personas a actividades
// ═══════════════════════════════════════════════

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore, collection, doc, getDocs,
  addDoc, updateDoc, increment, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ── CONFIGURACIÓN FIREBASE ────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyBoMk8LUo7GqxFHs6lzjb8EIxVFBXyPsJ4",
  authDomain: "covid-19-cd039.firebaseapp.com",
  projectId: "covid-19-cd039",
  storageBucket: "covid-19-cd039.firebasestorage.app",
  messagingSenderId: "1060997042795",
  appId: "1:1060997042795:web:10f55167d17a19019b172e"
};


const firebaseApp = initializeApp(firebaseConfig);
const db          = getFirestore(firebaseApp);

// ── FRACTAL DOT GRID ──────────────────────────
const canvas = document.getElementById("dotGrid");
const ctx    = canvas.getContext("2d");
let mouse = { x: -9999, y: -9999 };

function resize() {
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
}
resize();
window.addEventListener("resize", resize);
window.addEventListener("mousemove", e => { mouse.x = e.clientX; mouse.y = e.clientY; });

function drawDotGrid() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const spacing = 22, dotSize = 1.8, waveR = 180, waveInt = 22;
  for (let x = 0; x < canvas.width; x += spacing) {
    for (let y = 0; y < canvas.height; y += spacing) {
      const dx = x - mouse.x, dy = y - mouse.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      let ox = 0, oy = 0, alpha = 0.25;
      if (dist < waveR) {
        const force = (1 - dist / waveR);
        ox = (dx / dist || 0) * force * waveInt;
        oy = (dy / dist || 0) * force * waveInt;
        alpha = 0.25 + force * 0.55;
      }
      const nx = (Math.sin(x * 0.04 + Date.now() * 0.00045) * 0.5 + 0.5);
      const ny = (Math.cos(y * 0.04 + Date.now() * 0.00038) * 0.5 + 0.5);
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, dotSize, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 62, 138, ${Math.min(alpha + (nx+ny)*0.012, 0.9)})`;
      ctx.fill();
    }
  }
  requestAnimationFrame(drawDotGrid);
}
drawDotGrid();

// ── CURSOR PERSONALIZADO ──────────────────────
const cursorRing = document.getElementById("cursor-ring");
const cursorDot  = document.getElementById("cursor-dot");
let ringX = 0, ringY = 0, targetX = 0, targetY = 0;

document.addEventListener("mousemove", e => {
  targetX = e.clientX; targetY = e.clientY;
  cursorDot.style.left = e.clientX + "px";
  cursorDot.style.top  = e.clientY + "px";
});

function animateCursor() {
  ringX += (targetX - ringX) * 0.14;
  ringY += (targetY - ringY) * 0.14;
  cursorRing.style.left = ringX + "px";
  cursorRing.style.top  = ringY + "px";
  requestAnimationFrame(animateCursor);
}
animateCursor();

document.addEventListener("mouseover", e => {
  if (e.target.closest("input, button, .activity-card, .radio-option, .card-btn"))
    document.body.classList.add("cursor-active");
});
document.addEventListener("mouseout", e => {
  if (e.target.closest("input, button, .activity-card, .radio-option, .card-btn"))
    document.body.classList.remove("cursor-active");
});

// ── PANTALLAS ─────────────────────────────────
function showScreen(id) {
  document.querySelectorAll(".screen").forEach(s => {
    s.classList.remove("active");
    s.style.display = "none";
  });
  const el = document.getElementById(id);
  el.style.display = "flex";
  setTimeout(() => el.classList.add("active"), 10);
}

// ── ACTIVIDADES ───────────────────────────────
let selectedActivity = null;

async function loadActivities() {
  const grid = document.getElementById("activities-grid");
  grid.innerHTML = "";
  try {
    const snap = await getDocs(collection(db, "actividades"));
    if (snap.empty) {
      grid.innerHTML = `<p style="color:var(--text-muted);grid-column:1/-1;text-align:center">No hay actividades disponibles.</p>`;
      return;
    }
    snap.forEach(docSnap => {
      const a = { id: docSnap.id, ...docSnap.data() };
      const disponibles = a.aforo - (a.inscritos || 0);
      const pct = Math.min(((a.inscritos || 0) / a.aforo) * 100, 100).toFixed(0);
      const lleno = disponibles <= 0;
      const card = document.createElement("div");
      card.className = "activity-card";
      card.innerHTML = `
        <span class="card-emoji">${a.emoji || "📅"}</span>
        <div class="card-name">${a.nombre}</div>
        <div class="card-meta">📆 ${a.dia} &nbsp;|&nbsp; 🕐 ${a.hora}<br>⏱ Duración: ${a.duracion}</div>
        <span class="card-aforo">${lleno ? "⚠️ Sin lugares" : `${disponibles} lugares disponibles (${pct}% ocupado)`}</span>
        <button class="card-btn" ${lleno ? "disabled" : ""}>${lleno ? "Lleno" : "Reservar lugar →"}</button>`;
      if (!lleno) card.querySelector(".card-btn").addEventListener("click", () => openForm(a));
      grid.appendChild(card);
    });
  } catch (err) {
    console.error("Error:", err);
    showToast("Error al conectar con Firebase.", true);
  }
}

function openForm(activity) {
  selectedActivity = activity;
  document.getElementById("form-icon").textContent = activity.emoji || "📅";
  document.getElementById("form-activity-name").textContent = activity.nombre;
  document.getElementById("form-activity-meta").textContent = `${activity.dia} · ${activity.hora} · ${activity.duracion}`;
  const inscritos = activity.inscritos || 0;
  const disponibles = activity.aforo - inscritos;
  const pct = Math.min((inscritos / activity.aforo) * 100, 100).toFixed(1);
  document.getElementById("aforo-text").textContent = `${disponibles} / ${activity.aforo} disponibles`;
  document.getElementById("aforo-fill").style.width = pct + "%";
  document.getElementById("register-form").reset();
  clearErrors();
  showScreen("screen-form");
}

// ── VALIDACIÓN ────────────────────────────────
function clearErrors() {
  document.querySelectorAll(".field-error").forEach(e => e.textContent = "");
  document.querySelectorAll("input").forEach(i => i.classList.remove("input-valid"));
}

function setError(id, msg) { document.getElementById("err-" + id).textContent = msg; }

function validateForm() {
  let ok = true; clearErrors();
  const nombre    = document.getElementById("nombre").value.trim();
  const dpi       = document.getElementById("dpi").value.trim().replace(/\s/g, "");
  const telefono  = document.getElementById("telefono").value.trim();
  const domicilio = document.getElementById("domicilio").value.trim();
  const genero    = document.querySelector("input[name='genero']:checked");
  if (nombre.length < 5)                           { setError("nombre",   "Ingresa tu nombre completo.");      ok = false; }
  if (!/^\d{13}$/.test(dpi))                       { setError("dpi",      "El DPI debe tener 13 dígitos.");    ok = false; }
  if (!/^\d{7,8}$/.test(telefono.replace(/[-\s]/g,""))) { setError("telefono", "Teléfono inválido (7 u 8 dígitos)."); ok = false; }
  if (domicilio.length < 4)                        { setError("domicilio","Ingresa un domicilio válido.");      ok = false; }
  if (!genero)                                     { setError("genero",   "Selecciona tu género.");             ok = false; }
  return ok;
}

["nombre","dpi","telefono","domicilio"].forEach(id => {
  const input = document.getElementById(id);
  input.addEventListener("input", () => {
    document.getElementById("err-" + id).textContent = "";
    input.classList.toggle("input-valid", input.value.trim().length > 0);
  });
});

// ── MODAL DE CONFIRMACIÓN ─────────────────────
let pendingData = null;

document.getElementById("register-form").addEventListener("submit", e => {
  e.preventDefault();
  if (!validateForm()) return;

  const nombre    = document.getElementById("nombre").value.trim();
  const dpi       = document.getElementById("dpi").value.trim().replace(/\s/g, "");
  const telefono  = document.getElementById("telefono").value.trim();
  const domicilio = document.getElementById("domicilio").value.trim();
  const genero    = document.querySelector("input[name='genero']:checked").value;
  const inscritos = (selectedActivity.inscritos || 0) + 1;
  const fila      = String.fromCharCode(65 + Math.floor((inscritos - 1) / 10));
  const numAsiento= ((inscritos - 1) % 10) + 1;
  const ubicacion = `Fila ${fila} – Asiento ${numAsiento}`;

  pendingData = { nombre, dpi, telefono, domicilio, genero, ubicacion };

  // Llenar modal
  document.getElementById("modal-body").innerHTML = `
    <div class="modal-row"><span>👤 Nombre</span><strong>${nombre}</strong></div>
    <div class="modal-row"><span>🪪 DPI</span><strong>${dpi}</strong></div>
    <div class="modal-row"><span>📞 Teléfono</span><strong>${telefono}</strong></div>
    <div class="modal-row"><span>🏠 Domicilio</span><strong>${domicilio}</strong></div>
    <div class="modal-row"><span>⚧ Género</span><strong>${genero}</strong></div>
    <div class="modal-row"><span>🎯 Actividad</span><strong>${selectedActivity.nombre}</strong></div>
    <div class="modal-row highlight"><span>📍 Ubicación asignada</span><strong>${ubicacion}</strong></div>`;

  document.getElementById("confirm-modal").classList.add("open");
});

// Cancelar modal
document.getElementById("modal-cancel").addEventListener("click", () => {
  document.getElementById("confirm-modal").classList.remove("open");
  pendingData = null;
});

// Confirmar modal → guardar en Firebase
document.getElementById("modal-confirm").addEventListener("click", async () => {
  if (!pendingData) return;
  document.getElementById("modal-confirm").textContent = "Guardando…";
  document.getElementById("modal-confirm").disabled = true;

  try {
    await addDoc(collection(db, "registros"), {
      actividadId:      selectedActivity.id,
      actividadNombre:  selectedActivity.nombre,
      ...pendingData,
      fechaRegistro:    serverTimestamp()
    });
    await updateDoc(doc(db, "actividades", selectedActivity.id), { inscritos: increment(1) });

    document.getElementById("confirm-modal").classList.remove("open");
    document.getElementById("confirm-msg").textContent = `Tu lugar en "${selectedActivity.nombre}" ha sido confirmado.`;
    document.getElementById("confirm-details").innerHTML = `
      <strong>Nombre:</strong> ${pendingData.nombre}<br>
      <strong>DPI:</strong> ${pendingData.dpi}<br>
      <strong>Género:</strong> ${pendingData.genero}<br>
      <strong>Domicilio:</strong> ${pendingData.domicilio}<br>
      <strong>Ubicación asignada:</strong> ${pendingData.ubicacion}`;

    pendingData = null;
    showScreen("screen-confirm");
  } catch (err) {
    console.error(err);
    showToast("Error al guardar. Verifica Firebase.", true);
  } finally {
    document.getElementById("modal-confirm").textContent = "Confirmar registro";
    document.getElementById("modal-confirm").disabled = false;
  }
});

// ── NAVEGACIÓN ────────────────────────────────
document.getElementById("btn-back").addEventListener("click", () => { loadActivities(); showScreen("screen-activities"); });
document.getElementById("btn-new").addEventListener("click",  () => { loadActivities(); showScreen("screen-activities"); });

// ── TOAST ─────────────────────────────────────
function showToast(msg, isError = false) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.style.borderColor = isError ? "#ff6060" : "var(--pink)";
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 3500);
}

loadActivities();