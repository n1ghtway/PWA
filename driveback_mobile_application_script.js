const $ = (id) => document.getElementById(id);

let activeTab = "cam";
let isRecording = true;
let recSeconds = 0;
let tripSeconds = 47 * 60;
let speed = 0;
let gSensor = "0.1 g";
let micActive = false;
let cameraActive = false;
let toastTimer;
let impactResetTimer;
let clips = [
  { id: 1, time: "Aujourd’hui 08:12", label: "Auto-sauvegardé · impact détecté", locked: true },
  { id: 2, time: "Hier 18:40", label: "Sauvegardé manuellement", locked: true }
];
let maintenanceItems = [
  { id: 0, title: "Vidange moteur", status: "Dans ~1 200 km", badge: "soon", badgeText: "Bientôt", desc: "L'huile usée use le moteur. Programmez une visite d'ici un mois pour étaler les coûts.", minPrice: 60, maxPrice: 90, quote: "", result: null },
  { id: 1, title: "Vérification batterie", status: "Sous 2 semaines", badge: "soon", badgeText: "Bientôt", desc: "Les batteries anciennes lâchent souvent par temps froid. Un test rapide coûte généralement peu.", minPrice: 0, maxPrice: 20, quote: "", result: null },
  { id: 2, title: "Pression des pneus", status: "Vérifié il y a 5 jours", badge: "ok", badgeText: "OK", desc: "Rien à faire pour le moment. Prochain rappel dans 3 semaines.", minPrice: 0, maxPrice: 5, quote: "", result: null },
  { id: 3, title: "Contrôle technique", status: "Dans 3 semaines", badge: "now", badgeText: "Réserver", desc: "La date limite approche. Réservez un créneau dès maintenant pour éviter une amende.", minPrice: 80, maxPrice: 100, quote: "", result: null }
];

function formatTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
function formatFatigueTime(seconds) {
  return `${Math.floor(seconds / 3600)} h ${Math.floor((seconds % 3600) / 60)} min`;
}
function showToast(message) {
  $("toast").textContent = message;
  $("toast").classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.add("hidden"), 2800);
}
function setTab(tab) {
  activeTab = tab;
  document.querySelectorAll(".tab-panel").forEach(panel => panel.classList.toggle("active", panel.id === `tab-${tab}`));
  document.querySelectorAll(".tab-button").forEach(button => {
    const selected = button.dataset.tab === tab;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-selected", String(selected));
  });
}

// Vitesse réelle via le GPS (0 si indisponible ou à l'arrêt)
function setupSpeed() {
  if (!navigator.geolocation) {
    speed = 0;
    updateDashboard();
    showToast("GPS non disponible · vitesse à 0");
    return;
  }
  navigator.geolocation.watchPosition(
    (pos) => {
      const ms = pos.coords.speed; // en m/s, peut être null
      let kmh = (ms === null || Number.isNaN(ms)) ? 0 : Math.round(ms * 3.6);
      if (kmh < 3) kmh = 0; // évite les petites valeurs parasites à l'arrêt
      speed = kmh;
      updateDashboard();
    },
    () => {
      speed = 0;
      updateDashboard();
      showToast("Autorisez la localisation pour afficher la vitesse");
    },
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 }
  );
}

