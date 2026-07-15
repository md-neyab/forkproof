"""
Forkproof — Global State
"""
from typing import Dict

# Dictionary to track generation status
# Format: { "tracking_id": { "user_id": "...", "status_text": "..." } }
generation_status: Dict[str, dict] = {}
