/**
 * Content script — runs in ISOLATED world on leetcode.com/problems/*
 * Injects the MAIN world script and relays messages to the background.
 */
export default defineContentScript({
  matches: ["https://leetcode.com/problems/*"],
  runAt: "document_start", // Inject early so fetch is patched before page JS runs
  world: "ISOLATED",

  main() {
    console.log("[LC-Tracker] Content script loaded — injecting main-world interceptor");
    injectScript("/injected.js");

    // Relay messages from MAIN world injected script to background
    window.addEventListener("message", async (event) => {
      if (event.source !== window) return;
      if (event.data?.source !== "leetcode-tracker-injected") return;

      if (event.data.type === "SUBMISSION_ACCEPTED") {
        const d = event.data.data;
        console.log("[LC-Tracker] Submission detected, forwarding to background:", d);
        try {
          await browser.runtime.sendMessage({
            type: "SUBMISSION_DETECTED",
            data: {
              slug: d.slug,
              questionId: d.questionId,
              title: d.title,
              difficulty: d.difficulty,
              topics: d.topics,
              description: d.description,
              imageUrls: d.imageUrls,
              url: `https://leetcode.com/problems/${d.slug}/`,
            },
          });
        } catch (error) {
          console.error("[LC-Tracker] Failed to relay to background:", error);
        }
      }
    });

    // Answer revision lock checks from background
    browser.runtime.onMessage.addListener((message: unknown) => {
      const msg = message as { type: string };
      if (msg.type === "CHECK_REVISION_QUESTION") {
        const slug = window.location.pathname.match(/\/problems\/([^/]+)/)?.[1];
        return Promise.resolve({ slug });
      }
    });
  },
});

function injectScript(path: string) {
  const script = document.createElement("script");
  script.src = browser.runtime.getURL(
    path as Parameters<typeof browser.runtime.getURL>[0]
  );
  script.type = "text/javascript";
  script.onload = () => {
    console.log("[LC-Tracker] injected.js loaded into MAIN world");
    script.remove();
  };
  script.onerror = () => {
    console.error("[LC-Tracker] Failed to load injected.js — check web_accessible_resources");
  };
  (document.head || document.documentElement).appendChild(script);
}
