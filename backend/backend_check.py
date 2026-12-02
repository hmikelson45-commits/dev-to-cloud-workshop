import asyncio
from httpx import AsyncClient, ASGITransport
from app.main import app

async def test():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        print("\n--- BACKEND TEST ---")
        for name in ["tasks", "notes", "events", "categories", "preferences"]:
            try:
                r = await c.post(f"/api/{name}/", json={"data":{"test":"backend-check"}})
                print(name.upper(), "CREATE:", r.status_code, r.text[:150])
                if r.status_code in [200, 201]:
                    item_id = r.json().get("_id")
                    if item_id:
                        d = await c.delete(f"/api/{name}/{item_id}")
                        print(name.upper(), "DELETE:", d.status_code)
            except Exception as e:
                print(name.upper(), "ERROR:", repr(e))
        print("--- TEST FINISHED ---")

asyncio.run(test())
