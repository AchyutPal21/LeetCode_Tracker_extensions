/**
 * MAIN world script — injected into LeetCode pages.
 * Intercepts BOTH fetch and XHR to catch submission results.
 *
 * LeetCode submission flow:
 *   1. POST /problems/{slug}/submit/   → returns { submission_id }
 *   2. GET  /submissions/detail/{id}/check/ → polls until state === "SUCCESS"
 *      Returns: { status_msg: "Accepted", state: "SUCCESS", status_code: 10,
 *                 question_id: "1", lang: "python3", ... }
 */
export default defineUnlistedScript({
  main() {
    // ─── Intercept fetch ───────────────────────────────────────────────────────
    const originalFetch = window.fetch;
    window.fetch = async function (...args: Parameters<typeof fetch>) {
      const response = await originalFetch.apply(this, args);

      try {
        const url =
          typeof args[0] === "string"
            ? args[0]
            : (args[0] as Request).url;

        // 1. REST check endpoint: /submissions/detail/<id>/check/
        if (url.match(/\/submissions\/detail\/\d+\/check\/?/)) {
          const cloned = response.clone();
          const body = await cloned.json();
          console.log("[LC-Tracker] /check/ response:", JSON.stringify(body).slice(0, 300));
          if (isAccepted(body)) {
            await dispatchAccepted(body);
          }
          return response;
        }

        // 2. GraphQL — submissionDetails query (some LC flows use this)
        if (url.includes("/graphql")) {
          const cloned = response.clone();
          const body = await cloned.json();
          const sub =
            body?.data?.submissionDetails ||
            body?.data?.check ||
            body?.data?.submissionDetail;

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

    // ─── Intercept XHR (LeetCode uses XHR in some cases) ──────────────────────
    const originalXhrOpen = XMLHttpRequest.prototype.open;
    const originalXhrSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function (
      method: string,
      url: string | URL,
      ...rest: unknown[]
    ) {
      (this as XMLHttpRequest & { _url: string })._url = String(url);
      const [async_ = true, user, password] = rest as [boolean?, string?, string?];
      return originalXhrOpen.call(this, method, url, async_, user, password);
    };

    XMLHttpRequest.prototype.send = function (...args) {
      const xhr = this as XMLHttpRequest & { _url: string };
      if (xhr._url?.match(/\/submissions\/detail\/\d+\/check\/?/)) {
        xhr.addEventListener("load", function () {
          try {
            const body = JSON.parse(xhr.responseText);
            console.log("[LC-Tracker] XHR /check/ response:", JSON.stringify(body).slice(0, 300));
            if (isAccepted(body)) {
              dispatchAccepted(body);
            }
          } catch {
            // ignore
          }
        });
      }
      return originalXhrSend.apply(this, args);
    };

    console.log("[LC-Tracker] Fetch + XHR interceptors installed");
  },
});

// ─── Helpers ────────────────────────────────────────────────────────────────

function isAccepted(body: Record<string, unknown>): boolean {
  if (body.status_msg === "Accepted") return true;
  if (body.status_code === 10) return true;
  if (body.statusCode === 10) return true;
  if (body.statusDisplay === "Accepted") return true;
  return false;
}

/**
 * Fetch question metadata from LeetCode's GraphQL while still in the page
 * context (cookies available). Falls back to empty strings if it fails.
 */
async function fetchQuestionMeta(slug: string): Promise<{
  title: string;
  difficulty: string;
  topics: string[];
  description: string;
  imageUrls: string[];
}> {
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
        variables: { titleSlug: slug },
      }),
    });
    const json = await res.json();
    const q = json?.data?.question;
    if (!q) return { title: "", difficulty: "Medium", topics: [], description: "", imageUrls: [] };

    const imageUrls: string[] = [];
    const imgRegex = /<img[^>]+src="([^"]+)"/g;
    let m;
    while ((m = imgRegex.exec(q.content || "")) !== null) imageUrls.push(m[1]);

    return {
      title: q.title || "",
      difficulty: q.difficulty || "Medium",
      topics: (q.topicTags || []).map((t: { name: string }) => t.name),
      description: q.content || "",
      imageUrls,
    };
  } catch (e) {
    console.error("[LC-Tracker] fetchQuestionMeta failed:", e);
    return { title: "", difficulty: "Medium", topics: [], description: "", imageUrls: [] };
  }
}

/**
 * Post a message to the content script with the accepted submission info.
 * Fetches full question metadata from LeetCode GraphQL in page context first.
 */
async function dispatchAccepted(body: Record<string, unknown>) {
  const slugMatch = window.location.pathname.match(/\/problems\/([^/]+)/);
  const slug = slugMatch?.[1] ?? "";

  // REST check response has flat question_id; GraphQL has nested question object
  const questionId =
    body.question_id ??
    (body.question as Record<string, unknown>)?.questionId ??
    (body.question as Record<string, unknown>)?.frontendId ??
    null;

  // Avoid firing multiple times for the same submission
  const submissionId = String(body.submission_id ?? body.id ?? body.submissionId ?? "");
  const dedupKey = `lc_tracker_fired_${submissionId}`;
  if (submissionId && sessionStorage.getItem(dedupKey)) {
    return;
  }
  if (submissionId) {
    sessionStorage.setItem(dedupKey, "1");
  }

  console.log("[LC-Tracker] Accepted! slug:", slug, "questionId:", questionId);

  // Fetch question metadata from page context (cookies available here)
  const meta = await fetchQuestionMeta(slug);
  console.log("[LC-Tracker] Question meta:", meta.title, meta.difficulty);

  window.postMessage(
    {
      source: "leetcode-tracker-injected",
      type: "SUBMISSION_ACCEPTED",
      data: {
        slug,
        questionId,
        title: meta.title || (body.question as Record<string, unknown>)?.title || slug,
        difficulty: meta.difficulty,
        topics: meta.topics,
        description: meta.description,
        imageUrls: meta.imageUrls,
        titleSlug: slug,
      },
    },
    "*"
  );
}
