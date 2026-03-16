/** All media lives in public/. DB stores only paths. Use this when no image path is set. */
export const DEFAULT_EVENT_IMAGE = '/images/events/placeholder.svg';

export function getEventImage(path: string | null | undefined): string {
  return path && path.trim() ? path : DEFAULT_EVENT_IMAGE;
}
