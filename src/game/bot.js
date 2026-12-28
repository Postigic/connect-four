import { COLS, isColumnFull } from "./board.js";

export function chooseColumn(board, searchDepth) {
    const legalColumns = [];

    for (let col = 0; col < COLS; col++) {
        if (!isColumnFull(board, col)) {
            legalColumns.push(col);
        }
    }

    return legalColumns[Math.floor(Math.random() * legalColumns.length)];
}
