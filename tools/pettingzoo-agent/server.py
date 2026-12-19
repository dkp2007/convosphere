from __future__ import annotations

import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

try:
    from pettingzoo.classic import connect_four_v3, tictactoe_v3

    PETTINGZOO_IMPORT_ERROR = ""
except Exception as exc:  # pragma: no cover - this keeps the service debuggable without deps.
    connect_four_v3 = None
    tictactoe_v3 = None
    PETTINGZOO_IMPORT_ERROR = str(exc)

SUPPORTED_GAMES = (
    "tictactoe",
    "connect4",
    "wordclash",
    "chess",
    "ludo",
    "snakes",
    "drawguess",
    "uno",
)


def tic_tac_toe_winner(board: list[str | None]) -> str | None:
    lines = (
        (0, 1, 2),
        (3, 4, 5),
        (6, 7, 8),
        (0, 3, 6),
        (1, 4, 7),
        (2, 5, 8),
        (0, 4, 8),
        (2, 4, 6),
    )
    for a, b, c in lines:
        if board[a] and board[a] == board[b] and board[a] == board[c]:
            return board[a]
    return "Draw" if all(board) else None


def connect4_winner(grid: list[list[str | None]]) -> str | None:
    directions = ((0, 1), (1, 0), (1, 1), (1, -1))
    for row in range(len(grid)):
        for column in range(len(grid[row])):
            cell = grid[row][column]
            if not cell:
                continue
            for dr, dc in directions:
                if all(
                    0 <= row + dr * step < len(grid)
                    and 0 <= column + dc * step < len(grid[row])
                    and grid[row + dr * step][column + dc * step] == cell
                    for step in range(1, 4)
                ):
                    return cell
    return "Draw" if all(all(row) for row in grid) else None


def connect4_drop_row(grid: list[list[str | None]], column: int) -> int:
    for row in range(len(grid) - 1, -1, -1):
        if not grid[row][column]:
            return row
    return -1


def connect4_candidate(grid: list[list[str | None]], column: int, player: str) -> list[list[str | None]] | None:
    row = connect4_drop_row(grid, column)
    if row < 0:
        return None
    candidate = [cells[:] for cells in grid]
    candidate[row][column] = player
    return candidate


def mask_from_replay(game: str, moves: list[int]) -> list[int]:
    if PETTINGZOO_IMPORT_ERROR:
        return []

    env_factory = tictactoe_v3 if game == "tictactoe" else connect_four_v3
    if env_factory is None:
        return []

    env = env_factory.env()
    env.reset(seed=7)

    for move in moves:
        observation, _reward, termination, truncation, _info = env.last()
        if termination or truncation:
            break
        mask = observation.get("action_mask", []) if isinstance(observation, dict) else []
        if not mask or move < 0 or move >= len(mask) or int(mask[move]) != 1:
            break
        env.step(move)

    observation, _reward, termination, truncation, _info = env.last()
    if termination or truncation or not isinstance(observation, dict):
        return []
    mask = observation.get("action_mask", [])
    return [index for index, allowed in enumerate(mask) if int(allowed) == 1]


def first_not_none(*values: int | None) -> int | None:
    for value in values:
        if value is not None:
            return value
    return None


def choose_tic_tac_toe(payload: dict[str, Any]) -> dict[str, Any]:
    board = payload.get("board") or []
    moves = [int(move) for move in payload.get("moves", [])]
    legal = mask_from_replay("tictactoe", moves) or [index for index, cell in enumerate(board) if cell is None]

    def find(mark: str) -> int | None:
        for index in legal:
            candidate = board[:]
            candidate[index] = mark
            if tic_tac_toe_winner(candidate) == mark:
                return index
        return None

    corners = [index for index in (0, 2, 6, 8) if index in legal]
    action = first_not_none(find("O"), find("X"), 4 if 4 in legal else None, corners[0] if corners else None, legal[0] if legal else None)
    return {"action": action, "legalActions": legal, "source": "pettingzoo" if not PETTINGZOO_IMPORT_ERROR else "fallback"}


