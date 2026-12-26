# One Worker everywhere

The hosted Reflex and every self-hosted one are the same Cloudflare Worker, and the rules in it know nothing of
Cloudflare.
Its data is in Durable Objects with SQLite, not in D1: `workerd`, the open runtime of Workers, supports those on any
machine, and calls D1 experimental there.
So one build serves everybody, also who has no Cloudflare account, or wants nothing to leave a machine.

The price is that Reflex uses only what `workerd` supports, even where Cloudflare offers more.
