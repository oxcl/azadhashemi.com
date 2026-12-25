# Writing a post

Add a `.md` file to this folder on the `main` branch. The site rebuilds by itself and the post is online about a minute later.
The file name becomes the address: `my-first-post.md` is `azadhashemi.com/blog/my-first-post`.

```
---
title: My first post
date: 2026-12-25
description: One or two sentences for the list and for shared links.
---

The text, in normal markdown.
```

- `title`, `date` and `description` are optional. Without them: the first `# Heading`, a date at the start of the file name (`2026-12-25-my-first-post.md`), the first paragraph.
- `subtitle` is optional too: it stands under the title, and in the list when there is no description.
- `draft: true` at the top keeps a post offline.
- Pictures go in `images/`, then `![what it shows](images/photo.jpg)`.
- Code blocks with a language (three backticks, then `js`) get colours.
