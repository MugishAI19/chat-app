const sendButton=document.getElementById("sendButton");
const clearButton=document.getElementById("clearButton");
const messageInput=document.getElementById("messageInput");
const chat = document.getElementById("chat");
const characterCount = document.getElementById("characterCount");
const usernameInput = document.getElementById("usernameInput");
const replyInput = document.getElementById("replyInput");
const replyButton = document.getElementById("replyButton");
const exportButton =document.getElementById("exportButton");
const storageKey = "simple-chat-messages";
const usernameKey = "simple-chat-username";
let messages = [];
function sendMessage() {
    const username = usernameInput.value.trim() || "Anonymous";
    const text = messageInput.value.trim();
    const displayText = username + ": " + text;
    if (text !== "" && text.length <= 500) {
        const message = document.createElement("p");
        const now = new Date();
        const time = now.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        });
        message.textContent = displayText;
        const timestamp = document.createElement("small");
        timestamp.textContent = time;
        timestamp.style.display = "block";
        timestamp.style.fontSize = "11px";
        message.append(timestamp);
        message.classList.add("outgoing");
        chat.appendChild(message);
        messages.push({
            username: username,
            text: text,
            time: time,
            type: "outgoing"
        });
        localStorage.setItem(storageKey, JSON.stringify(messages));
        clearButton.disabled = false;
        chat.scrollTop = chat.scrollHeight;

        messageInput.value = "";
        characterCount.textContent = "0 / 500";
        sendButton.disabled = true;
        messageInput.focus();
        exportButton.disabled = false;
    }
    
}
sendButton.addEventListener("click", sendMessage);
replyButton.addEventListener("click", function () {
    const text = replyInput.value.trim();
    if (text !== "" && text.length <=500) {
        const message = document.createElement("p");
        message.classList.add("incoming");
        message.textContent = "Guest: " + text;

        const timestamp = document.createElement("small");
        timestamp.textContent = new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        });
        message.append(timestamp);
        chat.appendChild(message);
        messages.push({
            username: "Guest",
            text: text,
            time: timestamp.textContent,
            type: "incoming"
        });
        localStorage.setItem(storageKey, JSON.stringify(messages));
        chat.scrollTop = chat.scrollHeight;
        clearButton.disabled = false;
        exportButton.disabled = false;
        replyInput.value = "";
        replyInput.focus();
    } 
});
clearButton.addEventListener("click", function () {
    chat.innerHTML = "";
    messages = [];
    localStorage.removeItem(storageKey);
    clearButton.disabled = true;
    messageInput.value = "";
    characterCount.textContent = "0 / 500";
    sendButton.disabled = true;
    messageInput.focus();
});
exportButton.addEventListener("click", function() {
    if (messages.length === 0) {
        return;
    }
    const lines = messages.map(function(message) {
        return message.time + " " + message.username + " " + message.text;
    });
    const text = lines.join("\n");
    const blob = new Blob ([text], { type: "text/plain" });
    const downloadUrl = URL.createObjectURL(blob);
    const downloadLink = document.createElement("a");
    downloadLink.href = downloadUrl;
    downloadLink.download = "chat.txt";
    downloadLink.click();
    URL.revokeObjectURL(downloadUrl);
});
replyInput.addEventListener("keydown", function(event) {
    if (event.key === "Enter") {
        replyButton.click();
    }
});
messageInput.focus();
sendButton.disabled = true;
messageInput.addEventListener("keydown", function(event){
    if(event.key === "Enter") {
        sendMessage();
    }
});
sendButton.setAttribute("aria-label", "Send chat message");
clearButton.setAttribute("aria-label", "clear all chat messages");
usernameInput.addEventListener("input", function () {
    usernameInput.value = usernameInput.value.trimStart();
    localStorage.setItem(usernameKey, usernameInput.value);
});
messageInput.setAttribute("autocomplete", "off");
const savedUsername = localStorage.getItem(usernameKey);
if (savedUsername) {
    usernameInput.value = savedUsername;
}
messageInput.addEventListener("input", function() {
    characterCount.textContent = messageInput.value.length + "/500";
    sendButton.disabled = messageInput.value.trim() === "";
});
const savedMessages = localStorage.getItem(storageKey);
if (savedMessages) {
    try {
        messages = JSON.parse(savedMessages);
    } catch (error) {
        messages = [];
        localStorage.removeItem(storageKey);
    };
    for(const savedMessage of messages) {
        const message = document.createElement("p");
        const savedUsername = savedMessage.username || "Anonymous";
        message.textContent = savedUsername + ": " + savedMessage.text;
        if (savedMessage.type === "incoming") {
            message.classList.add("incoming");
        } else {
            message.classList.add("outgoing");
        }
        const timestamp = document.createElement("small");
        timestamp.textContent = savedMessage.time;
        message.append(timestamp);
        chat.appendChild(message);
    }
    clearButton.disabled = messages.length === 0;
    chat.scrollTop=chat.scrollHeight;
}
if (chat.innerHTML === "") {
    clearButton.disabled = true;
}
exportButton.disabled = messages.length === 0;
