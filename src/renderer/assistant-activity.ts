import type { AssistantMessage } from "../shared";

export function assistantActivity(message: AssistantMessage, t: (key: string, vars?: Record<string, number>) => string): string {
  if (message.progress?.stage === "reading") return message.progress.filesRead > 0 ? t("Читает файлы проекта: {count}…", { count: message.progress.filesRead }) : t("Читает файлы проекта…");
  if (message.progress?.stage === "analyzing") return message.context?.repository === "connected" ? t("Изучает проект…") : t("Разбирает вопрос…");
  return message.kind === "summary" ? t("Составляет итоги…") : t("Готовит ответ…");
}
