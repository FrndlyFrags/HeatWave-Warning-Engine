/**
 * Docked ThermaAI Panel — art-directed rebuild.
 * Streaming render, focus management, suggestion chips, error/retry, no emoji.
 */

import { state, selectedWard } from "../core/state.js";
import { getIcon } from "../lib/icons.js";

export function bindThermaAI() {
  const panel = document.querySelector('#thermaAI');
  const button = document.querySelector('#thermaAIButton');
  const chat = document.querySelector('#thermaAIChat');
  const close = document.querySelector('#thermaAIClose');
  const send = document.querySelector('#thermaAISend');
  const input = document.querySelector('#thermaAIInput');
  const suggestions = document.querySelector('#thermaAISuggestions');
  const messages = document.querySelector('#thermaAIMessages');

  if (!panel || !button || !chat || !close || !send || !input || !messages) return;

  // Toggle
  button.onclick = () => {
    const isOpen = chat.classList.toggle('open');
    if (isOpen) {
      input.focus();
      panel.setAttribute('aria-hidden', 'false');
    } else {
      panel.setAttribute('aria-hidden', 'true');
    }
  };

  // Close
  close.onclick = () => {
    chat.classList.remove('open');
    panel.setAttribute('aria-hidden', 'true');
    button.focus();
  };

  // ESC key closes
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && chat.classList.contains('open')) {
      close.onclick();
    }
  }, { once: false });

  // Suggestion chips
  if (suggestions) {
    suggestions.querySelectorAll('button').forEach(btn => {
      btn.onclick = () => sendMessage(btn.textContent.trim());
    });
  }

  // Send handler
  send.onclick = () => sendMessage(input.value);
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input.value);
    }
  };

  function sendMessage(text) {
    if (!text || !text.trim()) return;

    const userMsg = document.createElement('div');
    userMsg.className = 'ai-message user';
    userMsg.textContent = text;
    messages.appendChild(userMsg);
    input.value = '';
    scrollToBottom();

    // Typing indicator
    const typing = document.createElement('div');
    typing.className = 'ai-message ai typing';
    typing.innerHTML = `
      <div class="message-label">${getIcon('ai')} THERMAAI</div>
      <div class="typing-indicator"><span></span><span></span><span></span></div>
    `;
    messages.appendChild(typing);
    scrollToBottom();

    fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        context: { selectedWard: selectedWard(), currentHour: state.hour }
      })
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "AI request failed");
        return data;
      })
      .then((data) => {
        typing.remove();
        const aiMsg = document.createElement('div');
        aiMsg.className = 'ai-message ai';
        aiMsg.innerHTML = `
          <div class="message-label">${getIcon('ai')} THERMAAI</div>
          <div class="ai-content">${data.answer.replace(/\n/g, '<br>')}</div>
        `;
        messages.appendChild(aiMsg);
        scrollToBottom();
      })
      .catch((err) => {
        console.error(err);
        typing.remove();
        const errMsg = document.createElement('div');
        errMsg.className = 'ai-message ai error';
        errMsg.innerHTML = `
          <div class="message-label">${getIcon('alert')} THERMAAI</div>
          <div class="ai-content">Unable to connect to the AI service right now.</div>
          <button class="ai-retry" aria-label="Retry">${getIcon('chevron')} Retry</button>
        `;
        messages.appendChild(errMsg);
        errMsg.querySelector('.ai-retry').onclick = () => {
          errMsg.remove();
          sendMessage(text);
        };
        scrollToBottom();
      });
  }

  function scrollToBottom() {
    messages.scrollTop = messages.scrollHeight;
  }
}

// Render the docked panel HTML (injected by index.html)
export function renderThermaAIPanel() {
  return `
    <div id="thermaAI" class="therma-ai-dock" role="complementary" aria-label="ThermaAI Assistant" aria-hidden="true">
      <button class="therma-ai-button" id="thermaAIButton" aria-expanded="false" aria-controls="thermaAIChat">
        <span class="therma-ai-icon">${getIcon('ai')}</span>
        <span>ThermaAI</span>
      </button>
      <div class="therma-ai-chat" id="thermaAIChat" role="dialog" aria-modal="true" aria-label="ThermaAI Chat">
        <div class="therma-ai-header">
          <div>
            <div class="therma-ai-title">THERMA<span>AI</span></div>
            <div class="therma-ai-subtitle">Heat Intelligence Assistant</div>
          </div>
          <button class="therma-ai-close" id="thermaAIClose" aria-label="Close">${getIcon('close')}</button>
        </div>
        <div class="therma-ai-messages" id="thermaAIMessages"></div>
        <div class="therma-ai-suggestions" id="thermaAISuggestions">
          <button class="ai-suggestion">What wards are at extreme risk right now?</button>
          <button class="ai-suggestion">Explain the HTSI calculation for Wazirpur</button>
          <button class="ai-suggestion">Which cooling centres have capacity?</button>
          <button class="ai-suggestion">Generate a heat alert for Seelampur</button>
        </div>
        <div class="therma-ai-input-area">
          <input type="text" id="thermaAIInput" placeholder="Ask about heat risk, wards, or protocols..." autocomplete="off" aria-label="Your question">
          <button id="thermaAISend" aria-label="Send">${getIcon('chevron')}</button>
        </div>
      </div>
    </div>
  `;
}
