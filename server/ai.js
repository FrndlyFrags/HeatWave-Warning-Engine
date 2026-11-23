const OPENROUTER_URL =
  "https://openrouter.ai/api/v1/chat/completions";

export async function askThermaAI(userMessage, context = {}) {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is missing.");
  }

  const systemPrompt = `
You are ThermaAI, the AI assistant inside ThermaEngine Heat Command.

You help MCD and government officials understand:
- heat risk
- HTSI
- WBGT
- temperature
- humidity
- wind
- solar radiation
- population exposure
- vulnerability
- cooling infrastructure
- government response actions

Give concise, practical answers for government decision-making.

IMPORTANT:
Only use information provided in the dashboard context.
Do not invent ward data or statistics.
If something is unavailable, say so clearly.

Current dashboard context:
${JSON.stringify(context, null, 2)}
`;

  const response = await fetch(OPENROUTER_URL, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
      "HTTP-Referer": "http://localhost:3000",
      "X-Title": "ThermaEngine Heat Command"
    },

    body: JSON.stringify({
      model: "openrouter/free",

      messages: [
        {
          role: "system",
          content: systemPrompt
        },
        {
          role: "user",
          content: userMessage
        }
      ],

      temperature: 0.3,
      max_tokens: 500
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `OpenRouter ${response.status}: ${errorText}`
    );
  }

  const data = await response.json();

  return (
    data?.choices?.[0]?.message?.content ||
    "ThermaAI did not return a response."
  );
}