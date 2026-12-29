# How many rounds break a budget, and how many mend it?

Worked out on 29 December 2026 on what one project measures of itself each night, on shared machines.
There were 97 rounds of 42 measurements, 61 of them of the main branch.
Eleven commits were measured more than once, 27 times in all, and that is a true "nothing changed".

## How much it swings

| What                                          | From one round to the next, same commit | One in ten       |
| --------------------------------------------- | --------------------------------------- | ---------------- |
| how long the page stands still while dragging | 1.35 times                              | 2.7 times        |
| how long it takes to open                     | 1.1 times                               | 1.3 times        |
| how long it stands still while selecting      | 1.1 to 1.3 times                        | 1.3 to 1.5 times |
| how long it stands still while zooming        | 1.1 times                               | 1.4 to 1.6 times |

- One commit was measured on five nights in a row. Dragging took 705, 735, 1,000, 501 and 736 ms.
- With the same commit twice, 1.3 of the 42 changed between over and within from one round to the next.
- So one value over its budget says little, and "10 % more than the round before" says nothing.

## The machine

- Each machine had been slowed down to one speed before it measured.
- Yet dragging took 2.7 times as long on a machine half as fast, while zooming and selecting took less on it.
- So no one correction fits them all: Reflex shows the speed of the machine, and corrects nothing.

## The rules that were tried

Each of the 42 by itself, over the 61 nights:

| It is a problem after                                         | It is mended after | Problems | Back within 5 nights |
| ------------------------------------------------------------- | ------------------ | -------- | -------------------- |
| one over                                                      | one within         | 112      | 77 of 106            |
| two in a row                                                  | one within         | 54       | 23 of 50             |
| two in a row                                                  | three within       | 31       | 1 of 24              |
| two of the last three                                         | three within       | 33       | 1 of 25              |
| three in a row                                                | the proof          | 27       | 1 of 17              |
| **two in a row, and more where chance had it over before it** | **the proof**      | **27**   | **1 of 17**          |

- The last row is our rule. It is as quiet as three in a row, and tells it 0.8 nights sooner in the middle.
- One of 17 that comes back is about the one in twenty that a proof allows.
- "Three within" does as well here, and promises nothing.
  What is over in one of three rounds has three good ones in a row 30 % of the time.
- With what is measured of one gesture as one problem, the 61 nights have 10 problems.
  A complaint for each night with something over would have come on 49 of them.
- Only counting rounds on machines as slow as those that were over changed none of the 17.

## What moved

- With chance at one in a hundred, the nights have 26 moves in 20 of the 42.
  The same nights in a mixed order had none, in five goes.
- As the nights came, 39 moves were told, five rounds after they began in the middle, and three at best.
  Eleven of them did not last. So a move within the budget needs nobody, and makes no problem.
- Where it began is found by how far each side is from its own middle, and not by the order alone.
  By the order alone the same change began on different nights for what is measured beside each other.
