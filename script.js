// --- DATABASE LOKAL & STATE ---
let quizDatabase = JSON.parse(localStorage.getItem('eduquiz_data')) || {
    "EQ-1234": {
        title: "Kuis Sistem Multimedia",
        questions: [{
            type: "choice",
            question: "Apa ibu kota dari Indonesia?",
            image: null,
            options: ["Surabaya", "Bandung", "Jakarta", "Yogyakarta"],
            answer: 2
        }]
    }
};

let activeQuestions = [];
let currentIndex = 0;
let score = 0;
let correctCount = 0;
let incorrectCount = 0;

let currentRoomCode = "";
let currentParticipantName = "";
let tempQuestionsList = [];

let activeRoomsParticipants = JSON.parse(localStorage.getItem('eduquiz_participants')) || {};
let quizScores = JSON.parse(localStorage.getItem('eduquiz_scores')) || {};
let globalInterval = null;

// Navigasi Screen
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');
}

// Toggle input gambar berdasarkan tipe soal
function toggleImageType() {
    const type = document.getElementById('q-type').value;
    const imageWrapper = document.getElementById('wrapper-q-image');
    imageWrapper.style.display = (type === 'image') ? 'block' : 'none';
}

// Tambah soal ke daftar sementara saat admin membuat kuis
function addAnotherQuestion() {
    const qText = document.getElementById('q-text').value.trim();
    const qType = document.getElementById('q-type').value;
    const qImage = document.getElementById('q-image-url').value.trim();
    const opt0 = document.getElementById('q-opt-0').value.trim();
    const opt1 = document.getElementById('q-opt-1').value.trim();
    const opt2 = document.getElementById('q-opt-2').value.trim();
    const opt3 = document.getElementById('q-opt-3').value.trim();
    const qAnswer = parseInt(document.getElementById('q-answer').value);

    if (!qText || !opt0 || !opt1 || !opt2 || !opt3) {
        alert("⚠️ Pertanyaan dan semua pilihan jawaban (A-D) wajib diisi!");
        return;
    }

    if (qType === 'image' && !qImage) {
        alert("⚠️ Untuk tipe soal 'Tebak Gambar', link gambar wajib diisi!");
        return;
    }

    tempQuestionsList.push({
        type: qType,
        question: qText,
        image: qType === 'image' ? qImage : null,
        options: [opt0, opt1, opt2, opt3],
        answer: qAnswer
    });

    document.getElementById('q-text').value = '';
    document.getElementById('q-image-url').value = '';
    document.getElementById('q-opt-0').value = '';
    document.getElementById('q-opt-1').value = '';
    document.getElementById('q-opt-2').value = '';
    document.getElementById('q-opt-3').value = '';
    document.getElementById('q-type').value = 'choice';
    toggleImageType();

    document.getElementById('current-question-header').innerText = `Soal ke-${tempQuestionsList.length + 1}`;
    alert(`✅ Soal #${tempQuestionsList.length} berhasil ditambahkan! Silakan buat soal berikutnya atau klik 'Selesai & Simpan'.`);
}

// Simpan semua soal ke database lokal & buat room
function finalizeAndSaveQuiz() {
    const qText = document.getElementById('q-text').value.trim();
    if (qText && tempQuestionsList.length === 0) {
        addAnotherQuestion();
    }

    if (tempQuestionsList.length === 0) {
        alert("⚠️ Harap buat minimal 1 soal sebelum menyimpan kuis!");
        return;
    }

    const title = document.getElementById('quiz-title').value.trim() || "Kuis Tanpa Judul";
    const roomCode = "EQ-" + Math.floor(1000 + Math.random() * 9000);
    currentRoomCode = roomCode;

    quizDatabase[roomCode] = {
        title: title,
        questions: [...tempQuestionsList]
    };

    activeRoomsParticipants[roomCode] = [];

    localStorage.setItem('eduquiz_data', JSON.stringify(quizDatabase));
    localStorage.setItem('eduquiz_participants', JSON.stringify(activeRoomsParticipants));

    tempQuestionsList = [];
    document.getElementById('quiz-title').value = '';
    document.getElementById('current-question-header').innerText = `Soal ke-1`;

    document.getElementById('admin-room-code').innerText = roomCode;
    startAdminPoller(roomCode);
    showScreen('screen-admin-room');
}

