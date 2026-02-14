var injected = (function() {
  "use strict";
  function defineUnlistedScript(arg) {
    if (arg == null || typeof arg === "function") return { main: arg };
    return arg;
  }
  const definition = defineUnlistedScript({
    main() {
      const originalFetch = window.fetch;
      window.fetch = async function(...args) {
        var _a, _b, _c;
        const response = await originalFetch.apply(this, args);
        try {
          const url = typeof args[0] === "string" ? args[0] : args[0].url;
          if (url.match(/\/submissions\/detail\/\d+\/check\/?/)) {
            const cloned = response.clone();
            const body = await cloned.json();
            console.log("[LC-Tracker] /check/ response:", JSON.stringify(body).slice(0, 300));
            if (isAccepted(body)) {
              await dispatchAccepted(body);
            }
            return response;
          }
          if (url.includes("/graphql")) {
            const cloned = response.clone();
            const body = await cloned.json();
            const sub = ((_a = body == null ? void 0 : body.data) == null ? void 0 : _a.submissionDetails) || ((_b = body == null ? void 0 : body.data) == null ? void 0 : _b.check) || ((_c = body == null ? void 0 : body.data) == null ? void 0 : _c.submissionDetail);
            if (sub) {
              console.log("[LC-Tracker] GraphQL sub response:", JSON.stringify(sub).slice(0, 300));
              if (isAccepted(sub)) {
                await dispatchAccepted(sub);
              }
            }
            return response;
          }
        } catch (e) {
          console.log("[LC-Tracker] fetch intercept error (likely non-JSON):", e);
        }
        return response;
      };
      const originalXhrOpen = XMLHttpRequest.prototype.open;
      const originalXhrSend = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function(method, url, ...rest) {
        this._url = String(url);
        const [async_ = true, user, password] = rest;
        return originalXhrOpen.call(this, method, url, async_, user, password);
      };
      XMLHttpRequest.prototype.send = function(...args) {
        var _a;
        const xhr = this;
        if ((_a = xhr._url) == null ? void 0 : _a.match(/\/submissions\/detail\/\d+\/check\/?/)) {
          xhr.addEventListener("load", function() {
            try {
              const body = JSON.parse(xhr.responseText);
              console.log("[LC-Tracker] XHR /check/ response:", JSON.stringify(body).slice(0, 300));
              if (isAccepted(body)) {
                dispatchAccepted(body);
              }
            } catch {
            }
          });
        }
        return originalXhrSend.apply(this, args);
      };
      console.log("[LC-Tracker] Fetch + XHR interceptors installed");
    }
  });
  function isAccepted(body) {
    if (body.status_msg === "Accepted") return true;
    if (body.status_code === 10) return true;
    if (body.statusCode === 10) return true;
    if (body.statusDisplay === "Accepted") return true;
    return false;
  }
  async function fetchQuestionMeta(slug) {
    var _a;
    try {
      const res = await fetch("https://leetcode.com/graphql/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          query: `query getQuestion($titleSlug: String!) {
          question(titleSlug: $titleSlug) {
            title
            difficulty
            topicTags { name }
            content
          }
        }`,
          variables: { titleSlug: slug }
        })
      });
      const json = await res.json();
      const q = (_a = json == null ? void 0 : json.data) == null ? void 0 : _a.question;
      if (!q) return { title: "", difficulty: "Medium", topics: [], description: "", imageUrls: [] };
      const imageUrls = [];
      const imgRegex = /<img[^>]+src="([^"]+)"/g;
      let m;
      while ((m = imgRegex.exec(q.content || "")) !== null) imageUrls.push(m[1]);
      return {
        title: q.title || "",
        difficulty: q.difficulty || "Medium",
        topics: (q.topicTags || []).map((t) => t.name),
        description: q.content || "",
        imageUrls
      };
    } catch (e) {
      console.error("[LC-Tracker] fetchQuestionMeta failed:", e);
      return { title: "", difficulty: "Medium", topics: [], description: "", imageUrls: [] };
    }
  }
  async function dispatchAccepted(body) {
    var _a, _b, _c;
    const slugMatch = window.location.pathname.match(/\/problems\/([^/]+)/);
    const slug = (slugMatch == null ? void 0 : slugMatch[1]) ?? "";
    const questionId = body.question_id ?? ((_a = body.question) == null ? void 0 : _a.questionId) ?? ((_b = body.question) == null ? void 0 : _b.frontendId) ?? null;
    const submissionId = String(body.submission_id ?? body.id ?? body.submissionId ?? "");
    const dedupKey = `lc_tracker_fired_${submissionId}`;
    if (submissionId && sessionStorage.getItem(dedupKey)) {
      return;
    }
    if (submissionId) {
      sessionStorage.setItem(dedupKey, "1");
    }
    console.log("[LC-Tracker] Accepted! slug:", slug, "questionId:", questionId);
    const meta = await fetchQuestionMeta(slug);
    console.log("[LC-Tracker] Question meta:", meta.title, meta.difficulty);
    window.postMessage(
      {
        source: "leetcode-tracker-injected",
        type: "SUBMISSION_ACCEPTED",
        data: {
          slug,
          questionId,
          title: meta.title || ((_c = body.question) == null ? void 0 : _c.title) || slug,
          difficulty: meta.difficulty,
          topics: meta.topics,
          description: meta.description,
          imageUrls: meta.imageUrls,
          titleSlug: slug
        }
      },
      "*"
    );
  }
  injected;
  function initPlugins() {
  }
  function print(method, ...args) {
    if (typeof args[0] === "string") {
      const message = args.shift();
      method(`[wxt] ${message}`, ...args);
    } else {
      method("[wxt]", ...args);
    }
  }
  const logger = {
    debug: (...args) => print(console.debug, ...args),
    log: (...args) => print(console.log, ...args),
    warn: (...args) => print(console.warn, ...args),
    error: (...args) => print(console.error, ...args)
  };
  const result = (async () => {
    try {
      initPlugins();
      return await definition.main();
    } catch (err) {
      logger.error(
        `The unlisted script "${"injected"}" crashed on startup!`,
        err
      );
      throw err;
    }
  })();
  return result;
})();
injected;
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5qZWN0ZWQuanMiLCJzb3VyY2VzIjpbIi4uLy4uL25vZGVfbW9kdWxlcy93eHQvZGlzdC9zYW5kYm94L2RlZmluZS11bmxpc3RlZC1zY3JpcHQubWpzIiwiLi4vLi4vZW50cnlwb2ludHMvaW5qZWN0ZWQudHMiXSwic291cmNlc0NvbnRlbnQiOlsiZXhwb3J0IGZ1bmN0aW9uIGRlZmluZVVubGlzdGVkU2NyaXB0KGFyZykge1xuICBpZiAoYXJnID09IG51bGwgfHwgdHlwZW9mIGFyZyA9PT0gXCJmdW5jdGlvblwiKSByZXR1cm4geyBtYWluOiBhcmcgfTtcbiAgcmV0dXJuIGFyZztcbn1cbiIsIi8qKlxuICogTUFJTiB3b3JsZCBzY3JpcHQg4oCUIGluamVjdGVkIGludG8gTGVldENvZGUgcGFnZXMuXG4gKiBJbnRlcmNlcHRzIEJPVEggZmV0Y2ggYW5kIFhIUiB0byBjYXRjaCBzdWJtaXNzaW9uIHJlc3VsdHMuXG4gKlxuICogTGVldENvZGUgc3VibWlzc2lvbiBmbG93OlxuICogICAxLiBQT1NUIC9wcm9ibGVtcy97c2x1Z30vc3VibWl0LyAgIOKGkiByZXR1cm5zIHsgc3VibWlzc2lvbl9pZCB9XG4gKiAgIDIuIEdFVCAgL3N1Ym1pc3Npb25zL2RldGFpbC97aWR9L2NoZWNrLyDihpIgcG9sbHMgdW50aWwgc3RhdGUgPT09IFwiU1VDQ0VTU1wiXG4gKiAgICAgIFJldHVybnM6IHsgc3RhdHVzX21zZzogXCJBY2NlcHRlZFwiLCBzdGF0ZTogXCJTVUNDRVNTXCIsIHN0YXR1c19jb2RlOiAxMCxcbiAqICAgICAgICAgICAgICAgICBxdWVzdGlvbl9pZDogXCIxXCIsIGxhbmc6IFwicHl0aG9uM1wiLCAuLi4gfVxuICovXG5leHBvcnQgZGVmYXVsdCBkZWZpbmVVbmxpc3RlZFNjcmlwdCh7XG4gIG1haW4oKSB7XG4gICAgLy8g4pSA4pSA4pSAIEludGVyY2VwdCBmZXRjaCDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIBcbiAgICBjb25zdCBvcmlnaW5hbEZldGNoID0gd2luZG93LmZldGNoO1xuICAgIHdpbmRvdy5mZXRjaCA9IGFzeW5jIGZ1bmN0aW9uICguLi5hcmdzOiBQYXJhbWV0ZXJzPHR5cGVvZiBmZXRjaD4pIHtcbiAgICAgIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgb3JpZ2luYWxGZXRjaC5hcHBseSh0aGlzLCBhcmdzKTtcblxuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgdXJsID1cbiAgICAgICAgICB0eXBlb2YgYXJnc1swXSA9PT0gXCJzdHJpbmdcIlxuICAgICAgICAgICAgPyBhcmdzWzBdXG4gICAgICAgICAgICA6IChhcmdzWzBdIGFzIFJlcXVlc3QpLnVybDtcblxuICAgICAgICAvLyAxLiBSRVNUIGNoZWNrIGVuZHBvaW50OiAvc3VibWlzc2lvbnMvZGV0YWlsLzxpZD4vY2hlY2svXG4gICAgICAgIGlmICh1cmwubWF0Y2goL1xcL3N1Ym1pc3Npb25zXFwvZGV0YWlsXFwvXFxkK1xcL2NoZWNrXFwvPy8pKSB7XG4gICAgICAgICAgY29uc3QgY2xvbmVkID0gcmVzcG9uc2UuY2xvbmUoKTtcbiAgICAgICAgICBjb25zdCBib2R5ID0gYXdhaXQgY2xvbmVkLmpzb24oKTtcbiAgICAgICAgICBjb25zb2xlLmxvZyhcIltMQy1UcmFja2VyXSAvY2hlY2svIHJlc3BvbnNlOlwiLCBKU09OLnN0cmluZ2lmeShib2R5KS5zbGljZSgwLCAzMDApKTtcbiAgICAgICAgICBpZiAoaXNBY2NlcHRlZChib2R5KSkge1xuICAgICAgICAgICAgYXdhaXQgZGlzcGF0Y2hBY2NlcHRlZChib2R5KTtcbiAgICAgICAgICB9XG4gICAgICAgICAgcmV0dXJuIHJlc3BvbnNlO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gMi4gR3JhcGhRTCDigJQgc3VibWlzc2lvbkRldGFpbHMgcXVlcnkgKHNvbWUgTEMgZmxvd3MgdXNlIHRoaXMpXG4gICAgICAgIGlmICh1cmwuaW5jbHVkZXMoXCIvZ3JhcGhxbFwiKSkge1xuICAgICAgICAgIGNvbnN0IGNsb25lZCA9IHJlc3BvbnNlLmNsb25lKCk7XG4gICAgICAgICAgY29uc3QgYm9keSA9IGF3YWl0IGNsb25lZC5qc29uKCk7XG4gICAgICAgICAgY29uc3Qgc3ViID1cbiAgICAgICAgICAgIGJvZHk/LmRhdGE/LnN1Ym1pc3Npb25EZXRhaWxzIHx8XG4gICAgICAgICAgICBib2R5Py5kYXRhPy5jaGVjayB8fFxuICAgICAgICAgICAgYm9keT8uZGF0YT8uc3VibWlzc2lvbkRldGFpbDtcblxuICAgICAgICAgIGlmIChzdWIpIHtcbiAgICAgICAgICAgIGNvbnNvbGUubG9nKFwiW0xDLVRyYWNrZXJdIEdyYXBoUUwgc3ViIHJlc3BvbnNlOlwiLCBKU09OLnN0cmluZ2lmeShzdWIpLnNsaWNlKDAsIDMwMCkpO1xuICAgICAgICAgICAgaWYgKGlzQWNjZXB0ZWQoc3ViKSkge1xuICAgICAgICAgICAgICBhd2FpdCBkaXNwYXRjaEFjY2VwdGVkKHN1Yik7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfVxuICAgICAgICAgIHJldHVybiByZXNwb25zZTtcbiAgICAgICAgfVxuICAgICAgfSBjYXRjaCAoZSkge1xuICAgICAgICBjb25zb2xlLmxvZyhcIltMQy1UcmFja2VyXSBmZXRjaCBpbnRlcmNlcHQgZXJyb3IgKGxpa2VseSBub24tSlNPTik6XCIsIGUpO1xuICAgICAgfVxuXG4gICAgICByZXR1cm4gcmVzcG9uc2U7XG4gICAgfTtcblxuICAgIC8vIOKUgOKUgOKUgCBJbnRlcmNlcHQgWEhSIChMZWV0Q29kZSB1c2VzIFhIUiBpbiBzb21lIGNhc2VzKSDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIBcbiAgICBjb25zdCBvcmlnaW5hbFhock9wZW4gPSBYTUxIdHRwUmVxdWVzdC5wcm90b3R5cGUub3BlbjtcbiAgICBjb25zdCBvcmlnaW5hbFhoclNlbmQgPSBYTUxIdHRwUmVxdWVzdC5wcm90b3R5cGUuc2VuZDtcblxuICAgIFhNTEh0dHBSZXF1ZXN0LnByb3RvdHlwZS5vcGVuID0gZnVuY3Rpb24gKFxuICAgICAgbWV0aG9kOiBzdHJpbmcsXG4gICAgICB1cmw6IHN0cmluZyB8IFVSTCxcbiAgICAgIC4uLnJlc3Q6IHVua25vd25bXVxuICAgICkge1xuICAgICAgKHRoaXMgYXMgWE1MSHR0cFJlcXVlc3QgJiB7IF91cmw6IHN0cmluZyB9KS5fdXJsID0gU3RyaW5nKHVybCk7XG4gICAgICBjb25zdCBbYXN5bmNfID0gdHJ1ZSwgdXNlciwgcGFzc3dvcmRdID0gcmVzdCBhcyBbYm9vbGVhbj8sIHN0cmluZz8sIHN0cmluZz9dO1xuICAgICAgcmV0dXJuIG9yaWdpbmFsWGhyT3Blbi5jYWxsKHRoaXMsIG1ldGhvZCwgdXJsLCBhc3luY18sIHVzZXIsIHBhc3N3b3JkKTtcbiAgICB9O1xuXG4gICAgWE1MSHR0cFJlcXVlc3QucHJvdG90eXBlLnNlbmQgPSBmdW5jdGlvbiAoLi4uYXJncykge1xuICAgICAgY29uc3QgeGhyID0gdGhpcyBhcyBYTUxIdHRwUmVxdWVzdCAmIHsgX3VybDogc3RyaW5nIH07XG4gICAgICBpZiAoeGhyLl91cmw/Lm1hdGNoKC9cXC9zdWJtaXNzaW9uc1xcL2RldGFpbFxcL1xcZCtcXC9jaGVja1xcLz8vKSkge1xuICAgICAgICB4aHIuYWRkRXZlbnRMaXN0ZW5lcihcImxvYWRcIiwgZnVuY3Rpb24gKCkge1xuICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICBjb25zdCBib2R5ID0gSlNPTi5wYXJzZSh4aHIucmVzcG9uc2VUZXh0KTtcbiAgICAgICAgICAgIGNvbnNvbGUubG9nKFwiW0xDLVRyYWNrZXJdIFhIUiAvY2hlY2svIHJlc3BvbnNlOlwiLCBKU09OLnN0cmluZ2lmeShib2R5KS5zbGljZSgwLCAzMDApKTtcbiAgICAgICAgICAgIGlmIChpc0FjY2VwdGVkKGJvZHkpKSB7XG4gICAgICAgICAgICAgIGRpc3BhdGNoQWNjZXB0ZWQoYm9keSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAvLyBpZ25vcmVcbiAgICAgICAgICB9XG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgICAgcmV0dXJuIG9yaWdpbmFsWGhyU2VuZC5hcHBseSh0aGlzLCBhcmdzKTtcbiAgICB9O1xuXG4gICAgY29uc29sZS5sb2coXCJbTEMtVHJhY2tlcl0gRmV0Y2ggKyBYSFIgaW50ZXJjZXB0b3JzIGluc3RhbGxlZFwiKTtcbiAgfSxcbn0pO1xuXG4vLyDilIDilIDilIAgSGVscGVycyDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIBcblxuZnVuY3Rpb24gaXNBY2NlcHRlZChib2R5OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPik6IGJvb2xlYW4ge1xuICBpZiAoYm9keS5zdGF0dXNfbXNnID09PSBcIkFjY2VwdGVkXCIpIHJldHVybiB0cnVlO1xuICBpZiAoYm9keS5zdGF0dXNfY29kZSA9PT0gMTApIHJldHVybiB0cnVlO1xuICBpZiAoYm9keS5zdGF0dXNDb2RlID09PSAxMCkgcmV0dXJuIHRydWU7XG4gIGlmIChib2R5LnN0YXR1c0Rpc3BsYXkgPT09IFwiQWNjZXB0ZWRcIikgcmV0dXJuIHRydWU7XG4gIHJldHVybiBmYWxzZTtcbn1cblxuLyoqXG4gKiBGZXRjaCBxdWVzdGlvbiBtZXRhZGF0YSBmcm9tIExlZXRDb2RlJ3MgR3JhcGhRTCB3aGlsZSBzdGlsbCBpbiB0aGUgcGFnZVxuICogY29udGV4dCAoY29va2llcyBhdmFpbGFibGUpLiBGYWxscyBiYWNrIHRvIGVtcHR5IHN0cmluZ3MgaWYgaXQgZmFpbHMuXG4gKi9cbmFzeW5jIGZ1bmN0aW9uIGZldGNoUXVlc3Rpb25NZXRhKHNsdWc6IHN0cmluZyk6IFByb21pc2U8e1xuICB0aXRsZTogc3RyaW5nO1xuICBkaWZmaWN1bHR5OiBzdHJpbmc7XG4gIHRvcGljczogc3RyaW5nW107XG4gIGRlc2NyaXB0aW9uOiBzdHJpbmc7XG4gIGltYWdlVXJsczogc3RyaW5nW107XG59PiB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goXCJodHRwczovL2xlZXRjb2RlLmNvbS9ncmFwaHFsL1wiLCB7XG4gICAgICBtZXRob2Q6IFwiUE9TVFwiLFxuICAgICAgaGVhZGVyczogeyBcIkNvbnRlbnQtVHlwZVwiOiBcImFwcGxpY2F0aW9uL2pzb25cIiB9LFxuICAgICAgY3JlZGVudGlhbHM6IFwiaW5jbHVkZVwiLFxuICAgICAgYm9keTogSlNPTi5zdHJpbmdpZnkoe1xuICAgICAgICBxdWVyeTogYHF1ZXJ5IGdldFF1ZXN0aW9uKCR0aXRsZVNsdWc6IFN0cmluZyEpIHtcbiAgICAgICAgICBxdWVzdGlvbih0aXRsZVNsdWc6ICR0aXRsZVNsdWcpIHtcbiAgICAgICAgICAgIHRpdGxlXG4gICAgICAgICAgICBkaWZmaWN1bHR5XG4gICAgICAgICAgICB0b3BpY1RhZ3MgeyBuYW1lIH1cbiAgICAgICAgICAgIGNvbnRlbnRcbiAgICAgICAgICB9XG4gICAgICAgIH1gLFxuICAgICAgICB2YXJpYWJsZXM6IHsgdGl0bGVTbHVnOiBzbHVnIH0sXG4gICAgICB9KSxcbiAgICB9KTtcbiAgICBjb25zdCBqc29uID0gYXdhaXQgcmVzLmpzb24oKTtcbiAgICBjb25zdCBxID0ganNvbj8uZGF0YT8ucXVlc3Rpb247XG4gICAgaWYgKCFxKSByZXR1cm4geyB0aXRsZTogXCJcIiwgZGlmZmljdWx0eTogXCJNZWRpdW1cIiwgdG9waWNzOiBbXSwgZGVzY3JpcHRpb246IFwiXCIsIGltYWdlVXJsczogW10gfTtcblxuICAgIGNvbnN0IGltYWdlVXJsczogc3RyaW5nW10gPSBbXTtcbiAgICBjb25zdCBpbWdSZWdleCA9IC88aW1nW14+XStzcmM9XCIoW15cIl0rKVwiL2c7XG4gICAgbGV0IG07XG4gICAgd2hpbGUgKChtID0gaW1nUmVnZXguZXhlYyhxLmNvbnRlbnQgfHwgXCJcIikpICE9PSBudWxsKSBpbWFnZVVybHMucHVzaChtWzFdKTtcblxuICAgIHJldHVybiB7XG4gICAgICB0aXRsZTogcS50aXRsZSB8fCBcIlwiLFxuICAgICAgZGlmZmljdWx0eTogcS5kaWZmaWN1bHR5IHx8IFwiTWVkaXVtXCIsXG4gICAgICB0b3BpY3M6IChxLnRvcGljVGFncyB8fCBbXSkubWFwKCh0OiB7IG5hbWU6IHN0cmluZyB9KSA9PiB0Lm5hbWUpLFxuICAgICAgZGVzY3JpcHRpb246IHEuY29udGVudCB8fCBcIlwiLFxuICAgICAgaW1hZ2VVcmxzLFxuICAgIH07XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICBjb25zb2xlLmVycm9yKFwiW0xDLVRyYWNrZXJdIGZldGNoUXVlc3Rpb25NZXRhIGZhaWxlZDpcIiwgZSk7XG4gICAgcmV0dXJuIHsgdGl0bGU6IFwiXCIsIGRpZmZpY3VsdHk6IFwiTWVkaXVtXCIsIHRvcGljczogW10sIGRlc2NyaXB0aW9uOiBcIlwiLCBpbWFnZVVybHM6IFtdIH07XG4gIH1cbn1cblxuLyoqXG4gKiBQb3N0IGEgbWVzc2FnZSB0byB0aGUgY29udGVudCBzY3JpcHQgd2l0aCB0aGUgYWNjZXB0ZWQgc3VibWlzc2lvbiBpbmZvLlxuICogRmV0Y2hlcyBmdWxsIHF1ZXN0aW9uIG1ldGFkYXRhIGZyb20gTGVldENvZGUgR3JhcGhRTCBpbiBwYWdlIGNvbnRleHQgZmlyc3QuXG4gKi9cbmFzeW5jIGZ1bmN0aW9uIGRpc3BhdGNoQWNjZXB0ZWQoYm9keTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4pIHtcbiAgY29uc3Qgc2x1Z01hdGNoID0gd2luZG93LmxvY2F0aW9uLnBhdGhuYW1lLm1hdGNoKC9cXC9wcm9ibGVtc1xcLyhbXi9dKykvKTtcbiAgY29uc3Qgc2x1ZyA9IHNsdWdNYXRjaD8uWzFdID8/IFwiXCI7XG5cbiAgLy8gUkVTVCBjaGVjayByZXNwb25zZSBoYXMgZmxhdCBxdWVzdGlvbl9pZDsgR3JhcGhRTCBoYXMgbmVzdGVkIHF1ZXN0aW9uIG9iamVjdFxuICBjb25zdCBxdWVzdGlvbklkID1cbiAgICBib2R5LnF1ZXN0aW9uX2lkID8/XG4gICAgKGJvZHkucXVlc3Rpb24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pPy5xdWVzdGlvbklkID8/XG4gICAgKGJvZHkucXVlc3Rpb24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pPy5mcm9udGVuZElkID8/XG4gICAgbnVsbDtcblxuICAvLyBBdm9pZCBmaXJpbmcgbXVsdGlwbGUgdGltZXMgZm9yIHRoZSBzYW1lIHN1Ym1pc3Npb25cbiAgY29uc3Qgc3VibWlzc2lvbklkID0gU3RyaW5nKGJvZHkuc3VibWlzc2lvbl9pZCA/PyBib2R5LmlkID8/IGJvZHkuc3VibWlzc2lvbklkID8/IFwiXCIpO1xuICBjb25zdCBkZWR1cEtleSA9IGBsY190cmFja2VyX2ZpcmVkXyR7c3VibWlzc2lvbklkfWA7XG4gIGlmIChzdWJtaXNzaW9uSWQgJiYgc2Vzc2lvblN0b3JhZ2UuZ2V0SXRlbShkZWR1cEtleSkpIHtcbiAgICByZXR1cm47XG4gIH1cbiAgaWYgKHN1Ym1pc3Npb25JZCkge1xuICAgIHNlc3Npb25TdG9yYWdlLnNldEl0ZW0oZGVkdXBLZXksIFwiMVwiKTtcbiAgfVxuXG4gIGNvbnNvbGUubG9nKFwiW0xDLVRyYWNrZXJdIEFjY2VwdGVkISBzbHVnOlwiLCBzbHVnLCBcInF1ZXN0aW9uSWQ6XCIsIHF1ZXN0aW9uSWQpO1xuXG4gIC8vIEZldGNoIHF1ZXN0aW9uIG1ldGFkYXRhIGZyb20gcGFnZSBjb250ZXh0IChjb29raWVzIGF2YWlsYWJsZSBoZXJlKVxuICBjb25zdCBtZXRhID0gYXdhaXQgZmV0Y2hRdWVzdGlvbk1ldGEoc2x1Zyk7XG4gIGNvbnNvbGUubG9nKFwiW0xDLVRyYWNrZXJdIFF1ZXN0aW9uIG1ldGE6XCIsIG1ldGEudGl0bGUsIG1ldGEuZGlmZmljdWx0eSk7XG5cbiAgd2luZG93LnBvc3RNZXNzYWdlKFxuICAgIHtcbiAgICAgIHNvdXJjZTogXCJsZWV0Y29kZS10cmFja2VyLWluamVjdGVkXCIsXG4gICAgICB0eXBlOiBcIlNVQk1JU1NJT05fQUNDRVBURURcIixcbiAgICAgIGRhdGE6IHtcbiAgICAgICAgc2x1ZyxcbiAgICAgICAgcXVlc3Rpb25JZCxcbiAgICAgICAgdGl0bGU6IG1ldGEudGl0bGUgfHwgKGJvZHkucXVlc3Rpb24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pPy50aXRsZSB8fCBzbHVnLFxuICAgICAgICBkaWZmaWN1bHR5OiBtZXRhLmRpZmZpY3VsdHksXG4gICAgICAgIHRvcGljczogbWV0YS50b3BpY3MsXG4gICAgICAgIGRlc2NyaXB0aW9uOiBtZXRhLmRlc2NyaXB0aW9uLFxuICAgICAgICBpbWFnZVVybHM6IG1ldGEuaW1hZ2VVcmxzLFxuICAgICAgICB0aXRsZVNsdWc6IHNsdWcsXG4gICAgICB9LFxuICAgIH0sXG4gICAgXCIqXCJcbiAgKTtcbn1cbiJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiOztBQUFPLFdBQVMscUJBQXFCLEtBQUs7QUFDeEMsUUFBSSxPQUFPLFFBQVEsT0FBTyxRQUFRLFdBQVksUUFBTyxFQUFFLE1BQU0sSUFBRztBQUNoRSxXQUFPO0FBQUEsRUFDVDtBQ09BLFFBQUEsYUFBQSxxQkFBQTtBQUFBLElBQW9DLE9BQUE7QUFHaEMsWUFBQSxnQkFBQSxPQUFBO0FBQ0EsYUFBQSxRQUFBLGtCQUFBLE1BQUE7O0FBQ0UsY0FBQSxXQUFBLE1BQUEsY0FBQSxNQUFBLE1BQUEsSUFBQTtBQUVBLFlBQUE7QUFDRSxnQkFBQSxNQUFBLE9BQUEsS0FBQSxDQUFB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
