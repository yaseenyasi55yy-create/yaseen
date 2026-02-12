
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const aiAction = async (
  action: 'summarize' | 'rewrite' | 'bullets',
  title: string,
  content: string
): Promise<string> => {
  if (!content || content.trim().length < 10) {
    throw new Error("Content is too short for AI processing.");
  }

  const prompts = {
    summarize: "Provide a 2-sentence professional summary.",
    rewrite: "Rewrite this content to be more professional, clear, and engaging while maintaining the original meaning.",
    bullets: "Extract the key points from this content and present them as a concise bulleted list."
  };

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Action: ${prompts[action]}
      Note Title: ${title}
      Source Content: ${content}
      
      Result:`,
      config: {
        systemInstruction: "You are a professional workspace assistant. Return only the transformed text without preamble.",
        temperature: 0.7,
      }
    });

    const text = response.text;
    if (!text) throw new Error("AI failed to generate response");
    return text.trim();
  } catch (error) {
    console.error("Gemini AI Error:", error);
    throw error;
  }
};
