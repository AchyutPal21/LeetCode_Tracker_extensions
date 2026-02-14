import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "LeetCode Tracker",
    description: "Track your LeetCode submissions and sync with your dashboard",
    version: "0.1.0",
    permissions: ["storage", "alarms", "tabs"],
    host_permissions: [
      "https://leetcode.com/*",
      "http://localhost/*",
      "http://localhost:3001/*",
    ],
    // Allow the content script to load injected.js into the page MAIN world
    web_accessible_resources: [
      {
        resources: ["injected.js"],
        matches: ["https://leetcode.com/*"],
      },
    ],
  },
});
