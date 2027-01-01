import {
    ROWS,
    COLS,
    DIRECTIONS,
    isColumnFull,
    dropPiece,
    checkWin,
} from "./board.js";

const COLUMN_ORDER = [3, 2, 4, 1, 5, 0, 6];

function generateWinningPositions() {
    const winningPositions = [];

    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
            for (const [dr, dc] of DIRECTIONS) {
                const positions = [];

                for (let i = 0; i < 4; i++) {
                    const r = row + i * dr;
                    const c = col + i * dc;

                    if (!(r >= 0 && r < ROWS && c >= 0 && c < COLS)) {
                        break;
                    }

                    positions.push(r * COLS + c);
                }

                if (positions.length === 4) {
                    winningPositions.push(positions);
                }
            }
        }
    }

    return winningPositions;
}

const WINNING_POSITIONS = generateWinningPositions();

const WIN_SCORE = 100000;
const PLAYABLE_THREE_SCORE = 20;

function minimax(judge, board, idx, depth, alpha, beta, isMaximising) {
    if (checkWin(board, idx)) {
        // weigh by how many moves until win/loss
        return board[idx] === 1 ? -WIN_SCORE + depth : WIN_SCORE - depth;
    }

    if (!board.includes(0)) {
        return 0;
    }

    if (depth === judge.searchDepth) {
        return evaluatePos(board);
    }

    let bestScore = isMaximising ? -Infinity : Infinity;

    for (const col of COLUMN_ORDER) {
        if (!isColumnFull(board, col)) {
            const idx = dropPiece(board, col, isMaximising ? 2 : 1);
            const score = minimax(
                judge,
                board,
                idx,
                depth + 1,
                alpha,
                beta,
                !isMaximising,
            );
            board[idx] = 0;
            bestScore = isMaximising
                ? Math.max(score, bestScore)
                : Math.min(score, bestScore);

            isMaximising
                ? (alpha = Math.max(alpha, bestScore))
                : (beta = Math.min(beta, bestScore));

            if (alpha >= beta) {
                break;
            }
        }
    }

    return bestScore;
}

function evaluatePos(board) {
    let accScore = 0;

    for (const pos of WINNING_POSITIONS) {
        let judgePieces = 0;
        let userPieces = 0;
        let emptyCell = null;

        for (const idx of pos) {
            if (board[idx] === 1) {
                userPieces += 1;
            } else if (board[idx] === 2) {
                judgePieces += 1;
            } else {
                emptyCell = idx;
            }
        }

        if (judgePieces !== 0 && userPieces !== 0) {
            continue;
        }

        const hasThree = judgePieces === 3 || userPieces === 3;

        if (hasThree && board[emptyCell + COLS] !== 0) {
            // bottom row cell gives undefined !== 0 -> true, which is intended
            accScore +=
                judgePieces === 3 ? PLAYABLE_THREE_SCORE : -PLAYABLE_THREE_SCORE;
        } else {
            // without squaring, one line of 3 pieces and three lines of 1 piece score the same
            accScore += judgePieces ** 2 - userPieces ** 2;
        }
    }

    return accScore;
}

export function chooseColumn(judge, board) {
    let bestScore = -Infinity;
    let bestCol = null;

    for (const col of COLUMN_ORDER) {
        if (!isColumnFull(board, col)) {
            const idx = dropPiece(board, col, 2);
            const score = minimax(
                judge,
                board,
                idx,
                1,
                bestScore,
                Infinity,
                false,
            );
            board[idx] = 0;

            if (score > bestScore) {
                bestScore = score;
                bestCol = col;
            }
        }
    }

    return bestCol;
}
