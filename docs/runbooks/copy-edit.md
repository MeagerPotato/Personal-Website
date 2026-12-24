# Runbook: changing the words

Every word is in one file, `src/app/content.js`: one block for each page, the resume included.

- **Tell Claude** ("on Robotics, change … to …"), or
- **edit it on github.com**: open the file, press the pencil, change only text between quotes, commit to a
  new branch `allen/words`, and open a pull request. Claude checks and merges it, and prints a new resume PDF
  if the resume changed.

An apostrophe inside `'…'` ends the text: write `\'`, or use `"…"` round it. Keep the ids (`'fishai'`,
`berkeley:`) as they are; they are addresses and landmarks. No phone number and no private address, anywhere.
