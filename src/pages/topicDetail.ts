import { findTopic } from "../content";
import { getRelatedTopics } from "../content/relatedTopics";
import type { ComparisonTable, ContentSection, SelfTestQuestion, WorkedExample } from "../content/types";
import { el } from "../lib/dom";
import { breadcrumb } from "../lib/breadcrumb";
import { markVisited, saveLastOpened } from "../lib/progress";
import { renderInlineText } from "../lib/inlineCode";
import { createGlossaryRenderer } from "../lib/glossary";
import { routeToPath } from "../lib/router";

const SHOW_ANIMATIONS = false;
type RenderText = (target: HTMLElement, text: string) => void;

function sectionHeading(title: string, id: string): HTMLHeadingElement {
  const heading = el("h2", { className: "section-heading lesson-section-heading", attrs: { id } });
  heading.appendChild(document.createTextNode(title));
  heading.appendChild(el("a", {
    className: "section-permalink",
    attrs: { href: `#${id}`, "aria-label": `Link to ${title}`, title: `Link to ${title}` },
  }));
  return heading;
}

function sectionIds(sections: ContentSection[]): string[] {
  const used = new Set<string>();
  return sections.map((section) => {
    const slug = section.heading.toLowerCase().normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";
    const base = `section-${slug}`;
    let id = base;
    let suffix = 2;
    while (used.has(id)) id = `${base}-${suffix++}`;
    used.add(id);
    return id;
  });
}

