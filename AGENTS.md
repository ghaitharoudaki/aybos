# Working rules for AYBOS

Project scope, technical rules and naming are in [`docs/project-context.md`](docs/project-context.md). Read that first.

## Write code that people can read

The team and the supervising professors read this code and must be able to follow it without
help. When readable and clever pull in different directions, choose readable.

- **Names say what a thing is**, in full words from the supermarket: `amountReceived`, not `amt` or `x`.
- **One function does one job** and is short enough to see at once. Its name is the job.
- **Use simple steps.** Prefer a plain `if` or a named variable over nested ternaries, chained
  one-liners and clever type tricks.
- **Comments explain why**, in everyday English: the business rule, the danger avoided, the
  requirement (for example `UC-06` or `NFR-04`). Do not repeat what the line already says.
- **Start each file that holds a rule with one or two sentences** on what it is for.
- **Tests read like sentences.** The test name states the behaviour a user or the store relies on.
- **Keep files small and grouped by feature**, so one screen can be understood from one folder.
- **Let the tools format.** Run `npm run format` and `npm run lint` in `frontend/` before a commit.
- **No unused code** and no code "for later".

Comments, commit messages and on-screen text should sound like a person wrote them: short, specific
and without filler.

## Branches, review and merging

- **Name the branch after the work**, such as `feature/frontend-ui` or `fix/receipt-total`. Never use a
  generated or random name.
- **Do all the work on that branch.** Nothing goes straight to `main`.
- **Do not merge on your own.** When the work is ready, push the branch and say so. Ghaith reviews it
  and we merge it together.
