# Scoring golden fixtures

Copied from the backend's `tests/fixtures/scoring/` (adjaunzemis/apl-golf-league-backend#446, at `0d94125`). Each file is a list of inputs with the output the backend's rules give.

Specs run the frontend's own scoring code against them, which shows the backend API reproduces what the frontend computes today. They are temporary: once a page uses the API instead of its own calculation, the calculation and its parity spec are deleted (adjaunzemis/apl-golf-league-backend#431). Don't edit these files by hand: copy them again from the backend.
