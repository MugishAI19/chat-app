import { initializeApp } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js";
import { getAuth, signInAnonymously, signInWithPopup, GoogleAuthProvider, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js";
import { getFirestore, collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, getDocs, deleteDoc, doc, setDoc, updateDoc, runTransaction, getDoc} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";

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
const replyInput = document.getElementById("replyInput");
const replyButton = document.getElementById("replyButton");
const exportButton = document.getElementById("exportButton");
const roomInput = document.getElementById("roomInput");
const joinRoomButton = document.getElementById("joinRoomButton");
const presenceList = document.getElementById("presenceList");
const copyInviteButton = document.getElementById("copyInviteButton");
let unsubscribeMessages = null;
let unsubscribePresence = null;
const usernameKey = "simple-chat-username";

let messages = [];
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
        message.textContent = savedUsername + ": " + item.text;
        message.classList.add(item.type === "incoming" ? "incoming" : "outgoing");

        const timestamp = document.createElement("small");
        timestamp.textContent = item.time || "";
        message.append(timestamp);
        chat.appendChild(message);
    }

    clearButton.disabled = messages.length === 0;
    exportButton.disabled = messages.length === 0;
    chat.scrollTop = chat.scrollHeight;
}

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

async function sendReply() {
    if (!signedIn) {
        return;
    }
    const text = replyInput.value.trim();

    if (text === "" || text.length > 500) {
        return;
    }

    await addDoc(messagesRef, {
        username: "Guest",
        text: text,
        time: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        }),
        type: "incoming",
        createdAt: serverTimestamp()
    });

    replyInput.value = "";
    replyInput.focus();
}

sendButton.addEventListener("click", sendMessage);
replyButton.addEventListener("click", sendReply);

messageInput.addEventListener("input", function () {
    characterCount.textContent = messageInput.value.length + " / 500";
    sendButton.disabled = messageInput.value.trim() === "";
});

messageInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        sendMessage();
    }
});

replyInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        sendReply();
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
replyButton.setAttribute("aria-label", "Send incoming reply");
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
