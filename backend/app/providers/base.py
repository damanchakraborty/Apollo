
from typing import Protocol, AsyncIterator


class ModelProvider(Protocol):

    name: str

    async def health(self) -> bool:
        ...

    async def list_models(self) -> list[dict]:
        ...

    async def chat(
        self,
        model: str,
        messages: list[dict],
    ) -> AsyncIterator[dict]:
        ...
