# Writing ADRs

## What belongs here

An architecture decision sets how the system is built: libraries, LLM providers, storage, ports and adapters,
testing and tooling. Changing it changes the code, not what guests or staff experience.

How the product behaves for guests and front-desk staff (scoring, passing, retakes, what staff see) is a
business decision: write it in `docs/business/` instead.

## Format

- Copy the [MADR 4.0 template](https://github.com/adr/madr/blob/4.0.0/template/adr-template.md) to
  `NNNN-title-with-dashes.md` with the next free number in this folder.
- Front matter: `status: proposed` until the person accepts it, then `accepted`, with the `date`.
- Sections: Context and Problem Statement, Decision Drivers, Considered Options, Decision Outcome with
  Consequences, Pros and Cons of the Options.
- An accepted ADR is never edited: to change it, write a new ADR and mark the old one
  `superseded by ADR-NNNN`.
- Plain, concise English.

## After writing one

- Add it to `README.md` in this folder: one line with its link and a short summary.