// 2. PESERTA MASUK KE LOBI
function joinLobby() {
    const nameInput = document.getElementById('participant-name').value.trim();
    const inputCode = document.getElementById('join-room-code').value.trim().toUpperCase();

    if (!nameInput) {
        alert("Silakan masukkan nama kamu terlebih dahulu!");
        return;
    }
    if (!inputCode || !quizDatabase[inputCode]) {
        alert("❌ Kode Kuis tidak ditemukan!");
        return;
    }

    currentParticipantName = nameInput;
    currentRoomCode = inputCode;

    if (!activeRoomsParticipants[inputCode]) {
        activeRoomsParticipants[inputCode] = [];
    }

    // Cek duplikat nama
    if (activeRoomsParticipants[inputCode].includes(nameInput)) {
        alert("⚠️ Nama tersebut sudah digunakan di ruangan ini, gunakan nama lain!");
        return;
    }

    activeRoomsParticipants[inputCode].push(nameInput);
    localStorage.setItem('eduquiz_participants', JSON.stringify(activeRoomsParticipants));

    document.getElementById('display-my-name').innerText = nameInput;
    showScreen('screen-lobby');

    // Polling berkala untuk peserta (cek status kick, status mulai kuis, dan update daftar lobi)
    if (globalInterval) clearInterval(globalInterval);
    globalInterval = setInterval(() => {
        let participantsData = JSON.parse(localStorage.getItem('eduquiz_participants')) || {};
        let currentMembers = participantsData[currentRoomCode] || [];

        // 1. Cek apakah peserta di-kick (namanya sudah dihapus dari list room oleh admin)
        if (!currentMembers.includes(currentParticipantName)) {
            clearInterval(globalInterval);
            alert("❌ Anda telah dikeluarkan (kick) dari ruangan oleh pembuat kuis.");
            showScreen('screen-home');
            return;
        }

        // 2. Update tampilan daftar peserta di lobi peserta
        let lobbyListEl = document.getElementById('participant-lobby-list');
        lobbyListEl.innerHTML = currentMembers.map(m => `<li style="padding: 6px 10px; border-bottom: 1px solid #eee;">👤 ${m} ${m === currentParticipantName ? '(Kamu)' : ''}</li>`).join('');

        // 3. Cek apakah kuis sudah dimulai oleh admin
        let statusCheck = JSON.parse(localStorage.getItem('eduquiz_status')) || {};
        if (statusCheck[currentRoomCode] === "STARTED") {
            clearInterval(globalInterval);
            startParticipantQuiz(currentRoomCode);
        }
    }, 1000);
}

// 3. ADMIN MEMULAI KUIS
function startQuizByAdmin() {
    let quizStatus = JSON.parse(localStorage.getItem('eduquiz_status')) || {};
    quizStatus[currentRoomCode] = "STARTED";
    localStorage.setItem('eduquiz_status', JSON.stringify(quizStatus));

    alert("🚀 Kuis dimulai untuk semua peserta!");
}

// 4. FITUR KICK PESERTA OLEH ADMIN
function kickParticipant(nameToKick) {
    if (confirm(`Apakah Anda yakin ingin mengeluarkan peserta "${nameToKick}" dari ruangan?`)) {
        let participantsData = JSON.parse(localStorage.getItem('eduquiz_participants')) || {};
        if (participantsData[currentRoomCode]) {
            // Hapus nama peserta dari array
            participantsData[currentRoomCode] = participantsData[currentRoomCode].filter(name => name !== nameToKick);
            localStorage.setItem('eduquiz_participants', JSON.stringify(participantsData));
        }
    }
}

// 5. PESERTA MEMULAI KUIS
function startParticipantQuiz(roomCode) {
    activeQuestions = quizDatabase[roomCode].questions;
    document.getElementById('quiz-category-title').innerText = quizDatabase[roomCode].title;
    currentIndex = 0;
    score = 0;
    correctCount = 0;
    incorrectCount = 0;
    showScreen('screen-quiz');
    loadQuestion();
}

