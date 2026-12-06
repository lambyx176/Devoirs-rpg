// --- 1. FORMULES D'XP DE MINECRAFT ---
function getTotalXPForLevel(level) {
    if (level <= 16) return level * level + 6 * level;
    if (level <= 31) return Math.floor(2.5 * level * level - 40.5 * level + 360);
    return Math.floor(4.5 * level * level - 162.5 * level + 2220);
}

function getXPToNextLevel(level) {
    if (level <= 15) return 2 * level + 7;
    if (level <= 30) return 5 * level - 38;
    return 9 * level - 158;
}

function calculateLevelFromTotalXP(totalXP) {
    let level = 0;
    while (getTotalXPForLevel(level + 1) <= totalXP) level++;
    const currentLevelXP = totalXP - getTotalXPForLevel(level);
    const neededXP = getXPToNextLevel(level);
    return { level, currentLevelXP, neededXP };
}

// --- 2. ÉTAT DU JOUEUR (LOCALSTORAGE) ---
const defaultState = {
    totalXP: 0,
    gold: 50,
    theme: "default",
    inventory: { hint: 1, double: 1 },
    doubleActive: false,
    history: [],
    badges: [],
    workerUrl: "",
    workerToken: ""
};

let state;
try {
    state = { ...defaultState, ...(JSON.parse(localStorage.getItem("questHomeworkState")) || {}) };
    state.inventory = { ...defaultState.inventory, ...(state.inventory || {}) };
    state.workerToken ||= "";
} catch (error) {
    state = { ...defaultState, inventory: { ...defaultState.inventory } };
}
let activeChallenge = null;
let apiSettingsUnlocked = false;

function saveState() {
    localStorage.setItem("questHomeworkState", JSON.stringify(state));
    updateUI();
}

// --- 3. PROGRESSION (TITRES, FAMILIER, BADGES) ---
const titles = [
    { minLvl: 0, name: "Apprenti Novice" },
    { minLvl: 3, name: "Scribe Érudit" },
    { minLvl: 6, name: "Chevalier du Savoir" },
    { minLvl: 10, name: "Archimage Académique" },
    { minLvl: 15, name: "Légende de l'Olympe" }
];

const pets = [
    { minLvl: 0, emoji: "🥚", name: "Œuf Mystérieux", desc: "Éclot au niveau 3" },
    { minLvl: 3, emoji: "🐣", name: "Poussin Curieux", desc: "Évolue au niveau 6" },
    { minLvl: 6, emoji: "🦊", name: "Renard Astucieux", desc: "Évolue au niveau 10" },
    { minLvl: 10, emoji: "🐉", name: "Dragon Céleste", desc: "Forme ultime atteinte !" }
];

const allBadges = [
    { id: "first", icon: "🗡️", name: "1ère Quête", check: s => s.history.some(h => h.completed) },
    { id: "fixer", icon: "🛠️", name: "Rédemption", check: s => s.history.some(h => h.corrected) },
    { id: "lvl5", icon: "⭐", name: "Niveau 5", check: s => calculateLevelFromTotalXP(s.totalXP).level >= 5 },
    { id: "rich", icon: "💰", name: "Trésorier", check: s => s.gold >= 300 },
    { id: "streak3", icon: "🔥", name: "3 Devoirs", check: s => s.history.filter(h => h.completed).length >= 3 },
    { id: "pvp", icon: "🤝", name: "Duelliste", check: s => s.pvpWon }
];

