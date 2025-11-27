require("dotenv").config();

const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");

const app = express();
const port = process.env.PORT || 4000;

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

app.use(cors());
app.use(express.json());

// Healthcheck
app.get("/", (req, res) => {
  res.json({ status: "ok" });
});

// Main analysis endpoint
app.post("/analyze", async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || typeof text !== "string") {
      return res.status(400).json({ error: 'Missing or invalid "text" field' });
    }

    const completion = await client.responses.create({
      model: "gpt-4o-mini",
      temperature: 0.2,
      input: [
        {
          role: "system",
          content: `
You are a manipulation-and-scam detector.

Return STRICT JSON ONLY with this exact structure:

{
  "is_manipulative": boolean,
  "techniques": string[],
  "evidence": [
    { "technique": string, "quote": string }
  ],
  "overall_comment": string,
  "confidence": number
}

RULES:
- DO NOT add text outside the JSON object.
- DO NOT wrap JSON in code fences or backticks.
- DO NOT include markdown formatting.

TECHNIQUES:
Short labels only, such as:
"urgency", "fear", "authority", "scarcity", "social-proof", etc.

EVIDENCE REQUIREMENTS:
- MUST be an array of objects.
- Each object MUST contain:
    "technique": <string>,
    "quote": <exact phrase copied from input>.
- Quotes MUST be literal substrings from the input text.
- DO NOT generate empty quotes.
- Provide 2–6 evidence items.

CONFIDENCE:
A number from 0 to 1.

Return valid JSON only.
`
        },
        {
          role: "user",
          content: `Analyze the following text. Text: <<<${text}>>>`
        }
      ]
    });

    // The backend now uses output_text, which already extracts the model text
    const content = completion.output_text;

    return res.json({ content });

  } catch (err) {
    console.error("Error in /analyze:", err);

    if (err.status === 401 || err.status === 403) {
      return res.status(500).json({ error: "Server auth error (bad API key)" });
    }
    if (err.status === 429) {
      return res.status(429).json({ error: "Rate limited" });
    }

    res.status(500).json({ error: "Internal server error" });
  }
});

app.listen(port, () => {
  console.log(`Torious backend listening on port ${port}`);
});
