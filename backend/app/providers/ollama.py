
import json
from typing import AsyncIterator

import httpx


class OllamaProvider:

    name = "ollama"

    def __init__(
        self,
        client: httpx.AsyncClient,
        base_url: str = "http://127.0.0.1:11434",
    ):
        self.client = client
        self.base_url = base_url.rstrip("/")

    async def health(self) -> bool:
        try:
            response = await self.client.get(
                f"{self.base_url}/api/version"
            )
            return response.is_success
        except httpx.HTTPError:
            return False

    async def list_models(self) -> list[dict]:
        response = await self.client.get(
            f"{self.base_url}/api/tags"
        )
        response.raise_for_status()

        data = response.json()

        return [
            {
                "name": model["name"],
                "size": model.get("size", 0),
                "modified_at": model.get("modified_at"),
                "provider": self.name,
                "details": model.get("details", {}),
            }
            for model in data.get("models", [])
        ]

    async def list_running(self) -> list[dict]:
        response = await self.client.get(
            f"{self.base_url}/api/ps"
        )
        response.raise_for_status()

        data = response.json()

        return [
            {
                **model,
                "provider": self.name,
            }
            for model in data.get("models", [])
        ]

    async def show_model(self, model: str) -> dict:
        response = await self.client.post(
            f"{self.base_url}/api/show",
            json={"model": model},
        )
        response.raise_for_status()
        return response.json()

    async def pull_model(
        self,
        model: str,
    ) -> AsyncIterator[dict]:

        async with self.client.stream(
            "POST",
            f"{self.base_url}/api/pull",
            json={
                "model": model,
                "stream": True,
            },
        ) as response:

            response.raise_for_status()

            async for line in response.aiter_lines():

                if not line:
                    continue

                yield json.loads(line)

    async def delete_model(self, model: str) -> dict:
        response = await self.client.request(
            "DELETE",
            f"{self.base_url}/api/delete",
            json={"model": model},
        )
        response.raise_for_status()
        return response.json() if response.content else {
            "status": "success"
        }

    async def unload_model(self, model: str) -> dict:
        response = await self.client.post(
            f"{self.base_url}/api/generate",
            json={
                "model": model,
                "prompt": "",
                "keep_alive": 0,
                "stream": False,
            },
        )
        response.raise_for_status()
        return response.json()

    async def chat(
        self,
        model: str,
        messages: list[dict],
    ) -> AsyncIterator[dict]:

        payload = {
            "model": model,
            "messages": messages,
            "stream": True,
            "keep_alive": "5m",
        }

        async with self.client.stream(
            "POST",
            f"{self.base_url}/api/chat",
            json=payload,
        ) as response:

            response.raise_for_status()

            async for line in response.aiter_lines():

                if not line:
                    continue

                data = json.loads(line)

                yield {
                    "content": data.get(
                        "message", {}
                    ).get("content", ""),
                    "done": data.get("done", False),
                    "metrics": {
                        key: data[key]
                        for key in (
                            "total_duration",
                            "load_duration",
                            "eval_count",
                            "eval_duration",
                        )
                        if key in data
                    },
                }