// --- 4. MISE À JOUR DE L'INTERFACE ---
function updateUI() {
    const { level, currentLevelXP, neededXP } = calculateLevelFromTotalXP(state.totalXP);

    document.getElementById("player-level").innerText = level;
    document.getElementById("total-xp").innerText = state.totalXP;
    document.getElementById("player-gold").innerText = state.gold;
    document.getElementById("xp-text").innerText = currentLevelXP + " / " + neededXP + " XP";
    document.getElementById("xp-bar").style.width = ((currentLevelXP / neededXP) * 100) + "%";

    const currentTitle = [...titles].reverse().find(t => level >= t.minLvl);
    document.getElementById("player-title").innerText = currentTitle.name;
    const currentPet = [...pets].reverse().find(p => level >= p.minLvl);
    document.getElementById("pet-emoji").innerText = currentPet.emoji;
    document.getElementById("pet-name").innerText = currentPet.name;
    document.getElementById("pet-desc").innerText = currentPet.desc;
    document.getElementById("inv-hint").innerText = state.inventory.hint;
    document.getElementById("inv-double").innerText = state.inventory.double;
    document.getElementById("double-xp-status").style.display = state.doubleActive ? "block" : "none";

    document.documentElement.setAttribute("data-theme", state.theme);
    ["neon", "parchment", "pixel"].forEach((theme, idx) => {
        const reqLvl = [5, 10, 15][idx];
        const btn = document.getElementById("btn-theme-" + theme);
        if (!btn) return;
        if (level >= reqLvl) {
            btn.innerText = state.theme === theme ? "Équipé" : "Équiper";
            btn.disabled = false;
        } else {
            btn.innerText = "Niv. " + reqLvl + " requis";
            btn.disabled = true;
        }
    });

    const badgesContainer = document.getElementById("badges-container");
    if (badgesContainer) {
        badgesContainer.innerHTML = "";
        allBadges.forEach(b => {
            const badge = document.createElement("div");
            badge.className = "badge" + (b.check(state) ? " unlocked" : "");
            badge.innerHTML = '<div style="font-size:20px;">' + b.icon + "</div>" + b.name;
            badgesContainer.appendChild(badge);
        });
    }

    const historyList = document.getElementById("history-list");
    if (historyList) {
        historyList.innerHTML = state.history.length === 0 ? "<p>Aucune quête enregistrée.</p>" : "";
        state.history.slice().reverse().forEach(h => {
            const item = document.createElement("div");
            item.className = "history-item" + (h.completed ? "" : " failed");
            item.innerHTML = "<strong></strong> - " + (h.completed ? "✅ Validé" : ("❌ " + h.errors + " faute(s)")) + "<br><small></small>";
            item.querySelector("strong").textContent = h.title;
            item.querySelector("small").textContent = h.date;
            historyList.appendChild(item);
        });
    }

    const workerUrl = document.getElementById("worker-url");
    if (workerUrl) workerUrl.value = state.workerUrl || "";
    const workerToken = document.getElementById("worker-token");
    if (workerToken) workerToken.value = state.workerToken || "";
}

function setupApiSettings() {
    const panel = document.getElementById("tab-config");
    if (!panel) return;
    panel.innerHTML = `
        <h2>🤖 Configuration de l’IA</h2>
        <p>Relie un relais serveur compatible OpenAI. La clé IA doit rester sur le serveur, jamais dans cette page.</p>
        <label for="worker-url">URL du relais API :</label>
        <input type="url" id="worker-url" placeholder="https://mon-relais.workers.dev" autocomplete="url">
        <label for="worker-token">Code d’accès du relais :</label>
        <input type="password" id="worker-token" placeholder="Code défini sur le serveur" autocomplete="new-password">
        <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button type="button" onclick="saveConfig()">💾 Enregistrer</button>
            <button type="button" class="secondary" onclick="testApiConnection()">🔌 Tester</button>
        </div>
        <p id="api-status" role="status" aria-live="polite" style="margin-top:12px"></p>
        <hr style="margin:18px 0;border-color:var(--border)">
        <p><strong>Mise en route :</strong> déploie <code>worker.js</code> sur Cloudflare Workers et configure les secrets <code>OPENAI_API_KEY</code> et <code>APP_ACCESS_TOKEN</code>. Colle ensuite l’URL du Worker et le même code d’accès ici.</p>
        <p style="font-size:12px;opacity:.8;margin-top:8px">Mot de passe de l’onglet : <strong>RPG7</strong>. Comme cette page est publique, il s’agit d’une protection visuelle, pas d’un contrôle de sécurité fiable.</p>
    `;
}

// --- 5. IA & VÉRIFICATION DES EXERCICES ---
function simpleHash(str) {
    return str.toLowerCase().replace(/\s+/g, "").slice(0, 40);
}

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });
}

