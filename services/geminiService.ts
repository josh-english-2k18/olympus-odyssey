import { GoogleGenAI, Type } from "@google/genai";
import type { Direction, Location } from '../types';

const locationSchema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING, description: "The evocative name of this new location." },
    description: { type: Type.STRING, description: "A detailed, 2-3 paragraph description of the location, appealing to senses like sight, sound, and smell." },
    enemies: {
      type: Type.ARRAY,
      description: "A list of 0 to 2 enemies found here.",
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: "Name of the mythical creature or enemy." },
          description: { type: Type.STRING, description: "A short, flavorful description of the enemy." },
          hp: { type: Type.INTEGER, description: "The enemy's health points (between 10 and 100)." },
          attack: { type: Type.INTEGER, description: "The enemy's attack power (between 5 and 25)." },
        },
        required: ["name", "description", "hp", "attack"],
      },
    },
    items: {
      type: Type.ARRAY,
      description: "A list of 0 to 2 items found in this location.",
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: "Name of the item." },
          description: { type: Type.STRING, description: "A short, flavorful description of the item." },
          type: { type: Type.STRING, description: "The type of item: 'weapon', 'food', or 'item'." },
          value: { type: Type.INTEGER, description: "Effect value. For 'weapon', it's attack bonus (1-10). For 'food', it's HP restored (5-50). For 'item', it's 0." },
        },
        required: ["name", "description", "type", "value"],
      },
    },
  },
  required: ["name", "description", "enemies", "items"],
};

export async function generateLocation(
  apiKey: string,
  fromLocation: Location,
  direction: Direction
): Promise<Omit<Location, 'id' | 'coords'>> {
  if (!apiKey) {
    throw new Error("A Gemini API key is required to chart new horizons.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const prompt = `
You are the Game Master for 'Olympus Odyssey', a text-based MUD set in Greek mythology.
A player is currently at "${fromLocation.name}" (coordinates: ${fromLocation.coords.x},${fromLocation.coords.y}), which is described as: "${fromLocation.description}".
The player is attempting to move ${direction} into an unexplored area.

Generate a new, adjacent location inspired by Greek mythology. The new location should feel like a natural continuation of the world but offer a fresh experience. Avoid generic fantasy tropes. Be creative and specific.

Respond ONLY with a valid JSON object that conforms to the specified schema. Do not add any extra text or markdown formatting.
`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: locationSchema,
      },
    });

    const jsonText = response.text.trim();
    const newLocationData = JSON.parse(jsonText);

    return newLocationData;
  } catch (error) {
    console.error("Error generating location:", error);
    throw new Error("The Fates are indecisive. The path forward is unclear.");
  }
}
