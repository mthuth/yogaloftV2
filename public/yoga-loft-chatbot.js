(function () {
  const script = document.currentScript;
  const scriptUrl = script && script.src ? new URL(script.src, window.location.href) : new URL(window.location.href);
  const apiBase = (window.YOGA_LOFT_CHATBOT_API_URL || scriptUrl.origin).replace(/\/$/, "");
  const cssHref = `${scriptUrl.origin}/yoga-loft-chatbot.css`;
  const endpoint = `${apiBase}/api/chatbot`;
  const leadEndpoint = `${apiBase}/api/chatbot-lead`;
  const eventEndpoint = `${apiBase}/api/chatbot-event`;
  const storageKey = "yl_chatbot_session";
  const quickReplies = ["Schedule", "Pricing", "Class Styles", "New Students"];

  function ensureCss() {
    if (document.querySelector(`link[href="${cssHref}"]`)) {
      return;
    }

    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = cssHref;
    document.head.appendChild(link);
  }

  function getSession() {
    try {
      const existing = JSON.parse(window.sessionStorage.getItem(storageKey) || "{}");

      if (existing.conversationId) {
        return {
          conversationId: existing.conversationId,
          history: Array.isArray(existing.history) ? existing.history.slice(-8) : []
        };
      }
    } catch {
      // ignore invalid session state
    }

    return {
      conversationId: `conv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`,
      history: []
    };
  }

  const session = getSession();

  function saveSession() {
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify({
        conversationId: session.conversationId,
        history: session.history.slice(-8)
      }));
    } catch {
      // session storage is optional
    }
  }

  function sendEvent(eventType, metadata) {
    fetch(eventEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        conversationId: session.conversationId,
        eventType,
        pageUrl: window.location.href,
        metadata: metadata || {}
      })
    }).catch(function () {
      // analytics must not interrupt the chat
    });
  }

  function createButton(className, text) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = text;
    return button;
  }

  function addMessage(messages, role, content) {
    const item = document.createElement("div");
    item.className = `yl-chatbot__message yl-chatbot__message--${role}`;
    item.textContent = content;
    messages.appendChild(item);
    messages.scrollTop = messages.scrollHeight;
    return item;
  }

  function renderCtas(container, ctas) {
    if (!Array.isArray(ctas) || ctas.length === 0) {
      return;
    }

    const ctaWrap = document.createElement("div");
    ctaWrap.className = "yl-chatbot__ctas";

    ctas.forEach(function (cta) {
      if (!cta || !cta.url || !cta.label) {
        return;
      }

      const link = document.createElement("a");
      link.className = "yl-chatbot__cta";
      link.href = cta.url;
      link.textContent = cta.label;
      if (isMindbodyBookingUrl(cta.url)) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      link.addEventListener("click", function () {
        sendEvent("CTA clicked", {
          label: cta.label,
          url: cta.url
        });
      });
      ctaWrap.appendChild(link);
    });

    container.appendChild(ctaWrap);
  }

  function isMindbodyBookingUrl(url) {
    return /^https:\/\/cart\.mindbodyonline\.com\//i.test(String(url || ""));
  }

  function fieldLabel(name) {
    const labels = {
      name: "Name",
      email: "Email",
      phone: "Phone",
      eventType: "Event type",
      eventDate: "Preferred date",
      numberOfPeople: "Number of people",
      locationPreference: "In-studio or offsite",
      message: "Message"
    };

    return labels[name] || name;
  }

  function renderLeadForm(messages, prompt, originalMessage) {
    if (!prompt || !Array.isArray(prompt.requiredFields)) {
      return;
    }

    const form = document.createElement("form");
    form.className = "yl-chatbot__lead-form";

    const honeypot = document.createElement("label");
    honeypot.className = "yl-chatbot__honeypot";
    honeypot.textContent = "Website";
    const honeypotInput = document.createElement("input");
    honeypotInput.name = "website";
    honeypotInput.tabIndex = -1;
    honeypot.appendChild(honeypotInput);
    form.appendChild(honeypot);

    prompt.requiredFields.forEach(function (field) {
      const label = document.createElement("label");
      label.className = "yl-chatbot__field";
      label.textContent = fieldLabel(field);

      let input;

      if (field === "message") {
        input = document.createElement("textarea");
        input.value = originalMessage || "";
      } else if (field === "locationPreference") {
        input = document.createElement("select");
        ["", "In-studio", "Offsite", "Not sure"].forEach(function (optionText) {
          const option = document.createElement("option");
          option.value = optionText;
          option.textContent = optionText || "Select";
          input.appendChild(option);
        });
      } else {
        input = document.createElement("input");
        input.type = field === "email" ? "email" : field === "eventDate" ? "date" : field === "numberOfPeople" ? "number" : "text";
      }

      input.name = field;
      input.required = true;
      label.appendChild(input);
      form.appendChild(label);
    });

    const submit = document.createElement("button");
    submit.className = "yl-chatbot__submit";
    submit.type = "submit";
    submit.textContent = "Send";
    form.appendChild(submit);

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      submit.disabled = true;
      submit.textContent = "Sending";

      const formData = new FormData(form);
      const payload = {
        interestType: prompt.interestType || "Question",
        pageUrl: window.location.href,
        conversationId: session.conversationId,
        source: "website_chatbot",
        transcript: session.history.slice(-8)
      };

      formData.forEach(function (value, key) {
        payload[key] = String(value);
      });

      try {
        const response = await fetch(leadEndpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.errors ? data.errors.join(" ") : data.message || "Lead submission failed.");
        }

        form.remove();
        addMessage(messages, "assistant", data.message || "Thanks. We will send this to the studio and follow up.");
        sendEvent("Lead submitted", {
          interestType: payload.interestType
        });
      } catch (error) {
        submit.disabled = false;
        submit.textContent = "Send";
        addMessage(messages, "assistant", "I am sorry, the form did not submit. Please email info@yogaloftohio.com.");
      }
    });

    messages.appendChild(form);
    messages.scrollTop = messages.scrollHeight;
    sendEvent("Lead started", {
      interestType: prompt.interestType
    });
  }

  async function sendMessage(messages, input, message) {
    const trimmed = message.trim();

    if (!trimmed) {
      return;
    }

    addMessage(messages, "user", trimmed);
    session.history.push({ role: "user", content: trimmed });
    saveSession();
    input.value = "";
    input.style.height = "auto";

    const placeholder = addMessage(messages, "assistant", "Thinking...");

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: trimmed,
          conversationId: session.conversationId,
          pageUrl: window.location.href,
          history: session.history.slice(-8)
        })
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Request failed.");
      }

      placeholder.textContent = data.reply;
      renderCtas(placeholder, data.cta);
      session.history.push({ role: "assistant", content: data.reply });
      saveSession();
      renderLeadForm(messages, data.leadPrompt, trimmed);
      sendEvent("Intent detected", {
        intent: data.intent,
        source: data.source,
        confidence: data.confidence
      });
    } catch (error) {
      placeholder.textContent = "I am sorry, something went wrong. Please try again or email info@yogaloftohio.com.";
    }
  }

  function init() {
    ensureCss();

    const root = document.createElement("div");
    root.className = "yl-chatbot";
    root.setAttribute("data-yoga-loft-chatbot", "true");

    const launcher = createButton("yl-chatbot__launcher", "Chat");
    launcher.setAttribute("aria-expanded", "false");
    launcher.setAttribute("aria-controls", "yl-chatbot-panel");

    const panel = document.createElement("section");
    panel.className = "yl-chatbot__panel";
    panel.id = "yl-chatbot-panel";
    panel.hidden = true;
    panel.setAttribute("aria-label", "The Yoga Loft chat");

    const header = document.createElement("header");
    header.className = "yl-chatbot__header";
    const title = document.createElement("h2");
    title.className = "yl-chatbot__title";
    title.textContent = "The Yoga Loft";
    const close = createButton("yl-chatbot__close", "x");
    close.setAttribute("aria-label", "Close chat");
    header.append(title, close);

    const messages = document.createElement("div");
    messages.className = "yl-chatbot__messages";

    const composer = document.createElement("div");
    composer.className = "yl-chatbot__composer";

    const quickReplyWrap = document.createElement("div");
    quickReplyWrap.className = "yl-chatbot__quick-replies";
    quickReplies.forEach(function (reply) {
      quickReplyWrap.appendChild(createButton("yl-chatbot__quick-reply", reply));
    });

    const form = document.createElement("form");
    form.className = "yl-chatbot__form";
    const input = document.createElement("textarea");
    input.className = "yl-chatbot__input";
    input.rows = 1;
    input.maxLength = 1000;
    input.placeholder = "Ask a question";
    const submit = document.createElement("button");
    submit.className = "yl-chatbot__submit";
    submit.type = "submit";
    submit.textContent = "Send";
    form.append(input, submit);
    composer.append(quickReplyWrap, form);

    panel.append(header, messages, composer);
    root.append(panel, launcher);
    document.body.appendChild(root);

    addMessage(messages, "assistant", "Hi, welcome to The Yoga Loft. We can help you view the schedule, understand pricing, choose a class style, or get started as a new student.");

    launcher.addEventListener("click", function () {
      panel.hidden = !panel.hidden;
      launcher.setAttribute("aria-expanded", String(!panel.hidden));

      if (!panel.hidden) {
        input.focus();
        sendEvent("Chatbot opened");
      }
    });

    close.addEventListener("click", function () {
      panel.hidden = true;
      launcher.setAttribute("aria-expanded", "false");
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      void sendMessage(messages, input, input.value);
    });

    input.addEventListener("input", function () {
      input.style.height = "auto";
      input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
    });

    input.addEventListener("keydown", function (event) {
      if (event.key !== "Enter" || event.shiftKey) {
        return;
      }

      event.preventDefault();
      form.requestSubmit();
    });

    quickReplyWrap.addEventListener("click", function (event) {
      const button = event.target.closest("button");

      if (!button) {
        return;
      }

      sendEvent("Quick reply clicked", {
        label: button.textContent || ""
      });
      void sendMessage(messages, input, button.textContent || "");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
}());
