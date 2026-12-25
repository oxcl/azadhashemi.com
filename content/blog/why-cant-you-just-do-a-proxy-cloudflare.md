---
title: Why Can't You Just Do a Proxy, Cloudflare?
subtitle: On the topic of Cloudflare Workers, a missing option, and how I ended up with my own HTTP client
date: 2026-12-25
---

I really like Cloudflare Workers. It might be the only platform where deploying something feels as natural as writing it. You write a function, you push it, and it's running everywhere. Agents love it too, btw. There's no server to set up and no cluster to babysit, so there's very little for them to get wrong.

So when I start a new project, it usually starts there. And for one of those projects, I needed a proxy.

That should have been a five minute job.

## The Missing Option

In most places, using a proxy is one line of config. In Workers, there is no line. If you pass a `proxy` option to `fetch()`, it doesn't even complain. It ignores you and sends the request directly, which is kind of the worst thing it could do.

Maybe that's because this is something they'd rather sell to enterprise customers. I don't know, I'm guessing. Either way, there was nothing there for me.

But Workers do give you raw TCP sockets. So I thought, fine, I'll talk to the proxy myself. And it worked! For plain HTTP, that is, which almost nobody uses anymore.

For HTTPS, you need TLS, and Cloudflare has its own implementation that you can switch on for a socket. Except it has to be a fresh one. Once I had used the socket to talk to the proxy, turning on TLS gave me nothing. No data, no error, just silence.

So I couldn't use their `fetch()`, and I couldn't use their TLS either. If I wanted a proxy, I had to bring everything myself.

## Who Do You Trust?

I've used HTTPS every day of my life without really thinking about what it does. Turns out, you have to think about it when you're the one shipping it.

I always thought of TLS as the encryption part. But encryption is only half of it. The other half is knowing who you're encrypting _for_. It's no use having a perfectly secure conversation with the wrong person.

So the server shows you a certificate, signed by someone, whose own certificate is signed by someone else, and you follow that chain up until you reach a name you already trust. And why do you trust that one? Because it's on a list. That's it. Every secure connection you make ends at a list of names that somebody decided to trust for you.

Normally that list comes with your browser or your operating system. Inside a Worker, with my own TLS, there was no list. I had to bring that too. I went with Mozilla's, because if I'm going to outsource my trust, it might as well be to them.

I didn't write the TLS itself, to be clear. I'm not insane. That part is rustls, a well-known Rust library, compiled to WebAssembly.

## It's Just a Redirect

With TLS working, I needed something to speak HTTP over it. How hard can that be? You send some text, you get some text back.

Then I met redirects.

A redirect sounds like the simplest thing in the world: "it's not here, go there". But go there _how_? If you sent a `POST`, do you send it again, or does it become a `GET`? Depends on the number. A 303 turns it into a `GET`. A 307 doesn't. A 301 is supposed to keep it, but browsers got it wrong for so long that the mistake became the standard.

And what do you bring with you? If you were logged in on one site and it redirects you to another, you don't want to hand your password to a stranger. So the `Authorization` header gets dropped. Makes sense.

What about cookies, then? In a browser, there's a cookie jar that knows which cookie belongs to which site. A Worker has no jar. A cookie is just another header that you set yourself. So when Cloudflare's `fetch()` follows a redirect to a completely different site, it drops your `Authorization` header and sends your `Cookie` header right along.

I didn't expect that one. But if the goal is to behave like `fetch()`, you copy the odd parts too.

This is what an HTTP client really is. The sending and receiving is the easy bit. The rest is thirty years of small decisions that somebody else already made for you.

## I Didn't Write It

Here's the part where I confess: Claude wrote basically all of it.

I didn't sit there reviewing every line of Rust. What I cared about was the testing, because if I'm not writing the code, I need some other reason to believe it works.

So I pushed it away from mocks. A fake proxy only proves that your code agrees with itself. I had it spin up Docker containers with real proxy software, the kind that people run in production, and test against those.

Then I had it build a harness that sends the same request through Cloudflare's `fetch()` and through ours, and compares the two. That turned out to be the best decision of the whole project. "Write a good HTTP client" is a vague thing to ask for. "Behave like this one" is something you can check, about two thousand times.

And then I told it to stop trusting the dev environment. When you work this low, local and production are not the same thing, and I kept running into the difference. So I had it deploy to real Cloudflare and test there, through a real proxy.

It paid off. There was a bug where a request would pick up a dead connection left over by an earlier one. Every local test was green. Even in production, the requests succeeded, because most of them were quietly retried. The only sign was a warning in the production logs. We would never have gone looking for it.

It turned out to do a fine job.

## Worth It?

The result is called tunfetch. You use it like `fetch()`, except that the `proxy` option does something. It costs more CPU than the native one, because it's doing TLS in WebAssembly, so if you don't need a proxy, don't use it.

But the thing I keep thinking about is how unreasonable this project is. All I wanted was one option. The answer was a TLS stack, a list of who to trust, and an HTTP client with opinions about redirects. A few years ago I would have rented a small server somewhere and forgotten about it.

I'm glad I didn't. I got my proxy, I got to stay on the platform I like, and I finally know what that little lock in the address bar is doing.

It's [on GitHub](https://github.com/oxcl/tunfetch), if you're missing the same option.
