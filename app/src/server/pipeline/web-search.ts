const SEARCH_TIMEOUT = 5000;

export interface SearchResult {
  title: string;
  snippet: string;
  url: string;
}

export async function webSearch(query: string): Promise<SearchResult[]> {
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SEARCH_TIMEOUT);

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) return [];

    const data = await res.json() as any;
    const results: SearchResult[] = [];

    // Abstract/Basic info
    if (data.AbstractText) {
      results.push({ title: data.Headline || '摘要', snippet: data.AbstractText, url: data.AbstractURL || '' });
    }

    // Related topics
    if (data.RelatedTopics) {
      for (const topic of data.RelatedTopics.slice(0, 5)) {
        if (topic.Text) {
          results.push({ title: topic.Text?.split(' - ')[0] || topic.FirstURL || '', snippet: topic.Text, url: topic.FirstURL || '' });
        }
        if (topic.Topics) {
          for (const sub of topic.Topics.slice(0, 3)) {
            if (sub.Text) results.push({ title: sub.Text?.split(' - ')[0] || '', snippet: sub.Text, url: sub.FirstURL || '' });
          }
        }
      }
    }

    return results;
  } catch {
    return [];
  }
}

export async function buildWebSearchContext(userMessage: string): Promise<string> {
  if (!userMessage || userMessage.length < 5) return '';

  const results = await webSearch(userMessage);
  if (results.length === 0) return '';

  const lines = results.map((r, i) =>
    `[${i + 1}] ${r.title}\n    ${r.snippet.slice(0, 500)}\n    ${r.url}`
  );

  return `以下是从互联网搜索到的相关信息，可作为参考：\n\n${lines.join('\n\n')}`;
}