def choose_connect4(payload: dict[str, Any]) -> dict[str, Any]:
    grid = payload.get("grid") or []
    moves = [int(move) for move in payload.get("moves", [])]
    legal = mask_from_replay("connect4", moves) or [column for column in range(len(grid[0]) if grid else 0) if connect4_drop_row(grid, column) >= 0]

    def finds_win(player: str) -> int | None:
        for column in legal:
            candidate = connect4_candidate(grid, column, player)
            if candidate is not None and connect4_winner(candidate) == player:
                return column
        return None

    preferred = next((column for column in (3, 2, 4, 1, 5, 0, 6) if column in legal), None)
    action = first_not_none(finds_win("yellow"), finds_win("blue"), preferred, legal[0] if legal else None)
    return {"action": action, "legalActions": legal, "source": "pettingzoo" if not PETTINGZOO_IMPORT_ERROR else "fallback"}


def word_feedback(secret: str, guess: str) -> tuple[int, int]:
    exact = sum(1 for index, letter in enumerate(guess) if index < len(secret) and secret[index] == letter)
    close = sum(1 for letter in guess if letter in secret) - exact
    return exact, max(0, close)


def choose_wordclash(payload: dict[str, Any]) -> dict[str, Any]:
    secret = str(payload.get("secret") or "").upper()
    attempts = {str(word).upper() for word in payload.get("attempts", [])}
    dictionary = [
        str(word).upper()
        for word in payload.get("dictionary", [])
        if len(str(word)) == len(secret) and str(word).upper() not in attempts
    ]
    rival_tick = int(payload.get("rivalTick") or 0)

    if not secret:
        return {"action": None, "source": "fallback"}
    if rival_tick >= 3 or len(attempts) >= 4:
        return {"action": secret, "source": "strategy-agent"}

    candidates = [word for word in dictionary if word != secret] or dictionary or [secret]
    ranked = sorted(
        candidates,
        key=lambda word: (
            word_feedback(secret, word)[0] * 3 + word_feedback(secret, word)[1],
            len(set(word)),
        ),
        reverse=True,
    )
    return {"action": ranked[0] if ranked else secret, "source": "strategy-agent"}


def choose_chess(payload: dict[str, Any]) -> dict[str, Any]:
    legal_moves = payload.get("legalMoves") or []
    if not legal_moves:
        return {"action": None, "source": "fallback"}

    piece_values = {"p": 1, "n": 3, "b": 3, "r": 5, "q": 9, "k": 0}

    def score(move: dict[str, Any]) -> int:
        san = str(move.get("san") or "")
        target = str(move.get("to") or "")
        captured = str(move.get("captured") or "").lower()
        value = 0
        if "#" in san:
            value += 1000
        if "+" in san:
            value += 90
        value += piece_values.get(captured, 0) * 20
        if target in {"d4", "e4", "d5", "e5"}:
            value += 24
        if target in {"c3", "f3", "c6", "f6"}:
            value += 12
        if san in {"O-O", "O-O-O"}:
            value += 18
        return value

    action = max(legal_moves, key=score)
    return {"action": action, "source": "strategy-agent"}


def choose_ludo(payload: dict[str, Any]) -> dict[str, Any]:
    roll = payload.get("roll")
    turn = payload.get("turn")
    tokens = payload.get("tokens") or []
    if not isinstance(roll, int) or not turn:
        return {"action": None, "source": "fallback"}

    movable: list[dict[str, Any]] = []
    for token in tokens:
        if token.get("owner") != turn:
            continue
        position = int(token.get("position", -1))
        if position < 0 and roll == 6:
            movable.append(token)
        elif 0 <= position and position + roll <= 57:
            movable.append(token)

    if not movable:
        return {"action": None, "source": "strategy-agent"}

    def score(token: dict[str, Any]) -> int:
        position = int(token.get("position", -1))
        next_position = 0 if position < 0 else position + roll
        value = next_position
        if position < 0 and roll == 6:
            value += 42
        if next_position >= 52:
            value += 24
        if next_position == 57:
            value += 80
        return value

    action = max(movable, key=score)
    return {"action": int(action.get("index", 0)), "source": "strategy-agent"}


def choose_snakes(payload: dict[str, Any]) -> dict[str, Any]:
    turn = int(payload.get("turn") or 0)
    positions = [int(position) for position in payload.get("positions", [])]
    snakes = {int(key): int(value) for key, value in (payload.get("snakes") or {}).items()}
    ladders = {int(key): int(value) for key, value in (payload.get("ladders") or {}).items()}
    if turn < 0 or turn >= len(positions):
        return {"action": None, "source": "fallback"}

    current = positions[turn]

    def landing_for(dice: int) -> tuple[int, int]:
        raw = current if current + dice > 100 else current + dice
        landed = snakes.get(raw, ladders.get(raw, raw))
        score = landed - current
        if raw in ladders:
            score += 36
        if raw in snakes:
            score -= 44
        if landed >= 100:
            score += 1000
        return score, dice

    action = max(range(1, 7), key=lambda dice: landing_for(dice))
    return {"action": action, "source": "strategy-agent"}


