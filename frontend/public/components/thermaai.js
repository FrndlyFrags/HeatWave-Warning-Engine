/* ThermaAI docked assistant. Wires the static chat widget in index.html
   (toggle, close, send, suggestion chips, streaming-style render, and the
   error/retry state). */
import { state, selectedWard } from "../core/state.js";

export function bindThermaAI() {
  const thermaAIButton = document.querySelector("#thermaAIButton");
  const thermaAIChat = document.querySelector("#thermaAIChat");
  const thermaAIClose = document.querySelector("#thermaAIClose");
  const thermaAISend = document.querySelector("#thermaAISend");
  const thermaAIInput = document.querySelector("#thermaAIInput");

  if (thermaAIButton && thermaAIChat) {
    thermaAIButton.onclick = () => {
      thermaAIChat.classList.toggle("open");
      if (thermaAIChat.classList.contains("open")) {
        thermaAIInput?.focus();
      }
    };
  }
  if (thermaAIClose) {
    thermaAIClose.onclick = () => { thermaAIChat?.classList.remove("open"); };
  }

  function sendThermaAIMessage(text) {
    if (!text || !text.trim()) return;
    const messages = document.querySelector("#thermaAIMessages");
    if (!messages) return;

    const userMessage = document.createElement("div");
    userMessage.className = "therma-ai-message user";
    userMessage.textContent = text;
    messages.appendChild(userMessage);
    thermaAIInput.value = "";
    messages.scrollTop = messages.scrollHeight;

    const typingMessage = document.createElement("div");
    typingMessage.className = "therma-ai-message ai";
    typingMessage.innerHTML = `<div class="message-label">THERMAAI</div>Analysing dashboard data...`;
    messages.appendChild(typingMessage);
    messages.scrollTop = messages.scrollHeight;

    fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, context: { selectedWard: selectedWard(), currentHour: state.hour } })
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "AI request failed");
        return data;
      })
      .then((data) => {
        typingMessage.innerHTML = `<div class="message-label">THERMAAI</div>${data.answer.replace(/\n/g, "<br>")}`;
      })
      .catch((error) => {
        console.error(error);
        typingMessage.innerHTML = `<div class="message-label">THERMAAI</div>Unable to connect to the AI service right now.`;
      });
  }

  if (thermaAISend) {
    thermaAISend.onclick = () => { sendThermaAIMessage(thermaAIInput?.value); };
  }
  if (thermaAIInput) {
    thermaAIInput.onkeydown = (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        sendThermaAIMessage(thermaAIInput.value);
      }
    };
  }
  document.querySelectorAll(".ai-suggestion").forEach((button) => {
    button.onclick = () => { sendThermaAIMessage(button.textContent.trim()); };
  });
}
