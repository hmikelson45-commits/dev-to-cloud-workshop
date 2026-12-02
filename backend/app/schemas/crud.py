
from pydantic import BaseModel
from typing import Any, Dict

class ItemInput(BaseModel):
    data: Dict[str, Any]
