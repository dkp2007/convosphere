const DEVICE_ID_KEY = "convosphere-device-id-v1";

function getBrowserLabel() {
  if (typeof navigator === "undefined") {
    return "Unknown browser";
  }

  const userAgent = navigator.userAgent;
  if (userAgent.includes("Edg/")) return "Microsoft Edge";
  if (userAgent.includes("Chrome/")) return "Chrome";
  if (userAgent.includes("Firefox/")) return "Firefox";
  if (userAgent.includes("Safari/")) return "Safari";
  return "Browser";
}

function getPlatformLabel() {
  if (typeof navigator === "undefined") {
    return "Unknown device";
  }

  return navigator.platform || "Device";
}

export function getOrCreateDeviceId() {
  const existing = localStorage.getItem(DEVICE_ID_KEY);
  if (existing) {
    return existing;
  }

  const deviceId = crypto.randomUUID();
  localStorage.setItem(DEVICE_ID_KEY, deviceId);
  return deviceId;
}

export function getDeviceName() {
  return `${getBrowserLabel()} on ${getPlatformLabel()}`;
}