def choose_drawguess(payload: dict[str, Any]) -> dict[str, Any]:
    secret = str(payload.get("secret") or "").upper()
    guesses = {str(guess).upper().replace("?", "") for guess in payload.get("guesses", [])}
    time_left = int(payload.get("timeLeft") or 0)
    if not secret:
        return {"action": None, "source": "fallback"}

    candidates = ["PLANET", "SATURN", "RING", "SPACE", secret]
    if time_left <= 42 or len(guesses) >= 3:
        return {"action": secret, "source": "strategy-agent"}
    for guess in candidates:
        if guess not in guesses:
            return {"action": guess.lower(), "source": "strategy-agent"}
    return {"action": secret, "source": "strategy-agent"}


def choose_uno(payload: dict[str, Any]) -> dict[str, Any]:
    active_color = payload.get("activeColor")
    discard = payload.get("discard") or {}
    discard_value = discard.get("value")
    hand = payload.get("hand") or []
    if not hand:
        return {"action": None, "source": "fallback"}

    playable = [
        (index, card)
        for index, card in enumerate(hand)
        if card.get("color") == "wild" or card.get("color") == active_color or card.get("value") == discard_value
    ]
    if not playable:
        return {"action": None, "source": "strategy-agent"}

    color_counts: dict[str, int] = {}
    for card in hand:
        color = str(card.get("color"))
        color_counts[color] = color_counts.get(color, 0) + 1

    def score(entry: tuple[int, dict[str, Any]]) -> int:
        _index, card = entry
        value = str(card.get("value"))
        color = str(card.get("color"))
        total = color_counts.get(color, 0) * 4
        if value == "Draw4":
            total += 70
        elif value == "Draw2":
            total += 48
        elif value == "Skip":
            total += 34
        elif value == "Reverse":
            total += 24
        elif color == "wild":
            total += 42
        return total

    action = max(playable, key=score)[0]
    return {"action": action, "source": "strategy-agent"}


class PettingZooHandler(BaseHTTPRequestHandler):
    def end_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "content-type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        super().end_headers()

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.end_headers()

    def do_GET(self) -> None:
        self.write_json({
            "ok": True,
            "pettingZooReady": not PETTINGZOO_IMPORT_ERROR,
            "supportedGames": list(SUPPORTED_GAMES),
            "error": PETTINGZOO_IMPORT_ERROR,
        })

    def do_POST(self) -> None:
        if self.path != "/move":
            self.write_json({"error": "unknown route"}, status=404)
            return

        try:
            length = int(self.headers.get("content-length", "0"))
            payload = json.loads(self.rfile.read(length) or b"{}")
            game = payload.get("game")
            if game == "tictactoe":
                result = choose_tic_tac_toe(payload)
            elif game == "connect4":
                result = choose_connect4(payload)
            elif game == "wordclash":
                result = choose_wordclash(payload)
            elif game == "chess":
                result = choose_chess(payload)
            elif game == "ludo":
                result = choose_ludo(payload)
            elif game == "snakes":
                result = choose_snakes(payload)
            elif game == "drawguess":
                result = choose_drawguess(payload)
            elif game == "uno":
                result = choose_uno(payload)
            else:
                result = {"action": None, "source": "unsupported", "error": f"Unsupported game: {game}"}
            self.write_json(result)
        except Exception as exc:  # pragma: no cover - surface errors to the UI client.
            self.write_json({"action": None, "source": "error", "error": str(exc)}, status=500)

    def write_json(self, body: dict[str, Any], status: int = 200) -> None:
        encoded = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)

    def log_message(self, format: str, *args: Any) -> None:
        return


def main() -> None:
    host = os.environ.get("PETTINGZOO_AGENT_HOST", "127.0.0.1")
    port = int(os.environ.get("PETTINGZOO_AGENT_PORT", "8765"))
    server = ThreadingHTTPServer((host, port), PettingZooHandler)
    print(f"ConvoCade PettingZoo agent listening on http://{host}:{port}")
    if PETTINGZOO_IMPORT_ERROR:
        print(f"PettingZoo import failed, serving heuristic fallback: {PETTINGZOO_IMPORT_ERROR}")
    server.serve_forever()


if __name__ == "__main__":
    main()
