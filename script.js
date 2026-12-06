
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
    while (getTotalXPForLevel(level + 1) <= totalXP) {
        level++;
    }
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
    workerUrl: ""
};

let state = JSON.parse(localStorage.getItem("questHomeworkState")) || defaultState;
let activeChallenge = null;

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

    // Titre
    const currentTitle = [...titles].reverse().find(t => level >= t.minLvl);
    document.getElementById("player-title").innerText = currentTitle.name;

    // Familier
    const currentPet = [...pets].reverse().find(p => level >= p.minLvl);
    document.getElementById("pet-emoji").innerText = currentPet.emoji;
    document.getElementById("pet-name").innerText = currentPet.name;
    document.getElementById("pet-desc").innerText = currentPet.desc;

    // Inventaire
    document.getElementById("inv-hint").innerText = state.inventory.hint;
    document.getElementById("inv-double").innerText = state.inventory.double;
    document.getElementById("double-xp-status").style.display = state.doubleActive ? "block" : "none";

    // Thème
    document.documentElement.setAttribute("data-theme", state.theme);
    const themeLevels = [5, 10, 15];
    ["neon", "parchment", "pixel"].forEach((t, idx) => {
        const reqLvl = themeLevels[idx];
        const btn = document.getElementById("btn-theme-" + t);
        if (btn) {
            if (level >= reqLvl) {
                btn.innerText = state.theme === t ? "Équipé" : "Équiper";
                btn.disabled = false;
            } else {
                btn.innerText = "Niv. " + reqLvl + " requis";
                btn.disabled = true;
            }
        }
    });

    // Badges
    const badgesContainer = document.getElementById("badges-container");
    badgesContainer.innerHTML = "";
    allBadges.forEach(b => {
        const unlocked = b.check(state);
        badgesContainer.innerHTML += '<div class="badge ' + (unlocked ? "unlocked" : "") + '">' +
            '<div style="font-size:20px;">' + b.icon + "</div>" + b.name +
        "</div>";
    });

    // Historique
    const historyList = document.getElementById("history-list");
    historyList.innerHTML = state.history.length === 0 ? "<p>Aucune quête enregistrée.</p>" : "";
    state.history.slice().reverse().forEach(h => {
        const statusText = h.completed ? "✅ Validé" : ("❌ " + h.errors + " faute(s)");
        historyList.innerHTML += '<div class="history-item ' + (h.completed ? "" : "failed") + '">' +
            "<strong>" + h.title + "</strong> - " + statusText +
            "<br><small>" + h.date + "</small>" +
        "</div>";
    });

    document.getElementById("worker-url").value = state.workerUrl || "";
}

// --- 5. LOGIQUE IA & VÉRIFICATION AVEC HISTORIQUE ---
function simpleHash(str) {
    return str.toLowerCase().replace(/\s+/g, "").slice(0, 40);
}

