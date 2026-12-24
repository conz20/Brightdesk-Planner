"use strict";

// Turns the rows of an Excel template into a plan: buckets, and tasks with start and due dates, an owner,
// a priority, labels and notes where the template has them. Anything else in a row is kept in the notes.

const MOST_TASKS = 2000;
const MOST_BUCKETS = 50;
const MOST_TITLE_LINES = 3;
const NAMES = {
  title:
    /^(task|tasks|task name|title|name|item|activity|action|deliverable|what)$/i,
  bucket: /^(bucket|phase|stage|group|category|workstream|section|column)$/i,
  startDate: /^(start|start date|begin|begins|from)$/i,
  dueDate: /^(due|due date|end|end date|finish|deadline|by|to|date)$/i,
  assignedTo: /^(owner|assigned|assigned to|who|person|responsible)$/i,
  priority: /^(priority)$/i,
  labels: /^(labels?|tags?)$/i,
  description: /^(notes?|details?|description|comments?)$/i,
};

const words = (value) => {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (value && typeof value === "object")
    return String(
      value.result ??
        value.text ??
        (Array.isArray(value.richText)
          ? value.richText.map((part) => part.text).join("")
          : ""),
    );
  return String(value ?? "").trim();
};
const filled = (row) =>
  Array.isArray(row) ? row.filter((cell) => words(cell)).length : 0;

