import type { Course } from "../content/types";
import { canonicalCourseId, courseAliases, findTopic } from "../content";
import { estimatedReadingMinutes } from "./readingTime";

const STORAGE_KEY = "de-crash-course-progress";
const LAST_OPENED_KEY = "de-crash-course-last-opened";
export const PROGRESS_CHANGED_EVENT = "de-crash-course-progress-changed";

function notifyProgressChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new window.Event(PROGRESS_CHANGED_EVENT));
  }
}

function readVisited(): Set<string> {
  if (import.meta.env.SSR) return new Set();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function writeVisited(visited: Set<string>): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...visited]));
  notifyProgressChanged();
}

function key(courseId: string, topicId: string): string {
  return `${courseId}/${topicId}`;
}

function hasVisited(visited: Set<string>, courseId: string, topicId: string): boolean {
  const canonicalId = canonicalCourseId(courseId);
  return visited.has(key(canonicalId, topicId))
    || courseAliases.some(alias => alias.courseId === canonicalId
      && alias.topicIds.includes(topicId) && visited.has(key(alias.id, topicId)));
}

/** Marks a topic as read. Progress is stored locally in this browser only; there is no account or server-side sync. */
export function markVisited(courseId: string, topicId: string): void {
  if (import.meta.env.SSR) return;
  const visited = readVisited();
  visited.add(key(canonicalCourseId(courseId), topicId));
  writeVisited(visited);
}

export function saveLastOpened(courseId: string, topicId: string): void {
  if (import.meta.env.SSR) return;
  localStorage.setItem(LAST_OPENED_KEY, JSON.stringify({ courseId: canonicalCourseId(courseId), topicId }));
}

export function lastOpenedTopic(): ReturnType<typeof findTopic> {
  if (import.meta.env.SSR) return undefined;
  try {
    const raw = localStorage.getItem(LAST_OPENED_KEY);
    if (!raw) return undefined;
    const saved: unknown = JSON.parse(raw);
    if (!saved || typeof saved !== "object" || !("courseId" in saved) || !("topicId" in saved)
      || typeof saved.courseId !== "string" || typeof saved.topicId !== "string") return undefined;
    return findTopic(saved.courseId, saved.topicId);
  } catch (error) {
    console.error("Unable to read the last opened lesson.", error);
    return undefined;
  }
}

export function markCourseCompleted(course: Course): void {
  if (import.meta.env.SSR) return;
  const visited = readVisited();
  for (const topic of course.topics) {
    visited.add(key(canonicalCourseId(course.id), topic.id));
  }
  writeVisited(visited);
}

export function resetTopicProgress(courseId: string, topicId: string): void {
  if (import.meta.env.SSR) return;
  const visited = readVisited();
  const canonicalId = canonicalCourseId(courseId);
  visited.delete(key(canonicalId, topicId));
  for (const alias of courseAliases) {
    if (alias.courseId === canonicalId && alias.topicIds.includes(topicId)) {
      visited.delete(key(alias.id, topicId));
    }
  }
  writeVisited(visited);
  const last = lastOpenedTopic();
  if (last?.course.id === canonicalId && last.topic.id === topicId) {
    localStorage.removeItem(LAST_OPENED_KEY);
  }
}

export function isVisited(courseId: string, topicId: string): boolean {
  return hasVisited(readVisited(), courseId, topicId);
}

export interface CourseProgress {
  visited: number;
  total: number;
  remainingMinutes: number;
  totalMinutes: number;
}

export function courseProgress(course: Course): CourseProgress {
  return overallProgress([course]);
}

export function overallProgress(courses: Course[]): CourseProgress {
  const visited = readVisited();
  let count = 0;
  let total = 0;
  let remainingMinutes = 0;
  let totalMinutes = 0;
  for (const course of courses) {
    total += course.topics.length;
    for (const topic of course.topics) {
      const minutes = estimatedReadingMinutes(topic);
      totalMinutes += minutes;
      if (hasVisited(visited, course.id, topic.id)) count++;
      else remainingMinutes += minutes;
    }
  }
  return { visited: count, total, remainingMinutes, totalMinutes };
}

export function resetProgress(): void {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(LAST_OPENED_KEY);
  notifyProgressChanged();
}
