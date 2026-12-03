export interface KnowledgeTopic {
  id: string;
  title: string;
  keywords: string[];
  paths: string[];
  body: string;
}

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export const selectTopics = (
  topics: KnowledgeTopic[],
  recentUserText: string,
  path: string | null,
  limit = 3,
): KnowledgeTopic[] => {
  const plain = normalize(recentUserText);
  const currentPath = path ? path.split('#')[0] : '';

  const scored = topics
    .map((topic) => {
      let score = 0;
      for (const keyword of topic.keywords) {
        const key = normalize(keyword);
        if (key && plain.includes(key)) score += key.includes(' ') ? 4 : 3;
      }
      return { topic, score };
    })
    .filter((item) => item.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.topic);

  if (scored.length > 0) return scored;
  if (!currentPath) return [];

  return topics
    .map((topic) => {
      const matches = topic.paths.filter((fragment) => currentPath.includes(fragment));
      const specificity = matches.reduce((max, fragment) => Math.max(max, fragment.length), 0);
      return { topic, specificity };
    })
    .filter((item) => item.specificity > 0)
    .sort((a, b) => b.specificity - a.specificity)
    .slice(0, 2)
    .map((item) => item.topic);
};