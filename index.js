require('dotenv').config();

const express = require('express');
const cors = require('cors');
const OpenAI = require('openai');

const app = express();
const port = process.env.PORT || 4000;

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

app.use(cors());
app.use(express.json());

// Healthcheck
app.get('/', (req, res) => {
  res.json({ status: 'ok' });
});

// Main analysis endpoint
app.post('/analyze', async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || typeof text !== 'string') {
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
Return STRICT JSON ONLY with the following exact structure:

{
  "is_manipulative": boolean,
  "techniques": string[],
  "evidence": string[],
  "overall_comment": string,
  "confidence": number
}

Rules:
- Do NOT output anything outside the JSON.
- Do NOT wrap JSON in backticks or code fences.
- "techniques" must be short labels (e.g. "urgency", "fear", "authority").
- "evidence" must be short quotes from the input.
- "confidence" must be a number between 0 and 1.
`
        },
        {
          role: "user",
          content: `Analyze the text and return JSON only. Text: <<<${text}>>>`
        }
      ]
    });

    // Extract model output
    const content = completion.output_text;

    res.json({ content });
  } catch (err) {
    console.error('Error in /analyze:', err);

    if (err.status === 401 || err.status === 403) {
      return res.status(500).json({ error: 'Server auth error (bad API key)' });
    }

    if (err.status === 429) {
      return res.status(429).json({ error: 'Rate limited' });
    }

    res.status(500).json({ error: 'Internal server error' });
  }
});

app.listen(port, () => {
  console.log(`Torious backend listening on port ${port}`);
});
