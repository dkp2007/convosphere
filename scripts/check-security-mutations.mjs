import { readFileSync } from "node:fs";
import process from "node:process";

const root = process.cwd();
const edgePath = `${root}/supabase/functions/convosphere/index.ts`;
const migrationPath = `${root}/supabase/migrations/202608220001_convosphere_persistent_mutations.sql`;
const typesPath = `${root}/src/lib/appTypes.ts`;
const edge = readFileSync(edgePath, "utf8");
const migration = readFileSync(migrationPath, "utf8");
const types = readFileSync(typesPath, "utf8");
const failures = [];

function requireText(label, source, text) {
  if (!source.includes(text)) failures.push(`${label}: missing ${text}`);
}

const publicUserStart = edge.indexOf("function publicUser");
const publicUserEnd = edge.indexOf("function insertRecord", publicUserStart);
const publicUser = edge.slice(publicUserStart, publicUserEnd);
if (publicUser.includes("youtubeAccessToken:") || publicUser.includes("youtubeRefreshToken:")) {
  failures.push("publicUser must not serialize OAuth access or refresh token fields");
}
requireText("publicUser", publicUser, "youtubeConnected:");
requireText("external-provider auth", edge, "if (!authUser) {");
requireText("external-provider auth", edge, "A verified Supabase authentication session is required.");
requireText("chat preferences", edge, 'path === "chatPreferences.update"');
requireText("friend persistence", edge, 'path === "friends.sendRequest"');
requireText("block persistence", edge, 'path === "blocks.blockUser"');
requireText("story persistence", edge, 'path === "stories.create"');
requireText("story view persistence", edge, 'insertRecord("storyViews"');
requireText("device-key persistence", edge, 'insertRecord("deviceKeys"');
requireText("contact-key persistence", edge, 'insertRecord("contactKeyVerifications"');
requireText("starred-message persistence", edge, 'path === "productParity.toggleStarMessage"');
requireText("new migration", migration, "convosphere_chat_preferences");
requireText("new migration", migration, "convosphere_device_keys");
requireText("new migration", migration, "convosphere_contact_key_verifications");
requireText("new migration", migration, "convosphere_starred_messages");
requireText("safe profile type", types, "youtubeConnected: boolean;");
if (types.includes("youtubeAccessToken: string | null") || types.includes("youtubeRefreshToken: string | null")) {
  failures.push("UserProfile must not model OAuth tokens as public profile fields");
}

if (failures.length > 0) {
  console.error("Security and mutation regression check failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Security and mutation regression check passed.");