function dateOf(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime()))
    return value.toISOString().slice(0, 10);
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(words(value));
  if (!iso) return "";
  const text = `${iso[1]}-${iso[2]}-${iso[3]}`;
  const date = new Date(`${text}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === text
    ? text
    : "";
}
const priorityOf = (value) => {
  const text = words(value).toLowerCase();
  if (/^(high|urgent|important|1)$/.test(text)) return "high";
  if (/^(low|3)$/.test(text)) return "low";
  return "normal";
};

function planFromRows(input) {
  const rows = (Array.isArray(input) ? input : []).map((row) =>
    Array.isArray(row) ? row : [],
  );
  const notes = new Set();
  let start = 0;
  while (start < rows.length - 1 && filled(rows[start]) === 0) start += 1;
  // A title line above the column names is left out.
  for (
    let line = 0;
    line < MOST_TITLE_LINES && filled(rows[start]) <= 1;
    line += 1
  ) {
    let next = start + 1;
    while (next < rows.length && filled(rows[next]) === 0) next += 1;
    if (next >= rows.length || filled(rows[next]) < 2) break;
    start = next;
  }
  const head = rows[start] || [];
  const roles = head.map(
    (cell) =>
      Object.keys(NAMES).find((role) => NAMES[role].test(words(cell))) || null,
  );
  // A column may only be used once; a second "Date" column stays in the notes.
  roles.forEach((role, place) => {
    if (role && roles.indexOf(role) !== place) roles[place] = null;
  });
  const hasNames = roles.includes("title") || roles.filter(Boolean).length >= 2;
  if (!hasNames) roles.splice(0, roles.length, "title");
  if (hasNames && !roles.includes("title"))
    roles[roles.findIndex((role) => !role)] = "title";
  const at = (role) => roles.indexOf(role);
  const buckets = [];
  const bucketOf = (name) => {
    const wanted = (name || "To do").slice(0, 80);
    let found = buckets.find(
      (bucket) => bucket.name.toLowerCase() === wanted.toLowerCase(),
    );
    if (!found && buckets.length >= MOST_BUCKETS) {
      notes.add("too-many-buckets");
      found = buckets[0];
    }
    if (!found) {
      found = {
        id: `bucket-${buckets.length + 1}`,
        name: wanted,
        order: buckets.length,
      };
      buckets.push(found);
    }
    return found.id;
  };
  const tasks = [];
  for (const row of rows.slice(hasNames ? start + 1 : start)) {
    const title = words(row[at("title")]).slice(0, 240);
    if (!title) continue;
    let startDate = at("startDate") >= 0 ? dateOf(row[at("startDate")]) : "";
    const dueDate = at("dueDate") >= 0 ? dateOf(row[at("dueDate")]) : "";
    for (const role of ["startDate", "dueDate"])
      if (at(role) >= 0 && words(row[at(role)]) && !dateOf(row[at(role)]))
        notes.add("dates");
    if (startDate && dueDate && startDate > dueDate) {
      startDate = "";
      notes.add("order");
    }
    const more = row
      .map((cell, place) =>
        place !== at("title") && !roles[place] && words(cell)
          ? `${hasNames ? `${words(head[place]) || `Column ${place + 1}`}: ` : ""}${words(cell)}`
          : "",
      )
      .filter(Boolean);
    tasks.push({
      id: `task-${tasks.length + 1}`,
      title,
      bucketId: bucketOf(at("bucket") >= 0 ? words(row[at("bucket")]) : ""),
      priority:
        at("priority") >= 0 ? priorityOf(row[at("priority")]) : "normal",
      progress: "not-started",
      startDate,
      dueDate,
      assignedTo:
        at("assignedTo") >= 0 ? words(row[at("assignedTo")]).slice(0, 120) : "",
      labels:
        at("labels") >= 0
          ? [
              ...new Set(
                words(row[at("labels")])
                  .split(/[,;]/)
                  .map((label) => label.trim())
                  .filter(Boolean),
              ),
            ].slice(0, 20)
          : [],
      description: [
        at("description") >= 0 ? words(row[at("description")]) : "",
        ...more,
      ]
        .filter(Boolean)
        .join("\n")
        .slice(0, 10000),
    });
  }
  if (!buckets.length) bucketOf("");
  if (tasks.length > MOST_TASKS) notes.add("too-many");
  if (!tasks.length) notes.add("empty");
  if (tasks.some((task) => task.startDate || task.dueDate)) notes.add("moved");
  return {
    source: { buckets, tasks: tasks.slice(0, MOST_TASKS) },
    warnings: [...notes].map((code) => NOTE_WORDS[code]),
  };
}

const NOTE_WORDS = {
  moved:
    "Dates move so the plan starts on the day you make it, as with Planner’s own templates. You can change them afterwards.",
  dates:
    "Some dates could not be read, so those tasks have no date there. You can add them yourself.",
  order: "A task started after it was due, so its start date was left out.",
  "too-many-buckets":
    "The template had more than 50 buckets, so the rest of its tasks were put in the first bucket.",
  "too-many":
    "The template had more than 2000 tasks, so only the first 2000 were kept.",
  empty: "No tasks were found in this file, so the plan starts empty.",
};

const escape = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ],
  );

// The preview shows the board Planner will make: one column for each bucket.
function previewHtml(source) {
  const columns = source.buckets
    .slice(0, 6)
    .map((bucket) => {
      const cards = source.tasks
        .filter((task) => task.bucketId === bucket.id)
        .slice(0, 12)
        .map(
          (task) =>
            `<div style="background:#fff;border:1px solid #ddd;border-radius:6px;padding:6px 8px;margin:6px 0">${escape(task.title)}${task.dueDate ? `<div style="color:#666;font-size:12px">due ${escape(task.dueDate)}</div>` : ""}</div>`,
        )
        .join("");
      return `<div style="flex:1;min-width:0;background:#f2f2f2;border-radius:8px;padding:8px"><b>${escape(bucket.name)}</b>${cards}</div>`;
    })
    .join("");
  return `<div style="display:flex;gap:10px;font-family:sans-serif;padding:16px">${columns}</div>`;
}

// Reads the first sheet of the kept copy. A formula gives the value it last showed, never the formula itself.
async function rowsOfWorkbook(file) {
  const ExcelJS = require("exceljs");
  const book = new ExcelJS.Workbook();
  await book.xlsx.readFile(file);
  const sheet = book.worksheets[0];
  const rows = [];
  sheet?.eachRow({ includeEmpty: true }, (row, number) => {
    rows[number - 1] = [];
    row.eachCell({ includeEmpty: true }, (cell, column) => {
      const value = cell.value;
      rows[number - 1][column - 1] =
        value && typeof value === "object" && "formula" in value
          ? (value.result ?? "")
          : (value ?? "");
    });
  });
  return Array.from(rows, (row) => row || []);
}

async function openTemplate(file) {
  return { kind: "planner-plan", ...planFromRows(await rowsOfWorkbook(file)) };
}

async function previewTemplate(file) {
  const made = await openTemplate(file);
  return { html: previewHtml(made.source), importWarnings: made.warnings };
}

module.exports = { planFromRows, previewHtml, openTemplate, previewTemplate };
