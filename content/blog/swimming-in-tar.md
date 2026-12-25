---
title: Swimming in Tar
subtitle: A review of Out of the Tar Pit by Ben Moseley and Peter Marks
date: 2026-11-23
---

_The Mythical Man-Month_ is treated almost like gospel among programmers. Fred Brooks published it in 1975, and he opened it with a scene about a tar pit. Dinosaurs, mammoths and saber-toothed tigers wander into a pool of sticky asphalt and get stuck. Being big and strong doesn't save them. Every struggle pulls them deeper.

Large software projects, Brooks said, die the same way. No single problem kills them. It's the pile of small, sticky problems, all pulling down at once.

Thirty-one years later, Ben Moseley and Peter Marks answered him. They called their paper _Out of the Tar Pit_, and the title is a promise: here's the way out.

### Naming the Goo

The paper's diagnosis is simple: the goo is complexity, and most of it comes from state. On that, I'm with them all the way. Mutable state is the big enemy.

What I want to express in addition is how rarely anyone tells this to the people who need to hear it most.

Programmers learn OOP without really knowing why. Modern programmers especially (if that even means anything anymore). You start with the basics in C, Java or JavaScript, and it doesn't really matter which. All programming languages are fighting over semantics at this point anyway. You learn variables, loops and functions. Then you build something simple, maybe a game or a cute CLI program. Then you're handed the OOP toolbox: classes, objects, methods, static members. You learn how to use every tool in it. Nobody tells you what the tools were built to fight.

You get an `Animal` class, with `Dog` and `Cat` inheriting from it and sharing some data and a `speak()` method. The dog gets `bark()`, and the cat gets `meow()`. When I was introduced to the idea, I took OOP as a way to model reality in code rather than a way of managing "state."

But nobody explains that we started with one gigantic global state, where anything could touch anything, and that it fell apart once programs got big. Every paradigm since then has been, at least in part, an answer to that one disaster.

### Tars in Jars

So OOP is one attempt at climbing out. Objects fence the global state into small pieces, each one guarded by its own methods.

The paper's verdict on it is harsh, and I agree. Walls don't remove state. They hide it. A thousand well-encapsulated mutable objects are still a thousand mutable objects, and any rule that spans several of them belongs to none of them. You haven't drained the tar. You've just put it in jars.

Funny enough, the original vision of OOP, Alan Kay's Smalltalk, had a fundamentally different mentality from what we have today.

In modern projects, OOP fails miserably, and not only because of the jars. It's rarely alone anymore. But that mess deserves its own section.

### Big O for Brains

There's one line in the paper I really enjoyed: complexity doesn't grow in proportion to the code. It grows faster.

Every programmer learns this the hard way. A big project isn't ten small projects stacked together. It's a different animal. The amount of work grows, sure, but the effort of understanding it grows much faster. Maybe not exponentially, but definitely not linearly either.

So here's a fun thought. Treat complexity like Big O notation. Every system gets more complex as it grows, because it does more. That part is fine. The question is the curve. A messy system goes quadratic, or worse. An elegant one stays close to O(n).

### The State of the State

One thing the paper misses is the big picture. Modern software, especially at scale, isn't pure OOP or pure functional or pure logic programming. It's a messy combination of all of them.

Go through the stack from the bottom up and count the approaches to handling state. A SQL database. A Redis cache. A CDN. Some parts written in OOP, some parts functional. A reducer here, a state machine there. Design patterns with names like factory and singleton. Probably a messaging system somewhere too. Every one of them is its own idea about where state lives and who gets to change it.

That's already a bundle of messy technologies. Then we split the system into microservices, and now we have bundles of bundles. They need to talk, so we add queues and brokers like RabbitMQ. Now we're dealing with inconsistent state. Then synchronization. Then retries, and duplicates, and race conditions. It's all the same problem, state, just in different languages, different frameworks, different stacks.