function loadQuestion() {
    const q = activeQuestions[currentIndex];
    document.getElementById('question-progress').innerText = `Soal ${currentIndex + 1}/${activeQuestions.length}`;
    document.getElementById('question-text').innerText = q.question;

    const mediaContainer = document.getElementById('media-container');
    mediaContainer.innerHTML = q.image ? `<img src="${q.image}" class="quiz-img" alt="Soal Gambar">` : '';

    const optionsContainer = document.getElementById('options-container');
    optionsContainer.innerHTML = '';

    q.options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.innerText = `${String.fromCharCode(65 + idx)}. ${opt}`;
        btn.onclick = () => checkAnswer(idx, btn);
        optionsContainer.appendChild(btn);
    });
}

function checkAnswer(selectedIndex, selectedBtn) {
    const q = activeQuestions[currentIndex];
    const allButtons = document.querySelectorAll('.option-btn');
    allButtons.forEach(b => b.disabled = true);

    if (selectedIndex === q.answer) {
        selectedBtn.classList.add('correct');
        score += Math.round(100 / activeQuestions.length);
        correctCount++;
        playSound('correct');
    } else {
        selectedBtn.classList.add('wrong');
        allButtons[q.answer].classList.add('correct');
        incorrectCount++;
        playSound('wrong');
    }

    setTimeout(() => {
        currentIndex++;
        if (currentIndex < activeQuestions.length) {
            loadQuestion();
        } else {
            finishQuizForParticipant();
        }
    }, 1200);
}

function finishQuizForParticipant() {
    if (!quizScores[currentRoomCode]) {
        quizScores[currentRoomCode] = {};
    }
    quizScores[currentRoomCode][currentParticipantName] = {
        score: score,
        correct: correctCount,
        incorrect: incorrectCount
    };
    localStorage.setItem('eduquiz_scores', JSON.stringify(quizScores));

    showScreen('screen-result');
    document.getElementById('result-name').innerText = currentParticipantName;
    document.getElementById('final-score').innerText = score;
    document.getElementById('stat-true').innerText = correctCount;
    document.getElementById('stat-false').innerText = incorrectCount;
}

// Update Dashboard Admin (Live Monitor Peserta, Tombol Kick, & Rekap Nilai)
function startAdminPoller(roomCode) {
    if (globalInterval) clearInterval(globalInterval);
    globalInterval = setInterval(() => {
        let participants = JSON.parse(localStorage.getItem('eduquiz_participants')) || {};
        let scores = JSON.parse(localStorage.getItem('eduquiz_scores')) || {};

        let listEl = document.getElementById('participant-list');
        let countEl = document.getElementById('participant-count');
        let members = participants[roomCode] || [];

        countEl.innerText = members.length;
        if (members.length > 0) {
            listEl.innerHTML = members.map(m => `
                <li style="padding: 8px 12px; border-bottom: 1px solid #eee; display: flex; justify-content: space-between; align-items: center;">
                    <span>👤 ${m}</span>
                    <button class="btn-danger" onclick="kickParticipant('${m}')">❌ Kick</button>
                </li>
            `).join('');
        } else {
            listEl.innerHTML = `<li style="padding: 10px; color: #aaa; text-align: center;">Belum ada peserta yang bergabung...</li>`;
        }

        let scoreBoardEl = document.getElementById('live-scoreboard');
        let roomScores = scores[roomCode] || {};
        let scoreKeys = Object.keys(roomScores);

        if (scoreKeys.length > 0) {
            scoreBoardEl.innerHTML = scoreKeys.map(name => {
                let data = roomScores[name];
                return `<p style="margin: 5px 0;"><strong>${name}</strong>: Skor ${data.score} (Benar: ${data.correct}, Salah: ${data.incorrect})</p>`;
            }).join('');
        }
    }, 1000);
}

function copyRoomCode() {
    navigator.clipboard.writeText(currentRoomCode).then(() => {
        alert("✅ Kode Ruangan disalin!");
    });
}

// Audio Efek Web Audio API
function playSound(type) {
    const audioCtx = new(window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'correct') {
        osc.frequency.setValueAtTime(440, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.2);
    } else {
        osc.frequency.setValueAtTime(220, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(110, audioCtx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.2);
    }
}