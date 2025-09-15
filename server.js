const express = require("express");
const bodyParser = require("body-parser");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

// WhatsApp Business API credentials (you'll need to replace these)
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const APP_SECRET = process.env.APP_SECRET;
const ACCESS_TOKEN = process.env.ACCESS_TOKEN;

app.use(bodyParser.json());

// Static responses for different message types
const staticResponses = {
  greeting: [
    "Hello! 👋 Welcome to our WhatsApp bot!",
    "Hi there! How can I help you today?",
    "Hey! Great to hear from you!",
  ],
  help: [
    "Here are some things you can try:\n• Say 'hello' for a greeting\n• Ask 'what time' for current time\n• Type 'joke' for a random joke\n• Send 'info' for more details",
  ],
  time: [`Current time is: ${new Date().toLocaleString()}`],
  jokes: [
    "Why don't scientists trust atoms? Because they make up everything! 😄",
    "Why did the scarecrow win an award? He was outstanding in his field! 🌾",
    "What do you call a fake noodle? An impasta! 🍝",
  ],
  info: [
    "This is a WhatsApp test bot. It responds with static messages to demonstrate webhook functionality. Built with Node.js and Express.",
  ],
  default: [
    "Thanks for your message! This is an automated response.",
    "I received your message. This bot provides static responses for testing.",
    "Hello! I'm a test bot. Try sending 'help' to see what I can do.",
  ],
};

// Webhook verification (required by WhatsApp)
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("Webhook verified successfully!");
    res.status(200).send(challenge);
  } else {
    console.log("Webhook verification failed");
    res.status(403).send("Verification failed");
  }
});

// Webhook for receiving messages
app.post("/webhook", (req, res) => {
  // Verify the request signature (optional but recommended)
  if (APP_SECRET) {
    const signature = req.headers["x-hub-signature-256"];
    if (signature && !verifySignature(req.body, signature)) {
      console.log("Invalid signature");
      return res.status(401).send("Unauthorized");
    }
  }

  const body = req.body;
  console.log("Received webhook:", JSON.stringify(body, null, 2));

  // Check if it's a WhatsApp message
  if (body.object === "whatsapp_business_account") {
    body.entry.forEach((entry) => {
      entry.changes.forEach((change) => {
        if (change.field === "messages") {
          const messages = change.value.messages;
          if (messages) {
            messages.forEach((message) => {
              handleIncomingMessage(message, change.value);
            });
          }
        }
      });
    });
  }

  res.status(200).send("OK");
});

// Handle incoming messages and send responses
function handleIncomingMessage(message, value) {
  const phoneNumberId = value.metadata.phone_number_id;
  const from = message.from;
  const messageText = message.text ? message.text.body.toLowerCase() : "";

  console.log(`Received message from ${from}: ${messageText}`);

  // Determine response based on message content
  let response;

  if (
    messageText.includes("hello") ||
    messageText.includes("hi") ||
    messageText.includes("hey")
  ) {
    response = getRandomResponse(staticResponses.greeting);
  } else if (messageText.includes("help")) {
    response = getRandomResponse(staticResponses.help);
  } else if (messageText.includes("time")) {
    response = staticResponses.time[0]; // Always current time
  } else if (messageText.includes("joke")) {
    response = getRandomResponse(staticResponses.jokes);
  } else if (messageText.includes("info")) {
    response = getRandomResponse(staticResponses.info);
  } else {
    response = getRandomResponse(staticResponses.default);
  }

  // Send response back to WhatsApp
  sendMessage(phoneNumberId, from, response);
}

// Send message via WhatsApp Business API
async function sendMessage(phoneNumberId, to, message) {
  try {
    const response = await fetch(
      `https://graph.facebook.com/v18.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${ACCESS_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: to,
          text: {
            body: message,
          },
        }),
      }
    );

    const result = await response.json();
    console.log("Message sent successfully:", result);
  } catch (error) {
    console.error("Error sending message:", error);
  }
}

// Get random response from array
function getRandomResponse(responses) {
  return responses[Math.floor(Math.random() * responses.length)];
}

// Verify webhook signature (security)
function verifySignature(payload, signature) {
  if (!APP_SECRET) return true;

  const expectedSignature = crypto
    .createHmac("sha256", APP_SECRET)
    .update(JSON.stringify(payload))
    .digest("hex");

  return signature === `sha256=${expectedSignature}`;
}

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    message: "WhatsApp webhook server is running",
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`WhatsApp webhook server running on port ${PORT}`);
  console.log(`Webhook URL: http://localhost:${PORT}/webhook`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

// Export for testing
module.exports = app;
