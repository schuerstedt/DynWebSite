from __future__ import annotations
from typing import Optional, List
from .models import Board, Card

class Store:
    def __init__(self) -> None:
        self.board = Board()
        # seed a few
        for i, t in enumerate([
            "Negotiation Map","BATNA & ZOPA","Anchoring","Framing","Active Listening",
            "Mirroring & Labeling","Questions","Concessions","Packages","Standards","Closing","Ethics"
        ], start=1):
            self.create_card(title=t, w=1 if i>1 else 2, h=1 if i>1 else 2)

    def _assign_order(self) -> int:
        return len(self.board.cards) + 1

    def create_card(self, title: str = "Untitled", w: int = 1, h: int = 1, mode: str = "sketch", html: str|None=None, src: str|None=None) -> Card:
        cid = self.board.next_id
        self.board.next_id += 1
        c = Card(id=cid, title=title, w=w, h=h, order=self._assign_order(), mode=mode, html=html, src=src, summary=f"{title} — summary TBD")
        self.board.cards.append(c)
        return c

    def get(self, id: int) -> Optional[Card]:
        return next((c for c in self.board.cards if c.id == id), None)

    def list(self) -> List[Card]:
        return self.board.list_sorted()

    def delete(self, id: int) -> bool:
        before = len(self.board.cards)
        self.board.cards = [c for c in self.board.cards if c.id != id]
        # recompact orders
        for i, c in enumerate(self.board.list_sorted(), start=1):
            c.order = i
        return len(self.board.cards) < before

    def update(self, id: int, **patch) -> Optional[Card]:
        c = self.get(id)
        if not c: return None
        for k,v in patch.items():
            if hasattr(c, k) and v is not None:
                setattr(c, k, v)
        c.w = c.w  # trigger validators via reassign
        c.h = c.h
        c.zoom = c.zoom
        return c

    def move(self, id: int, to: int) -> Optional[Card]:
        cards = self.board.list_sorted()
        c = self.get(id)
        if not c: return None
        cards.remove(c)
        to = max(1, min(len(cards)+1, to))
        cards.insert(to-1, c)
        for i, card in enumerate(cards, start=1):
            card.order = i
        self.board.cards = cards
        return c

    def swap(self, a: int, b: int) -> bool:
        ca, cb = self.get(a), self.get(b)
        if not ca or not cb: return False
        ca.order, cb.order = cb.order, ca.order
        return True
