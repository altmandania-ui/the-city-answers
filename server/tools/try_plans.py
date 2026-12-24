"""Calls a running server for a few schools and prints what came back: size, time, places by kind, suggestions.
    uv run python tools/try_plans.py 31468 30528        (the server must be up on port 8787)
"""
import collections
import sys
import time

import httpx

API = "http://127.0.0.1:8787/api"


def main() -> None:
    with httpx.Client(timeout=120) as client:
        for sid in sys.argv[1:]:
            times = []
            for _ in range(2):
                start = time.perf_counter()
                reply = client.get(f"{API}/schools/{sid}/plan", headers={"Accept-Encoding": "gzip"})
                times.append(time.perf_counter() - start)
            plan = reply.json()
            school, base = plan["school"], plan["base"]
            print(f"\n== {school['id']} {school['name']}, {school['street']} {school['house']} (known: {school['known']}) at {school['at']}")
            print(f"   {len(reply.content) / 1024:.0f} KB plain, {reply.num_bytes_downloaded / 1024:.0f} KB gzipped; first call {times[0]:.2f} s, second {times[1]:.2f} s")
            print("   base:", {k: len(v) for k, v in base.items()})
            print("   places:", dict(collections.Counter(p["kind"] for p in plan["places"])), "| fast crossings:", sum(p["fast"] for p in plan["places"]))
            for s in plan["suggestions"]:
                print(f"   + {s['item']:>3} {s['name']}: {s['places']} +{s['more']} | {s['why']}")
            for u in plan["unplaced"]:
                print(f"   - {u['item']:>3} {u['name']}: {u['why']}")
            print("   missing:", plan["missing"], "| notes:", [n["key"] for n in plan["notes"]], "| sources:", plan["sources"])


if __name__ == "__main__":
    main()