That blend hurts a system more than any single technique ever could. OOP on its own is bad, and I agree with the paper on that. But if we had committed to it 100%, all the way from where the data originates (today, that's SQL) to where it gets displayed, one consistent object model end to end, it would still beat whatever we have today.

### Accidental vs. Essential

The center of the paper is a distinction borrowed from Brooks, who borrowed it from Aristotle: essential complexity versus accidental complexity. Essential complexity belongs to the problem itself. Accidental complexity is everything we pile on top.

To draw the line, they use a thought experiment. Imagine an infinitely fast machine running a perfect language. Whatever you'd still have to write is essential. Everything else is accidental.

I'll be bold about this: the split between essential and accidental is made up. What counts as which depends on who's looking, so these aren't objective categories anyway. And the idea underneath them is something programmers already say all the time: software should be as complex as it needs to be, and no more. The two words don't add much beyond that.

Yes, this is a fight over semantics.

There's one idea in this part I love without reservation. Whatever comes from the user has to stay. You can recompute everything else, but not the input. The input is the true state, and the whole machine should be built around it.

The paper just doesn't go all the way. It takes that input and immediately forces it into tables, and a table is already a view of reality, one shape chosen out of many. Keep the raw events instead, and you can derive any table you want later. Append-only event logs fit the paper's logic perfectly, but it never mentions them. That's a story for another article.

### To Test or Not to Test

The paper opens with a claim the rest of it leans on. There are two ways to understand a system: test it from the outside, or reason about it from the inside by reading the code. Testing has a hard limit, they say, because a passing test tells you nothing about the next input. So reasoning wins.

I disagree entirely. In the big systems we build today, where hundreds of people work on the same codebase, we already rely on testing for reliability. Anyone who has worked on a project like that knows the feeling: when you touch a system that big, you kind of have no idea what you're doing anyway!

And reasoning never ends. Ask an AI to write a hello world in Java. Then, in a fresh context, ask it to read the code and improve it according to clean code. Keep doing that a few times, and your simple hello world turns into a singleton-factory-based, DRY-certified, unit-tested, public-static-void-main-string-args-looking-ass codebase. So when they say "reason about the code," keep in mind that reasoning about code isn't objective truth.

The paper quietly assumes that informal reasoning is superior to testing. That made sense in 2006, when humans read code. It makes much less sense now. In the agentic era, more and more code is written by machines, and fewer people read it line by line. Informal reasoning is on the decline, and it's going to keep declining. The future belongs to unit tests, property-based testing and formal verification, which is just reasoning done by a machine instead of by a tired human.

The trick is to design for testing from the start. That's the whole point of unit tests: if something is hard to test, you probably wrote it wrong. If you care about performance, test performance. Build the system so it can be tested, and you stop depending on someone reading it carefully.

The case for testing from the outside fits in one line: if it walks like a duck and quacks like a duck, it's probably a duck.

### The Crisis That Never Came

The paper opens by pointing to the "software crisis," a term from the late 1960s, and says it's still with us. That was 2006.

It's now 2026. Since then we've built systems far bigger and far more complex than anything that existed back then, and they mostly work. Yes, software has been enshittified. Yes, Spotify can eat a couple of gigabytes of RAM. But we're still here, and life goes on. Sure, it's not ideal, but I'd hesitate to call it a crisis. In fact, I'd hesitate to call anything a crisis.

That doesn't mean the paper was wrong. If anything, it's more true today than it was then. So what gives?

My answer is that thinking from first principles has a price. Programmers and entrepreneurs love the idea of rethinking the machine and reforming how things were done. What they miss is how expensive it is. And the cost isn't just time or money. It's the risk of trying something new. Anyone starting a project will find it very hard not to pick SQL. Not because it manages state well, but because it's battle-tested and reliable. Dropping it means picking a slow, boring fight against tiny database bugs, and nobody wants that fight.

So companies pick SQL and Redis, not as a way out of the tar, but as a way to swim in it. Instead of climbing out, we just got very good at swimming.

AI might change that. I genuinely believe that, for once, it has shifted the dynamic enough to give us a real shot at a solution, or at least at something better than what we have today. If AI can solve the Riemann hypothesis, maybe it can come up with something better here too.
