import os
import tempfile
from pathlib import Path
from typing import Any
from urllib.request import pathname2url

from google import genai
from genblaze_core.providers.base import SyncProvider, ProviderCapabilities
from genblaze_core.models.enums import Modality
from genblaze_core.models.step import Step
from genblaze_core.models.asset import Asset
from genblaze_core.exceptions import ProviderError
from genblaze_core.runnable.config import RunnableConfig

class GeminiFreeProvider(SyncProvider):
    """Custom provider wrapping Google GenAI SDK for free-tier image generation."""
    
    name = "gemini-free"

    def __init__(self, api_key: str | None = None, **kwargs):
        super().__init__(**kwargs)
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")
        if not self.api_key:
            raise ValueError("GEMINI_API_KEY is required for GeminiFreeProvider")
        self.client = genai.Client(api_key=self.api_key)

    def get_capabilities(self) -> ProviderCapabilities:
        return ProviderCapabilities(
            supported_modalities=[Modality.IMAGE],
            supported_inputs=["text"],
            output_formats=["image/jpeg"],
        )

    def generate(self, step: Step, config: RunnableConfig | None = None) -> Step:
        try:
            # Generate via the new SDK's generate_content
            # The model is usually gemini-3.1-flash-image, or nano-banana-pro-preview as suggested
            # We'll respect step.model, but fallback to gemini-2.5-flash-image if not provided
            model_id = step.model or 'gemini-2.5-flash-image'
            
            response = self.client.models.generate_content(
                model=model_id,
                contents=step.prompt,
            )
            
            if not response.candidates or not response.candidates[0].content.parts:
                raise ProviderError("Gemini generated no content.")

            # Find the first inline_data part containing the image
            image_bytes = None
            mime_type = "image/jpeg"
            for part in response.candidates[0].content.parts:
                if part.inline_data:
                    image_bytes = part.inline_data.data
                    mime_type = part.inline_data.mime_type or mime_type
                    break
                    
            if not image_bytes:
                raise ProviderError("Gemini generated response, but no image data was found.")

            # Save to a temporary file, Genblaze pipeline natively reads file:// URIs
            fd, temp_path = tempfile.mkstemp(suffix=".jpg", prefix="geminifree_")
            with os.fdopen(fd, 'wb') as f:
                f.write(image_bytes)
                
            # Create a file:// URL that genblaze_service will read and upload to B2
            file_url = f"file://{pathname2url(temp_path)}"
            
            step.assets.append(Asset(url=file_url, media_type=mime_type))
            step.provider_payload = {"gemini_free": {"status": "succeeded"}}
            
            return step
            
        except Exception as exc:
            raise ProviderError(f"GeminiFreeProvider generate failed: {exc}") from exc
