import os
import tempfile
import base64
from pathlib import Path
from urllib.request import pathname2url

from together import Together
from genblaze_core.providers.base import SyncProvider, ProviderCapabilities
from genblaze_core.models.enums import Modality
from genblaze_core.models.step import Step
from genblaze_core.models.asset import Asset
from genblaze_core.exceptions import ProviderError
from genblaze_core.runnable.config import RunnableConfig

class TogetherFreeProvider(SyncProvider):
    """Custom provider wrapping Together AI SDK for FLUX.1-schnell-Free."""
    
    name = "together-free"

    def __init__(self, api_key: str | None = None, **kwargs):
        super().__init__(**kwargs)
        self.api_key = api_key or os.getenv("TOGETHER_API_KEY")
        if not self.api_key:
            raise ValueError("TOGETHER_API_KEY is required for TogetherFreeProvider")
        self.client = Together(api_key=self.api_key)

    def get_capabilities(self) -> ProviderCapabilities:
        return ProviderCapabilities(
            supported_modalities=[Modality.IMAGE],
            supported_inputs=["text"],
            output_formats=["image/png"],
        )

    def generate(self, step: Step, config: RunnableConfig | None = None) -> Step:
        try:
            model_id = step.model or 'black-forest-labs/FLUX.1-schnell-Free'
            
            response = self.client.images.generate(
                prompt=step.prompt,
                model=model_id,
                steps=4, # FLUX.1-schnell requires fewer steps (1-4)
                n=1,
                response_format="b64_json"
            )
            
            if not response.data or not response.data[0].b64_json:
                raise ProviderError("Together generated no image data.")

            image_bytes = base64.b64decode(response.data[0].b64_json)
            mime_type = "image/png"
            
            fd, temp_path = tempfile.mkstemp(suffix=".png", prefix="togetherfree_")
            with os.fdopen(fd, 'wb') as f:
                f.write(image_bytes)
                
            file_url = f"file://{pathname2url(temp_path)}"
            
            step.assets.append(Asset(url=file_url, media_type=mime_type))
            step.provider_payload = {"together_free": {"status": "succeeded"}}
            
            return step
            
        except Exception as exc:
            raise ProviderError(f"TogetherFreeProvider generate failed: {exc}") from exc