function renderTable(table: ComparisonTable, renderText: RenderText): HTMLElement {
  const wrap = el("div", { className: "table-wrap" });
  if (table.caption) wrap.appendChild(el("p", { className: "table-caption", text: table.caption }));
  const tableEl = el("table", { className: "comparison-table" });
  const thead = el("thead");
  const headRow = el("tr");
  for (const h of table.headers) headRow.appendChild(el("th", { text: h }));
  thead.appendChild(headRow);
  tableEl.appendChild(thead);
  const tbody = el("tbody");
  for (const row of table.rows) {
    const tr = el("tr");
    for (const cell of row) {
      const td = el("td");
      renderText(td, cell);
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  tableEl.appendChild(tbody);
  wrap.appendChild(tableEl);
  return wrap;
}

function renderSection(section: ContentSection, id: string, renderText: RenderText): HTMLElement {
  const wrap = el("section", { className: "content-section" });
  wrap.appendChild(sectionHeading(section.heading, id));
  for (const p of section.paragraphs) {
    const para = el("p", { className: "section-paragraph" });
    renderText(para, p);
    wrap.appendChild(para);
  }
  if (section.table) wrap.appendChild(renderTable(section.table, renderText));
  if (section.diagram) {
    const figure = el("figure", { className: "lesson-diagram" });
    figure.appendChild(el("img", {
      className: "lesson-diagram-image",
      attrs: {
        src: `${import.meta.env.BASE_URL}${section.diagram.src.replace(/^\/+/, "")}`,
        alt: section.diagram.alt,
      },
    }));
    if (section.diagram.caption) {
      const caption = el("figcaption", { className: "lesson-diagram-caption" });
      renderText(caption, section.diagram.caption);
      figure.appendChild(caption);
    }
    wrap.appendChild(figure);
  }
  if (section.warning) {
    const warn = el("div", { className: "callout callout-warning" });
    warn.appendChild(el("span", { className: "callout-label", text: "Cost / gotcha" }));
    const warnText = el("p");
    renderText(warnText, section.warning);
    warn.appendChild(warnText);
    wrap.appendChild(warn);
  }
  return wrap;
}

function renderSelfTestItem(q: SelfTestQuestion, index: number, renderText: RenderText): HTMLElement {
  const item = el("div", { className: "self-test-item" });
  const question = el("p", { className: "self-test-question" });
  renderText(question, `${index + 1}. ${q.question}`);
  item.appendChild(question);
  if (q.answer) {
    const details = el("details", { className: "self-test-answer" });
    const summary = el("summary", { text: "Reveal answer" });
    details.appendChild(summary);
    const answer = el("p");
    renderText(answer, q.answer);
    details.appendChild(answer);
    item.appendChild(details);
  }
  return item;
}

function renderExample(example: WorkedExample, renderText: RenderText): HTMLElement {
  const section = el("section", {
    className: "worked-example",
    attrs: { "aria-labelledby": "worked-example-heading" },
  });
  section.appendChild(sectionHeading("Worked example", "worked-example-heading"));
  section.appendChild(el("h3", { className: "worked-example-title", text: example.title }));
  const description = el("p", { className: "worked-example-description" });
  renderText(description, example.description);
  section.appendChild(description);
  if (example.table) section.appendChild(renderTable(example.table, renderText));
  if (example.steps) {
    const flow = el("ol", { className: "example-flow", attrs: { role: "list" } });
    for (const step of example.steps) {
      const item = el("li");
      item.appendChild(el("strong", { text: step.label }));
      const detail = el("p");
      renderText(detail, step.detail);
      item.appendChild(detail);
      flow.appendChild(item);
    }
    section.appendChild(flow);
  }
  const takeaway = el("p", { className: "worked-example-takeaway" });
  takeaway.appendChild(el("strong", { text: "What to notice: " }));
  renderText(takeaway, example.takeaway);
  section.appendChild(takeaway);
  return section;
}

export function renderTopicDetail(courseId: string, topicId: string): HTMLElement {
  const found = findTopic(courseId, topicId);
  const root = el("article", {
    className: "page page-topic-detail",
    attrs: { itemscope: "", itemtype: "https://schema.org/Article" },
  });

  if (!found) {
    root.appendChild(el("p", { text: "Topic not found." }));
    return root;
  }

  const { course, topic } = found;
  const renderDefinitions = createGlossaryRenderer(topic.glossary);
  const renderText: RenderText = (target, text) => renderInlineText(target, text, renderDefinitions);
  try {
    markVisited(course.id, topic.id);
  } catch (error) {
    console.error("Unable to save reading progress.", error);
  }
  try {
    saveLastOpened(course.id, topic.id);
  } catch (error) {
    console.error("Unable to save the last opened lesson.", error);
  }

  root.appendChild(breadcrumb([
    { label: "Home", route: { name: "home" } },
    { label: course.title, route: { name: "topic-list", courseId: course.id } },
    { label: topic.title, route: { name: "topic-detail", courseId: course.id, topicId: topic.id } },
  ]));

  root.appendChild(el("h1", {
    className: "page-title",
    text: topic.title,
    attrs: { itemprop: "headline" },
  }));
  root.appendChild(el("p", {
    className: "page-subtitle",
    text: topic.shortDescription,
    attrs: { itemprop: "description" },
  }));
  const attribution = el("p", {
    className: "topic-attribution",
    attrs: { itemprop: "author", itemscope: "", itemtype: "https://schema.org/Person" },
  });
  attribution.appendChild(document.createTextNode("By "));
  attribution.appendChild(el("a", {
    text: "Tarun Rajnish",
    attrs: { href: routeToPath({ name: "about" }), itemprop: "url" },
  }));
  attribution.appendChild(el("meta", { attrs: { itemprop: "name", content: "Tarun Rajnish" } }));
  if (topic.lastReviewed) {
    attribution.appendChild(document.createTextNode(" · Reviewed "));
    attribution.appendChild(el("time", {
      text: topic.lastReviewed,
      attrs: { itemprop: "dateModified", datetime: topic.lastReviewed },
    }));
  } else {
    attribution.appendChild(document.createTextNode(" · Review date not recorded"));
  }
  root.appendChild(attribution);

  const ids = sectionIds(topic.sections);
  if (topic.sections.length >= 4) {
    const contents = el("nav", { className: "lesson-contents", attrs: { "aria-label": "Lesson contents" } });
    contents.appendChild(el("p", { className: "lesson-contents-title", text: "In this lesson" }));
    const list = el("ul", { className: "lesson-contents-list" });
    const entries = topic.sections.map((section, index) => ({ title: section.heading, id: ids[index] }));
    if (topic.videos?.length) entries.push({ title: "Video", id: "lesson-video-heading" });
    if (topic.example) entries.push({ title: "Worked example", id: "worked-example-heading" });
    if (topic.selfTest.length) entries.push({ title: "Practice / self-test", id: "lesson-self-test-heading" });
    entries.push({ title: "Related topics", id: "lesson-related-topics-heading" });
    for (const entry of entries) {
      list.appendChild(el("li", {}, [el("a", { text: entry.title, attrs: { href: `#${entry.id}` } })]));
    }
    contents.appendChild(list);
    root.appendChild(contents);
  }

  if (SHOW_ANIMATIONS && topic.animation) {
    const figure = el("figure", { className: "animation-figure" });
    const img = el("img", {
      className: "animation-svg",
      attrs: { src: `${import.meta.env.BASE_URL}${topic.animation.replace(/^\/+/, "")}`, alt: `${topic.title} animation` },
    });
    figure.appendChild(img);
    if (topic.animationCaption) {
      figure.appendChild(el("figcaption", { className: "animation-caption", text: topic.animationCaption }));
    }
    root.appendChild(figure);
  }

  const contentWrap = el("div", {
    className: "content-wrap",
    attrs: { itemprop: "articleBody" },
  });
  topic.sections.forEach((section, index) => contentWrap.appendChild(renderSection(section, ids[index], renderText)));
  root.appendChild(contentWrap);

  if (topic.videos && topic.videos.length > 0) {
    const videoSection = el("section", { className: "content-section videos-section" });
    videoSection.appendChild(sectionHeading("Video", "lesson-video-heading"));
    const list = el("ul", { className: "video-list" });
    for (const v of topic.videos) {
      const li = el("li");
      const link = el("a", { text: v.title, attrs: { href: v.url, target: "_blank", rel: "noopener noreferrer" } });
      li.appendChild(link);
      list.appendChild(li);
    }
    videoSection.appendChild(list);
    root.appendChild(videoSection);
  }

  if (topic.example) root.appendChild(renderExample(topic.example, renderText));

  if (topic.selfTest.length > 0) {
    const testSection = el("section", { className: "content-section self-test-section" });
    testSection.appendChild(sectionHeading("Practice / self-test", "lesson-self-test-heading"));
    const list = el("div", { className: "self-test-list" });
    topic.selfTest.forEach((q, i) => list.appendChild(renderSelfTestItem(q, i, renderText)));
    testSection.appendChild(list);
    root.appendChild(testSection);
  }

  const related = el("section", { className: "related-topics", attrs: { "aria-labelledby": "lesson-related-topics-heading" } });
  related.appendChild(sectionHeading("Related topics", "lesson-related-topics-heading"));
  const relatedList = el("ul", { className: "related-topics-list" });
  for (const lesson of getRelatedTopics(topic.id)) {
    const link = el("a", {
      attrs: { href: routeToPath({ name: "topic-detail", courseId: lesson.course.id, topicId: lesson.topic.id }) },
    });
    link.appendChild(el("span", { className: "related-topic-title", text: lesson.topic.title }));
    link.appendChild(el("span", { className: "related-topic-course", text: lesson.course.title }));
    relatedList.appendChild(el("li", {}, [link]));
  }
  related.appendChild(relatedList);
  root.appendChild(related);

  const topicIndex = course.topics.indexOf(topic);
  const navigation = el("nav", {
    className: "topic-navigation",
    attrs: { "aria-label": "Topic navigation" },
  });
  for (const [direction, label, neighbor] of [
    ["prev", "Previous", course.topics[topicIndex - 1]],
    ["next", "Next", course.topics[topicIndex + 1]],
  ] as const) {
    if (!neighbor) continue;
    navigation.appendChild(el("a", {
      className: `topic-navigation-link topic-navigation-link--${direction}`,
      text: `${label}: ${neighbor.title}`,
      attrs: {
        href: routeToPath({ name: "topic-detail", courseId: course.id, topicId: neighbor.id }),
        rel: direction,
        "aria-label": `${label} topic: ${neighbor.title}`,
      },
    }));
  }
  if (navigation.childElementCount > 0) root.appendChild(navigation);

  return root;
}
