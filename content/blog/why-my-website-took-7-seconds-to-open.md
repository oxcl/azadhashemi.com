---
title: Why my website took 7 seconds to open
date: 2026-12-25
description: It is a page of text and images. On a slow phone connection it took almost eight seconds to open. Here is where the time went and what fixed it.
---

My portfolio is text and images. There is some JavaScript for the animations, but nothing heavy. So when a test on a simulated slow 4G connection said **7.7 seconds** before the page opened, I didn't believe it.

I asked for a breakdown, and it turned out to be simple.

## Where the time went

The page has a loading screen. It waits until the first screen and the scene right below it are ready, because scrolling into half-loaded pictures looks terrible, even on a fast connection.

That scene is a police evidence board. Every newspaper clipping, evidence bag and strip of tape is its own picture. Together with the first screen, that made 34 pictures before anyone saw anything.

A slow 4G connection in this test moves about 200 KB per second. The pictures for the evidence board alone were around 930 KB. You can do the math.

## What fixed it

**Smaller pictures for phones.** The files were made for big screens, and phones got the same ones. Now phones get their own versions, sized for a phone and saved as AVIF:

```html
<picture>
  <!-- phones that understand AVIF get the small file -->
  <source media="(max-width: 760px)" type="image/avif" srcset="photo-small.avif">
  <img src="photo.webp" alt="">
</picture>
```

**Loading things together.** The evidence board used to wait until the first screen had finished. Now both download at the same time:

```js
await Promise.all([firstScreen(), evidenceBoard()]);
openThePage();
```

## The result

| | Before | After |
| --- | --- | --- |
| Slow 4G, time to open | 7.7 s | 3.9 s |
| Evidence board pictures | 930 KB | 250 KB |

I compared the old and new versions side by side and couldn't tell them apart.

It still isn't the two seconds I wanted. Connecting takes about one second on that network, and the remaining 600 KB takes about three more. Getting lower would mean fewer pictures or uglier ones, and I like the pictures.

## What I would do first next time

1. Look at what is actually being downloaded before touching any code.
2. Check the size of every picture *on a phone*, not on a laptop.
3. Ask what the page is waiting for, and whether it can wait for two things at once.

> The page was never complicated. It was just heavy.
