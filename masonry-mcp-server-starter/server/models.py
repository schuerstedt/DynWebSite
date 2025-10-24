from __future__ import annotations
from typing import Literal, Optional, List, Dict
from pydantic import BaseModel, Field, field_validator

CardMode = Literal["sketch","html","iframe","equation"]

class Card(BaseModel):
    id: int
    title: str = "Untitled"
    w: int = 1
    h: int = 1
    order: int = 1
    mode: CardMode = "sketch"
    html: Optional[str] = None
    src: Optional[str] = None
    summary: str = ""
    zoom: float = 1.0
    maximized: bool = False

    @field_validator("w")
    @classmethod
    def clamp_w(cls, v: int) -> int:
        return max(1, min(4, v))

    @field_validator("h")
    @classmethod
    def clamp_h(cls, v: int) -> int:
        return max(1, min(24, v))

    @field_validator("zoom")
    @classmethod
    def clamp_zoom(cls, v: float) -> float:
        return max(0.1, min(2.0, v))

class Board(BaseModel):
    cards: List[Card] = Field(default_factory=list)
    next_id: int = 1

    def list_sorted(self) -> List[Card]:
        return sorted(self.cards, key=lambda c: c.order)
