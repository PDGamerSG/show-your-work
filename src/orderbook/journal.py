"""Survive a crash: write each command down before running it, then replay.

The same commands always give the same events, so the list of commands is the whole truth. A
snapshot only saves time: load it, then replay the commands that came after it. Each snapshot
starts a new journal file, named by how many commands came before, so older files can go.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

from .book import Book
from .exchange import Exchange, Routed
from .types import Event, command_from_json, to_json


class DurableExchange:
    """One worker's books, with a journal in `folder`. Only one process may use a folder."""

    def __init__(self, folder: Path):
        folder.mkdir(parents=True, exist_ok=True)
        self.folder = folder
        self.snapshot_file = folder / "snapshot.json"
        self.exchange = Exchange()
        self.sequence = 0  # how many commands the books hold
        self._journal = self._recover().open("ab")

    def submit(self, batch: list[Routed]) -> list[list[Event]]:
        """Save the whole batch to disk once, then run it. Nobody hears of an unsaved trade."""
        lines = [json.dumps({"symbol": s, **to_json(c)}) + "\n" for s, c in batch]
        try:
            self._journal.write("".join(lines).encode())
            self._journal.flush()
            os.fsync(self._journal.fileno())
        except OSError:
            # Nobody knows what reached the disk. Stop here; opening the folder again finds out.
            self._journal.close()
            raise
        self.sequence += len(batch)
        return [self.exchange.apply(symbol, command) for symbol, command in batch]

    def snapshot(self) -> None:
        content = {
            "sequence": self.sequence,
            "books": {symbol: book.snapshot() for symbol, book in self.exchange.books.items()},
        }
        # Write beside it and swap, so a crash leaves the old snapshot whole.
        beside = self.snapshot_file.with_suffix(".new")
        with beside.open("w", encoding="utf-8") as file:
            json.dump(content, file)
            file.flush()
            os.fsync(file.fileno())
        beside.replace(self.snapshot_file)
        self._journal.close()
        self._journal = self._file_from(self.sequence).open("ab")

    def close(self) -> None:
        self._journal.close()

    def _file_from(self, sequence: int) -> Path:
        return self.folder / f"commands-{sequence:012}.jsonl"

    def _recover(self) -> Path:
        """Bring the books back. Returns the journal file to go on with."""
        if self.snapshot_file.exists():
            saved = json.loads(self.snapshot_file.read_text(encoding="utf-8"))
            self.sequence = saved["sequence"]
            books = {symbol: Book.restore(rows) for symbol, rows in saved["books"].items()}
            self.exchange = Exchange(books)
        current = self._file_from(self.sequence)
        for path in sorted(self.folder.glob("commands-*.jsonl")):
            start = int(path.stem.removeprefix("commands-"))
            if path < current and start < self.sequence:
                continue  # all of it is in the snapshot
            if start != self.sequence:
                raise ValueError(f"Commands {self.sequence} to {start} are missing")
            _drop_half_line(path)
            with path.open(encoding="utf-8") as file:
                for line in file:
                    row = json.loads(line)
                    self.exchange.apply(row.pop("symbol"), command_from_json(row))
                    self.sequence += 1
            current = path
        return current


def _drop_half_line(path: Path) -> None:
    """A crash in the middle of a write leaves a last line without an end. It never ran."""
    content = path.read_bytes()
    whole = content.rfind(b"\n") + 1
    if whole < len(content):
        with path.open("r+b") as file:
            file.truncate(whole)
