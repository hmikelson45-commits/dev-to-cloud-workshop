import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.gemini_service import generate_text, GeminiServiceError

try:
    answer = generate_text("Reply with exactly the word OK.")
    if answer.strip().upper() == "OK":
        print("PASS: Gemini connectivity test succeeded.")
    else:
        print("PASS: Gemini responded. Response content intentionally not displayed.")
except GeminiServiceError as exc:
    print(f"FAIL: {type(exc).__name__}: {exc}")
    raise SystemExit(1)
