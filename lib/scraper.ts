import type { QuestionData } from "./types";

/**
 * Extract slug from the current LeetCode URL
 * e.g., https://leetcode.com/problems/two-sum/description/ → "two-sum"
 */
export function getSlugFromUrl(url: string): string | null {
  const match = url.match(/\/problems\/([^/]+)/);
  return match ? match[1] : null;
}

/**
 * Fetch full question data from LeetCode's public GraphQL API
 */
export async function fetchQuestionData(slug: string): Promise<QuestionData | null> {
  try {
    const response = await fetch("https://leetcode.com/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: `
          query getQuestionDetail($titleSlug: String!) {
            question(titleSlug: $titleSlug) {
              questionId
              title
              titleSlug
              difficulty
              topicTags {
                name
              }
              content
            }
          }
        `,
        variables: { titleSlug: slug },
      }),
    });

    const json = await response.json();
    const q = json.data?.question;

    if (!q) return null;

    // Extract image URLs from HTML content
    const imageUrls = extractImageUrls(q.content || "");

    return {
      questionId: parseInt(q.questionId, 10),
      slug: q.titleSlug,
      title: q.title,
      difficulty: q.difficulty as "Easy" | "Medium" | "Hard",
      topics: q.topicTags?.map((t: { name: string }) => t.name) || [],
      description: q.content || "",
      imageUrls,
      url: `https://leetcode.com/problems/${q.titleSlug}/`,
    };
  } catch (error) {
    console.error("[LeetCode Tracker] Failed to fetch question data:", error);
    return null;
  }
}

/**
 * Extract all image URLs from HTML content
 */
function extractImageUrls(html: string): string[] {
  const urls: string[] = [];
  const imgRegex = /<img[^>]+src="([^"]+)"/g;
  let match;
  while ((match = imgRegex.exec(html)) !== null) {
    urls.push(match[1]);
  }
  return urls;
}
