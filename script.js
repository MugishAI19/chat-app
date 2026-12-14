import { initializeApp } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js";
import { getAuth, signInAnonymously, signInWithPopup, GoogleAuthProvider, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js";
import { getFirestore, collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, getDocs, deleteDoc, doc, setDoc, updateDoc, runTransaction, getDoc } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-storage.js";
const firebaseConfig = {
    apiKey: "AIzaSyC-Mp5Qhteq9kjo-l2ir9qgyviZBYn9ZQo",
    authDomain: "chat-app-live-a4500.firebaseapp.com",
    projectId: "chat-app-live-a4500",
    storageBucket: "chat-app-live-a4500.firebasestorage.app",
    messagingSenderId: "443059438098",
    appId: "1:443059438098:web:4fdfe2e4dc14327cc4cecb"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const storage = getStorage(app);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
const googleSignInButton = document.getElementById("googleSignInButton");
let roomId = "general";
let messagesRef = collection(db, "rooms", roomId, "messages");
signInAnonymously(auth).catch(function(error) {
    console.error("Anonymous sign-in failed:", error);
});
let signedIn = false;
googleSignInButton.addEventListener("click", async function () {
    await signInWithPopup(auth, googleProvider);
})

const sendButton = document.getElementById("sendButton");
const clearButton = document.getElementById("clearButton");
const messageInput = document.getElementById("messageInput");
const chat = document.getElementById("chat");
const characterCount = document.getElementById("characterCount");
const usernameInput = document.getElementById("usernameInput");
const exportButton = document.getElementById("exportButton");
const roomInput = document.getElementById("roomInput");
const joinRoomButton = document.getElementById("joinRoomButton");
const presenceList = document.getElementById("presenceList");
const copyInviteButton = document.getElementById("copyInviteButton");
const voiceButton = document.getElementById("voiceButton");
let unsubscribeMessages = null;
let unsubscribePresence = null;
const usernameKey = "simple-chat-username";

let messages = [];
let mediaRecorder = null;
let audioChunks = [];
let recordingStream = null;
let isRecording = false;

async function joinRoom() {
    const code = roomInput.value.trim().toLowerCase() || "general";
    if (code === "") {
        return;
    }
    roomId = code;
    const url = new URL(window.location.href);
    url.searchParams.set("room", roomId);
    const roomRef = doc(db, "rooms", roomId);
    await runTransaction(db, async function (transaction) {
        const roomSnapshot = await transaction.get(roomRef);

        if (!roomSnapshot.exists()) {
            transaction.set(roomRef, {
                ownerUid: auth.currentUser.uid,
                createdAt: serverTimestamp()
            });
        }
    });
    window.history.replaceState({}, "", url);
    if (unsubscribeMessages) {
        unsubscribeMessages();
    }
    chat.replaceChildren();
    messages = [];
    clearButton.disabled = true;
    exportButton.disabled = true;
    messagesRef = collection(db, "rooms", roomId, "messages");
    const messageQuery = query(messagesRef, orderBy("createdAt"));

    unsubscribeMessages = onSnapshot(messageQuery, function(snapshot) {
        messages = snapshot.docs.map(function(documentSnapshot) {
            return documentSnapshot.data();
        });
        renderMessages();
    });
    if (unsubscribePresence) {
        unsubscribePresence();
    }
    
    const presenceRef = collection(db, "rooms", roomId, "presence");

    unsubscribePresence = onSnapshot(presenceRef, function (snapshot) {
        presenceList.replaceChildren();

        snapshot.docs.forEach(function (documentSnapshot) {
            const member = documentSnapshot.data();
            const item = document.createElement("li");
            const status = member.online ? "online" : "offline";
            let seen = "";

            if (member.lastSeen) {
                seen = " - " + member.lastSeen.toDate().toLocaleString();
            }

            item.textContent = 
                (member.name || "Anonymous") + 
                " - " + status +
                seen;

            presenceList.append(item);
        });
    });

    const user = auth.currentUser;
    if(user) {
        const presenceRef = doc(db, "rooms", roomId, "presence", user.uid);
        setDoc(presenceRef, {
            name: usernameInput.value.trim() || "Anonymous",
            online: true,
            lastSeen: serverTimestamp()
        });
    }
}

async function setPresenceOffline() {
    const user = auth.currentUser;
    if (!user) {
        return;
    }
    
    const presenceRef = doc(db, "rooms", roomId, "presence", user.uid);
    await setDoc(presenceRef, {
        name: usernameInput.value.trim() || "Anonymous",
        online: false,
        lastSeen: serverTimestamp()
    }, {merge: true});
}

document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
        setPresenceOffline();
    } else {
        joinRoom();
    }
});

window.addEventListener("beforeunload", setPresenceOffline);

const savedUsername = localStorage.getItem(usernameKey);
if (savedUsername) {
    usernameInput.value = savedUsername;
}

onAuthStateChanged(auth, function (user) {
    signedIn = user !== null;
    if (user && user.displayName) {
        usernameInput.value = user.displayName;
        localStorage.setItem(usernameKey, user.displayName);
    }

    if (user) {
        const presenceRef = doc(db, "rooms", roomId, "presence", user.uid);
        setDoc(presenceRef, {
            name: usernameInput.value.trim() || "Anonymous",
            online: true,
            lastSeen: serverTimestamp()
        });
    }
});

usernameInput.addEventListener("input", function () {
    usernameInput.value = usernameInput.value.trimStart();
    localStorage.setItem(usernameKey, usernameInput.value);

    const user = auth.currentUser;
    if (user) {
        const presenceRef = doc(db, "rooms", roomId, "presence", user.uid);
        setDoc(presenceRef, {
            name: usernameInput.value.trim() || "Anonymous",
            online: true,
            lastSeen: serverTimestamp()
        });
    }
});

