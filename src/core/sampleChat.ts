/**
 * Built-in "Try Sample Chat" fixture: a realistic mixed Android/iPhone
 * WhatsApp export with 50+ unique links across all 10 categories, duplicate
 * shares, tracking params, multi-line messages, bare www. links, Markdown
 * links, trailing punctuation, invisible Unicode, and private texts — so
 * every stat card, category pill, and Load More (50/page) works out of the box.
 */

// Android 24h line:  "03/12/2026, 10:15 - Maya: text"
const android = (date: string, time: string, sender: string, text: string): string =>
  `${date}, ${time} - ${sender}: ${text}`;
// iPhone line (with the classic \u200E inside the brackets): "[03/12/2026, 10:15:22\u200E] Maya: text"
const iphone = (date: string, time: string, sender: string, text: string): string =>
  `[${date}, ${time}\u200E] ${sender}: ${text}`;

const lines: string[] = [
  android("01/12/2026", "09:00", "WhatsApp", "Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them."),
  android("01/12/2026", "09:01", "Maya", "morning! did you see the article I sent last night?"),
  iphone("01/12/2026", "09:02:14", "Leo", "lol no, resend it"),
  android("01/12/2026", "09:03", "Maya", "https://medium.com/@ana/why-offline-tools-win?utm_source=whatsapp&utm_medium=chat #read #offline"),
  android("01/12/2026", "09:04", "Leo", "bookmarking this one #to-read"),
  android("01/12/2026", "09:05", "Maya", "also this talk was great: https://www.youtube.com/watch?v=dQw4w9WgXcQ #must-watch #offline"),
  android("01/12/2026", "09:06", "Leo", "rickroll 😂 classic #lol"),
  // YouTube duplicates: same video shared twice with different tracking params.
  android("01/12/2026", "09:07", "Leo", "wait I already sent this: https://youtu.be/dQw4w9WgXcQ?si=abc123"),
  android("01/12/2026", "09:08", "Maya", "and here with playlist: https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf&si=xyz789"),
  android("01/12/2026", "09:09", "Leo", "shorts version: https://www.youtube.com/shorts/9bZkp7q19f0?utm_source=wa #tools"),
  android("01/12/2026", "09:10", "Maya", "https://youtu.be/kJQP7kiw5Fk"),
  android("01/12/2026", "09:11", "Leo", "https://www.youtube.com/watch?v=JGwWNGJdvx8"),
  iphone("01/12/2026", "09:12:40", "Maya", "https://youtu.be/RgKAFK5djSk?fbclid=IwAR123"),
  android("01/12/2026", "09:13", "Leo", "https://www.youtube.com/watch?v=eKFTSSKCzWA&v=eKFTSSKCzWA"),
  android("01/12/2026", "09:14", "Maya", "https://youtu.be/60ItHLz5WEA"),
  android("01/12/2026", "09:15", "Leo", "https://www.youtube.com/shorts/fJ9rUzIMcZQ"),
  // Instagram, including a /reel/ + /p/ duplicate pair.
  android("01/12/2026", "10:20", "Maya", "cute reel: https://www.instagram.com/reel/C1abcDEFghi/?igsh=1a2b3c"),
  android("01/12/2026", "10:21", "Leo", "same post: https://instagram.com/p/C1abcDEFghi/?utm_source=ig"),
  android("01/12/2026", "10:22", "Maya", "https://www.instagram.com/reel/C2jklMNOpqr/"),
  android("01/12/2026", "10:23", "Leo", "https://www.instagram.com/p/C3stuVWXyza/?igsh=9z8y"),
  iphone("01/12/2026", "10:24:31", "Maya", "https://www.instagram.com/tv/C4bcdEFGhij/"),
  android("01/12/2026", "10:25", "Leo", "https://www.instagram.com/reel/C5klmNOPqrs/?utm_campaign=story"),
  android("01/12/2026", "10:26", "Maya", "https://www.instagram.com/p/C6tuvWXYZab"),
  // GitHub
  android("01/12/2026", "11:00", "Leo", "this fixed my bug: https://github.com/facebook/react/issues/12345"),
  android("01/12/2026", "11:01", "Maya", "https://github.com/microsoft/vscode"),
  android("01/12/2026", "11:02", "Leo", "https://github.com/vercel/next.js/pull/67890?utm_source=github"),
  android("01/12/2026", "11:03", "Maya", "https://gist.github.com/leo/0a1b2c3d4e5f6a7b8c9d"),
  android("01/12/2026", "11:04", "Leo", "https://github.com/nodejs/node/blob/master/README.md"),
  // X / Twitter
  android("01/12/2026", "11:30", "Maya", "https://x.com/naval/status/1732849201234567890?s=20&t=abc"),
  android("01/12/2026", "11:31", "Leo", "https://twitter.com/vercel/status/1732000000000000000"),
  iphone("01/12/2026", "11:32:05", "Maya", "https://x.com/github/status/1731999999999999999"),
  android("01/12/2026", "11:33", "Leo", "https://twitter.com/TraceDropApp/status/1731111111111111111?ref=chat"),
  // LinkedIn
  android("01/12/2026", "12:00", "Maya", "https://www.linkedin.com/in/jane-doe-123/"),
  android("01/12/2026", "12:01", "Leo", "https://www.linkedin.com/posts/jane-doe_offline-first-activity-7234567890123456789/"),
  android("01/12/2026", "12:02", "Maya", "https://www.linkedin.com/company/example-inc/jobs/"),
  android("01/12/2026", "12:03", "Leo", "https://www.linkedin.com/feed/update/urn:li:activity:7234567890987654321/?utm_source=li"),
  // Facebook
  android("01/12/2026", "12:30", "Maya", "https://www.facebook.com/groups/1234567890/posts/9876543210/"),
  android("01/12/2026", "12:31", "Leo", "https://fb.com/examplepage"),
  android("01/12/2026", "12:32", "Maya", "https://www.facebook.com/photo/?fbid=1020304050607&fbclid=zzz999"),
  // Shopping
  android("01/12/2026", "13:00", "Leo", "deal: https://www.amazon.com/dp/B0C1234567?tag=myshop-20&ref=wa"),
  android("01/12/2026", "13:01", "Maya", "https://www.ebay.com/itm/1234567890123?utm_source=ebay"),
  android("01/12/2026", "13:02", "Leo", "https://www.etsy.com/listing/1234567890/handmade-lamp"),
  android("01/12/2026", "13:03", "Maya", "https://www.aliexpress.com/item/1005006543210987.html"),
  android("01/12/2026", "13:04", "Leo", "https://www.walmart.com/ip/123456789?gclid=abc123"),
  android("01/12/2026", "13:05", "Maya", "https://www.temu.com/goods-601099123456789.html?utm_medium=share"),
  // Docs & Work
  android("01/12/2026", "14:00", "Maya", "spec draft: https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit"),
  android("01/12/2026", "14:01", "Leo", "https://www.notion.so/Team-Home-0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6"),
  android("01/12/2026", "14:02", "Maya", "https://trello.com/c/AbCdEfGh/42-launch-checklist"),
  android("01/12/2026", "14:03", "Leo", "https://acme.atlassian.net/jira/software/projects/TD/boards/1?filter=all"),
  android("01/12/2026", "14:04", "Maya", "https://www.figma.com/file/AbCdEfGhIjKl/TraceDrop-Design?node-id=0%3A1"),
  android("01/12/2026", "14:05", "Leo", "https://app.asana.com/0/123456789/987654321"),
  // Learning & Reading
  android("01/12/2026", "15:00", "Leo", "https://dev.to/ana/parsing-whatsapp-exports-in-the-browser"),
  android("01/12/2026", "15:01", "Maya", "https://en.wikipedia.org/wiki/WhatsApp"),
  android("01/12/2026", "15:02", "Leo", "paper I mentioned: https://arxiv.org/abs/2401.00001"),
  android("01/12/2026", "15:03", "Maya", "https://stackoverflow.com/questions/12345678/how-to-parse-multiline-messages"),
  android("01/12/2026", "15:04", "Leo", "https://news.ycombinator.com/item?id=38901234"),
  android("01/12/2026", "15:05", "Maya", "https://www.coursera.org/learn/offline-first-apps?utm_source=coursera"),
  // Other + messy formats: bare www., Markdown link, trailing punctuation.
  android("01/12/2026", "16:00", "Leo", "my site: www.example.com/pricing?ref=chat"),
  android("01/12/2026", "16:01", "Maya", "my dotfiles: [github.com/maya/dotfiles](https://github.com/maya/dotfiles)"),
  android("01/12/2026", "16:02", "Leo", "read this: https://example.com/blog/post-one."),
  android("01/12/2026", "16:03", "Maya", "and (https://example.org/docs/page) too"),
  android("01/12/2026", "16:04", "Leo", "wow https://example.net/news!"),
  android("01/12/2026", "16:05", "Maya", "saved [here](https://pastebin.com/a1b2c3d4)"),
  android("01/12/2026", "16:06", "Leo", "https://example.edu/lecture-notes.pdf]"),
  // Multi-line message: URL arrives on a continuation line.
  android("02/12/2026", "09:30", "Maya", "found this while cleaning my bookmarks"),
  "https://medium.com/@leo/offline-first-bookmarks?utm_source=wa&utm_medium=social",
  // Android 12h clock with narrow no-break space (\u202F).
  android("02/12/2026", "2:32\u202FPM", "Leo", "one more: https://dev.to/maya/second-post?utm_campaign=launch"),
  iphone("02/12/2026", "2:33:05\u202FPM", "Maya", "got it, adding to reading list"),
  // Private texts (no links).
  android("02/12/2026", "21:00", "Leo", "ok see you tomorrow"),
  iphone("02/12/2026", "21:01:44", "Maya", "😂😂😂"),
  android("02/12/2026", "21:02", "Leo", "don't forget the charger"),
  iphone("02/12/2026", "21:03:02", "Maya", "bringing snacks too"),
  android("02/12/2026", "21:04", "WhatsApp", "Maya changed their phone number. Tap to message the new number."),
];

export const SAMPLE_CHAT_TEXT: string = lines.join("\n");
export const SAMPLE_CHAT_NAME = "Sample Chat (built-in)";
