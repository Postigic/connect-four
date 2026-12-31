export const COLS = 7;
export const ROWS = 6;

export const DIRECTIONS = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
];

function printBoard(board) {
    for (let row = 0; row < ROWS; row++) {
        console.log(
            "| " + board.slice(row * COLS, (row + 1) * COLS).join(" | ") + " |",
        );
    }
}

export function isColumnFull(board, col) {
    return board[col] !== 0;
}

// mutates board
export function dropPiece(board, col, player) {
    for (let row = ROWS - 1; row > -1; row--) {
        const idx = row * COLS + col;

        if (board[idx] === 0) {
            board[idx] = player;
            return idx;
        }
    }

    throw new Error(`Column ${col} is full, but execution continued`);
}

export function checkWin(board, idx) {
    const row = Math.floor(idx / COLS);
    const col = idx % COLS;
    const player = board[idx];

    for (const [dr, dc] of DIRECTIONS) {
        let count = 1;

        for (const sign of [-1, 1]) {
            let r = row + dr * sign;
            let c = col + dc * sign;

            while (
                r >= 0 &&
                r < ROWS &&
                c >= 0 &&
                c < COLS &&
                board[r * COLS + c] === player
            ) {
                count++;
                r += dr * sign;
                c += dc * sign;
            }
        }

        if (count >= 4) {
            return true;
        }
    }

    return false;
}

export function replayBoard(moves, userMovesFirst) {
    const board = Array(ROWS * COLS).fill(0);

    for (const move of moves) {
        dropPiece(
            board,
            move.column,
            (move.moveNumber % 2 === 0) === userMovesFirst ? 1 : 2,
        );
    }

    return board;
}
