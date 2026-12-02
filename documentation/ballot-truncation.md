# Ballot truncation

In the base runs every voter ranks every candidate. Real voters don't, so we
looked at what happens when ballots are shorter. There are two separate
mechanisms.

## 1. Cambridge truncation (random lengths)

Each ballot is cut to a random length drawn from Cambridge, MA's historical
ballot-length data. Voters whose first choice was the majority slate and voters
whose first choice was a minority slate have different distributions. The
lengths can be bounded with `min_length` and `max_length`.

- Code: `pipeline/utils/cambridge_truncation.py`. `pipeline/truncate_profiles.py`
  applies it to profiles that already exist.
- Turned on with a `cambridge_truncation` block in the run config.
- Used by the **3 X 3 STV, Truncation** section. The run is
  `configs/basic-truncation.json` (four blocs) and
  `configs/2b-basic-truncation.json` (two blocs), with lengths bounded to 3-6.

## 2. Ballot cap (fixed maximum length)

A ballot-design rule: a voter may rank at most N candidates. We generate one set
of full ballots, then cut every ballot in the 1 X 6 STV contest to its first N
choices, for N = 10 down to 4. Ballots already shorter than N are left alone.
The 9 X 1 IRV districts are not touched.

Every cap uses the same ballots, so any difference between caps comes from the
cap alone, not from a different random draw.

- Code: `pipeline/cap_ballot_length.py`.
- Base runs (full ballots): `configs/charter-amendment-proposal-full-ballots.json`
  and `configs/2b-charter-amendment-proposal-full-ballots.json`.
- Derived runs: `configs/ballot_caps/` (one config per cap and bloc model, named
  "... - Ballot Cap N").
- Used by the **City Charter Amendment Proposal, Truncation** section, as a
  ballot-length toggle: Full, 10, 9, 8, 7, 6, 5, 4.

To run it:

```
uv run run.py charter-amendment-proposal-full-ballots
uv run python -m pipeline.cap_ballot_length configs/charter-amendment-proposal-full-ballots.json --tier 1 --caps 4 5 6 7 8 9 10 --run
```

(Same for the `2b-` config.)

## What happens to a ballot that runs out

An exhausted ballot stops counting. It doesn't transfer to anyone, and the
election continues with the remaining ballots and candidates. `FastSTV` fixes the
Droop quota once from the starting ballot weight and does not lower it as ballots
exhaust, so later winners need the same number of votes as before.

## Parameters card: "Fewest on a ballot"

For the truncation runs this shows the fewest candidates actually seen on a
ballot in the 1 X 6 STV contest (for example 9 and 10 for full ballots, and the
cap itself for small caps). Other runs show the config floor
(`settings_generator.minimum_candidates`), which cannot change with a cap.

- Written by `pipeline/cap_ballot_length.py` when it runs, into
  `docs/observed-min-candidates.json`.
- Read by `pipeline/report_generator.py`. If the file or a run's entry is missing,
  the report falls back to the config floor and still builds.

## Rebuilding the report

```
uv run run.py --report-only
```

This reads each run's `outputs/<run>/summaries/report/`, the configs, and
`docs/report-sections.json`, which decides which scenarios appear.
