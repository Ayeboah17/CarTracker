const API_KEY = "AIzaSyAIi1t3WffEIGg3ROfH7RQU1HWtlQPIzsA";

export const callGemini = async (prompt, isJson = false) => {
  const delays = [1000, 2000, 4000];

  for (let i = 0; i <= delays.length; i++) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: isJson ? "application/json" : "text/plain",
            },
          }),
        },
      );

      if (!response.ok) {
        // FIXED: Actually read the error message from Google so we can debug it!
        const errorText = await response.text();
        console.error(`Gemini API Error (${response.status}):`, errorText);

        if (
          response.status >= 400 &&
          response.status < 500 &&
          response.status !== 429
        ) {
          return null;
        }
        throw new Error(`API Error: ${response.status}`);
      }

      const data = await response.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text || null;
    } catch (error) {
      console.error("Fetch attempt failed:", error.message);
      if (i === delays.length) return null;
      await new Promise((resolve) => setTimeout(resolve, delays[i]));
    }
  }
  return null;
};