async function submitHomework(isHint) {
    const title = document.getElementById("quest-title").value.trim() || "Exercice sans titre";
    const text = document.getElementById("quest-text").value.trim();
    const fileInput = document.getElementById("quest-file");
    const feedbackBox = document.getElementById("ai-feedback");

    if (!text && fileInput.files.length === 0) {
        alert("Ajoute un texte ou une photo de ton devoir !");
        return;
    }

    if (isHint) {
        if (state.inventory.hint <= 0) return alert("Tu n'as plus de Joker Indice !");
        state.inventory.hint--;
        saveState();
    }

    feedbackBox.style.display = "block";
    feedbackBox.textContent = "⏳ L’IA analyse ton exercice…";

    try {
        let imageBase64 = null;
        if (fileInput.files.length > 0 && fileInput.files[0].type.startsWith("image/")) {
            imageBase64 = await fileToBase64(fileInput.files[0]);
        }

        const questHash = simpleHash(title + text);
        const pastAttempt = state.history.find(h => h.hash === questHash);
        let result;

        if (state.workerUrl) {
            const response = await fetch(state.workerUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...(state.workerToken ? { "Authorization": "Bearer " + state.workerToken } : {})
                },
                body: JSON.stringify({
                    mode: isHint ? "hint" : "grade",
                    title,
                    text,
                    image: imageBase64,
                    pastAttempt: pastAttempt || null
                })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "Le relais a refusé la demande (HTTP " + response.status + ").");
            result = data;
            if (!Number.isInteger(result.errorsCount) || typeof result.feedback !== "string") {
                throw new Error("Réponse invalide du relais IA.");
            }
        } else {
            await new Promise(resolve => setTimeout(resolve, 500));
            const hasFakeError = text.toLowerCase().includes("faux") || text.length < 15;
            result = {
                errorsCount: isHint ? 0 : (hasFakeError ? 2 : 0),
                feedback: isHint
                    ? "💡 Vérifie bien les signes et relis la consigne étape par étape !"
                    : (hasFakeError
                        ? "Mode local : configure l’API pour une vraie analyse."
                        : "Mode local uniquement : aucune IA externe n’a été appelée.")
            };
        }

        if (isHint) {
            feedbackBox.textContent = "💡 Indice : " + result.feedback;
            return;
        }

        let earnedXP = 0;
        let earnedGold = 0;
        let statusMsg = "";

        if (pastAttempt && pastAttempt.completed) {
            statusMsg = "⚠️ Exercice déjà validé précédemment ! Aucun gain d’XP supplémentaire.";
        } else if (pastAttempt && !pastAttempt.completed) {
            const errorsFixed = Math.max(0, pastAttempt.errors - result.errorsCount);
            if (errorsFixed > 0) {
                earnedXP = errorsFixed * 15;
                earnedGold = errorsFixed * 10;
                statusMsg = "🛠️ Correction réussie ! " + errorsFixed + " faute(s) corrigée(s) (+" + earnedXP + " XP).";
            } else {
                statusMsg = "❌ Il reste " + result.errorsCount + " faute(s). Aucune erreur corrigée pour le moment.";
            }
            pastAttempt.errors = result.errorsCount;
            if (result.errorsCount === 0) {
                pastAttempt.completed = true;
                pastAttempt.corrected = true;
            }
        } else {
            if (result.errorsCount === 0) {
                earnedXP = 40;
                earnedGold = 25;
                statusMsg = "🎉 Quête accomplie ! (+40 XP, +25 🪙)";
            } else {
                statusMsg = "⚠️ Quête incomplète : " + result.errorsCount + " faute(s) détectée(s).";
            }
            state.history.push({
                id: Date.now(),
                hash: questHash,
                title,
                errors: result.errorsCount,
                completed: result.errorsCount === 0,
                corrected: false,
                date: new Date().toLocaleDateString()
            });
        }

        if (activeChallenge && result.errorsCount < activeChallenge.errors && result.errorsCount === 0) {
            earnedXP += 30;
            statusMsg += " Défi d’ami remporté : +30 XP !";
            state.pvpWon = true;
            activeChallenge = null;
        }
        if (earnedXP > 0 && state.doubleActive) {
            earnedXP *= 2;
            state.doubleActive = false;
            statusMsg += " (XP doublée !)";
        }

        state.totalXP += earnedXP;
        state.gold += earnedGold;
        saveState();
        feedbackBox.textContent = statusMsg + "\n" + result.feedback;
    } catch (error) {
        feedbackBox.textContent = "❌ " + (error.message || "Erreur de connexion au relais IA.");
    }
}

// --- 6. MODE ENTRAÎNEMENT ---
let currentTrainingAns = "";

function generateTraining() {
    const subj = document.getElementById("train-subject").value;
    document.getElementById("training-area").style.display = "block";
    document.getElementById("training-result").innerText = "";
    const a = Math.floor(Math.random() * 15) + 5;
    const b = Math.floor(Math.random() * 15) + 5;
    document.getElementById("training-question").innerText = "[" + subj + "] Question flash : Combien font " + a + " × " + b + " ?";
    currentTrainingAns = String(a * b);
}

