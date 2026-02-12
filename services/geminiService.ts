
import { GoogleGenAI } from "@google/genai";

export class GeminiService {
  // Removed manual API key management methods to comply with security and SDK guidelines.
  // The API key is now retrieved exclusively from process.env.API_KEY.

  /**
   * Modifica un'immagine esistente utilizzando il modello gemini-2.5-flash-image.
   */
  static async editImage(base64Image: string, prompt: string, mimeType: string): Promise<string> {
    // Inizializzazione del client all'interno della chiamata per assicurare l'uso della chiave corretta.
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              data: base64Image.split(',')[1],
              mimeType: mimeType,
            },
          },
          {
            text: prompt,
          },
        ],
      },
    });

    // Iterazione sicura tra i candidati per estrarre il payload dell'immagine.
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    throw new Error("Nessuna immagine restituita dal modello.");
  }

  /**
   * Genera un video a partire da un'immagine utilizzando il modello veo-3.1-fast-generate-preview.
   * Include la gestione del polling dell'operazione asincrona.
   */
  static async animateImage(
    base64Image: string, 
    prompt: string, 
    mimeType: string, 
    aspectRatio: '16:9' | '9:16',
    onStatusChange: (status: string) => void
  ): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    onStatusChange("Inizializzazione motore Veo...");

    let operation = await ai.models.generateVideos({
      model: 'veo-3.1-fast-generate-preview',
      prompt: prompt || 'Architectural visualization cinematic walkthrough',
      image: {
        imageBytes: base64Image.split(',')[1],
        mimeType: mimeType,
      },
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio: aspectRatio
      }
    });

    onStatusChange("Rendering architettonico in corso...");

    // Ciclo di polling per monitorare l'avanzamento della generazione video.
    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 10000));
      onStatusChange("Simulazione luci e materiali PBR...");
      operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!downloadLink) throw new Error("Generazione video fallita.");

    onStatusChange("Finalizzazione flusso video...");
    // Fetch del video finale utilizzando la chiave API come richiesto per i link Veo.
    const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  }
}