async function fileToBase64(file) {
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
    feedbackBox.innerHTML = "⏳ <em>Le Sage IA analyse ton parchemin et consulte ton historique...</em>";

    let imageBase64 = null;
    if (fileInput.files.length > 0 && fileInput.files[0].type.startsWith("image/")) {
        imageBase64 = await fileToBase64(fileInput.files[0]);
    }

    const questHash = simpleHash(title + text);
    const pastAttempt = state.history.find(h => h.hash === questHash);

    let result;
    if (state.workerUrl) {
        try {
            const response = await fetch(state.workerUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    mode: isHint ? "hint" : "grade",
                    title: title,
                    text: text,
                    image: imageBase64,
                    pastAttempt: pastAttempt || null
                })
            });
            result = await response.json();
        } catch (e) {
            feedbackBox.innerHTML = "❌ Erreur de connexion au relais serveur.";
            return;
        }
    } else {
        await new Promise(r => setTimeout(r, 800));
        const hasFakeError = text.toLowerCase().includes("faux") || text.length < 15;
        result = {
            isCompleted: true,
            errorsCount: isHint ? 0 : (hasFakeError ? 2 : 0),
            feedback: isHint 
                ? "💡 Indice du Sage : Vérifie bien les signes et relis la consigne étape par étape !"
                : (hasFakeError 
                    ? "J'ai repéré 2 petites erreurs dans ton raisonnement. Corrige-les pour récupérer ton XP !" 
                    : "Excellent travail ! Tout est juste et bien rédigé.")
        };
    }

    if (isHint) {
        feedbackBox.innerHTML = "<strong>💡 Indice utilisé :</strong><br>" + result.feedback;
        return;
    }

    let earnedXP = 0;
    let earnedGold = 0;
    let statusMsg = "";

    if (pastAttempt && pastAttempt.completed) {
        statusMsg = "⚠️ <strong>Exercice déjà validé précédemment !</strong> Aucun gain d'XP supplémentaire.";
    } else if (pastAttempt && !pastAttempt.completed) {
        const errorsFixed = Math.max(0, pastAttempt.errors - result.errorsCount);
        if (errorsFixed > 0) {
            earnedXP = errorsFixed * 15;
            earnedGold = errorsFixed * 10;
            statusMsg = "🛠️ <strong>Correction réussie !</strong> Tu as corrigé " + errorsFixed + " faute(s) (+" + earnedXP + " XP).";
        } else {
            statusMsg = "❌ Il reste encore " + result.errorsCount + " faute(s). Aucune erreur corrigée pour le moment.";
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
            statusMsg = "🎉 <strong>Quête accomplie du premier coup !</strong> (+" + earnedXP + " XP, +" + earnedGold + " 🪙)";
        } else {
            statusMsg = "⚠️ <strong>Quête incomplète :</strong> " + result.errorsCount + " faute(s) détectée(s). Corrige-les pour gagner de l'XP !";
        }
        state.history.push({
            id: Date.now(),
            hash: questHash,
            title: title,
            errors: result.errorsCount,
            completed: result.errorsCount === 0,
Utilisez le code avec précaution.
corrected: false,
date: new Date().toLocaleDateString()
});
}
if (activeChallenge && result.errorsCount < activeChallenge.errors && result.errorsCount === 0) {
earnedXP += 30;
statusMsg += "<br>🏆 Défi d'ami remporté ! Bonus de +30 XP !";
state.pvpWon = true;
activeChallenge = null;
}
if (earnedXP > 0 && state.doubleActive) {
earnedXP *= 2;
state.doubleActive = false;
statusMsg += " (Doublé par ta potion !)";
}
state.totalXP += earnedXP;
state.gold += earnedGold;
saveState();
feedbackBox.innerHTML = statusMsg + "<br>" + result.feedback;
}
// --- 6. MODE ENTRAÎNEMENT ---
let currentTrainingAns = "";
function generateTraining() {
const subj = document.getElementById("train-subject").value;
const area = document.getElementById("training-area");
area.style.display = "block";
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
res.innerHTML = "✅ Bonne réponse ! +10 XP & +5 🪙";
currentTrainingAns = "";
} else {
res.innerHTML = "❌ Raté, essaie encore !";
}
}
// --- 7. DÉFI ENTRE AMIS (ENCODAGE BASE64 SANS SERVEUR) ---
function generateChallengeCode() {
if (state.history.length === 0) return alert("Fais d'abord un exercice !");
const last = state.history[state.history.length - 1];
const payload = {
title: last.title,
errors: last.errors,
challengerLvl: calculateLevelFromTotalXP(state.totalXP).level
};
const code = btoa(encodeURIComponent(JSON.stringify(payload)));
document.getElementById("pvp-export").value = code;
}
function loadChallengeCode() {
try {
const code = document.getElementById("pvp-import").value.trim();
const data = JSON.parse(decodeURIComponent(atob(code)));
activeChallenge = data;
document.getElementById("pvp-active-box").style.display = "block";
document.getElementById("pvp-info").innerHTML =
  '⚔️ Défi chargé : "' + data.title + '" (Score de ton ami : ' +
  data.errors + ' faute(s)).<br>Va dans l\'onglet Quête et réussis cet exercice avec 0 faute pour gagner +30 XP bonus !';
} catch (e) {
alert("Code de défi invalide !");
}
}
// --- 8. BOUTIQUE & UTILITAIRES ---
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
function setTheme(theme) { state.theme = theme; saveState(); }
function unlockOrEquipTheme(theme, reqLvl) {
if (calculateLevelFromTotalXP(state.totalXP).level >= reqLvl) setTheme(theme);
}
function saveConfig() {
state.workerUrl = document.getElementById("worker-url").value.trim();
saveState();
alert("Configuration enregistrée !");
}
function switchTab(tabName, evt) {
document.querySelectorAll(".tab-content").forEach(el => el.classList.remove("active"));
document.querySelectorAll(".tab-btn").forEach(el => el.classList.remove("active"));
document.getElementById("tab-" + tabName).classList.add("active");
if (evt && evt.currentTarget) evt.currentTarget.classList.add("active");
}
function resetData() {
if (confirm("Effacer toute ta progression RPG ?")) {
localStorage.removeItem("questHomeworkState");
location.reload();
}
}
updateUI();