function checkTraining() {
    const ans = document.getElementById("training-answer").value.trim();
    const res = document.getElementById("training-result");
    if (ans === currentTrainingAns) {
        state.totalXP += 10;
        state.gold += 5;
        saveState();
        res.innerText = "✅ Bonne réponse ! +10 XP & +5 🪙";
        currentTrainingAns = "";
    } else {
        res.innerText = "❌ Raté, essaie encore !";
    }
}

// --- 7. DÉFI ENTRE AMIS ---
function generateChallengeCode() {
    if (state.history.length === 0) return alert("Fais d'abord un exercice !");
    const last = state.history[state.history.length - 1];
    const payload = {
        title: last.title,
        errors: last.errors,
        challengerLvl: calculateLevelFromTotalXP(state.totalXP).level
    };
    document.getElementById("pvp-export").value = btoa(encodeURIComponent(JSON.stringify(payload)));
}

function loadChallengeCode() {
    try {
        const code = document.getElementById("pvp-import").value.trim();
        const data = JSON.parse(decodeURIComponent(atob(code)));
        if (!data || typeof data.title !== "string" || !Number.isInteger(data.errors)) throw new Error("invalid");
        activeChallenge = data;
        document.getElementById("pvp-active-box").style.display = "block";
        document.getElementById("pvp-info").textContent = '⚔️ Défi chargé : "' + data.title + '" (' + data.errors + ' faute(s)). Va dans l’onglet Quête et réussis cet exercice sans faute pour gagner +30 XP bonus !';
    } catch (error) {
        alert("Code de défi invalide !");
    }
}

// --- 8. BOUTIQUE & CONFIGURATION ---
function buyItem(type, cost) {
    if (state.gold < cost) return alert("Pas assez de pièces d'or !");
    state.gold -= cost;
    state.inventory[type]++;
    saveState();
}

function activateDoubleXP() {
    if (state.inventory.double <= 0 || state.doubleActive) return;
    state.inventory.double--;
    state.doubleActive = true;
    saveState();
}

function setTheme(theme) {
    state.theme = theme;
    saveState();
}

function unlockOrEquipTheme(theme, reqLvl) {
    if (calculateLevelFromTotalXP(state.totalXP).level >= reqLvl) setTheme(theme);
}

function saveConfig() {
    state.workerUrl = document.getElementById("worker-url").value.trim();
    state.workerToken = document.getElementById("worker-token").value.trim();
    saveState();
    const status = document.getElementById("api-status");
    if (status) status.textContent = "✅ Configuration enregistrée sur cet appareil.";
}

async function testApiConnection() {
    const status = document.getElementById("api-status");
    const url = document.getElementById("worker-url").value.trim();
    const token = document.getElementById("worker-token").value.trim();
    if (!url) {
        status.textContent = "❌ Ajoute d’abord l’URL de ton relais.";
        return;
    }
    status.textContent = "⏳ Test en cours…";
    try {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(token ? { "Authorization": "Bearer " + token } : {})
            },
            body: JSON.stringify({ mode: "ping" })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.ok) throw new Error(data.error || "Réponse HTTP " + response.status);
        status.textContent = "✅ Connexion au relais réussie.";
    } catch (error) {
        status.textContent = "❌ Test impossible : " + (error.message || "vérifie l’URL, le code et les règles CORS du relais.");
    }
}

function switchTab(tabName, evt) {
    if (tabName === "config" && !apiSettingsUnlocked) {
        const password = prompt("Mot de passe pour ouvrir les paramètres API :");
        if (password !== "RPG7") {
            if (password !== null) alert("Mot de passe incorrect.");
            return;
        }
        apiSettingsUnlocked = true;
    }

    document.querySelectorAll(".tab-content").forEach(el => el.classList.remove("active"));
    document.querySelectorAll(".tab-btn").forEach(el => el.classList.remove("active"));
    const panel = document.getElementById("tab-" + tabName);
    if (!panel) return;
    panel.classList.add("active");
    if (evt && evt.currentTarget) evt.currentTarget.classList.add("active");
}

function resetData() {
    if (confirm("Effacer toute ta progression RPG ?")) {
        localStorage.removeItem("questHomeworkState");
        location.reload();
    }
}

setupApiSettings();
updateUI();
