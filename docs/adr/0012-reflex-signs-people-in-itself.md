# Reflex signs people in itself

A hosted Reflex talks to GitHub itself and keeps its sessions in a Durable Object, without a library or a database for it.
Better Auth was the other choice: many ways to sign in, tested by many, and it keeps users, accounts and sessions.
It takes four tables, modules of Node, and 518 KB beside a Worker that is 224 KB in all.
Reflex has one way in, and of a person it keeps a number, a name and the accounts that they are in.
What is left is two questions to GitHub and one table, in which a mistake is easier to see than in the setting of a library.

The price is that a second way to sign in is work of our own, and that we have to follow what GitHub changes.
When a second one is needed, weigh this again.
