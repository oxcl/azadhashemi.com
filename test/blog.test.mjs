import test from "node:test";
import assert from "node:assert/strict";
import { parsePost } from "../scripts/blog.mjs";

test("a post with everything at the top", () => {
  const p = parsePost("My First_Post.md", '---\r\ntitle: "Cats: a <study>"\r\ndate: 2026-01-02\r\ndescription: Short.\r\n---\r\n# Cats: a study\r\n\r\nHello **you**.\r\n\r\n## Part\r\n\r\n## Part\r\n\r\n```js\r\nconst a = "<b>";\r\n```\r\n\r\n![A cat](images/cat.jpg)\r\n');
  assert.deepEqual([p.slug, p.date, p.title, p.description, p.draft, p.minutes], ["my-first-post", "2026-01-02", "Cats: a <study>", "Short.", false, 1]);
  assert.doesNotMatch(p.html, /<h1/);
  assert.match(p.html, /<h2 id="part">Part<\/h2>\s*<h2 id="part-2">/);
  assert.match(p.html, /&lt;b&gt;/);
  assert.match(p.html, /src="\/blog\/images\/cat.jpg" alt="A cat"/);
});
test("a post that is only text", () => {
  const p = parsePost("2026-03-04-plain.md", "# It's *here*\n\nFirst paragraph & more.\n\nSecond.");
  assert.deepEqual([p.slug, p.date, p.title, p.description], ["plain", "2026-03-04", "It's here", "First paragraph & more."]);
  const q = parsePost("note.md", "just words");
  assert.deepEqual([q.slug, q.date, q.title, q.description], ["note", "", "note", "just words"]);
  assert.match(parsePost("x.md", "### A\n\n#### B").html, /<h2 id="a">A<\/h2>\s*<h3 id="b">/);
  assert.equal(parsePost("x.md", "---\nsubtitle: Sub\n---\nhi").description, "Sub");
  assert.equal(parsePost("x.md", "---\ndraft: true\ndate: soon\n---\nhi").draft, true);
  assert.equal(parsePost("x.md", "---\ndate: 2026-99-99\n---\nhi").date, "");
});
