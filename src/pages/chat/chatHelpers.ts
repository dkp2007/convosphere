import type { MessageRecord, ScreenEffectType } from "../../lib/appTypes";

export function detectScreenEffect(content: string): ScreenEffectType | null {
  const lowered = content.trim().toLowerCase();
  if (lowered.includes("happy birthday")) return "birthday";
  if (lowered.includes("congratulations")) return "congrats";
  if (lowered.includes("lfg")) return "lfg";
  return null;
}

export async function readFileAsDataUrl(file: File) {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(reader.error ?? new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

export function isCacheableMessageType(messageType: MessageRecord["messageType"]) {
  return ["image", "video", "audio", "file"].includes(messageType);
}
