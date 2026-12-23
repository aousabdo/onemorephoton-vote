# Which one should sign my photos?

A small voting page: six watermark designs for Dr. Aous Abdo's photos of the night sky.

Live at https://aousabdo.github.io/onemorephoton-vote/

- Every design sits on the same photo, in a random order for each visitor, and totals stay hidden until you vote.
- A switch shows the marks on the photo or on their own, on black or white. A link ending in `?show=marks` opens on the marks alone.
- One vote per person, and it can be changed. No names, emails or accounts.
- Votes are counted by two database functions on Supabase. The key in `app.js` is a public key that can only call those two functions.

Photos (c) Dr. Aous Abdo, [onemorephoton.com](https://onemorephoton.com). All rights reserved.
