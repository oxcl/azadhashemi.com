---
title: The Box That Thinks
subtitle: On the topic of computation, and why it's all lambda calculus anyway
date: 2026-11-22
---

In the nineteenth century, a civil war was breaking out in Britain. Humans were fighting a slow and brutal war against a new species: the Machines. Human muscle was replaced by iron, and human blood by steam. Industrialization was spreading fast, and there seemed to be no going back. The past was gone, and the future was uncertain.

A grim picture for many, but for one young, brilliant mind it was an era of excitement: Charles Babbage, the man we now call "the father of the computer."

Babbage was a polymath, a reformer at heart, and a deep believer in rational method and science. There is a story about him that fascinates me.

Babbage is sitting with his friend John Herschel, checking astronomical tables: numbers that ships rely on to sail across the ocean. The calculations were done by hand, by human computers, and the two of them are hunting for mistakes. Line by line they compare the numbers, redo calculations, fix errors. It's laborious, frustrating and boring. 

Finally Babbage snaps. Out of the frustration of a boring task comes possibly the most influential recorded outcry for automation: "I wish to God these calculations had been executed by steam." A feeling very familiar to programmers today.

Herschel replies: "It is quite possible."

## The Mechanical Mind

Babbage started working on an idea: why build a machine that does one calculation, when you could build one that does _any_ calculation? A machine you instruct, like a human. A machine that mechanically "thinks." James Watt had made the flesh obsolete; now Babbage wanted to do the same to the brain. He called it the Analytical Engine.

Babbage designed the machine on paper, but he never managed to build it. The Analytical Engine failed as a project, but it outlived its maker as an idea.

One of Babbage's friends was Ada Lovelace. Ada fell in love with the idea of the Analytical Engine, and she wrote a program for it to calculate the Bernoulli numbers. It is often called the first computer program.

Ada's father was one of Britain's greatest poets, Lord Byron. Her mother, a mathematician, feared Ada might inherit her father's "poetic madness," so she raised her on mathematics and logic. When Ada was working with the idea of the Analytical Engine, something ironically poetic sparked in her mind:

If you can represent concepts as symbols, you can compute beyond math. She famously wrote about doing this with musical notes, and how the Analytical Engine could manipulate them.

Babbage thought of a machine that could compute any math. But Lovelace extended it. She thought of a machine that could compute... possibly... any... thing?

But the idea went dormant. The Industrial Revolution came to an end, machines won the muscle, but the brain survived. Babbage's engine stayed on paper, Lovelace's dream stayed in her notes, and for almost a century thinking remained ours.

## The Separation of Church and State

Fast forward to the 1930s, when the old idea finds two new minds: Alonzo Church (a devout Christian, btw) and Alan Turing (a materialist atheist; ironic, no?).

Both were drawn in by a question the German mathematician David Hilbert had asked in 1928: is there a mechanical procedure that can decide whether any mathematical statement is true or false?

It sounds technical, but underneath it is a much bigger question: can mathematics become mechanics? Hilbert believed it could. "We must know. We will know," he said, and those words are now on his gravestone.

Church and Turing had two different approaches. Church was a mathematician, so he did what mathematicians do best: he invented an imaginary world. In his world there are only functions. No numbers, no true or false, no memory. Then, out of nothing but functions, he built everything else: numbers, logic, arithmetic. It turns out you can do a lot with just functions. He called it lambda calculus.

Turing, unaware of Church's work, looked at a human computer at work instead. He saw paper, a pencil and a human brain, and asked "what is the brain actually doing here, mechanically?" His answer was surprisingly small. The clerk reads a symbol, writes or erases one, moves along the paper, and changes his _state_ of mind. Turing replaced the brain with a short list of states and the paper with an endless tape. He called it an "automatic machine." It was Church who later gave it the name we use today: the Turing machine.

Turns out David Hilbert was wrong (oops...). Not all of math can become mechanics. But in proving that, Church and Turing found the part that can, and that part is what we now call "computation." So in the process of answering this question, we kind of "divorced" pure math from pure computation.

## Children of the Function, Children of the Machine

Now, both approaches solve the same problem. In fact, Turing himself proved they are interchangeable: anything one can compute, the other can too. But they represent two ways of thinking, two perspectives of approaching a problem, and they stand in sharp contrast. From each of them runs a long lineage, two family lines moving further and further apart, and if you look closely at every approach to programming today, you can still see the resemblance to their fathers.

