// "Se også" på værktøjssiderne: krydslinks mellem DevKit-værktøjerne og fra relevante Web & Biz-værktøjer (besked 025).
// Kun færdige værktøjer vises (ToolPage filtrerer).
export const RELATED: Record<string, string[]> = {
  json: ['jwt', 'base64'],
  base64: ['jwt', 'hash', 'json'],
  jwt: ['base64', 'json', 'unix-time'],
  hash: ['base64', 'uuid'],
  uuid: ['unix-time', 'hash'],
  'unix-time': ['jwt', 'uuid'],
  // Web & Biz → DevKit
  favicon: ['base64'],
  csv: ['json'],
};
