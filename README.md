# THE FOURFOLD HERESY

Connect 4 against judges of increasing difficulty.

## Overview

A game where you play Connect 4 against judges of increasing difficulty, aiming to climb in Elo.

## Theme

The limits of knowledge are ordained. To seek knowledge beyond that which was ordained? That was heresy.

Someone asked a question that had no right to be asked.

"*Why must there be something that cannot be known?*"

That someone was you. Your punishment? A game. Defeat your judges, and you will approach the truth you seek.

Your judges are heretics too. Each asked a question, accepted a comforting answer, and stopped. You never did.

## Features

- User profile with an Elo rating and an editable username, disc colour, and preferred judge
- Trial creation, with the option to select a judge or default to preferred judge
- Play Connect 4, with the option to concede
- Five judges available, using depth-limited minimax (1 to 8 moves ahead) with alpha-beta pruning and heuristic evaluation
- Each judge has their own dialogue, spoken when a trial starts and when it ends
- Paginated trial history with status filtering

## Setup & Usage

Requires Node.js 20 or later.

1. Install the dependencies:

    ```bash
    npm install
    ```

2. Create and seed the database:

    ```bash
    npm run db
    ```

    This deletes any existing `local.db`, creates the tables, and inserts the sample data. Stop the server before running it.

3. Start the server:

    ```bash
    npm run dev
    ```

    The API is served at `http://localhost:3000`. Try `GET /api/judges` to check it's running.

### Sample data

The seed creates the five judges, two users, and eight trials, covering every trial status. Trial 5 is ongoing and it is `lostigic`'s turn, with a win available in column 1 or column 5.

| User | ID |
| --- | --- |
| `postigic` | `8970c05a-9c8f-41d9-9a9d-9e6e6c5fc8ee` |
| `lostigic` | `f6a7abef-81e5-4dc4-acd8-4521f606f984` |

## Routes

| Method | Route | Description |
| --- | --- | --- |
| POST | `/api/users` | Create a user |
| GET | `/api/users/:id` | Get a user's profile |
| PATCH | `/api/users/:id` | Update username, disc colour or preferred judge |
| DELETE | `/api/users/:id` | Delete a user, their trials, and their moves |
| GET | `/api/users/:id/trials` | Get trial history (`?status=`, `?limit=`, `?offset=`) |
| GET | `/api/judges` | List the judges |
| POST | `/api/trials` | Start a trial |
| GET | `/api/trials/:id` | Get a trial's moves, status, and board |
| POST | `/api/trials/:id/moves` | Play a move |
| POST | `/api/trials/:id/concede` | Concede a trial |

## Assumptions & Decisions

### Users

- There is no authentication yet. Requests identify the user by ID, so anyone can act as any user. The `password` column exists for later, but it is always empty and never returned.
- Usernames are 3-20 letters, digits or underscores. They are stored in lowercase, so `Postigic` and `postigic` are the same name.
- Deleting a user also deletes their trials and moves.

### Trials

- Columns are numbered 0 to 6, from left to right.
- The server picks who moves first at random. If the judge goes first, its opening move is already in the response.
- The judge replies in the same response as the user's move.
- A trial's status is from the user's point of view: `ongoing`, `won`, `lost`, `draw`, or `abandoned`.
- A user can only have one ongoing trial. Starting another closes the old one, which is marked `abandoned` and counts as a loss.
- Conceding also counts as a loss.
- If the user has not moved yet, conceding or starting another trial deletes the old one with no change in Elo. This means a user can restart until they get the first move, which is an accepted consequence.
- Ongoing trials never expire.
- If no judge is chosen, the user's preferred judge is used. If there is neither, the request returns 400.

### Elo

- Users start at 1200. Ratings change after every finished trial, with K = 32, rounded to the nearest integer.
- Judge ratings never change.

### Judges

- Each judge's strength is how many moves ahead it searches: 1, 2, 4, 6 or 8.
- Judges are deterministic, so they always play the same move in the same position.
- A judge speaks through `judgeLine`, in the responses to starting a trial, playing a move, and conceding. It holds a greeting when the trial starts, a closing line when it ends, and `null` in between.
- Conceding has its own line, separate from the judge's victory line, because the judge has not connected four. If the trial is deleted instead (the user never moved), the response is an empty 204, so there is no line.
- `GET /api/judges` leaves out the dialogue, so it is only revealed during a trial.
- The search runs on the server's only thread, so other requests wait while a judge is thinking. This is usually well under a second, but the Omniscient can occasionally take a few seconds.

### API

- An ID in the URL that does not exist returns 404. An ID in the request body that does not exist returns 400.
- Moving in a full column or a finished trial returns 409, because the request is valid but conflicts with the current state of the trial.
- Trial history returns 20 trials by default and 100 at most.
- The board is not stored. It is rebuilt from the moves each time.