For Turing's children, a program is a list of instructions. Do this, then this, then change that. There is a memory, and the program's job is to change it step by step, the way the clerk erased and rewrote his paper. Turing's line won the hardware. In 1945, John von Neumann turned Turing's idea into the design of a real computer, one that keeps its instructions and its data in the same memory, and that design became the shape of almost every computer built since.

Because von Neumann's design became the hardware, the software we built on top of it came to resemble the hardware. Assembly is essentially a way to make machine instructions human-readable, so it's still literally just instructions. Then, with the invention of the compiler, languages like Fortran and C brought their own abstractions and novel ideas into programming, but they still inherited the same instruction-based ethos.

But for Church's children the story is very different. From the lambda calculus perspective a program is an expression. There is no "then." There is only what something _is_: this function, applied to that value, gives this result. Nothing changes. Things just are. What von Neumann was to Turing, John McCarthy was to Church. In 1958 he took lambda calculus and created Lisp, and on top of it he introduced many of the ideas we now know as functional programming. ML followed in the 1970s, and Haskell in 1990. 

These languages remain foster children. However elegant and beautiful your code is, in the end a compiler has to awkwardly take it and translate it into instructions, to run on a machine built in Turing's image.

For decades the two families have eyed each other with suspicion. In 1977, John Backus, the creator of Fortran and about as Turing-side as anyone, accepted the Turing Award with a lecture titled "Can Programming Be Liberated from the von Neumann Style?" The father of Fortran was asking to be freed from his own family.

But as the children grew up, the ideas leaked. Today almost every popular language has lambdas, including JavaScript, Python, Java and C++. Map and filter, immutable data and pure functions used to live only in academic languages, and now they show up in everyday code. Even Java's garbage collector came from Lisp. The modern approach seems to be a kind of symbiosis: the von Neumann style as the base, borrowing the best ideas of the functional world whenever they're convenient.

## Who Cares?

Somewhere along the way, probably around the invention of the compiler, we stumbled onto a quiet truth: the way we think about a computation doesn't have to be the way the machine actually performs it.

Look at Java. Java code isn't written for your computer. It's written for the Java Virtual Machine. The JVM is an imaginary von Neumann computer, made of software, running on top of a real one! Your Java program lives its whole life believing it's talking to a machine that doesn't even physically exist. The irony is that Java is a language that is known to be so imperative and object-oriented that it's painful. And yet it is already miles away from the metal. Nothing in it resembles the instructions your CPU actually executes. 

What Java kept was never the machine. It kept the _way of thinking_ about the machine.

And that's not unique to Java. It's true of almost every modern language, and it isn't even about languages. Excel is a box that computes. SQL is a box that computes. So is every virtual machine, every browser, every build system. We keep building the same box, again and again, at every level, often on top of another one. We write DSLs that compile down to other DSLs, which compile down to yet another DSL. It's boxes all the way down.

Somewhere in the fight between Church's children and Turing's, we got so busy arguing about the _best way_ to compute that we forgot to ask what computation _is_ and why that is the question that matters.

## A New Framework Every Week

Here's something we rarely admit: almost none of these boxes are for the machine. Raw machine code can already do everything. But to get from a machine that does arithmetic to a machine that talks back to you, we have to climb through layers of abstraction, so we can think at higher and higher levels. And every time we climb, we invent something new: a new runtime, a new environment, a new technology, each with its own quirks, its own ideas, its own box. You first get this feeling when you learn your second programming language and realize it's basically the same thing as the first.

The most drastic difference you'll ever find is the one between functional and imperative thinking. But from a practical and pragmatic perspective maybe computation is not that. Maybe computation is just this: take an input, give an output, and whatever happens in between doesn't even matter. That's lambda calculus!

## A General Hermetic Sandbox For Machines That Think

Two hundred years after Babbage, the war is back. The machines took our muscle and now they've returned for the brain.

Machines write code now. We aren't looking at the code. And yet we hand them the same boxes we built for ourselves: languages, runtimes and frameworks shaped around the limits of a human mind. It reminds me of the first electric factories. When electricity arrived, factory owners ripped out the steam engine, put one big electric motor in its place, and kept everything else exactly the same: the same shafts, the same belts, the same layout. It took decades before anyone realized the factory itself had to be redesigned.

We're doing the same thing. We've put a new kind of mind in front of boxes built for the old one. A box designed for a human brain isn't the best box for a machine that doesn't share its limits.

Babbage dreamed of a mind in a box, and we built it. Now the mind dreams of a better box. So the question is: can we build one? My answer is the one Herschel gave Babbage: it is quite possible.
