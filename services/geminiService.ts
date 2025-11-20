import { GoogleGenAI, Type } from "@google/genai";
import { VerificationResult } from "../types";

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const verifyClockImage = async (base64Image: string): Promise<VerificationResult> => {
  try {
    // Strip prefix if present
    const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg);base64,/, "");

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: cleanBase64
            }
          },
          {
            text: "Analyze this image carefully. Does it contain a clearly visible physical clock, wall clock, alarm clock, or wristwatch? Do not count icons on screens unless it is a photo of a physical device displaying a clock. Return a JSON object."
          }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            containsClock: {
              type: Type.BOOLEAN,
              description: "True if a physical clock is clearly visible in the image.",
            },
            description: {
              type: Type.STRING,
              description: "A very short description of what you see.",
            },
          },
          required: ["containsClock", "description"],
        },
      },
    });

    const resultText = response.text;
    if (!resultText) {
      throw new Error("Empty response from AI");
    }

    const parsed = JSON.parse(resultText);
    
    if (parsed.containsClock) {
      return { verified: true, message: "Clock verified!" };
    } else {
      return { verified: false, message: parsed.description || "No clock found." };
    }

  } catch (error) {
    console.error("Gemini verification failed:", error);
    return { verified: false, message: "Verification failed. Please try again." };
  }
};