messageInput.setAttribute("autocomplete", "off");
sendButton.disabled = true;
messageInput.focus();

function formatTimestamp(createdAt) {
    if (!createdAt) {
        return "";
    }
    return new Date(createdAt.toDate()).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
    });
}

function renderMessages() {
    chat.replaceChildren();

    for (const item of messages) {
        const message = document.createElement("p");
        const savedUsername = item.username || "Anonymous";
        if(item.type === "audio") {
            message.textContent = savedUsername + ": ";
            const audio = document.createElement("audio");
            audio.src = item.audioUrl;
            audio.controls = true;
            message.append(audio);
        } else { message.textContent = savedUsername + ": " + (item.text || "");}
        if (item.senderUid === auth.currentUser.uid) {
            message.classList.add("outgoing");
        } else {
            message.classList.add("incoming");
        }

        const timestamp = document.createElement("small");
        timestamp.textContent = item.time || "";
        message.append(timestamp);
        chat.appendChild(message);
    }

    clearButton.disabled = messages.length === 0;
    exportButton.disabled = messages.length === 0;
    chat.scrollTop = chat.scrollHeight;
}

async function startRecording() {
    recordingStream = await navigator.mediaDevices.getUserMedia({ audio: true});
    mediaRecorder = new MediaRecorder(recordingStream);
    audioChunks = [];

    mediaRecorder.addEventListener("dataavailable", function(event) {
        audioChunks.push(event.data);
    });

    mediaRecorder.addEventListener("stop", async function () {
        const blob = new Blob(audioChunks, {type: "audio/webm"});
        const fileName = "voicenotes/" + auth.currentUser.uid + "/" + Date.now() + ".webm";
        const audioRef = ref(storage, fileName);
        await uploadBytes(audioRef, blob);
        const audioUrl = await getDownloadURL(audioRef);
        await addDoc(messagesRef, {
            username: usernameInput.value.trim() || "Anonymous",
            senderUid: auth.currentUser.uid,
            type: "audio",
            audioUrl: audioUrl,
            time: new Date.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit"
            }),
            createdAt: serverTimestamp()
        });
    });

    mediaRecorder.start();
    isRecording = true;
    voiceButton.textContent = "⏹";    
}

async function stopRecording() {
    if (!mediaRecorder) {
        return;
    }

    mediaRecorder.stop();
    isRecording = false;
    voiceButton.textContent = "🎤";

    recordingStream.getTracks().forEach(function(track){
        track.stop();
    });
}

voiceButton.addEventListener("click", function () {
    if(isRecording) {
        stopRecording();
    } else { 
        startRecording();
    }
});

async function sendMessage() {
    if (!signedIn) {
        return;
    }
    const username = usernameInput.value.trim() || "Anonymous";
    const text = messageInput.value.trim();

    if (text === "" || text.length > 500) {
        return;
    }

    await addDoc(messagesRef, {
        username: username,
        senderUid: auth.currentUser.uid,
        text: text,
        time: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        }),
        type: "outgoing",
        createdAt: serverTimestamp()
    });

    messageInput.value = "";
    characterCount.textContent = "0 / 500";
    sendButton.disabled = true;
    messageInput.focus();
}

sendButton.addEventListener("click", sendMessage);

messageInput.addEventListener("input", function () {
    characterCount.textContent = messageInput.value.length + " / 500";
    sendButton.disabled = messageInput.value.trim() === "";
});

messageInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        sendMessage();
    }
});

clearButton.addEventListener("click", async function () {
    const user = auth.currentUser;
    if (!user) {
        return;
    }

    const roomRef = doc(db, "rooms", roomId);
    const roomSnapshot = await getDoc(roomRef);

    if (!roomSnapshot.exists()) {
        return;
    }

    const roomData = roomSnapshot.data();
    if (roomData.ownerUid !== user.uid) {
        alert("Only the room owner can clear this chat.");
        return;
    }

    const snapshot = await getDocs(messagesRef);

    for (const documentSnapshot of snapshot.docs) {
        await deleteDoc(documentSnapshot.ref);
    }

    messageInput.value = "";
    characterCount.textContent = "0 / 500";
    sendButton.disabled = true;
    messageInput.focus();
});

exportButton.addEventListener("click", function () {
    if (messages.length === 0) {
        return;
    }

    const lines = messages.map(function (message) {
        return message.time + " " + message.username + ": " + message.text;
    });
    const text = lines.join("\n");
    const blob = new Blob([text], { type: "text/plain" });
    const downloadUrl = URL.createObjectURL(blob);
    const downloadLink = document.createElement("a");
    downloadLink.href = downloadUrl;
    downloadLink.download = "chat.txt";
    downloadLink.click();
    URL.revokeObjectURL(downloadUrl);
});

sendButton.setAttribute("aria-label", "Send chat message");
clearButton.setAttribute("aria-label", "Clear all chat messages");
exportButton.setAttribute("aria-label", "Export chat messages");
const urlRoom = new URL(window.location.href).searchParams.get("room");
if (urlRoom) {
    roomInput.value = urlRoom;
}
joinRoomButton.addEventListener("click", joinRoom);
copyInviteButton.addEventListener("click", async function() {
    await navigator.clipboard.writeText(window.location.href);
    copyInviteButton.textContent = "Invite Copied";
    setTimeout(function () {
        copyInviteButton.textContent = "Copy Invite Link";
    }, 2000);
});
joinRoom();