function renderClips() {
  $("clipList").innerHTML = clips.map(clip => `
    <div class="clip-card">
      <div class="clip-thumb"></div>
      <div class="clip-copy"><b>${escapeHTML(clip.time)}</b><span>${escapeHTML(clip.label)}</span></div>
      <span class="locked">Verrouillé</span>
    </div>`).join("");
}
function renderMaintenance() {
  $("maintenanceList").innerHTML = maintenanceItems.map(item => `
    <article class="maintenance-card" data-maintenance="${item.id}">
      <button class="maintenance-heading" type="button" aria-expanded="false">
        <span class="maintenance-title"><b>${escapeHTML(item.title)}</b><span>${escapeHTML(item.status)}</span></span>
        <span class="badge ${item.badge}">${escapeHTML(item.badgeText)}</span>
      </button>
      <div class="maintenance-details">
        <p>${escapeHTML(item.desc)}</p>
        <p class="price-line">Prix habituel : €${item.minPrice}–${item.maxPrice}</p>
        <div class="quote-box">
          <label for="quote-${item.id}">Vous avez un devis de garage ?</label>
          <div class="quote-row">
            <input id="quote-${item.id}" type="number" min="0" step="0.01" placeholder="€" value="${escapeHTML(item.quote)}">
            <button type="button" data-check-quote="${item.id}">Est-ce équitable ?</button>
          </div>
          ${item.result ? `<div class="quote-result ${item.result.startsWith("Prix équitable") ? "good" : "bad"}">${escapeHTML(item.result)}</div>` : ""}
        </div>
      </div>
    </article>`).join("");
}
function updateDashboard() {
  $("recordStatus").textContent = isRecording ? `REC ${formatTime(recSeconds)}` : "PAUSE";
  $("recordDot").classList.toggle("paused", !isRecording);
  $("recordButtonTitle").textContent = isRecording ? "Enregistrement" : "En pause";
  $("recordButtonSub").textContent = isRecording ? "Appuyer pour arrêter" : "Appuyer pour enregistrer";
  $("cameraSpeed").textContent = speed;
  $("navSpeed").textContent = speed;
  $("fullscreenSpeed").textContent = speed;
  $("mapRecordTime").textContent = formatTime(recSeconds);
  $("gSensor").textContent = gSensor;
  $("speedAlert").classList.toggle("visible", speed > 50);
  $("tripTime").textContent = formatTime(tripSeconds);
  const limitSeconds = Number($("fatigueLimit").value) * 60;
  const progress = Math.min(tripSeconds / limitSeconds, 1);
  $("ringProgress").style.strokeDashoffset = String(2 * Math.PI * 80 * (1 - progress));
  $("fatigueAlert").classList.toggle("visible", tripSeconds >= limitSeconds);
  $("fatigueDuration").textContent = formatFatigueTime(tripSeconds);
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

document.querySelectorAll(".tab-button").forEach(button => button.addEventListener("click", () => setTab(button.dataset.tab)));
$("recordButton").addEventListener("click", () => { isRecording = !isRecording; updateDashboard(); });
$("impactButton").addEventListener("click", () => {
  if (!isRecording) { showToast("Veuillez démarrer l'enregistrement d'abord"); return; }
  gSensor = "3.8 g";
  const now = new Date();
  const time = `Aujourd’hui ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  clips.unshift({ id: Date.now(), time, label: "Auto-sauvegardé · impact détecté", locked: true });
  renderClips(); updateDashboard();
  showToast("Impact détecté · clip enregistré et verrouillé");
  clearTimeout(impactResetTimer);
  impactResetTimer = setTimeout(() => { gSensor = "0.1 g"; updateDashboard(); }, 2500);
});
$("voiceButton").addEventListener("click", () => {
  micActive = true;
  $("voiceButton").classList.add("active");
  showToast('Écoute… essayez “Naviguer vers la maison”');
  setTimeout(() => { micActive = false; $("voiceButton").classList.remove("active"); }, 3000);
});
$("sosTrigger").addEventListener("click", () => $("sosModal").classList.remove("hidden"));
$("cancelSOS").addEventListener("click", () => $("sosModal").classList.add("hidden"));
$("confirmSOS").addEventListener("click", () => {
  $("sosModal").classList.add("hidden");
  window.location.href = "tel:112";
});
function openMap() { $("fullscreenMap").classList.remove("hidden"); }
$("mapPreview").addEventListener("click", openMap);
$("mapPreview").addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openMap(); } });
$("closeMap").addEventListener("click", () => $("fullscreenMap").classList.add("hidden"));

$("maintenanceList").addEventListener("click", event => {
  const checkButton = event.target.closest("[data-check-quote]");
  if (checkButton) {
    const id = Number(checkButton.dataset.checkQuote);
    const item = maintenanceItems.find(entry => entry.id === id);
    const input = $(`quote-${id}`);
    item.quote = input.value;
    const value = Number.parseFloat(item.quote);
    if (item.quote.trim() === "" || Number.isNaN(value) || value < 0) {
      item.result = "Veuillez entrer un montant valide.";
    } else if (value <= item.maxPrice * 1.15) {
      item.result = "Prix équitable. Dans la fourchette habituelle.";
    } else {
      item.result = "Supérieur à la moyenne. Demandez un devis détaillé.";
    }
    renderMaintenance();
    const card = document.querySelector(`[data-maintenance="${id}"]`);
    card.classList.add("open");
    card.querySelector(".maintenance-heading").setAttribute("aria-expanded", "true");
    return;
  }
  const heading = event.target.closest(".maintenance-heading");
  if (heading) {
    const card = heading.closest(".maintenance-card");
    const wasOpen = card.classList.contains("open");
    document.querySelectorAll(".maintenance-card").forEach(element => {
      element.classList.remove("open");
      element.querySelector(".maintenance-heading").setAttribute("aria-expanded", "false");
    });
    if (!wasOpen) {
      card.classList.add("open");
      heading.setAttribute("aria-expanded", "true");
    }
  }
});
$("maintenanceList").addEventListener("input", event => {
  if (event.target.matches('input[id^="quote-"]')) {
    const id = Number(event.target.id.replace("quote-", ""));
    const item = maintenanceItems.find(entry => entry.id === id);
    if (item) item.quote = event.target.value;
  }
});
$("fatigueLimit").addEventListener("change", updateDashboard);
$("skipButton").addEventListener("click", () => {
  tripSeconds = Math.max(0, Number($("fatigueLimit").value) * 60 - 300);
  updateDashboard();
});
$("pauseButton").addEventListener("click", () => {
  tripSeconds = 0;
  updateDashboard();
  showToast("Pause enregistrée · minuteur réinitialisé");
});

// Accès à la caméra arrière si le navigateur, le matériel et les permissions le permettent.
async function setupCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    $("cameraMessage").textContent = "Caméra non disponible. Mode simulation actif.";
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    $("cameraVideo").srcObject = stream;
    cameraActive = true;
    $("cameraFallback").style.display = "none";
    window.addEventListener("pagehide", () => stream.getTracks().forEach(track => track.stop()), { once: true });
  } catch (error) {
    console.warn("Caméra non accessible, utilisation du mode simulé.", error);
    $("cameraMessage").textContent = "Caméra non disponible (permissions refusées ou absente). Mode simulation actif.";
  }
}

renderClips();
renderMaintenance();
updateDashboard();
setupCamera();
setupSpeed();   // <-- ajouté
setInterval(() => {
  if (isRecording) recSeconds++;
  tripSeconds++;
  // (ligne "speed = Math.max(40, ...)" supprimée)
  updateDashboard();
}, 1000);
