# Writing business decisions

## What belongs here

A business decision sets how the product behaves for guests and front-desk staff: how answers are scored,
what counts as passing, whether a guest can retake a quiz, what the most-missed report shows. It would stay the
same if the system were rebuilt in another stack.

How the system is built (libraries, providers, storage, architecture, tooling) is an architecture decision:
write it as an ADR in `docs/adr/` instead.

## Format

- Copy the [MADR 4.0 template](https://github.com/adr/madr/blob/4.0.0/template/adr-template.md) to
  `NNNN-title-with-dashes.md` with the next free number in this folder.
- Front matter: `status: proposed` until the person accepts it, then `accepted`, with the `date`.
- Sections: Context and Problem Statement, Decision Drivers, Considered Options, Decision Outcome with
  Consequences, Pros and Cons of the Options.
- An accepted record is never edited: to change it, write a new record and mark the old one
  `superseded by NNNN`.
- Plain, concise English.

## After writing one

- Add it to `README.md` in this folder: one line with its link and a short summary.
- Add or update the matching one-line rule in the root `CLAUDE.md` Business rules section, pointing to the
  record.
